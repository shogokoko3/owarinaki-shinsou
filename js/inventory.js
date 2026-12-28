'use strict';
// Inventory is paused while open. Selection never mutates the bag until an action is confirmed.
let bagFrom = 'play', bagSel = null, detailItem = null, lastTap = null, confirmList = [];
let noticeTimer;
const lockMark='<svg class="lock-mark" viewBox="0 0 20 20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.3" d="M5 10V6a5 5 0 0 1 10 0v4"/><rect x="2" y="8" width="16" height="11" rx="2" fill="currentColor"/><path stroke="#372410" stroke-width="2" d="M10 11v5"/></svg>';
// 画像の配信障害があっても名前と品質だけで操作できるようにする。
function bagIcon(it) {
  if(P&&P[it.slot]===it&&typeof Guild!=='undefined')it=Guild.skin(it);
  return typeof equipmentIcon === 'function' ? equipmentIcon(it) : '';
}
function tile(it,key) {
  const eq=key.startsWith('eq:'), up=!eq && isUpgrade(it);
  const quality=it.forged?Forge.grade(it.plus):RARITY[it.rar];
  const change=eq?'':(up?'▲ ':'')+upPercent(it);
  return `<button type="button" class="tile" data-k="${key}" aria-controls="itemDetail" aria-pressed="${bagSel===key}" style="--r:${quality.c}">
    <span class="item-art">${bagIcon(it)}<span class="locked-item" aria-label="分解ロック中" ${salvageProtected(it)?'':'hidden'}>${lockMark}</span></span>
    <span class="tile-name"><small>${SLOT_NAME[it.slot]}${it.forged?' ・ 鍛冶':it.issued?' ・ 支給品':eq?'':' ・ '+quality.name}</small><b>${it.name}</b></span>
    ${eq?'':`<span class="tile-diff ${up?'better':''}">${it.isNew?'<em>新</em>':''}${change}</span><span aria-hidden="true">›</span>`}
  </button>`;
}
function itemNotes(it) {
  const list=[];
  if(it.forged){
    list.push('鍛冶装備（帰還で保持・戦闘不能で喪失）');
    if(it.seal)list.push(Forge.sealText(it.slot,it.plus,it.seal-1));
    if(it.plus>=6)list.push('深度同調 ・ W'+S.floor);
  }
  else if(it.guildItem)list.push('ギルド限定 ・ W25まで成長。次回も支給（換金・分解報酬なし）');
  else if(it.issued)list.push('支給品（換金・分解報酬なし）');
  return list;
}
function itemLines(it) {
  const list=itemNotes(it);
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
  box.classList.toggle('compact',room<300);
  box.style.setProperty('--detail-room',Math.max(0,Math.floor(room))+'px');
  const body=box.querySelector('.comparison-body');
  if(body)updateDetailHint(body);
}
function clearItemDetail(restoreFocus=false) {
  const active=$('inventoryList').querySelector('[aria-pressed=true]');
  bagSel=null;lastTap=null;
  active?.setAttribute('aria-pressed','false');
  renderItemDetail();
  if(restoreFocus)active?.focus({preventScroll:true});
}
// 装備そのものの数値を比較する。攻撃間隔だけは小さいほど良い。
function comparisonTable(current,item) {
  const rows=[];
  const add=(label,a,b,fmt=String,invert=false)=>{
    const left=fmt(a),right=fmt(b);
    const better=invert?b<a:b>a;
    const change=left===right?'':better?'better':'worse';
    rows.push('<tr><th scope="row">'+label+'</th><td>'+left+'</td><td class="'+change+'">'+
      (change?(better?'▲ ':'▼ '):'')+right+'</td></tr>');
  };
  const sum=(it,s)=>it.mods.reduce((v,m)=>m.s===s?v+m.v:v,0);
  const weapon=item.slot==='weapon';
  let note='';
  if(weapon){
    const factor=it=>isAff(it.dtype)?P.st.affMult:1;
    const a=factor(current),b=factor(item);
    if(a!==b)note='<p class="compare-note '+(a>b?'worse':'better')+'">'+
      (a>b?DT[current.dtype].name+'の得意補正がなくなります':DT[item.dtype].name+'の得意補正が付きます')+'</p>';
    if(a===b)add('威力',current.dmg,item.dmg);
    add('得意補正',a,b,v=>'×'+v.toFixed(2));
    rows.push('<tr><th scope="row">属性</th>'+[current,item].map(it=>'<td>'+badgeName(it.dtype)+'</td>').join('')+'</tr>');
    if(a!==b)add('威力',current.dmg,item.dmg);
    add('攻撃間隔',current.cd,item.cd,v=>v+'秒',true);
  }
  const stats=new Set(item.slot==='armor'?['hp','armor']:[]);
  for(const it of [current,item])for(const m of it.mods)stats.add(m.s);
  for(const s of stats){
    const d=MODS[s],value=it=>sum(it,s)+(s==='hp'?it.hp||0:s==='armor'?it.arm||0:0);
    add(d.name,value(current),value(item),v=>d.pct?Math.round(v*100)+'%':d.dec?v.toFixed(1):String(v));
  }
  const special=[current,item].map(it=>itemNotes(it).map(text=>'<li>'+text+'</li>'));
  return note+'<table><thead><tr><th>性能</th><th>装備中</th><th>候補</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>'+
    special.map((lines,i)=>lines.length?'<section class="gear-notes"><b>'+[current,item][i].name+'</b><ul>'+lines.join('')+'</ul></section>':'').join('');
}
function updateDetailHint(body){
  const toggle=$('expandDetail');
  if(!toggle)return;
  const expanded=$('itemDetail').classList.contains('expanded');
  const {top,bottom:edge}=body.getBoundingClientRect();
  let count=0;
  // 省スペース表示では下端に途中まで見える行を隠し、残り件数で知らせる。
  for(const row of body.querySelectorAll('tbody tr,li')){
    const rect=row.getBoundingClientRect(),below=rect.bottom>edge+1;
    if(below)count++;
    row.style.visibility=(!expanded&&below&&rect.top>top)?'hidden':'';
  }
  const more=body.scrollHeight>body.clientHeight+body.scrollTop+1;
  const label=expanded?'一覧に戻る':more?(count?'ほか'+count+'項目 ↓':'続きあり ↓'):'拡大';
  if(toggle.textContent!==label)toggle.textContent=label;
  toggle.setAttribute('aria-expanded',String(expanded));
}
function updateItemLock(){
  const item=selectedItem(),locked=salvageProtected(item);
  const b=$('lockItem');
  b.disabled=!!item.forged;
  b.setAttribute('aria-pressed',String(locked));
  b.innerHTML=lockMark+(item.forged?'鍛冶・保護':locked?'ロック中':'ロック');
  $('inventoryList').querySelector('[aria-pressed=true] .locked-item').hidden=!locked;
}
function renderItemDetail() {
  const item=selectedItem(), box=$('itemDetail');
  detailItem=null;
  box.replaceChildren();
  box.classList.remove('expanded');
  box.classList.toggle('empty',!item);
  if(!item)return;
  const compare=bagSel.startsWith('bag:'),current=P[item.slot];
  const side=it=>{
    const quality=it.forged?Forge.grade(it.plus):RARITY[it.rar];
    return '<div class="compare-item" style="--r:'+quality.c+'">'+bagIcon(it)+'<div><small>'+
      (it===current?'装備中':'候補')+' ・ '+quality.name+'</small><h4>'+it.name+'</h4></div></div>';
  };
  const diff=Math.round(upRatio(item)*100);
  box.innerHTML='<div class="compare-head"><h3>'+(compare?'総合評価 <b class="'+(diff>0?'better':diff<0?'worse':'')+'">'+upPercent(item)+'</b>':SLOT_NAME[item.slot]+'の詳細')+
    '</h3><button type="button" id="lockItem"></button><button type="button" id="closeDetail" aria-label="詳細を閉じる">×</button></div>'+
    '<div class="comparison-body"><div class="compare-pair">'+side(current)+(compare?side(item):'')+'</div>'+
    (compare?comparisonTable(current,item):'<ul>'+itemLines(item)+'</ul>')+'</div>'+
    '<div class="compare-actions"><button class="btn" id="expandDetail" type="button"></button>'+
    (compare?'<button type="button" class="btn primary" id="btnEquip">装備する</button>':'')+'</div>';
  const body=box.querySelector('.comparison-body');
  detailItem=item;
  body.onscroll=()=>updateDetailHint(body);
  updateItemLock();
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
    ['獲得経験値','+'+pct(s.xp)],['得意属性のダメージ','×'+s.affMult.toFixed(2)],...affinities,
    ...(P.guildRelic?[['ギルド秘宝',Guild.relicName(P.guildRelic)]]:[])
  ]);
}
function renderBag(){
  $('sellEstimate').textContent=S.practice?'支給装備 ・ 換金なし':'帰還時の換金見込み　'+Training.estimate(Training.saleItems(true));
  $('equipSlots').innerHTML=['weapon','armor','acc'].map(k=>tile(P[k],'eq:'+k)).join('');
  // 表示だけを強化率順にして、装備・分解の対象は元の添字で参照する。
  const rows=P.bag.map((it,index)=>({it,index,ratio:upRatio(it)}))
    .sort((a,b)=>b.ratio-a.ratio);
  const left=bagCapacity()-rows.length;
  $('bagFull').hidden=left>1;
  $('bagFull').textContent=(left===1?'残り1枠。満杯時は':'満杯です。')+
    '強化率の低い品から自動分解（ロック・鍛冶装備を除く）';
  $('bagGrid').innerHTML=rows.length?rows.map(({it,index})=>tile(it,'bag:'+index)).join('')+
    '<p class="bag-tip">数値は現在の装備と比べた総合評価です。▲ は強化候補です。</p>':
    S.practice?'<div class="empty-bag"><b>装備のドロップはありません</b><p>装備をタップすると性能を確認できます。</p></div>':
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
const sortingForReturn=()=>bagFrom==='returnChest'||bagFrom==='returnPause';
function openBag(from,focusItem) {
  if(!S || (S.mode!=='play' && S.mode!=='paused'))return;
  bagFrom=from;S.mode='bag';KEYS.clear();JOY.on=false;bagSel=null;
  $('pause').hidden=true;
  $('bagJob').textContent=P.cls.name+'　Lv.'+P.lv;
  $('bagClose').textContent=sortingForReturn()?'帰還確認へ':from==='paused'?'戻る':chestWaiting()?'宝箱に戻る':'戦闘に戻る';
  $('bulkSalv').value='0';
  renderBag();bagPage('items');$('bag').hidden=false;
  const list=$('inventoryList');
  list.scrollTop=0;
  if(focusItem){
    const key=P[focusItem.slot]===focusItem?'eq:'+focusItem.slot:'bag:'+P.bag.indexOf(focusItem);
    const tile=list.querySelector('[data-k="'+key+'"]');
    if(tile){
      tile.scrollIntoView({block:'nearest'});
      tile.click();
      lastTap=null;
      $('itemDetail').classList.add('expanded');
      updateDetailHint($('itemDetail').querySelector('.comparison-body'));
    }
  }
  for(const it of P.bag)it.isNew=false;
  markBag();
}
function closeBag() {
  if($('salvageDialog').open){$('salvageDialog').close();return;}
  $('bag').hidden=true;S.mode='play';
  if(chestWaiting())TreasureView.refreshRewards();
  if(bagFrom==='paused'||bagFrom==='returnPause')openPause();
  if(sortingForReturn())confirmReturn(bagFrom==='returnChest');
}
function equipSel(){
  const it=selectedItem();
  if(!it || !bagSel.startsWith('bag:'))return;
  const i=Number(bagSel.split(':')[1]);
  P.bag[i]=P[it.slot];P[it.slot]=it;
  recalc();bagSel=null;lastTap=null;renderBag();sfx('equip');
  writeSave();
  sayBag(it.name+'を装備しました');
}

// Automatic and manual thresholds are independent. Both respect the protection setting.
const salvageable=()=>P.bag.filter(it=>!salvageProtected(it));
const bulkList=()=>salvageable().filter(it=>it.rar<=Number($('bulkSalv').value) && !(SAVE.keepUp && isUpgrade(it)));
const salvXpTotal=items=>items.reduce((n,it)=>n+salvageXp(it),0);
function renderSalvage(){
  $('autoSalv').value=String(SAVE.autoSalv);
  $('keepUp').checked=!!SAVE.keepUp;
  $('bagMaterials').textContent='所持素材　'+Forge.total(SAVE.smithy);
  const items=bulkList();
  $('bulkPreview').innerHTML=items.length?`<span>対象 <b>${items.length}個</b></span><span>経験値 <b>+${salvXpTotal(items)}</b></span><small>${Forge.earned(Forge.yieldFor(items))}</small>`:'対象の品はありません';
  $('bulkCheck').disabled=!items.length;
  const count=salvageable().length;
  $('pickSalvage').disabled=!count;
  $('lockSummary').textContent='ロック・鍛冶装備 '+(P.bag.length-count)+'点を除外。個別選択では▲も選べます。';
}
function updateSalvageRange(){
  const list=$('confirmItems'),down=list.scrollTop+list.clientHeight<list.scrollHeight-1;
  const checked=list.querySelectorAll('input:checked').length;
  $('salvageRange').textContent='選択 '+checked+' / '+list.childElementCount+'点'+(down?'　続き ↓':'');
}
function syncSalvage(){
  const checks=$('confirmItems').querySelectorAll('input');
  const items=confirmList.filter((it,i)=>checks[i].checked);
  $('confirmHeading').textContent=sortingForReturn()?'帰還前の分解':'分解する装備';
  const individual=$('toggleSalvage').dataset.mode==='individual'&&!sortingForReturn();
  $('toggleSalvage').textContent=individual||items.length===checks.length?'全解除':'全選択';
  $('toggleSalvage').disabled=individual&&!items.length;
  $('doSalvage').disabled=!items.length;
  $('doSalvage').textContent=items.length+'点を分解';
  $('confirmValue').textContent=items.length?'経験値 +'+salvXpTotal(items)+'　換金見込み −'+Training.estimate(items.filter(it=>!it.starter||S.cleared>0))+'　'+Forge.earned(Forge.yieldFor(items)):'分解する装備を選んでください。';
  updateSalvageRange();
  return items;
}
function reviewSalvage(items,preselect=true){
  items=items.filter(it=>!salvageProtected(it));
  if(!items.length)return;
  lastTap=null;
  confirmList=items;
  $('toggleSalvage').dataset.mode=preselect?'bulk':'individual';
  $('confirmItems').innerHTML=items.map(it=>'<label><input type="checkbox" '+(preselect?'checked':'')+'>'+
    bagIcon(it)+'<span style="color:'+RARITY[it.rar].c+'">'+(isUpgrade(it)?'▲ ':'')+it.name+
    '<small>'+RARITY[it.rar].name+' ・ '+upPercent(it)+'</small></span><span>+'+salvageXp(it)+' XP</span></label>').join('');
  $('salvageDialog').showModal();$('confirmItems').scrollTop=0;
  syncSalvage();
  $('cancelSalvage').focus();
}
function commitSalvage(){
  if(!$('salvageDialog').open || S.mode!=='bag')return;
  const items=syncSalvage().filter(it=>P.bag.includes(it)&&!salvageProtected(it));
  if(!items.length)return;
  $('salvageDialog').close();confirmList=[];
  const xp=salvXpTotal(items), materials=Forge.recover(items);
  P.bag=P.bag.filter(it=>!items.includes(it));gainXp(xp);
  bagSel=null;lastTap=null;renderBag();markBag();sfx('salvage');
  writeSave();
  if(sortingForReturn()){closeBag();return;}
  sayBag(items.length+'個を分解　経験値 +'+xp+(materials?'\n'+materials:''));
}
function initInventory(){
  const options=levels=>levels.map(r=>`<option value="${r}">${r<0?'しない':r===4?'すべての品質':RARITY[r].name+(r?'以下':'のみ')}</option>`).join('');
  $('autoSalv').innerHTML=options([-1,0,1,2,3]);$('bulkSalv').innerHTML=options([0,1,2,3,4]);
  $('autoSalv').onchange=()=>{SAVE.autoSalv=Number($('autoSalv').value);writeSave();};
  $('keepUp').onchange=()=>{SAVE.keepUp=$('keepUp').checked;writeSave();renderSalvage();};
  $('bulkSalv').onchange=renderSalvage;
  $('bulkCheck').onclick=()=>reviewSalvage(bulkList());
  $('pickSalvage').onclick=()=>reviewSalvage(salvageable(),false);
  $('confirmItems').onchange=syncSalvage;
  $('confirmItems').onscroll=updateSalvageRange;
  if('ResizeObserver' in window)new ResizeObserver(updateSalvageRange).observe($('confirmItems'));
  $('toggleSalvage').onclick=()=>{
    const inputs=[...$('confirmItems').querySelectorAll('input')];
    const on=($('toggleSalvage').dataset.mode==='bulk'||sortingForReturn())&&inputs.some(c=>!c.checked);
    for(const c of inputs)c.checked=on;
    syncSalvage();
  };
  $('cancelSalvage').onclick=()=>{$('salvageDialog').close();if(sortingForReturn())closeBag();};
  $('doSalvage').onclick=commitSalvage;
  $('bagClose').onclick=closeBag;
  $('bagTabs').onclick=e=>{const b=e.target.closest('[data-bagtab]');if(b)bagPage(b.dataset.bagtab);};
  const list=$('inventoryList');
  // 一覧をスクロールすると隠れていた行も選べる。詳細の中だけのスクロールは別扱い。
  list.onscroll=()=>{if(bagSel&&!$('itemDetail').classList.contains('expanded'))clearItemDetail();};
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
    if(!detailItem||detailItem!==selectedItem()){clearItemDetail();return;}
    if(e.target.closest('#btnEquip'))equipSel();
    else if(e.target.closest('#lockItem')){
      const it=selectedItem();
      if(!it||it.forged)return;
      it.locked=!it.locked;lastTap=null;
      writeSave();
      updateItemLock();renderSalvage();
      sayBag(it.locked?'この冒険中は分解を防ぎます\n換金・帰還の条件は同じです':'分解ロックを解除しました');
    }else if(e.target.closest('#expandDetail')){
      const box=$('itemDetail');
      box.classList.toggle('expanded');
      const body=box.querySelector('.comparison-body');
      body.scrollTop=0;updateDetailHint(body);lastTap=null;
    }
    else if(e.target.closest('#closeDetail'))clearItemDetail(true);
  };
}
