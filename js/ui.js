'use strict';
/* =========================================================
   終わりなき深層 — 画面・入力・メインループ・セーブ・効果音
   ========================================================= */

const $ = id => document.getElementById(id);
const SAVE_KEY = 'owarinaki-shinsou-v1';
const INPUT = { x: 0, y: 0 };
const KEYS = new Set();
const JOY = { on: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
let SAVE = loadSave();
let selCls = CLS[SAVE.last] ? SAVE.last : 'warrior';

// ---------- セーブ（この端末のブラウザだけに残る）----------
function loadSave() {
  // evos: { 職業: { 道のid: 到達した段階 } } / autoSalv: 自動分解する品質（-1 はしない）/ keepUp: 強そうな品は分解しない
  const def = { mastery: {}, best: {}, evos: {}, bestiary: {}, sound: true, music: true, last: 'warrior', autoSalv: -1, keepUp: true };
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s && typeof s === 'object') {
      const o = Object.assign(def, s);
      // 以前の形（到達した道の id の配列）を、1段階目に到達した扱いで読み替える
      for (const k in o.evos) if (Array.isArray(o.evos[k])) o.evos[k] = Object.fromEntries(o.evos[k].map(id => [id, 1]));
      return o;
    }
  } catch (e) { /* 保存できない環境でも遊べるようにする */ }
  return def;
}
const evoGot = (clsId, pathId) => ((SAVE.evos[clsId] || {})[pathId]) || 0;
function recordMonster(id, defeated = false) {
  const prev = SAVE.bestiary[id];
  if (prev !== undefined && !defeated) return;
  SAVE.bestiary[id] = (prev || 0) + Number(defeated);
  // Avoid synchronous storage on every hit. Flush new discoveries immediately.
  if (!prev) writeSave();
}
addEventListener('pagehide', () => { if (P) writeSave(); });
function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) { /* 無視 */ } }

// ---------- 効果音（WebAudioで合成）----------
const SND = { ctx: null, last: {} };
function unlockAudio() {
  try {
    if (!SND.ctx) SND.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (SND.ctx.state === 'suspended') SND.ctx.resume();
  } catch (e) { SND.ctx = null; }
}
function tone(c, t, f, d, type = 'square', v = 0.04, f2) {
  const o = c.createOscillator(), gn = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  gn.gain.setValueAtTime(v, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(gn); gn.connect(c.destination); o.start(t); o.stop(t + d + 0.02);
}
const SFX = {
  hit: (c, t) => tone(c, t, 230, 0.05, 'square', 0.018, 110),
  kill: (c, t) => tone(c, t, 540, 0.07, 'triangle', 0.03, 260),
  shoot: (c, t) => tone(c, t, 900, 0.05, 'triangle', 0.014, 450),
  swing: (c, t) => tone(c, t, 320, 0.08, 'sawtooth', 0.014, 120),
  hurt: (c, t) => tone(c, t, 170, 0.18, 'sawtooth', 0.055, 60),
  lvl: (c, t) => [523, 659, 784, 1047].forEach((f, i) => tone(c, t + i * 0.07, f, 0.14, 'square', 0.03)),
  item: (c, t) => { tone(c, t, 784, 0.08, 'triangle', 0.04); tone(c, t + 0.08, 1175, 0.12, 'triangle', 0.04); },
  heal: (c, t) => tone(c, t, 600, 0.16, 'sine', 0.05, 950),
  skill: (c, t) => tone(c, t, 140, 0.3, 'sawtooth', 0.045, 520),
  clear: (c, t) => [392, 523, 659, 784].forEach((f, i) => tone(c, t + i * 0.09, f, 0.22, 'triangle', 0.04)),
  wave: (c, t) => { tone(c, t, 147, 0.28, 'sawtooth', 0.035); tone(c, t + 0.26, 196, 0.45, 'sawtooth', 0.04); },
  boss: (c, t) => { tone(c, t, 90, 0.9, 'sawtooth', 0.06, 45); tone(c, t + 0.2, 70, 0.9, 'square', 0.04, 40); },
  dead: (c, t) => [392, 330, 262, 196].forEach((f, i) => tone(c, t + i * 0.16, f, 0.3, 'triangle', 0.05)),
  evolve: (c, t) => {
    tone(c, t, 110, 0.7, 'sawtooth', 0.04, 440);
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(c, t + 0.35 + i * 0.08, f, 0.3, 'triangle', 0.045));
  },
};
const SFX_GAP = { hit: 0.06, kill: 0.05, shoot: 0.07, swing: 0.09 };
function sfx(n) {
  if (!SAVE.sound || !SND.ctx) return;
  try {
    const c = SND.ctx, now = c.currentTime;
    const gap = SFX_GAP[n] || 0;
    if (gap && now - (SND.last[n] || -1) < gap) return;
    SND.last[n] = now;
    if (SFX[n]) SFX[n](c, now);
  } catch (e) { /* 無視 */ }
}

// ---------- 共通の小物 ----------
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const badge = k => `<i class="dt" style="--c:${DT[k].c}">${DT[k].k}</i>`;
const dtLabel = k => (DT[k].name.length === 1 ? DT[k].name + '属性' : DT[k].name);
const badgeName = k => `<span class="dtn" style="--c:${DT[k].c}"><i>${DT[k].k}</i>${dtLabel(k)}</span>`;
// 属性ごとの「得意な職業」と「弱点・耐性の敵」
function renderTypeChart() {
  const foes = (k, key) => Object.values(ENEMIES).filter(e => e[key].includes(k)).map(e => e.name)
    .concat(BOSSES.filter(b => b[key].includes(k)).map(b => b.name));
  $('typeChart').innerHTML = `<h3>属性と相性</h3>
    <p class="small">得意属性で攻撃するとダメージが増え、得意属性でとどめを刺すと経験値が増える。敵の弱点を突くと1.5倍、耐性があると半分。</p>
    <div class="tc">${DT_KEYS.map(k => `<div class="tcr">${badgeName(k)}
      <span class="tcc">得意：${CLASSES.filter(c => c.aff.includes(k)).map(c => c.name).join('・')}</span>
      <span class="tcw">弱点：${foes(k, 'weak').join('・') || 'なし'}</span>
      <span class="tcs">耐性：${foes(k, 'resist').join('・') || 'なし'}</span></div>`).join('')}</div>`;
}
function fmtMod(m) {
  const d = MODS[m.s];
  const v = d.pct ? Math.round(m.v * 100) + '%' : d.dec ? m.v.toFixed(1) : m.v;
  return `${d.name} +${v}`;
}
function showScreen(name) {
  $('title').hidden = name !== 'title';
  if (name === 'title') for (const b of $('titleHeroes').children) b.setAttribute('aria-pressed', b.dataset.job === selCls);
  $('select').hidden = name !== 'select';
  if (name === 'select') $('select').scrollTop = 0;
  $('over').hidden = name !== 'over';
  $('hud').hidden = name !== 'game';
  for (const m of ['levelup', 'bag', 'pause', 'evolve']) $(m).hidden = true;
}
let banT = 0;
function banner(title, sub, big) {
  const el = $('banner');
  el.innerHTML = `<b>${title}</b><span>${sub || ''}</span>`;
  el.classList.remove('show', 'big');
  void el.offsetWidth;
  el.classList.add('show');
  if (big) el.classList.add('big');
}
function toast(msg, c = '#f1ebe1') {
  const box = $('toasts'), el = document.createElement('div');
  el.className = 'toast'; el.style.setProperty('--c', c); el.textContent = msg;
  box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => el.remove(), 3200);
}

// ---------- 職業選び ----------
function renderSelect() {
  $('classGrid').innerHTML = CLASSES.map(c => {
    const m = masteryLevel(c.id), on = c.id === selCls;
    return `<button class="ccard${on ? ' on' : ''}" data-id="${c.id}" style="--tint:${Art.accent(c.id)}" aria-pressed="${on}">
      <canvas width="200" height="200" data-hero="${c.id}"></canvas>
      <b>${c.name}</b><span class="affs">${c.aff.map(badge).join('')}</span><small>熟練 Lv${m.lv}</small></button>`;
  }).join('');
  for (const c of $('classGrid').querySelectorAll('canvas')) paintHero(c, c.dataset.hero);
  renderDetail();
  if (!$('typeChart').innerHTML) renderTypeChart();
}
function renderDetail() {
  const c = CLS[selCls], m = masteryLevel(c.id), b = SAVE.best[c.id], s = c.start;
  const aff = m.lv >= 3 ? AFF_DMG_M : AFF_DMG, axp = m.lv >= 8 ? AFF_XP_M : AFF_XP;
  const stats = [['体力', c.base.hp, 180], ['防御', c.base.armor, 7], ['速さ', c.base.spd, 175], ['会心', Math.round(c.base.crit * 100), 16]];
  $('classDetail').innerHTML = `
    ${Gallery.panel(c)}
    <p class="affnote">得意属性の攻撃は <b>ダメージ×${aff}</b>。得意属性でとどめを刺すと <b>経験値×${axp}</b>。</p>
    <div class="cols">
      <section><h4>能力</h4>${stats.map(([n, v, mx]) => `<div class="stat"><span>${n}</span><i><b style="width:${Math.min(100, v / mx * 100)}%"></b></i><em>${v}</em></div>`).join('')}</section>
      <section><h4>初期装備</h4><ul class="gear">
        <li><span class="slot">武器</span><b>${s.weapon.name}</b> ${badge(s.weapon.dtype)}<small>威力 ${s.weapon.dmg}・攻撃間隔 ${s.weapon.cd}秒</small></li>
        <li><span class="slot">防具</span><b>${s.armor.name}</b><small>最大HP +${s.armor.hp}・防御 +${s.armor.arm}</small></li>
        <li><span class="slot">装飾品</span><b>${s.acc.name}</b><small>${s.acc.mods.map(fmtMod).join('・')}</small></li>
      </ul>${m.lv >= 5 ? '<p class="small gold">熟練度Lv5：初期装備はレア品質で始まる</p>' : ''}</section>
    </div>
    <h4>戦い方</h4>
    <div class="moves">
      <div><span class="tagl">通常攻撃（自動）</span><b>${c.attack.name}</b><p>${c.attack.desc}</p></div>
      <div><span class="tagl">スキル</span><b>${c.skill.name}</b> ${badge(c.skill.dtype)}<small>再使用 ${c.skill.cd}秒</small><p>${c.skill.desc}</p></div>
    </div>
    <h4>進化 <span class="mlv">5段階</span></h4>
    <p class="small">Lv${EVO_LVS.join('・')}で、5段階に進化する。レベルアップで選んだ強化とサブ武器は下の3つの道のどれかにつながっていて、1段階目（Lv${EVO_LVS[0]}）の強化を選び終えたとき、いちばん多く選んだ道に決まる（サブ武器はレベルの数だけ数える）。その後は同じ道のまま姿が変わり、段階ごとに能力と特性が伸びる。</p>
    <div class="evolist">${EVOS[c.id].map((ev, i) => evoCardHtml(c, ev, i)).join('')}</div>
    <h4>熟練度 <span class="mlv">Lv ${m.lv}</span></h4>
    <div class="mbar"><i style="width:${m.need ? m.pts / m.need * 100 : 100}%"></i><span>${m.need ? `${m.pts} / ${m.need}` : '最大'}</span></div>
    <p class="small">先のウェーブへ進むほど熟練度がたまる（ウェーブの突破・ボス撃破・倒れたウェーブの進み具合）。${MASTERY_EACH}。</p>
    <ul class="perks">${MASTERY_PERKS.map(p => `<li class="${m.lv >= p.lv ? 'got' : ''}"><span>Lv${p.lv}</span>${p.text}</li>`).join('')}</ul>
    <h4>最高記録</h4>
    <p class="best">${b ? `ウェーブ ${b.floor}・${fmtTime(b.time)}・Lv${b.lv}・${b.kills}体撃破` : 'まだ記録がない'}</p>`;
  Gallery.select();
  for (const cv of $('classDetail').querySelectorAll('canvas[data-evo]')) paintHero(cv, c.id, 0, EVOS[c.id][+cv.dataset.evo], +cv.dataset.s);
  $('btnGo').textContent = `${c.name}で挑む`;
}
const UP_NAME = Object.fromEntries(UPGRADES.map(u => [u.id, u.name]));
const subChip = id => { const k = SUBS[id].dtype; return `<span class="dtn" style="--c:${DT[k].c}"><i>${DT[k].k}</i>${SUBS[id].name}</span>`; };
// 5段階の名前の並び（reached: 到達した段階まで色をつける / now: いまの段階を強調）
function chainHtml(ev, reached, now) {
  return `<p class="evchain" style="--c:${ev.look.aura}">${ev.names.map((n, k) =>
    `<span class="evs${k + 1 === now ? ' now' : k + 1 <= reached ? ' got' : ''}"><small>${EVO_ROMAN[k + 1]}</small>${n}</span>`).join('<i>›</i>')}</p>`;
}
function evoCardHtml(c, ev, i) {
  const got = evoGot(c.id, ev.id), g = UP_GROUPS[ev.grp];
  return `<div class="evocard" style="--c:${ev.look.aura}">
    <canvas width="96" height="96" data-evo="${i}" data-s="${Math.max(1, got)}"></canvas>
    <div class="evobody">
      <p class="evname"><b>${evoPathName(ev)}</b>${badge(ev.dt)}${got ? `<em class="evgot">${EVO_ROMAN[got]}まで到達</em>` : ''}</p>
      ${chainHtml(ev, got, 0)}
      <p class="evdesc">${ev.desc}</p>
      <p class="evkeys"><span class="tagl">この道につながる</span>${ev.subs.map(subChip).join('')}<span class="evgrp">${g.name}（${g.ups.map(u => UP_NAME[u]).join('・')}）</span></p>
      <ul class="evfx">${ev.gain ? `<li class="gainaff">Ⅰで${dtLabel(ev.dt)}が新たな得意属性に加わる</li>` : ''}
        <li>Ⅰで${evoStText(ev.st)}（Ⅱからは1段階ごとにこの半分ずつ上乗せ）</li>
        <li>Ⅰの特性：${evoTrText(trAt(ev.tr, 1))}（Ⅱ・Ⅳ・Ⅴで強くなる）</li>
        <li>Ⅲの第2特性：${evoTrText(trAt(ev.tr2, 1))}（Ⅳ・Ⅴで強くなる）</li>
        <li>Ⅴの極み：全ダメージ +${Math.round(EVO_PEAK.atk * 100)}%・最大HP +${Math.round(EVO_PEAK.hp * 100)}%</li></ul>
    </div>
  </div>`;
}
// 進化の行き先の目盛り（レベルアップ画面と一時停止画面で使う）
function evoMeterHtml() {
  if (P.evo) {
    const ev = P.evo, s = P.evoS;
    const head = s >= EVO_MAX ? `進化 ${EVO_ROMAN[s]}：<b style="color:${ev.look.aura}">${evoName(ev, s)}</b>（最終段階）`
      : `次の進化 Lv${EVO_LVS[s]}：<b style="color:${ev.look.aura}">${evoName(ev, s + 1)}</b>`;
    return `<div class="evometer"><p class="evohead">${head}</p>${chainHtml(ev, s, s)}</div>`;
  }
  const L = EVOS[P.cls.id], sc = evoScores(), lead = evoLead(), mx = Math.max(1, ...sc);
  const any = sc.some(v => v > 0);
  return `<div class="evometer"><p class="evohead">Lv${EVO_LVS[0]}で進化　いまの行き先：${any ? `<b style="color:${L[lead].look.aura}">${L[lead].names[0]}</b>` : '<b>まだ決まっていない</b>'}</p>
    ${L.map((ev, i) => `<div class="evorow${any && i === lead ? ' lead' : ''}" style="--c:${ev.look.aura}"><span>${ev.names[0]}</span><i><b style="width:${sc[i] / mx * 100}%"></b></i><em>${sc[i]}</em></div>`).join('')}</div>`;
}

// ---------- 冒険の開始 ----------
function startGame(id) {
  Art.prepare(id);
  unlockAudio();
  bgmStop(0.2);
  selCls = id; SAVE.last = id; writeSave();
  showScreen('game');
  hudCache = {};
  newRun(id);
  $('skillName').textContent = P.cls.skill.name;
  $('btnSkill').classList.toggle('long-name', P.cls.skill.name.length > 4);
  renderSubIcons(); markBag();
  KEYS.clear(); JOY.on = false;
}

// ---------- HUD ----------
let hudCache = {};
function setTxt(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }
function setW(id, f) {
  const v = Math.round(clamp(f, 0, 1) * 1000) / 10 + '%';
  if (hudCache[id] !== v) { hudCache[id] = v; $(id).style.width = v; }
}
function updateHUD() {
  setW('hpFill', P.hp / P.st.maxHp); setTxt('hpTxt', `${Math.ceil(P.hp)} / ${P.st.maxHp}`);
  setW('xpFill', P.xp / P.need); setTxt('lvTxt', `Lv ${P.lv}`);
  setTxt('floorTxt', `ウェーブ ${S.floor}`); setTxt('timeTxt', fmtTime(S.t)); setTxt('killTxt', `${S.kills}体`);
  let pt, pf;
  if (S.breakT > 0) { pt = `次のウェーブまで ${Math.ceil(S.breakT)}`; pf = 1 - S.breakT / S.breakMax; }
  else if (S.isBoss && S.boss) { pt = 'ボスを倒せ'; pf = 1; }
  else { pt = `${S.isBoss ? 'ボス出現まで' : '突破まで'} ${Math.min(S.floorKills, S.quota)}/${S.quota}`; pf = S.floorKills / S.quota; }
  setTxt('progTxt', pt); setW('progFill', pf);
  const b = S.boss, hasB = b ? '1' : '';
  if (hudCache.boss !== hasB) { hudCache.boss = hasB; $('bossBar').hidden = !b; }
  if (b) { setTxt('bossName', b.def.name); setW('bossFill', b.hp / b.maxHp); }
  const cd = P.skillT > 0 ? P.skillT / skillCd() : 0, v = cd.toFixed(3);
  if (hudCache.cd !== v) {
    hudCache.cd = v;
    $('btnSkill').style.setProperty('--cd', v);
    $('btnSkill').classList.toggle('ready', cd === 0);
  }
}
function renderSubIcons() {
  let evo = '';
  if (P.evo) evo = `<span class="evohud" style="--c:${P.evo.look.aura}">${evoName(P.evo, P.evoS)}<small>${EVO_ROMAN[P.evoS]}</small></span>`;
  else if (evoScores().some(v => v > 0)) { const ev = EVOS[P.cls.id][evoLead()]; evo = `<span class="evohud pre" style="--c:${ev.look.aura}">進化→${ev.names[0]}</span>`; }
  const aff = `<span class="affhud">得意 ${P.aff.map(badge).join('')}</span>`;
  $('subIcons').innerHTML = evo + aff + P.subs.map(s => {
    const k = SUBS[s.id].dtype;
    return `<span class="si${isAff(k) ? ' aff' : ''}" style="--c:${DT[k].c}" title="${SUBS[s.id].name}">${DT[k].k}<small>${s.lv}</small></span>`;
  }).join('');
}
function markBag() { if (P) $('bagDot').hidden = !P.bag.some(it => it.isNew); }

// ---------- レベルアップ ----------
let luChoices = [], luReady = false;
function rollChoices() {
  const opts = [];
  for (const u of UPGRADES) if ((P.upN[u.id] || 0) < u.max) opts.push({ type: 'up', u, w: u.aff ? 1.3 : 1 });
  for (const s of P.subs) if (s.lv < SUB_LV_MAX) opts.push({ type: 'sub', id: s.id, w: 2.4 });
  if (P.subs.length < SUB_MAX) {
    for (const id in SUBS) if (!P.subs.some(s => s.id === id)) opts.push({ type: 'sub', id, w: isAff(SUBS[id].dtype) ? 1.5 : 0.7 });
  }
  const n = P.mastery >= 4 ? 4 : 3, out = [];
  while (out.length < n && opts.length) { const o = wpick(opts); out.push(o); opts.splice(opts.indexOf(o), 1); }
  if (!out.length) out.push({ type: 'heal' });
  return out;
}
function card(i, icon, name, sub, desc, tag, o) {
  const k = P.evo ? -1 : evoPathOf(o), ev = k >= 0 ? EVOS[P.cls.id][k] : null;
  const et = ev ? `<span class="etag" style="--c:${ev.look.aura}">進化の道：${ev.names[0]}</span>` : '';
  return `<button class="card" data-i="${i}">${tag ? `<em class="tag">${tag}</em>` : ''}
    <div class="ch">${icon}<div><b>${name}</b><small>${sub}</small></div></div><p>${desc}</p>${et}<kbd>${i + 1}</kbd></button>`;
}
function choiceHtml(o, i) {
  if (o.type === 'up') {
    const u = o.u, n = P.upN[u.id] || 0;
    const desc = u.aff ? `${P.aff.map(k => DT[k].name).join('・')}の与ダメージ +15%` : u.desc;
    return card(i, `<span class="ic">${u.icon}</span>`, u.name, `能力の強化　${n}/${u.max}`, desc, u.aff ? '得意' : '', o);
  }
  if (o.type === 'sub') {
    const d = SUBS[o.id], s = P.subs.find(x => x.id === o.id), lv = s ? s.lv : 0, k = d.dtype;
    const sub = `${DT[k].name}属性のサブ武器　${lv ? `Lv${lv} → Lv${lv + 1}` : '新しく覚える'}`;
    return card(i, `<span class="ic" style="--c:${DT[k].c}">${DT[k].k}</span>`, d.name, sub, d.lvText[lv], isAff(k) ? '得意' : '', o);
  }
  return card(i, '<span class="ic">癒</span>', '休息', 'これ以上強化できない', 'HPを全回復する', '', o);
}
let luLvNow = 1;
function openLevelUp() {
  S.mode = 'levelup'; S.pending--;
  KEYS.clear(); JOY.on = false;
  luChoices = rollChoices();
  luLvNow = P.lv - S.pending;
  $('luLv').textContent = `Lv ${luLvNow}`;
  $('luEvo').innerHTML = evoMeterHtml();
  $('luCards').innerHTML = luChoices.map(choiceHtml).join('');
  $('levelup').hidden = false;
  luReady = false;
  setTimeout(() => { luReady = true; }, 280);
}
function choose(i) {
  if (!luReady || S.mode !== 'levelup') return;
  const o = luChoices[i];
  if (!o) return;
  applyChoice(o);
  $('levelup').hidden = true;
  renderSubIcons();
  if (canEvolve(luLvNow)) { openEvolve(evolve()); return; }
  if (S.pending > 0) openLevelUp(); else S.mode = 'play';
}

// ---------- 進化 ----------
let evoReady = false;
function openEvolve(ev) {
  S.mode = 'evolve'; KEYS.clear(); JOY.on = false;
  const L = EVOS[P.cls.id], sc = evoScores(), s = P.evoS;
  $('evoKick').textContent = `Lv${EVO_LVS[s - 1]}　進化 ${EVO_ROMAN[s]}${s === EVO_MAX ? '・最終段階' : ''}`;
  $('evoTitle').textContent = evoName(ev, s);
  $('evoTitle').style.color = ev.look.aura;
  $('evoDesc').textContent = s === 1 ? `${P.cls.name}が${evoPathName(ev)}を歩み始めた。${ev.desc}`
    : `${evoName(ev, s - 1)}が、さらなる力に目覚めた。`;
  $('evoGain').innerHTML = evoStageLines(ev, s).map(([t, x]) =>
    `<li${t === '得意' || t === '極み' ? ' class="gainaff"' : ''}><span class="tagl">${t}</span><span>${x}</span></li>`).join('')
    + '<li><span class="tagl">ほかに</span><span>HPが全回復した</span></li>';
  $('evoChain').innerHTML = chainHtml(ev, s, s);
  $('evoPaths').innerHTML = s > 1 ? '' : `<span class="tagl">選んだ道の点数</span>` + L.map((e, i) =>
    `<span class="evp${e === ev ? ' on' : ''}" style="--c:${e.look.aura}">${e.names[0]} <b>${sc[i]}</b></span>`).join('');
  paintHero($('evoFrom'), P.cls.id, 0, s > 1 ? ev : null, s - 1);
  paintHero($('evoTo'), P.cls.id, 0, ev, s);
  $('evolve').style.setProperty('--aura', ev.look.aura);
  $('evolve').hidden = false;
  const rec = SAVE.evos[P.cls.id] = SAVE.evos[P.cls.id] || {};
  if ((rec[ev.id] || 0) < s) { rec[ev.id] = s; writeSave(); }
  sfx('evolve');
  evoReady = false;
  setTimeout(() => { evoReady = true; }, 600);
}
function closeEvolve() {
  if (!evoReady || S.mode !== 'evolve') return;
  $('evolve').hidden = true;
  renderSubIcons();
  const s = P.evoS;
  banner(`進化 ${EVO_ROMAN[s]}`, `${s > 1 ? evoName(P.evo, s - 1) : P.cls.name} → ${evoName(P.evo, s)}`, true);
  if (S.pending > 0) openLevelUp(); else S.mode = 'play';
}

// ---------- 装備（かばん）----------
let bagSel = null, bagFrom = 'play';
let lastTap = { k: null, t: 0 }; // かばんの品のダブルタップ（ダブルクリック）を見分ける
function tile(it, key, label) {
  const up = key.startsWith('bag:') && isUpgrade(it);
  return `<button class="tile${bagSel === key ? ' sel' : ''}" data-k="${key}" style="--r:${RARITY[it.rar].c}">
    <span class="slot">${label || SLOT_NAME[it.slot]}</span><b>${it.name}</b>
    <span class="tmeta">${it.dtype ? badge(it.dtype) : ''}${up ? '<em class="up">▲</em>' : ''}${it.isNew ? '<em class="new">新</em>' : ''}</span></button>`;
}
function itemLines(it) {
  const L = [];
  if (it.slot === 'weapon') {
    L.push(`<li>属性 ${badgeName(it.dtype)}${isAff(it.dtype) ? '<em class="aff">得意</em>' : ''}</li>`);
    L.push(`<li>威力 <b>${it.dmg}</b>　攻撃間隔 <b>${it.cd}秒</b></li>`);
  }
  if (it.slot === 'armor') L.push(`<li>最大HP <b>+${it.hp}</b>　防御 <b>+${it.arm}</b></li>`);
  for (const m of it.mods) L.push(`<li class="mod">${fmtMod(m)}</li>`);
  return L.join('');
}
function renderItemDetail() {
  const box = $('itemDetail');
  if (!bagSel) { box.innerHTML = '<p class="hint">装備やかばんの品を選ぶと、詳しい情報が出る。▲ は今の装備より強そうな品。かばんの品をダブルタップ（ダブルクリック）すると、すぐに装備する。</p>'; return; }
  const [where, k] = bagSel.split(':');
  const it = where === 'eq' ? P[k] : P.bag[+k];
  if (!it) { bagSel = null; renderItemDetail(); return; }
  let cmp = '', btns = '';
  if (where === 'bag') {
    const cur = P[it.slot], d = upRatio(it);
    cmp = `<div class="cmp"><p class="small">いまの${SLOT_NAME[it.slot]}：${cur.name}</p><ul>${itemLines(cur)}</ul>
      <p class="${d >= 0 ? 'pos' : 'neg'}">強さの目安 ${d >= 0 ? '+' : ''}${Math.round(d * 100)}%</p></div>`;
    btns = `<div class="row"><button class="btn primary" id="btnEquip">装備する</button><button class="btn" id="btnSalvage">分解する（経験値 +${salvageXp(it)}）</button></div>`;
  }
  box.innerHTML = `<div class="idet" style="--r:${RARITY[it.rar].c}"><p class="rar">${RARITY[it.rar].name}・${SLOT_NAME[it.slot]}</p>
    <h3>${it.name}</h3><ul>${itemLines(it)}</ul></div>${cmp}${btns}`;
}
function renderStats() {
  const st = P.st, pct = v => Math.round(v * 100) + '%';
  const rows = [
    ['最大HP', st.maxHp], ['防御', `${Math.round(st.armor)}（被ダメ -${pct(st.armor / (st.armor + 25))}）`],
    ['攻撃力', '+' + pct(st.atk)], ['攻撃速度', '+' + pct(st.aspd)], ['会心率', pct(st.crit)],
    ['攻撃範囲', '+' + pct(st.area)], ['移動速度', Math.round(st.spd)], ['HP再生', st.regen.toFixed(1) + '/秒'],
    ['獲得経験値', '+' + pct(st.xp)], ['スキル短縮', pct(st.cdr)], ['与ダメ吸収', pct(st.leech)],
    ['得意属性のダメージ', '×' + st.affMult.toFixed(2)], ['得意属性の経験値', '×' + st.affXp.toFixed(1)],
  ];
  for (const k of DT_KEYS) if (st.dt[k]) rows.push([DT[k].name + 'ダメージ', '+' + pct(st.dt[k])]);
  $('statList').innerHTML = rows.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
}
function renderBag() {
  $('equipSlots').innerHTML = ['weapon', 'armor', 'acc'].map(sl => tile(P[sl], 'eq:' + sl, SLOT_NAME[sl])).join('');
  $('bagGrid').innerHTML = Array.from({ length: BAG_MAX }, (_, i) => (P.bag[i] ? tile(P.bag[i], 'bag:' + i) : '<div class="tile empty"></div>')).join('');
  $('bagCount').textContent = `${P.bag.length} / ${BAG_MAX}`;
  renderItemDetail();
  renderStats();
  renderSalvage();
}
// ---------- 分解（自動・まとめて）----------
const salvName = r => (r < 0 ? 'しない' : r === 0 ? RARITY[0].name : RARITY[r].name + '以下');
let bulkArm = -1;
const bulkList = r => P.bag.filter(it => it.rar <= r && !(SAVE.keepUp && isUpgrade(it)));
function renderSalvage() {
  $('autoSalv').innerHTML = [-1, 0, 1, 2, 3].map(r => {
    const on = SAVE.autoSalv === r;
    return `<button type="button" class="chip${on ? ' on' : ''}" data-auto="${r}" aria-pressed="${on}" style="--r:${r < 0 ? '#b9b0c4' : RARITY[r].c}">${salvName(r)}</button>`;
  }).join('');
  $('keepUp').checked = !!SAVE.keepUp;
  $('bulkNote').textContent = `かばんの中をまとめて分解する（押したあと、もう一度押すと分解${SAVE.keepUp ? '。▲の品は残る' : ''}）`;
  $('bulkSalv').innerHTML = [0, 1, 2, 3, 4].map(r => {
    const L = bulkList(r), n = L.length, xp = L.reduce((a, it) => a + salvageXp(it), 0);
    const lab = bulkArm === r ? `もう一度押すと${n}個を分解（経験値 +${xp}）` : `${r === 4 ? 'すべての品質' : salvName(r)}（${n}個）`;
    return `<button type="button" class="chip${bulkArm === r ? ' arm' : ''}" data-bulk="${r}" style="--r:${RARITY[r].c}"${n ? '' : ' disabled'}>${lab}</button>`;
  }).join('');
}
function bulkSalvage(r) {
  if (bulkArm !== r) { bulkArm = r; renderSalvage(); return; }
  bulkArm = -1;
  const L = bulkList(r);
  if (!L.length) { renderSalvage(); return; }
  const xp = L.reduce((a, it) => a + salvageXp(it), 0);
  P.bag = P.bag.filter(it => !L.includes(it));
  gainXp(xp);
  toast(`${L.length}個をまとめて分解（経験値 +${xp}）`, '#f3c34f');
  sfx('item');
  bagSel = null; renderBag(); markBag();
}
function openBag(from) {
  if (!S || (S.mode !== 'play' && S.mode !== 'paused')) return;
  bagFrom = from; S.mode = 'bag'; KEYS.clear(); JOY.on = false; bagSel = null; bulkArm = -1; lastTap.k = null;
  $('pause').hidden = true;
  renderBag();
  $('bag').hidden = false;
  for (const it of P.bag) it.isNew = false;
  markBag();
}
function closeBag() {
  $('bag').hidden = true;
  S.mode = 'play';
  if (bagFrom === 'paused') openPause();
}
function equipSel() {
  const i = +bagSel.split(':')[1], it = P.bag[i], cur = P[it.slot];
  P[it.slot] = it; P.bag[i] = cur;
  recalc();
  bagSel = 'eq:' + it.slot;
  renderBag(); sfx('item');
}
function salvageSel() {
  const i = +bagSel.split(':')[1], it = P.bag.splice(i, 1)[0], xp = salvageXp(it);
  gainXp(xp);
  toast(`${it.name}を分解（経験値 +${xp}）`, RARITY[it.rar].c);
  bagSel = null; renderBag();
}

// ---------- 一時停止 ----------
let giveUpArm = false;
function openPause() {
  if (!S || S.mode !== 'play') return;
  S.mode = 'paused'; KEYS.clear(); JOY.on = false;
  const rate = S.kills ? Math.round(S.affKills / S.kills * 100) : 0;
  $('pauseStats').innerHTML = [
    ['職業', P.evo ? `${evoName(P.evo, P.evoS)}（${P.cls.name}・進化${EVO_ROMAN[P.evoS]}）` : P.cls.name], ['ウェーブ', `${S.floor}`], ['レベル', P.lv], ['撃破', S.kills + '体'],
    ['得意属性でのとどめ', rate + '%'], ['この冒険の熟練度', '+' + S.gain],
  ].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
  $('pauseEvo').innerHTML = evoMeterHtml() + (P.trs.length
    ? `<div class="evometer pausetr"><p class="evohead">進化の特性</p>${P.trs.map(t => `<p class="small">・${evoTrText(t)}</p>`).join('')}</div>` : '');
  $('btnSound').textContent = '効果音：' + (SAVE.sound ? 'オン' : 'オフ');
  $('btnMusic').textContent = 'ボス戦の曲：' + (SAVE.music ? 'オン' : 'オフ');
  giveUpArm = false; $('btnGiveUp').textContent = '冒険をあきらめる';
  $('pause').hidden = false;
}
function resume() { $('pause').hidden = true; S.mode = 'play'; }

// ---------- 力尽きたとき ----------
function onDeath(gaveUp) {
  if (!S || S.mode === 'dead') return;
  S.mode = 'dead';
  for (const m of ['levelup', 'bag', 'pause', 'evolve']) $(m).hidden = true;
  JOY.on = false;
  const frac = S.isBoss && S.bossSpawned ? 0.6 : 0.5 * Math.min(1, S.floorKills / S.quota);
  const partial = Math.round(floorMastery(S.floor) * frac);
  S.gain += partial;
  const id = P.cls.id, before = masteryLevel(id);
  SAVE.mastery[id] = (SAVE.mastery[id] || 0) + S.gain;
  const after = masteryLevel(id);
  const b = SAVE.best[id];
  const rec = !b || S.floor > b.floor || (S.floor === b.floor && S.t > b.time);
  if (rec) SAVE.best[id] = { floor: S.floor, time: Math.round(S.t), lv: P.lv, kills: S.kills };
  writeSave();
  burst(P.x, P.y, P.cls.look.body, 30);
  sfx('dead');
  bgmStop(1.5);
  setTimeout(() => showOver({ before, after, partial, gaveUp, rec }), gaveUp ? 150 : 1100);
}
function showOver(o) {
  const rate = S.kills ? Math.round(S.affKills / S.kills * 100) : 0;
  $('overTitle').textContent = o.gaveUp ? '地上へ引き返した' : '力尽きた…';
  $('overSub').textContent = `${P.evo ? `${evoName(P.evo, P.evoS)}（${P.cls.name}）` : P.cls.name}・ウェーブ ${S.floor}・${S.theme.name}`;
  $('overStats').innerHTML = [
    ['到達', `ウェーブ ${S.floor}`], ['生存時間', fmtTime(S.t)], ['レベル', P.lv],
    ['撃破', S.kills + '体'], ['得意属性でのとどめ', rate + '%'], ['ボス撃破', S.bossKills + '体'],
    ['進化', P.evo ? `${evoName(P.evo, P.evoS)}（${EVO_ROMAN[P.evoS]}）` : `まだ（Lv${EVO_LVS[0]}で進化）`],
  ].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('') + (o.rec ? '<p class="rec">この職業の最高記録を更新！</p>' : '');
  const m = o.after, up = m.lv > o.before.lv;
  const perks = MASTERY_PERKS.filter(p => p.lv > o.before.lv && p.lv <= m.lv);
  $('overMastery').innerHTML = `
    <h3>${P.cls.name}の熟練度 <b>+${S.gain}</b></h3>
    <p class="small">内訳：ウェーブの突破 +${S.gainFloors}・ボス撃破 +${S.gainBoss}・倒れたウェーブの進み具合 +${o.partial}</p>
    <div class="mbar"><i style="width:${m.need ? m.pts / m.need * 100 : 100}%"></i><span>Lv ${m.lv}　${m.need ? `${m.pts} / ${m.need}` : '最大'}</span></div>
    ${up ? `<p class="mup">熟練度レベルアップ！ Lv${o.before.lv} → Lv${m.lv}</p>` : ''}
    ${perks.length ? `<ul class="perks">${perks.map(p => `<li class="got"><span>Lv${p.lv}</span>${p.text}</li>`).join('')}</ul>` : ''}`;
  showScreen('over');
}

// ---------- 入力 ----------
function readInput() {
  let x = 0, y = 0;
  if (KEYS.has('KeyA') || KEYS.has('ArrowLeft')) x -= 1;
  if (KEYS.has('KeyD') || KEYS.has('ArrowRight')) x += 1;
  if (KEYS.has('KeyW') || KEYS.has('ArrowUp')) y -= 1;
  if (KEYS.has('KeyS') || KEYS.has('ArrowDown')) y += 1;
  if (x || y) { const m = Math.hypot(x, y); x /= m; y /= m; }
  if (JOY.on) {
    const dx = JOY.x - JOY.ox, dy = JOY.y - JOY.oy, m = Math.hypot(dx, dy);
    if (m > 8) { const k = Math.min(1, m / 55); x = dx / m * k; y = dy / m * k; }
  }
  INPUT.x = x; INPUT.y = y;
}
addEventListener('keydown', e => {
  if (!S) return;
  const k = e.key;
  if (S.mode === 'levelup') { if (k >= '1' && k <= '4') choose(+k - 1); return; }
  if (S.mode === 'evolve') { if (k === 'Enter' || k === ' ') { e.preventDefault(); closeEvolve(); } return; }
  if (S.mode === 'play' && (k === ' ' || e.code === 'KeyK' || e.code === 'KeyJ')) { e.preventDefault(); useSkill(); return; }
  if (k === 'Escape' || e.code === 'KeyP') {
    if (S.mode === 'play') openPause(); else if (S.mode === 'paused') resume(); else if (S.mode === 'bag') closeBag();
    return;
  }
  if (e.code === 'KeyE' || e.code === 'KeyI' || k === 'Tab') {
    if (S.mode === 'play') { e.preventDefault(); openBag('play'); } else if (S.mode === 'bag') { e.preventDefault(); closeBag(); }
    return;
  }
  KEYS.add(e.code);
  if (S.mode === 'play' && e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => KEYS.delete(e.code));
addEventListener('blur', () => { KEYS.clear(); JOY.on = false; if (S && S.mode === 'play') openPause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && S && S.mode === 'play') openPause(); });
cv.addEventListener('pointerdown', e => {
  if (!S || S.mode !== 'play' || JOY.on) return;
  JOY.on = true; JOY.id = e.pointerId; JOY.ox = JOY.x = e.clientX; JOY.oy = JOY.y = e.clientY;
  try { cv.setPointerCapture(e.pointerId); } catch (_) { /* 無視 */ }
});
cv.addEventListener('pointermove', e => {
  if (!JOY.on || e.pointerId !== JOY.id) return;
  JOY.x = e.clientX; JOY.y = e.clientY;
  const dx = JOY.x - JOY.ox, dy = JOY.y - JOY.oy, m = Math.hypot(dx, dy);
  if (m > 70) { JOY.ox = JOY.x - dx / m * 70; JOY.oy = JOY.y - dy / m * 70; }
});
const joyEnd = e => { if (e.pointerId === JOY.id) JOY.on = false; };
cv.addEventListener('pointerup', joyEnd);
cv.addEventListener('pointercancel', joyEnd);

// ---------- メインループ ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (S) {
    if (S.mode === 'play') {
      readInput();
      update(dt);
      if (S.mode === 'play' && S.pending > 0) openLevelUp();
    } else if (S.mode === 'dead') updateFx(dt);
    if (S.mode !== 'title') draw();
    if (P && S.mode !== 'title' && !$('hud').hidden) updateHUD();
    if (S.mode === 'title') Gallery.draw(now / 1000);
    if (S.mode === 'evolve' && P && P.evo) paintHero($('evoTo'), P.cls.id, now / 1000, P.evo, P.evoS);
  }
  bgmTick();
  requestAnimationFrame(frame);
}

// ---------- ボタン ----------
function init() {
  resize();
  addEventListener('resize', resize);
  initDemo();
  Gallery.heroes();
  showScreen('title');

  $('btnStart').onclick = () => { unlockAudio(); renderSelect(); showScreen('select'); };
  $('selBack').onclick = () => showScreen('title');
  $('classGrid').onclick = e => {
    const b = e.target.closest('.ccard');
    if (!b) return;
    selCls = b.dataset.id;
    renderSelect();
  };
  $('btnGo').onclick = () => startGame(selCls);
  $('btnPause').onclick = () => openPause();
  $('btnBag').onclick = () => openBag('play');
  $('btnSkill').addEventListener('pointerdown', e => { e.preventDefault(); unlockAudio(); useSkill(); });
  $('btnResume').onclick = resume;
  $('btnOpenBag').onclick = () => openBag('paused');
  $('btnSound').onclick = () => {
    SAVE.sound = !SAVE.sound; writeSave(); unlockAudio();
    $('btnSound').textContent = '効果音：' + (SAVE.sound ? 'オン' : 'オフ');
  };
  $('btnMusic').onclick = () => {
    SAVE.music = !SAVE.music; writeSave(); unlockAudio();
    $('btnMusic').textContent = 'ボス戦の曲：' + (SAVE.music ? 'オン' : 'オフ');
  };
  $('btnGiveUp').onclick = () => {
    if (!giveUpArm) { giveUpArm = true; $('btnGiveUp').textContent = 'もう一度押すと冒険を終える'; return; }
    onDeath(true);
  };
  $('luCards').onclick = e => { const b = e.target.closest('.card'); if (b) choose(+b.dataset.i); };
  $('btnEvoOk').onclick = closeEvolve;
  $('bagClose').onclick = closeBag;
  $('bag').onclick = e => {
    const a = e.target.closest('[data-auto]');
    if (a) { SAVE.autoSalv = +a.dataset.auto; writeSave(); bulkArm = -1; renderSalvage(); return; }
    const bk = e.target.closest('[data-bulk]');
    if (bk) { bulkSalvage(+bk.dataset.bulk); return; }
    if (e.target.closest('.chk')) return;
    if (bulkArm >= 0) { bulkArm = -1; renderSalvage(); }
    const t = e.target.closest('[data-k]');
    if (t) {
      const k = t.dataset.k, now = performance.now();
      // 同じ品を続けて2回押したら、その場で装備する
      if (k.startsWith('bag:') && lastTap.k === k && now - lastTap.t < 450) { lastTap.k = null; bagSel = k; equipSel(); return; }
      lastTap = { k, t: now };
      bagSel = k; renderBag(); return;
    }
    if (e.target.closest('#btnEquip')) equipSel();
    else if (e.target.closest('#btnSalvage')) salvageSel();
  };
  $('keepUp').onchange = () => { SAVE.keepUp = $('keepUp').checked; writeSave(); bulkArm = -1; renderBag(); };
  $('btnRetry').onclick = () => startGame(P.cls.id);
  $('btnToSelect').onclick = () => { bgmStop(0.3); initDemo(); renderSelect(); showScreen('select'); };
  requestAnimationFrame(frame);
}
init();
