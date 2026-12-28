'use strict';
/* =========================================================
   終わりなき深淵 — ゲームの中身（状態・戦闘・敵・成長）
   ========================================================= */

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const d2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;
function angDiff(a, b) {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return Math.abs(d);
}
function wpick(list) {
  let s = 0;
  for (const o of list) s += o.w;
  let r = Math.random() * s;
  for (const o of list) { r -= o.w; if (r <= 0) return o; }
  return list[list.length - 1];
}
function segDist(ax, ay, bx, by, px, py) {
  const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy || 1;
  const t = clamp(((px - ax) * vx + (py - ay) * vy) / L, 0, 1);
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

const ROOM = 2200;
const ENEMY_CAP = 220;
let UID = 0;

let S = null; // 進行中の状態
let P = null; // プレイヤー

function freshState(mode) {
  return {
    mode, t: 0, floor: 1, floorT: 0, kills: 0, floorKills: 0, affKills: 0, quota: 0,
    affinity:{}, affLabelAt:-1, wardUntil:0,
    isBoss: false, boss: null, bossSpawned: false, breakT: 0, breakMax: 1, flash: 0,
    chestQueue: [], chestLog: [], chestRound: null, chestGold: 0, packed: 0,
    enemies: [], shots: [], eshots: [], zones: [], fx: [], texts: [], parts: [], pickups: [], minions: [], allies: [], shadows: [], decor: [], hz: [], bossSeen: [],
    theme: THEMES[0], cam: { x: ROOM / 2, y: ROOM / 2 }, shake: 0, spawnT: 1, pending: 0,
    relicDrops: [], reward: null, gain: 0, gainFloors: 0, gainBoss: 0, bossKills: 0, viewW: 900, viewH: 700,
  };
}

// ---------- 熟練度 ----------
function masteryLevel(id,save=SAVE) {
  let pts = save.mastery?.[id] || 0, lv = 1;
  while (lv < MASTERY_MAX && pts >= masteryNeed(lv)) { pts -= masteryNeed(lv); lv++; }
  return { lv, pts, need: lv < MASTERY_MAX ? masteryNeed(lv) : 0 };
}
// ポイントと支給済みの節目を所持金と同じセーブに記録。旧セーブの超過分も対象。
function grantMastery(save,id,gain) {
  const before=masteryLevel(id,save);
  save.mastery[id]=Math.min(Number.MAX_SAFE_INTEGER,(save.mastery[id]||0)+gain);
  const after=masteryLevel(id,save);
  const paid=save.masteryPaid??={};
  let gold=0;
  for(let lv=(paid[id]||10)+1;lv<=after.lv;lv++)gold+=masteryGold(lv);
  if(gold){
    paid[id]=after.lv;
    save.gold+=gold;
  }
  return {before,after,gold};
}
const masteredJobs=()=>CLASSES.filter(c=>masteryLevel(c.id).lv===MASTERY_MAX).length;
const bagCapacity=()=>Town.capacity()+Math.floor(P.mastery/40);

function partialMastery(){
  if(S.cleared===S.floor)return 0;
  const frac=S.isBoss&&S.bossSpawned ? .6 : .5*Descent.progress()/S.quota;
  return Math.round(floorMastery(S.floor)*frac);
}
// 受取額は実際の精算と同じ式で計算。確認や取り消しではセーブに触れない。
function returnPlan(){
  const success=Journey.atGate(), id=P.cls.id;
  const copy={mastery:{...SAVE.mastery},masteryPaid:{...SAVE.masteryPaid},gold:0};
  const mastery=grantMastery(copy,id,S.gain+partialMastery()).gold;
  const items=Training.saleItems(!success);
  const sale=items.reduce((sum,it)=>sum+Training.salePrice(it),0);
  const bonus=success?Journey.returnBonus():0;
  const boxes=S.packed+S.chestQueue.length+Number(S.chest?.opened===false&&!S.chest.packed);
  return {success,boxes,mastery,bonus,sale,count:items.length,total:S.bounty+S.chestGold+mastery+bonus+sale};
}

// ---------- 装備 ----------
function modPool(cls, dtype) {
  return Object.keys(MODS).filter(k => {
    if (k === 'summon') return cls.id === 'summoner';
    if (k.startsWith('dt_')) { const t = k.slice(3); return cls.aff.includes(t) || t === dtype; }
    return true;
  });
}
function rollMod(s, F, rar, roll = rand(...MODS[s].r)) {
  const m = MODS[s];
  let v = roll * (1 + 0.15 * rar);
  if (m.pct) return Math.round(v * 100) / 100;
  if (s === 'summon') return 1;
  v *= 1 + 0.08 * (F - 1);
  return m.dec ? Math.round(v * 10) / 10 : Math.max(1, Math.round(v));
}
function addMods(it, n, cls, F) {
  const pool = modPool(cls, it.dtype).filter(k => !it.mods.some(m => m.s === k));
  for (let i = 0; i < n && pool.length; i++) {
    const s = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    it.mods.push({ s, v: rollMod(s, F, it.rar) });
  }
}
// 宝箱・通常ドロップと神鋳の下限計算で、抽選幅と整数丸めを共有する。
const WEAPON_ROLL_MAX = 1.1;
function dropWeaponDamage(cls, F, rar, roll = rand(0.9, WEAPON_ROLL_MAX)) {
  return Math.max(1, Math.round(cls.start.weapon.dmg * (1 + 0.14 * (F - 1)) * RARITY[rar].mult * roll));
}
const legendWeaponMax = (cls, F) => dropWeaponDamage(cls, F, 4, WEAPON_ROLL_MAX);
function makeItem(slot, F, rar, cls, forcedType) {
  const R = RARITY[rar];
  const it = { uid: ++UID, slot, rar, mods: [], fl: F };
  if (slot === 'weapon') {
    const w = cls.start.weapon;
    it.dtype = forcedType || (Math.random() < 0.55 ? pick(cls.aff) : pick(DT_KEYS));
    it.dmg = dropWeaponDamage(cls, F, rar);
    it.cd = Math.round(w.cd * rand(0.9, 1.08) * 100) / 100;
    it.name = DT_PREFIX[it.dtype] + cls.wkind;
  } else if (slot === 'armor') {
    it.hp = Math.round((8 + 5 * F) * R.mult * rand(0.85, 1.15));
    it.arm = Math.round((1 + F * 0.35) * R.mult * rand(0.8, 1.2));
    it.name = pick(ARMOR_NAMES);
  } else {
    it.name = pick(ACC_PRE) + pick(ACC_NAMES);
  }
  addMods(it, R.mods + (slot === 'acc' ? 1 : 0), cls, F);
  return it;
}
function startItems(cls, mlv, carried) {
  const s = carried ? Forge.outfit(cls,carried) : cls.start, rar = mlv >= 5 ? 2 : 0;
  const w = { uid: ++UID, slot: 'weapon', rar, name: s.weapon.name, dtype: s.weapon.dtype, dmg: s.weapon.dmg, cd: s.weapon.cd, mods: [], fl: 1 };
  const a = { uid: ++UID, slot: 'armor', rar, name: s.armor.name, hp: s.armor.hp, arm: s.armor.arm, mods: [], fl: 1 };
  const c = { uid: ++UID, slot: 'acc', starter:true, rar: Math.max(1, rar), name: s.acc.name, mods: s.acc.mods.map(m => ({ ...m })), fl: 1 };
  for(const it of [w,a]){
    it.starter=true;
    if(s[it.slot].forged)Object.assign(it,s[it.slot]);
  }
  if (rar) { addMods(w, 2, cls, 1); addMods(a, 2, cls, 1); addMods(c, 1, cls, 1); }
  return [w, a, c];
}
function rollRarity(min = 0, F = S.floor) {
  const w = [Math.max(14, 62 - F * 3), 25, 9 + F, 3 + F * 0.6, 0.8 + F * 0.25];
  let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0;
  for (; i < w.length - 1; i++) { r -= w[i]; if (r <= 0) break; }
  return Math.max(min, i);
}
function dropItem(x, y, rar) {
  if (rar >= 2 && !S.boss) sfx('rare', rar);
  const slot = pick(['weapon', 'weapon', 'armor', 'acc']);
  S.pickups.push({ type: 'item', item: makeItem(slot, S.floor, rar, P.cls), x, y, t: 0 });
}
const salvageXp = it => it.issued ? 0 : Math.round(4 * Math.pow(it.rar + 1, 1.5) * (1 + 0.15 * ((it.fl || 1) - 1)));
function modScore(m, it) {
  const d = MODS[m.s];
  if (!d) return 0.5;
  // 拾った武器のHP・防御・再生は威力と同様に深度で伸びる。
  // W1の値で割ると深い階層で二重に加点されるため、入手時の抽選上限を使う。
  if (it.slot === 'weapon' && !it.forged && !d.pct && m.s !== 'summon') {
    const max = rollMod(m.s, it.fl, it.rar, d.r[1]);
    return m.v / max * (1 + 0.15 * it.rar);
  }
  return m.v / d.r[1];
}
function itemPower(it) {
  const ms = it.mods.reduce((a, m) => a + modScore(m, it), 0);
  if (it.slot === 'weapon') return it.dmg / it.cd * (isAff(it.dtype) ? P.st.affMult : 1) * (1 + 0.08 * ms);
  if (it.slot === 'armor') return (it.hp + it.arm * 6) * (1 + 0.08 * ms);
  return ms;
}
// 今の装備と比べた強さの目安（+0.1 なら1割強そう）
function upRatio(it) {
  const pc = itemPower(P[it.slot]);
  return (itemPower(it) - pc) / Math.max(0.01, pc);
}
const isUpgrade = it => upRatio(it) > 0.02;
function upPercent(it) {
  const pct = Math.round(upRatio(it) * 100);
  return (pct > 0 ? '+' : '') + pct + '%';
}

// ---------- 新しい冒険 ----------
// 無限編も通常編と同じ初期状態。選んだ系統は最初の進化で適用する。
function newRun(clsId, trial=null, carried=null) {
  const cls = CLS[clsId];
  const mlv = masteryLevel(clsId).lv;
  S = freshState('play');
  const guildOpen=typeof Guild!=='undefined'&&Guild.enabled;
  S.festival=guildOpen&&trial?.festival||null;
  S.practice=guildOpen&&trial?.practice||null;
  S.realm=Abyss.destination(trial);
  S.trial=S.realm?null:Journey.plan(clsId,trial);
  S.bounty=0; S.firstPrize=0; S.cleared=0;
  const ev=!S.realm && !S.trial && trial?.endless && Journey.endlessForm(clsId,trial.endless);
  S.endless=ev?.id||null;
  S.carried=carried && typeof carried==='object'?carried:null;
  const training=S.practice&&!S.practice.war;
  const [w, a, c] = training?Guild.trainingItems(cls,mlv,S.carried):startItems(cls,mlv,S.carried);
  P = {
    cls, x: ROOM / 2, y: ROOM / 2, r: 14, face: { x: 1, y: 0 }, moving: false, aim: 0, swing: 0,
    lv: 1, xp: 0, need: xpNeed(1), weapon: w, armor: a, acc: c, bag: [],
    up: { atk: 0, aspd: 0, hp: 0, spd: 0, area: 0, crit: 0, cdr: 0, leech: 0, xp: 0, armor: 0, regen: 0, affdmg: 0, skill: 0, summon: 0, ...Training.bonuses(clsId) },
    upN: {}, subs: [], mastery: mlv, skillTier: masteryTier(mlv), revive: mlv >= 7,
    aff: cls.aff.slice(), evo: null, evoI: -1, evoS: 0, evoLast: -1, trs: [],
    atkT: 0.4, skillT: 0, inv: 0, hurt: 0, dash: null, st: null, hp: null,
    stormShots: 0, stormDelay: 0,
  };
  if(guildOpen)Guild.equip(P);
  recalc();
  P.hp = P.st.maxHp;
  if (mlv >= 9) {
    const ids = Object.keys(SUBS).filter(k => cls.aff.includes(SUBS[k].dtype));
    addSub(training?ids[0]:pick(ids));
  }
  startFloor();
}
function xpNeed(lv) {
  // 序盤だけ選択の間隔を広げる。Lv.1で+12、以降は2ずつ減らしLv.7から従来の必要量。
  const opening = Math.max(0, 12 - 2 * (lv - 1));
  return Math.floor(6 + 6 * lv + 0.5 * lv * lv + 0.012 * lv * lv * lv) + opening;
}

// 強化プレビューでは仮の成長値だけを渡し、HPと装備は変更しない。
function calcStats(u) {
  const c = P.cls, m = P.mastery;
  const st = { atk: 0, aspd: 0, area: 0, crit: c.base.crit, xp: 0, cdr: 0, leech: 0, affdmg: 0, summon: 0, regen: c.base.regen, armor: c.base.armor, skill: 0, dt: {} };
  for (const k of DT_KEYS) st.dt[k] = 0;
  let hp = c.base.hp, spd = 0;
  for (const it of [P.weapon, P.armor, P.acc]) {
    if (!it) continue;
    if (it.hp) hp += it.hp;
    if (it.arm) st.armor += it.arm;
    for (const md of it.mods) {
      if (md.s.startsWith('dt_')) st.dt[md.s.slice(3)] += md.v;
      else if (md.s === 'hp') hp += md.v;
      else if (md.s === 'spd') spd += md.v;
      else st[md.s] += md.v;
    }
  }
  const peak = P.evoS >= EVO_MAX;
  if (P.evo) {
    const em = EVO_ST_M[P.evoS];
    for (const [k, v0] of Object.entries(P.evo.st)) {
      const v = k === 'summon' ? v0 : v0 * em;
      if (k === 'hp') hp += v; else if (k === 'spd') spd += v; else st[k] += v;
    }
    if (peak) st.atk += EVO_PEAK.atk;
  }
  const growth=masteryGrowth(m);
  st.atk += u.atk + growth + (m >= 10 ? 0.10 : 0);
  st.skill += (m>=30 ? .05 : 0)+(m>=70 ? .05 : 0);
  if(m>=90)spd+=.03;
  st.aspd += u.aspd; st.area += u.area; st.crit += u.crit;
  st.cdr += u.cdr + (m >= 6 ? 0.15 : 0);
  st.leech += u.leech; st.xp += u.xp + (m >= 2 ? 0.10 : 0);
  st.armor += u.armor; st.regen += u.regen; st.affdmg += u.affdmg; st.skill += u.skill;
  st.summon += u.summon;
  hp += u.hp;
  st.maxHp = Math.round(hp * (1 + growth) * (peak ? 1 + EVO_PEAK.hp : 1) * (1+u.plate) * (1+Math.max(0,P.lv-90)*.005));
  st.spd = c.base.spd * (1 + spd + u.spd);
  st.affMult = (m >= 3 ? AFF_DMG_M : AFF_DMG) + st.affdmg;
  // 小数の加算で60%をわずかに下回る場合も、抽選と再使用時間の両方で上限に揃える。
  st.cdr = cappedCdr(st.cdr);
  st.crit = Math.min(0.75, st.crit);
  return st;
}
// 装備交換などの再計算では現在HPを維持。成長時だけ最大HPの増加分を回復する。
function recalc({healGrowth = false} = {}) {
  const st=calcStats(P.up);
  const old = P.st ? P.st.maxHp : st.maxHp;
  P.st = st;
  if (P.hp != null) {
    const heal = healGrowth ? Math.max(0, st.maxHp - old) : 0;
    P.hp = Math.min(P.hp + heal, st.maxHp);
  }
}
const W = () => P.weapon;
const atkCd = () => P.weapon.cd / (1 + P.st.aspd);
const areaM = () => 1 + P.st.area;
const isAff = t => P.aff.includes(t);
const sk = () => 1 + P.st.skill;

// ---------- ウェーブ ----------
// S.floor はウェーブの番号（敵の強さ・ボス・熟練度はこの番号で決まる）。
// 決められた数を倒すとウェーブ突破：残った敵は退き、落とし物は手元に集まり、少し休んでから次のウェーブが来る。
// 5の倍数のウェーブはボス戦。5ウェーブごとに区域（床の見た目）が変わる。
const WAVE_BREAK = 3, BOSS_BREAK = 4.5; // 突破してから次のウェーブまでの秒数
function startFloor() { // 冒険の最初だけ：部屋を作り、真ん中から始める
  S.enemies = []; S.shots = []; S.eshots = []; S.zones = []; S.pickups = []; S.fx = []; S.parts = []; S.texts = []; S.hz = [];
  const first=1;
  S.theme = Descent.zone(first).theme;
  S.decor = makeDecor();
  P.x = ROOM / 2; P.y = ROOM / 2; P.dash = null;
  S.cam.x = P.x; S.cam.y = P.y;
  for (const m of S.minions) { m.x = P.x; m.y = P.y; m.st = 'idle'; m.tgt = null; }
  beginWave(first);
}
function beginWave(F) {
  for(const stat of Object.values(S.affinity)){
    if(stat.target){stat.charge=AFF_HITS-1;stat.target=null;}
  }
  S.path = null;
  S.chest = null;
  S.chestRound = null;
  if (S.gift && F > S.gift.until) S.gift = null;
  S.floor = F; S.floorT = 0; S.floorKills = 0; S.breakT = 0;
  if(F>1 && S.carried && Forge.attune(P,F))recalc({healGrowth:true});
  if(F>1 && P.guildKit && Guild.enabled)Guild.attune(P,F);
  S.boss = null; S.bossSpawned = false;
  Descent.setup(F);
  const th = S.phase.z.theme;
  if (th.name !== S.theme.name) { S.theme = th; S.decor = makeDecor(); S.flash = 1; } // 新しい区域へ
  if (F % 5 === 1) S.ambientT = 0;
  S.spawnT = 1.2;
  for (let i = 0; i < 6; i++) spawnEnemy();
  banner((S.realm?Abyss.label(S.realm)+' W':S.endless?'無限編 W':S.rank?'試練 '+S.rank+' ・ W':'ウェーブ ')+F, Descent.subtitle());
  if (F > 1) sfx('wave');
}
function makeDecor() {
  const d = [];
  for (let x = 180; x < ROOM; x += 330) { d.push({ k: 'torch', x, y: -6 }); d.push({ k: 'torch', x, y: ROOM + 6, low: true }); }
  for (let y = 180; y < ROOM; y += 330) { d.push({ k: 'torch', x: -6, y }); d.push({ k: 'torch', x: ROOM + 6, y }); }
  for (let i = 0; i < 80; i++) {
    d.push({ k: pick(['bones', 'rubble', 'rubble', 'crack', 'skull', 'crack']), x: rand(60, ROOM - 60), y: rand(60, ROOM - 60), a: Math.random() * TAU, s: rand(0.7, 1.3) });
  }
  for (let i = 0; i < 5; i++) d.push({ k: 'rune', x: rand(250, ROOM - 250), y: rand(250, ROOM - 250), a: Math.random() * TAU });
  return d;
}
const chestWaiting=()=>S.chest&&!S.chest.done;
function checkFloor(dt) {
  if(S.practice)return;
  if (chestWaiting()) return;
  if (S.breakT > 0) {
    if ((S.breakT -= dt) <= 0) {
      if(S.festival&&S.floor>=(S.festival.end||5)){S.victory=true;onDeath(false);return;}
      if (S.isBoss && Journey.finishArea()) return;
      beginWave(S.floor+1);
    }
    return;
  }
  if (!S.isBoss) { if (Descent.progress()>=S.quota) clearWave(); }
  else if (!S.bossSpawned && S.floorKills >= S.quota) spawnBoss();
}
// ウェーブ突破（boss は、ボスを倒して突破したとき）
function clearWave(boss) {
  const F = S.floor, gain = floorMastery(F);
  S.gain += gain; S.gainFloors += gain;
  for (const e of S.enemies) if (!e.dead) { e.dead = true; burst(e.x, e.y, e.def.c, 6); } // 残った敵は退く
  S.eshots = []; S.hz = [];
  for (const p of S.pickups) p.pull = true; // 落とし物は手元に集まる
  // ボス報酬から直接帰還しても、引き寄せ中の装備や分解素材を取りこぼさない。
  if(boss){
    for(const p of S.pickups)if(!p.dead)collect(p);
    S.pickups=[];
  }
  recoverParty(0.25*S.enchant.heal);
  S.seal=null;
  const coins=Journey.reward(boss);
  S.breakT = S.breakMax = boss ? BOSS_BREAK : WAVE_BREAK;
  if (S.chest || S.chestQueue.length) Treasure.offerDrops(coins,gain+(boss?BOSS_MASTERY:0));
  else if (boss) toast(`W${F} 突破　+${coins} G ・ 熟練度 +${gain}`, '#f3c34f');
  else banner(`ウェーブ ${F} 突破`, `+${coins} G ・ 熟練度 +${gain}`);
  sfx(boss ? 'defeatBoss' : 'clear');
}

// ---------- 敵の出現 ----------
function pickType() {
  const F = S.floor, list = [];
  if(S.realm&&Math.random()<.35){
    const z=S.phase.z;
    return Math.random()<.75?z.lead:z.wing;
  }
  for (const id in ENEMIES) {
    const d = ENEMIES[id];
    if (d.escort!=null || d.from > F) continue;
    const {z,k} = S.phase;
    let w = d.w;
    if (id===z.lead) w*=k==='r'?5:2.5;
    if (id===z.wing) w*=k==='p'?4:1.75;
    if (F - d.from > 6) w *= 0.45;
    else if (F - d.from < 3) w *= 1.25;
    list.push({ id, w });
  }
  return wpick(list).id;
}
function spawnPos() {
  const R = Math.hypot(S.viewW / 2, S.viewH / 2) + 40;
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * TAU;
    const x = P.x + Math.cos(a) * R, y = P.y + Math.sin(a) * R;
    if (x > 30 && y > 30 && x < ROOM - 30 && y < ROOM - 30) return { x, y };
  }
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * TAU;
    const x = clamp(P.x + Math.cos(a) * R, 30, ROOM - 30), y = clamp(P.y + Math.sin(a) * R, 30, ROOM - 30);
    if (d2(x, y, P.x, P.y) > 300 * 300) return { x, y };
  }
  return { x: P.x < ROOM / 2 ? ROOM - 40 : 40, y: P.y < ROOM / 2 ? ROOM - 40 : 40 };
}
function spawnEnemy(id, o = {}) {
  if(!id&&S.festival&&Math.random()<.55)id=pick(S.festival.foes);
  id = id || pickType();
  const d = ENEMIES[id], F = S.floor;
  const pos = o.pos || spawnPos();
  const elite = o.elite != null ? o.elite : Math.random() < Math.min(.095,0.02 + 0.003 * F);
  const e = {
    def: d, id, x: pos.x, y: pos.y, r: d.r * (elite ? 1.3 : 1),
    spd: d.spd * S.enchant.speed * rand(0.9, 1.1) * (elite ? 1.08 : 1),
    dmg: d.dmg * dmgScale(F) * (elite ? 1.4 : 1),
    xp: d.xp * (1 + 0.1 * (F - 1)) * (elite ? 4 : 1),
    elite, kx: 0, ky: 0, kbRes: d.kb || 1, slow: 0, burn: 0, burnDps: 0, burnAcc: 0, flash: 0,
    shootT: rand(1, 3), ph: Math.random() * TAU, dead: false, boss: false, minion: false,
  };
  e.maxHp = e.hp = Math.round(d.hp * hpScale(F) * (elite ? 3.5 : 1));
  S.enemies.push(e);
  recordMonster(e.id);
  return e;
}
// 装備・レベル・鍛造の伸びに合わせた区間補間。無限では上限を置かず二次式で伸ばす。
const FOE_CURVE = [[1,1,1],[5,4,2.5],[10,13,5.7],[15,26,9],[20,41,14],[30,78,25],
  [40,137,39],[50,207,57],[60,305,78],[70,430,103],[80,580,129],[90,765,158],[100,985,194]];
function difficulty(F,index) {
  for(let i=1;i<FOE_CURVE.length;i++) {
    const a=FOE_CURVE[i-1], b=FOE_CURVE[i];
    if(F<=b[0])return a[index]+(F-a[0])/(b[0]-a[0])*(b[index]-a[index]);
  }
  const n=(F-Descent.end)/30;
  return FOE_CURVE[FOE_CURVE.length-1][index]*(1+n+n*n*.45);
}
const hpScale = F => difficulty(F,1)*(S?.enchant?.hp||1);
const dmgScale = F => difficulty(F,2)*(S?.enchant?.dmg||1);
function updateSpawns(dt) {
  if(S.practice)return;
  if (S.breakT > 0) return; // ウェーブの合間は湧かない
  if ((S.spawnT -= dt*(S.clue?1.25:1)) > 0) return;
  const F = S.floor;
  const heat = (1 + S.floorT/60)*(S.phase.k==='r'?1.5:1);
  // 守護者、固有技の2体、怒り移行時の増援の枠を空けておく。
  const reserved=S.clue?.target===F ? (S.bossSpawned?2:3)+(S.boss?.rage?0:Abyss.rageCount) : 0;
  const cap=ENEMY_CAP-reserved;
  // 守護者の増援が主役になるよう、戦闘中の通常湧きだけを間引く。
  const interval = S.boss?.def.guardian != null ? 4.5 : S.boss ? 1.8 : 1;
  S.spawnT = Math.max(.23, (1.05 - Math.min(0.64,F*.035)) / heat) * interval;
  const n = 1 + Math.floor(Math.random() * Math.min(5, 1 + F / 3 + S.floorT / 45));
  for (let i = 0; i < n && S.enemies.length < cap; i++) spawnEnemy();
  if (Math.random() < Math.min(.13,0.05 + F * 0.004)) {
    const pos = spawnPos(), id = pickType();
    for (let i = 0; i < Math.min(15,5+F/2) && S.enemies.length < cap; i++) {
      spawnEnemy(id, { pos: { x: clamp(pos.x + rand(-60, 60), 20, ROOM - 20), y: clamp(pos.y + rand(-60, 60), 20, ROOM - 20) }, elite: false });
    }
  }
}

// ---------- ボス ----------
// 専用の守護者は無限ウェーブの抽選にも混ぜない。
const normalBossIds=BOSSES.filter(b=>b.guardian==null).map(b=>b.id);
function pickBoss(k) {
  const ids = k < BOSS_TIERS.length ? BOSS_TIERS[k] : normalBossIds;
  const fresh = ids.filter(id => !S.bossSeen.includes(id));
  const id = pick(fresh.length ? fresh : ids);
  if (S.bossSeen.length>=normalBossIds.length) S.bossSeen=[];
  S.bossSeen.push(id);
  return BOSS_BY_ID[id];
}
function spawnBoss(override) {
  S.bossHurt=false;
  const F=S.floor,seasonal=S.festival?.bosses?.[F/5-1]||S.festival?.boss;
  const b=override || BOSS_BY_ID[seasonal] || Abyss.guardianFor(F) || (S.realm?BOSS_BY_ID[S.phase.z.boss]:pickBoss(Math.floor(F / 5) - 1));
  const pos = b.guardian!=null?Abyss.arrival():spawnPos();
  const e = {
    def: b, id: b.id, boss: true, x: pos.x, y: pos.y, r: b.r, spd: b.spd*S.enchant.speed,
    dmg: b.dmg * dmgScale(F), xp: b.xp * (1 + 0.1 * (F - 1)), elite: false,
    kx: 0, ky: 0, kbRes: 0.08, slow: 0, burn: 0, burnDps: 0, burnAcc: 0, flash: 0,
    ph: 0, dead: false, minion: false, st: 'chase', stT: 0, patT: 2.5, pi: Math.floor(Math.random() * b.pat.length),
    h: 0, alpha: 1, rage: false,
  };
  // 通常編の初戦は、予告を見て避けられる技から始める。試練・無限編の抽選はそのまま。
  if(F===5&&!S.rank&&!S.endless&&!S.realm&&b.tier===0){
    e.evadeLesson=true;
    e.opener=b.id==='slimequeen'?'leap':'charge';
    e.patT=2.05;
    e.dmg*=.85;
  }
  if(b.guardian!=null){
    e.pi=0;e.patT=1.6;S.hz.length=0;
    S.fx.push({k:'seal',x:e.x,y:e.y+38,R:75,c:b.c,t:0,dur:.85});
  }
  e.maxHp = e.hp = Math.round(b.hp * hpScale(F) * (e.opener ? 1.24 : 1));
  S.enemies.push(e);
  recordMonster(e.id);
  S.boss = e; S.bossSpawned = true;
  if(typeof Voyage!=='undefined')Voyage.boss(e,false);
  else banner(b.name, b.title + 'が姿を現した', true);
  sfx('boss');
}
// 初戦の予告範囲から実際に出た時だけ、反撃の隙を一度作る。
function rewardEvade(e){
  if(!e?.evadeLesson||e.dead||P.hp<=0)return;
  e.evadeLesson=false;
  e.st='still';e.stT=.85;
  toast('回避成功　反撃のチャンス！','#aaffdf');
  S.fx.push({k:'ring',x:P.x,y:P.y,R:55,c:'#79fcdc',t:0,dur:.38});
}
const RAGE_SPEED=1.2, RAGE_RATE=1.4;
function bossAI(e, dt, dx, dy) {
  // HPが半分を切ると怒り、動きと攻撃の間隔が速くなる
  if (!e.rage && e.hp < e.maxHp * 0.5) {
    e.rage = true;
    if(e.def.guardian!=null)Abyss.enrage(e);
    else toast(`${e.def.name}が怒り狂った`, '#ff5a4a');
    S.fx.push({ k: 'ring', x: e.x, y: e.y, R: 160, c: '#ff3b3b', t: 0, dur: 0.6 });
    sfx('rage');
  }
  const sp = e.spd * (e.slow > 0 ? 0.7 : 1) * (e.rage ? RAGE_SPEED : 1) * (S.clue?1.1:1);
  if (e.st === 'chase') {
    e.x += dx * sp * dt; e.y += dy * sp * dt;
    if ((e.patT -= dt * (e.rage ? RAGE_RATE : 1) * (S.clue?1.15:1)) <= 0) {
      if(e.opener){
        const pattern=e.opener;
        e.pi=e.def.pat.indexOf(pattern)+1;
        startPat(e,pattern,dx,dy);
        e.opener=null;
      }else startPat(e, e.def.pat[e.pi++ % e.def.pat.length], dx, dy);
    }
  } else if (e.st === 'tele' || e.st === 'still') {
    if ((e.stT -= dt) <= 0) {
      if (e.st === 'tele') { e.st = 'charge'; e.stT = 0.6; } else e.st = 'chase';
    }
  } else if (e.st === 'charge') {
    const ox=e.x,oy=e.y;
    e.x += e.cvx * dt; e.y += e.cvy * dt;
    // 無敵や被弾後の猶予時間でダメージがゼロの時も、接触は回避に数えない。
    if(e.evadeDash&&segDist(ox,oy,clamp(e.x,e.r,ROOM-e.r),clamp(e.y,e.r,ROOM-e.r),P.x,P.y)<e.r+P.r-3)e.evadeDash=false;
    if (Math.random() < 0.6) burst(e.x, e.y, e.def.c, 1);
    // 通った跡に燃える床を残す
    if (e.trail && (e.trT -= dt) <= 0) {
      e.trT = 0.07;
      addHz({ k: 'pool', x: e.x, y: e.y, r: 34, life: 3.2, dmg: e.dmg * 0.45, c: e.def.c });
    }
    if ((e.stT -= dt) <= 0) {
      e.st = 'chase'; e.patT = 2.2; e.trail = false;
      if(e.evadeDash){
        e.evadeDash=false;
        if(d2(e.targetX,e.targetY,P.x,P.y)>P.r**2)rewardEvade(e);
      }
    }
  } else if (e.st === 'spiral') {
    e.x += dx * sp * 0.3 * dt; e.y += dy * sp * 0.3 * dt;
    if ((e.sT -= dt) <= 0) {
      e.sT = 0.08; e.sa += 0.42;
      for (let i = 0; i < 3; i++) { const a = e.sa + i * TAU / 3; eshoot(e.x, e.y, Math.cos(a), Math.sin(a), 165, e.dmg * 0.55, e.def.c, 8); }
    }
    if ((e.stT -= dt) <= 0) { e.st = 'chase'; e.patT = 2.6; }
  } else if (e.st === 'fan') {
    // プレイヤーへ扇状に弾を撃つ（数回に分けて）
    if ((e.vT -= dt) <= 0) {
      e.vT = 0.34; e.vN--;
      const a0 = Math.atan2(P.y - e.y, P.x - e.x), n = 7;
      for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * 0.17; eshoot(e.x, e.y, Math.cos(a), Math.sin(a), 210, e.dmg * 0.55, e.def.c, 8); }
      if (e.vN <= 0) e.st = 'chase';
    }
  } else if (e.st === 'leap') {
    // 狙った場所へ跳びかかる（着地点は予告される）
    e.lt += dt;
    const f = Math.min(1, e.lt / e.ldur);
    e.x = e.sx + (e.lx - e.sx) * f; e.y = e.sy + (e.ly - e.sy) * f;
    e.h = Math.sin(f * Math.PI) * 80;
    if (f >= 1) { e.st = 'chase'; e.h = 0; S.shake = Math.min(14, S.shake + 8); burst(e.x, e.y, e.def.c, 20); }
  } else if (e.st === 'blink') {
    // 消えて、プレイヤーのそばに現れ、全方位に弾を放つ
    e.stT -= dt;
    if (!e.blinked && e.stT < 0.35) {
      e.blinked = true;
      burst(e.x, e.y, e.def.c, 16);
      const a = Math.random() * TAU;
      e.x = clamp(P.x + Math.cos(a) * 190, 40, ROOM - 40); e.y = clamp(P.y + Math.sin(a) * 190, 40, ROOM - 40);
      burst(e.x, e.y, e.def.c, 16);
    }
    e.alpha = e.blinked ? 1 - 0.8 * Math.max(0, e.stT) / 0.35 : Math.max(0.15, (e.stT - 0.35) / 0.35);
    if (e.stT <= 0) {
      e.st = 'chase'; e.alpha = 1;
      const n = e.rage ? 18 : 14, off = Math.random();
      for (let i = 0; i < n; i++) { const a = off + i / n * TAU; eshoot(e.x, e.y, Math.cos(a), Math.sin(a), 185, e.dmg * 0.55, e.def.c, 8); }
    }
  }
}
function startPat(e, p, dx, dy) {
  sfx('warning');
  e.attackUntil = S.t + .36;
  if(p==='hunt')return Abyss.cast(e);
  const c = e.def.c;
  if (Object.prototype.hasOwnProperty.call(Descent.fields,p)) {
    e.st='still';e.stT=1.15;e.patT=2.3;
    Descent.cast(p,P.x,P.y,e.dmg*1.15,c,e.pi);
  } else if (p === 'summon') {
    const n = e.def.mn || 5;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU;
      const m = spawnEnemy(e.def.minion, { pos: { x: clamp(e.x + Math.cos(a) * 80, 30, ROOM - 30), y: clamp(e.y + Math.sin(a) * 80, 30, ROOM - 30) }, elite: false });
      m.minion = true; m.xp *= 0.5;
    }
    S.fx.push({ k: 'ring', x: e.x, y: e.y, R: 120, c, t: 0, dur: 0.5 });
    e.patT = 4;
  } else if (p === 'charge' || p === 'trail') {
    const speed=e.opener?clamp((Math.hypot(P.x-e.x,P.y-e.y)+54)/.6,560,960):560;
    e.st = 'tele'; e.stT = e.opener?1.18:.75; e.cvx = dx * speed; e.cvy = dy * speed;
    if(e.evadeLesson){
      e.evadeDash=segDist(e.x,e.y,e.x+e.cvx*.6,e.y+e.cvy*.6,P.x,P.y)<e.r+P.r-3;
      e.targetX=P.x;e.targetY=P.y;
    }
    if(e.opener)toast('突進の予告　赤い道の外へ！','#ffcf92');
    e.trail = p === 'trail'; e.trT = 0;
  } else if (p === 'ring') {
    const n = e.rage ? 26 : 20, off = Math.random();
    for (let i = 0; i < n; i++) { const a = off + i / n * TAU; eshoot(e.x, e.y, Math.cos(a), Math.sin(a), 175, e.dmg * 0.6, c, 9); }
    S.fx.push({ k: 'ring', x: e.x, y: e.y, R: 90, c, t: 0, dur: 0.4 });
    e.patT = 3;
  } else if (p === 'spiral') {
    e.st = 'spiral'; e.stT = 2.4; e.sT = 0; e.sa = Math.random() * TAU;
  } else if (p === 'fan') {
    e.st = 'fan'; e.vN = e.rage ? 4 : 3; e.vT = 0.25; e.patT = 2.4;
  } else if (p === 'meteor') {
    // プレイヤーの足元と周りに落下（予告の円が満ちたら当たる）
    const n = e.rage ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, d = i === 0 ? 0 : rand(70, 250);
      addHz({ k: 'circle', x: clamp(P.x + Math.cos(a) * d, 40, ROOM - 40), y: clamp(P.y + Math.sin(a) * d, 40, ROOM - 40), r: 62, delay: 1.1 + i * 0.12, dmg: e.dmg * 1.2, c });
    }
    e.patT = 3;
  } else if (p === 'nova') {
    // 足を止めて力をため、周りを一気に吹き飛ばす
    e.st = 'still'; e.stT = 1.05;
    addHz({ k: 'circle', x: e.x, y: e.y, r: 220, delay: 1.05, dmg: e.dmg * 1.5, c, follow: e });
    e.patT = 2.6;
  } else if (p === 'lines') {
    // 足を止めて、自分から何本もの光線を放つ
    e.st = 'still'; e.stT = 0.95;
    const n = e.rage ? 6 : 4, a0 = Math.atan2(P.y - e.y, P.x - e.x) + (Math.random() < 0.5 ? 0 : Math.PI / n);
    for (let i = 0; i < n; i++) {
      const a = a0 + i * TAU / n;
      addHz({ k: 'line', x: e.x, y: e.y, x2: e.x + Math.cos(a) * 760, y2: e.y + Math.sin(a) * 760, w: 40, delay: 0.95, dmg: e.dmg * 1.2, c });
    }
    e.patT = 2.6;
  } else if (p === 'leap') {
    e.st = 'leap'; e.lt = 0; e.ldur = e.opener?1.18:.95; e.sx = e.x; e.sy = e.y; e.lx = P.x; e.ly = P.y;
    addHz({ k: 'circle', x: P.x, y: P.y, r: 95, delay: e.ldur, lesson:e.evadeLesson, dmg: e.dmg * 1.5, c });
    if(e.opener)toast('飛びかかり　赤い円の外へ！','#ffcf92');
    e.patT = 2.6;
  } else if (p === 'blink') {
    e.st = 'blink'; e.stT = 0.7; e.blinked = false; e.patT = 2.6;
  } else if (p === 'wall') {
    // すき間のある弾の壁を押し出す
    const px = -dy, py = dx, n = 19, gap = Math.floor(rand(3, n - 6));
    for (let i = 0; i < n; i++) {
      if (i >= gap && i < gap + 3) continue;
      const o = (i - (n - 1) / 2) * 34;
      eshoot(e.x + px * o - dx * 30, e.y + py * o - dy * 30, dx, dy, 150, e.dmg * 0.6, c, 9);
    }
    S.fx.push({ k: 'ring', x: e.x, y: e.y, R: 70, c, t: 0, dur: 0.35 });
    e.patT = 3;
  }
}
// ボスの範囲攻撃（予告つき）。circle/line は時間がたつと一度だけ当たり、pool はしばらく残って触れると傷つく
function addHz(o) { S.hz.push(Object.assign({ t: 0 }, o)); }
function inHazard(h, unit) {
  return h.k === 'pool' || h.k === 'circle'
    ? d2(h.x, h.y, unit.x, unit.y) < (h.r + unit.r * 0.4) ** 2
    : segDist(h.x, h.y, h.x2, h.y2, unit.x, unit.y) < h.w / 2 + unit.r * 0.4;
}
function updateHazards(dt) {
  const party = Allies.members();
  for (const h of S.hz) {
    h.t += dt;
    if (h.follow && !h.follow.dead) { h.x = h.follow.x; h.y = h.follow.y; }
    if (h.k !== 'pool' && h.t < h.delay) continue;
    if (inHazard(h, P)) hurtPlayer(h.dmg,'予告範囲への攻撃');
    else if(h.lesson)rewardEvade(S.boss);
    for (const slot of party) {
      if (slot.unit && inHazard(h, slot.unit)) Allies.hurt(slot, h.dmg);
    }
    if (h.k === 'pool') {
      if (h.t >= h.life) h.dead = true;
      continue;
    }
    h.dead = true;
    if (h.k === 'circle') {
      S.fx.push({ k: 'hostileBlast', x: h.x, y: h.y, R: h.r, c: h.c, guardian:h.guardian, t: 0, dur: 0.35 });
    } else {
      S.fx.push({ k: 'line', x: h.x, y: h.y, x2: h.x2, y2: h.y2, w: h.w, c: h.c, t: 0, dur: 0.3 });
    }
  }
  S.hz = S.hz.filter(h => !h.dead);
}

// ---------- 敵の更新 ----------
const GRID = 56;
const grid = new Map();
function buildGrid() {
  grid.clear();
  for (const e of S.enemies) {
    if (e.dead) continue;
    const k = ((e.x / GRID) | 0) + ((e.y / GRID) | 0) * 1000;
    let c = grid.get(k);
    if (!c) grid.set(k, (c = []));
    c.push(e);
  }
}
function separate() {
  for (const e of S.enemies) {
    if (e.dead) continue;
    const cx = (e.x / GRID) | 0, cy = (e.y / GRID) | 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const c = grid.get(cx + i + (cy + j) * 1000);
      if (!c) continue;
      for (const o of c) {
        if (o === e || o.dead) continue;
        let dx = e.x - o.x, dy = e.y - o.y;
        const rr = e.r + o.r - 4, q = dx * dx + dy * dy;
        if (q >= rr * rr) continue;
        if (q < 0.01) { dx = rand(-1, 1); dy = rand(-1, 1); }
        const d = Math.sqrt(dx * dx + dy * dy) || 1, push = (rr - Math.sqrt(q)) * 0.25;
        const w = e.boss ? 0.08 : o.boss ? 1.6 : 1;
        e.x += dx / d * push * w; e.y += dy / d * push * w;
      }
    }
  }
}
function eshoot(x, y, dx, dy, sp, dmg, c, r = 7) {
  const shot={ x, y, vx: dx * sp, vy: dy * sp, dmg, c, r, life: 4.5 };
  S.eshots.push(shot);
  return shot;
}
function updateEnemies(dt) {
  buildGrid();
  const party = Allies.members(), guarding = party.length && P.cls.id === 'assassin';
  for (const e of S.enemies) {
    if (e.dead) continue;
    e.flash -= dt; e.slow -= dt;
    if (e.venom && (e.venom.time -= dt) <= 0) {
      const venom = e.venom;
      venom.time += .5;
      if (!--venom.ticks) e.venom = null;
      hitEnemy(e, venom.damage, 'dark', {dot:true, kb:0,owner:'gift'});
      if (e.dead) continue;
    }
    if (e.burn > 0) {
      e.burn -= dt;
      const bd = e.burnDps * dt;
      countDamage(e,'fire',bd,e.burnOwner);
      e.hp -= bd; e.burnAcc += bd;
      if (e.burnAcc >= 4) { addText(e.x, e.y - e.r, '' + Math.round(e.burnAcc), DT.fire.c, 11); e.burnAcc = 0; }
      if (e.hp <= 0) { kill(e, 'fire',e.burnOwner); continue; }
    }
    if(e.targetDummy){e.hp=e.maxHp;continue;}
    const target = guarding && !e.boss ? Allies.guardTarget(e, party) : P;
    let dx = target.x - e.x, dy = target.y - e.y;
    const dd = Math.hypot(dx, dy) || 1;
    dx /= dd; dy /= dd;
    const sp = e.frozenUntil>S.t ? 0 : e.spd * (e.slow > 0 ? 0.5 : 1) * (S.clue?1.15:1);
    if (e.boss) {
      if (e.id==='warden20' && !e.lastPhase && e.hp<=.33*e.maxHp) {
        e.lastPhase=true; e.spd*=1.16;
        Descent.cast('crown',P.x,P.y,e.dmg,e.def.c,0);
        banner('星環の崩壊','光の切れ目へ逃げよう',true);
      }
      bossAI(e, dt, dx, dy);
    }
    else if (e.def.escort!=null) Abyss.escortAI(e,dt,dx,dy,sp*(e.rage?RAGE_SPEED:1),dd);
    else if (e.def.ranged) {
      const R = e.def.ranged.range;
      let mx = dx, my = dy;
      if (dd < R * 0.6) { mx = -dx; my = -dy; } else if (dd < R) { mx = -dy * 0.6; my = dx * 0.6; }
      e.x += mx * sp * dt; e.y += my * sp * dt;
      if ((e.shootT -= dt*(S.clue?1.15:1)) <= 0 && dd < R + 80) {
        e.shootT = e.def.ranged.cd * rand(0.8, 1.2);
        eshoot(e.x, e.y, dx, dy, e.def.ranged.spd, e.dmg * 0.8, '#c08bff').ordinary = true;
      }
    } else if (e.id === 'bat') {
      const w = Math.sin(S.t * 6 + e.ph) * 0.8;
      e.x += (dx - dy * w) * sp * dt; e.y += (dy + dx * w) * sp * dt;
    } else {
      e.x += dx * sp * dt; e.y += dy * sp * dt;
    }
    if (e.kx || e.ky) {
      e.x += e.kx * dt; e.y += e.ky * dt;
      const f = Math.exp(-9 * dt);
      e.kx *= f; e.ky *= f;
      if (Math.abs(e.kx) + Math.abs(e.ky) < 3) e.kx = e.ky = 0;
    }
    e.x = clamp(e.x, e.r, ROOM - e.r); e.y = clamp(e.y, e.r, ROOM - e.r);
    // 跳んでいる・消えているボスには触れない
    if (e.st !== 'leap' && !(e.st === 'blink' && !e.blinked)) {
      // 守り手との距離を本人への接触ダメージに使わない。
      if (target === P ? dd < e.r + P.r - 3 : d2(e.x, e.y, P.x, P.y) < (e.r + P.r - 3) ** 2) hurtPlayer(e.dmg,e.def.name+'との接触');
      if (party.length) Allies.collide(e, false, party);
    }
  }
  separate();
}
function updateEShots(dt) {
  const party = Allies.members();
  for (const s of S.eshots) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    if (s.life <= 0 || s.x < -40 || s.y < -40 || s.x > ROOM + 40 || s.y > ROOM + 40) s.dead = true;
    else if (d2(s.x, s.y, P.x, P.y) < (s.r + P.r - 3) ** 2) { s.dead = true; hurtPlayer(s.dmg,'敵の飛び道具'); }
    else if (party.length && Allies.collide(s, true, party)) s.dead = true;
  }
  S.eshots = S.eshots.filter(s => !s.dead);
}

// ---------- ダメージ ----------
function nearest(x, y, R, skip) {
  let best = null, bd = R * R;
  for (const e of S.enemies) {
    if (e.dead || (skip && skip.has(e))) continue;
    const d = d2(x, y, e.x, e.y);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function enemiesInView() {
  const hw = S.viewW / 2 - 20, hh = S.viewH / 2 - 20;
  return S.enemies.filter(e => !e.dead && Math.abs(e.x - P.x) < hw && Math.abs(e.y - P.y) < hh);
}
function affinityStat(ty) {
  return S.affinity[ty]??={charge:0,ready:0,target:null,casts:0,hitAt:-1};
}
// 演出の長さだけを指定。ダメージ・状態異常・再発動の時間はそれぞれ独立。
const AFF_FX_DURATION={slash:.74,pierce:.62,blunt:.92,fire:.91,ice:1.04,thunder:.69,holy:1.02,dark:.94};
// 多段攻撃の途中で別の敵を倒してしまわないよう、判定を終えてから得意技を放つ。
function castAffinitySkills() {
  for(const ty of P.aff){
    const stat=S.affinity[ty];
    if(!stat?.target||S.breakT>0||S.mode!=='play')continue;
    const target=stat.target;
    stat.target=null;stat.charge=0;stat.casts++;stat.ready=S.t+AFF_WAIT;
    const {x,y}=target, skill=AFF_SKILLS[ty], R=skill.radius;
    const fx={k:'affinity',ty,x,y,R,t:0,dur:AFF_FX_DURATION[ty],a:Math.atan2(y-P.y,x-P.x)};
    const dmg=W().dmg*sk()*skill.power*(P.mastery>=8?1.05:1);
    const strike=(e,power=1,kb=0)=>hitEnemy(e,dmg*power,ty,{from:ty==='blunt'&&e===target?P:fx,kb,affinitySkill:true});
    stat.detail='';
    if(ty==='pierce'){
      const ux=Math.cos(fx.a),uy=Math.sin(fx.a);
      fx.x0=P.x;fx.y0=P.y;fx.len=Math.hypot(x-P.x,y-P.y)+skill.reach;
      const endX=x+ux*skill.reach,endY=y+uy*skill.reach;
      // 出現順に依存させず、射線の手前から順番に威力を上げる。
      const line=S.enemies.filter(e=>!e.dead&&segDist(P.x,P.y,endX,endY,e.x,e.y)<=e.r+R);
      line.sort((a,b)=>(a.x-b.x)*ux+(a.y-b.y)*uy);
      fx.hits=[];
      for(const e of line){
        if(e.dead)continue;
        strike(e,1+Math.min(4,fx.hits.length)*.25);
        fx.hits.push((e.x-P.x)*ux+(e.y-P.y)*uy);
      }
      if(fx.hits.length)stat.detail=fx.hits.length+'体貫通';
    }else{
      // 天雷鎖も黒星渦と同じく、最初の着弾点からの距離だけで判定する。
      if(ty==='thunder')fx.pts=[];
      if(ty==='holy')S.wardUntil=S.t+4;
      if(ty==='fire')S.zones.push({k:'area',ty,x,y,r:R,life:2,tick:.5,tt:.25,dmg:dmg*.32,lotus:true});
      for(const e of S.enemies){
        if(e.dead||d2(e.x,e.y,x,y)>(R+e.r)**2)continue;
        if(ty==='thunder')fx.pts.push([e.x,e.y]);
        if(!e.boss&&ty==='ice')e.frozenUntil=S.t+1.4;
        if(!e.boss&&ty==='dark'){
          e.kx=(x-e.x)*8;e.ky=(y-e.y)*8;
        }
        const finisher=ty==='slash'&&e.hp<=skill.execute*e.maxHp;
        if(finisher){fx.finisher=true;stat.detail='威力2倍';}
        strike(e,finisher?2:1,ty==='blunt'?660:0);
        if(ty==='blunt'&&!e.dead){
          e.brokenUntil=S.t+skill.breakTime;
          stat.detail='破甲';
        }
      }
      if(ty==='thunder'&&fx.pts.length)stat.detail=fx.pts.length+'体命中';
    }
    S.fx.push(fx);
  }
}
// とどめで残りHPを超えた分は戦績に含めない。
let attacking='hero';
// 飛び道具・時間差攻撃も発生元へ集計。本人の一撃中に発生する得意技は別に数える。
function asAttacker(id,fn) {
  const previous=attacking, start=S.zones.length;
  attacking=id;
  try{return fn();}
  finally{
    for(let i=start;i<S.zones.length;i++)S.zones[i].owner??=id;
    attacking=previous;
  }
}
function countDamage(e,type,amount,owner=attacking) {
  const actual=Math.max(0,Math.min(e.hp,amount)),sources=S.bySource??={};
  sources[owner]=(sources[owner]||0)+actual;
  const total=S.damageByType??={};
  total[type]=(total[type]||0)+actual;
}
function hitEnemy(e, base, dtype, o = {}) {
  if (e.dead) return 0;
  // 忍びは5属性とも同じ威力。属性差は敵の弱点・耐性にだけ反映する。
  const st = P.st, aff = !o.ninjutsu && isAff(dtype);
  let d = base * (1 + st.atk + (o.ninjutsu ? 0 : st.dt[dtype]));
  d *= (1+P.up.edge) * (1+Math.max(0,P.lv-90)*.005);
  if (e.boss||e.elite) d *= 1+P.up.hunt;
  if(P.weapon.seal)d*=Forge.factor(P.weapon,P,e);
  if (e.boss && P.evo) d *= PathAttacks.bossFactor(P.evo.id, P.evoS, e.def.guardian!=null);
  if (aff) d *= st.affMult;
  if (!o.dot && e.brokenUntil>S.t) d *= 1+AFF_SKILLS.blunt.breakBonus;
  if (!o.dot && e.sunUntil>S.t) d *= 1.15;
  for (const tr of P.trs) {
    if (tr.k === 'execute' && e.hp < e.maxHp * tr.th) d *= tr.mult;
    else if (tr.k === 'rage') d *= 1 + tr.max * (1 - P.hp / st.maxHp);
  }
  let tag = 0;
  if (e.def.weak.includes(dtype)) { d *= WEAK_MULT; tag = 1; }
  else if (e.def.resist.includes(dtype)) { d *= RESIST_MULT; tag = -1; }
  const crit = Math.random() < st.crit + (o.crit || 0);
  if (crit) d *= 2;
  d = Math.max(1, Math.round(d * rand(0.92, 1.08)));
  const owner=o.affinitySkill?'affinity':o.owner||attacking;
  if(S.practice?.war)d=GuildWar.hit(e,d);
  countDamage(e,dtype,d,owner);
  e.hp -= d; e.flash = 0.1;
  if (S.gift?.kind === 'venom' && !o.dot && e.hp > 0) {
    // 連続命中しても次の毒ダメージを先送りしない。
    e.venom = {time:e.venom?.time ?? .5, ticks:4, damage:W().dmg * .085};
  }
  if (!o.dot && S.fx.length < 95) {
    const origin = o.from || P;
    S.fx.push({ k:'impact', x:e.x, y:e.y, ty:dtype, c:DT[dtype].c, a:Math.atan2(e.y-origin.y,e.x-origin.x), through:o.through,
      t:0, dur:crit ? 0.31 : (dtype==='ice'||dtype==='dark') ? 0.26 : 0.18, crit, r:e.r, affinitySkill:o.affinitySkill });
  }
  if (!o.ninjutsu && dtype === 'ice') e.slow = Math.max(e.slow, 2);
  if (!o.ninjutsu && dtype === 'fire' && !o.dot) {
    if(e.burn<=0||d*.2>=e.burnDps){e.burnDps=d*.2;e.burnOwner=owner;}
    e.burn=2.5;
  }
  const kb = (o.kb != null ? o.kb : dtype === 'blunt' ? 150 : 40) * e.kbRes;
  if (kb > 0) {
    const src = o.from || P;
    const dx = e.x - src.x, dy = e.y - src.y, m = Math.hypot(dx, dy) || 1;
    e.kx += dx / m * kb; e.ky += dy / m * kb;
  }
  if (st.leech && P.lb > 0) {
    const h = Math.min(d * st.leech, P.lb);
    P.lb -= h; P.hp = Math.min(st.maxHp, P.hp + h);
  }
  const col = tag < 0 ? '#8f8798' : DT[dtype].c;
  // 連射時は主矢と雷の追撃で数字の位置を分ける。
  let labelX = e.x, labelY = e.y - e.r - 6 - (o.labelLift || 0);
  if (o.through) {
    const dx = e.x - o.from.x, dy = e.y - o.from.y;
    if (Math.abs(dy) > Math.abs(dx)) labelX += (dx * dy < 0 ? -24 : 24) * (o.storm ? -1 : 1);
    else if (o.storm) labelY -= 24;
  }
  // 同じフレームに発動した得意技の数字で、もとの命中ダメージを隠さない。
  const amount=crit?d+'!':String(d);
  let tx;
  if(o.affinitySkill&&e.affHit?.frame===S.t&&e.affHit.ty===dtype){
    tx=e.affHit;
    tx.s+=' + '+amount;
  }else tx=addText(labelX,labelY,amount,col,crit?20:tag>0?16:aff?14:12);
  if(tx&&o.affinitySkill){
    tx.technique=true;
    // 縦に貫く射線の上にダメージ表示が並ぶのを避ける。
    if(dtype==='pierce'&&Math.abs(e.x-P.x)<Math.abs(e.y-P.y)*.75)tx.side=e.x>=P.x?-1:1;
  }
  if(aff&&!o.dot&&!o.affinitySkill&&S.mode==='play'&&S.breakT<=0){
    const stat=affinityStat(dtype);
    stat.hitAt=S.t;
    if(!stat.target&&S.t>=stat.ready&&++stat.charge>=AFF_HITS)stat.target=e;
    if(tx){
      e.affHit=tx;tx.frame=S.t;tx.ty=dtype;
      if(S.t-S.affLabelAt>=.6&&Math.abs(labelX-S.cam.x)<S.viewW/2&&Math.abs(labelY-S.cam.y)<S.viewH/2){
        S.affLabelAt=S.t;
        tx.aff=dtype;tx.tag=tag;tx.mult=Number(st.affMult.toFixed(2));
      }
    }
  }
  if (!o.dot) sfx(crit ? 'critical' : 'hit', dtype, e);
  if (e.hp <= 0) kill(e, dtype,owner);
  return d;
}
function kill(e, dtype,owner=attacking) {
  if (e.dead) return;
  e.dead = true;
  if(S.practice?.war){GuildWar.kill(e);return;}
  if(S.practice){if(e.boss)Guild.finish('討伐成功');return;}
  if(typeof Guild!=='undefined')Guild.defeated(e,owner);
  Abyss.kill(e);
  recordMonster(e.id, true);
  Relics.roll(S.floor);
  if (S.fx.length < 115 || e.boss) {
    S.fx.push({ k:'vanish', id:e.id, x:e.x,y:e.y, r:e.r,boss:e.boss, c:e.def.c, left:P.x<e.x,
      t:0, dur:e.boss ? .8 : .29 });
  }
  const aff = isAff(dtype);
  const xp = Math.max(1, Math.round(e.xp * (1 + P.st.xp)));
  gainXp(xp);
  // Group only the feedback. Every kill has already granted its own XP.
  const last = S.reward;
  S.reward = last && last.life > .48
    ? { kills:last.kills+1, xp:last.xp+xp, life:.85 }
    : { kills:1, xp, life:.85 };
  S.kills++;
  if (!e.boss && !e.minion) { S.floorKills++; if(e.elite)S.hunted++; }
  if (aff) S.affKills++;
  burst(e.x, e.y, e.def.c, e.boss ? 50 : e.elite ? 20 : 8);
  if (e.boss) {
    Treasure.drop(e);
    if(typeof Voyage!=='undefined')Voyage.boss(e,true);
    S.boss = null; S.bossKills++; S.hz = [];
    S.gain += BOSS_MASTERY; S.gainBoss += BOSS_MASTERY;
    S.shake = 18;
    clearWave(true);
  } else {
    if (Math.random() < (e.elite ? 1 : 0.022)) dropItem(e.x, e.y, rollRarity(e.elite ? 1 : 0));
    if (Math.random() < (e.elite ? 0.6 : 0.025)) S.pickups.push({ type: 'heal', x: e.x + rand(-10, 10), y: e.y + rand(-10, 10), t: 0 });
    Treasure.fieldDrop(e);
  }
  for (const tr of P.trs) {
    if (tr.k === 'raise' && Math.random() < tr.p && S.minions.filter(m => m.temp && !m.dead).length < tr.max) {
      const m = newMinion(false);
      m.x = e.x; m.y = e.y; m.temp = true; m.life = tr.life;
      // 姿だけを写す。攻撃・移動・寿命は従来の死霊と共通。
      m.form = { id:e.id, boss:e.boss, elite:e.elite, ph:e.ph, shade:true, st:'chase' };
      m.born = S.t;
      S.minions.push(m);
      burst(e.x, e.y, '#72ffda', 10);
    } else if (tr.k === 'vamp' && P.lb > 0) {
      const h = Math.min(tr.heal, P.lb);
      P.lb -= h; P.hp = Math.min(P.st.maxHp, P.hp + h);
    }
  }
  if (!e.boss) sfx('kill', e.id, e);
}
// ウェーブ突破・休息・進化での回復は、生存中の仲間にも同じ割合で適用する。
function recoverParty(ratio) {
  P.hp = Math.min(P.st.maxHp, P.hp + P.st.maxHp * ratio);
  for (const { unit } of Allies.members()) {
    if (unit) unit.hp = Math.min(unit.maxHp, unit.hp + unit.maxHp * ratio);
  }
}
function gainXp(x) {
  P.xp += x;
  while (P.xp >= P.need) {
    P.xp -= P.need; P.lv++; P.need = xpNeed(P.lv);
    if(P.lv<=90) S.pending++;
    else {
      recalc({healGrowth:true});
      if (P.lv===91 || P.lv%10===0)toast('Lv.'+P.lv+'　自動成長 ・ 全ダメージとHP +'+Number(((P.lv-90)*.5).toFixed(1))+'%','#9cebd8');
    }
    Allies.levelUp();
    S.fx.push({ k: 'ring', x: P.x, y: P.y, R: 90, c: '#f3c34f', t: 0, dur: 0.6 });
    sfx('lvl');
  }
}
// 手がかりの守護者戦では本人と仲間に共通の上限を適用。増援や床攻撃も対象。
function incomingDamage(afterDefense, maxHp) {
  const hit = Math.max(1, Math.round(afterDefense));
  if (S.boss?.def.guardian == null) return hit;
  // 独立した無限編では以前より低レベルで遭遇する。W25からW105まで段階的に従来の上限へ。
  const limit=5+18*Math.max(0,Math.min(1,(105-S.floor)/80));
  return Math.min(hit, Math.max(1, Math.floor(maxHp / limit)));
}
function hurtPlayer(d,source='敵の攻撃') {
  if (P.inv > 0 || P.dash || S.mode !== 'play') return;
  if (S.gift?.kind === 'mirror' && !S.breakT && Math.random() < .2) {
    P.inv = .55;
    addText(P.x, P.y-28, '反射', DT.ice.c, 17);
    const target = nearest(P.x, P.y, Infinity);
    if (target) explodeAt(target.x, target.y, 86, W().dmg*1.6, 'ice');
    return;
  }
  const red = P.st.armor / (P.st.armor + 25);
  if(P.armor.seal)d*=Forge.factor(P.armor,P);
  d = incomingDamage(d * (1 - red) * (1-P.up.ward), P.st.maxHp);
  if(S.wardUntil>S.t){
    S.wardUntil=0;
    d=Math.max(1,Math.round(d*.65));
    addText(P.x,P.y-55,'護封',DT.holy.c,17);
  }
  P.hp -= d; P.inv = 0.55; P.hurt = 0.3;
  if(S.boss&&!S.boss.dead)S.bossHurt=true;
  S.shake = Math.min(12, S.shake + 6);
  addText(P.x, P.y - 28, '-' + d, '#ff5a4a', 17);
  sfx('hurt');
  for (const tr of P.trs) {
    if (tr.k === 'retaliate' && P.hp > 0) {
      S.zones.push({ k: 'ring', x: P.x, y: P.y, r: 0, R: tr.R * areaM(), life: 0.3, dmg: W().dmg * tr.mult, ty: tr.dt, hit: new Set() });
    }
  }
  if (P.hp <= 0) {
    if (P.revive || P.up.gateRevive) {
      const gate = !P.revive;
      if (gate) P.up.gateRevive = 0;
      else P.revive = false;
      P.hp = Math.round(P.st.maxHp * 0.5); P.inv = 2.5;
      for (const e of S.enemies) {
        const dx = e.x - P.x, dy = e.y - P.y, m = Math.hypot(dx, dy) || 1;
        if (m < 260) { e.kx += dx / m * 500 * e.kbRes; e.ky += dy / m * 500 * e.kbRes; }
      }
      S.fx.push({ k: 'ring', x: P.x, y: P.y, R: 260, c: '#fff3b0', t: 0, dur: 0.7 });
      if (gate) banner('深淵の星門', '星門の力で立ち上がった', true);
      else banner('不屈', '熟練の力で立ち上がった', true);
    } else {
      P.hp = 0;
      S.defeat={source,damage:d};
      onDeath(false);
    }
  }
}

// ---------- プレイヤー ----------
function updatePlayer(dt) {
  if(P.up.honor && Date.now()>=P.up.honor.until){
    const h=P.up.honor;
    P.up.atk-=h.atk;P.up.xp-=h.xp;P.up.plate-=h.plate;delete P.up.honor;
    recalc();
  }
  P.inv = Math.max(0, P.inv - dt);
  P.hurt = Math.max(0, P.hurt - dt);
  P.skillT = Math.max(0, P.skillT - dt);
  P.swing = Math.max(0, P.swing - dt);
  if (P.hp < P.st.maxHp) P.hp = Math.min(P.st.maxHp, P.hp + P.st.regen * dt);
  // 吸収で回復できる量は1秒に最大HPの4%まで
  P.lb = Math.min(P.st.maxHp * 0.04, (P.lb || 0) + P.st.maxHp * 0.04 * dt);
  if (P.dash) {
    const ds = P.dash, step = Math.min(dt, ds.t);
    const nx = clamp(P.x + ds.vx * step, P.r, ROOM - P.r), ny = clamp(P.y + ds.vy * step, P.r, ROOM - P.r);
    for (const e of S.enemies) {
      if (e.dead || ds.hit.has(e)) continue;
      if (segDist(P.x, P.y, nx, ny, e.x, e.y) < ds.w + e.r) { ds.hit.add(e); hitEnemy(e, ds.dmg, ds.dtype, { kb: 120 }); }
    }
    ds.trail.x2 = nx; ds.trail.y2 = ny;
    P.x = nx; P.y = ny; ds.t -= step;
    if (ds.t <= 0) P.dash = null;
    return;
  }
  const mx = INPUT.x, my = INPUT.y, m = Math.hypot(mx, my);
  P.moving = m > 0.1;
  if (P.moving) {
    const k = Math.min(1, m);
    P.x = clamp(P.x + mx / m * k * P.st.spd * dt, P.r, ROOM - P.r);
    P.y = clamp(P.y + my / m * k * P.st.spd * dt, P.r, ROOM - P.r);
    P.face = { x: mx / m, y: my / m };
    if (Math.abs(mx) > .04) P.facing = Math.sign(mx);
    // Space footsteps by distance so a slow swipe never leaves a pile of dust.
    P.stride = (P.stride || 0) + k * P.st.spd * dt;
    if (P.stride >= 28) {
      P.stride %= 28;
      P.stepSide = -(P.stepSide || 1);
      S.fx.push({k:'step', x:P.x - P.face.x*8 + P.stepSide*5, y:P.y + 14 - P.face.y*10,
        c:P.evo?.look.aura, t:0, dur:P.evo ? .32 : .18 });
    }
  }
}

// ---------- 通常攻撃（職業ごと）----------
function aimAt(t) { P.aim = Math.atan2(t.y - P.y, t.x - P.x); P.swing = 0.25; return P.aim; }
function shoot(o) { S.shots.push(Object.assign({ owner:attacking, life: 1.2, r: 5, pierce: 0, hit: new Set(), k: 'arrow' }, o)); }
// 速射の主矢も雷の追撃も、発射後は向きを変えず射線上の敵を一度ずつ貫く。
function shootThrough(a, storm = false) {
  const speed = 1000;
  shoot({ x:P.x, y:P.y, sx:P.x, sy:P.y, vx:Math.cos(a)*speed, vy:Math.sin(a)*speed,
    dmg:PathAttacks.power()*(storm ? .5 : 1), ty:storm ? 'thunder' : W().dtype, storm,
    pierce:Infinity, life:(P.evo?.id==='sogeki' && P.evoS>=3 ? 760 : 640)/speed,
    r:(P.evo?.id==='sogeki' ? 11 : 6)*PathAttacks.reach() });
}
const GUIDED_SPEED = 640;
function lockArrow(s, target) {
  s.target = target;
  if (target) s.leg = Math.max(80, Math.hypot(target.x-s.x, target.y-s.y)-28);
}
function steerArrow(s) {
  // 発射後に標的が倒れたら、主目標と命中済みの敵を除いて狙い直す。
  if (s.target?.dead) lockArrow(s, nearest(s.x,s.y,GUIDED_SPEED*s.life,s.hit));
  if (s.target) {
    const dx=s.target.x-s.x, dy=s.target.y-s.y;
    // 初めは主矢から離れる方向に弧を描き、標的の直前でまっすぐにする。
    const bend = s.turn*.64*clamp((Math.hypot(dx,dy)-28)/s.leg,0,1);
    const a = Math.atan2(dy,dx)+bend;
    s.vx = Math.cos(a)*GUIDED_SPEED; s.vy = Math.sin(a)*GUIDED_SPEED;
  }
  // 軌跡には実際に通った直近の座標だけを使う。
  if (!s.trail.length || s.trail[s.trail.length-1].life-s.life >= 1/120)
    s.trail.push({x:s.x,y:s.y,life:s.life});
  while (s.trail[0].life-s.life > .2) s.trail.shift();
}
function knifeStrike(target, power, offset = 0) {
  hitEnemy(target, PathAttacks.power() * power, W().dtype, { kb: 30 });
  S.fx.push({ k: 'stab', x: P.x, y: P.y, x2: target.x + offset, y2: target.y + offset,
    c: DT[W().dtype].c, t: 0, dur: 0.14 });
}
const BURST_DURATION = { fire:.48, holy:.52, ice:.5, dark:.46, thunder:.34 };
function explodeAt(x, y, R, dmg, ty, o = {}) {
  for (const e of S.enemies) {
    if (e.dead || d2(x, y, e.x, e.y) >= (R + e.r) ** 2) continue;
    hitEnemy(e, dmg, ty, { kb: o.kb, from: { x, y }, dot: o.dot });
    if (e.dead) continue;
    // 光柱の印は時間だけを更新。闇の渦はボスの位置・行動速度を変えない。
    if (o.spirit === 'sun') e.sunUntil = S.t + 2;
    if (o.spirit === 'gravity' && !e.boss) {
      e.kx = (x - e.x) * 6;
      e.ky = (y - e.y) * 6;
      e.slow = Math.max(e.slow, 1.2);
    }
  }
  // 進化弾の見た目を統一し、直撃の計算には装備属性をそのまま使う。
  const visual=o.visual||ty;
  const dur = o.fx === 'quake' ? .55 : o.fx === 'pillar' ? .64 :
    BURST_DURATION[visual] || .3;
  S.fx.push({ k: o.fx || 'boom', x, y, R, ty:visual, c: DT[visual].c, t: 0, dur });
}
const ATTACKS = {
  cleave(dt) {
    if ((P.atkT -= dt) > 0) return;
    const R = 105 * areaM()*PathAttacks.reach(), t = nearest(P.x, P.y, R + 30);
    if (!t) { P.atkT = 0.08; return; }
    const a = aimAt(t), half = 1.1;
    for (const e of S.enemies) {
      if (e.dead) continue;
      const dd = Math.sqrt(d2(P.x, P.y, e.x, e.y));
      if (dd > R + e.r) continue;
      if (dd > 18 && angDiff(Math.atan2(e.y - P.y, e.x - P.x), a) > half + e.r / dd) continue;
      hitEnemy(e, PathAttacks.power(), W().dtype, { kb: 90 });
    }
    S.fx.push({ k: 'arc', x: P.x, y: P.y, a, half, R, c: DT[W().dtype].c, t: 0, dur: 0.22 });
    if (P.evo) PathAttacks.cleave(a,R,half);
    P.atkT = atkCd(); sfx('attack', P.cls.attack.id);
  },
  spirits() {
    const want = 3 + P.st.summon;
    const normal = S.minions.filter(m => !m.big && !m.temp && !m.dead);
    for (let i = normal.length; i < want; i++) S.minions.push(newMinion(false));
    for (let i = want; i < normal.length; i++) normal[i].dead = true;
  },
  arrow(dt) {
    const range = 560*PathAttacks.reach();
    // 雷の追撃は速射の回数に含めず、副矢・狙撃矢・連撃を重ねて発生させない。
    if (P.stormDelay > 0 && (P.stormDelay -= dt) <= 0) {
      const next = nearest(P.x, P.y, range);
      if (next) shootThrough(aimAt(next), true);
    }
    if ((P.atkT -= dt) > 0) return;
    const t = nearest(P.x, P.y, range);
    if (!t) { P.atkT = 0.08; return; }
    const a = aimAt(t);
    shootThrough(a);
    if (P.evo?.id === 'arashi' && ++P.stormShots === 3) {
      P.stormShots = 0;
      P.stormDelay = Math.min(.08,atkCd()*.5);
    }
    // 副矢は別の敵を狙い、射線が重なっても主目標には当てない。
    const skip = new Set([t]), other = nearest(P.x, P.y, range, skip);
    if (other) {
      const b = Math.atan2(other.y - P.y, other.x - P.x);
      const sub = { k:'guided', x:P.x, y:P.y-4, vx:Math.cos(b)*GUIDED_SPEED, vy:Math.sin(b)*GUIDED_SPEED,
        dmg:PathAttacks.power()*.7, ty:W().dtype, hit:skip, pierce:1, life:1, trail:[],
        turn:Math.sin(b-a)<0 ? -1 : 1, chain:P.evo?.id==='hyouka' };
      lockArrow(sub,other);
      shoot(sub);
    }
    // 距離を取ると、前衛に遮られない刺突矢でボスを狙う。
    const boss = S.boss;
    if (boss && !boss.dead) {
      const dx = boss.x - P.x, dy = boss.y - P.y, distance = Math.hypot(dx, dy);
      if (distance > 60 && distance < range) {
        // 通常ボスは小幅な補助に留め、手がかりの守護者戦では増援に散る分を補う。
        const maxPower = boss.def.guardian != null ? 1.2 : 0.2;
        const power = Math.min(1, (distance - 60) / 100) * maxPower;
        const x = P.x - dy / distance * 10, y = P.y + dx / distance * 10;
        const angle = Math.atan2(boss.y - y, boss.x - x);
        shoot({ x, y, vx: Math.cos(angle) * 850, vy: Math.sin(angle) * 850,
          dmg: W().dmg * power, ty: 'pierce', focus: boss, life: .8, r: 6 });
      }
    }
    P.atkT = atkCd(); sfx('attack', P.cls.attack.id);
  },
  fireball(dt) {
    if ((P.atkT -= dt) > 0) return;
    const t = nearest(P.x, P.y, 520);
    if (!t) { P.atkT = 0.08; return; }
    const a = aimAt(t);
    shoot({ k: 'ball', x: P.x, y: P.y - 6, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430,
      dmg:PathAttacks.power(), ty:W().dtype, life:1.4, r:8, boom:58*areaM()*PathAttacks.reach(), path:P.evo?.id });
    P.atkT = atkCd(); sfx('attack', P.cls.attack.id);
  },
  smash(dt) {
    if ((P.atkT -= dt) > 0) return;
    const t = nearest(P.x, P.y, 125 * areaM()*PathAttacks.reach());
    if (!t) { P.atkT = 0.08; return; }
    const a = aimAt(t);
    if (P.evo) PathAttacks.hammer(a);
    else explodeAt(P.x + Math.cos(a) * 42, P.y + Math.sin(a) * 42, 72 * areaM(), W().dmg, W().dtype, { kb: 220, fx: 'slam' });
    S.shake = Math.min(10, S.shake + 2);
    P.atkT = atkCd(); sfx('attack', P.cls.attack.id);
  },
  stab(dt) {
    if ((P.atkT -= dt) > 0) return;
    const R = 92 * areaM()*PathAttacks.reach();
    const t = P.evo?.id==='shokei' ? PathAttacks.weakest(R) : nearest(P.x, P.y, R);
    if (!t) { P.atkT = 0.06; return; }
    aimAt(t);
    knifeStrike(t, 1);
    const hit = new Set([t]), second = nearest(P.x, P.y, R, hit);
    if (second) {
      knifeStrike(second, 1);
      hit.add(second);
      const third = nearest(P.x, P.y, R, hit);
      if (third) { hit.add(third); knifeStrike(third, 0.6); }
    } else if (!t.dead) {
      knifeStrike(t, 0.6, 4);
    }
    if (P.evo) PathAttacks.stab(t,hit,R);
    P.atkT = atkCd(); sfx('attack', P.cls.attack.id);
  },
  iai(dt) {
    if ((P.atkT -= dt) > 0) return;
    const L = 240 * areaM()*PathAttacks.reach(), t = nearest(P.x, P.y, L);
    if (!t) { P.atkT = 0.08; return; }
    const a = aimAt(t), ex = P.x + Math.cos(a) * L, ey = P.y + Math.sin(a) * L, wd = 22 * areaM();
    const struck=[];
    for (const e of S.enemies) {
      if (!e.dead && segDist(P.x, P.y, ex, ey, e.x, e.y) < wd + e.r) {
        struck.push(e);
        hitEnemy(e, PathAttacks.power(), W().dtype, { kb: 90 });
      }
    }
    if (P.evo) PathAttacks.iai(a,L,wd,struck);
    S.fx.push({ k: 'iai', x: P.x, y: P.y, x2: ex, y2: ey, w: 9, c: DT[W().dtype].c, t: 0, dur: 0.3 });
    P.atkT = atkCd(); sfx('attack', P.cls.attack.id);
  },
  flask(dt) {
    if ((P.atkT -= dt) > 0) return;
    const t = nearest(P.x, P.y, 420);
    if (!t) { P.atkT = 0.08; return; }
    aimAt(t);
    shoot({ k: 'lob', sx: P.x, sy: P.y - 8, gx: t.x, gy: t.y, x: P.x, y: P.y, t: 0, dur: 0.42, h: 0,
      dmg:PathAttacks.power(), ty:W().dtype, boom:66*areaM()*PathAttacks.reach(), pool:true, life:9,
      path:P.evo?.id, visual:P.evo?.dt });
    P.atkT = atkCd(); sfx('attack', P.cls.attack.id);
  },
};
function newMinion(big) {
  return { x: P.x + rand(-20, 20), y: P.y + rand(-20, 20), big, st: 'idle', tgt: null, cd: rand(0, 0.6), ang: Math.random() * TAU, life: big ? 10 + P.skillTier : Infinity, dead: false };
}
function updateMinions(dt) {
  if (!S.minions.length) return;
  const list = S.minions.filter(m => !m.dead), n = list.length;
  list.forEach((m, i) => {
    if ((m.life -= dt) <= 0) { m.dead = true; burst(m.x, m.y, m.form ? '#72ffda' : DT.holy.c, 16); return; }
    m.cd -= dt; m.ang += dt * 1.6;
    const ox = P.x + Math.cos(m.ang + i * TAU / n) * (m.big ? 62 : 42);
    const oy = P.y + Math.sin(m.ang + i * TAU / n) * (m.big ? 62 : 42) - 10;
    if (m.st === 'idle' || m.st === 'back') {
      if (m.cd <= 0) {
        const t = PathAttacks.spiritTarget(m,m.st === 'idle' ? (m.big ? 360 : 300) : 220);
        if (t) { m.tgt = t; m.st = 'dash';
          if (P.cls.id === 'summoner') {
            if (P.swing <= 0) aimAt(t);
            sfx('attack', 'spirits');
          }
          return; }
      }
      const dx = ox - m.x, dy = oy - m.y, dd = Math.hypot(dx, dy);
      if (m.st === 'idle' || dd < 14) { m.st = 'idle'; m.x += dx * Math.min(1, dt * 8); m.y += dy * Math.min(1, dt * 8); }
      else { const sp = Math.min(dd, 400 * dt); m.x += dx / dd * sp; m.y += dy / dd * sp; }
    } else {
      const t = m.tgt;
      if (!t || t.dead || d2(m.x, m.y, P.x, P.y) > 480 * 480) { m.st = 'back'; return; }
      const dx = t.x - m.x, dy = t.y - m.y, dd = Math.hypot(dx, dy) || 1, sp = (m.big ? 470 : 430) * dt;
      if (dd < t.r + 8 || dd < sp) {
        if (m.big) explodeAt(t.x, t.y, 72 * areaM(), W().dmg * 2.6 * sk(), 'holy', { kb: 140 });
        else {
          hitEnemy(t, m.temp ? W().dmg : PathAttacks.power(), W().dtype, { kb:70, from:m });
          if (!m.temp && P.cls.id==='summoner' && P.evo) PathAttacks.spirit(m,t);
        }
        m.cd = m.big ? 0.55 : atkCd(); m.st = 'back';
      } else { m.x += dx / dd * sp; m.y += dy / dd * sp; }
    }
  });
  S.minions = S.minions.filter(m => !m.dead);
}

// ---------- スキル ----------
const SKILLS = {
  quake() { explodeAt(P.x, P.y, 175 * areaM() * (1 + .1*P.skillTier), W().dmg * 3 * sk(), 'blunt', { kb: 320, fx: 'quake' }); S.shake = 16; },
  archon() { S.minions.push(newMinion(true)); S.fx.push({ k: 'ring', x: P.x, y: P.y, R: 110, c: DT.holy.c, t: 0, dur: 0.5 }); },
  frostrain() {
    const n = 20 + 2 * P.skillTier;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU;
      shoot({ k: 'arrow', x: P.x, y: P.y, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, dmg: W().dmg * 1.3 * sk(), ty: 'ice', pierce: 3, life: 0.9, r: 6 });
    }
  },
  chain() {
    let t = nearest(P.x, P.y, 480);
    if (!t) return false;
    const hit = new Set(), pts = [[P.x, P.y - 12]];
    for (let i = 0; i < 7 + P.skillTier && t; i++) {
      hit.add(t); pts.push([t.x, t.y]);
      hitEnemy(t, W().dmg * 2.6 * sk(), 'thunder', { kb: 40 });
      t = nearest(t.x, t.y, 230, hit);
    }
    S.fx.push({ k: 'bolt', pts, t: 0, dur: 0.4 });
  },
  sanctuary() { S.zones.push({ k: 'area', x: P.x, y: P.y, r: 135 * areaM() * (1 + .1*P.skillTier), life: 6, tick: 0.5, tt: 0, dmg: W().dmg * 0.7 * sk(), ty: 'holy', follow: true, heal: 0.015 }); },
  shadow() { dashSkill(250, W().dmg * 4 * sk(), 'dark', 0.18, 34 * areaM() * (1 + .15*P.skillTier), 0.4); },
  raiko() { dashSkill(300, W().dmg * 3.5 * sk() * (1 + .1*P.skillTier), 'thunder', 0.2); },
  frostfog() {
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * TAU + Math.random();
      S.zones.push({ k: 'area', x: P.x + Math.cos(a) * 95, y: P.y + Math.sin(a) * 95, r: 95 * areaM() * (1 + .1*P.skillTier), life: 5, tick: 0.5, tt: 0, dmg: W().dmg * 0.45 * sk(), ty: 'ice', fog: true });
    }
  },
};
function lightningAt(x, y) {
  S.fx.push({ k: 'bolt', pts: [[x + rand(-40, 40), y - 300], [x, y]], t: 0, dur: .34 });
}
function dashSkill(dist, dmg, ty, dur, width = 34, grace = 0.3) {
  let dx = INPUT.x, dy = INPUT.y;
  if (Math.hypot(dx, dy) < 0.2) {
    const t = nearest(P.x, P.y, 400);
    if (t) { dx = t.x - P.x; dy = t.y - P.y; } else { dx = P.face.x; dy = P.face.y; }
  }
  const m = Math.hypot(dx, dy) || 1;
  const trail = { k:'dash', x:P.x, y:P.y, x2:P.x, y2:P.y, ty, c:DT[ty].c, t:0, dur:dur+.21 };
  S.fx.push(trail);
  P.dash = { trail, vx: dx / m * dist / dur, vy: dy / m * dist / dur, t: dur, dmg, dtype: ty, w: width, hit: new Set() };
  P.face = { x: dx / m, y: dy / m };
  P.inv = Math.max(P.inv, dur + grace);
  // 影渡り・雷光一閃の発動時に、生存中の仲間にも本人と同じ無敵時間を与える。
  for (const {unit} of Allies.members()) {
    if (unit) unit.inv = Math.max(unit.inv, dur + grace);
  }
}
function cappedCdr(value) { return value >= CDR_CAP - 1e-9 ? CDR_CAP : value; }
function skillCd() { return P.cls.skill.cd * (1 - P.st.cdr); }
function useSkill() {
  if (!S || S.mode !== 'play' || chestWaiting() || P.skillT > 0 || P.dash) return;
  const sx = P.x, sy = P.y;
  if (SKILLS[P.cls.skill.id]() === false) return;
  P.skillT = skillCd();
  P.castAt = S.t;
  S.fx.push({k:'seal',x:sx,y:sy,R:62,t:0,dur:.48,ty:P.cls.skill.dtype,c:DT[P.cls.skill.dtype].c});
  for (const tr of P.trs) {
    if (tr.k !== 'skillnova') continue;
    explodeAt(sx, sy, tr.R * areaM(), W().dmg * tr.mult * sk(), tr.dt, { kb: 200 });
    S.fx.push({ k: 'ring', x: sx, y: sy, R: tr.R * areaM() * 1.15, c: DT[tr.dt].c, t: 0, dur: 0.45 });
  }
  sfx('skill', P.cls.skill.id);
  return true;
}

// ---------- サブ武器 ----------
function addSub(id) {
  const s = P.subs.find(x => x.id === id);
  if (s) s.lv++;
  else P.subs.push({ id, lv: 1, t: 0.6, a: 0, hit: new Map(), pos: [], R: 0 });
}
const lvGrow = () => 1 + 0.03 * (P.lv - 1);
const lvM = s => (1 + 0.3 * (s.lv - 1)) * lvGrow();
const SUBFN = {
  blades(s, dt) {
    const n = [1, 2, 2, 3, 4][s.lv - 1], R = 74 * areaM();
    s.a += (s.lv >= 3 ? 4.2 : 3.4) * dt;
    s.pos = [];
    for (let i = 0; i < n; i++) {
      const a = s.a + i * TAU / n, x = P.x + Math.cos(a) * R, y = P.y + Math.sin(a) * R;
      s.pos.push([x, y, a]);
      for (const e of S.enemies) {
        if (e.dead || d2(x, y, e.x, e.y) > (e.r + 14) ** 2) continue;
        if (S.t - (s.hit.get(e) || -9) < 0.45) continue;
        s.hit.set(e, S.t);
        hitEnemy(e, 8 * lvM(s), 'slash', { kb: 70 });
      }
    }
  },
  javelin(s, dt) {
    if ((s.t -= dt) > 0) return;
    const n = [1, 1, 2, 2, 3][s.lv - 1], pr = [2, 3, 3, 4, 5][s.lv - 1];
    const t = nearest(P.x, P.y, 520);
    if (!t) { s.t = 0.2; return; }
    const a0 = Math.atan2(t.y - P.y, t.x - P.x);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i - (n - 1) / 2) * 0.2;
      shoot({ k: 'jav', x: P.x, y: P.y, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, dmg: 13 * lvM(s), ty: 'pierce', pierce: pr, life: 1.1, r: 6 });
    }
    s.t = [1.6, 1.5, 1.35, 1.25, 1.1][s.lv - 1];
  },
  shock(s, dt) {
    if ((s.t -= dt) > 0) return;
    S.zones.push({ k: 'ring', x: P.x, y: P.y, r: 0, R: [120, 135, 150, 165, 200][s.lv - 1] * areaM(), life: 0.35, dmg: 11 * lvM(s), ty: 'blunt', hit: new Set() });
    s.t = [3.2, 2.9, 2.7, 2.4, 2.1][s.lv - 1];
  },
  pillar(s, dt) {
    if ((s.t -= dt) > 0) return;
    const n = [1, 2, 2, 3, 4][s.lv - 1], near = enemiesInView();
    if (!near.length) { s.t = 0.3; return; }
    for (let i = 0; i < n && near.length; i++) {
      const e = near.splice(Math.floor(Math.random() * near.length), 1)[0];
      S.zones.push({ k: 'delay', x: e.x, y: e.y, r: 50 * areaM(), delay: 0.35, dmg: 17 * lvM(s), ty: 'fire' });
    }
    s.t = [2.4, 2.2, 2.0, 1.8, 1.5][s.lv - 1];
  },
  shards(s, dt) {
    if ((s.t -= dt) > 0) return;
    const n = [3, 4, 5, 6, 8][s.lv - 1];
    s.a += 0.5;
    for (let i = 0; i < n; i++) {
      const a = s.a + i * TAU / n;
      shoot({ k: 'shard', x: P.x, y: P.y, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, dmg: 7 * lvM(s), ty: 'ice', life: 0.9, r: 6 });
    }
    s.t = [1.5, 1.4, 1.3, 1.2, 1.0][s.lv - 1];
  },
  bolt(s, dt) {
    if ((s.t -= dt) > 0) return;
    const n = [1, 2, 2, 3, 4][s.lv - 1], near = enemiesInView();
    if (!near.length) { s.t = 0.3; return; }
    for (let i = 0; i < n && near.length; i++) {
      const e = near.splice(Math.floor(Math.random() * near.length), 1)[0];
      lightningAt(e.x, e.y);
      hitEnemy(e, 20 * lvM(s), 'thunder', { kb: 20 });
    }
    s.t = [2.2, 2.0, 1.8, 1.6, 1.3][s.lv - 1];
  },
  halo(s, dt) {
    s.R = [65, 76, 88, 100, 120][s.lv - 1] * areaM();
    if ((s.t -= dt) > 0) return;
    const dmg = [4, 5, 6.5, 8, 10.5][s.lv - 1] * lvGrow();
    for (const e of S.enemies) {
      if (!e.dead && d2(P.x, P.y, e.x, e.y) < (s.R + e.r) ** 2) hitEnemy(e, dmg, 'holy', { kb: 10 });
    }
    s.t = 0.5;
  },
  curse(s, dt) {
    if ((s.t -= dt) > 0) return;
    const n = [1, 2, 2, 3, 3][s.lv - 1], fast = s.lv >= 5;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = fast ? 360 : 300;
      shoot({ k: 'curse', x: P.x, y: P.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: 12 * lvM(s), ty: 'dark', life: 3, r: 7, homing: fast ? 9 : 6, sp });
    }
    s.t = [1.6, 1.5, 1.35, 1.25, 1.1][s.lv - 1];
  },
};
function updateSubs(dt) {
  for (const s of P.subs) {
    SUBFN[s.id](s, dt);
    if (s.hit.size > 500) s.hit.clear();
  }
}

// ---------- 進化 ----------
// 選択肢がどの進化先につながるか（つながらなければ -1）
function evoPathOf(o) {
  if (!o || o.type === 'heal') return -1;
  const L = EVOS[P.cls.id];
  for (let i = 0; i < L.length; i++) {
    if (o.type === 'sub' && L[i].subs.includes(o.id)) return i;
    if (o.type === 'up' && UP_GROUPS[L[i].grp].ups.includes(o.u.id)) return i;
  }
  return -1;
}
// 進化先ごとの点数（サブ武器はレベルの数、強化は選んだ回数）
function evoScores() {
  return EVOS[P.cls.id].map(ev => {
    let n = 0;
    for (const s of P.subs) if (ev.subs.includes(s.id)) n += s.lv;
    for (const id of UP_GROUPS[ev.grp].ups) n += P.upN[id] || 0;
    return n;
  });
}
// いちばん点の高い道（同点なら最後に選んだ道、それもなければ先の道）
function evoLead(sc = evoScores(), last = P.evoLast) {
  if(S.endless)return EVOS[P.cls.id].findIndex(ev=>ev.id===S.endless);
  const mx = Math.max(...sc);
  const tied = sc.map((v, i) => (v === mx ? i : -1)).filter(i => i >= 0);
  return tied.includes(last) ? last : tied[0];
}
// レベルアップの選択を反映する
function applyChoice(o) {
  if (o.type === 'up') { o.u.f(P); P.upN[o.u.id] = (P.upN[o.u.id] || 0) + 1; recalc({healGrowth:true}); }
  else if (o.type === 'sub') addSub(o.id);
  else recoverParty(1);
  const k = evoPathOf(o);
  if (k >= 0) P.evoLast = k;
}
// 次の進化ができるか（lv: いま選び終えたレベル）
const canEvolve = lv => P.evoS < EVO_MAX && lv >= EVO_LVS[P.evoS];
// 段階に合わせて特性を作り直す（時間で発動する特性はそれぞれ自分の待ち時間を持つ）
function buildTraits() {
  const [a, b] = EVO_TR_LV[P.evoS], ev = P.evo, out = [];
  if (a) out.push(Object.assign(trAt(ev.tr, a), { t: 1 }));
  if (b) out.push(Object.assign(trAt(ev.tr2, b), { t: 1.6 }));
  P.trs = out;
}
function evolve() {
  if (!P.evo) { const i = evoLead(); P.evo = EVOS[P.cls.id][i]; P.evoI = i; }
  const ev = P.evo;
  P.evoS++;
  if (P.evoS === 1 && ev.gain && !P.aff.includes(ev.dt)) P.aff.push(ev.dt);
  buildTraits();
  recalc();
  recoverParty(1);
  P.inv = Math.max(P.inv, 1.5);
  const R = 240 + 20 * P.evoS;
  for (const e of S.enemies) {
    const dx = e.x - P.x, dy = e.y - P.y, m = Math.hypot(dx, dy) || 1;
    if (m < R) { e.kx += dx / m * 520 * e.kbRes; e.ky += dy / m * 520 * e.kbRes; }
  }
  S.fx.push({ k:'seal', x:P.x, y:P.y, R:95+5*P.evoS, t:0, dur:1, ty:ev.dt, c:ev.look.aura });
  S.fx.push({ k: 'ring', x: P.x, y: P.y, R, c: ev.look.aura, t: 0, dur: 0.9 });
  S.fx.push({ k: 'ring', x: P.x, y: P.y, R: 150, c: '#ffffff', t: 0, dur: 0.6 });
  burst(P.x, P.y, ev.look.aura, 50 + 10 * P.evoS);
  S.shake = 12 + P.evoS * 2;
  return ev;
}
// 時間で発動する特性（衝撃波・一撃・まとう力）
function updateEvo(dt) {
  for (const tr of P.trs) {
    if (tr.k !== 'nova' && tr.k !== 'storm' && tr.k !== 'aura') continue;
    if ((tr.t -= dt) > 0) continue;
    const dmg = W().dmg * tr.mult;
    if (tr.k === 'aura') {
      const R = tr.R * areaM();
      for (const e of S.enemies) {
        if (!e.dead && d2(P.x, P.y, e.x, e.y) < (R + e.r) ** 2) hitEnemy(e, dmg, tr.dt, { kb: 0, dot: true });
      }
      tr.t = 0.5;
      continue;
    }
    const near = enemiesInView();
    if (!near.length) { tr.t = 0.3; continue; }
    if (tr.k === 'nova') {
      S.zones.push({ k: 'ring', x: P.x, y: P.y, r: 0, R: tr.R * areaM(), life: 0.4, dmg, ty: tr.dt, hit: new Set() });
    } else {
      for (let i = 0; i < tr.n && near.length; i++) {
        const e = near.splice(Math.floor(Math.random() * near.length), 1)[0];
        if (tr.dt === 'thunder') {
          lightningAt(e.x, e.y);
          explodeAt(e.x, e.y, 45 * areaM(), dmg, 'thunder', { kb: 30 });
        } else {
          S.zones.push({ k: 'delay', x: e.x, y: e.y, r: 55 * areaM(), delay: 0.3, dmg, ty: tr.dt });
        }
      }
    }
    tr.t = tr.every;
  }
}

// ---------- 弾・範囲 ----------
function updateShots(dt) {
  for (const s of S.shots) {
    attacking=s.owner||'hero';
    if (s.focus && s.focus.dead) { s.dead = true; continue; }
    if (s.k === 'lob') {
      s.t += dt;
      const f = Math.min(1, s.t / s.dur);
      s.x = s.sx + (s.gx - s.sx) * f; s.y = s.sy + (s.gy - s.sy) * f; s.h = Math.sin(f * Math.PI) * 60;
      if (f >= 1) {
        s.dead = true;
        explodeAt(s.gx, s.gy, s.boom, s.dmg, s.ty, {visual:s.visual});
        if (s.path) PathAttacks.flask(s);
        if (s.pool) S.zones.push({ owner:attacking, k:'area', x:s.gx, y:s.gy, r:s.boom*.8, life:2.2, tick:.45, tt:.3,
          dmg:s.dmg*.25, ty:s.path==='touki' ? 'ice' : s.ty, visual:s.visual, icePool:s.path==='touki' });
      }
      continue;
    }
    const guided = s.k === 'guided';
    if (guided) steerArrow(s);
    if (s.homing) {
      if (s.prey?.dead) s.prey = null;
      const t = s.prey || nearest(s.x, s.y, 420);
      if (t) {
        const cur = Math.atan2(s.vy, s.vx);
        let da = Math.atan2(t.y - s.y, t.x - s.x) - cur;
        while (da > Math.PI) da -= TAU;
        while (da < -Math.PI) da += TAU;
        const na = cur + clamp(da, -s.homing * dt, s.homing * dt);
        s.vx = Math.cos(na) * s.sp; s.vy = Math.sin(na) * s.sp;
      }
    }
    // 主矢・追尾矢は前フレームからの線分で判定し、射程の終端も取りこぼさない。
    const through = s.pierce === Infinity, swept = through || guided || !!s.spirit;
    const x = s.x, y = s.y, step = swept ? Math.min(dt, s.life) : dt;
    s.x += s.vx * step; s.y += s.vy * step; s.life -= dt;
    if (s.life <= 0 || s.x < -50 || s.y < -50 || s.x > ROOM + 50 || s.y > ROOM + 50) {
      s.dead = true;
      if (!swept) continue;
    }
    for (const e of S.enemies) {
      if (e.dead || (s.focus && s.focus !== e) || (s.prey && s.prey !== e) || s.hit.has(e)) continue;
      if (swept ? segDist(x, y, s.x, s.y, e.x, e.y) > e.r + s.r
                  : d2(s.x, s.y, e.x, e.y) > (e.r + s.r) ** 2) continue;
      s.hit.add(e);
      if (s.boom) {
        if (s.path) PathAttacks.spell(s,e);
        else explodeAt(s.x, s.y, s.boom, s.dmg, s.ty);
        if (s.spirit === 'eclipse' && !S.breakT) {
          S.zones.push({ owner:attacking, k:'delay', x:s.x, y:s.y, r:105, delay:.36, t:0, dmg:s.dmg*.5, ty:s.ty, spirit:s.spirit });
        }
        s.dead = true; break;
      }
      const damage = s.spirit === 'fox' && (e.boss || e.elite) ? s.dmg * 1.5 : s.dmg;
      hitEnemy(e, damage, s.ty, { from: { x: s.x - s.vx, y: s.y - s.vy }, through, storm:s.storm });
      if (s.k==='splinter') PathAttacks.iceBloom(s,e);
      if (P.evoS>=3 && (s.storm || (s.chain && !s.pierce))) PathAttacks.arrow(s,e);
      if (!through && --s.pierce < 0) { s.dead = true; break; }
      if (guided) {
        // 通常は1体目を貫いた向きに直進。氷華の系統だけ2体目へ向かう。
        lockArrow(s,s.chain ? nearest(s.x,s.y,GUIDED_SPEED*s.life,s.hit) : null);
      }
    }
  }
  S.shots = S.shots.filter(s => !s.dead);
  attacking='hero';
}
function updateZones(dt) {
  for (const z of S.zones) {
    attacking=z.owner||'hero';
    z.t = (z.t || 0) + dt;
    if (z.k === 'ring') {
      z.r = z.R * Math.min(1, z.t / z.life);
      for (const e of S.enemies) {
        if (e.dead || z.hit.has(e) || d2(z.x, z.y, e.x, e.y) >= (z.r + e.r) ** 2) continue;
        z.hit.add(e);
        // 大熊の衝撃波はボスにはダメージのみ。氷などの長い減速を短縮しない。
        hitEnemy(e, z.dmg, z.ty, { kb: z.tremor && e.boss ? 0 : 220, from:z, labelLift:z.tremor ? 54 : 0 });
        if (z.tremor && !e.dead && !e.boss) e.slow = Math.max(e.slow, 1);
      }
      if (z.t >= z.life) z.dead = true;
    } else if (z.k === 'delay') {
      if (z.t >= z.delay) {
        explodeAt(z.x, z.y, z.r, z.dmg, z.ty, { fx:'pillar', kb:z.spirit === 'gravity' ? 0 : 30, spirit:z.spirit });
        z.dead = true;
      }
    } else {
      if (z.follow) { z.x = P.x; z.y = P.y; }
      if ((z.tt -= dt) <= 0) {
        z.tt = z.tick;
        for (const e of S.enemies) {
          if (!e.dead && d2(z.x, z.y, e.x, e.y) < (z.r + e.r) ** 2) hitEnemy(e, z.dmg, z.ty, { kb: 0, dot: true });
        }
        if (z.heal) P.hp = Math.min(P.st.maxHp, P.hp + P.st.maxHp * z.heal);
      }
      if (z.t >= z.life) z.dead = true;
    }
  }
  S.zones = S.zones.filter(z => !z.dead);
  attacking='hero';
}

// ---------- 拾い物 ----------
function updatePickups(dt) {
  const reach=95+(P.mastery>=20?15:0)+(P.mastery>=60?15:0);
  for (const p of S.pickups) {
    p.t += dt;
    const q = d2(p.x, p.y, P.x, P.y);
    if (p.pull) { // ウェーブ突破のあとは、どこにあっても手元へ飛んでくる
      const dd = Math.sqrt(q) || 1, sp = Math.min(dd, (500 + p.t * 400) * dt);
      p.x += (P.x - p.x) / dd * sp; p.y += (P.y - p.y) / dd * sp;
    } else if (q < reach * reach) {
      const dd = Math.sqrt(q) || 1, sp = Math.min(dd, 280 * dt);
      p.x += (P.x - p.x) / dd * sp; p.y += (P.y - p.y) / dd * sp;
    }
    if (q < (P.r + 12) ** 2) collect(p);
  }
  S.pickups = S.pickups.filter(p => !p.dead);
}
function collect(p) {
  p.dead = true;
  if (p.type === 'heal') {
    const h = Math.round(P.st.maxHp * (p.big ? 0.5 : 0.2));
    P.hp = Math.min(P.st.maxHp, P.hp + h);
    addText(P.x, P.y - 30, '+' + h, '#7ee08a', 16);
    sfx('heal');
  } else gotItem(p.item);
}
// 拾った時点で自動で分解するか（品質の設定と「強そうな品は残す」設定による）
// 分解ロックは冒険中の品そのものに付け、装備の付け替え後も維持する。
const salvageProtected=it=>!!(it.forged || it.locked);
function autoSalvages(it) {
  if (salvageProtected(it) || it.rar > SAVE.autoSalv) return false;
  return !(SAVE.keepUp && isUpgrade(it));
}
// 満杯なら一覧と同じ強化率で比較。最下位が同率なら新着を分解する。
function bagSlotFor(it) {
  if (P.bag.length < bagCapacity()) return P.bag.length;
  let slot = -1, lowest = upRatio(it);
  for (let i = P.bag.length - 1; i >= 0; i--) {
    if(salvageProtected(P.bag[i]))continue;
    const ratio = upRatio(P.bag[i]);
    if (ratio < lowest) { lowest = ratio; slot = i; }
  }
  return slot;
}
function gotItem(it, quiet = false, sourceBox = null) {
  const auto = autoSalvages(it);
  const slot = auto ? -1 : bagSlotFor(it);
  const removed = slot < 0 ? it : P.bag[slot];
  if (slot >= 0) {
    it.isNew = true;
    P.bag[slot] = it;
    markBag();
  }
  const reason = auto ? '自動分解' : '満杯で分解';
  if (removed) {
    const xp = salvageXp(removed);
    const materials=typeof Forge!=='undefined'?Forge.recover([removed]):'';
    gainXp(xp);
    S.salvN = (S.salvN || 0) + 1;
    // 一括開封で先に出た品が後の箱で入れ替わった場合も、入手元に分解を記録。
    if (slot >= 0 && S.chest) {
      let fromRound = false;
      for (const box of S.chestRound?.boxes || [S.chest]) {
        const row = box.loot.find(r => r.item === removed);
        if (row) { row.salvage = reason; fromRound = true; break; }
      }
      // 開封前からかばんにあった品は、今回の箱の装備一覧に含まれない。
      if (sourceBox && !fromRound) (sourceBox.displaced ??= []).push(removed);
    }
    if (!quiet) {
      const msg = slot < 0 ? `${reason}　${RARITY[it.rar].name}　${it.name}` :
        `${it.name} ${upPercent(it)} を収納　${removed.name} ${upPercent(removed)} を分解`;
      // 新着をそのまま分解した通知だけをまとめる。入れ替えは収納した品が分かるよう個別に出す。
      const yielded = slot < 0 && typeof Forge!=='undefined' ? Forge.yieldFor([removed]) : null;
      toast(`${msg}（経験値 +${xp}）${materials}`, RARITY[it.rar].c, it, slot < 0 ? {
        key:'salvage', rank:it.rar, label:reason, mixed:'分解', sum:{ xp, iron:yielded?.iron||0, stone:yielded?.stone||0 },
        brief:(n, sum, label) => `${label} ×${n}　経験値 +${sum.xp}`,
        text:(n, sum, label) => `${label} ×${n}（経験値 +${sum.xp}）` + (sum.iron ? `鍛鉄 +${sum.iron}　強化石 +${sum.stone}` : '')
      } : undefined, {
        brief:slot < 0 ? `${reason}　経験値 +${xp}` : `入れ替え　${it.name} ${upPercent(it)}`,
        swap:slot >= 0
      });
    }
  } else if (!quiet) {
    toast(`${SLOT_NAME[it.slot]}・${RARITY[it.rar].name}　${it.name}`, RARITY[it.rar].c, it);
  }
  if (!quiet) sfx(slot < 0 ? 'salvage' : 'item');
  return slot < 0 ? reason : '';
}

// ---------- 演出 ----------
function addText(x, y, s, c, size = 13) {
  if (S.texts.length > 110 && size < 15) return;
  const tx={ x: x + rand(-7, 7), y, s, c, size, life: 0.85, max: 0.85, vy: -55 };
  S.texts.push(tx);
  return tx;
}
function burst(x, y, c, n) {
  const cap=typeof Voyage!=='undefined'&&Voyage.limited()?150:450;
  for (let i = 0; i < n && S.parts.length < cap; i++) {
    const a = Math.random() * TAU, sp = rand(40, 210);
    S.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.25, 0.6), c, sz: rand(2, 4.5) });
  }
}
function updateFx(dt) {
  if (S.reward && (S.reward.life -= dt) <= 0) S.reward = null;
  for (const f of S.fx) f.t += dt;
  S.fx = S.fx.filter(f => f.t < f.dur);
  const fr = Math.exp(-5 * dt);
  for (const p of S.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= fr; p.vy *= fr; p.life -= dt; }
  S.parts = S.parts.filter(p => p.life > 0);
  const tf = Math.exp(-4 * dt);
  for (const t of S.texts) { t.y += t.vy * dt; t.vy *= tf; t.life -= dt; }
  S.texts = S.texts.filter(t => t.life > 0);
  S.shake = Math.max(0, S.shake - dt * 30);
  if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 1.6);
}

// ---------- 1フレームの更新 ----------
function update(dt) {
  if (chestWaiting()) {
    // 開封待ち・結果の確認中は演出だけを進める。
    S.chest.wait+=dt;
    updateFx(dt);
    return;
  }
  S.t += dt; S.floorT += dt;
  if(S.practice?.war&&GuildWar.tick(dt))return;
  if (!S.bossSpawned && S.breakT <= 0 && (S.ambientT -= dt) <= 0) {
    sfx('ambient', S.phase.z.index);
    S.ambientT = 12 + (S.floor + S.phase.z.index) % 7;
  }
  updatePlayer(dt);
  const a0 = P.atkT;
  ATTACKS[P.cls.attack.id](dt);
  // 進化の特性「連撃」：攻撃が出た直後、確率でもう一度すぐに出る
  if (P.trs.length && P.atkT > a0 + 0.01 && P.atkT > 0.09) {
    const echo = P.trs.find(t => t.k === 'echo');
    if (echo && Math.random() < echo.p) P.atkT = 0.1;
  }
  if(P.subs.length)asAttacker('sub',()=>updateSubs(dt));
  updateEvo(dt);
  if (S.gift && !S.breakT) asAttacker('gift',()=>Treasure.tick(dt));
  asAttacker('summon',()=>updateMinions(dt));
  if (P.evo) PathAttacks.tick(dt);
  if (S.allies.length) Allies.update(dt);
  if(!S.practice?.war)Descent.tick(dt);
  updateSpawns(dt);
  updateEnemies(dt);
  updateShots(dt);
  updateEShots(dt);
  updateHazards(dt);
  updateZones(dt);
  asAttacker('affinity',castAffinitySkills);
  updatePickups(dt);
  updateFx(dt);
  S.enemies = S.enemies.filter(e => !e.dead);
  if (S.mode === 'play') checkFloor(dt);
  S.cam.x = P.x; S.cam.y = P.y;
}

function initDemo() {
  S = freshState('title');
  P = null;
}
