'use strict';
// ボスの力は1枠。無限で再登場する最初の12体にも力を持たせる。
const Treasure = (() => {
  const powers = {
    tidewyrm:  ['海竜の息吹','敵を貫く冷気で減速させる','beam','ice',2.5],
    pyrebird:  ['不死鳥の羽雨','三方向に炎の羽根を放つ','fan','fire',2.9],
    starregent:['砕星の剣','周囲を斬撃の輪で薙ぎ払う','ring','slash',2.6],
    warden5:  ['千瞳の光線','最寄りの敵を貫く聖光','beam','holy',3.2],
    warden6:  ['翠毒の牙','命中した敵を2秒間、毒で蝕む','venom','dark'],
    warden7:  ['砂塵の震脚','足元から衝撃波で押し返す','quake','blunt',3.8],
    warden8:  ['獅子の炎冠','敵が集まる場所に火柱を立てる','pillar','fire',3.6],
    warden9:  ['水鏡の鱗','20%で攻撃を防ぎ、氷で反撃','mirror','ice'],
    warden10: ['禁書の一節','闇の光線で敵を貫く','beam','dark',2.8],
    warden11: ['紫電の翼','最大6体へ連鎖する雷','chain','thunder',3.4],
    warden12: ['黒鉄の鎖','重力で敵を一か所に集める','gravity','blunt',3.5],
    warden13: ['月蝕の環','周囲を闇の輪で薙ぎ払う','ring','dark',3.2],
    warden14: ['白骨の砲列','貫通する三連砲撃','fan','pierce',3.6],
    warden15: ['戦灰の陣','炎の輪で包囲を破る','ring','fire',3.5],
    warden16: ['極光の輪','氷の輪で周囲の敵を遅くする','ring','ice',3.4],
    warden17: ['星喰い','敵の集団に闇の柱を落とす','pillar','dark',3],
    warden18: ['天秤の裁き','三方向に裁きの光を放つ','fan','holy',3.2],
    warden19: ['虚無の渦','周囲の敵を闇に引き寄せる','gravity','dark',3],
    warden20: ['深淵の双星','聖光と闇の波で同時攻撃','duality','holy',3.5],
    skelking: ['骸の槍','骨の槍で敵を貫く','beam','pierce',2.6],
    slimequeen:['沼の雫','命中した敵を2秒間、毒で蝕む','venom','dark'],
    goblinking:['略奪の刃','三方向に刃を飛ばす','fan','slash',3.1],
    flamebeast:['業火の爪','敵の集団に火柱を落とす','pillar','fire',3.3],
    colossus: ['岩窟崩し','足元から衝撃波で押し返す','quake','blunt',3.2],
    frostwyrm:['氷晶の息吹','貫通する氷の息で減速','beam','ice',2.9],
    abysseye: ['深淵の視線','闇の光線で敵を貫く','beam','dark',2.7],
    thunderbird:['雷鳴の羽','最大6体へ連鎖する雷','chain','thunder',3.2],
    deathknight:['亡騎の大剣','周囲を斬撃の輪で薙ぎ払う','ring','slash',3],
    demonlord:['魔界の門','敵を闇の渦に引き寄せる','gravity','dark',3.1],
    hydra:    ['大蛇の毒牙','命中した敵を2秒間、毒で蝕む','venom','dark'],
    fallen:   ['堕天の翼','聖光と闇の波で同時攻撃','duality','holy',3.8],
  };
  function gift(id, floor) {
    const [name,desc,kind,ty,period] = powers[id];
    return {name,desc,kind,ty,period,cd:.65,until:floor+5};
  }
  // 出現率（%）。通常・当たり・大当たりの順で図鑑にも同じ値を表示する。
  const hit=17, jackpot=1;
  const appearance=Object.freeze([100-hit-jackpot,hit,jackpot]);
  const grade = r => r < jackpot/100 ? 2 : r < (jackpot+hit)/100 ? 1 : 0;
  const minimum = [[3,2],[4,3,2],[4,4,3,3,2]];
  const labels=['通常','当たり','大当たり'];
  const fieldRate=elite=>elite ? .10 : .01;
  // 箱の中のゴールド。装備の換金額やウェーブ突破報酬とは独立して開封時に抽選。
  function goldRange(floor,tier){
    const coinLow=(15+floor)*[1,2,5][tier];
    return {coinLow,coinHigh:coinLow*2};
  }
  function rollGold(floor,tier){
    const {coinLow,coinHigh}=goldRange(floor,tier);
    return coinLow+Math.floor(Math.random()*(coinHigh-coinLow+1));
  }
  // 同じウェーブ・等級の未開封箱はまとめて保存する。中身は開封時まで未抽選。
  const validKey=k=>typeof k==='string'&&/^[1-9]\d{0,15}:[012]$/.test(k)&&
    Number.isSafeInteger(Number(k.split(':')[0]))&&Number(k.split(':')[0])%5===0;
  function entries(save=SAVE){
    return Object.entries(save.chests||{}).filter(([k,n])=>validKey(k)&&Number.isSafeInteger(n)&&n>0);
  }
  function adjust(save,key,delta){
    const n=(save.chests?.[key]||0)+delta;
    if(!validKey(key)||!Number.isSafeInteger(n)||n<0||n>1e12)throw Error('宝箱の所持数を確認できません。');
    save.chests={...save.chests};
    if(n)save.chests[key]=n;
    else delete save.chests[key];
  }
  function info(key){
    if(!validKey(key))throw Error('宝箱を確認できません。');
    const [floor,tier]=key.split(':').map(Number);
    const sale=rar=>Training.salePrice({fl:floor,rar});
    const count=minimum[tier].length;
    const {coinLow,coinHigh}=goldRange(floor,tier);
    const saleLow=minimum[tier].reduce((s,r)=>s+sale(r),0),saleHigh=count*sale(4);
    return {key,floor,tier,count,label:labels[tier],coinLow,coinHigh,saleLow,saleHigh,
      low:saleLow+coinLow,high:saleHigh+coinHigh,rate:Number((Relics.chestChance(floor,tier)*100).toFixed(6))+'%'};
  }
  function storeBoxes(boxes){
    if(!boxes.length||!boxes.every(canChoose))return false;
    const next={...SAVE};
    for(const box of boxes)adjust(next,box.floor+':'+box.tier,1);
    // 保管庫と冒険中の一覧を一度に確定する。保存できなければ元の箱を残す。
    const {chest,chestQueue,lastChest,packed,breakT}=S;
    for(const box of boxes)box.packed=true;
    S.packed+=boxes.length;
    S.lastChest=boxes[boxes.length-1];
    S.chestQueue=S.chestQueue.filter(b=>!b.packed);
    if(S.chest.packed)nextBox(true);
    if(!writeSave(next,true)){
      Object.assign(S,{chest,chestQueue,lastChest,packed,breakT});
      for(const box of boxes)delete box.packed;
      return false;
    }
    SAVE=next;
    return true;
  }
  const pack=box=>storeBoxes([box]);
  const packAll=()=>storeBoxes([S.chest,...S.chestQueue]);
  function reward(next,floor,tier){
    const rarities=minimum[tier].map(min=>rollRarity(min,floor));
    const sale=rarities.reduce((s,rar)=>s+Training.salePrice({fl:floor,rar}),0);
    const chestGold=rollGold(floor,tier), gold=sale+chestGold;
    next.gold+=gold;
    const relic=Relics.draw(floor,true,tier);
    if(relic!==undefined&&next.relics[relic])next.relics[relic]={...next.relics[relic]};
    const first=relic!==undefined&&Relics.acquire(next,relic,floor);
    return {rarities,gold,sale,chestGold,relic,first};
  }
  // 全種類の在庫を先に照合し、個別と同じ抽選をして最後に1度だけ保存する。
  function unpackMany(lots){
    if(!Array.isArray(lots)||!lots.length)throw Error('宝箱を選んでください。');
    const next={...SAVE,relics:{...SAVE.relics}};
    for(const {key,qty} of lots){
      if(!Number.isSafeInteger(qty)||qty<=0)throw Error('個数を確認してください。');
      adjust(next,key,-qty);
    }
    const rewards=[];
    for(const {key,qty} of lots){
      const {floor,tier}=info(key);
      for(let i=0;i<qty;i++)rewards.push({key,floor,tier,...reward(next,floor,tier)});
    }
    if(!Number.isSafeInteger(next.gold)||!writeSave(next,true))throw Error('保存できません。宝箱は消費していません。');
    SAVE=next;
    return rewards;
  }
  function unpack(key){
    return unpackMany([{key,qty:1}])[0];
  }
  // 撃破時は箱の種類だけ決める。中身の抽選・付与は本人が開けたときの一度だけ。
  function drop(boss) {
    S.chest={floor:S.floor,tier:grade(Math.random()),boss:boss.def.name,bossId:boss.id,
      x:boss.x,y:boss.y,opened:false,wait:0,loot:[]};
  }
  // その区域のボス箱と同じ規格で回収。戦闘中は開封画面を出さない。
  function fieldDrop(e){
    if(Math.random()>=fieldRate(e.elite))return false;
    const tier=grade(Math.random()),floor=Math.ceil(S.floor/5)*5;
    S.chestQueue.push({field:true,elite:!!e.elite,sourceFloor:S.floor,floor,tier,boss:e.def.name,
      x:e.x,y:e.y,opened:false,wait:0,loot:[]});
    S.fx.push({k:'boxDrop',x:e.x,y:e.y,tier,t:0,dur:1.1});
    // 連続して拾った分は1件の通知にまとめる。
    toast(labels[tier]+'の宝箱を回収　突破後に開封・保管','#ffe4a4',null,{
      key:'chest',rank:tier,sum:{hit:Number(tier===1),jackpot:Number(tier===2)},
      text:(n,sum)=>{
        const prizes=[];
        if(sum.jackpot)prizes.push('大当たり '+sum.jackpot);
        if(sum.hit)prizes.push('当たり '+sum.hit);
        return '宝箱を回収 ×'+n+'　'+(prizes.join('・')||'突破後に開封・保管');
      }
    });
    sfx('rare',tier+2);
    return true;
  }
  function offerDrops(coins,mastery){
    // 一覧は入手順を保つ。操作中の箱と残りの待ち行列は同じ箱を参照する。
    if(S.chest)S.chestQueue.push(S.chest);
    S.chestRound={floor:S.floor,boxes:S.chestQueue.slice(),coins,mastery};
    S.chestLog.push(S.chestRound);
    Object.assign(S.chestQueue[S.chestQueue.length-1],{coins,mastery});
    S.chest=S.chestQueue.shift();
  }
  function nextBox(packed){
    if(S.chestQueue.length)S.chest=S.chestQueue.shift();
    else {
      // W100でボス箱を先に開けても、門で帰還ボーナスを受け取れるようにする。
      S.chest=S.chestRound?.boxes.find(b=>b.returnGold) || (packed?null:S.chest);
      S.breakT=packed?1.25:.14;
    }
  }
  // 突破前に冒険を終えても回収済みの箱は未開封のまま保管する。
  function retainDrops(){
    if(S.chest&&!S.chest.opened){S.chestQueue.push(S.chest);S.chest=null;}
    if(!S.chestRound&&S.chestQueue.length)S.chestLog.push({floor:S.floor,boxes:S.chestQueue.slice()});
    for(const b of S.chestQueue){
      adjust(SAVE,b.floor+':'+b.tier,1);
      b.packed=true;
    }
    S.packed+=S.chestQueue.length;
    S.chestQueue.length=0;
  }
  const canChoose=box=>!!(S.mode==='play'&&S.breakT>0&&S.chest&&!S.chest.opened&&
    box&&!box.opened&&!box.packed&&(S.chest===box||S.chestQueue.includes(box)));
  function open(box) {
    if (!canChoose(box)) return false;
    if(box!==S.chest){
      S.chestQueue.splice(S.chestQueue.indexOf(box),1);
      S.chestQueue.unshift(S.chest);
      S.chest=box;
    }
    box.opened=true;
    const {floor,tier}=box;
    // 開封演出は戦闘・休憩から独立した時計で進める。
    box.openAt=[.82,1,1.22][tier];
    // 一覧から選んだときは、閉じた箱が光ってから蓋を開く。
    box.wait=box.openAt-(S.chestRound?.boxes.length>1 ? .28 : 0);
    const sub=!box.field && floor===5 && P.evo && pick(P.subs.filter(s=>s.lv<SUB_LV_MAX));
    if (sub) addSub(sub.id);
    // 試練の最終戦はその場で冒険が終わるので、次の区域の力は得意武器に置き換える。
    const finale=floor===Descent.end&&!S.rank&&!S.realm&&!S.endless;
    const carry=!box.field && floor>=25 && !S.rank && !finale;
    const favored=tier===2 || (!carry && !sub);
    const loot=minimum[tier].map((min,i)=>{
      const ty=i===0 && favored ? pick(P.cls.aff) : null;
      const slot=ty ? 'weapon' : pick(['weapon','weapon','armor','acc']);
      const item=makeItem(slot,floor,rollRarity(min,floor),P.cls,ty);
      return {item,comparison:upPercent(item)};
    });
    // 開封画面は品質順。かばんに残す品は通常の拾い物と同じ強化率で選ぶ。
    loot.sort((a,b)=>b.item.rar-a.item.rar);
    box.loot=loot;
    for (const row of loot) row.salvage=gotItem(row.item,true,box);
    P.hp=Math.min(P.st.maxHp,P.hp+Math.round(P.st.maxHp*.5));
    box.gold=rollGold(floor,tier);
    SAVE.gold+=box.gold;
    S.chestGold+=box.gold;
    const relic=Relics.roll(floor,true,tier);
    // 秘宝が出たときは Relics.roll がゴールドも一緒に保存済み。
    if(!(relic ? relic.saved : writeSave())){
      S.saveWarning=true;
      toast('端末に保存できません。進行はこの画面でのみ有効です。');
    }
    const power=carry ? gift(box.bossId,floor) : null;
    if(!box.field)S.gift=power;
    const returnGold=!box.field && finale ? Training.salePrice({rar:3,fl:floor}) : 0;
    const bonus=sub ? SUBS[sub.id].name+'  Lv.'+(sub.lv-1)+' → '+sub.lv :
      power ? power.name+'　W'+(floor+1)+'〜'+power.until : '得意属性の武器　'+loot.find(r=>r.item.dtype && isAff(r.item.dtype)).item.name;
    S.lastChest=Object.assign(box,{relic,bonus,returnGold,power});
    return true;
  }
  // 個別と同じ抽選・装備選別・回復を、未開封分だけ入手順に適用する。
  // 最後の箱で進行を止め、結果一覧の確認を待つ。
  function openAll(){
    if(!S.chestRound||!canChoose(S.chest)||!S.chestQueue.length)return false;
    const boxes=[S.chest,...S.chestQueue];
    for(const box of boxes){
      open(box);
      if(S.chestQueue.length){box.done=true;S.chest=S.chestQueue.shift();}
    }
    // 未開封分を入手順に5箱ずつまとめる。開封と秘宝の封印解放は列ごとに同時。
    let duration=0;
    const rows=[];
    for(let index=0;index<boxes.length;index+=5){
      const group=boxes.slice(index,index+5);
      const tier=Math.max(...group.map(b=>b.tier));
      const burst=duration+[.32,.35,.42][tier];
      const end=burst+[.85,.95,1.15][tier];
      const secret=group.some(b=>b.relic)?end+.24:0;
      duration=secret?secret+1.18:end;
      rows.push({boxes:group,index,tier,burst,secret,end:duration});
    }
    S.chest.wait=S.chest.openAt;
    S.chestRound.batch={rows,duration,count:boxes.length};
    return true;
  }
  // 装備と秘宝は別々に確認する。各ページの演出が終わるまでは連打を無視する。
  const revealAt=2.76;
  const ready=box=>box&&box.opened&&!box.done&&
    box.wait>=(S.chestRound?.batch ? box.openAt+S.chestRound.batch.duration : box.revealing?revealAt+.4:box.openAt+.42+.075*(box.loot.length-1));
  function advance(box){
    if(S.mode!=='play'||S.chest!==box||!ready(box))return false;
    if(box.relic&&!box.revealing&&!S.chestRound?.batch){
      box.revealing=true;box.wait=revealAt-.36;
    }else{
      box.done=true;
      // 次のウェーブへ直行しても、ボス撃破時に引き寄せた品は取りこぼさない。
      for(const p of S.pickups)if(p.pull&&!p.dead)collect(p);
      S.pickups=S.pickups.filter(p=>!p.dead);
      nextBox(false);
    }
    return true;
  }
  function beam(a,ty,dmg) {
    const x=P.x+Math.cos(a)*650, y=P.y+Math.sin(a)*650;
    S.fx.push({k:'line',x:P.x,y:P.y,x2:x,y2:y,w:15,c:DT[ty].c,t:0,dur:.36});
    for (const e of S.enemies) {
      if (!e.dead && segDist(P.x,P.y,x,y,e.x,e.y)<e.r+10) hitEnemy(e,dmg,ty);
    }
  }
  function ring(ty,dmg) {
    S.zones.push({k:'ring',x:P.x,y:P.y,r:0,R:186*areaM(),life:.45,dmg,ty,hit:new Set()});
  }
  function crowd() {
    const near=enemiesInView();
    let center, best=0;
    for (const e of near) {
      let count=0;
      for (const other of near) if (d2(e.x,e.y,other.x,other.y)<95**2) count++;
      if (count>best) { center=e; best=count; }
    }
    return center;
  }
  function tick(dt) {
    const g=S.gift;
    if (!g.period || (g.cd-=dt)>0) return;
    const {kind,ty}=g, dmg=W().dmg;
    const e=kind==='pillar'||kind==='gravity' ? crowd() : nearest(P.x,P.y,490);
    if (!e) { g.cd=.22; return; }
    g.cd=g.period;
    const a=Math.atan2(e.y-P.y,e.x-P.x);
    switch (kind) {
      case 'beam': beam(a,ty,dmg*1.6); break;
      case 'fan':
        for (const offset of [-.44,0,.44]) beam(a+offset,ty,dmg*.9);
        break;
      case 'duality': beam(a,'holy',dmg*1.65); ring('dark',dmg*1.3); break;
      case 'ring': ring(ty,dmg*1.25); break;
      case 'quake': explodeAt(P.x,P.y,168*areaM(),dmg*1.45,ty,{kb:320,fx:'quake'}); break;
      case 'pillar': explodeAt(e.x,e.y,95*areaM(),dmg*1.65,ty,{kb:40,fx:'pillar'}); break;
      case 'gravity':
        for (const foe of S.enemies) {
          if (foe.dead || d2(foe.x,foe.y,e.x,e.y)>155**2) continue;
          foe.kx+=(e.x-foe.x)*6*foe.kbRes;
          foe.ky+=(e.y-foe.y)*6*foe.kbRes;
        }
        explodeAt(e.x,e.y,155,dmg,ty,{kb:0});
        break;
      case 'chain': {
        const pts=[[P.x,P.y]], hit=new Set();
        let target=e;
        while (target && hit.size<6) {
          hit.add(target); pts.push([target.x,target.y]);
          hitEnemy(target,dmg*1.15,ty);
          target=nearest(target.x,target.y,178,hit);
        }
        S.fx.push({k:'bolt',pts,t:0,dur:.42});
        break;
      }
    }
  }
  // 開封の演出・結果・報酬をすべて反映した時点で保存する。
  const commit=fn=>(...args)=>typeof Adventure==='undefined'?fn(...args):Adventure.transaction(()=>{
    const changed=fn(...args);
    if(changed)writeSave();
    return changed;
  });
  return {drop,fieldDrop,fieldRate,offerDrops,retainDrops,goldRange,open:commit(open),ready,advance:commit(advance),revealAt,tick,
    grade,appearance,pack,packAll,openAll:commit(openAll),unpack,unpackMany,entries,adjust,info,validKey,labels};
})();
