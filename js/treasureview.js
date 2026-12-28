'use strict';
// 開封演出の時間だけを進め、装備・停止画面を開いたら同じ瞬間から再開する。
const TreasureView = (() => {
  const layer=document.getElementById('treasure'), canvas=layer.querySelector('canvas');
  const ctx=canvas.getContext('2d'), stage=layer.querySelector('.chest-stage');
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  const sheet=new Image();
  sheet.onerror=()=>{ if (!sheet.src.startsWith(window.GAME_MIRROR)) sheet.src=window.GAME_MIRROR+'art/chests.webp'; };
  sheet.src='art/chests.webp';
  const titles=['宝箱を獲得','当たり','大当たり'];
  const colors=['#5af4e1','#6dbeff','#cd81ff'];
  const ease=x=>1-(1-clamp(x,0,1))**3;
  const fade=x=>clamp(x,0,1);
  const reveal=Treasure.revealAt, next=layer.querySelector('#chestContinue');
  let current, heading, details, tiles, seal, cue;
  const tap=layer.querySelector('#chestTap'), latch=layer.querySelector('#chestLatch');
  const choice=layer.querySelector('#boxChoice'), grade=layer.querySelector('#boxGrade');
  const panel=layer.querySelector('#waveChests'), rewards=layer.querySelector('#chestRewards');
  const bag=layer.querySelector('#chestBag'),retire=layer.querySelector('#chestReturn'),storeReturn=layer.querySelector('#packReturn');
  const bossReward=()=>S.isBoss&&S.cleared===S.floor;
  const gearRows=boxes=>boxes.flatMap(b=>b.loot).sort((a,b)=>b.item.rar-a.item.rar);
  const seasonEnd=()=>S.festival&&S.floor===(S.festival.end||5)&&bossReward();
  const continueLabel=()=>seasonEnd()?'遠征を終えて帰還':Journey.atGate()?'先へ進む':'次のウェーブへ';
  const canVibrate=typeof navigator.vibrate==='function';
  // WebKitのスイッチはユーザーが直接操作したときだけ触覚フィードバックを返す。
  const tapOnly=!canVibrate && navigator.maxTouchPoints>0 && 'switch' in latch;
  const rhythms=[[40],[36,52,70],[48,55,48,60,115]];
  let vibratingUntil=0;
  function pulse(pattern) {
    if (!canVibrate || !SAVE.chestHaptics || document.hidden) return false;
    try {
      if (!navigator.vibrate(pattern)) return false;
      vibratingUntil=performance.now()+pattern.reduce((sum,ms)=>sum+ms,0);
      return true;
    } catch (_) { return false; }
  }
  function stopHaptics() {
    if (vibratingUntil>performance.now()) {
      try { navigator.vibrate(0); } catch (_) { /* 端末側で停止済み */ }
    }
    vibratingUntil=0;
  }
  function initHaptics() {
    const toggle=$('chestHaptics'), test=$('testHaptics'), hint=$('chestHint');
    const touchTest=$('testTouch');
    toggle.disabled=!canVibrate && !tapOnly;
    test.hidden=!canVibrate;
    touchTest.hidden=!tapOnly;
    function sync() {
      toggle.setAttribute('aria-checked',String(!toggle.disabled && SAVE.chestHaptics));
      test.disabled=!SAVE.chestHaptics;
      touchTest.querySelector('input').disabled=!SAVE.chestHaptics;
      // 開封操作は全端末で共通。iPhoneの触覚を使う場合だけネイティブスイッチにする。
      const nativeSwitch=tapOnly && SAVE.chestHaptics;
      latch.type=nativeSwitch?'checkbox':'button';
      latch.toggleAttribute('switch',nativeSwitch);
      hint.textContent=canVibrate?'通常は1回、当たりは2回、大当たりは3回振動します。振動の有無は端末の設定によります。':
        tapOnly?'iOS 18以降の対応端末では、宝箱をタップして開けると振動します。':
        'このブラウザは宝箱の振動に対応していません。';
    }
    toggle.onclick=()=>{
      SAVE.chestHaptics=!SAVE.chestHaptics;
      if (!SAVE.chestHaptics) stopHaptics();
      sync();
      writeSave();
    };
    test.onclick=()=>{
      sync();
      if (!pulse(rhythms[1])) hint.textContent='振動を開始できませんでした。端末の設定をご確認ください。';
    };
    latch.onclick=()=>{
      if (tap.hidden || layer.hidden || document.hidden) return;
      if (Treasure.open(current)) tap.hidden=choice.hidden=grade.hidden=true;
    };
    retire.onclick=storeReturn.onclick=()=>confirmReturn(true);
    next.onclick=()=>{
      if(next.hidden||layer.hidden||document.hidden||!Treasure.advance(current))return;
      retire.hidden=bag.hidden=rewards.hidden=next.hidden=true;
      if(current.done)layer.hidden=true;
    };
    bag.onclick=()=>{
      if(!bag.hidden&&!layer.hidden&&!document.hidden&&S.mode==='play')openBag('chest');
    };
    rewards.onclick=()=>{
      if(!rewards.hidden&&!layer.hidden&&!document.hidden&&S.mode==='play')showList(S.chestRound,true);
    };
    stage.onclick=event=>{
      const tile=event.target.closest('button[data-loot]');
      if(!tile||layer.hidden||stage.hidden||next.hidden||current!==S.chest||S.mode!=='play'||current.revealing)return;
      const item=current.loot[Number(tile.dataset.loot)]?.item;
      if(item&&(P[item.slot]===item||P.bag.includes(item)))openBag('chest',item);
    };
    panel.onclick=waveAction;
    $('packChest').onclick=()=>{
      if(choice.hidden||layer.hidden||document.hidden||S.mode!=='play')return;
      if(!Treasure.pack(current)){
        $('packHint').textContent='保存できません。ほかのタブや端末の空き容量をご確認ください。';
        return;
      }
      tap.hidden=choice.hidden=grade.hidden=layer.hidden=true;
      toast('未開封で保管　W'+current.floor+' ・ '+Treasure.labels[current.tier]+'の宝箱','#ffe4a4');
    };
    document.addEventListener('visibilitychange',()=>{ if (document.hidden) stopHaptics(); });
    addEventListener('pagehide',stopHaptics);
    sync();
  }
  const money=n=>n.toLocaleString('ja-JP')+' G';
  const source=b=>(!b.field?'ボス　':b.elite?'精鋭　':'')+b.boss;
  const boxArt=(b,opened=b.opened)=>'<svg class="box-art" aria-hidden="true" viewBox="'+b.tier*512+' '+(opened?490:0)+' 512 480">'+
    '<image href="art/chests.webp" width="1536" height="1024" preserveAspectRatio="none"/></svg>';
  const pending=b=>!b.opened&&!b.packed;
  function grid(boxes,selected=-1){
    return '<div class="wave-grid">'+boxes.map((b,i)=>{
      const state=b.packed?'packed':b.opened?'opened':'sealed';
      const label=(i+1)+'箱目　'+Treasure.labels[b.tier]+'　'+source(b)+'　'+
        (b.packed?'保管済み':b.opened?'開封済み　'+money(b.gold):'未開封');
      const attr=' class="wave-icon '+state+'" style="--jewel:'+colors[b.tier]+'" aria-label="'+label+'"';
      if(selected<0||!pending(b))return '<span role="img"'+attr+'>'+boxArt(b)+'</span>';
      return '<button type="button" data-wave-action="select" data-index="'+i+'" aria-pressed="'+(i===selected)+'"'+attr+'>'+boxArt(b)+'</button>';
    }).join('')+'</div>';
  }
  // 個別開封と一括開封を合わせた、このウェーブの獲得分だけを集計する。
  function report(opened,interactive=false){
    const gold=opened.reduce((sum,b)=>sum+b.gold,0);
    const gear=gearRows(opened);
    const displaced=opened.flatMap(b=>b.displaced||[]);
    const salvaged=gear.filter(row=>row.salvage).map(row=>row.item).concat(displaced);
    const materials=Forge.earned(Forge.yieldFor(salvaged));
    const xp=salvaged.reduce((n,item)=>n+salvageXp(item),0);
    const relics=opened.filter(b=>b.relic);
    const bonuses=opened.filter(b=>!b.field).map(b=>'<p>'+b.bonus+(b.power?' ・ '+b.power.desc:'')+'</p>').join('');
    const drops=relics.map(({relic:r})=>'<div class="wave-relic">'+Relics.icon(r.id)+'<span>'+Relics.rarity(r.id)+' ・ '+(r.first?'初入手':'再入手')+
      '<b>'+Relics.label(r.id)+'</b>'+(r.bonus||'')+'</span></div>').join('');
    // 表示だけを強化幅順に並べ、比較ボタンは元の報酬を参照する。
    const rows=gear.map(({item,salvage,comparison},i)=>{
      const worn=P[item.slot]===item;
      const available=interactive&&!salvage&&(worn||P.bag.includes(item));
      const score=available?upRatio(item):0;
      return {item,salvage,comparison,i,worn,available,score};
    });
    if(interactive)rows.sort((a,b)=>Number(b.available)-Number(a.available)||b.score-a.score);
    const remaining=rows.filter(r=>r.available).length;
    const items=rows.map(({item,salvage,comparison,i,worn,available},position)=>{
      const label=salvage||(interactive?(worn?'装備中':available?'比較':'分解済み'):'');
      const value=interactive?(available&&!worn?upPercent(item):''):comparison;
      const text=equipmentIcon(item)+'<span><small>'+RARITY[item.rar].name+'</small>'+item.name+'</span>'+
        '<b class="loot-value">'+(value||'')+'<small>'+label+(available?' ›':'')+'</small></b>';
      const divider=interactive&&position===remaining?'<h3>分解済み　'+(gear.length-remaining)+'点</h3>':'';
      return divider+'<div style="color:'+RARITY[item.rar].c+'">'+(available?
        '<button type="button" data-wave-action="gear" data-index="'+i+'">'+text+'</button>':text)+'</div>';
    }).join('');
    return '<div class="wave-report"><div class="wave-gold"><span>宝箱ゴールド</span><b>+'+money(gold)+'</b></div>'+
      '<p>HP大回復 × '+opened.length+'　・　秘宝 '+relics.length+'個　・　装備 '+gear.length+'点</p>'+bonuses+drops+
      (salvaged.length?'<p class="smith-result">分解 '+salvaged.length+'点'+
        (displaced.length?'（かばんから入れ替え '+displaced.length+'点）':'')+
        '<br>経験値 +'+xp+(materials?'　'+materials:'')+'</p>':'')+
      (displaced.length?'<details><summary>入れ替えで分解した装備</summary>'+displaced.map(it=>'<p>'+RARITY[it.rar].name+' ・ '+it.name+'</p>').join('')+'</details>':'')+
      (interactive?(remaining?'<h3>手元の装備　'+remaining+'点</h3><p>現在の装備と比較 ・ 上昇率順</p>':''):
        '<h3>獲得装備　'+gear.length+'点</h3><p>総合評価 ・ 獲得時の装備と比較</p>')+
      '<div class="wave-gear">'+items+'</div></div>';
  }
  // 長い冒険では、詳細を開いたウェーブのアイコンと報酬だけを描画する。
  document.addEventListener('toggle',event=>{
    const record=event.target;
    if(!record.open||!record.matches('.wave-history>details')||record.childElementCount>1)return;
    const boxes=S.chestLog[record.dataset.round]?.boxes||S.chestQueue;
    const opened=boxes.filter(b=>b.opened);
    record.insertAdjacentHTML('beforeend',grid(boxes)+(opened.length?report(opened):''));
  },true);
  function history(){
    const rounds=S.chestLog.slice();
    if(!S.chestRound&&S.chestQueue.length)rounds.push({floor:S.floor,boxes:S.chestQueue});
    if(!rounds.length)return '';
    const count=rounds.reduce((n,r)=>n+r.boxes.length,0);
    return '<details class="wave-history"><summary>宝箱の記録　'+count+'箱</summary>'+
      rounds.map(({floor,boxes},i)=>{
        const left=boxes.filter(pending).length;
        return '<details data-round="'+i+'"><summary>W'+floor+'　'+boxes.length+'箱　開封 '+boxes.filter(b=>b.opened).length+
          ' ・ 保管 '+boxes.filter(b=>b.packed).length+(left?' ・ 未開封 '+left:'')+'</summary></details>';
      }).reverse().join('')+'</details>';
  }
  function action(type,text,index=''){
    const attr=' data-wave-action="'+type+'" data-index="'+index+'"';
    // iPhoneでは通常の宝箱と同じく、開封操作そのものをネイティブスイッチで受ける。
    if(tapOnly&&SAVE.chestHaptics&&(type==='open'||type==='all'))
      return '<label><input type="checkbox" switch autocomplete="off"'+attr+'>'+text+'</label>';
    return '<button type="button"'+attr+'>'+text+'</button>';
  }
  function selectedActions(b,i){
    const {coinLow,coinHigh}=Treasure.goldRange(b.floor,b.tier);
    return '<div class="wave-selection" style="--jewel:'+colors[b.tier]+'"><div class="wave-box-info">'+
      '<div><b>'+Treasure.labels[b.tier]+'の宝箱</b><span>'+source(b)+'</span></div><strong>'+
      coinLow.toLocaleString('ja-JP')+'〜'+money(coinHigh)+'</strong></div>'+
      '<div class="wave-actions">'+action('pack','持ち帰る',i)+action('open','この箱を開封',i)+'</div></div>';
  }
  let listed,selected;
  function showList(round,results=false){
    const {coins,mastery,floor,boxes}=round;
    if(listed!==round||!boxes[selected]||!pending(boxes[selected]))selected=boxes.findIndex(pending);
    listed=round;
    retire.hidden=storeReturn.hidden=tap.hidden=choice.hidden=grade.hidden=next.hidden=rewards.hidden=bag.hidden=stage.hidden=canvas.hidden=true;
    layer.style.opacity=1;layer.style.setProperty('--veil',1);
    layer.hidden=panel.hidden=false;
    const left=boxes.filter(pending).length;
    const opened=boxes.filter(b=>b.opened);
    const clue=S.lastFind?.wave===floor?'「'+Abyss.key(S.lastFind.id)+'」を確保　':'';
    const title=results?'獲得報酬　'+opened.length+'箱分':'獲得した宝箱　'+boxes.length+'箱';
    const info=results?'':clue+'突破 +'+money(coins)+' ・ 熟練度 +'+mastery;
    const body=results?report(opened,true):grid(boxes,selected);
    const foot=results?action('bag','装備を確認')+action(S.chest.opened?'finish':'back',left?'一覧に戻る':continueLabel()):left>1?
      action('store',left===boxes.length?'すべて保管':'残りを保管')+action('all','一括開封（'+left+'箱）'):'';
    const hint=results?'':(boxes[0].floor!==floor?'W'+boxes[0].floor+'相当 ・ ':'')+'保管後は市場で開封・出品できます。';
    panel.innerHTML='<header><span>ウェーブ '+floor+'</span><h2 id="waveChestTitle">'+title+'</h2>'+(info?'<p>'+info+'</p>':'')+'</header>'+
      '<div class="wave-list">'+body+'</div>'+
      (results?'':selectedActions(boxes[selected],selected))+'<footer><p role="status">'+
      (S.saveWarning?'保存できませんでした。端末の空き容量をご確認ください。':hint)+'</p>'+
      (foot?'<div class="wave-actions">'+foot+'</div>':'')+
      (bossReward()||(!results&&opened.length)?'<div class="wave-recap">'+
        (bossReward()?action('return','ここで帰還'):'')+
        (!results&&opened.length?action('report','獲得報酬 '+opened.length+'箱'):'')+'</div>':'')+'</footer>';
  }
  function waveAction(event){
    const button=event.target.closest('[data-wave-action]');
    if(!button||panel.hidden||layer.hidden||document.hidden||S.mode!=='play'||listed!==S.chestRound)return;
    const op=button.dataset.waveAction,b=listed.boxes[button.dataset.index];
    if(op==='return'){confirmReturn(true);return;}
    if(op==='bag'||op==='gear'){
      const row=op==='gear'?gearRows(listed.boxes.filter(b=>b.opened))[Number(button.dataset.index)]:null;
      openBag('chest',row?.item);
      return;
    }
    if(op==='select'){
      panel.querySelector('[aria-pressed=true]').setAttribute('aria-pressed','false');
      button.setAttribute('aria-pressed','true');
      selected=Number(button.dataset.index);
      panel.querySelector('.wave-selection').outerHTML=selectedActions(b,selected);
      return;
    }
    if(op==='report'||op==='back'){showList(listed,op==='report');return;}
    const scroll=panel.querySelector('.wave-list').scrollTop,packed=S.packed;
    if(op==='pack'||op==='store'){
      if(!(op==='store'?Treasure.packAll():Treasure.pack(b))){
        panel.querySelector('[role=status]').textContent='保存できません。ほかのタブや空き容量をご確認ください。';
        return;
      }
    }else{
      const ok=op==='open'?Treasure.open(b):op==='all'?Treasure.openAll():op==='finish'&&Treasure.advance(S.chest);
      if(!ok)return;
    }
    panel.hidden=true;
    if(!chestWaiting()){
      layer.hidden=true;
      if(S.packed>packed)toast('未開封で保管　'+(S.packed-packed)+'箱','#ffe4a4');
      return;
    }
    if(!S.chest.opened){
      showList(listed);
      if(op==='pack')panel.querySelector('.wave-list').scrollTop=scroll;
      panel.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest'});
    }
  }
  function refreshTiles(b){
    b.loot.forEach(({item},i)=>{
      const tile=tiles[i],worn=P[item.slot]===item,kept=worn||P.bag.includes(item);
      const label=!kept?'分解済み':worn?'装備中':upPercent(item);
      tile.querySelector('i').textContent=label;
      tile.setAttribute('aria-label',item.name+'　'+label+(kept?'　詳細を見る':''));
      tile.setAttribute('aria-disabled',String(!kept));
      tile.classList.toggle('salvaged',!kept);
    });
  }
  function setup(b) {
    stage.hidden=false;
    const g=b.power, mystic=b.relic?.id>=Relics.normalTotal;
    const cards=b.loot.map(({item},i)=>{
      const art=typeof equipmentIcon==='function'?equipmentIcon(item):SLOT_NAME[item.slot];
      return '<button type="button" data-loot="'+i+'" class="chest-item" style="--rar:'+RARITY[item.rar].c+'">'+art+
        '<b>'+RARITY[item.rar].name+'</b><i></i></button>';
    }).join('');
    const perk=g?g.desc:b.tier===2?'得意武器を含むレジェンド装備2点以上':b.tier?'レジェンド装備確定':'';
    stage.innerHTML='<div class="chest-head"><span>W'+(b.sourceFloor||b.floor)+'　'+b.boss+' 撃破</span><strong>'+titles[b.tier]+'</strong></div>'+
      '<div class="chest-result"><div class="chest-loot">'+cards+'</div>'+
      '<div class="chest-bonus"><b>'+b.bonus+'</b>'+(perk?'<span>'+perk+'</span>':'')+'</div>'+
      '<div class="chest-sum"><b>宝箱 +'+b.gold.toLocaleString('ja-JP')+' G</b>　<span>HP大回復</span>'+
      (b.coins!=null&&S.chestRound?.boxes.length===1?'<small>突破 +'+b.coins+' G　熟練度 +'+b.mastery+'</small>':'')+'</div></div>';
    if (b.relic) {
      const {id,first,saved,bonus}=b.relic;
      const info=!saved?'端末に保存できません':first?(bonus||'秘宝図鑑に登録'):'再入手　所持 '+SAVE.relics[id].owned+' 個';
      stage.insertAdjacentHTML('beforeend','<div class="chest-secret" hidden><div class="chest-head"><span>封印解放</span><strong>'+
        Relics.rarity(id)+'</strong></div>'+Relics.icon(id)+'<div class="chest-bonus"><b>'+Relics.label(id)+'</b><span>'+
        (first && !mystic && bonus?'次の冒険から　':'')+info+'</span></div></div>');
    }
    heading=stage.firstElementChild; details=stage.children[1];
    tiles=details.querySelectorAll('.chest-item'); seal=stage.children[2];
    refreshTiles(b);
    renderSubIcons();
  }

  function glow(r,color,alpha) {
    const gradient=ctx.createRadialGradient(0,0,0,0,0,r);
    gradient.addColorStop(0,color); gradient.addColorStop(1,color+'00');
    ctx.globalAlpha=fade(alpha); ctx.fillStyle=gradient;
    ctx.fillRect(-r,-r,r*2,r*2);
  }
  function star(x,y,r,color) {
    ctx.fillStyle=color;
    ctx.beginPath();ctx.moveTo(x,y-r*1.42);
    for (const [a,b] of [[.17,-.18],[1,0],[.17,.18],[0,1.42],[-.17,.18],[-1,0],[-.17,-.18]]) ctx.lineTo(x+a*r,y+b*r);
    ctx.fill();
  }
  function halo(r,angle,color) {
    ctx.save(); ctx.rotate(angle);
    ctx.strokeStyle=color; ctx.lineWidth=1;
    for (const radius of [r-8,r,r+3]) {
      ctx.beginPath();ctx.arc(0,0,radius,0,TAU);ctx.stroke();
    }
    for (let i=0;i<24;i++) {
      ctx.rotate(TAU/24);
      ctx.beginPath();ctx.moveTo(0,r-8);ctx.lineTo(i%3?3:7,r-4);ctx.lineTo(0,r);
      ctx.lineTo(i%3?-3:-7,r-4);ctx.closePath();ctx.stroke();
      if (!(i%3)) star(0,r-4,6,'#fff8c8');
    }
    ctx.restore();
  }
  // 左右一対の翼。根元から順に羽を広げる。
  function wings(amount,t) {
    const gold=ctx.createLinearGradient(9,0,136,-18);
    ['#c77916','#ffe596','#fffde7','#f7ae37','#fff7b8'].forEach((c,i)=>gold.addColorStop(i/4,c));
    for (const dir of [-1,1]) {
      ctx.save();ctx.scale(dir,1);ctx.translate(42,14);
      ctx.rotate((1-amount)*.95+Math.sin(t*3)*.035);
      ctx.lineWidth=.9;
      for (let i=0;i<7;i++) {
        const x=143-i*10, y=-110+i*23;
        ctx.fillStyle=gold;ctx.strokeStyle='#a55616';
        ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(26,y*.46,95-i*6,y*.27,x,y);
        ctx.bezierCurveTo(x-14,y+50-i*2,x*.66,y*.34+14,18,23);ctx.closePath();ctx.fill();ctx.stroke();
        ctx.strokeStyle='#fffbe5';ctx.beginPath();ctx.moveTo(33,3);
        ctx.quadraticCurveTo(x*.81,y*.38,x-7,y+12);ctx.stroke();
        if (i%2===0) star(x-22,y+22,4,'#fffce0');
      }
      ctx.restore();
    }
  }
  function aura(tier,time,dt,base,shatter) {
    const opened=dt>=0, charge=ease((time-.32)*2), burst=opened?Math.exp(-dt*4):0;
    const color=shatter?'#ffe590':base;
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    glow(190+30*tier,color,.37*charge);
    ctx.globalAlpha=charge*.52;
    halo(102+tier*6,time*.14,color);
    if (tier) halo(90+tier*8,-time*.32,'#ffe39e');
    if (!still.matches) {
      const ray=ctx.createLinearGradient(0,0,0,-325);
      ray.addColorStop(0,'#ffffda');ray.addColorStop(.4,tier===2?'#ffc35e98':color+'98');ray.addColorStop(1,color+'00');
      ctx.fillStyle=ray;
      ctx.save();ctx.rotate(time*.18);
      const count=10+tier*7;
      for (let i=0;i<count;i++) {
        ctx.rotate(TAU/count);
        ctx.globalAlpha=fade(charge*(.11+.05*tier+burst)*(.72+.27*Math.cos(3*time+i*7)));
        ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-9-i%4*8,-330);ctx.lineTo(20,-330);ctx.fill();
      }
      ctx.restore();
      if (burst) {
        ctx.globalAlpha=burst;ctx.lineWidth=2+burst*6;ctx.strokeStyle='#fff3be';
        ctx.beginPath();ctx.arc(0,0,38+dt*380,0,TAU);ctx.stroke();
      }
    }
    ctx.restore();
    if (tier===2 && opened) {
      ctx.save();ctx.globalAlpha=ease(dt*4);
      wings(still.matches?1:ease(dt*2.5),time);ctx.restore();
    }
  }
  // 確定した結果から軌道を計算し、演出では戦闘用の乱数を消費しない。
  function motes(tier,t,d,color,cracks) {
    if (still.matches) return;
    ctx.save();ctx.globalCompositeOperation='lighter';
    for (let i=0;i<21+tier*23;i++) {
      const f=(i*.61803+t*(.14+i%6*.024))%1;
      const x=Math.sin(14.37*i+t*.52)*(76+i%9*17), y=239-488*f;
      ctx.globalAlpha=Math.sin(f*Math.PI)*(.66+.31*Math.cos(i+t*4));
      star(x,y,i%6===0?6:2.8,i%2?'#ffe698':color);
    }
    if (d>0 && d<1.65) {
      for (let i=0;i<24+tier*23;i++) {
        const a=i*2.399, r=(55+(i%11)*16)*ease(d*1.3);
        const x=r*Math.cos(a), y=r*Math.sin(a)-112*d+168*d*d;
        ctx.globalAlpha=fade(1.65-d);
        if (cracks && i%2) {
          ctx.save();ctx.translate(x,y);ctx.rotate(a+d*6);ctx.fillStyle=i%3?'#ffdd91':color;
          ctx.beginPath();ctx.moveTo(-3,-3);ctx.lineTo(4,1);ctx.lineTo(-1,12);ctx.fill();ctx.restore();
        } else star(x,y,2+i%6,i%3?'#ffe481':'#fffbed');
      }
    }
    ctx.restore();
  }
  function jewel(b,t,dt,secret,closing) {
    const idle=still.matches, opened=dt>=0, arrival=idle?1:ease((t-.04)/.57);
    const jitter=idle?0:closing?3:!opened && dt>-.36?1.35+b.tier:0;
    const width=(143+17*b.tier)*(.26+.74*arrival)*(idle?1:1+.15*Math.sin(dt*17)*Math.exp(-Math.abs(dt)*6));
    const left=clamp((b.x-S.cam.x)/S.viewW,-.39,.39), top=clamp((b.y-S.cam.y)/S.viewH,-.39,.39);
    ctx.save();
    ctx.translate(left*380*(1-arrival)+Math.sin(t*83)*jitter,
      (top*590+44)*(1-arrival)-Math.sin(arrival*Math.PI)*53+(idle?0:3*Math.sin(t*4)));
    if (!secret && sheet.naturalWidth) {
      const k=sheet.naturalWidth/1536;
      ctx.drawImage(sheet,b.tier*512*k,(opened&&!closing?490:0)*k,512*k,480*k,-width/2,-width*.47,width,width*.94);
    } else if (!secret) {
      ctx.fillStyle='#162038';ctx.strokeStyle='#ffe192';ctx.lineWidth=4;
      ctx.fillRect(-55,-40,110,80);ctx.strokeRect(-55,-40,110,80);
      ctx.strokeRect(-55,-40,110,32);star(0,-5,18,colors[b.tier]);
    }
    if (!secret && (!opened || closing)) {
      ctx.translate(0,width*.09);
      ctx.globalCompositeOperation='lighter';
      glow(66,'#ffdf85',closing?.9:fade((dt+.35)*2.8));
      star(0,0,23,'#fff9ca');
      if (closing) {ctx.globalAlpha=.96;halo(40,t*2,'#fff2a3');}
    }
    if (!idle && dt>=0 && dt<.6) {
      ctx.globalCompositeOperation='lighter';glow(190,'#fff6cb',1.28*Math.exp(-dt*7));
    }
    ctx.restore();
  }
  function drawDrop(c,f,p) {
    const glide=still.matches?0:fade((p-.46)/.54)**2;
    const lift=still.matches?0:Math.sin(Math.PI*fade(p*2.2))*22+Math.sin(Math.PI*glide)*30;
    const scale=(1-glide*.6)/Math.min(1,SCALE);
    c.save();
    c.translate(f.x+(P.x-f.x)*glide,f.y+(P.y-f.y)*glide-16-lift);
    c.scale(scale,scale);
    c.globalAlpha=fade((1-p)*6);
    const halo=c.createRadialGradient(0,0,0,0,0,44);
    halo.addColorStop(0,colors[f.tier]);halo.addColorStop(1,colors[f.tier]+'00');
    c.fillStyle=halo;c.fillRect(-44,-44,88,88);
    if(sheet.naturalWidth){
      const k=sheet.naturalWidth/1536;
      c.drawImage(sheet,512*f.tier*k,0,512*k,480*k,-23,-22,46,43);
    }
    for(let i=0;i<5;i++){
      const angle=i*TAU/5+(still.matches?0:p);
      Art.spark(c,Math.cos(angle)*25,Math.sin(angle)*20,3,'#fff4b0');
    }
    c.restore();
  }
  function prepareCanvas(){
    const w=layer.clientWidth, h=layer.clientHeight, zoom=Math.min(w/380,h/670,1.36);
    const ratio=Math.min(2,window.devicePixelRatio||1);
    if (canvas.width!==Math.round(w*ratio) || canvas.height!==Math.round(h*ratio)) {
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      layer.style.setProperty('--zoom',zoom);
    }
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.setTransform(ratio*zoom,0,0,ratio*zoom,canvas.width/2,canvas.height/2-44*ratio*zoom);
  }
  // 箱の画像と獲得品を同じ列に置き、全箱の蓋を同じフレームで開く。
  function setupRow(row,count){
    const {boxes,index,tier}=row;
    const progress=(index+1)+(boxes.length>1?'〜'+(index+boxes.length):'')+' / '+count+'箱';
    const gold=boxes.reduce((n,b)=>n+b.gold,0), gear=boxes.reduce((n,b)=>n+b.loot.length,0);
    const slots=boxes.map(b=>{
      const item=b.loot[0].item;
      return '<div class="row-slot'+(b.relic?' has-relic':'')+'" style="--jewel:'+colors[b.tier]+';--rar:'+RARITY[item.rar].c+'">'+
        '<div class="row-prize">'+equipmentIcon(item)+(b.relic?Relics.icon(b.relic.id):'')+'</div>'+
        boxArt(b,false)+'<b>'+Treasure.labels[b.tier]+'</b></div>';
    }).join('');
    const names=boxes.filter(b=>b.relic).map(b=>'<span>'+Relics.label(b.relic.id)+'</span>').join('');
    stage.hidden=false;
    stage.innerHTML='<div class="chest-head"><span>W'+S.chestRound.floor+'　'+progress+'</span><strong>一括開封</strong></div>'+
      '<div class="chest-row" data-phase="sealed">'+slots+'</div>'+
      '<div class="chest-bonus row-bonus" hidden><b>装備 '+gear+'点　＋'+money(gold)+'</b>'+
      '<div class="row-relics" hidden>'+names+'</div></div>';
    heading=stage.querySelector('.chest-head strong');
    tiles=stage.querySelector('.chest-row');
    details=stage.querySelector('.row-bonus');
    seal=details.querySelector('.row-relics');
    layer.dataset.tier=tier;
    layer.style.setProperty('--flare',colors[tier]);
    renderSubIcons();
  }
  function rowFrame(batch,elapsed){
    const row=batch.rows.find(r=>elapsed<r.end)||batch.rows.at(-1);
    const {tier,burst,secret,boxes}=row;
    if(current!==row){
      current=row;cue=0;
      tap.hidden=choice.hidden=grade.hidden=next.hidden=rewards.hidden=bag.hidden=true;
      setupRow(row,batch.count);
    }
    const dt=elapsed-burst, released=secret>0&&elapsed>=secret;
    const age=released?elapsed-secret:dt;
    const time=1+dt, idle=still.matches;
    if(!cue&&dt>=0){
      cue=1;
      tiles.dataset.phase='opened';
      for(const art of tiles.querySelectorAll('.box-art'))art.viewBox.baseVal.y=490;
      details.hidden=false;
      if(tier)heading.textContent=titles[tier];
      // 同じ音を重ねず、この列で最も高い等級の音と振動を一度だけ鳴らす。
      sfx('treasure',tier);pulse(rhythms[tier]);
    }
    if(secret&&cue===1&&elapsed>=secret-.24){
      cue=2;
      tiles.dataset.phase='unsealing';
      for(const art of tiles.querySelectorAll('.has-relic .box-art'))art.viewBox.baseVal.y=0;
    }
    if(released&&cue===2){
      cue=3;
      const mystic=boxes.some(b=>b.relic?.id>=Relics.normalTotal);
      tiles.dataset.phase='revealed';
      for(const art of tiles.querySelectorAll('.has-relic .box-art'))art.viewBox.baseVal.y=490;
      heading.textContent='封印解放';
      seal.hidden=false;
      sfx('unseal',mystic?1:0);pulse(mystic?[65,65,125]:[85]);
    }
    // 一時停止中にCSSの時間だけ進まないよう、全ての動きに開封時計を使う。
    const lift=idle?1:ease(age*3.4);
    tiles.style.setProperty('--rise',(1-lift)*68+'px');
    tiles.style.setProperty('--lift',lift);
    tiles.style.setProperty('--shake',idle?0:Math.sin(time*78)*2+'px');
    tiles.style.setProperty('--flash',idle||age<0?0:Math.exp(-age*6));
    const bounce=idle||dt<0?0:Math.sin(dt*13)*Math.exp(-dt*5);
    tiles.style.transform='translateY('+(-15*bounce)+'px)';
    details.style.opacity=idle?1:ease(dt*4);
    aura(tier,idle?1:time,age,colors[tier],released);
    motes(tier,time,age,colors[tier],released);
  }
  function frame() {
    const active=S.chest;
    if (!active || active.done || S.mode!=='play' || S.breakT<=.15) {
      if (!layer.hidden) { layer.hidden=true; stopHaptics(); }
      if (!active||active.done){current=listed=null;panel.hidden=true;}
      return;
    }
    const round=S.chestRound,batch=round?.batch;
    if(round&&((round.boxes.length>1&&!active.opened)||(batch&&Treasure.ready(active))||(!panel.hidden&&listed===round))){
      layer.hidden=false;
      if(!active.opened&&listed!==round)sfx('lock',Math.max(...round.boxes.map(box=>box.tier)));
      if(panel.hidden||listed!==round)showList(round,!!batch);
      return;
    }
    panel.hidden=true;
    canvas.hidden=false;
    layer.hidden=false;
    prepareCanvas();
    const elapsed=active.opened?active.wait-active.openAt:-.4;
    if(batch)return rowFrame(batch,elapsed);
    const b=active,dt=elapsed,t=b.wait;
    const secretAge=t-reveal;
    const revealing=b.revealing;
    const secret=revealing&&secretAge>=0, mystic=secret&&b.relic.id>=Relics.normalTotal;
    const age=secret?secretAge:dt, tier=mystic?2:secret?1:b.tier;
    if (current!==b) {
      current=b; cue=0;
      latch.checked=false;
      stage.hidden=true;
      grade.textContent='W'+b.floor+(b.field&&b.sourceFloor!==b.floor?'相当':'')+'　'+Treasure.labels[b.tier]+'の宝箱';
      if(b.field){
        const note=document.createElement('small');
        note.textContent='W'+b.sourceFloor+'　'+b.boss+'から入手'+(S.chestQueue.length?' ・ 残り'+S.chestQueue.length+'箱':'');
        grade.append(note);
      }else if(S.lastFind?.wave===b.floor){
        const note=document.createElement('small');
        note.textContent='「'+Abyss.key(S.lastFind.id)+'」を確保';
        grade.append(note);
      }
      if(bossReward()&&round?.boxes.length===1){
        const prize=document.createElement('small');
        prize.className='boss-prize';
        prize.textContent='突破 +'+money(round.coins)+'　熟練度 +'+round.mastery;
        grade.append(prize);
      }
      const {coinLow,coinHigh}=Treasure.goldRange(b.floor,b.tier);
      $('packHint').textContent='開封時に必ず '+coinLow.toLocaleString('ja-JP')+'〜'+coinHigh.toLocaleString('ja-JP')+' G\n持ち帰ると市場で開封・出品できます。\n回復と強化は今開けたときだけです。';
      layer.dataset.tier=b.tier;
      layer.style.setProperty('--flare',colors[b.tier]);
    }
    if (b.opened && dt>=0 && stage.hidden) setup(b);
    tap.hidden=choice.hidden=grade.hidden=b.opened || t<.34;
    storeReturn.hidden=choice.hidden||!bossReward();
    const packLabel=seasonEnd()?'保管して帰還':Journey.atGate()?'保管して進む':bossReward()?'保管して続行':'未開封で持ち帰る';
    if($('packChest').textContent!==packLabel)$('packChest').textContent=packLabel;
    next.hidden=!Treasure.ready(active);
    bag.hidden=rewards.hidden=next.hidden||!round||!!(b.relic&&!b.revealing);
    retire.hidden=bag.hidden||!bossReward();
    if (cue===0 && t>=.34) {if(!b.opened)sfx('lock',b.tier);cue=1;}
    if (cue===1 && b.opened && dt>=0) {
      sfx('treasure',b.tier);
      if (!secret) pulse(rhythms[b.tier]);
      cue=2;
    }
    if (cue===2 && secret) {
      sfx('unseal',mystic?1:0);
      pulse(mystic?[65,65,125]:[85]);
      cue=3;
    }
    const idle=still.matches;
    layer.style.opacity=fade(t*8)*fade((S.breakT-.15)*4);
    layer.style.setProperty('--veil',fade((t-.08)*2.4));
    if (t>.24) aura(tier,idle?1:t,age,colors[tier],secret);
    jewel(b,t,age,secret,revealing&&secretAge>-.33);
    motes(tier,t,age,colors[tier],secret);
    if (!b.opened||dt<0) return;
    if(!next.hidden){
      const text=b.relic&&!b.revealing?'秘宝を確認':S.chestQueue.length?'一覧に戻る':continueLabel();
      if(next.firstElementChild.textContent!==text)next.firstElementChild.textContent=text;
    }
    const freeze=next.hidden||!!revealing;
    if(stage.inert!==freeze)stage.inert=freeze;
    const show=ease((dt+.04)*3.7), hide=revealing?fade((-.11-secretAge)*5):1;
    heading.style.opacity=show*hide;
    heading.style.transform='scale('+(idle?1:1.36-.36*show)+')';
    details.style.opacity=show*hide;
    for (let i=0;i<tiles.length;i++) {
      const tile=tiles[i], p=ease((dt-.075*i)*3.35);
      tile.style.opacity=p;
      if (!idle) tile.style.transform='translate('+((tiles.length-1)/2-i)*68*(1-p)+'px,'+
        (-135*(1-p)-Math.sin(p*Math.PI)*29)+'px) scale('+(.48+.52*p)+')';
    }
    if (seal) {
      seal.hidden=!secret;
      if (secret) {
        const scale=ease(age*3.65);
        seal.style.opacity=scale;seal.style.transform='scale('+(idle?1:.68+scale*.32)+')';
      }
    }
  }
  function refreshRewards(){
    if(current&&current===S.chest&&current.opened&&!S.chestRound?.batch&&!stage.hidden)refreshTiles(current);
    if(panel.hidden||listed!==S.chestRound||!panel.querySelector('.wave-report'))return;
    const list=panel.querySelector('.wave-list');
    const top=list.scrollTop;
    list.innerHTML=report(listed.boxes.filter(b=>b.opened),true);
    list.scrollTop=top;
  }
  function vaultFeedback(tier,relic){
    sfx('treasure',tier);
    pulse(rhythms[tier]);
    if(relic!==undefined)sfx('unseal',relic>=Relics.normalTotal?1:0);
  }
  return {frame,drawDrop,history,refreshRewards,initHaptics,stopHaptics,vaultFeedback};
})();
