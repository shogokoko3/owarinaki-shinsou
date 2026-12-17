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
