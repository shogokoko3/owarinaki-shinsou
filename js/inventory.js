'use strict';
// Inventory is paused while open. Selection never mutates the bag until an action is confirmed.
let bagFrom = 'play', bagSel = null, lastTap = null, confirmList = [];
let noticeTimer;
// 画像の配信障害があっても名前と品質だけで操作できるようにする。
function bagIcon(it) {
  return typeof equipmentIcon === 'function' ? equipmentIcon(it) : '';
}
function tile(it,key) {
  const eq=key.startsWith('eq:'), up=!eq && isUpgrade(it);
  const quality=it.forged?Forge.grade(it.plus):RARITY[it.rar];
  const change=eq?'':(up?'▲ ':'')+upPercent(it);
  return `<button type="button" class="tile" data-k="${key}" aria-controls="itemDetail" aria-pressed="${bagSel===key}" style="--r:${quality.c}">
    <span class="item-art">${bagIcon(it)}</span>
    <span class="tile-name"><small>${SLOT_NAME[it.slot]}${it.forged?' ・ 鍛冶':it.issued?' ・ 支給品':eq?'':' ・ '+quality.name}</small><b>${it.name}</b></span>
    ${eq?'':`<span class="tile-diff ${up?'better':''}">${it.isNew?'<em>新</em>':''}${change}</span><span aria-hidden="true">›</span>`}
  </button>`;
}
function itemLines(it) {
  const list=[];
  if(it.forged){
    list.push('鍛冶装備（帰還で保持・戦闘不能で喪失）');
    if(it.seal)list.push(Forge.sealText(it.slot,it.plus,it.seal-1));
    if(it.plus>=6)list.push('深度同調 ・ W'+S.floor);
  }
  else if(it.issued)list.push('支給品（換金・分解報酬なし）');
  if(it.slot==='weapon') list.push(badgeName(it.dtype)+(isAff(it.dtype)?' 得意':''),'威力 '+it.dmg,'攻撃間隔 '+it.cd+'秒');
  if(it.slot==='armor') list.push('最大HP +'+it.hp,'防御 +'+it.arm);
  return list.concat(it.mods.map(fmtMod)).map(t=>'<li>'+t+'</li>').join('');
}
function selectedItem() {
  if(!bagSel)return null;
  const [type,key]=bagSel.split(':');
  return type==='bag'?P.bag[Number(key)]:P[key];
}
// 一覧の高さとスクロール位置を変えず、選んだ行を丸ごとタップできる側に残す。
function placeItemDetail() {
  if(!bagSel)return;
  const list=$('inventoryList'), box=$('itemDetail');
  const target=list.querySelector('[aria-pressed=true]');
  if(!target || !list.clientHeight)return;
  const pane=list.getBoundingClientRect(), row=target.getBoundingClientRect();
  const above=row.top-pane.top, below=pane.bottom-row.bottom;
  const room=Math.max(above,below)-8;
  box.classList.toggle('above',above>below);
  box.classList.toggle('compact',room<245);
  box.style.setProperty('--detail-room',Math.max(0,Math.floor(room))+'px');
}
function clearItemDetail(restoreFocus=false) {
  const active=$('inventoryList').querySelector('[aria-pressed=true]');
  bagSel=null;lastTap=null;
  active?.setAttribute('aria-pressed','false');
  renderItemDetail();
  if(restoreFocus)active?.focus({preventScroll:true});
}
function renderItemDetail() {
  const item=selectedItem(), box=$('itemDetail');
  box.classList.toggle('empty',!item);
  if(!item) {
    box.innerHTML='<p>品を選ぶと装備の詳細を確認できます。</p>';
    return;
  }
  const compare=bagSel.startsWith('bag:');
  const side=(it,label,quality=it.forged?Forge.grade(it.plus):RARITY[it.rar])=>`<section style="--r:${quality.c}">
    <div class="compare-item">${bagIcon(it)}<small>${label}<span>${quality.name}</span></small></div>
    <h4>${it.name}</h4><ul>${itemLines(it)}</ul></section>`;
  const diff=Math.round(upRatio(item)*100);
  box.innerHTML=`<div class="compare-head"><h3>${compare?'装備の比較':SLOT_NAME[item.slot]+'の詳細'}</h3>
    ${compare?`<span class="${diff>0?'better':''}">強さの目安 ${diff>0?'+':''}${diff}%</span>`:''}
    <button type="button" id="closeDetail" aria-label="詳細を閉じる">×</button></div>
    <div class="compare-stats">${compare?side(P[item.slot],'装備中'):''}${side(item,compare?'候補':'装備中')}</div>
    ${compare?`<div class="button-pair"><button type="button" class="btn" id="btnSalvage" ${item.forged?'disabled':''}>${item.forged?'保護中':'分解'}</button><button type="button" class="btn primary" id="btnEquip">装備する</button></div>`:''}`;
  placeItemDetail();
}
function renderStats() {
  const s=P.st, pct=v=>Math.round(v*100)+'%';
  const group=(title,rows)=>`<section><h3>${title}</h3><dl>${rows.map(([n,v])=>`<div><dt>${n}</dt><dd>${v}</dd></div>`).join('')}</dl></section>`;
  const affinities=DT_KEYS.filter(k=>s.dt[k]).map(k=>[DT[k].name+'ダメージ','+'+pct(s.dt[k])]);
  $('statList').innerHTML=group('攻撃',[
    ['攻撃力','+'+pct(s.atk)],['攻撃速度','+'+pct(s.aspd)],['会心率',pct(s.crit)],
    ['攻撃範囲','+'+pct(s.area)],['スキル短縮',pct(s.cdr)],['与ダメ吸収',pct(s.leech)],
    ['全ダメージ','+'+pct(P.up.edge)],['精鋭・ボス特効','+'+pct(P.up.hunt)],['スキル威力','+'+pct(s.skill)],...(P.cls.id==='summoner' ? [['影の精霊',(3+s.summon)+'体']] : [])
  ])+group('耐久・移動',[
    ['最大HP',s.maxHp],['防御',Math.round(s.armor)],['被ダメージ軽減',pct(1-25/(s.armor+25)*(1-P.up.ward))],
    ['HP再生',s.regen.toFixed(1)+'/秒'],['移動速度',Math.round(s.spd)],
    ...(P.up.gateRevive!=null ? [['深淵の星門',P.up.gateRevive?'復活可能':'使用済み']] : [])
  ])+group('経験値・属性',[
    ['獲得経験値','+'+pct(s.xp)],['得意属性のダメージ','×'+s.affMult.toFixed(2)],...affinities
  ]);
}
function renderBag(){
  $('sellEstimate').textContent='戦闘不能時の換金見込み　'+Training.estimate();
  $('equipSlots').innerHTML=['weapon','armor','acc'].map(k=>tile(P[k],'eq:'+k)).join('');
  // 表示だけを強化率順にして、装備・分解の対象は元の添字で参照する。
  const rows=P.bag.map((it,index)=>({it,index,ratio:upRatio(it)}))
    .sort((a,b)=>b.ratio-a.ratio);
  $('bagFull').hidden=rows.length<bagCapacity();
  $('bagGrid').innerHTML=rows.length?rows.map(({it,index})=>tile(it,'bag:'+index)).join('')+
    '<p class="bag-tip">数値は装備中の品と比べた強さの目安です。▲ は強化候補です。</p>':
    '<div class="empty-bag"><b>かばんは空です</b><p>敵を倒して装備を拾いましょう。</p></div>';
  $('bagCount').textContent=P.bag.length+' / '+bagCapacity();
  $('bagHint').hidden=!rows.length;
  renderItemDetail();renderStats();renderSalvage();
}
function bagPage(page){
  if(bagSel)clearItemDetail();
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
  recalc();bagSel=null;lastTap=null;renderBag();sfx('equip');
  sayBag(it.name+'を装備しました');
}

// Automatic and manual thresholds are independent. Both respect the protection setting.
const bulkList=()=>P.bag.filter(it=>!it.forged && it.rar<=Number($('bulkSalv').value) && !(SAVE.keepUp && isUpgrade(it)));
const salvXpTotal=items=>items.reduce((n,it)=>n+salvageXp(it),0);
function renderSalvage(){
  $('autoSalv').value=String(SAVE.autoSalv);
  $('keepUp').checked=!!SAVE.keepUp;
  $('bagMaterials').textContent='所持素材　'+Forge.total(SAVE.smithy);
  const items=bulkList();
  $('bulkPreview').innerHTML=items.length?`<span>対象 <b>${items.length}個</b></span><span>経験値 <b>+${salvXpTotal(items)}</b></span><small>${Forge.earned(Forge.yieldFor(items))}</small>`:'対象の品はありません';
  $('bulkCheck').disabled=!items.length;
}
function reviewSalvage(items){
  items=items.filter(it=>!it.forged);
  if(!items.length)return;
  lastTap=null;
  confirmList=items;
  $('confirmHeading').textContent=items.length+'個を分解しますか？';
  $('confirmItems').innerHTML=items.map(it=>`<div>${bagIcon(it)}<span style="color:${RARITY[it.rar].c}">${isUpgrade(it)?'▲ ':''}${it.name}</span><span>+${salvageXp(it)} XP</span></div>`).join('');
  $('confirmValue').textContent='経験値 +'+salvXpTotal(items)+'　換金見込み −'+Training.estimate(items)+'　'+Forge.earned(Forge.yieldFor(items));
  $('salvageDialog').showModal();$('confirmItems').scrollTop=0;
  $('cancelSalvage').focus();
}
function commitSalvage(){
  const items=P.bag.filter(it=>confirmList.includes(it));
  $('salvageDialog').close();confirmList=[];
  if(!items.length || S.mode!=='bag')return;
  const xp=salvXpTotal(items), materials=Forge.recover(items);
  P.bag=P.bag.filter(it=>!items.includes(it));gainXp(xp);
  bagSel=null;lastTap=null;renderBag();markBag();sfx('salvage');
  sayBag(items.length+'個を分解しました　経験値 +'+xp+'　'+materials);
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
  const list=$('inventoryList');
  // 一覧をスクロールすると隠れていた行も選べる。詳細の中だけのスクロールは別扱い。
  list.onscroll=()=>{if(bagSel)clearItemDetail();};
  if('ResizeObserver' in window)new ResizeObserver(placeItemDetail).observe(list);
  list.onclick=e=>{
    const target=e.target.closest('[data-k]');if(!target)return;
    const k=target.dataset.k, now=performance.now();
    bagSel=k;
    if(k.startsWith('bag:') && lastTap?.k===k && now-lastTap.t<450){equipSel();return;}
    lastTap={k,t:now};
    for(const t of list.querySelectorAll('[data-k]'))t.setAttribute('aria-pressed',t===target);
    renderItemDetail();
  };
  $('itemDetail').onclick=e=>{
    if(e.target.closest('#btnEquip'))equipSel();
    else if(e.target.closest('#btnSalvage'))reviewSalvage([selectedItem()]);
    else if(e.target.closest('#closeDetail'))clearItemDetail(true);
  };
}
