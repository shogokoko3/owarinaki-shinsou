'use strict';
// node tests/town.cjs — 実際のセーブを使わず復興費・永続効果と保存失敗を検証。
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'../js',f+'.js'),'utf8');
const source=['data','abyss','descent','core','pathattacks','relics','town','forge','training','allies'].map(read).join('\n');
const ui=read('ui');
const write=ui.slice(ui.indexOf('function writeSave('),ui.indexOf('// ---------- BGM'));
const test=fs.readFileSync(__filename,'utf8').split('// BODY').pop();
vm.runInNewContext(source+'\n'+write+'\n'+test,{assert,console});
process.exit(0);
// BODY

const nothing=()=>{},recordMonster=nothing,banner=nothing,toast=nothing,sfx=nothing,markBag=nothing;
const SAVE_KEY='fake';
let savedCopy=null,raw=null,fail=false;
const localStorage={
  getItem(){return raw;},
  setItem(key,data){if(fail)throw Error('quota');raw=data;}
};
const fixture={clock:9,smith:1.1,inn:-2,market:'5',stars:3};
const invalid=Training.load({town:fixture});
assert.deepEqual(invalid.town,{inn:0,smith:0,market:0,stars:3,clock:5});
const old={gold:299,mastery:{},best:{mage:{floor:40}},evos:{},bestiary:{slime:123},training:{all:{hp:2}},autoSalv:-1};
let SAVE=Training.load(old);
assert.equal(Town.population(),0);
assert(!Town.blessing.active);
assert.equal(Town.capacity(),12);
assert.equal(Town.saleBonus(),0);
assert(Town.restore('inn',0));
assert.equal(SAVE.gold,299);
SAVE.gold=846400;
fail=true;
assert(Town.restore('inn',0));
fail=false;
assert.equal(SAVE.gold,846400);
assert.equal(SAVE.town.inn,0);
raw='{}';
assert(Town.restore('inn',0));
assert.equal(raw,'{}');
raw=null;
assert(Town.restore('__proto__',0));
const ids=['inn','smith','market','stars','clock'];
const base=[300,500,800,1200,1800];
for(let n=0;n<5;n++){
  for(const [i,id] of ids.entries()){
    const before=SAVE.gold;
    assert.equal(Town.restore(id,n),'');
    assert(Town.restore(id,n)); // 二重決済
    assert.equal(SAVE.gold,before-base[i]*[1,4,14,45,120][n]);
    SAVE=Training.load(JSON.parse(raw));
    assert.equal(Town.population(),n*5+i+1);
    assert(!Town.blessing.active);
    assert.equal(SAVE.town[id],n+1);
    if(n===0&&i<4)assert.equal(Town.saleBonus(),0);
  }
  assert.equal(Town.saleBonus(),n===4?20:10);
  assert.equal(Town.capacity(),13+n);
  // 星灯りの街の旧施設は、セーブ再読込後も同じ攻撃力補正を持つ。
  const stats={};
  Town.apply(stats);
  assert.equal(stats.atk,(n+1)/100);
  assert.equal(Forge.level(),0);
}
assert.equal(SAVE.gold,0);
assert.equal(SAVE.best.mage.floor,40);
assert.equal(SAVE.bestiary.slime,123);
assert.equal(SAVE.training.all.hp,2);
for(const id of ids)assert(Town.restore(id,5));
for(const c of CLASSES){
  newRun(c.id);
  recalc();recalc();
  assert.equal(P.up.hp,35);
  assert.equal(P.up.atk,.05);
  assert.equal(P.up.skill,.10);
  assert.equal(P.up.cdr,.05);
  assert.equal(P.lv,1);
  assert.equal(S.floor,1);
  assert.equal(S.quota,32);
}
for(let n=0;n<18;n++)gotItem(P.weapon);
assert.equal(P.bag.length,17);
assert.equal(S.salvN,1);
assert.equal(Training.settle(true).total,0);
const amount=Training.estimate();
const sold=Training.settle(false);
assert.equal(sold.rows[0].amount,7);
assert.equal(amount,sold.total.toLocaleString('ja-JP')+' G');
assert.equal(SAVE.gold,sold.total);
console.log('Town OK: legacy save, storage errors, stale quotes, 25 levels, 8 jobs, bag and sales');

// 復興済みの旧セーブから新しい4地区を順に建設する。
const harbor=['beacon','shipyard','garden','portForge'],fort=['gate','range','armory'];
const royal=['palace','library','opera'],legend=['tree','roost','skyport'];
const districts=[harbor,fort,royal,legend];
const amounts=[1053600,900000,900000,450000];
const plaza=Object.fromEntries(ids.map(k=>[k,5]));
SAVE=Training.load({town:{...plaza,inn:4,beacon:5,skyport:5},gold:4000000});
assert(Town.restore('beacon',0));
newRun('warrior');
assert.equal(P.up.area,0);
assert.equal(P.up.edge,0);
assert.equal(SAVE.gold,4000000);
SAVE=Training.load({...old,town:{...plaza},gold:22399});
assert(Town.restore('beacon',0));
assert.equal(SAVE.gold,22399);
SAVE.gold=4150000-846400;
fail=true;
assert(Town.restore('beacon',0));
fail=false;
assert.equal(SAVE.gold,3303600);
assert.equal(SAVE.town.beacon,0);
assert(Town.restore('beacon',1));
let population=25;
for(const [i,group] of districts.entries()){
  const start=SAVE.gold;
  for(const id of group.slice().reverse()){
    for(let lv=0;lv<5;lv++){
      if(i<3)assert(Town.restore(districts[i+1][0],0));
      const balance=SAVE.gold;
      assert(!Town.blessing.active);
      if(population===89){
        fail=true;
        assert(Town.restore(id,lv));
        fail=false;
        assert.equal(Town.population(),89);
        assert(!Town.blessing.active);
        assert.equal(Journey.payout(100,0),155);
        assert.equal(Relics.chance(100),.0000298);
      }
      assert.equal(Town.restore(id,lv),'');
      assert.equal(Town.population(),++population);
      assert.equal(Town.blessing.active,population===90);
      assert(SAVE.gold<balance);
      assert(Town.restore(id,lv));
      SAVE=Training.load(JSON.parse(raw));
      assert.equal(SAVE.town[id],lv+1);
      assert.equal(Town.saleBonus(),20);
      assert.equal(Town.capacity(),17);
    }
    assert(Town.restore(id,5));
  }
  assert.equal(start-SAVE.gold,amounts[i]);
}
assert.equal(SAVE.gold,0);
assert.equal(Object.keys(SAVE.town).length,18);
assert.equal(Object.values(SAVE.town).reduce((a,n)=>a+n),90);
const final={area:.05,spd:.05,regen:.5,ward:.02,crit:.03,armor:5,bond:.1,affdmg:.05,aspd:.05,plate:.05,hunt:.1,edge:.05};
for(const c of CLASSES){
  newRun(c.id);
  recalc();recalc();
  for(const [k,v] of Object.entries(final))assert.equal(P.up[k],v,c.id+' '+k);
  assert.equal(P.lv,1);
  assert.equal(P.up.xp,0);
  assert.equal(S.floor,1);
  const role=Allies.roles[c.id][0];
  assert.equal(Allies.maxHp(role,30),Math.round(role.hp*1.1));
}
SAVE.training.forge.bond=5;
assert.equal(Training.bonuses('warrior').bond,.2);
console.log('City OK: four districts, prerequisites, costs, 65 upgrades and all 12 new bonuses');

// 完成済みの旧セーブでも自動適用。どの施設が最後でも全施設が必要。
const finished=JSON.parse(raw);
const legacyTown={...finished.town};
delete legacyTown.portForge;
SAVE=Training.load({...finished,town:legacyTown});
assert.equal(SAVE.town.portForge,5);
assert(Town.blessing.active);
assert.equal(Town.describe(Town.city()).done,5);
SAVE=Training.load({town:{...legacyTown,garden:4}});
assert.equal(SAVE.town.portForge,0);
assert(Town.restore('gate',0));
for(const id of Object.keys(finished.town)){
  SAVE=Training.load({...finished,town:{...finished.town,[id]:4}});
  assert(!Town.blessing.active);
  assert.equal(Journey.payout(1,0),31);
  assert.equal(Relics.chance(1),.00001);
}
SAVE=Training.load(JSON.parse(raw));
assert.equal(Town.population(),90);
assert(Town.blessing.active);
assert(Town.summary().includes('星冠の祝福'));
for(const c of CLASSES) {
  newRun(c.id);
  assert(Town.blessing.active);
  assert.equal(Town.saleBonus(),20);
  assert.equal(Journey.reward(false),37);
  assert.equal(Journey.reward(false),0);
  S.floor=5;
  assert.equal(Journey.reward(true),102+165);
  assert.equal(S.firstPrize,165);
  assert.equal(S.bounty,37+102+165);
}
assert.equal(SAVE.gold,8*(37+102+165));
assert.equal(Array.from({length:100},(_,i)=>Journey.payout(i+1,0)).reduce((a,b)=>a+b),10470);
assert.equal(Journey.payout(101,0),126);
assert.equal(Journey.payout(105,0),186);
assert.equal(Journey.payout(5,10),138);
assert.equal(Journey.prize(5,10),180);
const random=Math.random;
try {
  for(const w of [1,100,101,250,1e6]){
    const base=(49+Math.min(100,w)+100*Math.max(0,w-100)/Math.max(100,w))/5e6;
    assert.equal(Relics.chance(w),base*1.5);
    for(const [tier,mult] of [80,120,1000].entries()){
      assert.equal(Relics.chestChance(w,tier),base*1.5*mult);
    }
    Math.random=()=>base*1.5;
    assert(!Relics.roll(w));
    for(const [ticket,id] of [[0,0],[65,35]]){
      const rolls=[base*1.25,(ticket+.5)/66];
      Math.random=()=>rolls.shift();
      assert.equal(Relics.roll(w).id,id);
    }
  }
} finally {Math.random=random;}
SAVE=Training.load(JSON.parse(raw));
assert.equal(Relics.chance(100),.0000298*1.5);
assert.equal(SAVE.relics[35].n,5);
console.log('Blessing OK: population 0–90, saved completion, trials, infinite rewards and both relic tiers');

// 開港前の素材集めと、初期装備の分解を繰り返しても素材を得られないこと。
SAVE=Training.load({...old,town:{},gold:100000,smithy:undefined});
newRun('warrior');
assert(Forge.craft('warrior','weapon',-1));
assert(Forge.lantern(0)); // 素材不足
assert.equal(returnPlan().sale,0);
const loot=makeItem('armor',1,2,P.cls);
P.bag=[loot];
assert.equal(returnPlan().sale,Training.salePrice(loot));
S.cleared=1;
const proceeds=returnPlan().sale;
assert.equal(proceeds,Training.saleItems(false).reduce((n,item)=>n+Training.salePrice(item),0));
assert.equal(Training.settle(true).total,proceeds);
SAVE.gold-=proceeds;
S.cleared=0;P.bag=[];
assert.equal(Forge.recover([P.weapon,P.armor,P.acc]),'');
assert.equal(Forge.recover([{slot:'armor',issued:true,rar:4}]),'');
for(const slot of ['weapon','armor'])for(let rar=0;rar<5;rar++)
  Forge.recover([makeItem(slot,1,rar,P.cls)]);
assert.deepEqual(SAVE.smithy,{iron:38,stone:24,gear:{},marks:{},exhibits:[null,null,null,null]});
SAVE=Training.load({...SAVE,town:plaza});
assert.equal(Town.restore('portForge',0),'');
const initial=JSON.stringify(SAVE.smithy);
fail=true;
assert(Forge.lantern(0));
assert(Forge.craft('warrior','weapon',-1));
assert.equal(JSON.stringify(SAVE.smithy),initial);
fail=false;
assert.equal(Forge.craft('warrior','weapon',-1),'');
assert(Forge.craft('warrior','weapon',-1));
assert(Forge.craft('warrior','weapon',0));
assert.equal(Forge.craft('warrior','armor',-1),'');
assert.equal(SAVE.smithy.iron,6);
assert(Forge.craft('mage','armor',-1));
fail=true;
assert.equal(Forge.depart('warrior',['weapon']),null);
assert.equal(Forge.stock('warrior').weapon,0);
fail=false;
for(let lv=1;lv<5;lv++){
  assert.equal(Town.restore('portForge',lv),'');
  assert.equal(Forge.cap(lv+1),2*lv);
}
SAVE.smithy.iron=1000; SAVE.smithy.stone=3000;
const rollAt=(v,action)=>{
  const previous=Math.random;
  try{ Math.random=()=>v;return action(); }finally{ Math.random=previous; }
};
assert.deepEqual(Forge.odds,[100,90,80,70,60,50,40,30,20]);
const unchanged=JSON.stringify(SAVE.smithy);
fail=true;
assert.match(rollAt(.99,()=>Forge.craft('warrior','weapon',0)),/保存/);
assert.match(rollAt(.01,()=>Forge.craft('warrior','weapon',0)),/保存/);
assert.equal(Forge.display(0,'warrior/weapon'),false);
assert.equal(JSON.stringify(SAVE.smithy),unchanged);
fail=false;
assert.equal(Forge.display(0,'mage/weapon'),false);
assert.equal(Forge.display(0,'warrior/weapon'),true);
assert.equal(Forge.display(1,'warrior/armor'),true);
assert.equal(Forge.display(1,'warrior/weapon'),true);
SAVE=Training.load(JSON.parse(raw));
assert.deepEqual(SAVE.smithy.exhibits,['warrior/armor','warrior/weapon',null,null]);
assert.deepEqual(Forge.depart('warrior',['armor','weapon']),{});
assert.deepEqual(Forge.ready('warrior'),{});
assert(Forge.display(0,null)&&Forge.display(1,null));
for(const c of CLASSES){
  for(const slot of ['weapon','armor']){
    if(c.id!=='warrior')assert.equal(Forge.craft(c.id,slot,-1),'');
    const start=SAVE.smithy.stone;
    assert(!Forge.engrave(c.id,slot,1));
    for(let i=0;i<8;i++){
      const limit=Forge.odds[i+1]/100,attempt=()=>Forge.craft(c.id,slot,i);
      assert.match(rollAt(limit,attempt),/失敗/);
      assert.equal(Forge.stock(c.id)[slot],i);
      assert.equal(rollAt(limit-1e-6,attempt),'');
      assert(Forge.craft(c.id,slot,i));
      if(i===3)assert(Forge.engrave(c.id,slot,1));
    }
    assert.equal(start-SAVE.smithy.stone,176);
    assert(Forge.craft(c.id,slot,8));
  }
  SAVE=Training.load(JSON.parse(raw));
  const both=Forge.depart(c.id,['weapon','armor']);
  assert.deepEqual(JSON.parse(raw).smithy.gear[c.id],{});
  newRun(c.id,null,both);
  assert(P.weapon.dmg>c.start.weapon.dmg && P.armor.hp>c.start.armor.hp);
  assert.equal(P.weapon.dtype,c.start.weapon.dtype);
  assert.equal(P.weapon.cd,c.start.weapon.cd);
  assert.equal(Forge.grade(P.weapon.plus).name,'神鋳');
  assert.equal(P.weapon.seal,2);
  assert.equal(P.armor.seal,2);
  assert.equal(P.weapon.mods.length,3);
  assert(P.st.atk>=.22&&P.st.aspd>=.2&&P.st.cdr>=.18);
  // 実際に攻撃・被弾した数値に刻印が反映されるか。同一の乱数と敵で比べる。
  const target=S.enemies[0];
  target.maxHp=100000;target.hp=50000;
  const attack=()=>rollAt(.95,()=>hitEnemy(target,100,P.weapon.dtype,{dot:true}));
  const enhanced=attack();
  P.weapon.seal=0;
  assert(Math.abs(enhanced-attack()*1.36)<1.3);
  P.weapon.seal=2;
  const hurt=()=>{
    P.inv=0;P.hp=P.st.maxHp/2;
    const start=P.hp;hurtPlayer(35);return start-P.hp;
  };
  const blocked=hurt();
  P.armor.seal=0;
  assert(Math.abs(blocked-hurt()*.68)<1);
  P.armor.seal=2;
  for(const k of ['weapon','armor']){
    for(let i=0;i<3;i++){
      const it={...P[k],seal:i+1};
      const f=(hp,elite=false)=>Forge.factor(it,{hp,st:{maxHp:100}},{hp,maxHp:100,elite});
      if(k==='weapon'){
        assert.equal(f(65,true),i===0?1.24:1);
        assert.equal(f(50),i===1?1+.36:1);
        assert.equal(f(80),i===2?1.2:1);
      }else{
        assert.equal(f(50),[.88,1-.32,1][i]);
        assert.equal(f(80),[.88,1,.76][i]);
      }
    }
  }
  const first=P.weapon.dmg,defense=P.armor.arm;
  // 同職、得意属性、最高威力、最短間隔、最大評価の4効果を同時に持つドロップと比較する。
  const dtype=c.start.weapon.dtype;
  const bestRoll=1-Number.EPSILON;
  const fastest=rollAt(0,()=>makeItem('weapon',1,4,c,dtype)).cd;
  for(const wave of [...Array.from({length:1000},(_,i)=>i+1),10000,1000000]){
    Forge.attune(P,wave);
    const top=rollAt(bestRoll,()=>makeItem('weapon',wave,4,c,dtype));
    top.cd=fastest;
    const rolls=modPool(c,dtype).map(s=>({s,v:rollAt(bestRoll,()=>rollMod(s,wave,4))}));
    top.mods=rolls.sort((a,b)=>modScore(b,top)-modScore(a,top)).slice(0,4);
    assert(P.weapon.dmg*100>=top.dmg*115);
    assert(P.weapon.dmg/P.weapon.cd>top.dmg/top.cd);
    assert(upRatio(top)<0 && !isUpgrade(top),c.id+' W'+wave);
    const prev=Forge.equipment(c,'armor',7,wave);
    assert(P.armor.hp>prev.hp && P.armor.arm>=prev.arm);
  }
  beginWave(100);
  assert.equal(P.weapon.dmg,Math.ceil(Math.round(c.start.weapon.dmg*14.86*1.45*1.1)*115/100));
  assert.equal(P.armor.hp,c.start.armor.hp+690);
  assert.equal(P.armor.arm,defense+46);
  const high=rollAt(bestRoll,()=>makeItem('armor',100,4,c));
  assert(P.armor.hp<high.hp && P.armor.arm<high.arm);
  const scaled=P.weapon.dmg;
  Forge.attune(P,100);assert.equal(P.weapon.dmg,scaled);
  P.bag.push(P.weapon);P.weapon=makeItem('weapon',100,2,c);
  const ordinary=P.weapon.dmg;
  beginWave(101);
  assert.equal(P.weapon.dmg,ordinary);
  assert(P.bag[0].dmg>scaled);
  P.weapon=P.bag.pop();
  assert.equal(Training.salePrice(P.weapon)+salvageXp(P.armor),0);
  assert.equal(Forge.recover([P.weapon,P.armor]),'');
  Forge.settle(true);
  assert.deepEqual(Forge.stock(c.id),{weapon:8,armor:8});
  const single=Forge.depart(c.id,['weapon']);
  newRun(c.id,null,single);
  assert.equal(P.weapon.dmg,first);
  assert.equal(P.armor.name,c.start.armor.name);
  Forge.settle(false);Forge.settle(true);
  assert.deepEqual(Forge.stock(c.id),{armor:8});
  assert.equal(SAVE.smithy.marks[c.id+'/weapon'],undefined);
}
assert(writeSave());
SAVE=Training.load(JSON.parse(raw));
assert.deepEqual(Forge.stock('mage'),{armor:8});
console.log('Forge OK: odds, failures, seals in combat, display, all jobs +0–8, W100 growth, return, loss and reload');
