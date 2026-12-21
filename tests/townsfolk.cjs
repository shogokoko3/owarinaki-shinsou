'use strict';
// node tests/townsfolk.cjs — 人数、経路、長時間のすれ違い、復興時の合流を検証。
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../js/townsfolk.js'),'utf8');
const {Street}=vm.runInNewContext(src+';Townsfolk');
let seed=109;
const random=()=>(seed=seed*16807%2147483647)/2147483647;
const commons=new Set(),locals=new Set();
for(const name of ['square','harbor','fortress','palace','legend']){
  const count=name==='square'?5:name==='harbor'?4:3, limit=name==='square'?10:9;
  const s=new Street(name,random);
  // 少数回の抽選で全員揃うとは限らないため、選択候補も直接確認。
  for(const id of s.locals)locals.add(id);
  const levels=Array(count).fill(0);
  s.populate(levels,5);
  assert.equal(s.people.length,0);
  for(let i=count-1;i>=0;i--){
    for(let lv=1;lv<=5;lv++){
      levels[i]=lv;
      const before=JSON.stringify(s.people);
      const old=s.people.length;
      s.populate(levels,5);
      s.populate(levels,5);
      assert.equal(JSON.stringify(s.people.slice(0,old)),before,'既存の通行人を維持');
      const open=levels.filter(Boolean).length;
      const upgrades=levels.reduce((a,b)=>a+b,0)-open;
      assert.equal(s.people.length,open+Math.floor(upgrades*(limit-count)/(4*count)));
      assert.ok(s.people.filter(p=>!p.local).length>old/2);
      if(s.people.length>=3){
        assert.ok(s.people.slice(0,3).some(p=>!p.local && [2,5,11].includes(p.id)),'夜道を照らす町人');
      }
      for(let j=0;j<55;j++)s.step(1/30);
    }
  }
  for(let run=0;run<5;run++){
    const street=run===0?s:new Street(name,random);
    street.populate(levels,5);
    const {people,links}=street;
    assert.equal(people.length,limit);
    assert.equal(people.filter(p=>p.local).length,2);
    assert.equal(new Set(people.map(p=>[p.local,p.id].join(':'))).size,limit);
    const stops=people.map(p=>new Set([p.at]));
    for(const p of people){
      if(p.local)assert.ok(locals.has(p.id));
      else commons.add(p.id);
    }
    let back=false,front=false,pause=false;
    for(let t=0;t<3600;t++){
      street.step(1/30);
      const claimed=new Set();
      for(const [i,p] of people.entries()){
        stops[i].add(p.at);
        assert.ok(p.x>0&&p.x<100&&p.y>0&&p.y<100);
        const target=p.to??p.at;
        assert.ok(!claimed.has(target),'同じ地点への同時進入');
        claimed.add(target);
        if(p.to!==null){
          assert.ok(links[p.at].includes(p.to));
          if(!p.local&&p.back)back=true;
          if(!p.local&&!p.back)front=true;
        }else if(p.prev!==null)pause=true;
      }
    }
    assert.ok(front&&back&&pause);
    assert.ok(stops.every(v=>v.size>=4),name+'で通行人が停滞');
  }
}
assert.equal(commons.size,12);
assert.equal(locals.size,12);
console.log('OK: 5 districts, 24 designs, staged arrivals, 50 simulated minutes');
