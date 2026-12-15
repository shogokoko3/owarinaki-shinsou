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
  let SAVE=Training.load({mastery:{},gold:991,training:{all:{hp:4}},autoSalv:4});
  assert.equal(SAVE.training.all.hp,4);
  assert.equal(SAVE.gold,991);
  assert.equal(SAVE.trainingMisses.all.hp,0);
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
        SAVE.gold=fee*5;
        let attempts=0, result;
        do{
          assert(attempts<5);
          const newRate=Training.odds(id,u,level,attempts);
          assert.equal(newRate,Math.min(100,first+20*attempts));
          result=roll([.99999],()=>Training.attempt(id,u));
          attempts++;
          assert.equal(SAVE.gold,fee*(5-attempts));
          assert.equal(result.success,newRate===100);
          assert.equal(SAVE.training[id][u.key],level+Number(result.success));
          assert.equal(SAVE.trainingMisses[id][u.key],result.success?0:attempts);
        }while(!result.success);
      }
      SAVE.gold=1000000;
      assert.equal(Training.attempt(id,u),undefined);
      assert.equal(SAVE.gold,1000000);
    }
  }
  const [hp,atk]=Training.options('all');
  SAVE.training.all.hp=SAVE.training.all.atk=0;
  assert(!roll([.85],()=>Training.attempt('all',hp)).success);
  SAVE=Training.load(JSON.parse(latest));
  assert.equal(SAVE.trainingMisses.all.hp,1);
  assert.equal(SAVE.trainingMisses.all.atk,0);
  assert(roll([.84999],()=>Training.attempt('all',atk)).success);
  assert(Training.attempt('all',hp).success);
  assert.equal(SAVE.trainingMisses.all.hp,0);
  const expected=Object.values(Training.budget()).reduce((a,b)=>a+b,0);
  assert(Math.abs(expected-8543385)<100);
  console.log('Training prices, funds, failure protection, persistence, caps OK. Expected budget',expected);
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
