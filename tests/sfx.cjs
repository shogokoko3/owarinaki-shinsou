'use strict';
// 音声デバイスを使わず、実際の効果音の波形と出力レベルを確認する。
const {OfflineAudioContext}=require('node-web-audio-api');
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const src=['data','music','sfx'].map(f=>fs.readFileSync(path.join(__dirname,'../js/'+f+'.js'),'utf8')).join('\n');
const files=new Map();
async function fetchLocal(url){
  const name=url.split('?')[0];
  assert.match(name,/^audio\/dungeon\.(json|mp3)$/);
  const data=fs.readFileSync(path.join(__dirname,'..',name));
  files.set(name,(files.get(name)||0)+1);
  return {ok:true,json:()=>JSON.parse(data),arrayBuffer:()=>Uint8Array.from(data).buffer};
}
// 端末側で再サンプリングした後にも境界や同期信号が壊れていないか調べる。
async function inspectBank(rate){
  const ctx=new OfflineAudioContext(1,rate,rate);
  const data=await fetchLocal('audio/dungeon.mp3');
  const table=(await fetchLocal('audio/dungeon.json')).json();
  const buffer=await ctx.decodeAudioData(data.arrayBuffer());
  const samples=buffer.getChannelData(0);
  let marker=0;
  for(let i=1;i<rate*.115;i++)if(Math.abs(samples[i])>Math.abs(samples[marker]))marker=i;
  assert(Math.abs(samples[marker])>.05 && Math.abs(marker/rate-.031)<.065);
  const index=ms=>Math.round((ms-31)*rate/1000)+marker;
  let total=0,position=150;
  for(const [name,[start,ms,count]] of Object.entries(table)){
    assert.equal(start,position,name);
    for(let take=0;take<count;take++){
      const from=index(position),to=index(position+ms);
      assert(to<samples.length && samples.subarray(from-rate*.03,from-rate*.01).every(x=>Math.abs(x)<.005),name);
      const part=samples.subarray(from,to);
      assert(part.some(x=>Math.abs(x)>.15) && part.every(x=>Math.abs(x)<1),name);
      position+=ms+80; total++;
    }
  }
  assert.equal(total,100);
}
async function inspect(){
  const rate=24000;
  SND.ctx=new OfflineAudioContext(2,rate,rate);
  SAVE.sound=false;
  await SoundEffects.prepare(SND.ctx);
  assert.equal(files.size,0);
  SAVE.sound=true;
  await Promise.all([SoundEffects.prepare(SND.ctx),SoundEffects.prepare(SND.ctx)]);
  assert.deepEqual([...files.values()],[1,1]);
  const attacks=CLASSES.map(c=>['attack',c.attack.id]);
  const effects=[...attacks,...DT_KEYS.map(v=>['hit',v]),
    ...CLASSES.map(c=>['skill',c.skill.id]),...Object.keys(ENEMIES).map(id=>['kill',id])];
  effects.push(...Array.from({length:20},(_,i)=>['ambient',i]),['rare',2],['rare',4]);
  for(const tier of [0,1,2])effects.push(['lock',tier],['treasure',tier]);
  effects.push(['unseal',0],['unseal',1]);
  for(const name of 'critical kill hurt item equip salvage heal seal lvl evolve wave clear boss warning rage defeatBoss dead'.split(' '))effects.push([name]);
  const db=v=>20*Math.log10(v);
  const signal=buffer=>{
    let peak=0,sum=0;
    const data=buffer.getChannelData(0);
    for(const v of data){peak=Math.max(peak,Math.abs(v));sum+=v*v}
    return [db(peak),db(Math.sqrt(sum/data.length))];
  };
  const fingerprints=new Set();
  for(const [name,variant] of effects) {
    SND.ctx=new OfflineAudioContext(1,rate*4,rate);
    SoundEffects.play(name,variant);
    const buffer=await SND.ctx.startRendering();
    const [peak,rms]=signal(buffer);
    assert(peak < -3 && rms > -73 && Number.isFinite(rms), [name,variant,peak,rms].join(' '));
    if(name==='attack')fingerprints.add(buffer.getChannelData(0).slice(0,2048).join(','));
    if(process.argv.includes('--verbose'))console.log(name,variant,peak.toFixed(2),rms.toFixed(2));
  }
  assert.equal(fingerprints.size,8);
  for(const x of [-230,230]){
    SND.ctx=new OfflineAudioContext(2,rate,rate);
    SoundEffects.play('hit','ice',{x,y:0});
    const stereo=await SND.ctx.startRendering();
    const energy=i=>stereo.getChannelData(i).reduce((s,v)=>s+v*v,0);
    assert(x<0 ? energy(0)>energy(1) : energy(1)>energy(0));
  }
  SND.ctx=new OfflineAudioContext(1,rate,rate);
  SAVE.sound=false;SAVE.music=true;
  for(const e of effects)SoundEffects.play(...e);
  SAVE.sound=true;document.hidden=true;
  for(const e of effects)SoundEffects.play(...e);
  assert.equal(signal(await SND.ctx.startRendering())[0],-Infinity);
  document.hidden=false;
  let clock=0;
  const mix=new OfflineAudioContext(1,rate*4,rate);
  let nodes=0;
  SND.ctx=new Proxy(mix,{get(o,k){
    if(k==='currentTime')return clock;
    if(k==='createOscillator'||k==='createBufferSource')return ()=>{nodes++;return o[k]()};
    const v=o[k];return typeof v==='function'?v.bind(o):v;
  }});
  for(clock=0;clock<3;clock+=1/60){
    for(const e of [['attack','cleave'],['hit','fire'],['kill'],['critical'],['hurt']])SoundEffects.play(...e);
  }
  SoundEffects.play('evolve');SoundEffects.silence();
  const out=await mix.startRendering();
  const [peak,rms]=signal(out);
  assert(nodes<120 && peak<-2 && rms>-50,[nodes,peak,rms].join(' '));
  assert(out.getChannelData(0).slice(3.2*rate).every(x=>Math.abs(x)<.00001));
  console.log(effects.length,'effects, mute and background OK;',nodes,'sources in 3s, peak',peak.toFixed(1),'dBFS; RMS',rms.toFixed(1));
}
const run=new Function('OfflineAudioContext','assert','fetch','files',src+'\nconst P={x:0,y:0},SND={ctx:null},SAVE={music:false,sound:true},document={hidden:false};\n'+inspect.toString()+'\nreturn inspect()');
(async()=>{
  await run(OfflineAudioContext,assert,fetchLocal,files);
  for(const rate of [44100,48000])await inspectBank(rate);
  console.log('100 takes, 44.1/48 kHz, stereo positions OK');
})().catch(e=>{console.error(e);process.exitCode=1});
