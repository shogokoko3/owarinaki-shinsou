'use strict';
/* =========================================================
   終わりなき深淵 — データ定義
   属性・職業・敵・ボス・装備・強化・熟練度
   ========================================================= */

// ---- ダメージ属性（8種）----
const DT = {
  slash:   { name: '斬撃', k: '斬', c: '#ece8f4' },
  pierce:  { name: '刺突', k: '刺', c: '#a8e36e' },
  blunt:   { name: '打撃', k: '打', c: '#eaa65c' },
  fire:    { name: '炎',   k: '炎', c: '#ff6b3d' },
  ice:     { name: '氷',   k: '氷', c: '#63d2ff' },
  thunder: { name: '雷',   k: '雷', c: '#ffe24b' },
  holy:    { name: '聖',   k: '聖', c: '#fff3b0' },
  dark:    { name: '闇',   k: '闇', c: '#b67dff' },
};
const DT_KEYS = Object.keys(DT);
const DT_PREFIX = {
  slash: '鋭刃の', pierce: '穿ちの', blunt: '剛撃の', fire: '業火の',
  ice: '氷結の', thunder: '雷鳴の', holy: '聖光の', dark: '漆黒の',
};

// 得意属性のボーナス（熟練度で伸びる）
const AFF_DMG = 1.3, AFF_DMG_M = 1.4;   // ダメージ倍率（熟練度3で1.4）
const AFF_XP = 1.5, AFF_XP_M = 1.8;     // 経験値倍率（熟練度8で1.8）
const AFF_HITS = 3, AFF_WAIT = 6;
// 得意技は職業ではなくダメージ属性に対応。進化で習得した属性にも同じ技が付く。
const AFF_SKILLS = {
  slash:   {name:'月輪斬', radius:120, power:1.1, execute:.4, desc:'広い円を描いて斬る。残りHPが40%以下の敵にはボスも含めて威力2倍。'},
  pierce:  {name:'星穿ち', radius:26, power:1.8, reach:700, desc:'一直線に何体でも貫く。貫くたびに次の敵への威力が25%ずつ上がり、5体目以降は2倍。'},
  blunt:   {name:'砕岩震', radius:140, power:1.5, breakTime:3, breakBonus:.2, desc:'周囲を吹き飛ばし、ボスも破甲状態にする。3秒間、本人と味方の直接攻撃が20%強くなる。'},
  fire:    {name:'紅蓮華', radius:87, power:.65, desc:'炎の花が炸裂し、2秒間、地面を焼く。'},
  ice:     {name:'氷晶牢', radius:104, power:.7, desc:'氷晶で周囲を攻撃。ボス以外の移動を1.4秒止める。'},
  thunder: {name:'天雷鎖', radius:182, power:.85, desc:'着弾点から雷が枝分かれし、範囲内の敵すべてに命中。'},
  holy:    {name:'光の護封', radius:96, power:.7, desc:'光の柱で攻撃。4秒以内に自分が受ける次の一撃を35%軽減。'},
  dark:    {name:'黒星渦', radius:132, power:.7, desc:'闇の渦で攻撃し、ボス以外の敵を中心へ引き寄せる。'}
};
// 敵の弱点・耐性
const WEAK_MULT = 1.5, RESIST_MULT = 0.5;

// ---- 職業（8種）----
// 得意属性は8属性がそれぞれ2職業ずつになるよう配分
const CLASSES = [
  {
    id: 'warrior', name: '戦士', role: '近接・耐久', aff: ['slash', 'blunt'], wkind: '大剣',
    desc: '大剣で前方の敵をまとめて薙ぎ払う。体力と防御が高く、群れに囲まれても粘り強い。',
    base: { hp: 150, armor: 4, spd: 150, crit: 0.05, regen: 0.4 },
    attack: { id: 'cleave', name: '薙ぎ払い', desc: '前方の広い扇状を斬りつける' },
    skill: { id: 'quake', name: '大地割り', dtype: 'blunt', cd: 8, desc: '地面を叩き割り、周囲の敵に大ダメージを与えて吹き飛ばす' },
    start: {
      weapon: { name: '鉄の大剣', dtype: 'slash', dmg: 20, cd: 0.95 },
      armor: { name: '革の鎧', hp: 20, arm: 2 },
      acc: { name: '闘志の腕輪', mods: [{ s: 'atk', v: 0.08 }] },
    },
    look: { body: '#b8443a', trim: '#6e2620', leg: '#3b2f2a' },
  },
  {
    id: 'summoner', name: '召喚士', role: '召喚・遠隔', aff: ['holy', 'dark'], wkind: '霊杖',
    desc: '影の精霊を呼び出して戦わせる。本人は打たれ弱いが、精霊の数で押し切る。切り札は光の大精霊。',
    base: { hp: 105, armor: 1, spd: 145, crit: 0.05, regen: 0.3 },
    attack: { id: 'spirits', name: '精霊の使役', desc: '精霊が自動で敵に飛びかかる（精霊は装備中の武器の属性で攻撃）' },
    skill: { id: 'archon', name: '光の大精霊', dtype: 'holy', cd: 14, desc: '10秒間、聖なる爆発を起こす大精霊を呼び出す' },
    start: {
      weapon: { name: '黒檀の霊杖', dtype: 'dark', dmg: 12, cd: 0.9 },
      armor: { name: '祈祷のローブ', hp: 10, arm: 1 },
      acc: { name: '契約の指輪', mods: [{ s: 'summon', v: 1 }] },
    },
    look: { body: '#5b3f8c', trim: '#3a2760', leg: '#2a2236' },
  },
  {
    id: 'ranger', name: 'レンジャー', role: '遠隔・機動', aff: ['pierce', 'ice'], wkind: '弓',
    desc: '距離を取って矢を射ち続ける。足が速く、逃げながら戦うのが得意。',
    base: { hp: 105, armor: 1, spd: 165, crit: 0.08, regen: 0.3 },
    attack: { id: 'arrow', name: '速射', desc: '主矢は射線上の敵を何体でも一直線に貫く。威力70%の副矢は別の敵を追尾し、貫いた先のもう1体にも当たる。ボスから離れると刺突の狙撃矢を追加。威力は弓の最大20%（深淵の守護者には最大120%）' },
    skill: { id: 'frostrain', name: '氷結の矢雨', dtype: 'ice', cd: 7, desc: '全方位に氷の矢を20本放ち、当たった敵を鈍らせる' },
    start: {
      weapon: { name: '狩人の弓', dtype: 'pierce', dmg: 13, cd: 0.55 },
      armor: { name: '革のマント', hp: 12, arm: 1 },
      acc: { name: '鷹の羽根', mods: [{ s: 'spd', v: 0.08 }] },
    },
    look: { body: '#3f7d43', trim: '#2a5a2f', leg: '#3b3226' },
  },
  {
    id: 'mage', name: '魔導士', role: '遠隔・範囲', aff: ['fire', 'thunder'], wkind: '魔杖',
    desc: '炎と雷で敵の群れを焼き払う。火力は随一だが、体はとても脆い。',
    base: { hp: 115, armor: 1, spd: 145, crit: 0.05, regen: 0.3 },
    attack: { id: 'fireball', name: '魔弾', desc: '着弾すると爆発する魔弾を放つ' },
    skill: { id: 'chain', name: '連鎖雷', dtype: 'thunder', cd: 6, desc: '雷が敵から敵へ最大7体まで連鎖する' },
    start: {
      weapon: { name: '火蜥蜴の魔杖', dtype: 'fire', dmg: 21, cd: 0.9 },
      armor: { name: '魔導士のローブ', hp: 10, arm: 0 },
      acc: { name: '魔力の宝珠', mods: [{ s: 'cdr', v: 0.10 }] },
    },
    look: { body: '#3c5fb8', trim: '#26407f', leg: '#2a2a3a' },
  },
  {
    id: 'paladin', name: '聖騎士', role: '近接・回復', aff: ['holy', 'blunt'], wkind: '戦槌',
    desc: '重装備で前線に立ち、聖なる力で傷を癒やす。足は遅いが、最も倒れにくい。',
    base: { hp: 160, armor: 5, spd: 135, crit: 0.03, regen: 0.6 },
    attack: { id: 'smash', name: '戦槌打ち', desc: '近くの敵を叩き潰して押し返す' },
    skill: { id: 'sanctuary', name: '聖域', dtype: 'holy', cd: 14, desc: '6秒間、足元に聖域を張る。敵を焼き、自分の体力を回復する' },
    start: {
      weapon: { name: '聖銀の戦槌', dtype: 'blunt', dmg: 22, cd: 1.1 },
      armor: { name: '聖印の大盾', hp: 28, arm: 3 },
      acc: { name: '祈りの首飾り', mods: [{ s: 'regen', v: 1 }] },
    },
    look: { body: '#c9ccd6', trim: '#d9b44a', leg: '#6b6f7c' },
  },
  {
    id: 'assassin', name: '暗殺者', role: '近接・会心', aff: ['pierce', 'dark'], wkind: '双短剣',
    desc: '素早い連撃と会心で急所を貫く。影渡りで包囲を一瞬で抜けられる。',
    base: { hp: 115, armor: 3, spd: 170, crit: 0.15, regen: 0.3 },
    attack: { id: 'stab', name: '連撃', desc: '近くの敵を最大3体まで連続で突く。3体目は威力60%。敵が1体なら2連撃' },
    skill: { id: 'shadow', name: '影渡り', dtype: 'dark', cd: 4.5, desc: '移動方向に駆け抜け、通り道の敵を切り裂く。突進中とその後0.4秒間、自分と仲間が無敵になる' },
    start: {
      weapon: { name: '双短剣', dtype: 'pierce', dmg: 9, cd: 0.32 },
      armor: { name: '影の外套', hp: 8, arm: 1 },
      acc: { name: '毒蛾の指輪', mods: [{ s: 'crit', v: 0.08 }] },
    },
    look: { body: '#34343f', trim: '#c8323c', leg: '#1f1f26' },
  },
  {
    id: 'samurai', name: '侍', role: '近接・一閃', aff: ['slash', 'thunder'], wkind: '刀',
    desc: '一直線の居合で敵の列をまとめて断つ。雷光一閃は攻めと逃げを兼ねる切り札。',
    base: { hp: 140, armor: 3, spd: 155, crit: 0.10, regen: 0.4 },
    attack: { id: 'iai', name: '居合', desc: '前方へ長く鋭い一閃を放つ' },
    skill: { id: 'raiko', name: '雷光一閃', dtype: 'thunder', cd: 6, desc: '雷をまとって敵の群れを突き抜け、通り道を斬る。突進中とその後0.3秒間、自分と仲間が無敵になる' },
    start: {
      weapon: { name: '無銘の打刀', dtype: 'slash', dmg: 26, cd: 1.0 },
      armor: { name: '胴丸', hp: 16, arm: 2 },
      acc: { name: '雷神のお守り', mods: [{ s: 'aspd', v: 0.08 }] },
    },
    look: { body: '#2f3f6e', trim: '#b8323c', leg: '#1f2433' },
  },
  {
    id: 'alchemist', name: '錬金術師', role: '投擲・設置', aff: ['fire', 'ice'], wkind: '投擲瓶',
    desc: '爆発と冷気で場を支配する。燃える床と凍える霧で、群れをまとめて削る。',
    base: { hp: 115, armor: 2, spd: 150, crit: 0.05, regen: 0.3 },
    attack: { id: 'flask', name: '爆薬瓶', desc: '敵の足元へ瓶を投げて爆発させ、しばらく残る床を作る' },
    skill: { id: 'frostfog', name: '冷気の霧', dtype: 'ice', cd: 10, desc: '周囲に冷気の霧を3つ撒き、敵を凍えさせ続ける' },
    start: {
      weapon: { name: '火薬の投擲瓶', dtype: 'fire', dmg: 17, cd: 1.05 },
      armor: { name: '錬金術師のコート', hp: 12, arm: 1 },
      acc: { name: '調合ポーチ', mods: [{ s: 'area', v: 0.15 }] },
    },
    look: { body: '#8a5a32', trim: '#5c3a1e', leg: '#3a2c22' },
  },
];
const CLS = Object.fromEntries(CLASSES.map(c => [c.id, c]));

// ---- 敵 ----
// xp: 倒したときの基本経験値（敵ごとに違う） / from: 出現し始めるウェーブ / w: 出やすさ
const ENEMIES = {
  slime:    { name: 'スライム',   hp: 14,  spd: 52,  dmg: 6,  xp: 1,  r: 13, c: '#5cc46a', weak: ['fire'], resist: [], from: 1, w: 10 },
  bat:      { name: 'コウモリ',   hp: 9,   spd: 115, dmg: 5,  xp: 2,  r: 10, c: '#8b6cc0', weak: ['thunder', 'pierce'], resist: [], from: 1, w: 7 },
  goblin:   { name: 'ゴブリン',   hp: 24,  spd: 78,  dmg: 8,  xp: 3,  r: 13, c: '#86b03c', weak: ['slash', 'dark'], resist: [], from: 2, w: 8 },
  skeleton: { name: 'スケルトン', hp: 34,  spd: 68,  dmg: 10, xp: 5,  r: 13, c: '#e9e3cf', weak: ['blunt', 'holy'], resist: ['pierce'], from: 3, w: 7 },
  wisp:     { name: '鬼火',       hp: 26,  spd: 96,  dmg: 9,  xp: 6,  r: 12, c: '#ff8a3a', weak: ['ice'], resist: ['fire'], from: 4, w: 5 },
  ghost:    { name: 'ゴースト',   hp: 30,  spd: 72,  dmg: 11, xp: 7,  r: 14, c: '#c6e4ff', weak: ['holy', 'fire'], resist: ['slash', 'pierce'], from: 4, w: 5 },
  orc:      { name: 'オーク',     hp: 80,  spd: 58,  dmg: 16, xp: 10, r: 18, c: '#5f8a3a', weak: ['pierce', 'dark'], resist: ['blunt'], from: 6, w: 5, kb: 0.6 },
  darkmage: { name: '闇の術師',   hp: 44,  spd: 55,  dmg: 12, xp: 12, r: 13, c: '#7444b0', weak: ['slash', 'pierce'], resist: ['dark'], from: 6, w: 3, ranged: { cd: 2.6, spd: 190, range: 330 } },
  golem:    { name: 'ゴーレム',   hp: 200, spd: 40,  dmg: 22, xp: 20, r: 23, c: '#8d8472', weak: ['thunder', 'blunt'], resist: ['slash', 'pierce'], from: 8, w: 3, kb: 0.35 },
  fiend:    { name: '悪魔',       hp: 120, spd: 92,  dmg: 20, xp: 25, r: 17, c: '#c93c3c', weak: ['holy', 'thunder'], resist: ['fire', 'ice'], from: 11, w: 3, kb: 0.7 },
};

// ---- ボス（5階ごと）----
// tier: 出てくるウェーブ（0=5・1=10・2=15・3=20）。同じ段の3体からまだ会っていないものが選ばれ、
// 25以降の守護者は descent.js で追加する。無限では全員が候補。
// pat（攻撃の型）
//  summon: 手下を呼ぶ / charge: 予告して突進 / trail: 燃える跡を残して突進 / ring: 全方位に弾 / spiral: 渦巻きの弾
//  fan: 扇状の弾を数回 / meteor: 足元に落下物 / nova: 力をためて周りを吹き飛ばす / lines: 光線を数本
//  leap: 跳びかかる / blink: 消えてそばに現れ、全方位に弾 / wall: すき間のある弾の壁
const BOSSES = [
  { id: 'skelking',    tier: 0, name: '骸骨王',       title: '死者を統べる王',   hp: 340, spd: 62, dmg: 9, xp: 150, r: 34, c: '#efe6cc', weak: ['blunt', 'holy'], resist: ['dark'], pat: ['summon', 'charge', 'ring'], minion: 'skeleton' },
  { id: 'slimequeen',  tier: 0, name: 'スライムの女王', title: '沼の底の女王',   hp: 380, spd: 55, dmg: 8, xp: 150, r: 38, c: '#4fbf6a', weak: ['fire', 'ice'], resist: ['blunt'], pat: ['leap', 'summon', 'ring'], minion: 'slime', mn: 7 },
  { id: 'goblinking',  tier: 0, name: 'ゴブリンの頭目', title: '略奪団の頭',     hp: 320, spd: 80, dmg: 9, xp: 150, r: 32, c: '#86b03c', weak: ['slash', 'dark'], resist: [], pat: ['fan', 'summon', 'charge'], minion: 'goblin' },
  { id: 'flamebeast',  tier: 1, name: '業火の魔獣',   title: '坑道を焼く獣',     hp: 280, spd: 72, dmg: 8, xp: 220, r: 38, c: '#ff6a2e', weak: ['ice'], resist: ['fire'], pat: ['trail', 'ring', 'summon', 'meteor'], minion: 'wisp' },
  { id: 'colossus',    tier: 1, name: '岩窟の巨人',   title: '山を背負う者',     hp: 340, spd: 45, dmg: 9, xp: 220, r: 40, c: '#9a8a74', weak: ['thunder', 'blunt'], resist: ['slash', 'pierce'], pat: ['nova', 'meteor', 'charge'], minion: 'golem' },
  { id: 'frostwyrm',   tier: 1, name: '氷晶竜',       title: '凍てつく息の竜',   hp: 290, spd: 65, dmg: 8, xp: 220, r: 38, c: '#8fd4f0', weak: ['fire', 'thunder'], resist: ['ice'], pat: ['lines', 'fan', 'spiral'], minion: 'wisp' },
  { id: 'abysseye',    tier: 2, name: '深淵の眼',     title: '闇から覗くもの',   hp: 260, spd: 46, dmg: 8, xp: 300, r: 36, c: '#9b5cff', weak: ['holy'], resist: ['dark'], pat: ['spiral', 'lines', 'summon', 'ring'], minion: 'ghost' },
  { id: 'thunderbird', tier: 2, name: '雷鳴の怪鳥',   title: '嵐を連れてくる鳥', hp: 240, spd: 95, dmg: 8, xp: 300, r: 36, c: '#ffe24b', weak: ['pierce', 'ice'], resist: ['thunder'], pat: ['blink', 'meteor', 'fan'], minion: 'bat' },
  { id: 'deathknight', tier: 2, name: '首なし騎士',   title: '主を失った騎士',   hp: 290, spd: 70, dmg: 9, xp: 300, r: 34, c: '#7a8090', weak: ['holy', 'blunt'], resist: ['dark', 'slash'], pat: ['charge', 'lines', 'summon', 'nova'], minion: 'skeleton' },
  { id: 'demonlord',   tier: 3, name: '魔界の公爵',   title: '深淵の玉座の主',   hp: 270, spd: 60, dmg: 9, xp: 400, r: 40, c: '#c93c3c', weak: ['holy', 'ice'], resist: ['fire', 'dark'], pat: ['meteor', 'wall', 'summon', 'spiral'], minion: 'fiend', mn: 3 },
  { id: 'hydra',       tier: 3, name: '多頭の大蛇',   title: '毒の沼の主',       hp: 300, spd: 55, dmg: 8, xp: 400, r: 42, c: '#4f9a6a', weak: ['fire', 'slash'], resist: ['ice', 'pierce'], pat: ['fan', 'trail', 'ring', 'wall'], minion: 'slime' },
  { id: 'fallen',      tier: 3, name: '堕ちた熾天使', title: '光を捨てた天の使い', hp: 260, spd: 75, dmg: 9, xp: 400, r: 36, c: '#d8d0e8', weak: ['dark'], resist: ['holy', 'thunder'], pat: ['lines', 'blink', 'nova', 'wall'], minion: 'ghost' },
];
const BOSS_BY_ID = Object.fromEntries(BOSSES.map(b => [b.id, b]));
const BOSS_TIERS = [0, 1, 2, 3].map(k => BOSSES.filter(b => b.tier === k).map(b => b.id));

// ---- 区域の見た目（5ウェーブごとに変わる）----
const THEMES = [
  { name: '石の回廊', music: 'arcade',   f1: '#2c2731', f2: '#312b37', line: '#1a161e', wall: '#4a4152', wallTop: '#5d5367', light: '#ffb45e' },
  { name: '骨の墓所', music: 'crypt',   f1: '#2e2b25', f2: '#34302a', line: '#1b1915', wall: '#5b5444', wallTop: '#706852', light: '#cfe87e' },
  { name: '溶岩の坑道', music: 'magma', f1: '#33211d', f2: '#3b2620', line: '#1d110d', wall: '#5e3125', wallTop: '#77402f', light: '#ff7a36' },
  { name: '氷の洞', music: 'iceCave',     f1: '#1f2a33', f2: '#24313b', line: '#121a20', wall: '#3d5768', wallTop: '#4f6f84', light: '#9fe2ff' },
  { name: '深淵', music: 'depths',       f1: '#1e1727', f2: '#241c2f', line: '#110c17', wall: '#3f2e57', wallTop: '#53406f', light: '#c58cff' },
];

// ---- 装備 ----
const SLOT_NAME = { weapon: '武器', armor: '防具', acc: '装飾品' };
const RARITY = [
  { name: 'コモン',     c: '#d6d2c4', mods: 0, mult: 1.00 },
  { name: 'アンコモン', c: '#6fd36f', mods: 1, mult: 1.08 },
  { name: 'レア',       c: '#5aa8ff', mods: 2, mult: 1.18 },
  { name: 'エピック',   c: '#c07bff', mods: 3, mult: 1.30 },
  { name: 'レジェンド', c: '#ff9f2e', mods: 4, mult: 1.45 },
];
// 追加効果（pct: 割合表示 / r: 値の幅）
const MODS = {
  atk:    { name: '攻撃力',     pct: true,  r: [0.04, 0.10] },
  aspd:   { name: '攻撃速度',   pct: true,  r: [0.04, 0.10] },
  hp:     { name: '最大HP',     pct: false, r: [10, 28] },
  armor:  { name: '防御',       pct: false, r: [1, 3] },
  spd:    { name: '移動速度',   pct: true,  r: [0.03, 0.07] },
  crit:   { name: '会心率',     pct: true,  r: [0.02, 0.05] },
  area:   { name: '攻撃範囲',   pct: true,  r: [0.05, 0.12] },
  regen:  { name: 'HP再生/秒',  pct: false, r: [0.3, 1.0], dec: 1 },
  xp:     { name: '獲得経験値', pct: true,  r: [0.05, 0.12] },
  cdr:    { name: 'スキル短縮', pct: true,  r: [0.04, 0.09] },
  leech:  { name: '与ダメ吸収', pct: true,  r: [0.01, 0.02] },
  affdmg: { name: '得意属性ダメージ', pct: true, r: [0.06, 0.14] },
  summon: { name: '精霊の数',   pct: false, r: [1, 1] },
};
for (const k of DT_KEYS) MODS['dt_' + k] = { name: DT[k].name + 'ダメージ', pct: true, r: [0.08, 0.18] };

const ARMOR_NAMES = ['革の鎧', '鎖帷子', '鋼の胸当て', '霊布のローブ', '竜鱗の鎧', '影織りの外套', '聖別の鎧', '魔紋の法衣', '骨の鎧', '旅人の外套'];
const ACC_PRE = ['古びた', '輝く', '王家の', '深淵の', '星の', '獣の', '賢者の', '血の'];
const ACC_NAMES = ['指輪', '護符', '首飾り', '腕輪', '耳飾り', 'お守り'];
const BAG_MAX = 12;

// ---- レベルアップ時の強化 ----
const UPGRADES = [
  { id: 'might',  name: '剛力',   icon: '攻', desc: '攻撃力 +12%',               max: 8, f: p => { p.up.atk += 0.12; } },
  { id: 'haste',  name: '迅速',   icon: '速', desc: '攻撃速度 +10%',             max: 6, f: p => { p.up.aspd += 0.10; } },
  { id: 'vital',  name: '頑健',   icon: '命', desc: '最大HP +25（その分回復）',  max: 8, f: p => { p.up.hp += 25; } },
  { id: 'swift',  name: '俊足',   icon: '足', desc: '移動速度 +8%',              max: 5, f: p => { p.up.spd += 0.08; } },
  { id: 'reach',  name: '広域',   icon: '域', desc: '攻撃範囲 +12%',             max: 5, f: p => { p.up.area += 0.12; } },
  { id: 'keen',   name: '鷹の目', icon: '会', desc: '会心率 +6%（会心は2倍）',   max: 5, f: p => { p.up.crit += 0.06; } },
  { id: 'focus',  name: '集中',   icon: '技', desc: 'スキルの再使用時間 -12%',   max: 4, f: p => { p.up.cdr += 0.12; } },
  { id: 'power',  name: '奥義',   icon: '奥', desc: 'スキルの威力 +30%',         max: 4, f: p => { p.up.skill += 0.30; } },
  { id: 'leech',  name: '吸命',   icon: '吸', desc: '与えたダメージの2%を回復（1秒に最大HPの4%まで）', max: 4, f: p => { p.up.leech += 0.02; } },
  { id: 'wisdom', name: '叡智',   icon: '知', desc: '獲得経験値 +12%',           max: 5, f: p => { p.up.xp += 0.12; } },
  { id: 'guard',  name: '鉄壁',   icon: '守', desc: '防御 +3',                   max: 6, f: p => { p.up.armor += 3; } },
  { id: 'regen',  name: '再生',   icon: '癒', desc: 'HP再生 +1/秒',              max: 5, f: p => { p.up.regen += 1; } },
  { id: 'affin',  name: '得意の極意', icon: '極', desc: null, max: 5, aff: true, f: p => { p.up.affdmg += 0.15; } },
];

// ---- サブ武器（属性ごとに1つ）----
const SUBS = {
  blades:  { name: '回転刃',   dtype: 'slash',   lvText: ['刃が身の回りを回り続ける', '刃が2枚になる', '威力 +30%・回転が速くなる', '刃が3枚になる', '刃が4枚になる'] },
  javelin: { name: '投げ槍',   dtype: 'pierce',  lvText: ['近くの敵へ貫通する槍を投げる', '貫通 +1・威力上昇', '2本同時に投げる', '貫通 +1・威力上昇', '3本同時に投げる'] },
  shock:   { name: '衝撃波',   dtype: 'blunt',   lvText: ['周囲に衝撃波を放ち、敵を押し返す', '範囲拡大・間隔短縮', '威力上昇・範囲拡大', '範囲拡大・間隔短縮', '巨大な衝撃波になる'] },
  pillar:  { name: '火柱',     dtype: 'fire',    lvText: ['敵の足元に火柱を上げる（燃焼）', '火柱が2本になる', '威力上昇・間隔短縮', '火柱が3本になる', '火柱が4本になる'] },
  shards:  { name: '氷の礫',   dtype: 'ice',     lvText: ['全方位に氷の礫を飛ばす（鈍足）', '礫が4つになる', '礫が5つになる', '礫が6つになる', '礫が8つになる'] },
  bolt:    { name: '落雷',     dtype: 'thunder', lvText: ['周囲の敵に雷を落とす', '落雷が2つになる', '威力上昇・間隔短縮', '落雷が3つになる', '落雷が4つになる'] },
  halo:    { name: '光の輪',   dtype: 'holy',    lvText: ['周りの敵を聖なる光で焼き続ける', '範囲・威力上昇', '範囲・威力上昇', '範囲・威力上昇', '範囲・威力が大きく上昇'] },
  curse:   { name: '呪いの弾', dtype: 'dark',    lvText: ['敵を追いかける呪いの弾を放つ', '弾が2つになる', '威力上昇・間隔短縮', '弾が3つになる', '威力・速度上昇'] },
};
const SUB_MAX = 4, SUB_LV_MAX = 5;

// ---- 進化（5段階）----
// レベルアップで選んだ強化とサブ武器は、職業ごとに3つある進化の道のどれかにつながっている。
// 1段階目（Lv10）の強化を選び終えたとき、いちばん多く選んだ道へ進化する（同点なら最後に選んだ道）。
// その後は同じ道のまま Lv20・30・40・50 で姿が変わり、強くなっていく。
// 3つ目の道（gain）は、その属性が新しく得意属性に加わる。
const EVO_LVS = [10, 20, 30, 40, 50];
const EVO_MAX = EVO_LVS.length;
const EVO_ROMAN = ['', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ'];
// 段階ごとの能力の上乗せ（道の st にこの倍率を掛ける。精霊の数だけは1段階目の分のみ）
const EVO_ST_M = [0, 1, 1.5, 2, 2.5, 3];
// 段階ごとの特性の強さ [1つ目の特性, 2つ目の特性]（0 はまだ持っていない）
const EVO_TR_LV = [[0, 0], [1, 0], [2, 0], [2, 1], [3, 2], [4, 3]];
// 5段階目「極み」
const EVO_PEAK = { atk: 0.2, hp: 0.15 };
const UP_GROUPS = {
  atk: { name: '攻めの強化', ups: ['might', 'haste', 'keen', 'affin'] },
  def: { name: '守りの強化', ups: ['vital', 'guard', 'regen', 'leech'] },
  tec: { name: '技の強化', ups: ['focus', 'power', 'reach', 'swift', 'wisdom'] },
};
// 特性の種類
//  echo: 通常攻撃がもう一度出る / nova: 周囲に衝撃波 / storm: 画面内の敵に一撃 / aura: 周りを焼き続ける
//  execute: 弱った敵に大ダメージ / rage: 傷つくほど強くなる / raise: 倒した敵が死霊になる
//  vamp: 倒すと回復 / retaliate: 被弾で反撃 / skillnova: スキルと同時に爆発
// tr は1段階目で、tr2 は3段階目で得る。
const EVOS = {
  warrior: [
    { id: 'kensei', names: ['剣士', '剣聖', '剣王', '剣帝', '天剣'], dt: 'slash', subs: ['blades', 'javelin', 'shards'], grp: 'atk',
      desc: '剣の道を極めていく者。薙ぎ払いが途切れず続く。',
      st: { atk: 0.12, crit: 0.08 }, tr: { k: 'echo', p: 0.3 }, tr2: { k: 'execute', th: 0.3, mult: 1.5 },
      look: { body: '#d9d4e2', trim: '#c9a24a', leg: '#4a4652', aura: '#ffffff' } },
    { id: 'hakai', names: ['重戦士', '豪傑', '破壊王', '覇王', '天崩'], dt: 'blunt', subs: ['shock', 'curse', 'bolt'], grp: 'def',
      desc: '大地を砕く剛の者。立っているだけで衝撃が広がる。',
      st: { hp: 50, armor: 3 }, tr: { k: 'nova', dt: 'blunt', every: 2.5, R: 170, mult: 1.5 }, tr2: { k: 'retaliate', dt: 'blunt', R: 150, mult: 1.6 },
      look: { body: '#6e2a24', trim: '#e0b44a', leg: '#2a201c', aura: '#eaa65c' } },
    { id: 'maken', names: ['火刃の剣士', '魔剣士', '業火の魔剣士', '魔剣王', '煉獄王'], dt: 'fire', gain: true, subs: ['pillar', 'halo'], grp: 'tec',
      desc: '剣に炎を宿した異端の戦士。炎が新たな得意属性になる。',
      st: { skill: 0.4, area: 0.12 }, tr: { k: 'storm', dt: 'fire', every: 2.0, n: 3, mult: 1.4 }, tr2: { k: 'skillnova', dt: 'fire', R: 170, mult: 2.5 },
      look: { body: '#3a3550', trim: '#ff6b3d', leg: '#24202e', aura: '#ff6b3d' } },
  ],
  summoner: [
    { id: 'seirei', names: ['光霊術師', '聖霊術師', '天霊術師', '聖霊王', '熾天の主'], dt: 'holy', subs: ['halo', 'shock', 'shards'], grp: 'def',
      desc: '聖なる霊と心を通わせる者。光が身を包み、近づく敵を焼く。',
      st: { hp: 35, regen: 1.5 }, tr: { k: 'aura', dt: 'holy', R: 125, mult: 0.3 }, tr2: { k: 'nova', dt: 'holy', every: 3.0, R: 170, mult: 1.2 },
      look: { body: '#e6dfc2', trim: '#d9b44a', leg: '#6b6552', aura: '#fff3b0' } },
    { id: 'shiryou', names: ['屍術師', '死霊術師', '亡者の主', '死霊王', '冥王'], dt: 'dark', subs: ['curse', 'blades', 'javelin'], grp: 'atk',
      desc: '死者を従える者。倒した敵が死霊となって味方に加わる。',
      st: { atk: 0.12 }, tr: { k: 'raise', p: 0.15, max: 4, life: 9 }, tr2: { k: 'aura', dt: 'dark', R: 120, mult: 0.25 },
      look: { body: '#24202e', trim: '#7ee08a', leg: '#16141c', aura: '#7ee08a' } },
    { id: 'raiyrei', names: ['雷の呼び手', '雷霊使い', '雷霊の主', '雷霊王', '天雷の主'], dt: 'thunder', gain: true, subs: ['bolt', 'pillar'], grp: 'tec',
      desc: '雷の精霊と契約した者。精霊が1体増え、雷が新たな得意属性になる。',
      st: { summon: 1, cdr: 0.1 }, tr: { k: 'storm', dt: 'thunder', every: 1.8, n: 2, mult: 1.5 }, tr2: { k: 'skillnova', dt: 'thunder', R: 180, mult: 2.5 },
      look: { body: '#2f4f8c', trim: '#ffe24b', leg: '#1f2a44', aura: '#ffe24b' } },
  ],
  ranger: [
    { id: 'sogeki', names: ['射手', '狙撃手', '鷹の目', '弓聖', '天弓'], dt: 'pierce', subs: ['javelin', 'blades', 'curse'], grp: 'atk',
      desc: '貫通特化。主矢の幅が広がり、射線の両脇まで射抜く。弱った敵に大ダメージを与える。',
      st: { crit: 0.1, atk: 0.08 }, tr: { k: 'execute', th: 0.4, mult: 1.7 }, tr2: { k: 'echo', p: 0.25 },
      look: { body: '#2f5a33', trim: '#c9a24a', leg: '#2a2418', aura: '#a8e36e' } },
    { id: 'hyouka', names: ['霜の射手', '氷華の射手', '吹雪の狩人', '氷華王', '氷獄の主'], dt: 'ice', subs: ['shards', 'shock', 'halo'], grp: 'def',
      desc: '追尾特化。副矢が1体を貫いた後、もう1体を追尾する。周りには氷の波を放ち、敵を鈍らせる。',
      st: { hp: 35, armor: 2 }, tr: { k: 'nova', dt: 'ice', every: 3.0, R: 180, mult: 1.2 }, tr2: { k: 'retaliate', dt: 'ice', R: 150, mult: 1.5 },
      look: { body: '#4f8fb0', trim: '#e8f6ff', leg: '#2a3a46', aura: '#63d2ff' } },
    { id: 'arashi', names: ['雷の狩人', '嵐の狩人', '雷雲の狩人', '嵐王', '天嵐'], dt: 'thunder', gain: true, subs: ['bolt', 'pillar'], grp: 'tec',
      desc: '連射特化。速射3回ごとに威力50%の雷の貫通矢を続けて放つ。雷が新たな得意属性になる。',
      st: { spd: 0.1, aspd: 0.1 }, tr: { k: 'storm', dt: 'thunder', every: 1.7, n: 2, mult: 1.4 }, tr2: { k: 'echo', p: 0.25 },
      look: { body: '#3b4a6b', trim: '#ffe24b', leg: '#232a3a', aura: '#ffe24b' } },
  ],
  mage: [
    { id: 'entei', names: ['炎術師', '炎の大魔導', '炎帝', '獄炎帝', '太陽神'], dt: 'fire', subs: ['pillar', 'curse', 'shock'], grp: 'atk',
      desc: '炎を統べる者。身の回りに炎の波が広がる。',
      st: { atk: 0.12, area: 0.15 }, tr: { k: 'nova', dt: 'fire', every: 2.4, R: 175, mult: 1.6 }, tr2: { k: 'storm', dt: 'fire', every: 2.2, n: 2, mult: 1.2 },
      look: { body: '#a8302a', trim: '#ffcf4a', leg: '#3a1a16', aura: '#ff6b3d' } },
    { id: 'raitei', names: ['雷術師', '雷の大魔導', '雷帝', '雷霆王', '万雷の主'], dt: 'thunder', subs: ['bolt', 'javelin', 'blades'], grp: 'tec',
      desc: '雷を統べる者。絶え間なく雷が降り注ぐ。',
      st: { cdr: 0.15, skill: 0.4 }, tr: { k: 'storm', dt: 'thunder', every: 1.5, n: 3, mult: 1.4 }, tr2: { k: 'skillnova', dt: 'thunder', R: 180, mult: 2.5 },
      look: { body: '#2a2f6b', trim: '#ffe24b', leg: '#1a1c3a', aura: '#ffe24b' } },
    { id: 'hyoushou', names: ['氷の術師', '氷晶の賢者', '氷晶の大賢者', '氷河の主', '絶対零度'], dt: 'ice', gain: true, subs: ['shards', 'halo'], grp: 'def',
      desc: '氷の理に至る賢者。触れた敵を冷気で弾き、氷が新たな得意属性になる。',
      st: { hp: 45, armor: 3 }, tr: { k: 'retaliate', dt: 'ice', R: 160, mult: 1.8 }, tr2: { k: 'aura', dt: 'ice', R: 130, mult: 0.25 },
      look: { body: '#7fc4e0', trim: '#ffffff', leg: '#3a5262', aura: '#63d2ff' } },
  ],
  paladin: [
    { id: 'seija', names: ['祈りの騎士', '聖者', '大聖者', '光の使徒', '救世主'], dt: 'holy', subs: ['halo', 'shards', 'bolt'], grp: 'tec',
      desc: '祈りで闇を払う者。聖なる光が周りの敵を焼く。',
      st: { regen: 1, skill: 0.3 }, tr: { k: 'aura', dt: 'holy', R: 130, mult: 0.22 }, tr2: { k: 'vamp', heal: 2 },
      look: { body: '#f2eedc', trim: '#d9b44a', leg: '#8a8676', aura: '#fff3b0' } },
    { id: 'jousai', names: ['重騎士', '城塞騎士', '鉄壁の騎士', '守護王', '不滅の城塞'], dt: 'blunt', subs: ['shock', 'blades', 'javelin'], grp: 'def',
      desc: '動く城塞。攻撃を受けるたびに衝撃で押し返す。',
      st: { hp: 60, armor: 4 }, tr: { k: 'retaliate', dt: 'blunt', R: 150, mult: 2.0 }, tr2: { k: 'nova', dt: 'blunt', every: 3.0, R: 160, mult: 1.3 },
      look: { body: '#8a8f9c', trim: '#c9a24a', leg: '#4a4e58', aura: '#eaa65c' } },
    { id: 'kurokishi', names: ['堕ちた騎士', '黒騎士', '暗黒騎士', '魔騎士王', '終焉の騎士'], dt: 'dark', gain: true, subs: ['curse', 'pillar'], grp: 'atk',
      desc: '闇に堕ちた騎士。倒した敵の命を吸い、闇が新たな得意属性になる。',
      st: { atk: 0.15 }, tr: { k: 'vamp', heal: 2 }, tr2: { k: 'rage', max: 0.4 },
      look: { body: '#2a2a33', trim: '#b8323c', leg: '#18181e', aura: '#b67dff' } },
  ],
  assassin: [
    { id: 'shokei', names: ['刺客', '処刑人', '首狩り', '死神', '死神王'], dt: 'pierce', subs: ['javelin', 'blades', 'shards'], grp: 'atk',
      desc: '確実に急所を貫く者。弱った敵を一撃で仕留める。',
      st: { crit: 0.08, atk: 0.08 }, tr: { k: 'execute', th: 0.4, mult: 1.8 }, tr2: { k: 'echo', p: 0.25 },
      look: { body: '#4a1f24', trim: '#e8e0cc', leg: '#24141a', aura: '#a8e36e' } },
    { id: 'yoru', names: ['影の刺客', '闇の狩人', '夜の王', '闇夜の帝', '永夜の主'], dt: 'dark', subs: ['curse', 'shock', 'halo'], grp: 'def',
      desc: '夜を統べる者。連撃が途切れず、傷は闇が癒やす。',
      st: { hp: 30, leech: 0.02 }, tr: { k: 'echo', p: 0.3 }, tr2: { k: 'raise', p: 0.12, max: 3, life: 8 },
      look: { body: '#1f1830', trim: '#b67dff', leg: '#120e1c', aura: '#b67dff' } },
    { id: 'shinobi', names: ['火遁使い', '忍', '上忍', '頭領', '炎獄の忍'], dt: 'fire', gain: true, subs: ['pillar', 'bolt'], grp: 'tec',
      desc: '火遁の術を修めた者。影渡りの跡に炎が爆ぜ、炎が新たな得意属性になる。',
      st: { spd: 0.1, cdr: 0.15 }, tr: { k: 'skillnova', dt: 'fire', R: 170, mult: 3 }, tr2: { k: 'storm', dt: 'fire', every: 2.0, n: 2, mult: 1.2 },
      look: { body: '#2b2b36', trim: '#ff6b3d', leg: '#1a1a22', aura: '#ff6b3d' } },
  ],
  samurai: [
    { id: 'kengou', names: ['剣客', '剣豪', '剣鬼', '無双', '剣神'], dt: 'slash', subs: ['blades', 'javelin', 'shards'], grp: 'atk',
      desc: '無双の剣客。弱った敵を一太刀で断つ。',
      st: { atk: 0.1, area: 0.15 }, tr: { k: 'execute', th: 0.35, mult: 1.7 }, tr2: { k: 'echo', p: 0.25 },
      look: { body: '#4a4f6e', trim: '#e6e9ee', leg: '#262a3a', aura: '#ece8f4' } },
    { id: 'raijin', names: ['雷刃の剣士', '迅雷', '雷神', '轟雷神', '鳴神'], dt: 'thunder', subs: ['bolt', 'shock', 'pillar'], grp: 'tec',
      desc: '雷を従えた武人。雷光一閃を放つたびに雷が弾ける。',
      st: { cdr: 0.15, skill: 0.4 }, tr: { k: 'skillnova', dt: 'thunder', R: 180, mult: 3 }, tr2: { k: 'storm', dt: 'thunder', every: 2.0, n: 2, mult: 1.3 },
      look: { body: '#2a3a8c', trim: '#ffe24b', leg: '#1a2450', aura: '#ffe24b' } },
    { id: 'shura', names: ['鬼武者', '修羅', '羅刹', '阿修羅', '鬼神'], dt: 'dark', gain: true, subs: ['curse', 'halo'], grp: 'def',
      desc: '戦いに狂う鬼。傷つくほど強くなり、闇が新たな得意属性になる。',
      st: { hp: 40 }, tr: { k: 'rage', max: 0.6 }, tr2: { k: 'vamp', heal: 2 },
      look: { body: '#3a1420', trim: '#b8323c', leg: '#1e0c12', aura: '#b67dff' } },
  ],
  alchemist: [
    { id: 'bakuha', names: ['火薬師', '爆破師', '爆炎師', '爆炎王', '星砕き'], dt: 'fire', subs: ['pillar', 'shock', 'javelin'], grp: 'atk',
      desc: '爆発こそ芸術。画面のあちこちで爆薬が弾ける。',
      st: { atk: 0.12, area: 0.15 }, tr: { k: 'storm', dt: 'fire', every: 1.8, n: 3, mult: 1.4 }, tr2: { k: 'skillnova', dt: 'fire', R: 180, mult: 2.5 },
      look: { body: '#8a3a22', trim: '#ffcf4a', leg: '#3a2016', aura: '#ff6b3d' } },
    { id: 'touki', names: ['霜の調合師', '凍気の錬師', '氷霧の大錬師', '霜の王', '永久凍土'], dt: 'ice', subs: ['shards', 'blades', 'curse'], grp: 'def',
      desc: '冷気を自在に操る錬金術師。凍える霧が身を包む。',
      st: { hp: 40, armor: 3 }, tr: { k: 'aura', dt: 'ice', R: 135, mult: 0.3 }, tr2: { k: 'retaliate', dt: 'ice', R: 150, mult: 1.5 },
      look: { body: '#5f8fa8', trim: '#e8f6ff', leg: '#2e4250', aura: '#63d2ff' } },
    { id: 'ougon', names: ['光の錬師', '黄金の錬成師', '大錬成師', '錬金王', '真理の主'], dt: 'holy', gain: true, subs: ['halo', 'bolt'], grp: 'tec',
      desc: '賢者の石を求める者。スキルと共に聖なる光が弾け、聖が新たな得意属性になる。',
      st: { xp: 0.15, skill: 0.3 }, tr: { k: 'skillnova', dt: 'holy', R: 190, mult: 3 }, tr2: { k: 'aura', dt: 'holy', R: 120, mult: 0.22 },
      look: { body: '#c9a24a', trim: '#fff3b0', leg: '#5c4a22', aura: '#fff3b0' } },
  ],
};
const evoName = (ev, s) => ev.names[clampI(s, 1, EVO_MAX) - 1];
const evoPathName = ev => ev.names[0] + 'の道';
function clampI(v, a, b) { return v < a ? a : v > b ? b : v; }
const EVO_ST_NAME = {
  atk: ['攻撃力', 'pct'], crit: ['会心率', 'pct'], aspd: ['攻撃速度', 'pct'], area: ['攻撃範囲', 'pct'],
  spd: ['移動速度', 'pct'], cdr: ['スキル短縮', 'pct'], skill: ['スキルの威力', 'pct'], xp: ['獲得経験値', 'pct'],
  leech: ['与ダメ吸収', 'pct'], hp: ['最大HP', 'n'], armor: ['防御', 'n'], regen: ['HP再生/秒', 'n'], summon: ['精霊の数', 'n'],
};
// m: 倍率（1段階目は1、2段階目からは1段階ごとに0.5ずつ上乗せ）
function evoStText(st, m = 1) {
  return Object.entries(st).filter(([k]) => m === 1 || k !== 'summon').map(([k, v]) => {
    const [n, ty] = EVO_ST_NAME[k], x = v * m;
    return `${n} +${ty === 'pct' ? Math.round(x * 100) + '%' : Math.round(x * 10) / 10}`;
  }).join('・');
}
// 特性の強さを段階に合わせて上げる（L: 1〜4）
const EVO_TR_GROW = 0.3; // 特性の威力が1段階ごとに増える割合
function trAt(tr, L) {
  const q = Object.assign({}, tr), k = L - 1;
  if (q.mult) q.mult = Math.round(q.mult * (1 + EVO_TR_GROW * k) * 100) / 100;
  if (q.R) q.R = Math.round(q.R * (1 + 0.1 * k));
  if (q.every) q.every = Math.round(q.every * (1 - 0.1 * k) * 100) / 100;
  if (q.n) q.n += Math.floor(k / 2);
  if (q.k === 'echo') q.p = Math.round((q.p + 0.07 * k) * 100) / 100;
  if (q.k === 'execute') { q.th = Math.round((tr.th + 0.05 * k) * 100) / 100; q.mult = Math.round((tr.mult + 0.25 * k) * 100) / 100; }
  if (q.k === 'rage') q.max = Math.round((q.max + 0.2 * k) * 100) / 100;
  if (q.k === 'raise') { q.p = Math.round((q.p + 0.04 * k) * 100) / 100; q.max += k; q.life += 2 * k; }
  if (q.k === 'vamp') q.heal = Math.round(q.heal * (1 + 0.5 * k) * 10) / 10;
  q.L = L;
  return q;
}
function evoTrText(tr) {
  const e = tr.dt ? DT[tr.dt].name : '', f = v => Math.round(v * 10) / 10;
  switch (tr.k) {
    case 'echo': return `通常攻撃が${Math.round(tr.p * 100)}%の確率で、すぐにもう一度出る`;
    case 'nova': return `${f(tr.every)}秒ごとに、周りへ${e}の衝撃波を放つ（武器の威力×${tr.mult}）`;
    case 'storm': return `${f(tr.every)}秒ごとに、画面内の敵${tr.n}体へ${e}の一撃（武器の威力×${tr.mult}）`;
    case 'aura': return `周りの敵を${e}の力で焼き続ける（0.5秒ごとに武器の威力×${tr.mult}）`;
    case 'execute': return `HPが${Math.round(tr.th * 100)}%以下の敵へのダメージ ×${tr.mult}`;
    case 'rage': return `HPが減るほど与ダメージが増える（最大 +${Math.round(tr.max * 100)}%）`;
    case 'raise': return `倒した敵が${Math.round(tr.p * 100)}%の確率で死霊になり、${tr.life}秒間ともに戦う（最大${tr.max}体）`;
    case 'vamp': return `敵を倒すたびにHPが${tr.heal}回復する（吸収と合わせて1秒に最大HPの4%まで）`;
    case 'retaliate': return `攻撃を受けると、周りへ${e}の反撃を放つ（武器の威力×${tr.mult}）`;
    case 'skillnova': return `スキルを使うと、その場で${e}の爆発が起きる（武器の威力×${tr.mult}）`;
  }
  return '';
}
// 通常攻撃の変化。Ⅰで型を習得、Ⅲで固有の追加効果を解放。
const PATH_MOVES = {
  kensei:['飛ぶ剣閃','銀の三日月が敵の列を貫く','遠くの敵ほど剣閃の威力が上がる'],
  hakai:['岩盤砕き','前方へ順に岩盤が隆起する','最後の岩盤が大きく砕け、衝撃が広がる'],
  maken:['炎の刃','薙ぎ払った弧に炎が残る','炎が消える直前にもう一度燃え上がる'],
  seirei:['光翼','帰還する精霊が光の羽根を放つ','羽根が左右にも広がる'],
  shiryou:['死の印','精霊が印を刻み、死霊がその敵を集中攻撃する','印を刻むと地面から死者の手が追撃する'],
  raiyrei:['雷の結び目','精霊を結ぶ雷に触れた敵を攻撃する','精霊の突撃時に隣の精霊からも放電する'],
  sogeki:['大弓','太い主矢が敵の列を貫く','主矢の飛距離がさらに伸びる'],
  hyouka:['氷の追尾矢','副矢が2体目まで追う','2体目に当たると冷気で周囲を鈍らせる'],
  arashi:['雷の連射','速射3回ごとに雷の貫通矢を続けて放つ','雷の矢の命中時に周囲へ放電する'],
  entei:['小太陽','着弾点に敵を引き寄せてから爆発する','爆心に残った敵を炎で追撃する'],
  raitei:['蓄雷','魔弾が同じ敵に3回当たると落雷する','落雷の衝撃が周囲にも広がる'],
  hyoushou:['氷晶槍','氷槍が砕けて扇状に氷片が飛ぶ','氷片が命中した敵の足元にも氷が咲く'],
  seija:['十字の光','戦槌の着弾点から十字に光が走る','交点から聖なる光がもう一度噴き上がる'],
  jousai:['盾打ち','戦槌と盾を交互に振り、盾で正面の通常弾を消す','弾を消すと前方へ衝撃波を返す'],
  kurokishi:['闇の鎖','近くの敵を戦槌の下へ引き寄せて叩く','鎖を巻き取る瞬間にも闇のダメージ'],
  shokei:['追い討ち','残りHPの割合が低い敵を狙い、倒すと別の敵を追撃する','追撃で倒すともう1体まで追う'],
  yoru:['影分身','敵の背後に分身が現れ、挟み撃ちする','分身の刃が近くの別の敵にも届く'],
  shinobi:['火薬札','刺した敵に札を貼り、時間差で爆破する','爆発すると火の粉が周りの敵に飛ぶ'],
  kengou:['納刀','居合で斬った敵を納刀の瞬間に再び斬る','敵が離れても斬り跡がさらに交差する'],
  raijin:['残雷','居合の跡を通る敵に雷が走る','雷の跡が長く残る'],
  shura:['鬼の双腕','左右から鬼の腕が斬りつける。傷つくほど鬼が濃く現れる','HPが減るほど鬼の間合いも広がる'],
  bakuha:['分裂爆薬','着弾した瓶から小型爆弾が飛び散る','小型爆弾がさらに1個増える'],
  touki:['氷柱','凍結した床を重ねて氷柱を突き出す','氷柱から周囲に霜が広がる'],
  ougon:['三角錬成','直近3か所の錬成陣を結び、内側を聖なる光で焼く','三角形の辺が外側の敵も焼く'],
};
// 段階 s で起きることの一覧（職業選びと進化画面で使う）
function evoStageLines(ev, s) {
  const [a, b] = EVO_TR_LV[s], [pa, pb] = EVO_TR_LV[s - 1], L = [];
  const move = PATH_MOVES[ev.id];
  if (move) L.push([move[0], [null,move[1],'通常攻撃の威力が上がる',move[2],'攻撃範囲や飛距離が広がる','専用の演出を解放し、通常攻撃がさらに強くなる'][s]]);
  if (s === 1 && ev.gain) L.push(['得意', `${DT[ev.dt].name.length === 1 ? DT[ev.dt].name + '属性' : DT[ev.dt].name}が新たな得意属性に加わる`]);
  L.push(['能力', evoStText(ev.st, s === 1 ? 1 : 0.5)]);
  if (a && !pa) L.push(['特性', evoTrText(trAt(ev.tr, a))]);
  else if (a > pa) L.push(['特性強化', evoTrText(trAt(ev.tr, a))]);
  if (b && !pb) L.push(['第2特性', evoTrText(trAt(ev.tr2, b))]);
  else if (b > pb) L.push(['特性強化', evoTrText(trAt(ev.tr2, b))]);
  if (s === EVO_MAX) L.push(['極み', `全ダメージ +${Math.round(EVO_PEAK.atk * 100)}%・最大HP +${Math.round(EVO_PEAK.hp * 100)}%`]);
  return L;
}

// ---- 熟練度（職業ごとに永続）----
const MASTERY_MAX = 100;
const masteryNeed = lv => Math.round(50 * Math.pow(lv, 1.4));
const MASTERY_EACH = '攻撃力と最大HPはLv.10まで毎回＋3%、Lv.11から毎回＋0.1%。Lv.15から5レベルごとにゴールドを獲得。';
const masteryGold = lv => lv>=15 && lv<=MASTERY_MAX && lv%5===0 ? lv*50 : 0;
const masteryTier = lv => lv>=100 ? 2 : lv>=50 ? 1 : 0;
const masteryGrowth = lv => (30*(Math.min(lv,10)-1)+Math.max(0,lv-10))/1000;
// Lv.50と100は同じスキルを二段階で強化。説明は強化後の合計値。
const MASTERY_JOBS = {
  warrior:   { titles:['岩盤を砕く者','大地を割る覇王'], effect:n=>'大地割りの半径 ＋'+10*n+'%' },
  summoner:  { titles:['光霊の導き手','万霊の契約者'], effect:n=>'光の大精霊の召喚時間 '+(10+n)+'秒' },
  ranger:    { titles:['凍星の射手','天を穿つ神弓'], effect:n=>'氷結の矢雨の矢が'+(20+2*n)+'本に増加' },
  mage:      { titles:['雷光の紡ぎ手','万雷の大賢者'], effect:n=>'連鎖雷が最大'+(7+n)+'体に命中' },
  paladin:   { titles:['聖域の番人','暁を守る聖盾'], effect:n=>'聖域の半径 ＋'+10*n+'%' },
  assassin:  { titles:['宵を裂く双刃','月影の執行者'], effect:n=>'影渡りの攻撃幅 ＋'+15*n+'%' },
  samurai:   { titles:['雷鳴の剣客','天断の剣聖'], effect:n=>'雷光一閃の威力 ＋'+10*n+'%' },
  alchemist: { titles:['霧氷の調合師','星霜の錬金王'], effect:n=>'冷気の霧の半径 ＋'+10*n+'%' }
};
const MASTERY_ALL_TITLE='八職の極致';
const MASTERY_PERKS = [
  { lv: 2,  text: '獲得経験値 +10%' },
  { lv: 3,  text: '得意属性のダメージ倍率が 1.3倍 → 1.4倍' },
  { lv: 4,  text: 'レベルアップの選択肢が4つになる' },
  { lv: 5,  text: '初期装備がレア品質になる（追加効果つき）' },
  { lv: 6,  text: 'スキルの再使用時間 -15%' },
  { lv: 7,  text: '一度だけ、倒れてもHP50%で立ち上がる' },
  { lv: 8,  text: '得意属性の経験値倍率が 1.5倍 → 1.8倍' },
  { lv: 9,  text: '得意属性のサブ武器を1つ持って始める' },
  { lv: 10, text: '攻撃力 +10%' },
  { lv: 20, text: 'アイテムを引き寄せる距離 +15' },
  { lv: 30, text: 'スキル威力 +5%' },
  { lv: 40, text: 'かばんの容量 +1枠' },
  { lv: 60, text: 'アイテムを引き寄せる距離 +15' },
  { lv: 70, text: 'スキル威力 +5%' },
  { lv: 80, text: 'かばんの容量 +1枠' },
  { lv: 90, text: '移動速度 +3%' },
];
function masteryPerks(id) {
  const job=MASTERY_JOBS[id];
  return MASTERY_PERKS.concat(job.titles.map((name,i)=>({
    lv:(i+1)*50,text:job.effect(i+1),title:{name,rarity:3+i}
  }))).sort((a,b)=>a.lv-b.lv);
}
const floorMastery = F => 10 + 3 * F;   // ウェーブを突破したときの熟練度
const BOSS_MASTERY = 60;                 // ボス撃破の熟練度
