'use strict';
// 月凪の港の鍛冶屋。職業・部位ごとに強化値と刻印を保存（未作成と +0 を区別）。
const Forge = (() => {
  const slots=['weapon','armor'];
  const names={
    warrior:['潮断ちの大剣','黒潮の鎧'], summoner:['月珊瑚の霊杖','海霧のローブ'],
    ranger:['潮騒の弓','海燕のマント'], mage:['灯台守の魔杖','星波のローブ'],
    paladin:['錨星の戦槌','白波の大盾'], assassin:['潮影の双短剣','夜凪の外套'],
    samurai:['月汐の打刀','潮鉄の胴丸'], alchemist:['蒼炎の投擲瓶','深海のコート']
  };
  const cap=lv=>Math.max(0,(lv-1)*2);
  const level=()=>SAVE.town.portForge||0;
  const number=n=>Number.isSafeInteger(n)&&n>=0?n:0;
  // 作成は確定。強化は目標の段階ごとに独立した抽選を行う。
  const odds=[100,90,80,70,60,50,40,30,20];
  const stones=n=>n<0?0:4+2*n;
  const talents={
    warrior:['area',30], summoner:['summon',2], ranger:['crit',12], mage:['dt_fire',40],
    paladin:['dt_holy',40], assassin:['leech',5], samurai:['affdmg',32], alchemist:['dt_ice',50]
  };
  const seals={
    weapon:[
      {name:'破軍',when:'ボス・精鋭に',max:24,active:(p,e)=>e.boss||e.elite},
      {name:'追討',when:'HP半分以下の敵に',max:36,active:(p,e)=>e.hp<=e.maxHp*.5},
      {name:'満潮',when:'自分のHP80%以上で',max:20,active:p=>p.hp>=p.st.maxHp*.8}
    ],
    armor:[
      {name:'鉄壁',when:'常時',max:12,active:()=>true},
      {name:'不屈',when:'自分のHP半分以下で',max:32,active:p=>p.hp<=p.st.maxHp*.5},
      {name:'静海',when:'自分のHP80%以上で',max:24,active:p=>p.hp>=p.st.maxHp*.8}
    ]
  };
  const key=(id,slot)=>id+'/'+slot;
  const stands=4;
  const onDisplay=(id,slot)=>SAVE.smithy.exhibits.includes(key(id,slot));
  const sealPower=(n,s)=>Math.round(s.max*(n-2)/6);
  const sealText=(slot,n,i)=>{
    const s=seals[slot][i];
    return s.name+'　'+s.when+(slot==='weapon'?'与ダメージ＋':'被ダメージ−')+sealPower(n,s)+'%';
  };
  function factor(it,p,e){
    if(!it.seal)return 1;
    const s=seals[it.slot][it.seal-1];
    return s.active(p,e)?1+(it.slot==='weapon'?1:-1)*sealPower(it.plus,s)/100:1;
  }
  function load(save){
    const old=save.smithy, gear={}, marks={}, exhibits=Array(stands).fill(null);
    for(const {id} of CLASSES)for(const slot of slots){
      const n=old?.gear?.[id]?.[slot];
      if(!save.town.portForge || !Number.isInteger(n) || n<0 || n>cap(save.town.portForge))continue;
      (gear[id]??={})[slot]=n;
      const k=key(id,slot), choice=old?.marks?.[k];
      if(n>=4 && Number.isInteger(choice) && seals[slot][choice])marks[k]=choice;
      const pos=Array.isArray(old?.exhibits)?old.exhibits.indexOf(k):-1;
      if(pos>=0 && pos<stands)exhibits[pos]=k;
    }
    save.smithy={iron:number(old?.iron),stone:number(old?.stone),gear,marks,exhibits};
    if(old?.lantern===1||old?.lantern===2)save.smithy.lantern=old.lantern;
  }
  // 1 は点灯、2 は収納。作成後の出し入れは無料。
  const lampCost={iron:6,stone:2};
  function lantern(expected){
    const {iron,stone,lantern=0}=SAVE.smithy;
    if(expected!==lantern)return '飾りの状態が変わりました。開き直してください。';
    const cost=lantern||GoldWallet.unlimited?{iron:0,stone:0}:lampCost;
    if(iron<cost.iron||stone<cost.stone)return '素材が足りません。武器・防具を分解しましょう。';
    if(!saveStock({iron:iron-cost.iron,stone:stone-cost.stone,lantern:lantern===1?2:1}))
      return '保存できません。素材は消費していません。';
    return '';
  }
  const stock=id=>SAVE.smithy.gear[id]||{};
  const ready=id=>Object.fromEntries(Object.entries(stock(id)).filter(([slot])=>!onDisplay(id,slot)));
  function saveStock(changes){
    const next={...SAVE,smithy:{...SAVE.smithy,...changes}};
    if(!writeSave(next,true))return false;
    SAVE=next;
    return true;
  }
  function display(pos,k){
    const exhibits=SAVE.smithy.exhibits.slice();
    if(!Number.isInteger(pos)||pos<0||pos>=stands)return false;
    if(k!==null){
      if(typeof k!=='string')return false;
      const [id,slot]=k.split('/');
      if(!Object.hasOwn(names,id)||!slots.includes(slot)||k!==key(id,slot)||stock(id)[slot]==null)return false;
      const prev=exhibits.indexOf(k);
      if(prev>=0)exhibits[prev]=exhibits[pos];
    }
    exhibits[pos]=k;
    return saveStock({exhibits});
  }
  function engrave(id,slot,i){
    if(!Number.isInteger(i)||!slots.includes(slot)||!seals[slot][i]||!(stock(id)[slot]>=4))return false;
    return saveStock({marks:{...SAVE.smithy.marks,[key(id,slot)]:i}});
  }
  const total=({iron,stone})=>GoldWallet.unlimited?'鍛鉄 ∞　強化石 ∞':'鍛鉄 '+iron+'　強化石 '+stone;
  function yieldFor(items){
    let iron=0,stone=0;
    for(const it of items){
      if(!slots.includes(it.slot)||it.starter||it.issued||it.forged)continue;
      iron+=[1,2,3,5,8][it.rar];
      stone+=[1,1,2,3,5][it.rar];
    }
    return {iron,stone};
  }
  const earned=m=>m?.iron?'鍛鉄 +'+m.iron+'　強化石 +'+m.stone:'';
  // 手動・自動・満杯時とも、実際にかばんから消えた品だけを加算。
  function recover(items){
    const m=yieldFor(items);
    if(!m.iron)return '';
    const log=S.smithLoot??={iron:0,stone:0};
    for(const key of ['iron','stone']){
      SAVE.smithy[key]+=m[key];
      log[key]+=m[key];
    }
    return earned(m);
  }
  const grade=n=>n===8?{name:'神鋳',c:'#82ffeb'}:RARITY[rarity(n)];
  const weaponEdge=15;
  const rarity=n=>n>=4?4:n>=2?3:2;
  function effects(id,slot,n){
    const percent=(s,v)=>({s,v:v/100});
    if(slot==='armor'){
      const mods=[{s:'regen',v:(5+3*n)/10},percent('spd',4+n)];
      if(n>=2)mods.push(percent('cdr',2+2*n));
      return mods;
    }
    const mods=[percent('atk',6+2*n),percent('aspd',4+2*n)];
    if(n>=2){
      const [s,v]=talents[id];
      mods.push(s==='summon'?{s,v:n>=8?2:1}:percent(s,Math.round(v*(n+4)/12)));
    }
    return mods;
  }
  // +6からは各ウェーブの番号で再計算。持ち替えや再挑戦で補正が累積しない。
  function scaled(cls,slot,n,wave){
    const base=cls.start[slot],depth=n>=6?wave-1:0;
    if(slot==='weapon'){
      const dmg=Math.round(base.dmg*(130+n*12+depth*(15+3*(n-6)))/100);
      if(n!==8)return {dmg};
      // 序盤の威力を維持しつつ、無限編でも同職のレジェンド最高値を上回る。
      const min=Math.ceil(legendWeaponMax(cls,wave)*(100+weaponEdge)/100);
      return {dmg:Math.max(dmg,min)};
    }
    // 防具は刻印を生かす設計。＋6～8はHP・防御とも段階ごとに成長幅が上がる。
    return {
      hp:base.hp+6+n*2+Math.round(depth*(n===8?6.75:n-1)),
      arm:base.arm+1+Math.floor(n/4)+Math.round(depth*(34+6*(n-6))/100)
    };
  }
  function attune(p,wave){
    let worn=false;
    for(const it of [p.weapon,p.armor,...p.bag]){
      if(!it.forged||it.plus<6)continue;
      Object.assign(it,scaled(p.cls,it.slot,it.plus,wave));
      if(it===p.armor)worn=true;
    }
    return worn;
  }
  function equipment(cls,slot,n,wave=1){
    const name=names[cls.id][slots.indexOf(slot)];
    return {...cls.start[slot],...scaled(cls,slot,n,wave),slot,name:n?name+' +'+n:name,forged:true,issued:true,
      plus:n,rar:rarity(n),mods:effects(cls.id,slot,n),seal:n>=4?1+(SAVE.smithy.marks[key(cls.id,slot)]||0):0};
  }
  function outfit(cls,gear=ready(cls.id)){
    const s={...cls.start};
    for(const slot of slots)if(gear[slot]!=null)s[slot]=equipment(cls,slot,gear[slot]);
    return s;
  }
  const firstIron=slot=>slot==='weapon'?18:14;
  function recipe(id,slot){
    if(!level()||!Object.hasOwn(names,id)||!slots.includes(slot))return null;
    const n=stock(id)[slot]??-1;
    if(n>=cap(level()))return null;
    // 開発用は必要数だけをゼロにし、分解で集めた実数と強化の抽選はそのままにする。
    if(GoldWallet.unlimited)return {n,chance:odds[n+1],iron:0,stone:0};
    return {n,chance:odds[n+1],iron:n<0?firstIron(slot):0,stone:stones(n)};
  }
  function craft(id,slot,expected){
    const r=recipe(id,slot),old=SAVE.smithy;
    if(!r||r.n!==expected)return '装備の状態が変わりました。';
    if(old.iron<r.iron||old.stone<r.stone)return '素材が足りません。';
    const ok=r.n<0||Math.random()<r.chance/100;
    const gear=ok?{...old.gear,[id]:{...stock(id),[slot]:r.n+1}}:old.gear;
    if(!saveStock({iron:old.iron-r.iron,stone:old.stone-r.stone,gear}))
      return '保存できません。素材は消費していません。再読み込みしてください。';
    return ok?'':'強化失敗　'+(r.stone?'強化石 −'+r.stone+'個':'素材消費なし')+'。装備は＋'+r.n+'のままです。';
  }
  // 出発前に選んだ分だけを倉庫から移し、戦闘中の保存・再読み込みによる二重所持を防ぐ。
  function depart(id,chosen){
    const keep={...stock(id)}, carried={};
    for(const slot of slots)if(chosen.includes(slot)&&keep[slot]!=null&&!onDisplay(id,slot)){
      carried[slot]=keep[slot];
      delete keep[slot];
    }
    if(!Object.keys(carried).length)return {};
    const next={...SAVE,travel:{id,gear:carried},smithy:{...SAVE.smithy,gear:{...SAVE.smithy.gear,[id]:keep}}};
    if(!writeSave(next,true))return null;
    SAVE=next;
    return carried;
  }
  function settle(returned){
    if(!S.carried||!Object.keys(S.carried).length)return;
    const id=P.cls.id, gear=S.carried;
    delete SAVE.travel;
    S.carried=null;
    if(returned)SAVE.smithy.gear[id]={...stock(id),...gear};
    else for(const slot of Object.keys(gear))delete SAVE.smithy.marks[key(id,slot)];
    S.forgeResult=(returned?'持ち帰った鍛冶装備':'戦闘不能で失った鍛冶装備')+'　'+
      Object.keys(gear).map(slot=>equipment(P.cls,slot,gear[slot]).name).join('・');
  }
  function result(){
    return [S.forgeResult,earned(S.smithLoot)].filter(Boolean).map(t=>'<p class="smith-result">'+t+'</p>').join('');
  }

  return {load,lampCost,lantern,slots,key,level,stock,ready,cap,recipe,firstIron,odds,stones,craft,depart,settle,result,outfit,attune,equipment,grade,
    weaponEdge,seals,sealText,engrave,factor,display,onDisplay,recover,yieldFor,earned,total};
})();
