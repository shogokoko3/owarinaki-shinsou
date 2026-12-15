'use strict';
// ゲーム本体と同じ関数で抽選の境界、取得・セーブ、育成の失敗と成功を再現する。
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8');
const src=['data','descent','relics','core','allies','training','music','soundtrack'].map(read).join('\n');
function verify(){
  const nothing=()=>{}, recordMonster=nothing, banner=nothing, sfx=nothing, markBag=nothing;
  const SND={ctx:null}, JOY={},KEYS=new Set(),INPUT={x:0,y:0},document={getElementById:()=>null};
  let latest, saves=0;
  function writeSave(){latest=JSON.stringify(SAVE);saves++;return true;}
  let SAVE=Training.load({mastery:{},gold:991,training:{all:{hp:4}},trainingMisses:{all:{hp:4}},autoSalv:4});
  assert.equal(SAVE.training.all.hp,4);
  assert.equal(SAVE.gold,991);
  assert(!('trainingMisses' in SAVE));
  assert.deepEqual(SAVE.relics,{});
  const real=Math.random;
  function roll(values,fn){
    Math.random=()=>values.length?values.shift():real();
    try{return fn();}finally{Math.random=real;}
  }
  const drop=(w,i)=>roll([Relics.chance(w)*.99999,(i+.5)/24],()=>Relics.roll(w));
  assert.equal(Relics.chance(1),.000005);
  assert.equal(Relics.chance(100),.0000149);
  S=freshState('play');
  for(let f=1;f<=250;f++) {
    assert(Relics.chance(f)<Relics.chance(f+1));
    assert(!roll([Relics.chance(f)],()=>Relics.roll(f)));
    for(let id=0;id<24;id++)assert.equal(drop(f,id).id,id);
  }
  assert.equal(saves,6000);
  assert.equal(SAVE.relics[23].n,250);
  assert.equal(SAVE.relics[23].wave,1);
  SAVE=Training.load({mastery:{},autoSalv:4,relics:{0:{n:-1,wave:1},100:{n:2,wave:7}}});
  newRun('warrior');
  const base=P.st.maxHp;
  P.bag=Array(BAG_MAX).fill(P.weapon);
  const e=S.enemies[0];
  roll([0,0],()=>kill(e,'slash'));
  kill(e,'slash');
  assert.equal(S.relicDrops.length,1);
  assert.equal(P.bag.length,BAG_MAX);
  assert.equal(JSON.parse(latest).relics[0].wave,1);
  assert.equal(S.relicDrops[0].bonus,'最大HP +15');
  assert.equal(P.st.maxHp,base);
  assert(!drop(11,0).first);
  assert.equal(Relics.earned().length,1);
  newRun('warrior');
  assert.equal(P.st.maxHp,base+15);
  assert.equal(S.relicDrops.length,0);
  const thresholds=[1,4,8,12,18,24];
  for(let i=1;i<24;i++){
    const result=drop(101,i);
    assert.equal(Boolean(result.bonus),thresholds.includes(i+1));
    assert.equal(Relics.earned().length,thresholds.filter(n=>n<=i+1).length);
  }
  S.floor=5;
  Journey.reward(true);
  SAVE=Training.load(JSON.parse(latest));
  for(const c of CLASSES){
    newRun(c.id,6);
    if(c.id==='warrior')assert.equal(S.floor,6);
    assert.equal(P.up.hp,15);
    assert.equal(P.up.xp,.05);
    assert.equal(P.up.skill,.10);
    assert(Math.abs(P.up.edge-.15)<1e-9);
    assert.equal(P.up.plate,.06);
    recalc();recalc();
    assert(Math.abs(P.up.edge-.15)<1e-9);
  }
  console.log('All 24 relics at W1–250, full bag, duplicates, 6 rewards, 8 classes and checkpoint OK');
  for(const id of ['all','forge',...CLASSES.map(c=>c.id)]){
    for(const u of Training.options(id)){
      const max=Training.cap(id,u);
      for(let level=0;level<max;level++){
        const fee=Training.price(id,u,level);
        assert(Number.isInteger(fee)&&fee>0);
        const first=Training.odds(id,u,level);
        assert(first>=30&&first<=85);
        SAVE.training[id][u.key]=level;
        SAVE.gold=fee-1;
        assert.equal(Training.attempt(id,u),undefined);
        assert.equal(SAVE.gold,fee-1);
        // 旧版なら成功が確定した5回目を過ぎても、当落の境界は変わらない。
        SAVE.gold=fee*8;
        for(let i=1;i<=7;i++){
          const failed=roll([first/100],()=>Training.attempt(id,u));
          assert.equal(failed.success,false);
          assert.equal(SAVE.gold,fee*(8-i));
          assert.equal(SAVE.training[id][u.key],level);
        }
        assert(roll([first/100-.00001],()=>Training.attempt(id,u)).success);
        assert.equal(SAVE.gold,0);
        assert.equal(SAVE.training[id][u.key],level+1);
      }
      SAVE.gold=1000000;
      assert.equal(Training.attempt(id,u),undefined);
      assert.equal(SAVE.gold,1000000);
    }
  }
  const [hp]=Training.options('all');
  SAVE.training.all.hp=0;
  SAVE=Training.load({...SAVE,trainingMisses:{all:{hp:4}}});
  assert(!roll([.85],()=>Training.attempt('all',hp)).success);
  SAVE=Training.load(JSON.parse(latest));
  assert(!('trainingMisses' in SAVE));
  assert(!roll([.85],()=>Training.attempt('all',hp)).success);
  assert(roll([.84999],()=>Training.attempt('all',hp)).success);
  const expected=Object.values(Training.budget()).reduce((a,b)=>a+b,0);
  assert.equal(expected,10847674);
  console.log('Training fees, independent rolls, persistence, migration and caps OK. Expected budget',expected);
  // 曲の再生を開始する経路だけを通し、曲名の通知が出ないことを確認する。
  const toast=()=>assert.fail('Unexpected BGM toast');
  SAVE.music=true;
  bgmReady=()=>({c:{currentTime:0},delay:{delayTime:{setValueAtTime:nothing}}});
  bgmGroup=()=>({});
  bgmStop=nothing;
  for (const id of [...THEMES.map(t=>t.music),...BOSSES.map(b=>b.id)]) {
    bgmPlay(id);
    assert.equal(BGM.sg,SONGS[id]);
  }
  console.log('20 exploration and 28 boss BGM changes without song notifications OK');
}
const body=verify.toString();
new Function('assert','Math',src+'\n'+body.slice(body.indexOf('{')+1,-1))(assert,Object.create(Math));
