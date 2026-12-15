'use strict';
// 音声デバイスを使わず、実際の効果音の波形と出力レベルを確認する。
const {OfflineAudioContext}=require('node-web-audio-api');
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const src=['data','sfx'].map(f=>fs.readFileSync(path.join(__dirname,'../js/'+f+'.js'),'utf8')).join('\n');
async function inspect(){
  const rate=24000;
  const attacks=CLASSES.map(c=>['attack',c.attack.id]);
  const effects=[...attacks,...DT_KEYS.map(v=>['hit',v]),
    ...Array.from(new Set(CLASSES.map(c=>c.skill.dtype)),v=>['skill',v])];
  effects.push(...Array.from({length:20},(_,i)=>['ambient',i]),['rare',2],['rare',4]);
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
    SND.ctx=new OfflineAudioContext(1,rate*2,rate);
    SoundEffects.play(name,variant);
    const buffer=await SND.ctx.startRendering();
    const [peak,rms]=signal(buffer);
    assert(peak < -3 && rms > -73 && Number.isFinite(rms), [name,variant,peak,rms].join(' '));
    if(name==='attack')fingerprints.add(buffer.getChannelData(0).slice(0,2048).join(','));
    if(process.argv.includes('--verbose'))console.log(name,variant,peak.toFixed(2),rms.toFixed(2));
  }
  assert.equal(fingerprints.size,8);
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
  assert(nodes<500 && peak<-2 && rms>-50);
  assert(out.getChannelData(0).slice(3.2*rate).every(x=>Math.abs(x)<.00001));
  console.log(effects.length,'effects, mute and background OK;',nodes,'sources in 3s, peak',peak.toFixed(1),'dBFS; RMS',rms.toFixed(1));
}
new Function('OfflineAudioContext','assert',src+'\nconst SND={ctx:null},SAVE={music:false,sound:true},document={hidden:false};\n'+inspect.toString()+'\nreturn inspect()')(OfflineAudioContext,assert).catch(e=>{console.error(e);process.exitCode=1});
