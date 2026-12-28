'use strict';
/* =========================================================
   終わりなき深淵 — 描画（キャンバス）
   ========================================================= */

const cv = document.getElementById('cv');
const g = cv.getContext('2d');
let DPR = 1, VW = 0, VH = 0, SCALE = 1, canvasLeft = 0;

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, typeof Voyage!=='undefined'&&Voyage.limited()?1.25:2);
  const bounds = cv.getBoundingClientRect();
  canvasLeft = bounds.left;
  VW = bounds.width; VH = bounds.height;
  cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR);
  // 短い辺に約500〜640ドット分の世界が映るように（スマホでは少し寄る）
  SCALE = clamp(Math.min(VW, VH) / (Math.min(VW, VH) < 600 ? 500 : 640), 0.7, 1.5);
}

// ---------- 小さな描画ヘルパー ----------
const RGB = new Map();
function hexA(hex, a) {
  let v = RGB.get(hex);
  if (!v) { const n = parseInt(hex.slice(1), 16); v = `${n >> 16},${(n >> 8) & 255},${n & 255}`; RGB.set(hex, v); }
  return `rgba(${v},${a})`;
}
function rr(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function circ(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
function ell(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); }
function glow(c, x, y, r, col, a = 0.6) {
  const gr = c.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, hexA(col, a)); gr.addColorStop(1, hexA(col, 0));
  c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
}
function line(c, x1, y1, x2, y2) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }

const paintHero = Art.portrait;

// ★3の精霊と動物は通常時は標準ボス、ボス戦中は出現したボスと描画サイズを揃える。
function bossSpriteSize(radius = 40) { return radius * 3.03; }

function drawEnemy(e, t) {
  const d = e.def;
  if (e.st === 'tele') {
    const m = Math.hypot(e.cvx, e.cvy) || 1;
    g.save();g.translate(e.x,e.y);g.rotate(Math.atan2(e.cvy,e.cvx));
    const range=m*.6;
    g.fillStyle='rgba(255,60,60,.28)';g.fillRect(0,-e.r,range,e.r*2);
    g.strokeStyle='#fc605c';g.lineWidth=1.5;
    for(const side of [-1,1])line(g,0,side*e.r,range,side*e.r);
    g.strokeStyle='#ffc18a';g.lineWidth=3;
    for(let x=range-16-(e.stT*100)%48;x>0;x-=48) {
      g.beginPath(); g.moveTo(x-7,-8); g.lineTo(x,0); g.lineTo(x-7,8); g.stroke();
    }
    g.restore();
  }
  g.save(); g.translate(e.x, e.y);
  if (e.alpha != null && e.alpha < 1) g.globalAlpha = e.alpha;
  const lift = e.h || 0; // 跳んでいる高さ（影は地面に残す）
  g.fillStyle = 'rgba(0,0,0,.35)'; ell(g, 0, e.r * 0.85, e.r * 0.9 * (1 - lift / 200), e.r * 0.3 * (1 - lift / 200));
  g.translate(0, -lift);
  if (e.elite) glow(g, 0, 0, e.r * 2, '#f3c34f', 0.35 + Math.sin(t * 6) * 0.1);
  if (e.boss) {
    glow(g, 0, 0, e.r * 2.3, d.c, 0.28);
    if (e.rage) glow(g, 0, 0, e.r * 2, '#ff2a2a', 0.3 + Math.sin(t * 10) * 0.12);
  }
  if (e.slow > 0 || e.burn > 0) ElementFx.status(e,t);
  let left = P ? P.x < e.x : Math.cos(e.wa || 0) < 0;
  // 守護者と取り巻きの原画は左向き。
  if(d.escort!=null){
    Art.sigil(g,0,e.r*.8,e.r*1.06,Art.reduced.matches?0:t,e.rage?'#ff5e49':d.c,4,.86);
    // 照準が定まったら、横切ったプレイヤーではなく予告した方向を向く。
    const dash=e.st==='charge'||e.st==='tele';
    if(dash||e.st==='aim'||e.attackUntil>t){
      const vx=dash?e.cvx:e.ax,vy=dash?e.cvy:e.ay;
      left=vx<0;
      if(!Art.reduced.matches&&(e.st==='charge'||e.attackUntil>t)){
        g.rotate(clamp(Math.atan2(vy,Math.abs(vx)),-.95,.95)*(left?-1:1));
      }
    }
    if(e.st==='aim'&&d.escort===1){
      const r=5+9*(1-e.stT/.9);
      glow(g,e.ax*21,e.ay*21,r*2,d.c,.9);
      Art.spark(g,e.ax*21,e.ay*21,r,'#ffefa6');
    }
  }
  if(e.horn&&S.practice?.war)GuildWar.horn(g,e);
  else{
    g.scale(left !== (d.guardian!=null||d.escort!=null) ? -1 : 1,1);
    Art.monster(g,e,t,e.boss ? bossSpriteSize(e.r) : e.r*2.55);
  }
  g.restore();
  if(e.brokenUntil>S.t&&e.alpha!==0){
    g.save();g.translate(e.x,e.y-lift);ElementFx.broken(e);g.restore();
  }
  if (e.sunUntil > t && e.alpha !== 0) {
    // 日輪鹿の印。HPバーと重ねず、効果が切れる直前に光を弱める。
    g.save();
    g.translate(e.x, e.y - lift - e.r * 1.45 - (e.boss ? 6 : 18));
    g.globalAlpha = Math.min(1, (e.sunUntil - t) * 5);
    g.fillStyle = '#42230d'; circ(g,0,0,6);
    g.strokeStyle = '#ffcd57'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(0,0,5,0,TAU); g.stroke();
    for (let i=0;i<8;i++) { line(g,0,6,0,i%2 ? 7 : 9); g.rotate(TAU/8); }
    g.fillStyle = '#fff5af'; circ(g,0,0,2.8);
    g.restore();
  }
  if (!e.boss && e.hp < e.maxHp) {
    const w = e.r * 2;
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(e.x - w / 2, e.y - e.r * 1.45 - 9, w, 4);
    g.fillStyle = e.elite ? '#f3c34f' : '#e5473b'; g.fillRect(e.x - w / 2, e.y - e.r * 1.45 - 9, w * Math.max(0, e.hp / e.maxHp), 4);
  }
}

// ---------- 床と壁 ----------
const patCache = {};
const floorArt = Art.image('floor', 'png');
// 手がかりを運ぶ間の色だけを差し替える。音楽や地形攻撃に使う S.theme は変えない。
const crimson={name:'深淵の追跡',wall:'#640414',wallTop:'#a02c2c',light:'#ff5028',line:'#09030c',f1:'#250811'};
function etchCracks(ctx){
  // 床の亀裂はタイルに一度だけ焼き込む。ゲームの抽選用乱数は使わない。
  function fissure(x,y,a,len,branch){
    ctx.beginPath();ctx.moveTo(x,y);
    let bx,by;
    for(let j=0;j<12;j++){
      const v=a+Math.sin(x*8+y*2)*.89;
      x+=Math.cos(v)*len/12;y+=Math.sin(v)*len/12;
      ctx.lineTo(x,y);
      if(j===5){bx=x;by=y;}
    }
    ctx.shadowColor='#f2121e';ctx.shadowBlur=9;
    ctx.strokeStyle='#660913';ctx.lineWidth=branch?2.6:1.5;ctx.stroke();
    ctx.shadowBlur=0;ctx.strokeStyle=branch?'#f24422':'#b72b24';ctx.lineWidth=branch?1.2:.8;ctx.stroke();
    if(branch)fissure(bx,by,a+1.3,len*.52,false);
  }
  ctx.save();ctx.lineJoin='round';
  for(const [x,y,a,len] of [[121,88,.54,117],[379,383,2.64,142],[396,117,1.81,94],[56,370,-1.39,107]]){
    glow(ctx,x,y,88,'#dd1120',.19);
    fissure(x,y,a,len,true);fissure(x,y,a+2.92,len*.63,false);
  }
  ctx.restore();
}
function floorPattern(th) {
  if (!floorArt.naturalWidth) return th.f1;
  if (patCache[th.name]) return patCache[th.name];
  const tile=document.createElement('canvas');
  tile.width=tile.height=512;
  const ctx=tile.getContext('2d');
  ctx.drawImage(floorArt,0,0,512,512);
  ctx.globalCompositeOperation='color';
  ctx.fillStyle=th===THEMES[0]?'#324d56':th.wall;
  ctx.fillRect(0,0,512,512);
  ctx.globalCompositeOperation='source-over';
  ctx.fillStyle=hexA(th.line,th===crimson?.46:.27);
  ctx.fillRect(0,0,512,512);
  if(th===crimson)etchCracks(ctx);
  const area=th===crimson?19:th.mark==null?THEMES.indexOf(th):[8,6,7][th.mark];
  if(area>=5){
    // 区域の床には守護者の星環と同じ意匠を焼き込む。毎フレームの再描画は不要。
    ctx.translate(256,256);ctx.rotate(area*Math.PI/9);ctx.strokeStyle=hexA(th.light,.135);ctx.lineWidth=1.8;
    const spokes=area===19?12:5+area%5;
    for(let i=0;i<spokes;i++){
      ctx.rotate(TAU/spokes);
      ctx.beginPath();ctx.arc(0,0,106,.06,TAU/spokes-.06);ctx.stroke();
      ctx.beginPath();ctx.moveTo(45,0);ctx.lineTo(106,-13);ctx.lineTo(166,0);ctx.lineTo(106,13);ctx.closePath();ctx.stroke();
    }
  }
  return patCache[th.name]=g.createPattern(tile,'repeat');
}
// 画面端を這う赤い霧と火の粉。攻撃予告や敵、味方よりも奥のレイヤーに描く。
let crimsonMist;
function drawPursuit(t){
  if(!crimsonMist){
    const mist=crimsonMist=document.createElement('canvas');
    mist.width=256;mist.height=512;
    const ctx=mist.getContext('2d');
    const shade=ctx.createLinearGradient(0,0,256,0);
    shade.addColorStop(0,'#090007f5');shade.addColorStop(.45,'#15000881');shade.addColorStop(1,'#17000b00');
    ctx.fillStyle=shade;ctx.fillRect(0,0,256,512);
    for(let j=0;j<32;j++){
      const y=16*j,x=45+44*Math.sin(j*1.28);
      for(const dy of [-512,0,512])glow(ctx,x,y+dy,62+29*Math.cos(j*2.6),'#ca0916',.15+.08*Math.sin(j));
    }
    const rim=ctx.createLinearGradient(0,0,86,0);
    rim.addColorStop(0,'#060008eb');rim.addColorStop(1,'#06000800');
    ctx.fillStyle=rim;ctx.fillRect(0,0,86,512);
  }
  const quiet=Art.reduced.matches;
  const time=quiet?0:t, beat=quiet?0:Math.pow(.5+.5*Math.sin(time*3.7),5);
  g.save();g.setTransform(DPR,0,0,DPR,0,0);
  for(const side of [0,1]){
    g.save();
    if(side){g.translate(VW,0);g.scale(-1,1);}
    const y=(time*(side?23:18)+side*VH*.47)%VH;
    g.globalAlpha=.78+.19*beat;
    g.drawImage(crimsonMist,0,-y,VW*.42,VH+1);
    g.drawImage(crimsonMist,0,VH-y,VW*.42,VH+1);
    g.restore();
  }
  if(!quiet){
    for(let i=0;i<36;i++){
      const p=(i*.623+time*(.09+.022*(i%6)))%1;
      const x=VW*((i*.371)%1)+Math.sin(time*1.9+i)*8,y=VH*(1-p);
      g.globalAlpha=Math.sin(p*Math.PI)*(.70+.24*Math.sin(time*4+i));
      g.strokeStyle=i%3?'#ff5835':'#ffad5c';g.lineWidth=i%3?1:1.5;
      line(g,x,y,x+Math.sin(i)*2,y+2+i%5);
    }
  }
  g.restore();
}
function drawWalls(th) {
  const T = 44;
  g.fillStyle = th.wall;
  g.fillRect(-T, -T * 1.7, ROOM + T * 2, T * 1.7);
  g.fillRect(-T, ROOM, ROOM + T * 2, T);
  g.fillRect(-T, 0, T, ROOM); g.fillRect(ROOM, 0, T, ROOM);
  g.fillStyle = 'rgba(0,0,0,.28)';
  for (let x = -T; x < ROOM + T; x += 36) { g.fillRect(x, -T * 1.7, 2, T * 0.85); g.fillRect(x + 18, -T * 0.85, 2, T * 0.85); }
  g.fillRect(-T, -T * 0.85, ROOM + T * 2, 2);
  g.fillStyle = th.wallTop;
  g.fillRect(-T, -7, ROOM + T * 2, 7); g.fillRect(-T, ROOM, ROOM + T * 2, 5);
  g.fillRect(-7, 0, 7, ROOM); g.fillRect(ROOM, 0, 7, ROOM);
  const gr = g.createLinearGradient(0, 0, 0, 46);
  gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, ROOM, 46);
}
function drawDecor(d, t, th) {
  if (d.k === 'torch') {
    g.fillStyle = '#2a2220'; g.fillRect(d.x - 3, d.y - 4, 6, 10);
    const f = Math.sin(t * 12 + d.x) * 1.5;
    g.fillStyle = th.light; g.beginPath(); g.moveTo(d.x - 4.5, d.y - 4); g.quadraticCurveTo(d.x, d.y - 20 - f, d.x + 4.5, d.y - 4); g.fill();
    g.fillStyle = '#fff4c8'; circ(g, d.x, d.y - 6, 2);
    return;
  }
  g.save(); g.translate(d.x, d.y); g.rotate(d.a || 0); g.scale(d.s || 1, d.s || 1);
  if (d.k === 'bones') {
    g.fillStyle = 'rgba(220,210,190,.45)'; g.fillRect(-9, -1.5, 18, 3); g.fillRect(-1.5, -7, 3, 14);
    circ(g, -9, 0, 2.2); circ(g, 9, 0, 2.2);
  } else if (d.k === 'skull') {
    g.fillStyle = 'rgba(225,215,195,.55)'; circ(g, 0, 0, 5.5); g.fillRect(-3, 3, 6, 3);
    g.fillStyle = 'rgba(20,14,18,.8)'; circ(g, -2, -0.5, 1.4); circ(g, 2, -0.5, 1.4);
  } else if (d.k === 'rubble') {
    g.fillStyle = 'rgba(120,110,120,.35)'; g.fillRect(-6, -3, 7, 5); g.fillRect(2, -1, 5, 4); g.fillRect(-2, 3, 4, 3);
  } else if (d.k === 'crack') {
    g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1.6; g.beginPath();
    g.moveTo(-14, 0); g.lineTo(-6, 3); g.lineTo(0, -2); g.lineTo(7, 2); g.lineTo(14, -1); g.stroke();
  } else if (d.k === 'rune') {
    const a = 0.18 + Math.sin(t * 1.5 + d.x) * 0.08;
    g.strokeStyle = hexA(th.light, a); g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, 38, 0, TAU); g.stroke();
    g.beginPath(); g.arc(0, 0, 28, 0, TAU); g.stroke();
    g.beginPath();
    for (let i = 0; i < 6; i++) { const q = i / 6 * TAU, q2 = (i + 2) / 6 * TAU; g.moveTo(Math.cos(q) * 28, Math.sin(q) * 28); g.lineTo(Math.cos(q2) * 28, Math.sin(q2) * 28); }
    g.stroke();
  }
  g.restore();
}

// ---------- 弾・効果 ----------
// ボスの範囲攻撃の予告（満ちたら当たる）と、燃える床
function drawHazard(h, t) {
  if (h.k === 'pool') {
    const a = Math.min(1, h.t / 0.2, (h.life - h.t) / 0.6);
    glow(g, h.x, h.y, h.r * 1.3, h.c, 0.45 * a);
    g.fillStyle = hexA(h.c, 0.22 * a); circ(g, h.x, h.y, h.r * (0.85 + Math.sin(t * 8 + h.x) * 0.06));
    return;
  }
  const p = Math.min(1, h.t / h.delay), blink = p > 0.8;
  if (h.k === 'circle') {
    dangerCircle(h,p);
  } else {
    g.lineCap = 'butt';
    g.strokeStyle = hexA(h.c, 0.12 + 0.1 * p); g.lineWidth = h.w; line(g, h.x, h.y, h.x2, h.y2);
    g.strokeStyle = blink ? 'rgba(255,255,255,.85)' : h.guardian!=null?h.c:S.clue?'#ffba62cf':hexA('#ff4040', 0.6); g.lineWidth = Math.max(2, h.w * p * 0.7); line(g, h.x, h.y, h.x2, h.y2);
    if(h.guardian!=null)Art.spark(g,(h.x+h.x2)/2,(h.y+h.y2)/2,6+p*11,'#fff5fc');
  }
}
// 大熊の衝撃波は攻撃判定と同じ半径で床に描く。亀裂の向きは発生中に変えない。
function drawTremor(z) {
  const r = z.r;
  if (r <= 0) return;
  const fade = Math.min(1, (1 - z.t/z.life)*2);
  g.save();
  g.translate(z.x, z.y);
  g.globalAlpha = fade;
  g.strokeStyle = '#ff9e4366'; g.lineWidth = 8;
  g.beginPath(); g.arc(0,0,r,0,TAU); g.stroke();
  g.strokeStyle = '#fff2ae'; g.lineWidth = 1.8; g.stroke();
  if (!Art.reduced.matches && !SAVE.softEffects) {
    for (let i=0; i<12; i++) {
      g.rotate(TAU/12);
      const tip = r*(.9+.1*Math.cos(i*7)), bend = tip*.8;
      g.beginPath(); g.moveTo(tip*.48,0); g.lineTo(bend,-tip*.06);
      g.lineTo(bend*.94,tip*.02); g.lineTo(tip,0);
      g.strokeStyle='#311c19'; g.lineWidth=5; g.stroke();
      g.strokeStyle='#ffc263'; g.lineWidth=1.6; g.stroke();
      if (i%2===0) Art.spark(g,r,0,5,'#fff3b0');
    }
  }
  g.restore();
}
function drawZone(z, t) {
  if (z.tremor) return drawTremor(z);
  if (z.visual && z.visual!==z.ty) return ElementFx.zone({...z,ty:z.visual},t);
  if (ElementFx.has(z.ty)) return ElementFx.zone(z,t);
  const c = DT[z.ty].c;
  if (z.k === 'ring') {
    g.strokeStyle = hexA(c, 0.75 * (1 - z.t / z.life)); g.lineWidth = 7;
    g.beginPath(); g.arc(z.x, z.y, Math.max(1, z.r), 0, TAU); g.stroke();
  } else if (z.k === 'delay') {
    g.fillStyle = hexA(c, 0.16); circ(g, z.x, z.y, z.r);
    g.strokeStyle = hexA(c, 0.8); g.lineWidth = 2;
    g.beginPath(); g.arc(z.x, z.y, Math.max(1, z.r * Math.min(1, z.t / z.delay)), 0, TAU); g.stroke();
  } else {
    const a = Math.min(1, (z.life - z.t) / 0.4, z.t / 0.15);
    g.fillStyle = hexA(c, 0.13 * a); circ(g, z.x, z.y, z.r);
    g.strokeStyle = hexA(c, 0.55 * a); g.lineWidth = 2; g.setLineDash([10, 8]); g.lineDashOffset = -t * 30;
    g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.stroke(); g.setLineDash([]);
  }
}
// 速射の主矢。発射点より後ろに光跡を伸ばさず、矢じりには弓の属性色を残す。
function drawPiercingArrow(s) {
  const color = s.ty === 'pierce' ? '#65ffb0' : DT[s.ty].c;
  const length = Math.min(205, Math.hypot(s.x - s.sx, s.y - s.sy));
  g.save();
  g.translate(s.x,s.y); g.rotate(Math.atan2(s.vy,s.vx));
  if (s.r > 6) g.scale(1,1.55);
  if (!Art.reduced.matches && length > 12) {
    const tail = g.createLinearGradient(-length,0,0,0);
    tail.addColorStop(0,s.storm ? '#ffa42a00' : '#20d68e00');
    tail.addColorStop(.6,s.storm ? '#ffbc3caf' : '#36eba8a8');
    tail.addColorStop(1,hexA(color,.94));
    g.fillStyle = tail;
    g.beginPath(); g.moveTo(-length,0); g.lineTo(-9,-6); g.lineTo(5,0); g.lineTo(-9,6); g.fill();
    g.strokeStyle=tail; g.lineWidth=1.7;
    for (const side of [-1,1]) {
      g.beginPath();g.moveTo(-length*(side===1 ? .8 : 1),side*8);
      g.quadraticCurveTo(-length*.29,side*15,-5,side*2);g.stroke();
    }
    g.strokeStyle='#e0ffdcdc';g.lineWidth=1.9;line(g,-length*.67,0,0,0);
    if (s.storm) {
      g.strokeStyle='#fff6ab';g.lineWidth=1.5;
      g.beginPath();g.moveTo(-length*.85,0);
      for(let i=1;i<7;i++)g.lineTo(-length*(7-i)/8,(i%2 ? 1 : -1)*(5+i%3*3));
      g.lineTo(0,0);g.stroke();
    }
    glow(g,0,0,24,color,.72);
  }
  g.strokeStyle='#fff9ce';g.lineWidth=2.4;line(g,-31,0,2,0);
  g.strokeStyle='#124543';g.lineWidth=2;g.lineJoin='round';
  g.beginPath();g.moveTo(14,0);g.lineTo(-13,9);g.lineTo(-6,0);g.lineTo(-13,-9);g.closePath();g.stroke();
  for (const side of [-1,1]) {
    g.fillStyle=side===1?color:'#fffde5';
    g.beginPath();g.moveTo(14,0);g.lineTo(-13,side*9);g.lineTo(-6,0);g.fill();
    g.fillStyle=color;
    g.beginPath();g.moveTo(-21,0);g.lineTo(-32,side*4);g.lineTo(-36,side*4);g.lineTo(-29,0);g.fill();
  }
  g.restore();
}
// 追尾矢の青白い光跡は、標的が動いたときも実際の軌道をたどる。
function drawGuidedArrow(s) {
  const points=s.trail, frost=s.chain && s.pierce===0;
  g.save();
  if (!Art.reduced.matches && points.length>1) {
    const first=points[0], trail=g.createLinearGradient(first.x,first.y,s.x,s.y);
    trail.addColorStop(0,'#3983ff00');trail.addColorStop(.6,'#63ccffbc');
    trail.addColorStop(1,'#ebffff');
    g.beginPath();g.moveTo(first.x,first.y);
    for(let i=1;i<points.length;i++){
      const p=points[i-1], q=points[i];
      g.quadraticCurveTo(p.x,p.y,(p.x+q.x)/2,(p.y+q.y)/2);
    }
    const end=points[points.length-1];
    g.quadraticCurveTo(end.x,end.y,s.x,s.y);
    g.lineCap='round';g.lineJoin='round';g.strokeStyle=trail;
    g.globalAlpha=.25;g.lineWidth=frost ? 10 : 7;g.stroke();
    g.globalAlpha=1;g.lineWidth=frost ? 3.3 : 2.1;g.stroke();
    if(frost)for(let i=1;i<points.length;i+=4){
      const p=points[i];Art.spark(g,p.x,p.y,4,'#d7fbff',i/points.length);
    }
    glow(g,s.x,s.y,18,'#53c5ff',.85);
  }
  g.translate(s.x,s.y);g.rotate(Math.atan2(s.vy,s.vx));
  g.strokeStyle='#cdfaff';g.lineWidth=1.7;line(g,-21,0,2,0);
  for(const side of [-1,1]){
    g.fillStyle=side===1 ? '#70caff' : '#f3ffff';
    g.beginPath();g.moveTo(9,0);g.lineTo(-8,side*5);g.lineTo(-4,0);g.fill();
    g.fillStyle='#87eaff';
    g.beginPath();g.moveTo(-12,0);g.lineTo(-22,side*4);g.lineTo(-19,0);g.fill();
  }
  g.restore();
}
function drawShot(s, t) {
  if ((s.path || s.k==='feather' || s.k==='splinter') && PathArt.shot(s,t)) return;
  if (s.k === 'guided') return drawGuidedArrow(s);
  if (s.pierce === Infinity) return drawPiercingArrow(s);
  if (s.focus) {
    // ボスを狙う矢は金の矢じりと光跡で区別する。
    g.save();
    g.translate(s.x, s.y); g.rotate(Math.atan2(s.vy, s.vx));
    if (!Art.reduced.matches) {
      const trail = g.createLinearGradient(-68, 0, 0, 0);
      trail.addColorStop(0, '#ffbf5000'); trail.addColorStop(1, '#ffdb79cc');
      g.fillStyle = trail;
      g.beginPath(); g.moveTo(-68, 0); g.lineTo(-3, -4); g.lineTo(-3, 4); g.fill();
      glow(g,0,0,14,'#ffd373',.72);
    }
    g.strokeStyle = '#fff1c7'; g.lineWidth = 1.8; line(g,-24,0,0,0);
    g.strokeStyle = '#8a5422'; g.lineWidth = 1; g.fillStyle = '#ffdc7a';
    g.beginPath(); g.moveTo(7,0); g.lineTo(-7,-5); g.lineTo(-4,0); g.lineTo(-7,5);
    g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#fffbd6'; line(g,-3,0,5,0);
    g.restore();
    return;
  }
  if (s.k !== 'lob' && ElementFx.has(s.ty)) return ElementFx.projectile(s,t);
  const c = DT[s.visual || s.ty].c;
  if (s.k === 'arrow') {
    g.strokeStyle = c; g.lineWidth = 2.6; g.lineCap = 'round';
    Art.spark(g,s.x,s.y,4,'#fff5c2');
    line(g, s.x - s.vx * 0.03, s.y - s.vy * 0.03, s.x, s.y);
  } else if (s.k === 'jav') {
    g.strokeStyle = '#cdb68a'; g.lineWidth = 3.2; g.lineCap = 'round';
    line(g, s.x - s.vx * 0.06, s.y - s.vy * 0.06, s.x, s.y);
    g.fillStyle = c; circ(g, s.x, s.y, 2.8);
  } else if (s.k === 'ball') {
    glow(g, s.x, s.y, 20, c, 0.6); g.fillStyle = '#fff3d6'; circ(g, s.x, s.y, 4.5);
  } else if (s.k === 'lob') {
    g.fillStyle = 'rgba(0,0,0,.35)'; ell(g, s.x, s.y + 4, 6, 2.5);
    g.save(); g.translate(s.x, s.y - s.h);
    glow(g,0,0,18,c,.72);
    if (!Art.reduced.matches) g.rotate(s.t * 14);
    g.fillStyle='#f9d19b'; g.fillRect(-2.5,-10,5,3);
    g.fillStyle='#d5f3ffb0'; g.fillRect(-2,-7,4,4); circ(g,0,0,6.5);
    g.fillStyle=c; circ(g,0,1,4.8);
    Art.spark(g,-3,-2,3,'#ffffff');
    g.restore();
  }
}
// Short, local effects follow the same event clock as the hit.
function impactFx(f,p) {
  const a=1-p;
  if(Art.reduced.matches) return;
  // 射線に垂直な風の輪。連続命中でも画面を揺らさず、属性ごとの火花に重ねる。
  if (f.through && p<.7 && S.fx.length<55) {
    const r=6+Math.min(21,f.r+4)*Math.sqrt(p/.7);
    g.save();g.translate(f.x,f.y);g.rotate(f.a);
    g.globalAlpha=.86*(1-p/.7);g.lineWidth=2;g.strokeStyle='#b8ffdf';
    g.beginPath();g.ellipse(5*p,0,r*.36,r,0,0,TAU);g.stroke();
    g.restore();
  }
  if (f.k==='impact' && ElementFx.has(f.ty)) {
    return ElementFx.hit(f,p,S.fx.length>42);
  }
  if (f.k==='impact' && f.affinitySkill) return ElementFx.physicalHit(f,p,S.fx.length>42);
  g.save(); g.translate(f.x,f.y);
  if(f.k==='impact'){
    const mag = f.crit?1.48:1;
    g.rotate(f.a); g.globalAlpha=a;
    glow(g,0,0,20*mag,f.crit?'#ffc259':f.c,.62);
    for(let i=0;i<(f.crit?12:7);i++){
      g.save(); g.rotate(Math.sin(i*112.7)*1.9);
      const x=(8+i%4*4)*mag*(1-a*a)*1.55;
      g.fillStyle=i%2?'#fff5ce':f.crit?'#ffae38':f.c;
      g.beginPath();g.moveTo(x+9*mag*a,0);g.lineTo(x,-1.4);g.lineTo(x-4,0);g.lineTo(x,1.4);g.fill();
      g.restore();
    }
    g.rotate(.45);
    Art.spark(g,0,0,15*mag*a,'#fff');
  } else if(f.k==='step') {
    g.globalAlpha=a*.58;
    if(f.c) {
      Art.spark(g,0,-p*9,3.6*a,f.c);
      Art.spark(g,4,-p*4,2*a,'#fffbcf');
    } else {
      g.fillStyle='#baada1';
      ell(g,-4*p,-3*p,2*a,1.5*a);
      ell(g,5*p,-4*p,3*a,2*a);
    }
  } else if(f.k==='seal') {
    g.globalAlpha=a;
    Art.sigil(g,0,8,18+56*Math.sqrt(p),p*4,f.c,8,1);
    for (let i=0;i<10;i++) {
      const q=TAU*i/10, x=Math.cos(q)*(15+24*p);
      const y=Math.sin(q)*11+9-55*p*(.6+(i%3)*.2);
      const gr=g.createLinearGradient(x,y,x,y+28);
      gr.addColorStop(0,hexA(f.c,.8));gr.addColorStop(1,hexA(f.c,0));
      g.fillStyle=gr;g.fillRect(x-1,y,2,28);
      Art.spark(g,x,y,3.5,f.c);
    }
  } else if(f.k==='vanish') {
    g.globalAlpha=a*.82;
    const d=f.r*(f.boss?3:2.55);
    const escort=ENEMIES[f.id]?.escort,guardian=BOSS_BY_ID[f.id]?.guardian;
    g.scale(f.left!==(guardian!=null||escort!=null)?-1:1,1);
    g.translate(-p*6,-Math.sin(p*Math.PI)*4);
    g.save();
    g.beginPath();g.rect(-d/2,-d/2,d,d*a);g.clip();
    if(guardian!=null)Art.cell(g,'guardians',3,guardian,d);
    else if(escort!=null)Art.cell(g,'escorts',3,escort,d);
    else Art.cell(g,f.boss?'bosses':'foes',4,f.boss ? BOSSES.findIndex(b=>b.id===(BOSS_BY_ID[f.id]?.skin||f.id)) : Object.keys(ENEMIES).indexOf(f.id),d);
    g.restore();
    for(let i=0;i<(f.boss?30:8);i++){
      const x=Math.sin(i*36.3)*d*(.28+p*.42);
      const y=d*(.45-p)-p*((i*7)%16);
      Art.spark(g,x,y,(i%3+1)*1.4,i%2?'#fff4ae':f.c);
    }
  }
  g.restore();
}
function bladeArc(f,p) {
  g.save();g.translate(f.x,f.y);g.rotate(f.a);
  const sweep=Math.min(1,p*2.5), end=(sweep*2-1)*f.half;
  const start=-f.half+Math.max(0,p-.39)*2.7*f.half;
  const col=P.evo?.look.aura||'#ffab56';
  const beam=g.createRadialGradient(0,0,f.R*.18,0,0,f.R);
  beam.addColorStop(0,hexA(col,0)); beam.addColorStop(.74,hexA(col,.16));
  beam.addColorStop(1,hexA(col,.5));
  g.globalAlpha=1-p; g.fillStyle=beam;
  g.beginPath();g.moveTo(0,0);g.arc(0,0,f.R,-f.half,f.half);g.fill();
  for(const [d,width,color] of [[.80,2,col],[.91,8,col],[.95,4,'#ffffea'],[1,1.4,'#fffad0']]){
    const r=f.R*d;
    g.fillStyle=color;
    g.beginPath();g.arc(0,0,r,start,end);
    // 剛爪熊の全周攻撃は内周も始点まで戻し、中央を塗りつぶさない。
    g.arc(0,0,Math.max(.1,r-width),end,f.tremor ? start : start+(end-start)*.6,true);
    g.closePath();g.fill();
  }
  Art.spark(g,f.R*.96*Math.cos(end),f.R*.96*Math.sin(end),8,'#fffcec');
  g.restore();
}

// Draw the sword flash along the actual line of impact. Lightning forks
// stay fixed to points on the slash as the bright core travels forward.
function drawIai(f,p) {
  const len=Math.hypot(f.x2-f.x,f.y2-f.y);
  const element=P.evo?.dt, thunder=element==='thunder';
  const col=P.evo?.look.aura || '#9ecbff', fade=1-p;
  const reach=len*Math.min(1,.33+p*5), tail=12+Math.max(0,p-.52)*len;
  g.save();g.translate(f.x,f.y);g.rotate(Math.atan2(f.y2-f.y,f.x2-f.x));
  g.globalAlpha=fade;g.lineCap='round';g.lineJoin='round';
  const core=g.createLinearGradient(0,-14,0,14);
  core.addColorStop(0,hexA(col,0));core.addColorStop(.5,hexA(col,.8));core.addColorStop(1,hexA(col,0));
  g.fillStyle=core;g.fillRect(tail,-14,reach-tail,28);
  g.strokeStyle='#fffbe3';g.lineWidth=1.5+fade*2;
  line(g,tail,0,reach,0);
  if(!Art.reduced.matches) {
    const count=thunder?8:4;
    for(let i=0;i<count;i++){
      const x=18+(len-34)*(i+.3)/count;
      if(x>=reach||x<tail)continue;
      const sign=i%2?1:-1;
      g.save();g.translate(x,0);g.scale(1,sign);
      if(thunder) {
        const y=13+Math.sin(i*6.9)*6+8*fade;
        for(const [w,c] of [[4,col],[1.35,'#ffffde']]){
          g.lineWidth=w;g.strokeStyle=c;
          g.beginPath();g.moveTo(0,0);g.lineTo(12,y*.55);
          g.lineTo(7,y*.68);g.lineTo(29,y);g.lineTo(41,y*.75);
          g.moveTo(18,y*.86);g.lineTo(23,y*1.45);g.lineTo(32,y*1.62);g.stroke();
        }
      } else {
        g.strokeStyle=col;g.lineWidth=2*fade;
        g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(12,18,45,23*fade);g.stroke();
      }
      Art.spark(g,5,1,7*fade,'#fffbdc');
      g.restore();
    }
    Art.spark(g,reach,0,13*fade,'#fffddd');
  }
  g.restore();
}

// 物理攻撃の衝撃。属性攻撃の広がりは敵の背面に描画する。
function spellBurst(f,p) {
  const r=f.R*(.18+.82*Math.sqrt(p)), a=1-p;
  const n=f.k==='slam'?8:12;
  g.save();g.translate(f.x,f.y);
  g.globalAlpha=a;
  glow(g,0,0,r*1.15,f.c,.76);
  Art.spark(g,0,0,r*.76*a,'#fff8c6');
  if (!Art.reduced.matches) for(let i=0;i<n;i++){
    g.save();g.rotate(TAU*i/n);
    const dist=r*(.72+.28*Math.sin(12.78*i+1));
    g.translate(dist,0);
    const w=3.5*a;
    g.fillStyle=f.c;
    g.beginPath(); g.moveTo(6,0); g.lineTo(-5,w); g.lineTo(-dist*.63,0); g.lineTo(-5,-w);g.fill();
    g.fillStyle='#fff6c9';g.beginPath();g.moveTo(4,0);g.lineTo(-7,w*.42);g.lineTo(-12,0);g.fill();
    if (i%3===0) Art.spark(g,5,0,5,'#fff6de');
    g.restore();
  }
  g.restore();
}

function dangerCircle(h,p){
  g.save();g.translate(h.x,h.y);
  g.fillStyle=hexA('#ff3846',.09+.12*p);circ(g,0,0,h.r);
  g.fillStyle=hexA(h.guardian!=null?h.c:'#ff5838',.14+.12*p);circ(g,0,0,h.r*p);
  g.strokeStyle=S.clue?'#ffad57':'#ff6358';g.lineWidth=2.2;
  g.beginPath();g.arc(0,0,h.r,0,TAU);g.stroke();
  g.strokeStyle=h.guardian!=null?h.c:'#ffdfab';g.lineWidth=3;
  g.beginPath();g.arc(0,0,h.r,-TAU/4,TAU*(p-.25));g.stroke();
  const x=h.r*(.94-.3*p);
  for(let i=0;i<8;i++){
    g.rotate(TAU/8);
    g.strokeStyle='#ff8773';g.lineWidth=2;
    g.beginPath();g.moveTo(x+4,-4);g.lineTo(x-3,0);g.lineTo(x+4,4);g.stroke();
  }
  g.restore();
}

function showCombatText(tx) {
  // Reserve headroom even while the player runs under a floating label.
  const scale=Math.max(SCALE,.7), size=Math.max(tx.size,12/scale);
  const dx=tx.x-P.x, dy=tx.y-P.y;
  const gap=32+size*.5;
  const width=(S.reward && dy>0 ? 53/scale:28)+size*tx.s.length*.33;
  let x=tx.x,y=tx.y;
  if(Math.abs(dx)<width && dy>-gap-8 && dy<gap+(S.reward?24:0)) {
    if (dy<0) y=P.y-gap-17;
    else x=P.x+(dx<0?-1:1)*width;
  }
  g.globalAlpha=Math.min(1,(tx.life/tx.max)*2.2);
  if(tx.technique){
    const age=tx.max-tx.life;
    if(!Art.reduced.matches)g.globalAlpha*=clamp((age-.065)/.12,0,1);
    y-=tx.aff?21:12;
    if(tx.side&&!tx.aff)x+=tx.side*32;
  }
  if(tx.aff){
    const unit=Math.max(12/scale,12), tone=DT[tx.aff];
    const label=tone.k+' ×'+tx.mult+(tx.tag>0?' 弱点':tx.tag<0?' 耐性':'');
    g.font='bold '+unit+'px system-ui,sans-serif';
    const a=g.measureText(label).width,b=g.measureText(tx.s).width,w=a+b+unit*2,h=unit*1.58;
    if(tx.side)x+=tx.side*(w*.5+31);
    x=clamp(x,S.cam.x-S.viewW/2+w/2+4,S.cam.x+S.viewW/2-w/2-4);
    // 進化や仲間の参加で上部が増えたときも、倍率を体力ゲージの裏に流さない。
    const limit=S.cam.y-S.viewH/2+indicatorInsets.top/scale;
    y=Math.max(y,Math.min(P.y-58,limit));
    if(Math.abs(x-P.x)<w*.5+30&&y>P.y-50&&y<P.y+72+h)y=P.y-58;
    const top=y-h*.72;
    rr(g,x-w/2,top,w,h,h*.27);
    g.fillStyle='#07131ff2';g.fill();g.lineWidth=1.3;g.strokeStyle=tone.c;g.stroke();
    g.fillStyle=tx.tag===1?'#ffdf80':tx.tag===-1?'#c0c8d8':tone.c;
    g.fillText(label,x-(b+unit)/2,top+h/2);
    g.fillStyle='#ffffff55';g.fillRect(x+(a-b)/2,top+h*.17,1,h*.66);
    g.fillStyle='#fff';g.fillText(tx.s,x+(a+unit)/2,top+h/2);
    return;
  }
  g.font='bold '+size+'px "Noto Sans JP",system-ui,sans-serif';
  g.lineWidth=3;g.strokeStyle='#070e19';g.strokeText(tx.s,x,y);
  g.fillStyle=tx.c;g.fillText(tx.s,x,y);
}

function groundFx(f) {
  return (f.k==='boom' || f.k==='slam' || f.k==='pillar' || f.k==='seal') && ElementFx.has(f.ty);
}

function drawReward(reward) {
  const size=Math.max(13,12/SCALE);
  const text=(reward.kills>1 ? reward.kills+'体  ':'')+'+'+reward.xp+' XP';
  g.save();g.translate(P.x,P.y+30+size*.65);
  g.globalAlpha=Math.min(1,reward.life*4);
  g.font='bold '+size+'px system-ui,sans-serif';
  const width=g.measureText(text).width+16;
  g.fillStyle='#07121eed';rr(g,-width/2,-size*.86,width,size*1.72,6);g.fill();
  g.fillStyle='#c9fff0';g.fillText(text,0,0);
  g.restore();
}

// 影豹の飛びかかり。強敵に当たった時だけ紫の爪痕が三筋に広がる。
function drawFang(f, p) {
  const len = Math.hypot(f.x2-f.x, f.y2-f.y);
  const rich = !Art.reduced.matches && !SAVE.softEffects;
  const tip = len + (rich ? 16*p : 0), tail = rich ? len*p*.7 : 0;
  g.save(); g.translate(f.x,f.y); g.rotate(Math.atan2(f.y2-f.y,f.x2-f.x));
  g.globalAlpha = 1-p;
  const trail = g.createLinearGradient(tail,0,tip+1,0);
  trail.addColorStop(0,'#7229cf00'); trail.addColorStop(.65,'#b176ff'); trail.addColorStop(1,'#fff1ff');
  const n = f.strong ? 1 : 0;
  for (let i=-n; i<=n; i++) {
    const y = i*9, mid = (tail+tip)*.5;
    g.beginPath(); g.moveTo(tail,0);
    g.quadraticCurveTo(mid,y*1.8-15,tip,y);
    g.quadraticCurveTo(mid,y*1.8-4,tail,0);
    g.fillStyle=trail; g.fill();
  }
  if (rich) glow(g,len,0,f.strong?31:18,'#b35bff',.65);
  Art.spark(g,len,0,f.strong?14:7,'#fff3fb');
  g.restore();
}
function drawFx(f, t) {
  const p = f.t / f.dur, a = 1 - p;
  if (f.k==='boxDrop') return TreasureView.drawDrop(g,f,p);
  if (f.k==='impact'||f.k==='vanish'||f.k==='seal'||f.k==='step') {
    impactFx(f,p);
  } else if (f.k==='arc') {
    bladeArc(f,p);
  } else if (f.k==='dash') {
    ElementFx.dash(f,p);
  } else if (f.k==='split') {
    // 術者から分身へ短い影の尾。敵の攻撃予告に重なる大きな円や閃光は出さない。
    g.save();
    g.translate(f.x2, f.y2);
    if (!Art.reduced.matches && !SAVE.softEffects) {
      const len = Math.hypot(f.y - f.y2, f.x - f.x2);
      g.rotate(Math.atan2(f.y - f.y2, f.x - f.x2));
      for (const sign of [-1, 1]) {
        g.beginPath(); g.moveTo(0,0);
        g.quadraticCurveTo(len*a*.48, sign*(8 + 9*p), len*a,0);
        g.quadraticCurveTo(len*a*.46, sign*4, 0,0);
        g.fillStyle = hexA(sign > 0 ? f.c : '#bc9aff', .78*a); g.fill();
      }
    }
    glow(g,0,0,28,f.c,.55*a);
    g.restore();
  } else if (f.k==='fang') {
    drawFang(f,p);
  } else if (f.k==='iai') {
    drawIai(f,p);
  } else if (f.k === 'line' || f.k === 'stab') {
    const w = f.k === 'stab' ? 3 : f.w;
    if (f.k==='stab') Art.spark(g,f.x2,f.y2,8*a,'#fff5c5');
    g.lineCap = 'round';
    g.strokeStyle = hexA(f.c, 0.85 * a); g.lineWidth = w * a + 1; line(g, f.x, f.y, f.x2, f.y2);
    g.strokeStyle = hexA('#ffffff', 0.85 * a); g.lineWidth = w * a * 0.35 + 0.5; line(g, f.x, f.y, f.x2, f.y2);
  } else if (f.k==='hostileBlast') {
    const radius=f.R*(.75+.25*Math.sqrt(p));
    const tint=f.guardian!=null?f.c:null;
    glow(g,f.x,f.y,radius,tint||'#ff5034',.68*a);
    if(tint&&!Art.reduced.matches){
      for(let i=-2;i<=2;i++){
        const dy=radius*(1-i*i*.16)*p;
        Art.spark(g,f.x+i*radius*.35,f.y-dy,(6+dy*.12)*a,'#fffbe9');
      }
    }
    g.strokeStyle=hexA(tint||'#ff6e4a',a);g.lineWidth=7*a+1;
    g.beginPath();g.arc(f.x,f.y,radius,0,TAU);g.stroke();
  } else if (f.k === 'boom' || f.k === 'slam') {
    spellBurst(f,p);
  } else if (f.k === 'quake') {
    if (!f.cr) f.cr = Array.from({ length: 10 }, (_, i) => [i / 10 * TAU + rand(-0.2, 0.2), rand(0.6, 1)]);
    g.strokeStyle = hexA(f.c, 0.8 * a); g.lineWidth = 10 * a + 1;
    g.beginPath(); g.arc(f.x, f.y, f.R * Math.min(1, p * 1.6), 0, TAU); g.stroke();
    g.strokeStyle = hexA('#2a1a10', 0.7 * a); g.lineWidth = 3;
    for (const [q, l] of f.cr) line(g, f.x, f.y, f.x + Math.cos(q) * f.R * l, f.y + Math.sin(q) * f.R * l);
  } else if (f.k === 'bolt') {
    ElementFx.bolt(f,p);
  } else if (f.k === 'ring') {
    g.strokeStyle = hexA(f.c, 0.8 * a); g.lineWidth = 5 * a + 1;
    g.beginPath(); g.arc(f.x, f.y, f.R * (0.3 + 0.7 * p), 0, TAU); g.stroke();
  }
}
function drawPickup(p, t) {
  const bob = Art.reduced.matches ? 0 : Math.sin(t * 4 + p.x) * 2;
  if (p.type === 'heal') {
    glow(g, p.x, p.y, 18, '#ff5a6a', 0.35);
    g.fillStyle = 'rgba(230,240,240,.9)'; g.fillRect(p.x - 2, p.y - 10 + bob, 4, 4);
    g.fillStyle = '#e8334a'; circ(g, p.x, p.y - 2 + bob, p.big ? 8 : 6);
    g.fillStyle = 'rgba(255,255,255,.5)'; circ(g, p.x - 2, p.y - 4 + bob, 1.6);
  } else {
    drawLoot(p, bob);
  }
}
// 取得位置を足元に残し、ボスの2個のドロップが小さな画面でも横に並ぶ幅に収める。
function drawLoot(p, bob) {
  const it = p.item, c = RARITY[it.rar].c;
  const img = typeof equipmentIcon === 'function' && equipmentIcon.sprite?.(it);
  const ready = img && img.complete && img.naturalWidth;
  const scale = clamp(SCALE, 1, 1.2) / SCALE;
  g.save();
  g.translate(p.x, p.y);
  g.scale(scale, scale);
  if (it.rar >= 2) {
    const h = 56 + it.rar * 9;
    const beam = g.createLinearGradient(0, -h, 0, 0);
    beam.addColorStop(0, hexA(c, 0)); beam.addColorStop(.85, hexA(c, .58));
    g.fillStyle = beam; g.fillRect(-6, -h, 12, h);
    g.fillRect(-1.3, -h, 2.6, h);
  }
  glow(g, 0, -12, 29, c, .45);
  g.fillStyle = hexA(c, .85); ell(g, 0, 3, 10, 2);
  const lift = Art.reduced.matches || p.pull ? 0 : Math.sin(Math.min(1, p.t / .36) * Math.PI) * 7;
  g.translate(0, bob - lift);
  const height = ready ? 41 : 17;
  rr(g, -17, -height, 34, height, 6);
  g.fillStyle = '#081120f2'; g.fill();
  g.lineWidth = 3; g.strokeStyle = '#030710'; g.stroke();
  g.lineWidth = 1.6; g.strokeStyle = c; g.stroke();
  if (ready) {
    glow(g, 0, -27, 16, c, .4);
    g.drawImage(img, -14, -40, 28, 28);
  }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 11px "Noto Sans JP",sans-serif';
  g.fillStyle = '#fff6dc'; g.fillText(SLOT_NAME[it.slot], 0, -7.5, 31);
  g.restore();
}
function drawAuras(t) {
  for (const tr of P.trs) {
    if (tr.k === 'aura') ElementFx.field(tr.dt,P.x,P.y,tr.R*areaM(),t,.56);
  }
  for (const s of P.subs) {
    if (s.id === 'halo' && s.R) ElementFx.field('holy',P.x,P.y,s.R,-t,.66);
  }
}
function drawPlayerExtras(t) {
  if(S.wardUntil>S.t){
    g.save();g.translate(P.x,P.y);
    const a=Art.reduced.matches?0:t*.76;
    g.globalAlpha=Math.min(.88,(S.wardUntil-S.t)*2);
    if(!ElementFx.ward(S.wardUntil-S.t)){
      g.strokeStyle='#ffe495';g.lineWidth=1.9;
      g.beginPath();g.arc(0,0,32,0,TAU);g.stroke();
      for(let i=0;i<4;i++){
        const x=Math.cos(a+i*TAU/4)*32,y=Math.sin(a+i*TAU/4)*32;
        glow(g,x,y,14,'#fbd470',.72);Art.spark(g,x,y,6,'#fff8c4');
      }
    }
    g.restore();
  }
  for (const s of P.subs) {
    if (s.id === 'blades') {
      for (const [x, y, a] of s.pos) {
        g.save(); g.translate(x, y); g.rotate(a * 3);
        g.fillStyle = DT.slash.c;
        g.beginPath();
        for (let i = 0; i < 4; i++) { const q = i / 4 * TAU; g.lineTo(Math.cos(q) * 12, Math.sin(q) * 12); g.lineTo(Math.cos(q + 0.4) * 4, Math.sin(q + 0.4) * 4); }
        g.closePath(); g.fill(); g.restore();
      }
    }
  }
}
// 精霊と動物の★2・★3を拡大し、ランクのない仲間は通常サイズで描く。
function isLargeAlly(role) { return role.rank >= 2; }

function drawAlly(slot, t) {
  const { unit:u, role, i, color, ty } = slot;
  if (!u) return;
  const quiet = Art.reduced.matches;
  const age = t - u.born, phase = t + i * .57;
  const air = role.motion === 'soar', heavy = role.motion === 'charge';
  const hop = role.motion === 'hop', leap = role.motion === 'leap';
  const striking = u.swing > 0 && !quiet;
  const power = striking ? Math.sin(Math.PI * u.swing / .25) : 0;
  const stride = u.moving ? Math.abs(Math.sin(phase * (heavy ? 8 : 12))) : 0;
  const lift = quiet ? 0 : air ? 5 + Math.sin(phase * 4) * 2.4
    : hop ? Math.max(0, Math.sin(phase * (u.moving ? 11 : 5))) * 5
    : stride * (heavy ? 1.6 : 3);
  const reach = leap ? 10 : heavy ? 6 : air ? 4 : 2;
  const dx = striking ? Math.cos(u.aim) * reach * power : 0;
  const dy = striking ? Math.sin(u.aim) * reach * power - (leap ? 4 : 1) * power : 0;
  const large = isLargeAlly(role);
  let size = (role.evolved ? 52 : u.lv >= 40 ? 46 : 43) * (slot.shadow ? .84 : 1);
  if (large) {
    const bossSize = bossSpriteSize(S.boss?.r);
    size = role.rank === 2 ? (size + bossSize) / 2 : bossSize;
  }
  const footY = large ? size * .31 : 12;
  const ring = large ? size * .37 : role.evolved ? 20 : 16;
  const hp = u.hp / u.maxHp;
  g.save();
  g.translate(u.x, u.y);
  g.fillStyle = '#050911c9'; ell(g, 0, footY, large ? ring : 17, large ? ring * .36 : 6);
  if (slot.shadow) {
    g.strokeStyle = color; g.lineWidth = 1.5;
    g.beginPath(); g.ellipse(0, 12, 14, 4, 0, 0, Math.PI); g.stroke();
    g.globalAlpha = .73;
  } else Art.sigil(g, 0, footY, ring, quiet ? 0 : t, color, u.lv >= 40 ? 5 : 3, .88);
  if (role.evolved && !slot.shadow) {
    g.strokeStyle = '#ffdf91'; g.lineWidth = 1.4;
    g.beginPath(); g.ellipse(0, footY, ring*.8, ring*.3, 0, .15, Math.PI-.15); g.stroke();
    glow(g, 0, -4, ring*1.5, DT[ty].c, .24);
  }
  if (role.rank === 3 && power && !SAVE.softEffects) {
    glow(g,0,-6,size*.65,'#ffe09a',power*.6);
    g.save(); g.rotate(u.aim);
    Art.spark(g,size*.48,0,14*power,'#fff6c6');
    g.restore();
  }
  g.save();
  g.translate(dx, dy - 5 - lift - (quiet ? 0 : 12 * Math.max(0, 1 - age / .36)));
  g.scale(u.face, 1);
  if (power) glow(g, 6, 0, 24, DT[ty].c, .44 * power);
  if (!quiet && u.inv > 0 && age > 1.5 && Math.floor(t * 16) % 2) g.globalAlpha = .65;
  // 攻撃絵のロード中も通常絵を表示し、通信が遅くても味方の位置を示す。
  const atlas = role.evolved ? 'ascended' : 'companions';
  const drawn = (striking && Art.cell(g, atlas + '-strike', 6, role.tile, size))
    || Art.cell(g, atlas, 6, role.tile, size);
  if (!drawn && !(role.evolved && Art.cell(g, 'companions', 6, role.tile, size))) Art.spark(g, 0, 0, 13, color);
  g.restore();
  if (slot.shadow) {
    if (hp < 1) {
      g.globalAlpha = .9;
      g.fillStyle = '#06121d'; g.fillRect(-13, -31, 26, 4);
      g.fillStyle = hp < .3 ? '#ff967d' : color;
      g.fillRect(-12, -30, Math.max(1, 24 * hp), 2);
    }
    g.restore();
    return;
  }
  const barY = large ? -size*.5-16 : (air || hop ? -40 : -36) - (role.evolved ? 5 : 0);
  const barW = large ? (role.rank === 2 ? 46 : 56) : 36;
  g.fillStyle = '#06121d'; rr(g, -barW/2, barY, barW, 7, 3); g.fill();
  g.fillStyle = hp < .3 ? '#ff967d' : color;
  g.fillRect(2-barW/2, barY + 2, Math.max(1, (barW-4) * hp), 3);
  g.restore();
}
// 足元の輪は背面と前面で描き分け、武器や敵弾を隠さない。
function drawFootRing(t,front,busy){
  const radius=19+P.evoS*.7;
  const pulse=Art.reduced.matches?0:Math.sin(t*3)*.08;
  g.save();
  g.translate(P.x,P.y+19+P.evoS*.6);
  g.globalAlpha=(busy ? .92 : .76)+pulse;
  g.beginPath();
  g.ellipse(0,0,radius,7,0,front?0:Math.PI,front?Math.PI:TAU);
  g.strokeStyle='#03222d';g.lineWidth=busy?5:3.8;g.stroke();
  g.shadowColor='#32f6df';g.shadowBlur=busy?9:5;
  g.strokeStyle=busy?'#c6fff5':'#7ffff0';g.lineWidth=busy?2.6:1.65;g.stroke();
  if(front){
    g.fillStyle='#fff1b5';
    for(const x of [-radius,radius]){
      g.beginPath();g.moveTo(x-3,0);g.lineTo(x,-3);g.lineTo(x+3,0);g.lineTo(x,3);g.closePath();g.fill();
    }
  }
  g.restore();
}
function drawFighter(t) {
  const id=P.cls.id, size=55+P.evoS*1.6;
  const face=P.dash ? P.face.x : P.swing>0 ? Math.cos(P.aim) : P.facing || 1;
  const cast=P.castAt == null?0:Math.max(0,.25-(t-P.castAt));
  const wind=P.atkT>.08 && P.atkT<Math.min(.23,atkCd()*.3) &&
    nearest(P.x,P.y,({warrior:135,paladin:125,assassin:80,samurai:240}[id]||520)*areaM());
  const pose={ moving:P.moving && S.mode==='play', swing:P.swing, wind, skill:cast, dash:P.dash };
  if(P.dash && !Art.reduced.matches) {
    for (let i=3;i>=1;i--) {
      g.globalAlpha=(4-i)*.14;
      Art.hero(g,id,P.x-P.face.x*i*12,P.y-P.face.y*i*12,size,face,t,P.evo,P.evoS,pose);
    }
  }
  const blink=P.inv>0&&!P.dash&&Math.floor(t*16)%2===0;
  g.globalAlpha=S.mode==='dead' ? .35:blink ? .82:1;
  if(typeof Guild!=='undefined')Guild.aura(g,t);
  if(S.practice?.war)GuildWar.paint(g,t);
  Art.hero(g,id,P.x,P.y,size,face,t,P.evo,P.evoS,pose);
  g.globalAlpha=1;
}
function drawShade(m,t) {
  const form=m.form, quiet=Art.reduced.matches;
  const size=form.boss ? 56 : clamp(ENEMIES[form.id].r*2.65,36,44);
  const a=quiet ? 0 : t*4+form.ph;
  const rise=quiet ? 1 : Math.min(1,(t-m.born)*4);
  const fade=Math.min(1,m.life*2);
  g.save(); g.translate(m.x,m.y);
  g.globalAlpha=fade;
  g.strokeStyle='#65ffd3'; g.lineWidth=1.45;
  g.beginPath(); g.ellipse(0,size*.34,size*.42,size*.14,0,0,TAU); g.stroke();
  glow(g,0,0,size*.77,'#19ecbf',.32);
  g.translate(0,Math.sin(a)*2+(1-rise)*11);
  const left=(m.tgt||P).x<m.x;
  g.scale(left!==(ENEMIES[form.id]?.escort!=null||BOSS_BY_ID[form.id]?.guardian!=null)?-1:1,1);
  form.st=m.st==='dash'?'dash':'chase';
  g.globalAlpha*=.97*rise;
  Art.monster(g,form,t,size);
  g.globalAlpha=fade;
  Art.spark(g,0,size*.38,6,'#d8fff9');
  if(!quiet) for(let i=0;i<3;i++) {
    const u=(t*1.15+i/3)%1;
    Art.spark(g,(i%2?1:-1)*size*(.38+.07*Math.sin(a+i)),(.34-u)*size,3,'#80ffda',Math.sin(u*Math.PI));
  }
  g.restore();
}
function drawMinion(m,t) {
  if (m.form) return drawShade(m,t);
  const color=m.big?'#ffe594':DT[P.weapon.dtype].c;
  const d=m.big ? 40 : 24;
  g.save();g.translate(m.x,m.y+1.5*Math.sin(t*6+m.ang));
  const target=m.tgt||P, dir=target.x<m.x?-1:1;
  g.scale(dir,1);
  glow(g,0,0,d*.85,color,.63);
  if(m.st==='dash') {
    for(let i=1;i<=3;i++) Art.spark(g,-i*4-d*.35,0,4-i,color);
  }
  Art.cell(g,'foes',4,m.big?11:10,d);
  g.restore();
}

// ---------- 画面の外にある目標を指す矢印 ----------
// HUDの寸法は表示内容や画面の向きが変わった時だけ測る。
let indicatorInsets = { side:40, top:110, bottom:120 };
function observeHUD() {
  const top = document.querySelector('.hud-top'), icons = document.getElementById('subIcons');
  const allies = document.getElementById('allyHUD'), clue = document.getElementById('clueHUD');
  const skill = document.getElementById('btnSkill');
  const observer = new ResizeObserver(() => {
    const bounds = top.getBoundingClientRect();
    if (!bounds.width) return;
    indicatorInsets = {
      side: Math.max(40, bounds.left - canvasLeft + 21, VW + canvasLeft - bounds.right + 21),
      top: Math.max(bounds.bottom, icons.getBoundingClientRect().bottom, allies.getBoundingClientRect().bottom, clue.getBoundingClientRect().bottom) + 21,
      bottom: VH - skill.getBoundingClientRect().top + 21,
    };
  });
  for (const el of [top, icons, allies, clue, skill, document.getElementById('hud')]) observer.observe(el);
}
function indicator(wx, wy, col, label) {
  const sx = VW / 2 + (wx - S.cam.x) * SCALE, sy = VH / 2 + (wy - S.cam.y) * SCALE;
  const m = Math.min(VW * .3, indicatorInsets.side);
  const top = Math.min(VH * .38, indicatorInsets.top), bot = Math.min(VH * .38, indicatorInsets.bottom);
  if (sx > m && sx < VW - m && sy > top && sy < VH - bot) return;
  const cx = VW / 2, cy = (top + VH - bot) / 2;
  const a = Math.atan2(sy - cy, sx - cx);
  const hw = VW / 2 - m, hh = (VH - bot - top) / 2;
  const k = Math.min(hw / Math.max(1e-6, Math.abs(Math.cos(a))), hh / Math.max(1e-6, Math.abs(Math.sin(a))));
  const ix = cx + Math.cos(a) * k, iy = cy + Math.sin(a) * k;
  const pulse = 1 + Math.sin(S.t * 6) * 0.12;
  g.save(); g.translate(ix, iy); g.rotate(a); g.scale(pulse, pulse);
  g.fillStyle = col; g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(16, 0); g.lineTo(-8, -11); g.lineTo(-3, 0); g.lineTo(-8, 11); g.closePath(); g.stroke(); g.fill();
  g.restore();
  g.font = '13px "DotGothic16", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lx = ix - Math.cos(a) * 30, ly = iy - Math.sin(a) * 26;
  g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(label, lx, ly); g.fillStyle = col; g.fillText(label, lx, ly);
}

// ---------- 1フレームの描画 ----------
function draw() {
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#08060b'; g.fillRect(0, 0, VW, VH);
  if (!S) return;
  S.viewW = VW / SCALE; S.viewH = VH / SCALE;
  const t = S.t, th = S.clue?crimson:S.theme;
  const calm = Art.reduced.matches || !!SAVE.softEffects;
  const shake = calm ? 0 : Math.min(11,S.shake);
  const sx = shake ? rand(-shake, shake) * 0.6 : 0, sy = shake ? rand(-shake, shake) * 0.6 : 0;
  const quake=S.fx.find(f=>f.k==='affinity'&&f.ty==='blunt');
  // 砕岩震の着地だけ、ごく短く縦に沈めて戻す。既存の揺れには重ねない。
  const kick=quake&&quake.t<.16&&!calm&&!shake&&
    Math.abs(quake.x-S.cam.x)<S.viewW/2&&Math.abs(quake.y-S.cam.y)<S.viewH/2
    ? 3.5*Math.cos(quake.t*59)*(1-quake.t/.16)**2 : 0;
  const cx = S.cam.x + sx, cy = S.cam.y + sy + kick;
  g.setTransform(DPR * SCALE, 0, 0, DPR * SCALE, DPR * (VW / 2 - cx * SCALE), DPR * (VH / 2 - cy * SCALE));
  const x0 = cx - S.viewW / 2 - 90, x1 = cx + S.viewW / 2 + 90, y0 = cy - S.viewH / 2 - 90, y1 = cy + S.viewH / 2 + 90;
  const inV = (x, y) => x > x0 && x < x1 && y > y0 && y < y1;

  // 床・壁・飾り
  g.fillStyle = floorPattern(th);
  const fx0 = Math.max(0, x0), fy0 = Math.max(0, y0);
  g.fillRect(fx0, fy0, Math.min(ROOM, x1) - fx0, Math.min(ROOM, y1) - fy0);
  drawWalls(th);
  for (const d of S.decor) if (inV(d.x, d.y)) drawDecor(d, t, th);
  if(S.clue)drawPursuit(t);
  if (P && S.mode !== 'title') drawAuras(t);
  for (const z of S.zones) if (inV(z.x, z.y)) drawZone(z, t);
  PathArt.ground(t);
  // 味方の範囲演出は危険予告、魔物、プレイヤーを覆わない。
  // 亀裂を刃の下に敷き、同じ場所で発動する複数の得意技の白飛びを抑える。
  if(quake){
    let overlap=0;
    for(const f of S.fx){
      if(f!==quake&&f.k==='affinity'&&d2(f.x,f.y,quake.x,quake.y)<quake.R**2)
        overlap=Math.max(overlap,Math.min(1,(f.dur-f.t)*4));
    }
    g.save();
    g.globalAlpha*=1-.46*overlap;
    ElementFx.affinity(quake,quake.t/quake.dur);
    g.restore();
  }
  for (const f of S.fx) {
    if (f===quake) continue;
    if (f.k==='affinity') {
      g.save();
      if(quake&&ElementFx.has(f.ty)&&d2(f.x,f.y,quake.x,quake.y)<quake.R**2)
        g.globalAlpha*=1-.42*Math.min(1,(quake.dur-quake.t)*4);
      ElementFx.affinity(f,f.t/f.dur);
      g.restore();
      continue;
    }
    if (!groundFx(f)) continue;
    const r = f.R;
    if (f.x+r<x0 || f.x-r>x1 || f.y+r<y0 || f.y-r*2.6>y1) continue;
    ElementFx.burst(f, f.t / f.dur);
  }
  // 大きな仲間が戦利品、攻撃予告、敵や本人を隠さないよう先に描く。
  if (P && S.mode !== 'title') {
    for (const slot of S.allies) if (isLargeAlly(slot.role)) drawAlly(slot, t);
  }
  for (const p of S.pickups) if (inV(p.x, p.y)) drawPickup(p, t);
  if(S.seal){
    const {x,y,fill}=S.seal;
    g.save();g.translate(x,y);
    glow(g,0,0,91,'#52fdd9',.36);
    g.strokeStyle='#82f4ed';g.lineWidth=2;
    g.beginPath();g.arc(0,0,59,0,TAU);g.stroke();
    g.beginPath();g.arc(0,0,52,-Math.PI/2,TAU*fill-Math.PI/2);
    g.strokeStyle='#fff4ac';g.lineWidth=6;g.stroke();
    g.rotate(Art.reduced.matches?0:t*.75);
    g.lineWidth=1.8;g.strokeStyle='#acfff2';g.beginPath();
    for(let i=0;i<7;i++)g.lineTo(41*Math.cos(i*TAU*3/7),41*Math.sin(i*TAU*3/7));
    g.closePath();g.stroke();g.restore();
  }
  for (const h of S.hz) drawHazard(h, t);

  // 敵（奥から手前へ）
  const vis = S.enemies.filter(e => !e.dead && inV(e.x, e.y)).sort((a, b) => a.y - b.y);
  for (const e of vis) drawEnemy(e, t);
  if (P) PathArt.marks(t);
  const showRing=P&&S.mode!=='title'&&S.mode!=='dead';
  const crowded=showRing&&vis.some(e=>d2(P.x,P.y,e.x,e.y)<(e.r+46)**2);

  if (P && S.mode !== 'title') {
    drawPlayerExtras(t);
    for (const m of S.minions) drawMinion(m, t);
    for (const slot of S.shadows) if (inV(slot.unit.x, slot.unit.y)) drawAlly(slot, t);
    for (const slot of S.allies) if (!isLargeAlly(slot.role)) drawAlly(slot, t);
    if(showRing)drawFootRing(t,false,crowded);
    drawFighter(t);
  }
  for (const s of S.shots) if (s.pierce === Infinity || s.k==='guided' || inV(s.x, s.y)) drawShot(s, t);
  for (const f of S.fx) {
    if (f.k==='affinity' || groundFx(f) || (f.k==='impact' && !inV(f.x,f.y))) continue;
    drawFx(f, t);
  }
  for (const s of S.eshots) {
    if (!inV(s.x, s.y)) continue;
    if(s.escort){
      const x=s.x-s.vx*.14,y=s.y-s.vy*.14;
      const tail=g.createLinearGradient(x,y,s.x,s.y);
      tail.addColorStop(0,'#ee3e1200');tail.addColorStop(1,'#ffbb52');
      g.strokeStyle=tail;g.lineWidth=s.r*1.45;line(g,x,y,s.x,s.y);
    }
    glow(g, s.x, s.y, s.r * 2.4, s.c, 0.6);
    g.strokeStyle = '#ff596b'; g.lineWidth=1.5;
    g.beginPath(); g.arc(s.x,s.y,s.r,0,TAU); g.stroke();
    g.fillStyle='#fff2df'; circ(g,s.x,s.y,s.r*.52);
  }
  for (const p of S.parts) {
    g.globalAlpha = Math.min(1, p.life * 3); g.fillStyle = p.c;
    g.fillRect(p.x - p.sz / 2, p.y - p.sz / 2, p.sz, p.sz);
  }
  g.globalAlpha = 1;

  if (showRing) {
    drawFootRing(t,true,crowded);
    const y = P.y-40-P.evoS*1.5;
    g.save(); g.translate(P.x,y);
    g.lineWidth=2.3; g.strokeStyle='#112430'; g.fillStyle='#fff3ae';
    g.beginPath();g.moveTo(-7,-5);g.lineTo(0,-2);g.lineTo(7,-5);g.lineTo(0,4);g.closePath();g.stroke();g.fill();
    g.restore();
  }

  // 松明の明かり（加算）
  g.globalCompositeOperation = 'lighter';
  for (const d of S.decor) {
    if (d.k === 'torch' && inV(d.x, d.y)) glow(g, d.x, d.y + 10, 150, th.light, 0.13 + Math.sin(t * 9 + d.x) * 0.02);
  }
  g.globalCompositeOperation = 'source-over';

  // ダメージ数字など
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const tx of S.texts) if(!tx.aff)showCombatText(tx);
  for (const tx of S.texts) if(tx.aff)showCombatText(tx);
  if (S.reward) drawReward(S.reward);
  g.globalAlpha = 1;

  // 攻撃・ダメージ表示が密集しても、着地点と突進の外縁を残す。
  if(showRing&&S.boss&&!S.boss.dead){
    const boss=S.boss;
    g.save();
    g.lineWidth=2;
    g.strokeStyle='#ffb282';
    if(boss.st==='leap'){
      g.beginPath();g.arc(boss.lx,boss.ly,95,0,TAU);g.stroke();
    }else if(boss.st==='tele'){
      g.translate(boss.x,boss.y);g.rotate(Math.atan2(boss.cvy,boss.cvx));
      for(const y of [-boss.r,boss.r])line(g,0,y,.6*Math.hypot(boss.cvx,boss.cvy),y);
    }
    g.restore();
  }

  // 画面全体：暗がり・被弾・瀕死
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const R0 = Math.min(VW, VH) * (S.mode === 'title' ? 0.15 : 0.24), R1 = Math.hypot(VW, VH) * 0.6;
  const vg = g.createRadialGradient(VW / 2, VH / 2, R0, VW / 2, VH / 2, R1);
  vg.addColorStop(0, 'rgba(6,4,10,0)'); vg.addColorStop(1, S.mode === 'title' ? 'rgba(6,4,10,.9)' : 'rgba(6,4,10,.8)');
  g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
  if (P && S.mode !== 'title') {
    if (P.hurt > 0) { g.fillStyle = `rgba(200,30,30,${P.hurt * (calm ? .12 : .5)})`; g.fillRect(0, 0, VW, VH); }
    if (!calm && S.flash > 0 && !S.clue) { g.fillStyle = `rgba(255,246,225,${S.flash * 0.7})`; g.fillRect(0, 0, VW, VH); } // 新しい区域に変わった瞬間
    if (S.mode === 'play' && P.hp / P.st.maxHp < 0.3) {
      const al = calm ? .28 : .28 + Math.sin(t * 6) * .12;
      const lg = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.3, VW / 2, VH / 2, R1);
      lg.addColorStop(0, 'rgba(170,20,20,0)'); lg.addColorStop(1, `rgba(170,20,20,${al})`);
      g.fillStyle = lg; g.fillRect(0, 0, VW, VH);
    }
    if (S.mode === 'play' || S.mode === 'levelup') {
      if (S.seal) indicator(S.seal.x,S.seal.y,'#85ffe0','封印');
      if (S.boss) indicator(S.boss.x, S.boss.y, '#ff5a4a', 'ボス');
    }
  }
  // スマホ用の仮想スティック
  if (JOY.on && S.mode === 'play') {
    const dx = JOY.x - JOY.ox, dy = JOY.y - JOY.oy, m = Math.hypot(dx, dy), k = m > 55 ? 55 / m : 1;
    g.save();
    g.translate(JOY.ox, JOY.oy);
    g.fillStyle = '#0a192755'; circ(g, 0, 0, 55);
    g.strokeStyle = '#cef6ff99'; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, 55, 0, TAU); g.stroke();
    if (m > 8) {
      const a = Math.atan2(dy, dx);
      g.strokeStyle = '#91f6de'; g.lineWidth = 4;
      g.beginPath(); g.arc(0, 0, 55, a - .65, a + .65); g.stroke();
      g.save(); g.rotate(a);
      g.fillStyle = '#c2ffeb'; g.beginPath();
      g.moveTo(89, 0); g.lineTo(78, -8); g.lineTo(78, 8); g.closePath(); g.fill();
      g.restore();
    }
    g.fillStyle = '#a7eada77'; circ(g, dx*k, dy*k, 22);
    g.strokeStyle = '#e2fffa'; g.lineWidth = 2; g.stroke();
    g.restore();
  }
}
