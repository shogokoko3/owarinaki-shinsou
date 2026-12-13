'use strict';
// Inventory is paused while open. Selection never mutates the bag until an action is confirmed.
let bagFrom = 'play', bagSel = null, lastTap = null, confirmList = [];
let noticeTimer;
// Match the equipment type after any elemental or decorative prefix.
const bagIcons = {
  weapon: {
    大剣: 'M3 21l5-5m-4-3 7 7M7 13l11-11 4 0-1 5L11 17zM12 12l6-6',
    霊杖: 'M3 22 14 11M9 12l4 4M12 4a6 6 0 1 0 8 8Q11 13 12 4ZM18 2l1 3 3 1-3 1-1 3-1-3-3-1 3-1z',
    魔杖: 'M3 21 14 10M10 10l4 4M12 7l4-5 6 1-1 6-5 3zM16 6l2 2',
    弓: 'M3 5q8-1 12 4t4 12L3 5ZM4 20 21 3M16 3h5v5M3 17v4h4',
    戦槌: 'M3 19 13 9l2 2L5 21zM8 6l4-4 10 10-4 4zM11 9l4-4m0 8 4-4',
    双短剣: 'M2 2l5 2 10 11-2 2L4 7zM13 19l6-6m-3 3 5 5M14 8l3-4 5-2-2 5-4 4M9 14l-2 2m-2-3 6 6m-3-3-5 5',
    刀: 'M3 21l6-6m-4-2 6 6M8 14Q18 6 21 2q-1 6-11 14z',
    投擲瓶: 'M8 2h8M9 2v6L3 18q-1 4 3 4h12q4 0 3-4L15 8V2M7 13q3-2 6 0t5 0M10 17h.5',
  },
  armor: {
    鎧: 'M8 3 2 6l2 6 3-1-1 9 6 2 6-2-1-9 3 1 2-6-6-3q-4 8-8 0ZM7 16l5 2 5-2',
    鎖帷子: 'M8 3 2 6l2 7 3-1v9h10v-9l3 1 2-7-6-3q-4 7-8 0ZM7 10l3 2 2-2 2 2 3-2M7 15l3 2 2-2 2 2 3-2',
    胸当て: 'M6 2h3q3 6 6 0h3q-1 6 3 7l-4 11-5 2-5-2L3 9q4-1 3-7ZM4 11l8 3 8-3M12 8v12',
    ローブ: 'M9 2 4 5 2 13l4 1 2-5-3 12h14L16 9l2 5 4-1-2-8-5-3-3 6zM8 12h8M12 8v13',
    法衣: 'M8 2 3 6 2 15l5 1v5h10v-5l5-1-1-9-5-4-8 10M8 2l4 5M7 10v6m10-6v6M7 13h10',
    外套: 'M7 8Q7 2 12 2t5 6l4 12q-9 4-18 0zM7 8q5 4 10 0M12 10l-3 11m3-11 3 11',
    マント: 'M8 3q4 4 8 0l6 17-6-2-4 4-4-4-6 2zM8 3q4 9 8 0M9 10l-2 6',
    大盾: 'M12 2q4 3 9 3 0 12-9 17Q3 17 3 5q5 0 9-3ZM12 6v11M7 10h10',
    胴丸: 'M7 3v4m10-4v4M5 6l7 2 7-2-1 9H6zM6 11h12M6 15l-3 6h18l-3-6m-8 0-1 6m5-6 1 6',
    コート: 'M9 2 4 5 2 16h4l1-6-1 11h12l-1-11 1 6h4L20 5l-5-3-3 7zM12 9v12M9 13h.2M9 17h.2',
  },
  acc: {
    指輪: 'M7 5l2-3h6l2 3-5 5zM8 8a7 7 0 1 0 8 0M9 14q0 3 3 4',
    首飾り: 'M3 3q0 9 9 12 9-3 9-12M6 3q0 6 6 8 6-2 6-8M12 15l3 3-3 4-3-4z',
    耳飾り: 'M4 6a2 2 0 1 1 4 0 2 2 0 1 1-4 0M6 8v3l4 6-4 5-4-5 4-6M16 6a2 2 0 1 1 4 0 2 2 0 1 1-4 0M18 8v3l4 6-4 5-4-5 4-6',
    腕輪: 'M2 10a10 6 0 1 0 20 0 10 6 0 1 0-20 0M2 10v4a10 6 0 0 0 20 0v-4M5 14v4m14-4v4M12 16v4',
    護符: 'M6 2h12v20H6zM12 5l3 5-3 5-3-5zM9 18h6',
    お守り: 'M12 7Q4 1 10 2l2 5q8-6 2-5zM8 7h8l3 4v11H5V11zM6 11h12M12 14l2 2-2 3-2-3z',
    羽根: 'M3 21 16 8M6 18Q4 2 21 3q0 7-4 10l-4 1 2 1q-3 4-9 3Z',
    宝珠: 'M4 11a8 8 0 1 0 16 0 8 8 0 1 0-16 0M8 10q0-3 4-4M8 18l-2 4h12l-2-4',
    ポーチ: 'M8 8 6 3l4 1 2-2 2 2 4-1-2 5q13 14-4 14T8 8ZM6 8h12M12 8l-2 6m2-6 3 4',
  },
};
function bagIcon({slot, name}) {
  const icons = bagIcons[slot];
  const kind = Object.keys(icons).find(type => name.endsWith(type));
  const path = icons[kind] || {weapon: icons.大剣, armor: icons.鎧, acc: icons.指輪}[slot];
  return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+path+'"/></svg>';
}
function tile(it,key) {
  const eq=key.startsWith('eq:'), up=!eq && isUpgrade(it);
  const quality=RARITY[it.rar], percent=eq ? 0 : Math.round(upRatio(it)*100);
  const change=(up?'▲ ':'')+(percent>0?'+':'')+percent+'%';
  return `<button type="button" class="tile" data-k="${key}" aria-pressed="${bagSel===key}" style="--r:${quality.c}">
    ${bagIcon(it)}
    <span class="tile-name"><small>${SLOT_NAME[it.slot]}${eq?'':' ・ '+quality.name}</small><b>${it.name}</b></span>
    ${eq?'':`<span class="tile-diff ${up?'better':''}">${it.isNew?'<em>新</em>':''}${change}</span><span aria-hidden="true">›</span>`}
  </button>`;
}
function itemLines(it) {
  const list=[];
  if(it.slot==='weapon') list.push(badgeName(it.dtype)+(isAff(it.dtype)?' 得意':''),'威力 '+it.dmg,'攻撃間隔 '+it.cd+'秒');
  if(it.slot==='armor') list.push('最大HP +'+it.hp,'防御 +'+it.arm);
  return list.concat(it.mods.map(fmtMod)).map(t=>'<li>'+t+'</li>').join('');
}
function selectedItem() {
  if(!bagSel)return null;
  const [type,key]=bagSel.split(':');
  return type==='bag'?P.bag[Number(key)]:P[key];
}
function renderItemDetail() {
  const item=selectedItem(), box=$('itemDetail');
  box.classList.toggle('empty',!item);
  if(!item) {
    box.innerHTML='<p>品を選ぶと装備の詳細を確認できます。</p>';
    return;
  }
  const compare=bagSel.startsWith('bag:');
  const side=(it,label)=>`<section style="--r:${RARITY[it.rar].c}"><small>${label} ・ ${RARITY[it.rar].name}</small>
    <h4>${it.name}</h4><ul>${itemLines(it)}</ul></section>`;
  const diff=Math.round(upRatio(item)*100);
  box.innerHTML=`<div class="compare-head"><h3>${compare?'装備の比較':SLOT_NAME[item.slot]+'の詳細'}</h3>
    ${compare?`<span class="${diff>0?'better':''}">強さの目安 ${diff>0?'+':''}${diff}%</span>`:''}
    <button type="button" id="closeDetail" aria-label="詳細を閉じる">×</button></div>
    <div class="compare-stats">${compare?side(P[item.slot],'装備中'):''}${side(item,compare?'候補':'装備中')}</div>
    ${compare?`<div class="button-pair"><button type="button" class="btn" id="btnSalvage">分解</button><button type="button" class="btn primary" id="btnEquip">装備する</button></div>`:''}`;
}
function renderStats() {
  const s=P.st, pct=v=>Math.round(v*100)+'%';
  const group=(title,rows)=>`<section><h3>${title}</h3><dl>${rows.map(([n,v])=>`<div><dt>${n}</dt><dd>${v}</dd></div>`).join('')}</dl></section>`;
  const affinities=DT_KEYS.filter(k=>s.dt[k]).map(k=>[DT[k].name+'ダメージ','+'+pct(s.dt[k])]);
  $('statList').innerHTML=group('攻撃',[
    ['攻撃力','+'+pct(s.atk)],['攻撃速度','+'+pct(s.aspd)],['会心率',pct(s.crit)],
    ['攻撃範囲','+'+pct(s.area)],['スキル短縮',pct(s.cdr)],['与ダメ吸収',pct(s.leech)]
  ])+group('耐久・移動',[
    ['最大HP',s.maxHp],['防御',Math.round(s.armor)],['被ダメージ軽減',pct(s.armor/(s.armor+25))],
    ['HP再生',s.regen.toFixed(1)+'/秒'],['移動速度',Math.round(s.spd)]
  ])+group('経験値・属性',[
    ['獲得経験値','+'+pct(s.xp)],['得意属性の経験値','×'+s.affXp.toFixed(1)],['得意属性のダメージ','×'+s.affMult.toFixed(2)],...affinities
  ]);
}
function renderBag(){
  $('equipSlots').innerHTML=['weapon','armor','acc'].map(k=>tile(P[k],'eq:'+k)).join('');
  $('bagGrid').innerHTML=P.bag.length?P.bag.map((it,i)=>tile(it,'bag:'+i)).join('')+
    '<p class="bag-tip">数値は装備中の品と比べた強さの目安です。ダブルタップですぐに装備できます。</p>':
    '<div class="empty-bag"><b>かばんは空です</b><p>敵を倒して装備を拾いましょう。</p></div>';
  $('bagCount').textContent=P.bag.length+' / '+BAG_MAX;
  renderItemDetail();renderStats();renderSalvage();
}
function bagPage(page){
  for(const pane of $('bag').querySelectorAll('[data-bagpane]')){
    pane.hidden=pane.dataset.bagpane!==page;
    if(!pane.hidden)pane.scrollTop=0;
  }
  for(const b of $('bagTabs').children)b.setAttribute('aria-pressed',b.dataset.bagtab===page);
  lastTap=null;
  $('bagNotice').hidden=true;
}
function sayBag(text){
  const note=$('bagNotice');
  clearTimeout(noticeTimer);note.textContent=text;note.hidden=false;
  noticeTimer=setTimeout(()=>{note.hidden=true;},2100);
}
function openBag(from) {
  if(!S || (S.mode!=='play' && S.mode!=='paused'))return;
  bagFrom=from;S.mode='bag';KEYS.clear();JOY.on=false;bagSel=null;
  $('pause').hidden=true;
  $('bagJob').textContent=P.cls.name+'　Lv.'+P.lv;
  $('bagClose').textContent=from==='paused'?'戻る':'戦闘に戻る';
  $('bulkSalv').value='0';
  renderBag();bagPage('items');$('bag').hidden=false;
  $('inventoryList').scrollTop=0;
  $('inventoryList').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
  for(const it of P.bag)it.isNew=false;
  markBag();
}
function closeBag() {
  if($('salvageDialog').open){$('salvageDialog').close();return;}
  $('bag').hidden=true;S.mode='play';
  if(bagFrom==='paused')openPause();
}
function equipSel(){
  const it=selectedItem();
  if(!it || !bagSel.startsWith('bag:'))return;
  const i=Number(bagSel.split(':')[1]);
  P.bag[i]=P[it.slot];P[it.slot]=it;
  recalc();bagSel=null;lastTap=null;renderBag();sfx('item');
  sayBag(it.name+'を装備しました');
}

// Automatic and manual thresholds are independent. Both respect the protection setting.
const bulkList=()=>P.bag.filter(it=>it.rar<=Number($('bulkSalv').value) && !(SAVE.keepUp && isUpgrade(it)));
const salvXpTotal=items=>items.reduce((n,it)=>n+salvageXp(it),0);
function renderSalvage(){
  $('autoSalv').value=String(SAVE.autoSalv);
  $('keepUp').checked=!!SAVE.keepUp;
  const items=bulkList();
  $('bulkPreview').innerHTML=items.length?`<span>対象 <b>${items.length}個</b></span><span>経験値 <b>+${salvXpTotal(items)}</b></span>`:'対象の品はありません';
  $('bulkCheck').disabled=!items.length;
}
function reviewSalvage(items){
  if(!items.length)return;
  confirmList=items;
  $('confirmHeading').textContent=items.length+'個を分解しますか？';
  $('confirmItems').innerHTML=items.map(it=>`<div><span style="color:${RARITY[it.rar].c}">${isUpgrade(it)?'▲ ':''}${it.name}</span><span>+${salvageXp(it)} XP</span></div>`).join('');
  $('confirmValue').textContent='獲得経験値　+'+salvXpTotal(items);
  $('salvageDialog').showModal();$('confirmItems').scrollTop=0;
  $('cancelSalvage').focus();
}
function commitSalvage(){
  const items=P.bag.filter(it=>confirmList.includes(it));
  $('salvageDialog').close();confirmList=[];
  if(!items.length || S.mode!=='bag')return;
  const xp=salvXpTotal(items);
  P.bag=P.bag.filter(it=>!items.includes(it));gainXp(xp);
  bagSel=null;lastTap=null;renderBag();markBag();sfx('item');
  sayBag(items.length+'個を分解しました　経験値 +'+xp);
}
function initInventory(){
  const options=levels=>levels.map(r=>`<option value="${r}">${r<0?'しない':r===4?'すべての品質':RARITY[r].name+(r?'以下':'のみ')}</option>`).join('');
  $('autoSalv').innerHTML=options([-1,0,1,2,3]);$('bulkSalv').innerHTML=options([0,1,2,3,4]);
  $('autoSalv').onchange=()=>{SAVE.autoSalv=Number($('autoSalv').value);writeSave();};
  $('keepUp').onchange=()=>{SAVE.keepUp=$('keepUp').checked;writeSave();renderSalvage();};
  $('bulkSalv').onchange=renderSalvage;
  $('bulkCheck').onclick=()=>reviewSalvage(bulkList());
  $('cancelSalvage').onclick=()=>$('salvageDialog').close();
  $('doSalvage').onclick=commitSalvage;
  $('bagClose').onclick=closeBag;
  $('bagTabs').onclick=e=>{const b=e.target.closest('[data-bagtab]');if(b)bagPage(b.dataset.bagtab);};
  $('inventoryList').onclick=e=>{
    const target=e.target.closest('[data-k]');if(!target)return;
    const k=target.dataset.k, now=performance.now();
    bagSel=k;
    if(k.startsWith('bag:') && lastTap?.k===k && now-lastTap.t<450){equipSel();return;}
    lastTap={k,t:now};
    for(const t of $('inventoryList').querySelectorAll('[data-k]'))t.setAttribute('aria-pressed',t===target);
    renderItemDetail();target.scrollIntoView({block:'nearest'});
  };
  $('itemDetail').onclick=e=>{
    if(e.target.closest('#btnEquip'))equipSel();
    else if(e.target.closest('#btnSalvage'))reviewSalvage([selectedItem()]);
    else if(e.target.closest('#closeDetail')){
      const active=$('inventoryList').querySelector('[aria-pressed=true]');
      bagSel=null;lastTap=null;renderItemDetail();
      active?.setAttribute('aria-pressed','false');active?.focus({preventScroll:true});
    }
  };
}
