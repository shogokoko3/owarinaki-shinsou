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
    next.onclick=()=>{
      if(next.hidden||layer.hidden||document.hidden||!Treasure.advance(current))return;
      next.hidden=true;
      if(current.done)layer.hidden=true;
    };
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
  function history() {
    if (S.chest?.opened===false) return '<div class="evometer pausetr"><p class="evohead">W'+S.chest.floor+
      ' 宝箱　未開封</p><p class="small">再開後に、開封か持ち帰りを選べます。</p></div>';
    const b=S.lastChest;
    if (!b) return '';
    if(b.packed)return '<div class="evometer pausetr"><p class="evohead">W'+b.floor+' '+Treasure.labels[b.tier]+
      'の宝箱　保管済み</p><p class="small">ホームの市場で開封・出品できます。</p></div>';
    const g=b.field?null:S.gift;
    const lines=b.loot.map(({item,salvage})=>'<p class="small" style="color:'+RARITY[item.rar].c+'">'+
      RARITY[item.rar].name+'　'+item.name+(salvage?'（'+salvage+'）':'')+'</p>').join('');
    return '<div class="evometer pausetr"><p class="evohead">W'+b.floor+' 宝箱　'+titles[b.tier]+'</p>'+
      '<p class="small">宝箱 +'+b.gold.toLocaleString('ja-JP')+' G ・ '+b.bonus+(g?' ・ '+g.desc:'')+'</p>'+lines+
      (b.relic?'<p class="small">'+Relics.rarity(b.relic.id)+'　'+Relics.label(b.relic.id)+'</p>':'')+'</div>';
  }
  function setup(b) {
    stage.hidden=false;
    const g=b.field?null:S.gift, mystic=b.relic?.id>=Relics.normalTotal;
    const cards=b.loot.map(({item})=>{
      const art=typeof equipmentIcon==='function'?equipmentIcon(item):SLOT_NAME[item.slot];
      return '<div class="chest-item" style="--rar:'+RARITY[item.rar].c+'">'+art+
        '<b>'+RARITY[item.rar].name+'</b><small hidden>分解</small></div>';
    }).join('');
    const perk=g?g.desc:b.tier===2?'得意武器を含むレジェンド装備2点以上':b.tier?'レジェンド装備確定':'';
    stage.innerHTML='<div class="chest-head"><span>W'+(b.sourceFloor||b.floor)+'　'+b.boss+' 撃破</span><strong>'+titles[b.tier]+'</strong></div>'+
      '<div class="chest-result"><div class="chest-loot">'+cards+'</div>'+
      '<div class="chest-bonus"><b>'+b.bonus+'</b>'+(perk?'<span>'+perk+'</span>':'')+'</div>'+
      '<div class="chest-sum"><b>宝箱 +'+b.gold.toLocaleString('ja-JP')+' G</b>　<span>HP大回復</span>'+
      (b.coins!=null?'<small>突破 +'+b.coins+' G　熟練度 +'+b.mastery+'</small>':'')+'</div></div>';
    if (b.relic) {
      const {id,first,saved,bonus}=b.relic;
      const info=!saved?'端末に保存できません':first?(bonus||'秘宝図鑑に登録'):'再入手　所持 '+SAVE.relics[id].owned+' 個';
      stage.insertAdjacentHTML('beforeend','<div class="chest-secret" hidden><div class="chest-head"><span>封印解放</span><strong>'+
        Relics.rarity(id)+'</strong></div>'+Relics.icon(id)+'<div class="chest-bonus"><b>'+Relics.label(id)+'</b><span>'+
        (first && !mystic && bonus?'次の冒険から　':'')+info+'</span></div></div>');
    }
    heading=stage.firstElementChild; details=stage.children[1];
    tiles=details.querySelectorAll('.chest-item'); seal=stage.children[2];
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
  function jewel(b,t,dt,secret) {
    const idle=still.matches, opened=dt>=0, arrival=idle?1:ease((t-.04)/.57);
    const closing=b.revealing && t>reveal-.33;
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
  function frame() {
    const b=S.chest;
    if (!b || b.done || S.mode!=='play' || S.breakT<=.15) {
      if (!layer.hidden) { layer.hidden=true; stopHaptics(); }
      if (!b) current=null;
      return;
    }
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
      const {coinLow,coinHigh}=Treasure.goldRange(b.floor,b.tier);
      $('packHint').textContent='開封時に必ず '+coinLow.toLocaleString('ja-JP')+'〜'+coinHigh.toLocaleString('ja-JP')+' G\n持ち帰ると市場で開封・出品できます。\n回復と強化は今開けたときだけです。';
      layer.dataset.tier=b.tier;
      layer.style.setProperty('--flare',colors[b.tier]);
    }
    if (b.opened && stage.hidden) setup(b);
    layer.hidden=false;
    const t=b.wait;
    const dt=b.opened?Math.max(0,t-b.openAt):-.4;
    const secret=b.revealing && t>=reveal, mystic=secret && b.relic.id>=Relics.normalTotal;
    const age=secret?t-reveal:dt, tier=mystic?2:secret?1:b.tier;
    tap.hidden=choice.hidden=grade.hidden=b.opened || t<.34;
    next.hidden=!Treasure.ready(b);
    if (cue===0 && t>=.34) {sfx('lock',b.tier);cue=1;}
    if (cue===1 && b.opened) {
      sfx('treasure',b.tier);
      if (!secret) pulse(rhythms[b.tier]);
      cue=2;
    }
    if (cue===2 && secret) {
      sfx('unseal',mystic?1:0);
      pulse(mystic?[65,65,125]:[85]);
      cue=3;
    }
    const w=layer.clientWidth, h=layer.clientHeight, zoom=Math.min(w/380,h/670,1.36);
    const ratio=Math.min(2,window.devicePixelRatio||1);
    if (canvas.width!==Math.round(w*ratio) || canvas.height!==Math.round(h*ratio)) {
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      layer.style.setProperty('--zoom',zoom);
    }
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.setTransform(ratio*zoom,0,0,ratio*zoom,canvas.width/2,canvas.height/2-44*ratio*zoom);
    const idle=still.matches;
    layer.style.opacity=fade(t*8)*fade((S.breakT-.15)*4);
    layer.style.setProperty('--veil',fade((t-.08)*2.4));
    if (t>.24) aura(tier,idle?1:t,age,colors[tier],secret);
    jewel(b,t,age,secret);
    motes(tier,t,age,colors[tier],secret);
    if (!b.opened) return;
    const show=ease((dt+.04)*3.7), hide=b.revealing?fade((reveal-.11-t)*5):1;
    heading.style.opacity=show*hide;
    heading.style.transform='scale('+(idle?1:1.36-.36*show)+')';
    details.style.opacity=show*hide;
    for (let i=0;i<tiles.length;i++) {
      const tile=tiles[i], p=ease((dt-.075*i)*3.35);
      if (b.loot[i].salvage && tile.lastElementChild.hidden) tile.lastElementChild.hidden=false;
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
  function vaultFeedback(tier,relic){
    sfx('treasure',tier);
    pulse(rhythms[tier]);
    if(relic!==undefined)sfx('unseal',relic>=Relics.normalTotal?1:0);
  }
  return {frame,drawDrop,history,initHaptics,stopHaptics,vaultFeedback};
})();
