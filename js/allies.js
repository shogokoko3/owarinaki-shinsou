'use strict';
// Lv.30の仲間は2枠。忍びの分身は交代しない独立した戦闘員として扱う。
const Allies = (() => {
  const unlock = 30, cooldown = 60;
  const splitSeconds = 5, shadowLimit = 10;
  function members() { return S.shadows.length ? S.allies.concat(S.shadows) : S.allies; }
  const pools = { summoner:'精霊', ranger:'動物', assassin:'忍び' };
  // tile は通常・攻撃の両シートで共通。★の数で基礎HPと攻撃力を決める。
  function familiar(tile, name, ty, rank, desc, act, range, cd, power, motion, extra) {
    const hp = [0,140,175,215][rank];
    return { tile, name, ty, rank, desc, act, range, cd, motion, hp,
      power:power * [0,.85,1.1,1.4][rank], ...extra };
  }
  const roles = {
    warrior: [
      { name:'銀牙狼', desc:'前方の敵を爪で薙ぎ払う', tile:0, motion:'leap', ty:'slash', hp:230, range:85, cd:1.25, power:11, act:cleave },
      { name:'鎧猪', desc:'突進で敵1体を押し返す', tile:1, motion:'charge', ty:'blunt', hp:280, range:78, cd:1.5, power:13, act:bash },
    ],
    summoner: [
      familiar(14,'星灯','holy',1,'光の粒で敵を追う',shot,320,1.25,10,'soar',{homing:5}),
      familiar(15,'宵霧','dark',1,'闇の弾を放つ',shot,310,1.15,10,'soar'),
      familiar(16,'花雫','holy',1,'光の花を咲かせる',pillar,245,2.3,12,'soar'),
      familiar(17,'小鬼','dark',1,'闇の爪で敵を突く',stab,110,.85,8,'soar'),
      familiar(18,'焔獅子','fire',2,'爆発する火球を吐く',shot,310,1.8,11,'soar',{boom:50}),
      familiar(19,'氷晶','ice',2,'氷弾で敵を遅くする',shot,350,1.15,10,'soar'),
      familiar(20,'雷鳥','thunder',2,'雷を2体に連鎖させる',chain,280,1.6,10,'soar'),
      familiar(21,'風竜','slash',2,'風の刃で直線上を斬る',lineSlash,210,1.5,12,'soar'),
      familiar(22,'日輪鹿','holy',3,'光柱で印を刻む。2秒間、全員の直接ダメージ＋15%',pillar,290,1.6,13,'soar',{spirit:'sun'}),
      familiar(23,'冥火','dark',3,'闇の渦に敵を引き寄せて1.2秒間減速。ボスにはダメージのみ',vortex,285,1.6,13,'soar',{spirit:'gravity'}),
      familiar(24,'九尾','holy',3,'ボス・精鋭を優先追尾し、強敵への威力＋50%',shot,360,.9,11,'cast',{spirit:'fox',homing:10}),
      familiar(25,'星喰竜','dark',3,'暗黒弾の着弾後、広範囲に威力50%の追撃爆発',shot,335,1.5,12,'soar',{spirit:'eclipse',boom:85,homing:3}),
    ],
    ranger: [
      familiar(26,'ハリネズミ','pierce',1,'鋭い針で近くの敵を突く',stab,100,.85,8,'leap'),
      familiar(2,'月兎','holy',1,'敵を追う光弾を放つ',shot,315,1.3,10,'hop',{homing:4}),
      familiar(27,'白梟','pierce',1,'羽根を素早く飛ばす',shot,340,.95,8,'soar'),
      familiar(3,'翠鷹','pierce',2,'最大3体を貫く羽根を飛ばす',shot,420,1.3,9,'soar',{pierce:2}),
      familiar(4,'氷晶狐','ice',2,'氷の矢で敵を遅くする',shot,350,1.1,9,'cast'),
      familiar(28,'角鹿','blunt',2,'角で敵1体を押し返す',bash,105,1.35,13,'charge'),
      familiar(9,'影豹','dark',3,'ボス・精鋭を優先して飛びかかり、両者への威力＋60%',fang,145,.8,9,'leap',{skill:'影牙',huntBonus:.6}),
      familiar(29,'大熊','slash',3,'前方を薙ぎ、周囲に威力60%の衝撃波。ボス以外を押し返し、1秒間移動速度を半減',bearClaw,115,1.35,13,'leap',{skill:'震脚',tremor:true}),
    ],
    mage: [
      { name:'紅竜', desc:'着弾時に爆発する火球を吐く', tile:5, motion:'cast', ty:'fire', hp:145, range:350, cd:1.85, power:10, act:shot, boom:49 },
      { name:'雷山猫', desc:'近くの2体に雷を連鎖させる', tile:6, motion:'cast', ty:'thunder', hp:145, range:285, cd:1.65, power:9, act:chain },
    ],
    paladin: [
      { name:'天翼獅子', desc:'敵の足元に聖なる光の柱を立てる', tile:7, motion:'cast', ty:'holy', hp:210, range:210, cd:2.4, power:12, act:pillar },
      { name:'大盾亀', desc:'周囲の敵を衝撃波で押し返す', tile:8, motion:'charge', ty:'blunt', hp:290, range:78, cd:2, power:10, act:guard },
    ],
    assassin: ['fire','ice','thunder','holy','dark'].map((ty, i) => ({
      name:['炎の忍','氷の忍','雷の忍','光の忍','闇の忍'][i], desc:DT[ty].name + 'の忍術で敵1体を攻撃',
      tile:30+i, motion:'leap', ty, hp:205, range:160, cd:1, power:11, act:ninjutsu, ninja:true,
    })),
    samurai: [
      { name:'丹頂鶴', desc:'翼の一閃で直線上の敵を斬る', tile:10, motion:'soar', ty:'slash', hp:210, range:168, cd:1.65, power:12, act:lineSlash },
      { name:'雷麒麟', desc:'近くの敵1体に雷を落とす', tile:11, motion:'charge', ty:'thunder', hp:195, range:175, cd:1.45, power:14, act:thunder },
    ],
    alchemist: [
      { name:'炎トカゲ', desc:'火炎瓶で地面を燃やす', tile:12, motion:'cast', ty:'fire', hp:160, range:320, cd:2.8, power:11, act:flask },
      { name:'瓶スライム', desc:'氷の霧を残し、敵の足を遅くする', tile:13, motion:'hop', ty:'ice', hp:160, range:270, cd:3.2, power:9, act:flask },
    ],
  };

  // 一度だけ作る派生形。元の属性・★・攻撃間隔と成長曲線を維持する。
  const evolveAt = 50;
  const forms = {
    0: ['銀翼狼','月輪爪','全方位を薙ぎ、前方へ斬撃を飛ばす', sweepingBlade],
    1: ['覇鎧猪','破城角','突進の衝撃で敵の群れを押し返す', impactWave],
    2: ['月宮兎','双月','2発の光弾で敵を追う', volley, { count:2 }],
    3: ['天穹鷹','翠羽の雨','3方向に貫通する羽根を放つ', volley],
    4: ['氷華狐','氷華散弾','氷の矢を3方向に放ち敵を遅くする', volley],
    5: ['獄炎竜','獄炎の息吹','正面と左右に爆発する火球を吐く', volley],
    6: ['雷牙虎','雷の連鎖','雷を最大4体に連鎖させる', storm],
    7: ['日輪獅子','天上の裁き','敵の足元に光の柱を続けて落とす', aftershock],
    8: ['城塞亀','城壁の波動','二重の衝撃波で周囲を押し返す', impactWave, { centered:true }],
    9: ['夜叉豹','影渡り','ボス・精鋭を優先し、両者への威力＋60%。別の敵を追撃し、1体なら連撃', pursuit],
    10: ['紅蓮鳳','双翼一閃','二筋の斬撃で前方を切り裂く', twinSlash],
    11: ['天雷麒麟','天雷','落雷が周囲の敵にも伝わる', storm, { bolts:3 }],
    12: ['煉獄蜥蜴','連鎖爆薬','火炎瓶を2本投げて広く燃やす', twinFlask],
    13: ['氷晶王','霧氷の庭','氷の霧を2か所に広げる', twinFlask],
    14: ['星冠','双星','2発の光で敵を追う', volley, { count:2 }],
    15: ['夜月','宵の三日月','3方向に闇の弾を放つ', volley],
    16: ['蓮華姫','二重咲き','光の花が同じ場所で二度咲く', aftershock],
    17: ['魔翼鬼','闇の双爪','闇の爪で攻撃し、近くの敵を追撃する', pursuit],
    18: ['炎帝獅子','烈火の咆哮','爆発する火球を3方向に放つ', volley],
    19: ['氷晶将','氷槍の陣','3本の氷槍で敵を貫き、遅くする', volley, { pierce:1 }],
    20: ['雷鳳','紫電','雷を最大4体に連鎖させる', storm],
    21: ['嵐神竜','双嵐','広がる二筋の風で敵を斬る', twinSlash],
    22: ['天照鹿','日輪の光','光柱2連で印を刻む。2秒間、全員の直接ダメージ＋15%', aftershock, { split:true }],
    23: ['冥皇','冥界の門','二重の渦で引き寄せ、1.2秒間減速。ボスにはダメージのみ', aftershock],
    24: ['天狐','三連狐火','光弾3発でボス・精鋭を優先追尾。強敵への威力＋50%', volley],
    25: ['星蝕竜','星蝕','暗黒弾2発がそれぞれ威力50%の追撃爆発を起こす', volley, { count:2 }],
    26: ['針鎧獣','針の扇','鋭い針を扇状に飛ばす', volley, { range:220 }],
    27: ['月影梟','双羽','貫通する羽根を2枚飛ばす', volley, { count:2, pierce:1 }],
    28: ['森王鹿','樹海の轟き','角で突いた敵の周囲に衝撃波を放つ', impactWave],
    29: ['剛爪熊','大地裂き','全方位を薙ぎ、正面に斬撃。威力60%の衝撃波でボス以外を押し返し、1秒間移動速度を半減', bearClaw],
  };
  for (const role of Object.values(roles).flat()) {
    const [name, skill, desc, act, extra] = role.ninja ?
      [role.name[0] + 'ノ上忍', role.name[0] + '影分身', '分身で2体を同時攻撃。敵が1体なら連撃', pursuit, { range:190 }] : forms[role.tile];
    role.evo = { ...role, ...extra, before:role.name, name, skill, desc, act, evolved:true, power:role.power * 1.10 };
  }
  function form(role, lv) { return lv >= evolveAt && !role.evolved ? role.evo : role; }

  function entryPoint(i) {
    // 壁際では片方を縦にずらし、プレイヤーの姿が隠れないようにする。
    const dx = i ? 68 : -68, x = P.x + dx, sign = P.y > ROOM - 92 ? -1 : 1;
    if (x < 18 || x > ROOM - 18) return { x:P.x, y:P.y + sign * 78 };
    return { x, y:P.y + sign * 26 };
  }
  function maxHp(role, lv = P.lv, bond = P.up.bond) {
    return Math.round((role.hp+(lv-unlock)*(role.ninja ? 4.4 : 4))*(1+bond));
  }
  function deploy(slot) {
    const id = P.cls.id, list = roles[id];
    // 同時復帰も1枠ずつ解決する。退場中の相方は抽選の対象から外さない。
    const other = S.allies[1 - slot.i];
    const chosen = list[S.practice?.team?.[slot.i]] || (pools[id] ? pick(list.filter(r => !other.unit || r.tile !== other.role.tile)) : list[slot.i]);
    slot.role = form(chosen, P.lv);
    if(typeof Guild!=='undefined')Guild.meet(slot.role);
    slot.ty = slot.role.ty;
    const hp = maxHp(slot.role);
    slot.unit = { ...entryPoint(slot.i), r:12, lv:P.lv, hp, maxHp:hp,
      face:slot.i ? 1 : -1, inv:1.5, swing:0, cd:0.35 + slot.i * 0.28, born:S.t };
    if (slot.role.ninja) slot.unit.splitAt = S.t + splitSeconds;
    slot.backAt = 0;
    const { x, y } = slot.unit;
    S.fx.push({ k:'ring', x, y, R:46, c:slot.color, t:0, dur:0.55 });
    burst(x, y, slot.color, 12);
  }
  function levelUp() {
    if (P.lv < unlock) return;
    if (!S.allies.length) {
      S.allies = ['#7bf0c2','#9dcaff'].map((color, i) => ({ i, color, unit:null }));
      if(S.practice?.team)S.allies.length=Math.min(S.allies.length,S.practice.team.length);
      for (const slot of S.allies) deploy(slot);
      return;
    }
    for (const slot of members()) {
      const { role, unit } = slot;
      if (!unit) continue;
      slot.role = form(role, P.lv);
      if (slot.role !== role) {
        if(typeof Guild!=='undefined')Guild.meet(slot.role);
        S.fx.push({ k:'ring', x:unit.x, y:unit.y, R:64, c:slot.color, t:0, dur:.7 });
        burst(unit.x, unit.y, slot.color, 16);
      }
      unit.lv = P.lv;
      unit.maxHp = maxHp(role);
    }
  }
  function hurt(slot, raw) {
    const u = slot.unit;
    if (!u || u.inv > 0 || S.mode !== 'play') return;
    const damage = incomingDamage(raw * 0.75 * (slot.role.ninja ? .9 : 1) * (1-P.up.ward), u.maxHp);
    u.hp = Math.max(0, u.hp - damage);
    u.inv = 0.7;
    if (u.hp > 0) {
      if (!slot.shadow) addText(u.x, u.y - 35, '-' + damage, '#ffb39a');
      return;
    }
    if (slot.shadow) {
      slot.unit = null;
      S.shadows.splice(S.shadows.indexOf(slot), 1);
      burst(u.x, u.y, slot.color, 5);
      return;
    }
    burst(u.x, u.y, slot.color, 18);
    addText(u.x, u.y - 32, slot.role.name + ' 退場', slot.color, 16);
    slot.unit = null;
    slot.backAt = S.t + cooldown;
  }
  function collide(source, projectile = false, party = members()) {
    for (const slot of party) {
      const u = slot.unit;
      if (!u || d2(source.x, source.y, u.x, u.y) >= (source.r + u.r - 3) ** 2) continue;
      hurt(slot, source.dmg);
      if (projectile) return true;
    }
    return false;
  }
  function remaining(slot) { return Math.max(0, Math.ceil(slot.backAt - S.t)); }

  // 本人より近い守り手に向かわせる。ボスの予告と攻撃方向は変えない。
  function guardTarget(e, party) {
    let best = P, dist = Math.min((e.def.ranged ? 300 : 120) ** 2, d2(e.x, e.y, P.x, P.y));
    for (const { unit } of party) {
      if (!unit) continue;
      const d = d2(e.x, e.y, unit.x, unit.y);
      if (d < dist) { dist = d; best = unit; }
    }
    return best;
  }
  function split(slot) {
    const { unit:u, role, ty, color } = slot;
    // 満員の周期は持ち越さない。倒された直後に全員が一斉に補充するのを防ぐ。
    u.splitAt = S.t + splitSeconds;
    if (S.shadows.length >= shadowLimit) return;
    let i = 2;
    while (S.shadows.some(s => s.i === i)) i++;
    const pos = openSpot(u, 58, members());
    // 復帰枠や親への参照を持たず、各分身が独立したHPと次回発動時刻を持つ。
    const unit = { ...pos, r:u.r, lv:u.lv, hp:u.maxHp, maxHp:u.maxHp,
      face:pos.x < u.x ? -1 : 1, inv:Math.max(1.5, u.inv), swing:0, cd:.08 * i,
      born:S.t, splitAt:u.splitAt };
    S.shadows.push({ i, role, ty, color, unit, shadow:true });
    S.fx.push({ k:'split', x:u.x, y:u.y, x2:pos.x, y2:pos.y, c:color, t:0, dur:.38 });
  }

  // 分身は術者の近く、巡回は現在地から空いた方向へ。壁や他の仲間との重なりを避ける。
  function openSpot(from, radius, party) {
    let best, score = -1;
    const angle = rand(0, TAU);
    for (let n = 0; n < 8; n++) {
      const a = angle + n * TAU / 8;
      const x = clamp(from.x + radius * Math.cos(a), 18, ROOM - 18);
      const y = clamp(from.y + radius * Math.sin(a), 18, ROOM - 18);
      let space = Math.min(d2(x, y, from.x, from.y), d2(x, y, P.x, P.y) / 2);
      for (const {unit:v} of party) if (v) space = Math.min(space, d2(x, y, v.x, v.y));
      if (space > score) { best = { x, y }; score = space; }
    }
    return best;
  }
  // 索敵時にだけ攻撃位置を選ぶ。近接は踏み込み、遠距離は射程を活かして間合いを取る。
  function attackOffset(slot, e) {
    const { unit:u, role, i } = slot;
    const other = S.allies[1-i]?.unit;
    const reach = Math.min(role.range * .86, Math.max(role.range * .68, e.r + u.r + 14));
    const angle = Math.atan2(u.y - e.y, u.x - e.x);
    let best = Infinity, offset;
    for (let n = 0; n < 8; n++) {
      const a = angle + (i ? 1 : -1) * n * TAU / 8;
      const x = e.x + Math.cos(a) * reach, y = e.y + Math.sin(a) * reach;
      if (x < 18 || x > ROOM - 18 || y < 18 || y > ROOM - 18) continue;
      const home = d2(x, y, P.x, P.y);
      const cost = d2(x, y, u.x, u.y) + Math.max(0, home - 330 ** 2)
        + (home < 74 ** 2 ? 240 ** 2 : 0)
        + (other && d2(x, y, other.x, other.y) < 54 ** 2 ? 120 ** 2 : 0);
      if (cost < best) { best = cost; offset = { x:x-e.x, y:y-e.y }; }
    }
    return offset || { x:0, y:0 };
  }
  function scout(slot, party, claims, dt) {
    const {unit:u, i, role} = slot;
    const away = d2(u.x, u.y, P.x, P.y);
    // 別々の敵を受け持つ。本人に迫る敵には離れた仲間も駆けつける。
    if (!u.lookAt || S.t >= u.lookAt || u.foe?.dead) {
      u.lookAt = S.t + .24 + (i % 4) * .04;
      u.foe = null;
      let best = Infinity;
      for (const e of S.enemies) {
        if (e.dead) continue;
        const home = d2(P.x, P.y, e.x, e.y), near = d2(u.x, u.y, e.x, e.y);
        if (home > 460 ** 2 || (home > 240 ** 2 && near > Math.max(380, role.range) ** 2)) continue;
        // 九尾と影豹は雑魚に囲まれていてもボス、次に精鋭を狙う。
        const priority = (role.spirit === 'fox' || role.huntBonus) ? (e.boss ? 2 : e.elite ? 1 : 0) : 0;
        const score = near + home * .6 + (claims.get(e) || 0) * 160 ** 2 - priority * 1e6;
        if (score < best) { best = score; u.foe = e; }
      }
      if (u.foe && !role.ninja) u.offset = attackOffset(slot, u.foe);
    }
    const e = u.foe;
    let x, y;
    if (e) {
      claims.set(e, (claims.get(e) || 0) + 1);
      u.patrol = null;
      if (role.ninja) {
        // 忍びだけは敵の進路に入り、攻撃を引き受ける。
        const a = e.boss ? i * 2.4 : Math.atan2(P.y - e.y, P.x - e.x);
        const range = e.boss ? 114 : e.r + 48;
        x = e.x + Math.cos(a) * range;
        y = e.y + Math.sin(a) * range;
      } else {
        x = e.x + u.offset.x;
        y = e.y + u.offset.y;
      }
    } else {
      if (!u.patrol || S.t >= u.turnAt || (away > 420 ** 2 && !u.returning)) {
        u.returning = away > 300 ** 2;
        u.patrol = openSpot(u.returning ? P : u, u.returning ? 180 : rand(95, 165), party);
        u.turnAt = S.t + rand(1.8, 3.2);
      }
      ({ x, y } = u.patrol);
    }
    // 引きつけたら横に抜ける。無敵は付けず、暗殺者に敵を連れていかない向きを選ぶ。
    if (role.ninja && e && !(u.stepAt > S.t)) {
      const threat = nearest(u.x, u.y, 90);
      if (threat) {
        const a = Math.atan2(u.y - threat.y, u.x - threat.x);
        const turn = (u.y-P.y)*Math.cos(a) - (u.x-P.x)*Math.sin(a) > 0 ? 1 : -1;
        const side = a + turn * 1.08;
        u.evade = { x:clamp(u.x + Math.cos(side)*108, 18, ROOM-18),
          y:clamp(u.y + Math.sin(side)*108, 18, ROOM-18) };
        u.stepEnd = S.t + .42;
        u.stepAt = S.t + .74;
      }
    }
    if (u.stepEnd > S.t) ({ x, y } = u.evade);
    // 本人の足元や他の仲間と同じ位置に居座らないようにする。
    let dx = x - u.x, dy = y - u.y;
    for (let j = -1; j < party.length; j++) {
      const v = j < 0 ? P : party[j].unit;
      if (!v || v === u) continue;
      const px = u.x - v.x, py = u.y - v.y, d = px * px + py * py;
      const gap = v === P ? 66 : 42;
      if (d >= gap * gap) continue;
      const push = (gap / (Math.sqrt(d) || 1) - 1) * 2;
      dx += px * push; dy += py * push;
    }
    const dist = Math.hypot(dx, dy);
    u.moving = dist > 4;
    if (u.moving) {
      const speed = e || away > 340 ** 2 ? P.st.spd + 70 : 88;
      const step = Math.min(8 * dt, speed * dt / dist, 1);
      u.x = clamp(u.x + dx * step, 18, ROOM - 18);
      u.y = clamp(u.y + dy * step, 18, ROOM - 18);
      if (u.swing <= 0 && Math.abs(dx) > 3) u.face = Math.sign(dx);
    }
  }

  function update(dt) {
    // 今回生まれた分身は次フレームから行動する。
    const party = members(), claims = new Map();
    for (const slot of party) {
      const { unit:u, role, ty } = slot;
      if (!u) {
        if (S.t >= slot.backAt) {
          deploy(slot);
          addText(slot.unit.x, slot.unit.y - 36, slot.role.name + ' 参戦', slot.color, 16);
        }
        continue;
      }
      u.inv -= dt; u.swing -= dt; u.cd -= dt;
      scout(slot, party, claims, dt);
      if (role.ninja && S.t + 1e-8 >= u.splitAt) split(slot);
      if (u.cd > 0) continue;
      const t = !role.ninja && u.foe && d2(u.x, u.y, u.foe.x, u.foe.y) < role.range ** 2
        ? u.foe : nearest(u.x, u.y, role.range);
      if (!t) { u.cd = 0.1; continue; }
      u.cd = role.cd; u.swing = 0.25;
      u.face = t.x < u.x ? -1 : 1;
      u.aim = Math.atan2(t.y - u.y, t.x - u.x);
      // ★3の精霊・動物は攻撃時点で装備している霊杖・弓の威力も反映する。
      const base = role.power * lvGrow();
      const power = role.rank === 3 ? base * 1.2 + W().dmg * .2 : base;
      const march=S.practice?.war?.plan===4 ? .15 : 0;
      asAttacker('ally:'+role.name,()=>role.act(u, t, power * (1+P.up.bond+march), ty, role));
    }
  }

  // 既存の命中・撃破処理を通す。経験値、属性ボーナス、ドロップは本人と共通。
  function cleave(u, t, dmg, ty, role, half = 1.12) {
    const R = role.range;
    for (const e of S.enemies) {
      if (e.dead || d2(u.x, u.y, e.x, e.y) > (R + e.r) ** 2) continue;
      if (angDiff(Math.atan2(e.y - u.y, e.x - u.x), u.aim) <= half) hitEnemy(e, dmg, ty, { from:u });
    }
    S.fx.push({ k:'arc', x:u.x, y:u.y, a:u.aim, half, R, c:DT[ty].c, t:0, dur:0.22, tremor:role.tremor });
  }
  function bash(u, t, dmg, ty) {
    hitEnemy(t, dmg, ty, { from:u, kb:360 });
    S.fx.push({ k:'slam', x:t.x, y:t.y, R:36, c:DT[ty].c, t:0, dur:0.28 });
  }
  function guard(u, t, dmg, ty, role) {
    explodeAt(u.x, u.y, role.range, dmg, ty, { kb:290, fx:'slam' });
  }
  function shot(u, t, dmg, ty, role, angle = u.aim) {
    const sp = role.spirit ? 450 : role.homing ? 365 : role.boom ? 405 : 560;
    shoot({ k:role.homing || role.boom ? 'ball' : 'arrow', x:u.x, y:u.y,
      vx:Math.cos(angle) * sp, vy:Math.sin(angle) * sp, sp, dmg, ty,
      spirit:role.spirit, prey:role.spirit === 'fox' && (t.boss || t.elite) ? t : null,
      pierce:role.pierce || 0, homing:role.homing, boom:role.boom });
  }
  function vortex(u, t, dmg, ty) { explodeAt(t.x, t.y, 92, dmg, ty, { spirit:'gravity', kb:0 }); }
  function chain(u, t, dmg, ty, role, limit = 2) {
    const pts = [[u.x, u.y]], hit = new Set();
    let from = u;
    while (t && hit.size < limit) {
      pts.push([t.x, t.y]);
      hit.add(t);
      const scale = hit.size > 2 || (role.bolts && hit.size > 1) ? .5 : 1;
      hitEnemy(t, dmg * scale, ty, { from });
      if (hit.size === limit) break;
      from = t;
      t = nearest(t.x, t.y, 145, hit);
    }
    S.fx.push({ k:'bolt', pts, t:0, dur:0.32 });
  }
  function pillar(u, t, dmg, ty, role) {
    explodeAt(t.x, t.y, role.spirit === 'sun' ? 62 : 46, dmg, ty, { fx:'pillar', spirit:role.spirit });
  }
  function stab(u, t, dmg, ty) {
    hitEnemy(t, dmg, ty, { from:u, kb:20 });
    S.fx.push({ k:'stab', x:u.x, y:u.y, x2:t.x, y2:t.y, c:DT[ty].c, t:0, dur:0.16 });
  }
  function fang(u, t, dmg, ty, role, repeat = false) {
    // 影渡りの追撃も、実際に当たる相手ごとに強敵補正を判定する。
    const strong = t.boss || t.elite;
    hitEnemy(t, dmg * (strong ? 1 + role.huntBonus : 1), ty, { from:u, kb:20, labelLift:repeat ? 24 : 0 });
    S.fx.push({ k:'fang', x:u.x, y:u.y, x2:t.x, y2:t.y, strong, t:0, dur:.26 });
  }
  function bearClaw(u, t, dmg, ty, role) {
    if (role.evolved) sweepingBlade(u, t, dmg, ty, role);
    else cleave(u, t, dmg, ty, role);
    if (!S.breakT) S.zones.push({ k:'ring', tremor:true, x:u.x, y:u.y, r:0, t:0,
      R:160, life:.36, dmg:dmg * .6, ty, hit:new Set() });
  }
  function ninjutsu(u, t, dmg, ty) {
    hitEnemy(t, dmg, ty, { from:u, kb:20, ninjutsu:true });
    S.fx.push({ k:'stab', x:u.x, y:u.y, x2:t.x, y2:t.y, c:DT[ty].c, t:0, dur:0.18 });
  }
  function lineSlash(u, t, dmg, ty, role, angle = u.aim) {
    const x2 = u.x + Math.cos(angle) * role.range, y2 = u.y + Math.sin(angle) * role.range;
    for (const e of S.enemies) {
      if (!e.dead && segDist(u.x, u.y, x2, y2, e.x, e.y) < 13 + e.r) hitEnemy(e, dmg, ty, { from:u, labelLift:role.tremor ? 24 : 0 });
    }
    S.fx.push({ k:'iai', x:u.x, y:u.y, x2, y2, w:6, c:DT[ty].c, t:0, dur:0.24 });
  }
  function thunder(u, t, dmg, ty) {
    hitEnemy(t, dmg, ty, { from:u });
    lightningAt(t.x, t.y);
  }
  function flask(u, t, dmg, ty) {
    shoot({ k:'lob', sx:u.x, sy:u.y, gx:t.x, gy:t.y, x:u.x, y:u.y, t:0, dur:0.36, h:0,
      dmg, ty, boom:58, pool:true });
  }

  // 主撃は進化時に1割強化。追加の弾・残撃は威力を抑えて重なりすぎを防ぐ。
  function volley(u, t, dmg, ty, role) {
    const spread = role.homing ? .52 : .24;
    shot(u, t, dmg, ty, role);
    if (role.count === 2) {
      const second = nearest(u.x, u.y, role.range, new Set([t]));
      const angle = second ? Math.atan2(second.y-u.y, second.x-u.x) : u.aim + spread * .45;
      shot(u, t, dmg * .42, ty, role, angle);
    } else {
      for (const side of [-1,1]) shot(u, t, dmg * .25, ty, role, u.aim + side * spread);
    }
  }
  function sweepingBlade(u, t, dmg, ty, role) {
    cleave(u, t, dmg, ty, role, Math.PI);
    lineSlash(u, t, dmg * .32, ty, { range:role.range * 1.8, tremor:role.tremor });
  }
  function twinSlash(u, t, dmg, ty, role) {
    lineSlash(u, t, dmg, ty, role);
    const other = nearest(u.x, u.y, role.range, new Set([t]));
    const angle = other ? Math.atan2(other.y-u.y, other.x-u.x) : u.aim + .12;
    lineSlash(u, t, dmg * .46, ty, role, angle);
  }
  function impactWave(u, t, dmg, ty, role) {
    const center = role.centered ? u : t;
    if (center === u) guard(u, t, dmg, ty, role);
    else bash(u, t, dmg, ty);
    S.zones.push({ k:'ring', x:center.x, y:center.y, r:0, t:0, R:role.range + 40, life:.35,
      dmg:dmg * .44, ty, hit:new Set() });
  }
  function aftershock(u, t, dmg, ty, role) {
    if (ty === 'dark') vortex(u, t, dmg, ty);
    else pillar(u, t, dmg, ty, role);
    const second = role.split && nearest(t.x, t.y, 155, new Set([t])) || t;
    const r = role.spirit === 'gravity' ? 112 : role.spirit === 'sun' ? 68 : 60;
    S.zones.push({ k:'delay', t:0, x:second.x, y:second.y, r, delay:.32, dmg:dmg * .5, ty, spirit:role.spirit });
  }
  function storm(u, t, dmg, ty, role) {
    if (role.bolts) lightningAt(t.x, t.y);
    chain(u, t, dmg, ty, role, role.bolts || 4);
  }
  function pursuit(u, t, dmg, ty, role) {
    const ninja = role.ninja;
    const other = nearest(u.x, u.y, role.range, new Set([t]));
    const strike = ninja ? ninjutsu : role.huntBonus ? fang : stab;
    strike(u, t, dmg, ty, role);
    const next = other || t;
    if (!next.dead) {
      const from = { x:next.x + (next.x < u.x ? -27 : 27), y:next.y - 18 };
      strike(from, next, dmg * (other ? .6 : .32), ty, role, !other);
    }
  }
  function twinFlask(u, t, dmg, ty) {
    flask(u, t, dmg, ty);
    const sign = t.x < u.x ? -1 : 1;
    const second = nearest(t.x, t.y, 135, new Set([t])) || { x:clamp(t.x+sign*50,0,ROOM), y:t.y };
    flask(u, second, dmg * .46, ty);
  }
  return { unlock, cooldown, evolveAt, splitSeconds, shadowLimit, members, guardTarget,
    maxHp, form, roles, pools, levelUp, hurt, collide, remaining, update };
})();
