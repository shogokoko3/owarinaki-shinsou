'use strict';
// Lv.30の仲間。1枠につき1人、召喚士の精霊・死霊とは独立して管理する。
const Allies = (() => {
  const unlock = 30, cooldown = 60;
  // 各枠は職業の得意属性と同じ順。通常攻撃・スキルの代わりに専用の行動を1つだけ持つ。
  const roles = {
    warrior: [
      { name:'剣士', desc:'前方の敵をまとめて斬る', hp:230, range:85, cd:1.25, power:11, act:cleave },
      { name:'重戦士', desc:'近くの敵を強く押し返す', hp:280, range:78, cd:1.5, power:13, act:bash },
    ],
    summoner: [
      { name:'光霊使い', desc:'敵を追いかける光弾を放つ', hp:150, range:360, cd:1.35, power:10, act:shot, homing:5 },
      { name:'影術師', desc:'敵の足元に闇の渦を開く', hp:155, range:285, cd:2.5, power:12, act:vortex },
    ],
    ranger: [
      { name:'射手', desc:'最大3体を貫く矢を放つ', hp:165, range:420, cd:1.3, power:9, act:shot, pierce:2 },
      { name:'氷弓士', desc:'氷の矢で敵1体を遅くする', hp:165, range:350, cd:1.1, power:8, act:shot },
    ],
    mage: [
      { name:'炎術師', desc:'着弾時に爆発する火球を放つ', hp:145, range:350, cd:1.85, power:10, act:shot, boom:49 },
      { name:'雷術師', desc:'近くの2体に雷を連鎖させる', hp:145, range:285, cd:1.65, power:9, act:chain },
    ],
    paladin: [
      { name:'聖光騎士', desc:'敵の足元に聖なる光の柱を立てる', hp:210, range:210, cd:2.4, power:12, act:pillar },
      { name:'重騎士', desc:'周囲の敵を衝撃波で押し返す', hp:290, range:78, cd:2, power:10, act:guard },
    ],
    assassin: [
      { name:'刺客', desc:'近くの敵1体を素早く突く', hp:185, range:77, cd:0.72, power:7, act:stab },
      { name:'影狩り', desc:'HPが半分以下の敵だけに強襲する', hp:190, range:135, cd:1.1, power:19, act:stab, finisher:true },
    ],
    samurai: [
      { name:'剣客', desc:'一直線に並ぶ敵を斬る', hp:210, range:168, cd:1.65, power:12, act:lineSlash },
      { name:'雷剣士', desc:'近くの敵1体に雷を落とす', hp:195, range:175, cd:1.45, power:14, act:thunder },
    ],
    alchemist: [
      { name:'火薬師', desc:'火炎瓶で地面を燃やす', hp:160, range:320, cd:2.8, power:11, act:flask },
      { name:'氷薬師', desc:'氷の霧を残し、敵の足を遅くする', hp:160, range:270, cd:3.2, power:9, act:flask },
    ],
  };

  function formation(i) {
    // 壁際では片方を縦にずらし、プレイヤーの姿が隠れないようにする。
    const dx = i ? 68 : -68, x = P.x + dx, sign = P.y > ROOM - 92 ? -1 : 1;
    if (x < 18 || x > ROOM - 18) return { x:P.x, y:P.y + sign * 78 };
    return { x, y:P.y + sign * 26 };
  }
  function maxHp(role) { return role.hp + (P.lv - unlock) * 4; }
  function deploy(slot) {
    const hp = maxHp(slot.role);
    slot.unit = { ...formation(slot.i), r:12, lv:P.lv, hp, maxHp:hp,
      face:slot.i ? 1 : -1, inv:1.5, swing:0, cd:0.35 + slot.i * 0.28, born:S.t };
    slot.backAt = 0;
    const { x, y } = slot.unit;
    S.fx.push({ k:'ring', x, y, R:46, c:slot.color, t:0, dur:0.55 });
    burst(x, y, slot.color, 12);
  }
  function levelUp() {
    if (P.lv < unlock) return;
    if (!S.allies.length) {
      S.allies = roles[P.cls.id].map((role, i) => ({
        role, i, ty:P.cls.aff[i], color:i ? '#9dcaff' : '#7bf0c2',
      }));
      for (const slot of S.allies) deploy(slot);
      return;
    }
    for (const { role, unit } of S.allies) {
      if (!unit) continue;
      unit.lv = P.lv;
      unit.maxHp = maxHp(role);
    }
  }
  function hurt(slot, raw) {
    const u = slot.unit;
    if (!u || u.inv > 0 || S.mode !== 'play') return;
    const damage = Math.max(1, Math.round(raw * 0.75));
    u.hp = Math.max(0, u.hp - damage);
    u.inv = 0.7;
    if (u.hp > 0) {
      addText(u.x, u.y - 35, '-' + damage, '#ffb39a');
      return;
    }
    burst(u.x, u.y, slot.color, 18);
    addText(u.x, u.y - 32, slot.role.name + ' 退場', slot.color, 16);
    slot.unit = null;
    slot.backAt = S.t + cooldown;
  }
  function collide(source, projectile = false) {
    for (const slot of S.allies) {
      const u = slot.unit;
      if (!u || d2(source.x, source.y, u.x, u.y) >= (source.r + u.r - 3) ** 2) continue;
      hurt(slot, source.dmg);
      if (projectile) return true;
    }
    return false;
  }
  function remaining(slot) { return Math.max(0, Math.ceil(slot.backAt - S.t)); }

  function follow(u, i, dt) {
    const home = formation(i);
    const dx = home.x - u.x, dy = home.y - u.y, dist = Math.hypot(dx, dy);
    u.moving = dist > 2;
    if (u.moving) {
      const step = Math.min(1, (P.st.spd + 60 + dist * 3) * dt / dist);
      u.x += dx * step; u.y += dy * step;
      if (u.swing <= 0 && Math.abs(dx) > 1) u.face = Math.sign(dx);
    }
  }
  function target(u, role) {
    if (!role.finisher) return nearest(u.x, u.y, role.range);
    let best = null, distance = role.range ** 2;
    for (const e of S.enemies) {
      if (e.dead || e.hp > e.maxHp / 2) continue;
      const d = d2(u.x, u.y, e.x, e.y);
      if (d < distance) { distance = d; best = e; }
    }
    return best;
  }
  function update(dt) {
    for (const slot of S.allies) {
      const { unit:u, role, i, ty } = slot;
      if (!u) {
        if (S.t >= slot.backAt) {
          deploy(slot);
          addText(slot.unit.x, slot.unit.y - 36, role.name + ' 参戦', slot.color, 16);
        }
        continue;
      }
      u.inv -= dt; u.swing -= dt; u.cd -= dt;
      follow(u, i, dt);
      if (u.cd > 0) continue;
      const t = target(u, role);
      if (!t) { u.cd = 0.1; continue; }
      u.cd = role.cd; u.swing = 0.25;
      u.face = t.x < u.x ? -1 : 1;
      u.aim = Math.atan2(t.y - u.y, t.x - u.x);
      role.act(u, t, role.power * lvGrow(), ty, role);
    }
  }

  // 既存の命中・撃破処理を通す。経験値、属性ボーナス、ドロップは本人と共通。
  function cleave(u, t, dmg, ty, role) {
    const half = 1.12, R = role.range;
    for (const e of S.enemies) {
      if (e.dead || d2(u.x, u.y, e.x, e.y) > (R + e.r) ** 2) continue;
      if (angDiff(Math.atan2(e.y - u.y, e.x - u.x), u.aim) <= half) hitEnemy(e, dmg, ty, { from:u });
    }
    S.fx.push({ k:'arc', x:u.x, y:u.y, a:u.aim, half, R, c:DT[ty].c, t:0, dur:0.22 });
  }
  function bash(u, t, dmg, ty) {
    hitEnemy(t, dmg, ty, { from:u, kb:360 });
    S.fx.push({ k:'slam', x:t.x, y:t.y, R:36, c:DT[ty].c, t:0, dur:0.28 });
  }
  function guard(u, t, dmg, ty, role) {
    explodeAt(u.x, u.y, role.range, dmg, ty, { kb:290, fx:'slam' });
  }
  function shot(u, t, dmg, ty, role) {
    const sp = role.homing ? 365 : role.boom ? 405 : 560;
    shoot({ k:role.homing || role.boom ? 'ball' : 'arrow', x:u.x, y:u.y,
      vx:Math.cos(u.aim) * sp, vy:Math.sin(u.aim) * sp, sp, dmg, ty,
      pierce:role.pierce || 0, homing:role.homing, boom:role.boom });
  }
  function vortex(u, t, dmg, ty) { explodeAt(t.x, t.y, 59, dmg, ty); }
  function chain(u, t, dmg, ty) {
    const pts = [[u.x, u.y], [t.x, t.y]];
    hitEnemy(t, dmg, ty, { from:u });
    const next = nearest(t.x, t.y, 145, new Set([t]));
    if (next) {
      pts.push([next.x, next.y]);
      hitEnemy(next, dmg, ty, { from:t });
    }
    S.fx.push({ k:'bolt', pts, t:0, dur:0.32 });
  }
  function pillar(u, t, dmg, ty) {
    explodeAt(t.x, t.y, 46, dmg, ty, { fx:'pillar' });
  }
  function stab(u, t, dmg, ty) {
    hitEnemy(t, dmg, ty, { from:u, kb:20 });
    S.fx.push({ k:'stab', x:u.x, y:u.y, x2:t.x, y2:t.y, c:DT[ty].c, t:0, dur:0.16 });
  }
  function lineSlash(u, t, dmg, ty, role) {
    const x2 = u.x + Math.cos(u.aim) * role.range, y2 = u.y + Math.sin(u.aim) * role.range;
    for (const e of S.enemies) {
      if (!e.dead && segDist(u.x, u.y, x2, y2, e.x, e.y) < 13 + e.r) hitEnemy(e, dmg, ty, { from:u });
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
  return { unlock, cooldown, roles, levelUp, hurt, collide, remaining, update };
})();
