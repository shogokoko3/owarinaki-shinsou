'use strict';
// Lv.30の仲間。1枠につき1人、召喚士の精霊・死霊とは独立して管理する。
const Allies = (() => {
  const unlock = 30, cooldown = 60;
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
      familiar(22,'日輪鹿','holy',3,'聖なる光の柱で攻撃する',pillar,290,2,13,'soar'),
      familiar(23,'冥火','dark',3,'敵の足元に闇の渦を開く',vortex,285,2,13,'soar'),
      familiar(24,'九尾','holy',3,'敵を追う光弾を放つ',shot,360,1.1,11,'cast',{homing:6}),
      familiar(25,'星喰竜','dark',3,'爆発する暗黒弾を放つ',shot,335,1.8,12,'soar',{boom:63}),
    ],
    ranger: [
      familiar(26,'ハリネズミ','pierce',1,'鋭い針で近くの敵を突く',stab,100,.85,8,'leap'),
      familiar(2,'月兎','holy',1,'敵を追う光弾を放つ',shot,315,1.3,10,'hop',{homing:4}),
      familiar(27,'白梟','pierce',1,'羽根を素早く飛ばす',shot,340,.95,8,'soar'),
      familiar(3,'翠鷹','pierce',2,'最大3体を貫く羽根を飛ばす',shot,420,1.3,9,'soar',{pierce:2}),
      familiar(4,'氷晶狐','ice',2,'氷の矢で敵を遅くする',shot,350,1.1,9,'cast'),
      familiar(28,'角鹿','blunt',2,'角で敵1体を押し返す',bash,105,1.35,13,'charge'),
      familiar(9,'影豹','dark',3,'飛びかかって敵を突く',stab,145,.8,9,'leap'),
      familiar(29,'大熊','slash',3,'爪で前方の敵を薙ぎ払う',cleave,115,1.35,13,'leap'),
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
      tile:30+i, motion:'leap', ty, hp:185, range:160, cd:1, power:11, act:ninjutsu,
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

  function formation(i) {
    // 壁際では片方を縦にずらし、プレイヤーの姿が隠れないようにする。
    const dx = i ? 68 : -68, x = P.x + dx, sign = P.y > ROOM - 92 ? -1 : 1;
    if (x < 18 || x > ROOM - 18) return { x:P.x, y:P.y + sign * 78 };
    return { x, y:P.y + sign * 26 };
  }
  function maxHp(role) { return role.hp + (P.lv - unlock) * 4; }
  function deploy(slot) {
    const id = P.cls.id, list = roles[id];
    // 同時復帰も1枠ずつ解決する。退場中の相方は抽選の対象から外さない。
    const other = S.allies[1 - slot.i];
    slot.role = pools[id] ? pick(list.filter(r => !other.unit || r !== other.role)) : list[slot.i];
    slot.ty = slot.role.ty;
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
      S.allies = ['#7bf0c2','#9dcaff'].map((color, i) => ({ i, color, unit:null }));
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
  function update(dt) {
    for (const slot of S.allies) {
      const { unit:u, role, i, ty } = slot;
      if (!u) {
        if (S.t >= slot.backAt) {
          deploy(slot);
          addText(slot.unit.x, slot.unit.y - 36, slot.role.name + ' 参戦', slot.color, 16);
        }
        continue;
      }
      u.inv -= dt; u.swing -= dt; u.cd -= dt;
      follow(u, i, dt);
      if (u.cd > 0) continue;
      const t = nearest(u.x, u.y, role.range);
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
  function ninjutsu(u, t, dmg, ty) {
    hitEnemy(t, dmg, ty, { from:u, kb:20, ninjutsu:true });
    S.fx.push({ k:'stab', x:u.x, y:u.y, x2:t.x, y2:t.y, c:DT[ty].c, t:0, dur:0.18 });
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
  return { unlock, cooldown, roles, pools, levelUp, hurt, collide, remaining, update };
})();
