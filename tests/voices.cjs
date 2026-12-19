'use strict';
// node tests/voices.cjs — 本編のセーブや音声出力を使わず、入力と再生要求を確認。
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');
const ui = read('js/ui.js');
const nodes = new Map(), starts = [], loads = [], effects = [];
let stored = null, failures = 0;
const audio = {
  state:'running', currentTime:0,
  decodeAudioData: async file=>file,
  createGain:()=>({gain:{setTargetAtTime(){}},connect(){},disconnect(){}}),
  createBufferSource:()=>({
    context:audio,connect(){},start(){starts.push(this)},stop(){this.stopped=true}
  })
};
const env = vm.createContext({
  SoundEffects:{play(name){effects.push(name)}},
  console, performance, addEventListener(){}, bgmPlay(){}, banner(){}, toast(){}, markBag(){}, renderSelect(){}, resume(){},
  window:{AudioContext:function(){return audio}},
  document:{hidden:false,getElementById(id){
    if(!nodes.has(id))nodes.set(id,{
      setAttribute(k,v){this[k]=v},addEventListener(k,v){this[k]=v},
      querySelector(){return {focus(){}}}
    });
    return nodes.get(id);
  }},
  localStorage:{getItem:()=>stored,setItem:(key,data)=>{stored=data}},
  fetch:async file=>{
    loads.push(file);
    if(failures){failures--;return {ok:false,status:404}}
    return {ok:true,arrayBuffer:async()=>file};
  }
});
const run = code=>vm.runInContext(code,env);
run("const HOME_TRACK='homeM'");
for(const file of ['data','abyss','descent','relics','core','pathattacks','allies','town','training','playback'])run(read('js/'+file+'.js'));
run(ui.slice(0,ui.indexOf('// ---------- 共通の小物')));
run(ui.slice(ui.indexOf("  $('classGrid').onclick"),ui.indexOf("  $('btnGiveUp').onclick")));
const wait=()=>new Promise(resolve=>setImmediate(resolve));
const pick=id=>{
  effects.length=0;
  nodes.get('classGrid').onclick({target:{closest:()=>({dataset:{id}})}});
  assert(!effects.includes('attack'),id+'の選択時に武器音が鳴っています');
};
const skill=()=>nodes.get('btnSkill').pointerdown({preventDefault(){}});
async function test(){
  assert.equal(loads.length,0);
  stored=JSON.stringify({music:false,sound:false});
  assert.equal(run('loadSave().voice'),false);
  stored=JSON.stringify({music:true,sound:false,voice:true});
  assert.equal(run('loadSave().voice'),true);
  nodes.get('titleVoice').onclick();
  assert.equal(JSON.parse(stored).voice,false);
  pick('warrior');
  assert.equal(loads.length,0);
  nodes.get('btnVoice').onclick();
  assert.equal(nodes.get('titleVoice')['aria-checked'],'true');
  pick('warrior');pick('ranger');
  await wait();
  assert.equal(starts.length,1);
  assert.equal(starts[0].buffer,'voices/ranger-1.wav');
  nodes.get('titleVoice').onclick();
  assert(starts[0].stopped);
  nodes.get('titleVoice').onclick();
  failures=1;
  pick('mage');await wait();
  assert.equal(starts.length,1);
  assert.equal(run('CLASSES.length'),8);
  for (const id of run('CLASSES.map(c=>c.id)')) {
    const base='voices/'+id;
    for(const j of [1,2]){
      const wav=fs.readFileSync(path.join(root,base+'-'+j+'.wav'));
      assert.equal(wav.toString('ascii',0,4),'RIFF');
      assert.equal(wav.toString('ascii',8,12),'WAVE');
    }
    pick(id);await wait();
    assert.equal(starts.at(-1).buffer,base+'-1.wav');
    run("Voices.stop();newRun(selCls);Voices.prepare(selCls)");
    assert(starts.at(-1).stopped);
    const n=starts.length;
    if(id==='mage'){
      run('S.enemies=[]');skill();await wait();
      assert.equal(starts.length,n);
      run('const target=spawnEnemy();target.x=P.x+70;target.y=P.y;target.hp=10000');
    }
    skill();skill();await wait();
    assert.equal(starts.length,n+1,id);
    assert.equal(starts.at(-1).buffer,base+'-2.wav');
    run('P.dash=null;P.skillT=0;S.t=5');
    skill();await wait();assert.equal(starts.length,n+1);
    run('P.dash=null;P.skillT=0;S.t=13');
    skill();await wait();assert.equal(starts.length,n+2);
  }
  const count=starts.length;
  pick('summoner');run('Voices.stop()');await wait();
  env.document.hidden=true;
  pick('samurai');await wait();
  assert.equal(starts.length,count);
  console.log('8 jobs / 16 voice files, skill success, cooldown, mute, save migration, retry and cancellation OK');
}
test().catch(error=>{console.error(error);process.exitCode=1});
