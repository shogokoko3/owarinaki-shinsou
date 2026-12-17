'use strict';
// node tests/town.cjs — 実際のセーブを使わず復興費・永続効果と保存失敗を検証。
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'../js',f+'.js'),'utf8');
const source=['data','descent','core','relics','town','training','allies'].map(read).join('\n');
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
    assert.equal(SAVE.town[id],n+1);
    if(n===0&&i<4)assert.equal(Town.saleBonus(),0);
  }
  assert.equal(Town.saleBonus(),n===4?20:10);
  assert.equal(Town.capacity(),13+n);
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
const harbor=['beacon','shipyard','garden'],fort=['gate','range','armory'];
const royal=['palace','library','opera'],legend=['tree','roost','skyport'];
const districts=[harbor,fort,royal,legend];
const amounts=[953600,900000,900000,450000];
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
SAVE.gold=4050000-846400;
fail=true;
assert(Town.restore('beacon',0));
fail=false;
assert.equal(SAVE.gold,3203600);
assert.equal(SAVE.town.beacon,0);
assert(Town.restore('beacon',1));
for(const [i,group] of districts.entries()){
  const start=SAVE.gold;
  for(const id of group.slice().reverse()){
    for(let lv=0;lv<5;lv++){
      if(i<3)assert(Town.restore(districts[i+1][0],0));
      const balance=SAVE.gold;
      assert.equal(Town.restore(id,lv),'');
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
assert.equal(Object.keys(SAVE.town).length,17);
assert.equal(Object.values(SAVE.town).reduce((a,n)=>a+n),85);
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
console.log('City OK: four districts, prerequisites, costs, 60 upgrades and all 12 new bonuses');
