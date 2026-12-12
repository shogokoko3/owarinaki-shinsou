'use strict';
/* =========================================================
   終わりなき深層 — 描画（キャンバス）
   ========================================================= */

const cv = document.getElementById('cv');
const g = cv.getContext('2d');
let DPR = 1, VW = 0, VH = 0, SCALE = 1;

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  VW = window.innerWidth; VH = window.innerHeight;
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

// ---------- 主人公（職業ごとの見た目）----------
const SKIN = '#f0c8a2';
const HERO_BACK = {
  summoner(c, L) { c.fillStyle = L.body; c.beginPath(); c.moveTo(-9, -5); c.lineTo(9, -5); c.lineTo(12, 15); c.lineTo(-12, 15); c.closePath(); c.fill(); },
  mage(c, L) { c.fillStyle = L.body; c.beginPath(); c.moveTo(-9, -5); c.lineTo(9, -5); c.lineTo(11, 13); c.lineTo(-11, 13); c.closePath(); c.fill(); },
  alchemist(c, L) { c.fillStyle = L.body; c.beginPath(); c.moveTo(-9, -5); c.lineTo(9, -5); c.lineTo(11, 12); c.lineTo(-11, 12); c.closePath(); c.fill(); },
  paladin(c) { c.fillStyle = '#3d5aa8'; c.beginPath(); c.moveTo(-8, -6); c.lineTo(6, -6); c.lineTo(4, 14); c.lineTo(-14, 15); c.closePath(); c.fill(); },
  ranger(c) { c.fillStyle = '#6b4a2a'; c.fillRect(-13, -12, 4.5, 15); c.fillStyle = '#e8e0cc'; c.fillRect(-13, -15, 1.5, 4); c.fillRect(-10.5, -16, 1.5, 5); },
  assassin(c, L, t) {
    const w = Math.sin(t * 9) * 2;
    c.fillStyle = L.trim; c.beginPath(); c.moveTo(-3, -8);
    c.quadraticCurveTo(-10, -9 + w, -18, -5 + w); c.lineTo(-16, -1 + w);
    c.quadraticCurveTo(-9, -5, -3, -4); c.closePath(); c.fill();
  },
};
const HERO_FRONT = {
  warrior(c) {
    c.fillStyle = '#9aa0a8'; c.beginPath(); c.arc(0, -13, 8.3, Math.PI, 0); c.fill(); c.fillRect(-8.3, -13.5, 16.6, 2.6);
    c.fillStyle = '#e8e0cc';
    c.beginPath(); c.moveTo(-6, -18); c.lineTo(-12, -26); c.lineTo(-2.5, -20); c.fill();
    c.beginPath(); c.moveTo(6, -18); c.lineTo(12, -26); c.lineTo(2.5, -20); c.fill();
    c.save(); c.translate(9, 4); c.rotate(-0.45);
    c.fillStyle = '#dfe3e8'; c.fillRect(-2, -30, 4.5, 27);
    c.beginPath(); c.moveTo(-2, -30); c.lineTo(0.25, -35); c.lineTo(2.5, -30); c.fill();
    c.fillStyle = '#c9a24a'; c.fillRect(-5.5, -4, 11, 3);
    c.fillStyle = '#5c3b22'; c.fillRect(-1.5, -1, 3.5, 7);
    c.restore();
  },
  summoner(c, L, t) {
    c.fillStyle = L.body; c.beginPath(); c.moveTo(-10, -6); c.quadraticCurveTo(-9, -22, 0, -26); c.quadraticCurveTo(9, -22, 10, -6); c.closePath(); c.fill();
    c.fillStyle = SKIN; circ(c, 1.8, -11.5, 5.2);
    c.fillStyle = '#2a1d1a'; c.fillRect(1.5, -13, 1.8, 2.2); c.fillRect(4.6, -13, 1.8, 2.2);
    c.fillStyle = L.trim; c.fillRect(-10, -6.5, 20, 2);
    c.fillStyle = '#3a2a1e'; c.fillRect(10, -17, 2.5, 31);
    glow(c, 11.2, -20, 11, '#b67dff', 0.35 + Math.sin(t * 4) * 0.2);
    c.fillStyle = '#d9b8ff'; circ(c, 11.2, -20, 3.6);
  },
  ranger(c, L) {
    c.fillStyle = L.body; c.beginPath(); c.moveTo(-12, -7); c.quadraticCurveTo(-10, -23, 1, -22.5); c.quadraticCurveTo(10, -21, 9, -14); c.lineTo(-2, -15); c.closePath(); c.fill();
    c.strokeStyle = '#8a5a2b'; c.lineWidth = 2.2; c.beginPath(); c.arc(6, -1, 12, -1.15, 1.15); c.stroke();
    c.strokeStyle = 'rgba(240,240,240,.75)'; c.lineWidth = 0.8;
    line(c, 6 + Math.cos(-1.15) * 12, -1 + Math.sin(-1.15) * 12, 6 + Math.cos(1.15) * 12, -1 + Math.sin(1.15) * 12);
  },
  mage(c, L, t) {
    c.fillStyle = L.body; ell(c, 0, -17, 11.5, 3.2);
    c.beginPath(); c.moveTo(-7, -17); c.quadraticCurveTo(-1, -27, 7, -36); c.quadraticCurveTo(4, -26, 7.5, -17); c.closePath(); c.fill();
    c.fillStyle = L.trim; c.fillRect(-7, -19, 14.5, 2.2);
    c.fillStyle = '#ffe24b'; c.fillRect(0, -26, 2.2, 2.2);
    c.fillStyle = '#5c3b22'; c.fillRect(11, -18, 2.5, 32);
    glow(c, 12.2, -21, 12, '#ff6b3d', 0.45 + Math.sin(t * 5) * 0.15);
    c.fillStyle = '#ff9a5a'; circ(c, 12.2, -21, 3.6);
  },
  paladin(c, L) {
    c.fillStyle = '#c9ccd6'; circ(c, 0, -12.5, 8.5);
    c.fillStyle = '#2a2a33'; c.fillRect(0.5, -14.5, 8.2, 2.2); c.fillRect(3.5, -14.5, 1.8, 6);
    c.fillStyle = L.trim; c.fillRect(-1.5, -24, 3, 5);
    c.save(); c.translate(-9, 3); c.rotate(-0.3);
    c.fillStyle = '#6b4a2a'; c.fillRect(-1.2, -20, 2.5, 22);
    c.fillStyle = '#b9bec8'; c.fillRect(-6, -26, 12, 7);
    c.restore();
    c.fillStyle = '#ece6d2'; rr(c, 3, -6, 10.5, 14.5, 3); c.fill();
    c.fillStyle = L.trim; c.fillRect(7.2, -4, 2, 10.5); c.fillRect(4.6, -0.6, 7.2, 2);
  },
  assassin(c, L) {
    c.fillStyle = L.body; c.beginPath(); c.arc(0, -13, 8.8, Math.PI * 0.95, Math.PI * 2.05); c.lineTo(8, -8); c.lineTo(-9, -6); c.closePath(); c.fill();
    c.fillStyle = SKIN; c.fillRect(0, -15.8, 8.6, 3.8);
    c.fillStyle = '#2a1d1a'; c.fillRect(1.6, -15.2, 1.8, 2.2); c.fillRect(5, -15.2, 1.8, 2.2);
    c.fillStyle = '#1f1f26'; c.fillRect(-1, -12, 9.6, 4.5);
    c.fillStyle = '#dfe3e8';
    c.save(); c.translate(10, 3); c.rotate(-0.9); c.fillRect(-1, -11, 2.2, 10); c.restore();
    c.save(); c.translate(-8, 5); c.rotate(-2.4); c.fillRect(-1, -9, 2, 8); c.restore();
  },
  samurai(c, L) {
    c.strokeStyle = '#e8e0cc'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-3, -5); c.lineTo(0, 1); c.lineTo(3, -5); c.stroke();
    c.fillStyle = '#1b1b22'; c.beginPath(); c.arc(0, -13.5, 8, Math.PI, 0); c.fill();
    c.fillRect(-8, -14, 3, 6); circ(c, -3, -22, 3.2);
    c.fillStyle = L.trim; c.fillRect(-8, -16.5, 16, 2);
    c.strokeStyle = '#e6e9ee'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(8, 2); c.quadraticCurveTo(18, -8, 23, -23); c.stroke();
    c.fillStyle = '#1b1b22'; c.save(); c.translate(8, 2); c.rotate(-0.8); c.fillRect(-1.5, 0, 3, 7.5); c.restore();
    c.fillStyle = '#c9a24a'; circ(c, 8.5, 1.5, 2.1);
  },
  alchemist(c, L, t) {
    c.fillStyle = '#5a3b20'; c.beginPath(); c.arc(0, -13.5, 8, Math.PI, 0); c.fill();
    c.fillStyle = '#3a2c22'; c.fillRect(-8, -17.5, 16, 2.4);
    c.fillStyle = '#7fd0d6'; circ(c, 2, -16.4, 2.8); circ(c, 6.6, -16.4, 2.8);
    c.fillStyle = L.trim; c.fillRect(-9, -5, 3, 14);
    c.fillStyle = 'rgba(220,240,240,.85)'; c.fillRect(10.2, -4.5, 3, 4);
    glow(c, 11.7, 3, 10, '#ff7a3a', 0.35 + Math.sin(t * 6) * 0.1);
    c.fillStyle = '#ff7a3a'; circ(c, 11.7, 3, 4.6);
  },
};
// evo: 進化の道 / s: 段階（1〜5）。段階が上がるほど光が強くなり、4段階目で翼、5段階目で冠がつく
// gMax: 足元の光の半径の上限（小さな絵では枠からはみ出さないように抑える）
function drawHero(c, id, x, y, sc, fx, t, moving, evo, s, gMax = 99) {
  const L = evo ? Object.assign({}, CLS[id].look, evo.look) : CLS[id].look;
  s = evo ? s || 1 : 0;
  c.save(); c.translate(x, y); c.scale(sc, sc);
  if (s) {
    // 進化した姿：足元の光と、ゆらめく気配
    glow(c, 0, 2, Math.min(gMax, 24 + 5 * s), L.aura, 0.16 + 0.04 * s + Math.sin(t * 3) * 0.06);
    c.strokeStyle = hexA(L.aura, 0.45 + 0.05 * s); c.lineWidth = 1.2 + 0.25 * s;
    c.beginPath(); c.ellipse(0, 15, 13 + s + Math.sin(t * 3) * 1.5, 4.5, 0, 0, TAU); c.stroke();
    if (s >= 5) { c.beginPath(); c.ellipse(0, 15, 22 + Math.sin(t * 3 + 1) * 1.5, 7, 0, 0, TAU); c.stroke(); }
  }
  c.fillStyle = 'rgba(0,0,0,.38)'; ell(c, 0, 15, 11, 4);
  if (fx < 0) c.scale(-1, 1);
  const st = moving ? Math.sin(t * 13) : 0;
  const b = moving ? -Math.abs(st) * 2 : Math.sin(t * 2.5) * 0.6;
  c.fillStyle = L.leg;
  c.fillRect(-6, 6, 4, 9 + st * 2); c.fillRect(2, 6, 4, 9 - st * 2);
  c.translate(0, b);
  if (s >= 4) {
    // 光の翼
    const f = Math.sin(t * 4) * 0.12;
    for (const d of [-1, 1]) {
      c.save(); c.scale(d, 1); c.translate(2, -4); c.rotate(-f);
      c.fillStyle = hexA(L.aura, s >= 5 ? 0.6 : 0.42);
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(14, -22, 27, -16); c.quadraticCurveTo(22, -9, 25, -3);
      c.quadraticCurveTo(18, -3, 20, 4); c.quadraticCurveTo(10, 2, 0, 6); c.closePath(); c.fill();
      c.restore();
    }
  }
  if (HERO_BACK[id]) HERO_BACK[id](c, L, t);
  c.fillStyle = L.body; rr(c, -8, -5, 16, 14, 4); c.fill();
  c.fillStyle = L.trim; c.fillRect(-8, 3, 16, 3);
  c.fillStyle = SKIN; circ(c, 0, -12, 7.5);
  c.fillStyle = '#2a1d1a'; c.fillRect(1, -13.5, 2, 2.5); c.fillRect(4.5, -13.5, 2, 2.5);
  HERO_FRONT[id](c, L, t);
  if (s >= 2) {
    // 頭上の光の輪
    const hy = -29 + Math.sin(t * 2.5) * 0.8;
    c.strokeStyle = hexA(L.aura, 0.9); c.lineWidth = 2;
    c.beginPath(); c.ellipse(-1, hy, 8, 2.4, 0, 0, TAU); c.stroke();
    if (s >= 5) {
      // 冠
      c.fillStyle = '#f3c34f';
      c.beginPath(); c.moveTo(-6, -21); c.lineTo(-6, -26); c.lineTo(-3, -23.5); c.lineTo(0, -27.5); c.lineTo(3, -23.5); c.lineTo(6, -26); c.lineTo(6, -21); c.closePath(); c.fill();
      c.fillStyle = '#ff5a4a'; circ(c, 0, -23, 1.1);
    }
  }
  if (s >= 3) {
    // 周りを回る光
    const n = s >= 5 ? 5 : 3;
    c.fillStyle = hexA(L.aura, 0.9);
    for (let i = 0; i < n; i++) {
      const q = t * 2 + i * TAU / n;
      circ(c, Math.cos(q) * (16 + s), -4 + Math.sin(q) * 6, 1.6);
    }
  }
  c.restore();
}
function paintHero(canvas, id, t = 0, evo, s) {
  const c = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  c.clearRect(0, 0, w, h);
  drawHero(c, id, w / 2, h * 0.64, h / 58, 1, t, false, evo, s, 20);
}

// ---------- 敵の見た目（右向き・半径14基準）----------
// 王冠（x, y は冠の下の中心、s は大きさ）
function crown(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = '#f3c34f'; c.beginPath(); c.moveTo(-7, 0); c.lineTo(-7, -7); c.lineTo(-3.5, -3.5); c.lineTo(0, -9);
  c.lineTo(3.5, -3.5); c.lineTo(7, -7); c.lineTo(7, 0); c.closePath(); c.fill();
  c.fillStyle = '#ff3b6b'; circ(c, 0, -2.5, 1.2);
  c.restore();
}
function eyes(c, x1, x2, y, r, col = '#1a1414') {
  c.fillStyle = col; circ(c, x1, y, r); circ(c, x2, y, r);
  c.fillStyle = 'rgba(255,255,255,.8)';
  c.fillRect(x1 - r * 0.1, y - r * 0.7, r * 0.6, r * 0.6); c.fillRect(x2 - r * 0.1, y - r * 0.7, r * 0.6, r * 0.6);
}
const ESHAPE = {
  slime(c, col, t) {
    const w = Math.sin(t * 5) * 1.5;
    c.fillStyle = col; c.beginPath(); c.moveTo(-15, 10);
    c.bezierCurveTo(-16, -6 - w, -8, -14 + w, 0, -14 + w); c.bezierCurveTo(8, -14 + w, 16, -6 - w, 15, 10);
    c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-6, -6 + w * 0.5, 4, 2.5, -0.5, 0, TAU); c.fill();
    eyes(c, -1, 6, 0, 2.3);
  },
  bat(c, col, t) {
    const f = Math.sin(t * 22) * 7;
    c.fillStyle = col;
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(0, -2); c.lineTo(s * 18, -8 + f); c.lineTo(s * 14, f * 0.4);
      c.lineTo(s * 9, -1); c.lineTo(s * 5, 5); c.closePath(); c.fill();
    }
    circ(c, 0, 0, 7);
    c.beginPath(); c.moveTo(-5, -4); c.lineTo(-4, -11); c.lineTo(-1, -6); c.moveTo(5, -4); c.lineTo(4, -11); c.lineTo(1, -6); c.fill();
    c.fillStyle = '#ff4b4b'; c.fillRect(-2, -2, 2, 2); c.fillRect(2.5, -2, 2, 2);
  },
  goblin(c, col, t) {
    const s = Math.sin(t * 9) * 1.5;
    c.fillStyle = '#5a3d24'; rr(c, -8, 2, 16, 11, 3); c.fill();
    c.fillStyle = '#3a2a1e'; c.fillRect(-6, 12, 4, 4 + s); c.fillRect(2, 12, 4, 4 - s);
    c.fillStyle = col; circ(c, 0, -4, 9);
    c.beginPath(); c.moveTo(-7, -7); c.lineTo(-17, -11); c.lineTo(-6, -1); c.fill();
    c.beginPath(); c.moveTo(7, -7); c.lineTo(16, -12); c.lineTo(6, -1); c.fill();
    c.fillStyle = '#ffd84a'; c.fillRect(1, -7, 2.5, 2.5); c.fillRect(5, -7, 2.5, 2.5);
    c.fillStyle = '#1a1414'; c.fillRect(2, -6.5, 1, 1.5); c.fillRect(6, -6.5, 1, 1.5);
    c.fillStyle = '#6b4a2a'; c.save(); c.translate(10, 6); c.rotate(-0.6 + s * 0.1); c.fillRect(-1.5, -14, 3, 14); circ(c, 0, -15, 4); c.restore();
  },
  skeleton(c, col, t) {
    const s = Math.sin(t * 8) * 2;
    c.strokeStyle = col; c.lineWidth = 2.2; c.lineCap = 'round'; c.beginPath();
    c.moveTo(0, -1); c.lineTo(0, 9);
    for (const y of [1, 4, 7]) { c.moveTo(-5, y); c.lineTo(5, y); }
    c.moveTo(0, 9); c.lineTo(-4 + s, 15); c.moveTo(0, 9); c.lineTo(4 - s, 15);
    c.moveTo(-5, 1); c.lineTo(-9, 7 - s); c.moveTo(5, 1); c.lineTo(10, 6 + s);
    c.stroke();
    c.fillStyle = col; circ(c, 1, -8, 7.5); c.fillRect(-2.5, -3, 8, 4);
    c.fillStyle = '#1a1414'; circ(c, 0.5, -8.5, 2); circ(c, 5.5, -8.5, 2); c.fillRect(1, -2, 1, 2); c.fillRect(3.5, -2, 1, 2);
  },
  wisp(c, col, t) {
    const f = Math.sin(t * 12) * 2;
    c.fillStyle = col; c.beginPath(); c.moveTo(0, -21 - f); c.quadraticCurveTo(13, -4, 9.8, 6);
    c.arc(0, 4, 10, 0.2, Math.PI - 0.2); c.quadraticCurveTo(-13, -4, 0, -21 - f); c.fill();
    c.fillStyle = '#ffe08a'; c.beginPath(); c.moveTo(0, -10 - f); c.quadraticCurveTo(7, 0, 5, 5); c.arc(0, 4, 5, 0.2, Math.PI - 0.2); c.quadraticCurveTo(-7, 0, 0, -10 - f); c.fill();
    c.fillStyle = '#3a1406'; c.fillRect(-0.5, 0, 2.2, 3); c.fillRect(4, 0, 2.2, 3);
  },
  ghost(c, col, t) {
    c.globalAlpha *= 0.85;
    c.fillStyle = col; c.beginPath(); c.arc(0, -4, 11, Math.PI, 0); c.lineTo(11, 10);
    for (let i = 0; i < 4; i++) { const x0 = 11 - i * 5.5; c.quadraticCurveTo(x0 - 2.75, 15 + Math.sin(t * 6 + i) * 2, x0 - 5.5, 10); }
    c.closePath(); c.fill();
    c.fillStyle = '#26324a'; ell(c, 1, -5, 2, 3); ell(c, 6.5, -5, 2, 3); ell(c, 4, 2, 2, 2.4);
  },
  orc(c, col, t) {
    const s = Math.sin(t * 7) * 1.5;
    c.fillStyle = '#4a3a2a'; rr(c, -12, 0, 24, 14, 4); c.fill();
    c.fillStyle = '#2e241a'; c.fillRect(-8, 13, 5, 4 + s); c.fillRect(3, 13, 5, 4 - s);
    c.fillStyle = col; circ(c, 0, -4, 12);
    c.fillStyle = '#2f4a1c'; c.fillRect(-2, -10, 12, 2.5);
    c.fillStyle = '#ff5a3a'; c.fillRect(1, -8, 2.5, 2.5); c.fillRect(6.5, -8, 2.5, 2.5);
    c.fillStyle = '#f2ead8';
    c.beginPath(); c.moveTo(1, 1); c.lineTo(2.5, -5); c.lineTo(4, 1); c.fill();
    c.beginPath(); c.moveTo(7, 1); c.lineTo(8.5, -5); c.lineTo(10, 1); c.fill();
  },
  darkmage(c, col, t) {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, -20); c.lineTo(12, 14); c.lineTo(-12, 14); c.closePath(); c.fill();
    c.fillStyle = '#140a20'; circ(c, 1.5, -6, 6);
    c.fillStyle = '#ff5cf0'; c.fillRect(0, -8, 2.2, 2); c.fillRect(4, -8, 2.2, 2);
    glow(c, 12, -2, 11, '#c08bff', 0.4 + Math.sin(t * 5) * 0.15);
    c.fillStyle = '#e2c8ff'; circ(c, 12, -2, 3.8);
  },
  golem(c, col, t) {
    const s = Math.sin(t * 4) * 1;
    c.fillStyle = col;
    rr(c, -13, -6, 26, 20, 3); c.fill();
    rr(c, -8, -19, 16, 13, 2); c.fill();
    rr(c, -20, -4 + s, 7, 16, 2); c.fill(); rr(c, 13, -4 - s, 7, 16, 2); c.fill();
    c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(-13, 4, 26, 2); c.fillRect(-2, -6, 2, 10);
    c.fillStyle = '#6f8a4a'; c.fillRect(-10, -4, 5, 3); c.fillRect(6, 8, 4, 3);
    c.fillStyle = '#ffb84a'; c.fillRect(0, -15, 3, 2.5); c.fillRect(4.5, -15, 3, 2.5);
  },
  fiend(c, col, t) {
    const f = Math.sin(t * 7) * 3;
    c.fillStyle = '#6e1f24';
    c.beginPath(); c.moveTo(-4, -4); c.lineTo(-20, -14 + f); c.lineTo(-14, 4); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(4, -4); c.lineTo(18, -15 + f); c.lineTo(13, 4); c.closePath(); c.fill();
    c.fillStyle = col; circ(c, 0, -1, 11);
    c.fillStyle = '#efe0c0';
    c.beginPath(); c.moveTo(-6, -9); c.lineTo(-10, -20); c.lineTo(-2, -11); c.fill();
    c.beginPath(); c.moveTo(6, -9); c.lineTo(11, -20); c.lineTo(3, -11); c.fill();
    c.fillStyle = '#ffe24b'; c.fillRect(1, -4, 3, 2.2); c.fillRect(6, -4, 3, 2.2);
    c.fillStyle = '#3a0c10'; c.fillRect(2, 2, 7, 1.6);
  },
  skelking(c, col, t, e) {
    c.fillStyle = '#5b1f3a'; c.beginPath(); c.moveTo(-9, -6); c.lineTo(9, -6); c.lineTo(14, 16); c.lineTo(-14, 16); c.closePath(); c.fill();
    ESHAPE.skeleton(c, col, t, e);
    c.fillStyle = '#ff3b3b'; circ(c, 0.5, -8.5, 1.1); circ(c, 5.5, -8.5, 1.1);
    crown(c, 1, -14, 1);
  },
  slimequeen(c, col, t, e) {
    ESHAPE.slime(c, col, t, e);
    const w = Math.sin(t * 5) * 1.5;
    c.fillStyle = 'rgba(255,255,255,.22)'; circ(c, -6, 5, 2.2); circ(c, 3, 7, 1.5); circ(c, 9, 1, 1.2);
    c.fillStyle = '#d9406a'; c.fillRect(2, 4, 4, 1.6);
    crown(c, 0, -13 + w, 0.9);
  },
  goblinking(c, col, t, e) {
    c.fillStyle = '#7a1f2a'; c.beginPath(); c.moveTo(-7, -1); c.lineTo(7, -1); c.lineTo(12, 15); c.lineTo(-12, 15); c.closePath(); c.fill();
    ESHAPE.goblin(c, col, t, e);
    c.fillStyle = '#c9a24a'; circ(c, 0, 4, 1.6);
    crown(c, 0, -12, 0.75);
  },
  colossus(c, col, t, e) {
    ESHAPE.golem(c, col, t, e);
    c.fillStyle = '#6b5d4c';
    c.beginPath(); c.moveTo(-14, -6); c.lineTo(-10, -13); c.lineTo(-6, -6); c.fill();
    c.beginPath(); c.moveTo(6, -6); c.lineTo(10, -13); c.lineTo(14, -6); c.fill();
    c.strokeStyle = hexA('#ff9a3a', 0.55 + Math.sin(t * 3) * 0.3); c.lineWidth = 1.3;
    c.beginPath(); c.moveTo(-9, -3); c.lineTo(-5, 2); c.lineTo(-7, 8); c.moveTo(4, -3); c.lineTo(8, 2); c.lineTo(6, 9); c.stroke();
  },
  frostwyrm(c, col, t) {
    const f = Math.sin(t * 5) * 3;
    c.fillStyle = '#3d6f8c';
    c.beginPath(); c.moveTo(-4, -3); c.lineTo(-16, -19 + f); c.lineTo(-10, -15 + f); c.lineTo(-6, -20 + f); c.lineTo(2, -4); c.closePath(); c.fill();
    c.fillStyle = col;
    c.beginPath(); c.moveTo(-8, 3); c.quadraticCurveTo(-19, 5, -22, -3 + f * 0.5); c.quadraticCurveTo(-16, 7, -6, 8); c.fill();
    ell(c, -1, 4, 11, 7.5);
    c.beginPath(); c.moveTo(4, 2); c.quadraticCurveTo(8, -8, 13, -9); c.lineTo(15, -4); c.quadraticCurveTo(10, -3, 9, 4); c.fill();
    ell(c, 15, -8, 6, 4.2);
    c.fillStyle = '#e8f6ff';
    for (const [x, y] of [[-8, -2], [-3, -4], [2, -3]]) { c.beginPath(); c.moveTo(x - 2, y + 1); c.lineTo(x, y - 5); c.lineTo(x + 2, y + 1); c.fill(); }
    c.beginPath(); c.moveTo(12, -11); c.lineTo(10, -16); c.lineTo(14, -12); c.fill();
    c.fillStyle = '#1a3a52'; c.fillRect(16, -10, 2.2, 2);
    c.fillStyle = '#3d6f8c'; c.fillRect(-7, 9, 3.5, 5); c.fillRect(3, 9, 3.5, 5);
  },
  thunderbird(c, col, t) {
    const f = Math.sin(t * 9) * 6;
    c.fillStyle = '#3b4a6b';
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(0, -2); c.lineTo(s * 25, -12 + f); c.lineTo(s * 21, -4 + f * 0.5); c.lineTo(s * 15, 1); c.lineTo(s * 6, 5); c.closePath(); c.fill();
    }
    c.strokeStyle = '#fff6a0'; c.lineWidth = 1.4;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 7, -2); c.lineTo(s * 13, -6 + f * 0.5); c.lineTo(s * 12, -2 + f * 0.4); c.lineTo(s * 19, -7 + f * 0.8); c.stroke(); }
    c.fillStyle = col; ell(c, 0, 3, 7, 10);
    circ(c, 3, -9, 5.5);
    c.fillStyle = '#f3a54f'; c.beginPath(); c.moveTo(7, -10); c.lineTo(13, -8); c.lineTo(7, -6.5); c.fill();
    c.fillStyle = '#d93030'; c.fillRect(3.5, -11, 2.2, 2.2);
    c.fillStyle = '#c9a24a'; c.beginPath(); c.moveTo(-4, 12); c.lineTo(0, 17); c.lineTo(4, 12); c.fill();
  },
  deathknight(c, col, t) {
    const s = Math.sin(t * 6) * 1.5;
    c.fillStyle = '#3a1426'; c.beginPath(); c.moveTo(-8, -6); c.lineTo(6, -6); c.lineTo(10, 15); c.lineTo(-13, 15); c.closePath(); c.fill();
    c.fillStyle = '#2a2a33'; c.fillRect(-6, 8, 4, 7 + s); c.fillRect(2, 8, 4, 7 - s);
    c.fillStyle = col; rr(c, -9, -6, 18, 15, 3); c.fill();
    circ(c, -9, -5, 4.2); circ(c, 9, -5, 4.2);
    c.fillStyle = '#2a2a33'; c.fillRect(-9, 2, 18, 2);
    glow(c, 0, -9, 9, '#7ee0ff', 0.55 + Math.sin(t * 8) * 0.15);
    c.fillStyle = '#aef0ff'; c.beginPath(); c.moveTo(-3, -7); c.quadraticCurveTo(0, -17 - Math.abs(s), 3, -7); c.fill();
    c.save(); c.translate(11, 3); c.rotate(-0.5);
    c.fillStyle = '#c8d0dc'; c.fillRect(-1.6, -24, 3.6, 22);
    c.fillStyle = '#7ee0ff'; c.fillRect(-0.3, -22, 1, 18);
    c.fillStyle = '#4a4e58'; c.fillRect(-4.5, -3, 9, 2.4); c.fillRect(-1, -1, 2.4, 5);
    c.restore();
  },
  demonlord(c, col, t) {
    const f = Math.sin(t * 5) * 3;
    c.fillStyle = '#3a0c18';
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(s * 3, -4); c.lineTo(s * 24, -18 + f); c.lineTo(s * 20, -8 + f); c.lineTo(s * 25, -3 + f); c.lineTo(s * 16, 1); c.lineTo(s * 14, 8); c.closePath(); c.fill();
    }
    c.fillStyle = col; c.beginPath(); c.moveTo(0, -6); c.lineTo(12, 15); c.lineTo(-12, 15); c.closePath(); c.fill();
    c.fillStyle = '#c9a24a'; c.fillRect(-6, 4, 12, 2);
    c.fillStyle = '#2a0a10'; circ(c, 0, -9, 7.5);
    c.fillStyle = '#efe0c0';
    c.beginPath(); c.moveTo(-5, -14); c.quadraticCurveTo(-13, -18, -11, -27); c.quadraticCurveTo(-9, -19, -2, -15); c.fill();
    c.beginPath(); c.moveTo(5, -14); c.quadraticCurveTo(13, -18, 11, -27); c.quadraticCurveTo(9, -19, 2, -15); c.fill();
    c.fillStyle = '#ffe24b'; c.fillRect(0, -11, 2.6, 2); c.fillRect(4.5, -11, 2.6, 2);
    glow(c, 13, 2, 9, '#ff3b3b', 0.5 + Math.sin(t * 6) * 0.15);
    c.fillStyle = '#ff7a7a'; circ(c, 13, 2, 3.2);
  },
  hydra(c, col, t) {
    c.fillStyle = '#2f6a46'; ell(c, -3, 8, 14, 7);
    for (let i = 0; i < 3; i++) {
      const sw = Math.sin(t * 3 + i * 2) * 3, bx = -8 + i * 6, hx = -10 + i * 9 + sw, hy = -14 + Math.abs(i - 1) * 5 - Math.cos(t * 3 + i) * 2;
      c.strokeStyle = col; c.lineWidth = 4.5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(bx, 6); c.quadraticCurveTo(bx - 4 + sw, -3, hx, hy); c.stroke();
      c.fillStyle = col; ell(c, hx + 2, hy, 5.2, 3.6);
      c.fillStyle = '#ffe24b'; c.fillRect(hx + 2.5, hy - 2.2, 1.8, 1.6);
      c.fillStyle = '#f2ead8'; c.fillRect(hx + 5, hy + 1.6, 1, 2.2);
    }
    c.fillStyle = '#a8e36e'; for (const x of [-12, -4, 4]) c.fillRect(x, 6, 2, 2);
  },
  fallen(c, col, t) {
    const f = Math.sin(t * 4) * 2;
    for (let k = 0; k < 3; k++) {
      c.fillStyle = k === 1 ? '#5a4a7a' : '#2a1f3a';
      for (const s of [-1, 1]) {
        const y0 = -10 + k * 7;
        c.beginPath(); c.moveTo(s * 3, y0 + 4); c.quadraticCurveTo(s * 16, y0 - 10 + f, s * (25 - k * 3), y0 - 4 + f); c.quadraticCurveTo(s * 16, y0 + 1, s * 3, y0 + 7); c.fill();
      }
    }
    c.fillStyle = col; c.beginPath(); c.moveTo(-6, -5); c.lineTo(6, -5); c.lineTo(10, 15); c.lineTo(-10, 15); c.closePath(); c.fill();
    c.fillStyle = '#3a2a55'; c.fillRect(-10, 11, 20, 2);
    c.fillStyle = '#e8dff0'; circ(c, 0, -10, 6.5);
    c.fillStyle = '#ff3b6b'; c.fillRect(1, -12, 2, 2); c.fillRect(4.5, -12, 2, 2);
    c.strokeStyle = '#b67dff'; c.lineWidth = 1.8;
    c.beginPath(); c.ellipse(0, -19 + f * 0.3, 8, 2.4, 0, 0.2, Math.PI - 0.4); c.stroke();
    c.beginPath(); c.ellipse(0, -19 + f * 0.3, 8, 2.4, 0, Math.PI + 0.3, TAU - 0.2); c.stroke();
  },
  flamebeast(c, col, t) {
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI * 0.95 + i * 0.24, f = 4 + Math.sin(t * 10 + i) * 2.5;
      c.fillStyle = i % 2 ? '#ffb347' : col;
      c.beginPath(); c.moveTo(Math.cos(a - 0.2) * 9 + 3, Math.sin(a - 0.2) * 9 - 3);
      c.lineTo(Math.cos(a) * (15 + f) + 3, Math.sin(a) * (15 + f) - 3);
      c.lineTo(Math.cos(a + 0.2) * 9 + 3, Math.sin(a + 0.2) * 9 - 3); c.fill();
    }
    c.fillStyle = '#7a2a18'; ell(c, -3, 5, 13, 8);
    const s = Math.sin(t * 8) * 1.5;
    c.fillRect(-13, 8, 4, 7 + s); c.fillRect(-5, 9, 4, 6 - s); c.fillRect(4, 8, 4, 7 + s);
    c.fillStyle = col; circ(c, 4, -3, 9);
    c.fillStyle = '#2a0f08'; ell(c, 11, 0, 3.5, 2.5);
    c.fillStyle = '#ffe24b'; circ(c, 3.5, -6, 1.8); circ(c, 8.5, -6, 1.8);
    c.fillStyle = '#3a1a10';
    c.beginPath(); c.moveTo(0, -10); c.lineTo(-3, -17); c.lineTo(3, -11); c.fill();
    c.beginPath(); c.moveTo(7, -10); c.lineTo(9, -17); c.lineTo(10, -9); c.fill();
  },
  abysseye(c, col, t, e) {
    c.strokeStyle = '#4a2470'; c.lineWidth = 3; c.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU, w = Math.sin(t * 4 + i) * 4;
      c.beginPath(); c.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
      c.quadraticCurveTo(Math.cos(a + 0.3) * 16 + w, Math.sin(a + 0.3) * 16, Math.cos(a) * 21, Math.sin(a) * 21 + w); c.stroke();
    }
    c.fillStyle = col; circ(c, 0, 0, 13);
    c.fillStyle = '#f4eefc'; ell(c, 0, 0, 10, 8);
    const ly = P ? clamp((P.y - e.y) / 200, -1, 1) * 2.5 : 0;
    c.fillStyle = '#c23b8c'; circ(c, 3, ly, 5);
    c.fillStyle = '#120818'; circ(c, 3.8, ly, 2.4);
  },
};
function drawEnemy(e, t) {
  const d = e.def, s = e.r / 14;
  if (e.st === 'tele') {
    const m = Math.hypot(e.cvx, e.cvy) || 1;
    g.strokeStyle = 'rgba(255,60,60,.35)'; g.lineWidth = e.r * 1.6; g.lineCap = 'round';
    line(g, e.x, e.y, e.x + e.cvx / m * 340, e.y + e.cvy / m * 340);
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
  if (e.slow > 0) {
    g.strokeStyle = 'rgba(99,210,255,.75)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(0, e.r * 0.85, e.r, e.r * 0.35, 0, 0, TAU); g.stroke();
  }
  const left = P ? P.x < e.x : Math.cos(e.wa || 0) < 0;
  g.scale(left ? -s : s, s);
  (ESHAPE[e.id] || ESHAPE.slime)(g, e.flash > 0 ? '#ffffff' : d.c, t + e.ph, e);
  g.restore();
  if (e.burn > 0) {
    g.fillStyle = hexA(DT.fire.c, 0.8);
    for (let i = 0; i < 3; i++) {
      const fx = e.x + (i - 1) * e.r * 0.5, fy = e.y - e.r * 0.6 - Math.abs(Math.sin(t * 9 + i * 2)) * 6;
      g.beginPath(); g.moveTo(fx - 2.5, fy + 4); g.quadraticCurveTo(fx, fy - 6, fx + 2.5, fy + 4); g.fill();
    }
  }
  if (!e.boss && e.hp < e.maxHp) {
    const w = e.r * 2;
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(e.x - w / 2, e.y - e.r - 10, w, 4);
    g.fillStyle = e.elite ? '#f3c34f' : '#e5473b'; g.fillRect(e.x - w / 2, e.y - e.r - 10, w * Math.max(0, e.hp / e.maxHp), 4);
  }
}

// ---------- 床と壁 ----------
const patCache = {};
function floorPattern(th) {
  if (patCache[th.name]) return patCache[th.name];
  const T = 64, N = 8, c = document.createElement('canvas');
  c.width = c.height = T * N;
  const x = c.getContext('2d');
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  x.fillStyle = th.line; x.fillRect(0, 0, T * N, T * N);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const px = i * T, py = j * T;
    x.fillStyle = rnd() < 0.5 ? th.f1 : th.f2; x.fillRect(px + 2, py + 2, T - 4, T - 4);
    x.fillStyle = 'rgba(255,255,255,.04)'; x.fillRect(px + 2, py + 2, T - 4, 3);
    x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(px + 2, py + T - 5, T - 4, 3);
    for (let k = 0; k < 7; k++) {
      x.fillStyle = `rgba(0,0,0,${0.08 + rnd() * 0.14})`;
      x.fillRect(px + 4 + rnd() * (T - 12), py + 4 + rnd() * (T - 12), 2 + rnd() * 3, 2 + rnd() * 2);
    }
    if (rnd() < 0.2) {
      x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1.5; x.beginPath();
      let cx = px + 8 + rnd() * 40, cy = py + 8 + rnd() * 40; x.moveTo(cx, cy);
      for (let k = 0; k < 4; k++) { cx += rnd() * 12 - 3; cy += rnd() * 12 - 3; x.lineTo(cx, cy); }
      x.stroke();
    }
  }
  return (patCache[th.name] = g.createPattern(c, 'repeat'));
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
function drawStairs(st, t) {
  const { x, y } = st;
  glow(g, x, y, 110, '#f3c34f', 0.28 + Math.sin(t * 3) * 0.08);
  g.fillStyle = '#6a5842'; g.fillRect(x - 32, y - 32, 64, 64);
  for (let i = 0; i < 5; i++) {
    const v = 46 - i * 9;
    g.fillStyle = `rgb(${v},${v - 8},${v - 12})`;
    g.fillRect(x - 27 + i * 2, y - 27 + i * 10.6, 54 - i * 4, 10.6);
  }
  g.strokeStyle = hexA('#f3c34f', 0.75); g.lineWidth = 3;
  const p = (t * 0.8) % 1;
  g.globalAlpha = 1 - p; g.beginPath(); g.arc(x, y, 40 + p * 40, 0, TAU); g.stroke(); g.globalAlpha = 1;
  g.font = '15px "DotGothic16", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText('下り階段', x, y - 48); g.fillStyle = '#f3c34f'; g.fillText('下り階段', x, y - 48);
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
  const p = Math.min(1, h.t / h.delay), blink = p > 0.75 && Math.floor(t * 18) % 2 === 0;
  if (h.k === 'circle') {
    g.fillStyle = hexA(h.c, 0.1 + 0.12 * p); circ(g, h.x, h.y, h.r);
    g.fillStyle = hexA(h.c, 0.25 + 0.15 * p); circ(g, h.x, h.y, h.r * p);
    g.strokeStyle = blink ? 'rgba(255,255,255,.9)' : hexA('#ff4040', 0.75); g.lineWidth = 2.5;
    g.beginPath(); g.arc(h.x, h.y, h.r, 0, TAU); g.stroke();
  } else {
    g.lineCap = 'butt';
    g.strokeStyle = hexA(h.c, 0.12 + 0.1 * p); g.lineWidth = h.w; line(g, h.x, h.y, h.x2, h.y2);
    g.strokeStyle = blink ? 'rgba(255,255,255,.85)' : hexA('#ff4040', 0.6); g.lineWidth = Math.max(2, h.w * p * 0.7); line(g, h.x, h.y, h.x2, h.y2);
  }
}
function drawZone(z, t) {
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
    if (z.fog) {
      for (let i = 0; i < 4; i++) {
        const q = t * 0.6 + i * 1.6;
        g.fillStyle = hexA(c, 0.1 * a); circ(g, z.x + Math.cos(q) * z.r * 0.3, z.y + Math.sin(q) * z.r * 0.3, z.r * 0.75);
      }
      g.fillStyle = hexA('#ffffff', 0.05 * a); circ(g, z.x, z.y, z.r);
    } else {
      g.fillStyle = hexA(c, 0.13 * a); circ(g, z.x, z.y, z.r);
    }
    g.strokeStyle = hexA(c, 0.55 * a); g.lineWidth = 2; g.setLineDash([10, 8]); g.lineDashOffset = -t * 30;
    g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.stroke(); g.setLineDash([]);
  }
}
function drawShot(s, t) {
  const c = DT[s.ty].c;
  if (s.k === 'arrow') {
    g.strokeStyle = c; g.lineWidth = 2.6; g.lineCap = 'round';
    line(g, s.x - s.vx * 0.03, s.y - s.vy * 0.03, s.x, s.y);
  } else if (s.k === 'jav') {
    g.strokeStyle = '#cdb68a'; g.lineWidth = 3.2; g.lineCap = 'round';
    line(g, s.x - s.vx * 0.06, s.y - s.vy * 0.06, s.x, s.y);
    g.fillStyle = c; circ(g, s.x, s.y, 2.8);
  } else if (s.k === 'ball') {
    glow(g, s.x, s.y, 20, c, 0.6); g.fillStyle = '#fff3d6'; circ(g, s.x, s.y, 4.5);
  } else if (s.k === 'shard') {
    g.save(); g.translate(s.x, s.y); g.rotate(Math.atan2(s.vy, s.vx));
    g.fillStyle = c; g.beginPath(); g.moveTo(-8, 0); g.lineTo(0, -3.6); g.lineTo(8, 0); g.lineTo(0, 3.6); g.closePath(); g.fill();
    g.restore();
  } else if (s.k === 'curse') {
    glow(g, s.x, s.y, 17, c, 0.55); g.fillStyle = '#2a1440'; circ(g, s.x, s.y, 5);
    g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.arc(s.x, s.y, 6.5, t * 8, t * 8 + 4.5); g.stroke();
  } else if (s.k === 'lob') {
    g.fillStyle = 'rgba(0,0,0,.35)'; ell(g, s.x, s.y + 4, 6, 2.5);
    g.save(); g.translate(s.x, s.y - s.h); g.rotate(s.t * 14);
    g.fillStyle = 'rgba(230,240,240,.9)'; g.fillRect(-1.5, -8, 3, 4);
    g.fillStyle = c; circ(g, 0, 0, 5);
    g.restore();
  }
}
function drawFx(f, t) {
  const p = f.t / f.dur, a = 1 - p;
  if (f.k === 'arc') {
    g.fillStyle = hexA(f.c, 0.22 * a);
    g.beginPath(); g.moveTo(f.x, f.y); g.arc(f.x, f.y, f.R, f.a - f.half, f.a + f.half); g.closePath(); g.fill();
    g.strokeStyle = hexA(f.c, 0.9 * a); g.lineWidth = 6 * a + 1;
    g.beginPath(); g.arc(f.x, f.y, f.R * (0.82 + 0.18 * p), f.a - f.half, f.a - f.half + 2 * f.half * Math.min(1, p * 3)); g.stroke();
  } else if (f.k === 'line' || f.k === 'stab') {
    const w = f.k === 'stab' ? 3 : f.w;
    g.lineCap = 'round';
    g.strokeStyle = hexA(f.c, 0.85 * a); g.lineWidth = w * a + 1; line(g, f.x, f.y, f.x2, f.y2);
    g.strokeStyle = hexA('#ffffff', 0.85 * a); g.lineWidth = w * a * 0.35 + 0.5; line(g, f.x, f.y, f.x2, f.y2);
  } else if (f.k === 'boom' || f.k === 'slam') {
    const r = f.R * (0.4 + 0.6 * Math.sqrt(p));
    g.fillStyle = hexA(f.c, 0.3 * a); circ(g, f.x, f.y, r);
    g.strokeStyle = hexA(f.c, 0.85 * a); g.lineWidth = 3; g.beginPath(); g.arc(f.x, f.y, r, 0, TAU); g.stroke();
  } else if (f.k === 'quake') {
    if (!f.cr) f.cr = Array.from({ length: 10 }, (_, i) => [i / 10 * TAU + rand(-0.2, 0.2), rand(0.6, 1)]);
    g.strokeStyle = hexA(f.c, 0.8 * a); g.lineWidth = 10 * a + 1;
    g.beginPath(); g.arc(f.x, f.y, f.R * Math.min(1, p * 1.6), 0, TAU); g.stroke();
    g.strokeStyle = hexA('#2a1a10', 0.7 * a); g.lineWidth = 3;
    for (const [q, l] of f.cr) line(g, f.x, f.y, f.x + Math.cos(q) * f.R * l, f.y + Math.sin(q) * f.R * l);
  } else if (f.k === 'pillar') {
    g.fillStyle = hexA(f.c, 0.35 * a); circ(g, f.x, f.y, f.R);
    const h = 120 * a;
    const gr = g.createLinearGradient(0, f.y - h, 0, f.y);
    gr.addColorStop(0, hexA(f.c, 0)); gr.addColorStop(1, hexA(f.c, 0.85 * a));
    g.fillStyle = gr; rr(g, f.x - f.R * 0.4, f.y - h, f.R * 0.8, h, 8); g.fill();
    g.fillStyle = hexA('#fff1c0', 0.6 * a); rr(g, f.x - f.R * 0.15, f.y - h * 0.8, f.R * 0.3, h * 0.8, 4); g.fill();
  } else if (f.k === 'bolt') {
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [w, col] of [[5 * a + 1, hexA(f.c, 0.9 * a)], [1.6, hexA('#ffffff', a)]]) {
      g.strokeStyle = col; g.lineWidth = w; g.beginPath();
      f.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
  } else if (f.k === 'ring') {
    g.strokeStyle = hexA(f.c, 0.8 * a); g.lineWidth = 5 * a + 1;
    g.beginPath(); g.arc(f.x, f.y, f.R * (0.3 + 0.7 * p), 0, TAU); g.stroke();
  }
}
function drawPickup(p, t) {
  const bob = Math.sin(t * 4 + p.x) * 2;
  if (p.type === 'heal') {
    glow(g, p.x, p.y, 18, '#ff5a6a', 0.35);
    g.fillStyle = 'rgba(230,240,240,.9)'; g.fillRect(p.x - 2, p.y - 10 + bob, 4, 4);
    g.fillStyle = '#e8334a'; circ(g, p.x, p.y - 2 + bob, p.big ? 8 : 6);
    g.fillStyle = 'rgba(255,255,255,.5)'; circ(g, p.x - 2, p.y - 4 + bob, 1.6);
  } else {
    const c = RARITY[p.item.rar].c;
    if (p.item.rar >= 2) {
      const gr = g.createLinearGradient(0, p.y - 90, 0, p.y);
      gr.addColorStop(0, hexA(c, 0)); gr.addColorStop(1, hexA(c, 0.35));
      g.fillStyle = gr; g.fillRect(p.x - 6, p.y - 90, 12, 90);
    }
    glow(g, p.x, p.y, 22, c, 0.4);
    g.fillStyle = '#4a3424'; rr(g, p.x - 8, p.y - 7 + bob, 16, 12, 3); g.fill();
    g.fillStyle = c; g.fillRect(p.x - 8, p.y - 3 + bob, 16, 2.5); g.fillRect(p.x - 1.5, p.y - 7 + bob, 3, 12);
  }
}
function drawPlayerExtras(t) {
  for (const tr of P.trs) {
    if (tr.k !== 'aura') continue;
    const R = tr.R * areaM(), c = DT[tr.dt].c;
    g.fillStyle = hexA(c, 0.07); circ(g, P.x, P.y, R);
    g.strokeStyle = hexA(c, 0.4 + Math.sin(t * 4) * 0.1); g.lineWidth = 2;
    g.setLineDash([12, 9]); g.lineDashOffset = -t * 25;
    g.beginPath(); g.arc(P.x, P.y, R, 0, TAU); g.stroke(); g.setLineDash([]);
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
    } else if (s.id === 'halo' && s.R) {
      g.fillStyle = hexA(DT.holy.c, 0.06); circ(g, P.x, P.y, s.R);
      g.strokeStyle = hexA(DT.holy.c, 0.35 + Math.sin(t * 5) * 0.1); g.lineWidth = 3;
      g.beginPath(); g.arc(P.x, P.y, s.R, 0, TAU); g.stroke();
    }
  }
}
function drawMinion(m, t) {
  const c = m.big ? DT.holy.c : m.temp ? '#7ee08a' : DT[P.weapon.dtype].c, r = m.big ? 12 : 7;
  glow(g, m.x, m.y, r * 2.8, c, 0.55);
  if (m.big) {
    const f = Math.sin(t * 10) * 3;
    g.fillStyle = hexA('#ffffff', 0.55); ell(g, m.x - 13, m.y - 3 + f, 9, 4); ell(g, m.x + 13, m.y - 3 + f, 9, 4);
    g.strokeStyle = hexA('#f3c34f', 0.9); g.lineWidth = 2; g.beginPath(); g.ellipse(m.x, m.y - 17, 7, 2.5, 0, 0, TAU); g.stroke();
  }
  g.fillStyle = c; circ(g, m.x, m.y, r);
  g.fillStyle = '#1a1020'; g.fillRect(m.x - r * 0.4, m.y - r * 0.25, r * 0.25, r * 0.4); g.fillRect(m.x + r * 0.15, m.y - r * 0.25, r * 0.25, r * 0.4);
}

// ---------- 画面の外にある目標を指す矢印 ----------
function indicator(wx, wy, col, label) {
  const sx = VW / 2 + (wx - S.cam.x) * SCALE, sy = VH / 2 + (wy - S.cam.y) * SCALE;
  const m = 40, top = 110, bot = 120;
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
  const t = S.t, th = S.theme;
  const sx = S.shake ? rand(-S.shake, S.shake) * 0.6 : 0, sy = S.shake ? rand(-S.shake, S.shake) * 0.6 : 0;
  const cx = S.cam.x + sx, cy = S.cam.y + sy;
  g.setTransform(DPR * SCALE, 0, 0, DPR * SCALE, DPR * (VW / 2 - cx * SCALE), DPR * (VH / 2 - cy * SCALE));
  const x0 = cx - S.viewW / 2 - 90, x1 = cx + S.viewW / 2 + 90, y0 = cy - S.viewH / 2 - 90, y1 = cy + S.viewH / 2 + 90;
  const inV = (x, y) => x > x0 && x < x1 && y > y0 && y < y1;

  // 床・壁・飾り
  g.fillStyle = floorPattern(th);
  const fx0 = Math.max(0, x0), fy0 = Math.max(0, y0);
  g.fillRect(fx0, fy0, Math.min(ROOM, x1) - fx0, Math.min(ROOM, y1) - fy0);
  drawWalls(th);
  for (const d of S.decor) if (inV(d.x, d.y)) drawDecor(d, t, th);
  if (S.stairs) drawStairs(S.stairs, S.stairs.t);
  for (const z of S.zones) if (inV(z.x, z.y)) drawZone(z, t);
  for (const p of S.pickups) if (inV(p.x, p.y)) drawPickup(p, t);
  for (const h of S.hz) drawHazard(h, t);

  // 敵（奥から手前へ）
  const vis = S.enemies.filter(e => !e.dead && inV(e.x, e.y)).sort((a, b) => a.y - b.y);
  for (const e of vis) drawEnemy(e, t);

  if (P && S.mode !== 'title') {
    drawPlayerExtras(t);
    for (const m of S.minions) drawMinion(m, t);
    const blink = P.inv > 0 && !P.dash && Math.floor(t * 16) % 2 === 0;
    g.globalAlpha = S.mode === 'dead' ? 0.35 : blink ? 0.5 : 1;
    const fxDir = P.swing > 0 ? Math.cos(P.aim) : P.face.x;
    drawHero(g, P.cls.id, P.x, P.y, 1, fxDir, t, P.moving && S.mode === 'play', P.evo, P.evoS);
    g.globalAlpha = 1;
  }
  for (const s of S.shots) if (inV(s.x, s.y)) drawShot(s, t);
  for (const s of S.eshots) {
    if (!inV(s.x, s.y)) continue;
    glow(g, s.x, s.y, s.r * 2.4, s.c, 0.6);
    g.fillStyle = '#fff'; circ(g, s.x, s.y, s.r * 0.45);
  }
  for (const f of S.fx) drawFx(f, t);
  for (const p of S.parts) {
    g.globalAlpha = Math.min(1, p.life * 3); g.fillStyle = p.c;
    g.fillRect(p.x - p.sz / 2, p.y - p.sz / 2, p.sz, p.sz);
  }
  g.globalAlpha = 1;

  // 松明の明かり（加算）
  g.globalCompositeOperation = 'lighter';
  for (const d of S.decor) {
    if (d.k === 'torch' && inV(d.x, d.y)) glow(g, d.x, d.y + 10, 150, th.light, 0.13 + Math.sin(t * 9 + d.x) * 0.02);
  }
  g.globalCompositeOperation = 'source-over';

  // ダメージ数字など
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const tx of S.texts) {
    g.globalAlpha = Math.min(1, (tx.life / tx.max) * 2.2);
    g.font = `${tx.size}px "DotGothic16", monospace`;
    g.lineWidth = 3; g.strokeStyle = 'rgba(10,6,12,.85)'; g.strokeText(tx.s, tx.x, tx.y);
    g.fillStyle = tx.c; g.fillText(tx.s, tx.x, tx.y);
  }
  g.globalAlpha = 1;

  // 画面全体：暗がり・被弾・瀕死
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const R0 = Math.min(VW, VH) * (S.mode === 'title' ? 0.15 : 0.24), R1 = Math.hypot(VW, VH) * 0.6;
  const vg = g.createRadialGradient(VW / 2, VH / 2, R0, VW / 2, VH / 2, R1);
  vg.addColorStop(0, 'rgba(6,4,10,0)'); vg.addColorStop(1, S.mode === 'title' ? 'rgba(6,4,10,.9)' : 'rgba(6,4,10,.8)');
  g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
  if (P && S.mode !== 'title') {
    if (P.hurt > 0) { g.fillStyle = `rgba(200,30,30,${P.hurt * 0.5})`; g.fillRect(0, 0, VW, VH); }
    if (S.mode === 'play' && P.hp / P.st.maxHp < 0.3) {
      const al = 0.28 + Math.sin(t * 6) * 0.12;
      const lg = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.3, VW / 2, VH / 2, R1);
      lg.addColorStop(0, 'rgba(170,20,20,0)'); lg.addColorStop(1, `rgba(170,20,20,${al})`);
      g.fillStyle = lg; g.fillRect(0, 0, VW, VH);
    }
    if (S.mode === 'play' || S.mode === 'levelup') {
      if (S.stairs) indicator(S.stairs.x, S.stairs.y, '#f3c34f', '階段');
      if (S.boss) indicator(S.boss.x, S.boss.y, '#ff5a4a', 'ボス');
    }
  }
  // スマホ用の仮想スティック
  if (JOY.on && S.mode === 'play') {
    const dx = JOY.x - JOY.ox, dy = JOY.y - JOY.oy, m = Math.hypot(dx, dy), k = m > 55 ? 55 / m : 1;
    g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 3;
    g.beginPath(); g.arc(JOY.ox, JOY.oy, 55, 0, TAU); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.3)'; circ(g, JOY.ox + dx * k, JOY.oy + dy * k, 24);
  }
}
