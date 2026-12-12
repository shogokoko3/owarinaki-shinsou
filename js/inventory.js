'use strict';
// Inventory is paused while open. Selection never mutates the bag until an action is confirmed.
let bagFrom = 'play', bagSel = null, lastTap = null, confirmList = [];
let noticeTimer;
const bagIcons = {
  weapon:'M3 21l5-5m-4-3 7 7M7 13l11-11 4 0-1 5L11 17zM12 12l6-6',
  armor:'M8 3 2 6l2 6 3-1-1 9 6 2 6-2-1-9 3 1 2-6-6-3q-4 8-8 0ZM7 16l5 2 5-2',
  acc:'M7 5l2-3h6l2 3-5 5zM8 8a7 7 0 1 0 8 0M9 14q0 3 3 4',
};
function bagIcon(slot) {
  return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+bagIcons[slot]+'"/></svg>';
}
function tile(it,key) {
  const eq=key.startsWith('eq:'), up=!eq && isUpgrade(it);
  const quality=RARITY[it.rar], percent=eq ? 0 : Math.round(upRatio(it)*100);
  const change=(up?'▲ ':'')+(percent>0?'+':'')+percent+'%';
  return `<button type="button" class="tile" data-k="${key}" aria-pressed="${bagSel===key}" style="--r:${quality.c}">
    ${bagIcon(it.slot)}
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
  if(matchMedia('(min-width:821px)').matches) {
    const best=P.bag.findIndex(isUpgrade);
    bagSel=best>=0?'bag:'+best:P.bag.length?'bag:0':'eq:weapon';
  }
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
  recalc();bagSel=matchMedia('(min-width:821px)').matches?'eq:'+it.slot:null;lastTap=null;renderBag();sfx('item');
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
