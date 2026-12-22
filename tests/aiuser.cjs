'use strict';
// AIユーザ（人格別の自動プレイ）。実際の画面を操作し、戦闘だけ10倍速で進めて計測する。
// node tests/aiuser.cjs <人格> <職業> [ゲーム内の上限分] [画面 幅x高さ] [追加クエリ]
//   人格: afk（放置）/ novice（回避しない初心者）/ casual（近づかれたら離れる）/ expert（予告と弾を避ける）
//   例: node tests/aiuser.cjs casual ranger 25 390x844
// NODE_PATH に playwright-core のあるディレクトリを指定。結果のJSONと画面写真は AIUSER_OUT（既定は一時フォルダ）に保存。
// 初回プレイを再現するため、既定では通常版（gold=normal）を空のセーブで開く。通信は行わない。
const {chromium} = require('playwright-core');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const root = path.join(__dirname, '..');
const [persona = 'casual', cls = 'warrior', maxMin = '25', vp = '390x844', query = 'gold=normal'] = process.argv.slice(2);
const [W, H] = vp.split('x').map(Number);
const out = process.env.AIUSER_OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'aiuser-')), tag = `${persona}-${cls}-${W}`;
const BASE = 'http://aiuser.test/';
// 実セーブとは別のオリジンで、リポジトリのファイルをそのまま配信する。
async function serve(page) {
  await page.route('**/*', route => {
    const u = new URL(route.request().url()), file = path.resolve(root, decodeURIComponent(u.pathname.slice(1)) || 'index.html');
    if (u.hostname !== 'aiuser.test' || !file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.abort();
    return route.fulfill({path: file});
  });
}


(async () => {
  fs.mkdirSync(out, {recursive: true});
  const browser = await chromium.launch({channel: 'chrome', headless: true, args: ['--mute-audio']});
  const ctx = await browser.newContext({viewport: {width: W, height: H}, isMobile: W < 700, hasTouch: W < 700, deviceScaleFactor: 1});
  const page = await ctx.newPage();
  const errors = [], shots = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource|net::/.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)); });
  const shot = async name => { const f = path.join(out, `${tag}-${name}.png`); await page.screenshot({path: f}); shots.push(f); };
  await serve(page);
  const t0 = Date.now();
  await page.goto(BASE + '?mute=1&' + query);
  await page.waitForFunction(() => !document.getElementById('btnStart').disabled, null, {timeout: 60000});
  const loadMs = Date.now() - t0;
  await shot('01-title');
  await page.click('#btnStart'); await page.waitForTimeout(400); await shot('02-home');
  await page.click('#btnDungeon'); await page.waitForTimeout(400);
  await page.click(`.ccard[data-id="${cls}"]`); await page.waitForTimeout(300); await shot('03-select');
  await page.click('#btnGo'); await page.waitForTimeout(600);
  if (await page.evaluate(() => document.getElementById('forgeTrip').open)) {
    await page.evaluate(() => [...document.querySelectorAll('#forgeTrip button')].pop().click());
  }
  await page.waitForFunction(() => S && S.mode === 'play');
  await page.waitForTimeout(1500); await shot('04-first-seconds');

  // ---- ページ内のボット本体 ----
  await page.evaluate(({persona, maxMin}) => {
    const B = window.BOT = {persona, speed: 10, waves: [], lv: [], dmg: [], peak: 0, peakShots: 0, modal: 0, modalN: 0, hits: 0,
      idleNoTarget: 0, playT: 0, offscreenKills: 0, costU: [], costD: [], firstHit: null, firstKill: null, firstLv: null, toasts: 0, maxToasts: 0,
      skillUses: 0, skillReadyIdle: 0, lowHpT: 0, equips: 0, stop: false, maxT: maxMin * 60, dir: 0, dirT: 0};
    const dodge = () => {
      // 反発場：敵・敵弾・予告・壁から離れ、落とし物へ寄る。
      let fx = 0, fy = 0;
      const push = (x, y, R, k) => { const dx = P.x - x, dy = P.y - y, d = Math.hypot(dx, dy) || 1; if (d < R) { const f = k * (1 - d / R) / d; fx += dx * f; fy += dy * f; } };
      for (const e of S.enemies) if (!e.dead) push(e.x, e.y, e.boss ? 300 : 170 + e.r, e.boss ? 3 : 1.4);
      for (const s of S.eshots) { const px = s.x + s.vx * .25, py = s.y + s.vy * .25; push(px, py, 90, 3); push(s.x, s.y, 70, 2); }
      for (const h of S.hz) {
        if (h.k === 'line') { const vx = h.x2 - h.x, vy = h.y2 - h.y, L = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((P.x - h.x) * vx + (P.y - h.y) * vy) / L)); push(h.x + vx * t, h.y + vy * t, h.w / 2 + 60, 6); }
        else push(h.x, h.y, h.r + 50, 6);
      }
      push(0, P.y, 160, 2); push(2200, P.y, 160, 2); push(P.x, 0, 160, 2); push(P.x, 2200, 160, 2);
      if (S.seal) { fx += (S.seal.x - P.x) / 300; fy += (S.seal.y - P.y) / 300; }
      for (const p of S.pickups) { const d = Math.hypot(p.x - P.x, p.y - P.y); if (d < 260 && d > 1) { fx += (p.x - P.x) / d * .35; fy += (p.y - P.y) / d * .35; } }
      // 軽い周回で囲まれにくくする
      fx += -fy * .25; fy += fx * .25;
      const m = Math.hypot(fx, fy);
      if (m < .05) { INPUT.x = 0; INPUT.y = 0; } else { INPUT.x = fx / m; INPUT.y = fy / m; }
    };
    const policy = {
      afk() { INPUT.x = INPUT.y = 0; },
      novice() {
        // 数秒ごとに適当な向きへ歩き、ときどき立ち止まる。回避はしない。
        if ((B.dirT -= 1 / 30) <= 0) { B.dirT = 1 + Math.random() * 2.5; B.dir = Math.random() < .3 ? null : Math.random() * Math.PI * 2; }
        if (B.dir == null) INPUT.x = INPUT.y = 0; else { INPUT.x = Math.cos(B.dir); INPUT.y = Math.sin(B.dir); }
        if (P.skillT <= 0 && Math.random() < .004) { if (useSkill()) B.skillUses++; }
      },
      casual() {
        // 近づかれたら離れるだけ。予告は半分しか見ていない。
        const e = nearest(P.x, P.y, 130);
        if (e) { const d = Math.hypot(P.x - e.x, P.y - e.y) || 1; INPUT.x = (P.x - e.x) / d; INPUT.y = (P.y - e.y) / d; } else INPUT.x = INPUT.y = 0;
        for (const h of S.hz) if (h.k !== 'line' && Math.hypot(h.x - P.x, h.y - P.y) < h.r + 20 && (h.t > .45 || h.k === 'pool')) { const d = Math.hypot(P.x - h.x, P.y - h.y) || 1; INPUT.x = (P.x - h.x) / d; INPUT.y = (P.y - h.y) / d; }
        if (P.skillT <= 0 && enemiesInView().length >= 6 && Math.random() < .08) { if (useSkill()) B.skillUses++; }
      },
      expert() { dodge(); if (P.skillT <= 0 && enemiesInView().length >= 3) { if (useSkill()) B.skillUses++; } }
    };
    readInput = () => {};
    const realUpdate = update, realHurt = hurtPlayer, realKill = kill, realDraw = draw;
    hurtPlayer = d => { const hp = P.hp; realHurt(d); if (P.hp < hp) { B.hits++; B.dmg.push([+S.t.toFixed(1), S.floor, Math.round(hp - P.hp), S.boss ? 'boss' : 'wave']); if (B.firstHit == null) B.firstHit = +S.t.toFixed(1); } };
    kill = (e, ty) => { const was = e.dead; realKill(e, ty); if (!was && B.firstKill == null) B.firstKill = +S.t.toFixed(1); if (!was && (Math.abs(e.x - P.x) > S.viewW / 2 + 20 || Math.abs(e.y - P.y) > S.viewH / 2 + 20)) B.offscreenKills++; };
    draw = () => { const t = performance.now(); realDraw(); if (S.mode === 'play') B.costD.push([S.enemies.length, performance.now() - t]); };
    let wave = null;
    update = dt => {
      const step = 1 / 30;
      if (S.chest && !S.chest.done) { realUpdate(dt); return; }
      for (let k = 0; k < B.speed; k++) {
        if (S.mode !== 'play' || S.pending > 0 || (S.chest && !S.chest.done) || B.stop) break;
        if (!wave || wave.f !== S.floor) { wave = {f: S.floor, t: +S.t.toFixed(1), lv: P.lv, hp0: Math.round(P.hp / P.st.maxHp * 100), minHp: 100, boss: S.isBoss, peak: 0}; B.waves.push(wave); }
        policy[B.persona]();
        const t = performance.now();
        realUpdate(step);
        if (k === 0) B.costU.push([S.enemies.length, performance.now() - t]);
        B.playT += step;
        wave.dur = +(S.t - wave.t).toFixed(1); wave.peak = Math.max(wave.peak, S.enemies.length);
        const hp = P.hp / P.st.maxHp * 100; if (hp < wave.minHp) wave.minHp = Math.round(hp); if (hp < 30) B.lowHpT += step;
        B.peak = Math.max(B.peak, S.enemies.length); B.peakShots = Math.max(B.peakShots, S.eshots.length);
        if (P.skillT <= 0) B.skillReadyIdle += step;
        if (!nearest(P.x, P.y, 600) && S.breakT <= 0) B.idleNoTarget += step;
        B.maxToasts = Math.max(B.maxToasts, document.getElementById('toasts').children.length);
        if (S.t > B.maxT) B.stop = true;
      }
    };
  }, {persona, maxMin: Number(maxMin)});

  // ---- UIの割り込みを実際のボタンで処理 ----
  const vis = sel => page.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return !e.hidden && !e.disabled && r.width > 0 && getComputedStyle(e).visibility !== 'hidden'; }, sel);
  const click = sel => page.evaluate(s => document.querySelector(s).click(), sel);
  let lastShotWave = 0, luShots = 0, bossShot = 0, chestShot = 0, modalStart = 0, done = null, stuck = 0, lastT = -1;
  const deadline = Date.now() + 14 * 60 * 1000;
  while (Date.now() < deadline) {
    const st = await page.evaluate(() => ({mode: S.mode, t: S.t, f: S.floor, lv: P.lv, pending: S.pending, chest: !!(S.chest && !S.chest.done), boss: !!S.boss, n: S.enemies.length, stop: BOT.stop,
      gate: document.getElementById('gateDialog').open, clue: document.getElementById('clueDialog').open, over: !document.getElementById('over').hidden, bagNew: P.bag.length}));
    if (process.env.BOT_LOG && Date.now() - (global.lastLog || 0) > 4000) { global.lastLog = Date.now(); console.error(JSON.stringify(st)); }
    if (st.over || st.stop) { done = st; break; }
    if (st.mode === 'paused') { errors.push('unexpected pause at W' + st.f); await page.evaluate(() => resume()); continue; }
    if (st.mode === 'levelup') {
      if (!modalStart) modalStart = Date.now();
      await page.waitForTimeout(300);
      if (luShots < 2) { luShots++; await shot('05-levelup' + luShots); }
      const pickIdx = await page.evaluate(persona => {
        if (BOT.firstLv == null) BOT.firstLv = +S.t.toFixed(1);
        BOT.lv.push([+S.t.toFixed(1), P.lv, luChoices.length]);
        if (persona === 'afk' || persona === 'novice') return persona === 'afk' ? 0 : Math.floor(Math.random() * luChoices.length);
        const score = o => o.type === 'sub' ? (isAff(SUBS[o.id].dtype) ? 5 : 1.5) : o.type === 'up' ? (['might', 'vital', 'affin', 'guard', 'haste', 'leech'].includes(o.u.id) ? 4 : 2) : 0;
        let best = 0; luChoices.forEach((o, i) => { if (score(o) > score(luChoices[best])) best = i; });
        return best;
      }, persona);
      await page.evaluate(i => document.querySelectorAll('#luCards .card')[i].click(), pickIdx);
      await page.waitForFunction(() => !document.getElementById('luConfirm').disabled, null, {timeout: 3000}).catch(() => {});
      await click('#luConfirm');
      await page.evaluate(ms => { BOT.modal += ms; BOT.modalN++; }, 0);
      continue;
    }
    if (st.mode === 'evolve') { await page.waitForTimeout(700); if (luShots < 4) { luShots++; await shot('06-evolve' + st.lv); } await click('#btnEvoOk'); continue; }
    if (st.gate) { await shot('09-gate-w' + st.f); if (await vis('#gateNext')) await click('#gateNext'); else await click('#gateReturn'); await page.waitForTimeout(300); continue; }
    if (st.clue) { await shot('09-clue'); await click('#clueContinue'); continue; }
    if (st.chest) {
      await page.waitForTimeout(450);
      if (chestShot < 3) { chestShot++; await shot('07-chest' + chestShot); }
      for (const [sel, target] of [['[data-wave-action="all"]'], ['[data-wave-action="finish"]'], ['#chestContinue'], ['#chestTap', '#chestLatch'], ['[data-wave-action="open"]']]) {
        if (await vis(sel)) { await click(target || sel); break; }
      }
      await page.waitForTimeout(250);
      if (++stuck > 60) { // 画面操作で進めない場合は記録して内部関数で進める
        errors.push('chest UI stuck at W' + st.f); stuck = 0;
        await page.evaluate(() => { if (S.chest.opened === false) Treasure.open(S.chest); if (Treasure.ready(S.chest)) Treasure.advance(S.chest); });
      }
      continue;
    }
    stuck = 0;
    if (st.boss && bossShot < 3 && st.f >= 5 * (bossShot + 1)) { bossShot++; await page.evaluate(() => { BOT.speed = 1; }); await page.waitForTimeout(900); await shot('08-boss-w' + st.f); await page.evaluate(() => { BOT.speed = 10; }); }
    if (st.f !== lastShotWave && [1, 3, 8, 14, 22, 36, 51, 76].includes(st.f)) { lastShotWave = st.f; await page.waitForTimeout(350); await shot('10-wave' + String(st.f).padStart(3, '0')); }
    // 慣れた人だけ、合間に強い装備へ替える（実プレイではかばん画面を使う操作）
    if ((persona === 'expert' || persona === 'casual') && st.bagNew) {
      await page.evaluate(() => { for (let n = 0; n < 4; n++) { const i = P.bag.findIndex(isUpgrade); if (i < 0) break; const s = P.bag[i].slot; [P.bag[i], P[s]] = [P[s], P.bag[i]]; recalc(); BOT.equips++; } });
    }
    await page.waitForTimeout(120);
  }
  // 一時停止画面の確認（生存中のみ）
  if (done && !done.over) {
    await page.evaluate(() => { BOT.stop = false; BOT.speed = 0; });
    await shot('11-battle-end');
    await page.evaluate(() => openPause()); await page.waitForTimeout(300); await shot('12-pause');
    await page.evaluate(() => { resume(); openBag('play'); }); await page.waitForTimeout(300); await shot('13-bag');
  } else { await page.waitForTimeout(1500); await shot('12-result'); }

  const r = await page.evaluate(() => {
    const B = BOT, pct = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s.length ? +s[Math.floor((s.length - 1) * p)].toFixed(2) : 0; };
    const busy = B.costU.filter(c => c[0] >= 150).map(c => c[1]), busyD = B.costD.filter(c => c[0] >= 150).map(c => c[1]);
    const gaps = B.lv.map((x, i) => i ? +(x[0] - B.lv[i - 1][0]).toFixed(1) : x[0]);
    return {mode: S.mode, wave: S.floor, time: +S.t.toFixed(0), lv: P.lv, kills: S.kills, hp: Math.round(P.hp), maxHp: P.st.maxHp, evo: P.evo && P.evo.id, evoS: P.evoS, gold: SAVE.gold,
      firstKill: B.firstKill, firstHit: B.firstHit, firstLv: B.firstLv, hits: B.hits, peakEnemies: B.peak, peakShots: B.peakShots, offscreenKills: B.offscreenKills,
      idleNoTargetPct: +(B.idleNoTarget / B.playT * 100).toFixed(1), skillUses: B.skillUses, skillReadyIdlePct: +(B.skillReadyIdle / B.playT * 100).toFixed(1), lowHpPct: +(B.lowHpT / B.playT * 100).toFixed(1),
      levelUps: B.lv.length, lvGapFirst10: gaps.slice(0, 10), lvPerMin: +(B.lv.length / (B.playT / 60)).toFixed(2), equips: B.equips, maxToasts: B.maxToasts,
      updMs: {p50: pct(B.costU.map(c => c[1]), .5), p95: pct(B.costU.map(c => c[1]), .95), busyP95: pct(busy, .95), n: busy.length},
      drawMs: {p50: pct(B.costD.map(c => c[1]), .5), p95: pct(B.costD.map(c => c[1]), .95), busyP95: pct(busyD, .95), max: pct(B.costD.map(c => c[1]), 1)},
      waves: B.waves.map(w => [w.f, w.dur, w.lv, w.minHp, w.peak].join('/')).join(' '),
      lastHits: B.dmg.slice(-8), bigHits: B.dmg.filter(d => d[2] >= P.st.maxHp * .3).length};
  });
  r.persona = persona; r.cls = cls; r.viewport = vp; r.loadMs = loadMs; r.errors = [...new Set(errors)].slice(0, 12); r.realSec = Math.round((Date.now() - t0) / 1000);
  fs.writeFileSync(path.join(out, tag + '.json'), JSON.stringify(r, null, 1));
  r.out = out;
  console.log(JSON.stringify(r));
  await browser.close();
})().catch(e => { console.error('BOT FAILED', e); process.exit(1); });
