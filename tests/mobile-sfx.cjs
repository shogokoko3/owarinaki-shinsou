'use strict';
// node tests/mobile-sfx.cjs <アプリ素材のwww>。スピーカーへの出力と外部通信は遮断する。
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const web=path.resolve(__dirname,'..'),bundle=process.argv[2]&&path.resolve(process.argv[2]);
async function test(browser,mode,root){
  const page=await browser.newPage({viewport:{width:320,height:568},hasTouch:true,isMobile:true});
  page.setDefaultTimeout(12000);
  const errors=[],requests=[];
  let offline=mode==='retry';
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url()),file=path.resolve(root,url.pathname.slice(1)||'index.html');
    if(url.hostname!=='audio.test'||!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();
    if(url.pathname.startsWith('/audio/dungeon.')){
      requests.push(url.pathname);
      if(offline || (mode==='pcm'&&!file.endsWith('.bin')))return route.abort();
      if(mode==='fallback'&&file.endsWith('.bin'))return route.fulfill({body:'short!'});
    }
    return route.fulfill({path:file});
  });
  await page.addInitScript(mode=>{
    const connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(dest,...args){
      if(!(dest instanceof AudioDestinationNode))return connect.call(this,dest,...args);
      const silent=this.context.createGain();silent.gain.value=0;
      connect.call(silent,dest);connect.call(this,silent,...args);return dest;
    };
    const decode=AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData=async function(a,...args){
      const buf=await decode.call(this,a,...args);
      if(mode==='marker'&&buf.duration>100&&buf.duration<103){
        buf.getChannelData(0).fill(0,0,Math.round(.115*buf.sampleRate));
        window.removed=true;
      }
      return buf;
    };
  },mode);
  await page.goto('https://audio.test/');
  await page.tap('#btnStart:enabled');
  await page.tap('#openSettings');
  await page.evaluate(()=>{
    const c=SND.ctx,meter=c.createAnalyser(),data=new Float32Array(meter.fftSize);
    AudioMix.output('sound').connect(meter);
    window.peak=0;
    setInterval(()=>{
      meter.getFloatTimeDomainData(data);
      for(const v of data)peak=Math.max(peak,Math.abs(v));
    },15);
  });
  if(offline){
    await page.tap('#testSound');
    await page.waitForFunction(()=>$('soundResult').textContent.includes('再試行'));
    offline=false;
  }
  await page.tap('#testSound');
  await page.waitForFunction(()=>peak>.005);
  assert.match(await page.innerText('#soundResult'),/装備/);
  if(mode==='pcm')assert.deepEqual(requests,['/audio/dungeon.bin']);
  if(mode==='fallback')assert.deepEqual(requests,['/audio/dungeon.bin','/audio/dungeon.mp3']);
  if(mode==='marker')assert(await page.evaluate(()=>window.removed));
  if(process.env.SFX_SHOTS)await page.screenshot({path:path.join(process.env.SFX_SHOTS,mode+'.png')});
  await page.tap('#closeSettings');
  await page.tap('#btnDungeon');await page.tap('#btnGo');
  await page.waitForFunction(()=>S.mode==='play'&&S.t>.6);
  await page.evaluate(()=>{
    window.peak=0;window.cues=[];
    const play=SoundEffects.play;
    SoundEffects.play=(name,...args)=>{
      const started=play(name,...args);
      if(started)cues.push(name);
      return started;
    };
  });
  await page.waitForFunction(()=>cues.includes('attack')&&cues.includes('hit')&&cues.includes('kill')&&peak>.005);
  assert.deepEqual(errors,[]);
  console.log(mode,await page.evaluate(()=>({peak,cues})));
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    if(bundle)for(const mode of ['pcm','fallback'])await test(browser,mode,bundle);
    for(const mode of ['marker','retry'])await test(browser,mode,web);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
