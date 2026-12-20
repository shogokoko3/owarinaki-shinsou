'use strict';
// ゲーム本体と同じ関数で抽選の境界、取得・セーブ、育成の失敗と成功を再現する。
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8');
const src=['data','abyss','descent','relics','core','pathattacks','treasure','allies','town','training','music','soundtrack'].map(read).join('\n');
function verify(){
  const nothing=()=>{}, recordMonster=nothing, banner=nothing, sfx=nothing, markBag=nothing;
  let toast=nothing; // 撃破時には宝箱の回収通知が出ることがある。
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
  const ticket=(w,t)=>roll([Relics.chance(w)*.99999,(t+.5)/66],()=>Relics.roll(w));
  const drop=(w,i)=>ticket(w,i<30?2*i:i+30);
  assert.equal(Relics.total,36);
  assert.equal(Relics.normalTotal,30);
  assert.equal(Relics.chance(1),.00001);
  assert.equal(Relics.chance(100),.0000298);
  assert(Relics.chance(1e6)<.0000498);
  S=freshState('play');
  for(let f=1;f<=250;f++) {
    assert(Relics.chance(f)<Relics.chance(f+1));
    assert(!roll([Relics.chance(f)],()=>Relics.roll(f)));
    const hits=Array(36).fill(0);
    for(let t=0;t<66;t++)hits[ticket(f,t).id]++;
    assert.deepEqual(hits,[...Array(30).fill(2),...Array(6).fill(1)]);
  }
  assert.equal(saves,66*250);
  assert.equal(SAVE.relics[35].n,250);
  assert.equal(SAVE.relics[23].n,500);
  assert.equal(SAVE.relics[23].wave,1);
  for(const w of [5,50,100,105,200,1e6]){
    for(const [i,mult] of [80,120,1000].entries()){
      const p=Relics.chestChance(w,i);
      assert.equal(p,Relics.chance(w)*mult);
      assert(!roll([p],()=>Relics.roll(w,true,i)));
      for(const [t,id] of [[0,0],[59,29],[60,30],[65,35]]){
        const hit=roll([p*.99999,(t+.5)/66],()=>Relics.roll(w,true,i));
        assert.equal(hit.id,id);assert(hit.saved);
      }
    }
  }
  assert.deepEqual([0,1,2].map(tier=>Treasure.info('100:'+tier).rate),['0.2384%','0.3576%','2.98%']);
  console.log('Chest relics OK: normal x1, hit x1.5, jackpot x12.5, unchanged ticket weights, W5 to infinite');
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
  const close=(a,b)=>assert(Math.abs(a-b)<1e-9,a+' vs '+b);
  const oldSave=JSON.parse(latest);
  // 神秘だけを先に6種集めても、通常の報酬は1段階も進まない。
  SAVE=Training.load({mastery:{}});
  newRun('mage');
  const before=P.st.maxHp;
  for (const [i,key,value] of [[32,'skill',.30],[35,'gateRevive',1],[31,'ward',.08],
    [33,'hunt',.25],[34,'aspd',.20],[30,'edge',.15]]) {
    assert(drop(11,i).bonus);
    close(P.up[key],value);
    assert(!drop(12,i).bonus);
    close(P.up[key],value);
    assert.equal(Relics.earned().length,0);
    assert.equal(P.st.maxHp,before);
  }
  close(P.st.skill,.30);
  assert.equal(drop(18,29).bonus,'最大HP +15');
  assert.equal(Relics.earned().length,1);
  assert.equal(P.st.maxHp,before);
  hurtPlayer(999999);
  assert.equal(P.hp,Math.round(before*.5));
  assert.equal(P.up.gateRevive,0);
  assert(!drop(20,35).bonus);
  assert.equal(P.up.gateRevive,0);
  SAVE=Training.load(JSON.parse(latest));
  SAVE.mastery.mage=1e6;
  newRun('mage');
  assert(P.revive);
  hurtPlayer(999999);
  assert(!P.revive);
  assert.equal(P.up.gateRevive,1);
  P.inv=0;
  hurtPlayer(999999);
  assert.equal(P.up.gateRevive,0);
  assert.equal(P.hp,Math.round(P.st.maxHp*.5));
  SAVE=Training.load(oldSave);
  newRun('warrior');
  for(let i=1;i<24;i++){
    assert(drop(101,i).bonus);
    assert.equal(Relics.earned().length,i+1);
  }
  SAVE=Training.load(JSON.parse(latest));
  assert.equal(Object.keys(SAVE.relics).length,24);
  assert.deepEqual(SAVE.relics[0],{wave:1,n:2,owned:2});
  const legacy=Training.load({relics:{0:{wave:7,n:4},35:{wave:15,n:2}}});
  assert.equal(legacy.relics[0].owned,4);
  assert.equal(legacy.relics[35].owned,2);
  legacy.relics[0].owned--;
  assert(!Relics.acquire(legacy,0,25));
  assert(Relics.acquire(legacy,31));
  assert.deepEqual(Training.load(JSON.parse(JSON.stringify(legacy))).relics[0],{wave:7,n:5,owned:4});
  assert.deepEqual(legacy.relics[31],{wave:0,n:1,owned:1});
  assert.equal(Relics.earned().length,24);
  close(Training.bonuses('warrior').edge,.15);
  for(let i=24;i<36;i++){
    const result=drop(250,i);
    assert.equal(result.id,i);
    assert(result.bonus);
    assert.equal(Relics.earned().length,Math.min(30,i+1));
  }
  assert(!drop(251,35).bonus);
  assert(!drop(251,29).bonus);
  assert.equal(Relics.earned().length,30);
  S.floor=5;
  Journey.reward(true);
  SAVE=Training.load(JSON.parse(latest));
  const relicStats={hp:25,spd:.06,regen:.6,xp:.08,atk:.05,armor:2,aspd:.25,edge:.30,
    area:.06,crit:.04,bond:.15,plate:.06,cdr:.03,affdmg:.1,skill:.4,ward:.1,leech:.01,hunt:.33,gateRevive:1};
  for(const c of CLASSES){
    newRun(c.id,6);
    assert.equal(S.floor,1);
    recalc();recalc();
    for(const [key,value] of Object.entries(relicStats))close(P.up[key],value);
  }
  console.log('W1–250, 30 regular milestones, 6 independent instant powers, revival, duplicates, old saves, 8 jobs and W1 restart OK');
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
  toast=()=>assert.fail('Unexpected BGM toast');
  SAVE.music=true;
  bgmReady=()=>({c:{currentTime:0},delay:{delayTime:{setValueAtTime:nothing}}});
  bgmGroup=()=>({});
  bgmStop=nothing;
  for (const id of [...THEMES.map(t=>t.music),...BOSSES.map(b=>b.id)]) {
    bgmPlay(id);
    assert.equal(BGM.sg,SONGS[id]);
  }
  console.log('20 exploration and 31 boss BGM changes without song notifications OK');
}
const body=verify.toString();
new Function('assert','Math',src+'\n'+body.slice(body.indexOf('{')+1,-1))(assert,Object.create(Math));
