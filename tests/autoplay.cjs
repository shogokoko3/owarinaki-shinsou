'use strict';
// テスト用Chromeで自動再生を許可・制限し、音量を出さずWeb Audioの信号を検証する。
const {chromium}=require('playwright-core');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const shots=process.env.BGM_SHOTS;
async function check(allowed){
  const policy=allowed?'no-user-gesture-required':'document-user-activation-required';
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--autoplay-policy='+policy]});
  try {
    const errors=[];
    const ctx=await browser.newContext({viewport:allowed?{width:390,height:844}:{width:320,height:568},hasTouch:true,isMobile:true});
    const page=await ctx.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
      const u=new URL(route.request().url()),file=path.resolve(root,u.pathname.slice(1)||'index.html');
      if(u.hostname!=='audio.test'||!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();
      return route.fulfill({path:file});
    });
    const files=[];
    page.on('request',r=>{if(r.url().includes('audio/piano/'))files.push(new URL(r.url()).pathname.split('/').pop());});
    await page.addInitScript(()=>{
      // evaluate / waitForFunction は Chrome でユーザー操作扱いになるので、
      // 起動の確認まではページ側から通知を受け取るだけにする。
      const ready=setInterval(()=>{
        if(document.querySelector('#btnStart:enabled') && typeof SAVE!=='undefined'){
          clearInterval(ready);
          console.log('title-ready',navigator.userActivation.hasBeenActive,
            [...document.querySelectorAll('#title button')].map(b=>b.id).join(','));
        }
      },40);
      const start=AudioBufferSourceNode.prototype.start;
      window.loops=[];
      AudioBufferSourceNode.prototype.start=function(...args){
        if(this.loop && this.buffer?.duration>60){
          loops.push(this.buffer.duration);
          console.log('loop-start',navigator.userActivation.hasBeenActive);
        }
        return start.apply(this,args);
      };
    });
    async function open(suffix=''){
      files.length=0;
      const ready=page.waitForEvent('console',{predicate:m=>m.text().startsWith('title-ready')});
      await page.goto('http://audio.test/'+suffix,{waitUntil:'domcontentloaded'});
      const message=await ready;
      assert.equal(message.text(),'title-ready false titleCloud,btnStart');
    }
    async function playing(){
      await page.waitForFunction(()=>SND.ctx?.state==='running' && loops.length>0);
      await page.evaluate(()=>{
        window.meter=SND.ctx.createAnalyser();
        AudioMix.output('music').connect(meter);
      });
      await page.waitForFunction(()=>{
        const wave=new Float32Array(meter.fftSize);
        meter.getFloatTimeDomainData(wave);
        return wave.some(v=>Math.abs(v)>.0001);
      });
    }
    const loopStart=page.waitForEvent('console',{predicate:m=>m.text().startsWith('loop-start')});
    await open();
    if(!allowed){
      await page.waitForFunction(()=>performance.getEntriesByType('resource').some(e=>e.name.includes('M.mp3')));
      assert(await page.evaluate(()=>SND.ctx.state==='suspended'&&!loops.length));
      if(shots)await page.screenshot({path:path.join(shots,'bgm-title.png')});
      await page.tap('#btnStart');
    }
    assert.equal((await loopStart).text(),'loop-start '+!allowed);
    await playing();
    assert.equal(await page.evaluate(()=>$('title').hidden),!allowed);
    assert.equal(await page.evaluate(()=>SAVE.homeMusic),'homeM');
    if(allowed)await page.tap('#btnStart');
    await page.waitForSelector('#home');
    assert(await page.evaluate(()=>$('title').hidden && $('select').hidden && loops.length===1));
    await page.tap('#btnDungeon');
    await page.waitForSelector('#classGrid [data-id]');
    await page.waitForTimeout(350);
    assert(await page.evaluate(()=>loops.length===1 && Math.abs(loops[0]-90.8)<.1));
    assert.deepEqual(files,['M.mp3']);
    console.log(policy,'title, one M loop through home and selection OK');
    if(allowed){
      // 動作確認用の消音は、操作・戦闘・復帰後も有効。通常URLのセーブには残さない。
      await open('?mute=1');
      await page.tap('#btnStart');
      await page.tap('#openSettings');
      assert.equal(await page.getAttribute('#muteAll','aria-checked'),'true');
      await page.tap('#testSound');
      assert.match(await page.innerText('#soundResult'),/すべて消音/);
      assert(await page.evaluate(()=>!SND.ctx));
      await page.tap('#closeSettings');
      await page.tap('#btnDungeon');
      await page.tap('#classGrid [data-id="ranger"]');
      await page.tap('#selBack');
      assert.equal(await page.textContent('#homeJob'),'レンジャー');
      await page.tap('#btnDungeon');
      assert.equal(await page.getAttribute('[data-id="ranger"]','aria-pressed'),'true');
      await page.tap('#btnGo');
      await page.waitForFunction(()=>S.mode==='play' && S.t>0);
      await page.evaluate(()=>{
        window.dispatchEvent(new Event('pagehide'));
        window.dispatchEvent(new Event('pageshow'));
      });
      assert(await page.evaluate(()=>!SND.ctx && !loops.length &&
        ['music','sound','voice'].every(k=>!AudioMix.enabled(k)) &&
        JSON.parse(localStorage.getItem(SAVE_KEY)).muted===false));
      assert.deepEqual(files,[]);
      // 次の起動では中断復帰ではなくホームから音量設定を確認する。
      await page.tap('#btnGiveUp');await page.tap('#returnConfirm');
      await page.waitForSelector('#over');
      await open();
      await playing();
      assert.deepEqual(files,['M.mp3']);
      await page.tap('#btnStart');
      await page.tap('#openSettings');
      await page.tap('#muteAll');
      await open('?mute=1');
      await page.tap('#btnStart');
      await page.tap('#openSettings');
      await page.tap('#muteAll');
      await playing();
      assert(await page.evaluate(()=>JSON.parse(localStorage.getItem(SAVE_KEY)).muted===true));
      await open();
      assert(await page.evaluate(()=>SAVE.muted && !SND.ctx));
      console.log('Preview mute, battle, resume and separate normal mute OK');
      await page.evaluate(()=>localStorage.removeItem(SAVE_KEY));
      await open('?music=piano');
      await page.waitForSelector('#soundRoom[open]');
      await page.waitForTimeout(250);
      assert(await page.evaluate(()=>!SND.ctx && !loops.length));
      assert.deepEqual(files,[]);
      for(const save of [{muted:true},{music:false},{levels:{music:0}}]){
        await page.evaluate(s=>localStorage.setItem('owarinaki-shinsou-v1',JSON.stringify(s)),save);
        await open();
        await page.waitForTimeout(200);
        assert(await page.evaluate(()=>!SND.ctx && !loops.length));
        assert.deepEqual(files,[]);
      }
      console.log('Preview, mute, BGM off, volume zero OK');
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
}
(async()=>{await check(false);await check(true);})().catch(e=>{console.error(e);process.exitCode=1;});
