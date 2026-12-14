'use strict';
/* =========================================================
   終わりなき深淵 — タイトル、探索とボス戦の曲（WebAudio で合成）
   曲は「速さ・音階・和音の進行・パートごとの譜面」で書き、鳴らすときに少し先まで予約する。
   ========================================================= */

// ---- 音階（主音からの半音の数）----
const SCALES = {
  min:  [0, 2, 3, 5, 7, 8, 10], // 自然短音階
  hmin: [0, 2, 3, 5, 7, 8, 11], // 和声短音階
  phr:  [0, 1, 3, 5, 7, 8, 10], // フリジア
  pdom: [0, 1, 4, 5, 7, 8, 10], // フリジア・ドミナント（異国風）
  loc:  [0, 1, 3, 5, 6, 8, 10], // ロクリア（不気味）
};

// ---- 音色 ----
// osc: 発音体（w 波形、m 周波数の倍率、d ずらし[セント]、g 音量）
// cut/ft/q: フィルター、fs/fd: フィルターの初めの倍率と戻る時間、dist: 歪み
// a/d/s/r: 音量の立ち上がり・減衰・持続・余韻、vib: [深さ(セント), 速さ, かかり始め]、gl: 出だしの音程の倍率、ring: 長さに関係なく d まで鳴らす
const INS = {
  cello: { osc: [{ w: 'triangle' }, { w: 'sawtooth', g: .28 }, { w: 'sine', m: 2, g: .44 }], cut: 570, fs: 2, fd: .12, a: .014, d: .31, s: .42, r: .19, v: .089 },
  pipe: { osc: [{ w: 'sine' }, { w: 'triangle', g: .3, d: -5 }, { w: 'sine', m: 2, g: .19 }], a: .072, d: .23, s: .56, r: .33, vib: [8, 4.7, .32], v: .056 },
  gateAir: { osc: [{ w: 'sine', d: -4 }, { w: 'sawtooth', d: 6, g: .22 }, { w: 'triangle', g: .2, m: 2 }], cut: 680, q: .25, a: .63, d: .74, s: .67, r: 1.42, v: .023 },
  gateHarp: {osc:[{w:'sine'},{w:'triangle',m:2,g:.27},{w:'sine',m:3,g:.14},{w:'sine',m:4.01,g:.035}],cut:2700,fs:1.65,fd:.21,a:.008,d:1.45,s:0,r:.56,ring:true,v:.084},
  gateViola: {osc:[{w:'triangle',d:-5},{w:'sine',d:5,g:.68},{w:'sawtooth',g:.15,m:2}],cut:1150,q:.45,a:.25,d:.9,s:.54,r:.55,vib:[8,4.65,.58],v:.044},
  organ:   { osc: [{ w: 'sine' }, { w: 'sine', m: 2, g: 0.5 }, { w: 'sine', m: 3, g: 0.25 }, { w: 'sine', m: 4, g: 0.15 }], a: 0.03, d: 0.2, s: 0.9, r: 0.15, v: 0.03 },
  brass:   { osc: [{ w: 'sawtooth', d: -8 }, { w: 'sawtooth', d: 8 }], cut: 1700, q: 1.5, fs: 0.35, fd: 0.12, a: 0.04, d: 0.3, s: 0.75, r: 0.12, vib: [12, 5.5, 0.3], v: 0.045 },
  saw:     { osc: [{ w: 'sawtooth', d: -10 }, { w: 'sawtooth', d: 10 }], cut: 3200, q: 1, a: 0.01, d: 0.2, s: 0.7, r: 0.1, vib: [15, 6, 0.25], v: 0.04 },
  square:  { osc: [{ w: 'square' }], cut: 4200, a: 0.005, d: 0.15, s: 0.6, r: 0.06, vib: [10, 6, 0.2], v: 0.032 },
  flute:   { osc: [{ w: 'triangle' }, { w: 'sine', m: 2, g: 0.15 }], a: 0.04, d: 0.2, s: 0.85, r: 0.15, vib: [18, 5, 0.2], v: 0.07 },
  reed:    { osc: [{ w: 'square' }, { w: 'sawtooth', d: 6, g: 0.5 }], cut: 1400, ft: 'bandpass', q: 1.4, a: 0.03, d: 0.2, s: 0.8, r: 0.1, vib: [22, 6, 0.15], v: 0.09 },
  theremin:{ osc: [{ w: 'sine' }, { w: 'triangle', m: 2, g: 0.08 }], a: 0.12, d: 0.3, s: 0.9, r: 0.3, vib: [40, 6, 0], v: 0.06 },
  bubble:  { osc: [{ w: 'square' }], cut: 2600, a: 0.004, d: 0.18, s: 0.35, r: 0.06, gl: 0.8, v: 0.034 },
  pluck:   { osc: [{ w: 'triangle' }, { w: 'square', g: 0.3 }], cut: 3000, fs: 2, fd: 0.1, a: 0.002, d: 0.18, s: 0, r: 0.05, v: 0.04 },
  harpsi:  { osc: [{ w: 'square' }, { w: 'sawtooth', m: 2, g: 0.3 }], cut: 5000, a: 0.001, d: 0.22, s: 0, r: 0.08, v: 0.022 },
  chip:    { osc: [{ w: 'square' }], cut: 5000, a: 0.002, d: 0.12, s: 0.1, r: 0.04, v: 0.022 },
  bell:    { osc: [{ w: 'sine' }, { w: 'sine', m: 2.76, g: 0.35 }, { w: 'sine', m: 5.4, g: 0.15 }], a: 0.002, d: 1.1, s: 0, r: 0.4, ring: true, v: 0.04 },
  pad:     { osc: [{ w: 'sawtooth', d: -12 }, { w: 'sawtooth', d: 12 }, { w: 'triangle', m: 0.5, g: 0.4 }], cut: 1200, q: 0.5, a: 0.25, d: 0.5, s: 0.85, r: 0.5, v: 0.02 },
  dark:    { osc: [{ w: 'sawtooth', d: -18 }, { w: 'sawtooth', d: 14 }], cut: 650, q: 2, a: 0.5, d: 0.6, s: 0.9, r: 0.8, vib: [8, 0.3, 0], v: 0.03 },
  choir:   { osc: [{ w: 'sawtooth', d: -10 }, { w: 'sawtooth' }, { w: 'sawtooth', d: 10 }], cut: 1300, q: 0.8, a: 0.35, d: 0.5, s: 0.9, r: 0.6, vib: [10, 4.5, 0.4], v: 0.016 },
  power:   { osc: [{ w: 'sawtooth', d: -6 }, { w: 'sawtooth', d: 6 }], dist: 6, cut: 1900, a: 0.005, d: 0.2, s: 0.6, r: 0.08, v: 0.022 },
  bass:    { osc: [{ w: 'sawtooth' }], cut: 650, q: 4, fs: 3, fd: 0.12, a: 0.005, d: 0.2, s: 0.5, r: 0.06, v: 0.08 },
  sub:     { osc: [{ w: 'sine' }, { w: 'square', g: 0.2 }], cut: 900, a: 0.006, d: 0.3, s: 0.8, r: 0.08, v: 0.1 },
  boing:   { osc: [{ w: 'square' }], cut: 900, q: 6, gl: 1.6, a: 0.005, d: 0.15, s: 0.3, r: 0.05, v: 0.07 },
  dbass:   { osc: [{ w: 'sawtooth' }], dist: 8, cut: 900, q: 1.5, a: 0.003, d: 0.15, s: 0.6, r: 0.05, v: 0.05 },
  pulse:   { osc: [{ w: 'square' }], cut: 520, q: 8, fs: 4, fd: 0.15, a: 0.003, d: 0.12, s: 0, r: 0.05, v: 0.07 },
};

// ---- 曲（タイトル・各区域・各ボス）----
// prog: 1小節ごとの和音（音階の何度か。^ は長三和音にする）
// bass.pat: x 根音 / o 1オクターブ上 / f 5度 / t 3度 / - のばす / . 休み（1文字＝16分音符）
// arp.pat: 和音の何番目の音か（3以上は1オクターブ上）、c は和音ごと
// lead/alt.mel: 音階の度数（' で1オクターブ上、, で下、# b で半音上げ下げ）、- のばす、. 休み。| で小節を区切る
// drum: k バスドラ / s スネア / h ハイハット / o 開いたハイハット / t 低いタム / m 高いタム / b 和太鼓 / r リム / p 手拍子 / c シンバル（X は強く）
//       fill は最後の小節のスネア、bar は1小節の長さ（16分音符の数。12なら3拍子）
const SONGS = {
  gate: {
    title:'門の灯',bpm:80,root:50,sc:'min',vol:1.48,rv:.56,
    prog:'1 6 3 7 1 6 4 5 3 7 1 6 4 1 6 5^',
    pad:{ins:'gateAir',v:.94},
    bass:{ins:'gateAir',oct:-1,pat:['x-------f-------','x---------------'],v:1.38},
    arp:{ins:'gateHarp',pat:['0 2 3 . 4 . 2 .','0 . 2 3 . 4 . 3','0 2 3 5 . 4 3 .','0 . 2 . 4 . . .'],dl:.15,rv:.5,v:.81},
    lead:{ins:'gateViola',oct:1,rv:.56,mel:". . . . 5 - 4 - | 3 - - - 2 - 1 - | 3 - - - 5 - - - | 2 - - - . . . . | 5 - - 4 3 - 2 - | 1 - - - . . 3 - | 4 - 5 - 6 - 3 - | 2 - - - . . . . | 3 - 5 - 7 - - - | 6 - 5 - 2 - - - | 3 - - 4 5 - - - | 1 - - - . . . . | 4 - 5 - 6 - 4 - | 3 - - - 2 - 1 - | 3 - 1 - 6, - - - | 2 - - - . . . ."},
    alt:{ins:'bell',oct:2,rv:.7,dl:.22,v:.31,mel:"1 . . . | . | 5 . . . | . | . | 3 . . . | . | . | 3 . 5 . | . | 1 . . . | . | . | . | 1 . . . | ."}
  },
  // 探索曲は各24小節。休符を多めに取り、ボス戦に向かうまで効果音の余地を残す。
  arcade: {
    title: '石畳の向こうへ', bpm: 108, root: 50, sc: 'min', vol: .86, rv: .28,
    prog: '1 6 3 7 4 1 6 5^ 1 3 4 7 6 3 4 5^ 6 7 1 3 4 6 7 5^',
    pad: { ins: 'gateAir', v: .75 },
    bass: { ins: 'cello', pat: ['x--.f--.o--.f-x-', 'x--.f-x-.---t---', 'x--.o---f--.o--.', 'x---.---f---t---'], v: .75 },
    arp: { ins: 'gateHarp', pat: ['0 2 3 . 4 . 3 2', '0 . 2 3 . 2 1 .', '0 1 2 . 4 3 . 2', '0 . 2 . 3 . . .'], dl: .09, v: .73 },
    lead: { ins: 'pipe', oct: 1, v: .84, mel:
      '5 - . 4 3 - 2 - | 1 - - - . . 3 4 | 5 - 7 - 3 - - - | 2 - - - . . . . | 4 - . 5 6 - 5 4 | 3 - 2 - 1 - - - | . . 3 4 3 - 1 - | 2 - - - . . . . | ' +
      '. | . | . | . | 1 - 3 - 6 - . 5 | 3 - - - . 2 3 - | 4 - . 1 2 - 4 - | 5 - - - . . . . | ' +
      "6 - - 5 3 - 4 5 | 7 - - - 4 - 5 - | 1' - - 7 5 - - - | . . 5 4 3 - 2 - | 1 - - - . . . . | 3 - 1 - 6, - . . | 7, - 2 - 4 - 3 - | 2 - - - . . . ." },
    alt: { ins: 'bell', oct: 1, v: .42, dl: .19, mel: '. | . | . | . | . | . | . | . | 1 . 5 . | 3 . . . | 4 . 6 . | 2 . . .' },
    drum: { t: 'X.......x.......', m: '......x.......x.', h: '..x.......x.....', crash: false, v: .44 }
  },
  crypt: {
    title: '眠らぬ石棺', bpm: 86, bar: 12, root: 47, sc: 'hmin', vol: .86, rv: .56,
    prog: '1 4 6 5 1 6 2 5 4 1 4 5 6 4 5 5 1 7 6 5 4 6 2 5',
    pad: { ins: 'choir', v: .62 },
    bass: { ins: 'cello', pat: ['x-----f--.o-', 'x-------.---', 'x--.f---o---', 'x---.---f---'], v: .83 },
    arp: { ins: 'gateHarp', pat: ['. . 1 2 . .', '. . 2 . 3 .', '. . 1 . 2 .', '0 . . . . .'], v: .55, dl: .22 },
    lead: { ins: 'gateViola', v: .94, mel:
      '. . 5 - 3 2 | 4 - - - . . | 3 - 1 - 6, - | 7, - - - . . | . | . | . | . | ' +
      '4 - - - 6 5 | 3 - - - . 1 | 2 - 4 - 6 - | 5 - - - . . | 6 - . 5 3 - | 4 - - - 1 - | 2 - - - . . | . | ' +
      '1 - - - 3 5 | 7 - - - . 5 | 6 - 5 - 3 - | 2 - - - . . | 1 - 4 - 2 - | 3 - . 1 6, - | 2 - - - . 1 | 7, - - - . .' },
    alt: { ins: 'bell', oct: 1, v: .48, dl: .25, mel: '1 . . | . | . | . | 5 . 3 | 1 . . | 2 . 4 | 5 . . | . | . | . | . | . | . | 5 . 2 | 7, . . | . | . | . | . | 1 . . | . | . | .' },
    drum: { b: 'x...........', r: '........x...', crash: false, v: .35 }
  },
  magma: {
    title: '熾火を踏んで', bpm: 126, root: 45, sc: 'phr', vol: .84, rv: .16,
    prog: '1 1 2 7 1 4 6 2 1 3 7 4 6 2 4 7 1 1 2 4 6 7 2 2',
    pad: { ins: 'gateAir', pow: true, v: .72 },
    bass: { ins: 'cello', pat: ['x--x--f-x--x--o-', 'x--x--f-x---o---', 'x--x--f-x--x--o-', 'x---f---o-.f-.t-'], v: .82 },
    arp: { ins: 'pluck', pat: ['. 2 . 3 1 . 2 .', '. 2 3 . 4 . 3 .', '. 2 . 3 . 1 2 .', '0 . 3 . 2 . 1 .'], v: .68, dl: .1 },
    lead: { ins: 'gateViola', oct: 1, v: .87, mel:
      '1 - . 1 5 - 4 3 | 1 - - - . . . . | 2 - . 2 4 - 3 2 | 7, - - - . . . . | 1 - . 3 5 - 1 - | 4 - . 5 6 - 4 - | 3 - 1 - 6, - . . | 2 - - - . . . . | ' +
      '. | . | . | . | 6 - - 5 3 - - - | 4 - 2 - . . . . | 1 - - - 4 - 6 - | 5 - - - . . . . | ' +
      '1 - . 3 5 - 4 3 | . 2 1 - . . 1 - | 2 - 4 - 6 - . 5 | 4 - - - . . . . | 6 - - - 3 - 1 - | 7, - . 1 3 - 2 - | 4 - - 3 2 - - - | . . . . 2 - 1 -' },
    alt: { ins: 'brass', v: .44, mel: '. | . | . | . | . | . | . | . | 1 - 5 . | 3 5 7 - | 7, - 4 . | 1 4 6 -' },
    drum: { b: 'X.......x.......', t: '...x..x....x..x.', m: '......x........x', h: '..x.......x.....', crash: false, v: .51 }
  },
  iceCave: {
    title: '氷晶のしずく', bpm: 82, bar: 12, root: 53, sc: 'min', vol: .84, rv: .54,
    prog: '6 7 1 1 4 7 3 5 6 3 4 1 6 7 1 5 3 7 4 1 6 4 7 5^',
    pad: { ins: 'gateAir', v: .8 },
    bass: { ins: 'gateAir', pat: ['x-----f-----', 'x-----------'], v: 1.28 },
    arp: { ins: 'gateHarp', pat: ['0 2 3 4 . 3', '0 2 3 5 . 4', '0 1 2 3 . 2', '0 2 3 4 . .'], v: .66, dl: .2 },
    lead: { ins: 'bell', oct: 1, v: .72, dl: .18, mel:
      '3 . 1 6 . . | 4 . 2 7 . . | 5 . 3 1 . . | . | . | . | . | . | ' +
      '1 . 3 6 . 5 | 3 . . . . . | 4 . 6 4 . 2 | 3 . . . . . | . | . | 5 . 3 1 . . | 2 . . . . . | ' +
      '3 . 5 7 . . | . | 6 . 4 1 . . | . | 3 . 1 6, . . | 1 . . 4 . . | 2 . . . . . | . ' },
    alt: { ins: 'pipe', oct: 1, v: .62, mel:
      '. | . | . | . . 1 2 - 3 | 4 - - 6 - 5 | 4 - - 2 - - | 3 - 2 7, - - | 5, - - . . . | . | . | . | . | 6 - 5 3 - - | 4 - 5 7 - - | 5 - - 3 - - | . | . | 2 - - 4 - - | . | 3 - 2 1 - - | . | . | 4 - 3 2 - - | 5 - - . . .' }
  },
  depths: {
    title: '星の沈む淵', bpm: 96, root: 48, sc: 'hmin', vol: .79, rv: .48,
    prog: '1 1 6 4 5 6 4 5 1 7 6 5 4 1 2 5 6 4 1 5 6 2 5 5',
    pad: { ins: 'dark', v: .48 },
    bass: { ins: 'cello', pat: ['x-----o-x---f---', 'x-------.---f---', 'x---f---o---t---', 'x---.---f---.---'], v: .82 },
    arp: { ins: 'gateHarp', pat: ['0 . 2 . . 3 . 2', '0 . 3 . 4 . . .', '0 . 2 . . 3 . 4', '0 . . . 2 . 3 .'], v: .56, dl: .23 },
    lead: { ins: 'choir', oct: 1, v: .93, mel:
      '1 - - - . . 2 - | 3 - - - . . . . | 1 - - - 6, - - - | 4 - - - . . . . | 2 - - - . 1 7, - | 1 - - - . . . . | . | . | ' +
      '5 - - - 3 - 1 - | 2 - - - 7, - - - | 1 - - - 3 - - - | 2 - - - . . . . | . | . | . | . | ' +
      '6 - - - 5 - 3 - | 4 - - - . . 1 - | 3 - - - 5 - - - | 2 - - - 7, - - - | 1 - - - 6, - - - | 2 - - - . . 4 - | 5 - - - . . . . | .' },
    alt: { ins: 'bell', oct: 1, v: .5, dl: .16, mel: '. | . | . | . | . | . | 4 . 1 . | 2 . . . | . | . | . | . | 4 . 6 . | 5 . 3 . | 2 . 4 . | 7, . . . | . | . | . | . | . | . | . | 7, . . .' },
    drum: { b: 'X.......x.......', m: '......x......x..', crash: false, v: .41 }
  },
  skelking: {
    title: '骸骨王の葬列', bpm: 126, root: 50, sc: 'hmin', vol: 1, rv: 0.35,
    prog: '1 1 6 5 1 4 5 5',
    pad: { ins: 'organ', v: 0.8 },
    bass: { ins: 'sub', pat: 'x.....x.x.......' },
    arp: { ins: 'harpsi', pat: '0 . 2 . 1 . 2 . 3 . 2 . 1 . 2 .', oct: 1, v: 0.8 },
    lead: { ins: 'brass', oct: 1, mel: "5 - - 4 3 - 2 - | 1 - 2 3 4 - 3 - | 6 - - 5 4 - 3 - | 2 - 7, - 5, - - - | 5 - - 4 3 - 2 - | 4 - 6 - 1' - 6 - | 5 - 7 - 2' - 1' 7 | 7 - - - 5 - . ." },
    alt: { ins: 'bell', oct: 0, v: 0.9, mel: '1 . . . . . . . | . | . | . | 1 . . . . . . . | . | . | .' },
    drum: { k: 'x.......x.......', s: '....x.......x.xx', fill: 'x.x.x.x.xxxxXXXX' },
  },
  slimequeen: {
    title: 'ぬめる女王の円舞曲', bpm: 168, bar: 12, root: 48, sc: 'hmin', vol: 1.8, rv: 0.25,
    prog: '1 1 4 5 1 6 4 5 6 6 4 4 1 1 5 5',
    bass: { ins: 'boing', pat: 'x...........' },
    arp: { ins: 'pluck', pat: '. . . . c . . . c . . .', v: 0.8 },
    lead: { ins: 'bubble', oct: 1, mel: "5 - 3 - 1 - | 2 3 2 - 7, - | 4 - 6 - 1' - | 7 - 2' - 5 - | 5 6 5 4 3 1 | 6 - 1' - 3' - | 1' - 6 - 4 - | 7 1' 2' - 7 - | 1' - 6 - 3 - | 4 3 4 - 6 - | 6 - 4 - 1 - | 2 3 4 - 6 - | 5 - 1' - 5 - | 3 4 5 - 1 - | 7, 1 2 - 5 - | 7 - - - 5 -" },
    drum: { k: 'x...........', h: '....x...x...', fill: '....x.x.xxxx' },
  },
  goblinking: {
    title: '略奪団の戦太鼓', bpm: 156, root: 45, sc: 'min', vol: 0.83, rv: 0.2,
    prog: '1 1 7 1 1 1 6 7',
    bass: { ins: 'bass', pat: 'x..x..x.x..x..x.', oct: 0 },
    arp: { ins: 'pluck', pat: '. . c . . . c . . . c . . . c .', oct: 1, v: 0.5 },
    lead: { ins: 'reed', oct: 2, mel: "1 - 1 3 4 - 3 1 | 5 - 4 3 1 - . . | 2 - 2 4 5 - 4 2 | 1 - - - . . 5, 7, | 1 - 1 3 4 - 3 1 | 5 - 7 - 1' - 7 5 | 6 - 5 4 3 - 1 3 | 2 - 4 - 5 - 7 -" },
    drum: { b: 'x..x..x...x.x...', t: '....x.......x.x.', h: 'x.x.x.x.x.x.x.x.', fill: 'x.x.x.x.xxxxxxxx' },
  },
  flamebeast: {
    title: '灼熱の咆哮', bpm: 168, root: 52, sc: 'phr', vol: 1, rv: 0.2,
    prog: '1 2 1 2 6 7 1 2',
    pad: { ins: 'power', pow: true, pat: 'c - - - c - - -', v: 0.8 },
    bass: { ins: 'dbass', pat: 'x.x.xx.xx.x.xx.x' },
    lead: { ins: 'saw', oct: 1, mel: "1 - 2 1 7, - 5, - | 2 - 3 2 1 - 7, - | 1 - 2 1 7, - 5, - | 2 - 3 4 5 - 6 - | 6 - 5 6 1' - 6 - | 7 - 6 7 2' - 1' 7 | 1' - - 7 6 5 4 3 | 2 - 3 - 2 - 1 -" },
    drum: { k: 'x.x...x.x.x...x.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', fill: 'x.x.x.x.XxXxXXXX' },
  },
  colossus: {
    title: '山崩しの足音', bpm: 90, root: 50, sc: 'hmin', vol: 0.8, rv: 0.4,
    prog: '1 1 6 6 4 4 5 5',
    pad: { ins: 'choir', v: 1 },
    bass: { ins: 'sub', pat: 'x-------x---x---' },
    lead: { ins: 'brass', oct: 1, mel: '1 - - - 5, - - - | 1 - 2 - 3 - - - | 3 - - - 2 - 1 - | 6, - - - - - - - | 4 - - - 6 - - - | 5 - 4 - 3 - 2 - | 7, - - - 2 - - - | 5, - - - - - . .' },
    drum: { b: 'x.......x.....x.', p: '........x.......', t: '..............xx', fill: 'x...x...x.x.xxxx' },
  },
  frostwyrm: {
    title: '凍てつく鱗', bpm: 136, root: 47, sc: 'min', vol: 1, rv: 0.45,
    prog: '1 6 3 7 1 6 4 5^',
    pad: { ins: 'pad', oct: 1, v: 0.8 },
    bass: { ins: 'sub', pat: 'x.......x.....x.' },
    arp: { ins: 'bell', pat: '0 2 4 2 3 2 4 2 0 2 4 2 3 2 4 2', oct: 1, v: 0.35, dl: 0.3 },
    lead: { ins: 'flute', oct: 2, dl: 0.25, mel: "1' - 7 5 - - 3 4 | 5 - - - 6 5 4 3 | 4 - 3 - 2 - 1 2 | 3 - - 2 1 - 7, - | 1' - 7 5 - - 3 4 | 5 - 6 - 1' - 2' - | 3' - 2' 1' 7 - 6 5 | #7 - - - 5 - - -" },
    drum: { k: 'x.....x...x.....', s: '....x.......x...', h: '..x...x...x...x.', v: 0.7 },
  },
  abysseye: {
    title: '覗く深淵', bpm: 108, root: 48, sc: 'loc', vol: 1, rv: 0.5,
    prog: '1 1 2 2 6 6 5 2',
    pad: { ins: 'dark', v: 1 },
    bass: { ins: 'pulse', pat: 'x.x.x.x.x.x.x.x.' },
    lead: { ins: 'theremin', oct: 1, dl: 0.3, mel: "5 - - - 4 - - - | 3 - 2 - 1 - - - | 2 - - - 4 - 6 - | 5 - - - - - - - | 6 - - - 1' - 7 - | 6 - 5 - 3 - - - | 5 - 7 - 2' - 1' - | 2' - - - - - . ." },
    drum: { k: 'x..x............', r: '......x.......x.', crash: false, v: 0.9 },
  },
  thunderbird: {
    title: '雷雲を裂いて', bpm: 176, root: 54, sc: 'min', vol: 1.16, rv: 0.2,
    prog: '6 7 1 1 6 7 5^ 5^',
    bass: { ins: 'bass', pat: 'x.o.x.o.x.o.x.o.' },
    arp: { ins: 'chip', pat: '0 1 2 3 2 1 0 1 2 3 4 3 2 1 2 3', oct: 1, v: 0.8 },
    lead: { ins: 'square', oct: 1, mel: "1' - 7 - 6 - 7 1' | 2' - 1' 7 5 - 7 - | 1' - - 5 3 - 5 - | 1' 2' 3' - 2' 1' 7 - | 3' - 2' - 1' - 2' 3' | 4' - 3' 2' 1' - 2' - | 5 - #7 - 2' - 5' - | 5' - - - - - . ." },
    drum: { k: 'x...x...x...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', o: '..x...x...x...x.', fill: 'XxXxXxXxXXXXXXXX' },
  },
  deathknight: {
    title: '亡霊騎士の突撃', bpm: 144, root: 52, sc: 'hmin', vol: 1.06, rv: 0.3,
    prog: '1 1 6 6 4 4 5 5',
    pad: { ins: 'choir', v: 0.8 },
    bass: { ins: 'bass', pat: 'x.xxx.xxx.xxx.xx' },
    lead: { ins: 'saw', oct: 1, mel: "1 - 3 - 5 - 1' - | 7 - 1' 7 6 - 5 - | 6 - 5 6 1' - 6 - | 5 - - - 3 - - - | 4 - 6 - 1' - 3' - | 2' - 1' 7 6 - 4 - | 7 - 2' - 4' - 2' - | 5' - - 4' 2' - 7 -" },
    drum: { k: 'x.xx....x.xx....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', fill: 'x.x.x.x.xxxxXXXX' },
  },
  demonlord: {
    title: '玉座に灯る業火', bpm: 124, root: 48, sc: 'hmin', vol: 0.85, rv: 0.45,
    prog: '1 6 4 5 1 6 2 5',
    pad: { ins: 'choir', v: 0.9 },
    bass: { ins: 'sub', pat: 'x.......x.x.....' },
    arp: { ins: 'harpsi', pat: '0 1 2 3 2 1 0 1 2 3 4 3 2 1 2 1', oct: 1, v: 0.6 },
    lead: { ins: 'brass', oct: 1, mel: "1' - - 7 1' - 5 - | 6 - - 5 6 - 3 - | 4 - 6 - 1' - 3' - | 2' - 7 - 5 - - - | 3' - 2' 1' 7 - 1' - | 6 - 1' - 3' - 1' - | 2 - 4 - 6 - 4 - | 7 - - - 2' - - -" },
    drum: { k: 'x.......x.......', b: 'x.....x.x.......', s: '....x.......x...', fill: 'x.x.x.x.xxxxXXXX' },
  },
  hydra: {
    title: '毒沼の三つ首', bpm: 132, root: 50, sc: 'pdom', vol: 0.89, rv: 0.3,
    prog: '1 1 2 1 7 7 2 1',
    pad: { ins: 'dark', pow: true, v: 0.8 },
    bass: { ins: 'sub', pat: 'x..x..x.x..x..x.' },
    lead: { ins: 'reed', oct: 1, dl: 0.15, mel: "5 - 6 5 3 - 2 3 | 1 - - - 2 3 4 3 | 4 - 6 4 2 - 4 - | 3 - 2 - 1 - - - | 7 - 1' 7 6 - 5 - | 6 - 5 4 3 - 2 - | 2 - 3 4 5 - 6 - | 5 - 3 2 1 - . ." },
    drum: { t: 'x..x..x...x.....', r: '..x..x..x.x..x.x', fill: 'x.x.x.x.xxxxxxxx' },
  },
  fallen: {
    title: '堕天の聖歌', bpm: 150, root: 45, sc: 'min', vol: 1.11, rv: 0.45,
    prog: '1 6 3 7 4 6 7 5^',
    pad: { ins: 'choir', oct: 1, v: 0.9 },
    bass: { ins: 'bass', pat: 'x.x.x.x.x.x.x.x.', oct: 0 },
    arp: { ins: 'bell', pat: '0 . 2 . 4 . 3 . 0 . 2 . 4 . 5 .', oct: 2, v: 0.35, dl: 0.2 },
    lead: { ins: 'saw', oct: 1, mel: "5 - 1' - 2' - 3' - | 1' - 7 6 - - 5 6 | 7 - 1' - 5 - 3 - | 4 - 3 - 2 - 7, - | 4 - 6 - 1' - 4' - | 3' - 2' 1' - - 6 - | 7 - 1' 2' - - 4' - | 2' - #7 - 5 - #7 -" },
    drum: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', fill: 'XxXxXxXxXXXXXXXX' },
  },
};
const SONG_PARTS = ['pad', 'bass', 'arp', 'lead', 'alt', 'drum'];

// ---- 譜面を「16分音符ごとの出来事」に直す ----
function degSemi(sc, tk) {
  const m = /^([#b]?)([1-7])([',]*)$/.exec(tk);
  if (!m) return null;
  let s = sc[+m[2] - 1] + (m[1] === '#' ? 1 : m[1] === 'b' ? -1 : 0);
  for (const ch of m[3]) s += ch === "'" ? 12 : -12;
  return s;
}
function chordOf(sc, tk) {
  const d = parseInt(tk, 10) - 1;
  const at = i => sc[(d + i) % 7] + 12 * Math.floor((d + i) / 7);
  return [at(0), at(2) + (tk.includes('^') ? 1 : 0), at(4), at(6)];
}
function songCompile(sg) {
  if (sg.ev) return sg.ev;
  const B = sg.bar || 16, sc = SCALES[sg.sc], prog = sg.prog.trim().split(/\s+/), nb = prog.length;
  const chords = prog.map(tk => chordOf(sc, tk));
  const ev = Array.from({ length: B * nb }, () => []);
  // tk: 1小節ぶんの記号。1つの記号の長さは「小節の長さ ÷ 記号の数」
  const put = (part, bi, tk, conv) => {
    const L = B / tk.length;
    tk.forEach((x, i) => {
      if (x === '.' || x === '-') return;
      let n = 1; while (tk[i + n] === '-') n++;
      const s = conv(x, bi);
      if (s == null) return;
      for (const v of [].concat(s)) ev[bi * B + Math.round(i * L)].push([part, v, n * L]);
    });
  };
  const words = s => s.trim().split(/\s+/);
  for (let bi = 0; bi < nb; bi++) {
    const ch = chords[bi];
    if (sg.pad) {
      const p = sg.pad, o = 12 * (p.oct || 0);
      const tones = p.pow ? [ch[0], ch[0] + 7, ch[0] + 12] : ch.slice(0, 3);
      put('pad', bi, words(p.pat || 'c'), () => tones.map(s => s + o));
    }
    if (sg.bass) {
      const p = sg.bass, o = 12 * (p.oct == null ? -1 : p.oct), pats = [].concat(p.pat);
      put('bass', bi, [...pats[bi % pats.length].replace(/\s/g, '')], x =>
        x === 'x' ? ch[0] + o : x === 'o' ? ch[0] + o + 12 : x === 'f' ? ch[2] + o : x === 't' ? ch[1] + o : null);
    }
    if (sg.arp) {
      const p = sg.arp, o = 12 * (p.oct || 0), pats = [].concat(p.pat);
      put('arp', bi, words(pats[bi % pats.length]), x => {
        if (x === 'c') return ch.slice(0, 3).map(s => s + o);
        const n = +x;
        return isNaN(n) ? null : ch[n % 3] + 12 * Math.floor(n / 3) + o;
      });
    }
  }
  for (const k of ['lead', 'alt']) {
    if (!sg[k]) continue;
    const o = 12 * (sg[k].oct || 0);
    sg[k].mel.split('|').forEach((bar, bi) => {
      if (bi < nb) put(k, bi, words(bar), x => { const s = degSemi(sc, x); return s == null ? null : s + o; });
    });
  }
  if (sg.drum) {
    const keys = Object.keys(sg.drum).filter(k => DRUMS[k] && k !== 'c');
    if (sg.drum.fill && !keys.includes('s')) keys.push('s');
    for (let bi = 0; bi < nb; bi++) for (const d of keys) {
      const p = d === 's' && sg.drum.fill && bi === nb - 1 ? sg.drum.fill : sg.drum[d] || '';
      [...p].forEach((x, i) => { if (x === 'x' || x === 'X') ev[bi * B + Math.round(i * B / p.length)].push(['drum', d, x === 'X' ? 1.3 : 1]); });
    }
    if (sg.drum.crash !== false) ev[0].push(['drum', 'c', 1]);
  }
  return (sg.ev = ev);
}

// ---- 音を作る ----
const distCache = {};
function distCurve(k) {
  if (distCache[k]) return distCache[k];
  const n = 1024, a = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; a[i] = (1 + k) * x / (1 + k * Math.abs(x)); }
  return (distCache[k] = a);
}
function playNote(o, dest, I, t, f, dur, vel) {
  const c = o.c, g = c.createGain();
  const end = I.ring ? t + I.d : t + Math.max(dur, 0.03);
  g.connect(dest);
  let inp = g;
  if (I.cut) {
    const fl = c.createBiquadFilter();
    fl.type = I.ft || 'lowpass'; fl.Q.value = I.q || 0.8;
    fl.frequency.setValueAtTime(I.cut * (I.fs || 1), t);
    if (I.fs) fl.frequency.exponentialRampToValueAtTime(I.cut, t + (I.fd || 0.12));
    fl.connect(inp); inp = fl;
  }
  if (I.dist) { const ws = c.createWaveShaper(); ws.curve = distCurve(I.dist); ws.connect(inp); inp = ws; }
  const srcs = [];
  for (const os of I.osc) {
    const x = c.createOscillator(), fm = f * (os.m || 1);
    x.type = os.w;
    x.frequency.setValueAtTime(fm * (I.gl || 1), t);
    if (I.gl) x.frequency.exponentialRampToValueAtTime(fm, t + 0.07);
    if (os.d) x.detune.value = os.d;
    if (os.g != null && os.g !== 1) { const og = c.createGain(); og.gain.value = os.g; x.connect(og); og.connect(inp); } else x.connect(inp);
    srcs.push(x);
  }
  if (I.vib) {
    const l = c.createOscillator(), lg = c.createGain();
    l.frequency.value = I.vib[1];
    lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(I.vib[0], t + (I.vib[2] || 0) + 0.01);
    l.connect(lg); for (const x of srcs) lg.connect(x.detune);
    srcs.push(l);
  }
  const v = I.v * vel, A = I.a || 0.005, S = I.s == null ? 0.7 : I.s, R = I.r || 0.08, off = Math.max(end, t + A);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + A);
  g.gain.setTargetAtTime(v * S, t + A, (I.d || 0.1) / 3);
  g.gain.setTargetAtTime(0, off, R / 4);
  for (const x of srcs) { x.start(t); x.stop(off + R * 1.8 + 0.02); }
}
function noiseHit(o, dest, t, dur, type, fq, q, v) {
  const c = o.c, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
  s.buffer = o.noise; fl.type = type; fl.frequency.value = fq; fl.Q.value = q;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  s.connect(fl); fl.connect(g); g.connect(dest);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
function thump(o, dest, t, f0, f1, dur, v, w = 'sine') {
  const c = o.c, x = c.createOscillator(), g = c.createGain();
  x.type = w; x.frequency.setValueAtTime(f0, t); x.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.4);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  x.connect(g); g.connect(dest); x.start(t); x.stop(t + dur + 0.02);
}
const DRUMS = {
  k: (o, d, t, v) => { thump(o, d, t, 150, 45, 0.32, 0.9 * v); noiseHit(o, d, t, 0.015, 'highpass', 2000, 0.7, 0.12 * v); },
  s: (o, d, t, v) => { noiseHit(o, d, t, 0.16, 'bandpass', 1900, 0.8, 0.5 * v); thump(o, d, t, 210, 150, 0.08, 0.3 * v, 'triangle'); },
  h: (o, d, t, v) => noiseHit(o, d, t, 0.035, 'highpass', 8000, 0.7, 0.2 * v),
  o: (o, d, t, v) => noiseHit(o, d, t, 0.22, 'highpass', 7000, 0.7, 0.14 * v),
  t: (o, d, t, v) => thump(o, d, t, 125, 75, 0.32, 0.6 * v),
  m: (o, d, t, v) => thump(o, d, t, 190, 125, 0.26, 0.5 * v),
  b: (o, d, t, v) => { thump(o, d, t, 85, 48, 0.6, 1 * v); noiseHit(o, d, t, 0.1, 'lowpass', 350, 0.7, 0.5 * v); },
  r: (o, d, t, v) => { noiseHit(o, d, t, 0.05, 'bandpass', 3000, 3, 0.4 * v); thump(o, d, t, 1700, 1500, 0.03, 0.08 * v, 'square'); },
  p: (o, d, t, v) => { for (let i = 0; i < 3; i++) noiseHit(o, d, t + i * 0.012, i < 2 ? 0.02 : 0.14, 'bandpass', 1100, 1, 0.4 * v); },
  c: (o, d, t, v) => noiseHit(o, d, t, 1.5, 'highpass', 3200, 0.7, 0.2 * v),
};

// ---- つなぎ方：出口（音量を整える）・残響・やまびこ ----
const BGM_VOL = 0.5; // 曲全体の大きさ（効果音より少し控えめ）
function bgmGraph(c, dest) {
  const out = c.createGain(), comp = c.createDynamicsCompressor();
  out.gain.value = BGM_VOL;
  comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.2;
  out.connect(comp); comp.connect(dest);
  const n = Math.floor(c.sampleRate * 2.4), ir = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
  const verb = c.createConvolver(); verb.buffer = ir; verb.connect(out);
  const delay = c.createDelay(1.5), fb = c.createGain(), dlp = c.createBiquadFilter();
  fb.gain.value = 0.32; dlp.type = 'lowpass'; dlp.frequency.value = 2600;
  delay.connect(dlp); dlp.connect(fb); fb.connect(delay); dlp.connect(out);
  const noise = c.createBuffer(1, c.sampleRate, c.sampleRate), nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  return { c, out, verb, delay, noise };
}
// 1曲ぶんの出口（音量のつまみ3つ）とパートごとの通り道
function bgmGroup(o, sg, level) {
  const c = o.c, f = {};
  for (const [k, to] of [['dry', o.out], ['rv', o.verb], ['dl', o.delay]]) { f[k] = c.createGain(); f[k].gain.value = level; f[k].connect(to); }
  const ch = {};
  for (const name of SONG_PARTS) {
    const p = sg[name];
    if (!p) continue;
    const g = c.createGain();
    g.gain.value = (p.v == null ? 1 : p.v) * (sg.vol || 1) * (name === 'drum' ? DRUM_GAIN : 1);
    if(p.pan && c.createStereoPanner) {
      const stereo=c.createStereoPanner();stereo.pan.value=p.pan;
      g.connect(stereo);stereo.connect(f.dry);
    }else g.connect(f.dry);
    const rv = p.rv == null ? sg.rv || 0 : p.rv;
    if (rv) { const s = c.createGain(); s.gain.value = rv; g.connect(s); s.connect(f.rv); }
    if (p.dl) { const s = c.createGain(); s.gain.value = p.dl; g.connect(s); s.connect(f.dl); }
    ch[name] = g;
  }
  return { f, ch };
}
const DRUM_GAIN = 0.22; // 打楽器は音が強いので、ほかのパートに合わせて下げる
function bgmFade(grp, v, tc, at) { for (const k in grp.f) grp.f[k].gain.setTargetAtTime(v, at, tc); }
const midiHz = n => 440 * Math.pow(2, (n - 69) / 12);
function bgmStep(o, sg, grp, st, t, spb, rage) {
  const ev = songCompile(sg), i = st % ev.length;
  for (const e of ev[i]) {
    if (e[0] === 'drum') { DRUMS[e[1]](o, grp.ch.drum, t, e[2]); continue; }
    const p = sg[e[0]], f = midiHz(sg.root + e[1]), dur = e[2] * spb * 0.95;
    // 弱拍は少し遅らせ、フレーズの山で音を膨らませる。
    const bar=sg.bar||16, pulse=i%bar;
    const shaped=!!sg.lead?.pan || !!sg.arp?.pan;
    const accent=shaped?(pulse===0?1.06:pulse%4===0?.98:.85)*(.96+.06*Math.sin(i*TAU/(bar*4))):1;
    playNote(o, grp.ch[e[0]], INS[p.ins], t+(shaped && pulse%4!==0?.009:0), f, dur, accent);
    // 怒ったら主旋律を1オクターブ上でも重ねる
    if (rage && e[0] === 'lead') playNote(o, grp.ch.lead, INS[p.ins], t, f * 2, dur, 0.35);
  }
  if (rage && grp.ch.drum && i % 2 === 1) DRUMS.h(o, grp.ch.drum, t, 0.6);
}
// 撃破したときの短い節（その曲の調で、明るく終わる）
function bgmWin(o, sg, t, level) {
  const grp = bgmGroup(o, sg, level), I = INS[sg.lead.ins], base = sg.root + 12 * (sg.lead.oct || 0);
  [0, 4, 7].forEach((s, i) => playNote(o, grp.ch.lead, I, t + i * 0.12, midiHz(base + s), 0.11, 1));
  playNote(o, grp.ch.lead, I, t + 0.36, midiHz(base + 12), 1.2, 1);
  if (grp.ch.pad) for (const s of [0, 4, 7]) playNote(o, grp.ch.pad, INS[sg.pad.ins], t + 0.36, midiHz(sg.root + 12 * (sg.pad.oct || 0) + s), 1.3, 1);
  if (grp.ch.bass) playNote(o, grp.ch.bass, INS[sg.bass.ins], t + 0.36, midiHz(sg.root - 12), 1.2, 1);
  if (grp.ch.drum) { DRUMS.k(o, grp.ch.drum, t + 0.36, 1.2); DRUMS.c(o, grp.ch.drum, t + 0.36, 1.2); }
  setTimeout(() => { for (const k in grp.f) grp.f[k].disconnect(); }, 5000);
}

// ---- ゲームからの呼び出し ----
const BGM = { o: null, sg: null, grp: null, step: 0, nextT: 0, tempo: 1, rage: false, lvl: -1 };
function bgmReady() {
  const c = SND.ctx;
  if (!c) return null;
  if (!BGM.o || BGM.o.c !== c) {
    try { BGM.o = bgmGraph(c, c.destination); }
    catch (error) { console.warn('BGMを初期化できませんでした', error); return null; }
  }
  return BGM.o;
}
// 遊んでいる間は普通の大きさ、一時停止や選択画面では小さく、音楽オフや別のタブでは消す
const audition = () => !!document.getElementById('soundRoom')?.open;
function bgmLevel() {
  if(document.hidden)return 0;
  if(audition())return .84;
  if(!SAVE.music)return 0;
  return S && S.mode==='play' ? 1 : .4;
}
function bgmPlay(id) {
  const sg = SONGS[id], o = sg && bgmReady();
  if (!o) return;
  bgmStop(0.3);
  const now = o.c.currentTime;
  o.delay.delayTime.setValueAtTime(60 / sg.bpm * 0.75, now);
  Object.assign(BGM, { sg, grp: bgmGroup(o, sg, 0), step: 0, nextT: now + (BOSS_BY_ID[id] && !audition() ? 0.8 : 0.08), tempo: 1, rage: false, lvl: -1 });
  if (SAVE.music && id !== 'gate') toast('♪ ' + sg.title, '#c9b6ff');
}
function bgmRage() { if (BGM.sg && !BGM.rage) { BGM.rage = true; BGM.tempo = 1.08; } }
function bgmStop(fade = 1, win = false) {
  const o = BGM.o;
  if (!o || !BGM.sg) return;
  const now = o.c.currentTime, grp = BGM.grp, sg = BGM.sg, lv = bgmLevel();
  BGM.sg = null; BGM.grp = null;
  bgmFade(grp, 0, Math.max(0.02, fade / 4), now);
  setTimeout(() => { for (const k in grp.f) grp.f[k].disconnect(); }, fade * 1000 + 2500);
  if (win && lv > 0) bgmWin(o, sg, now + 0.25, lv);
}
// 毎フレーム呼ぶ：少し先（0.2秒）までの音を予約する
function bgmTick() {
  const o = BGM.o;
  if (!o || !BGM.sg || o.c !== SND.ctx) return;
  const now = o.c.currentTime, lv = bgmLevel();
  if (lv !== BGM.lvl) { bgmFade(BGM.grp, lv, BGM.lvl < 0 ? 0.3 : 0.12, now); BGM.lvl = lv; }
  if ((!SAVE.music && !audition()) || document.hidden) { BGM.nextT = 0; return; }
  if (BGM.nextT < now) BGM.nextT = now + 0.03; // 止まっていたら、今から続ける
  const spb = 60 / (BGM.sg.bpm * BGM.tempo) / 4;
  while (BGM.nextT < now + 0.2) { bgmStep(o, BGM.sg, BGM.grp, BGM.step++, BGM.nextT, spb, BGM.rage); BGM.nextT += spb; }
}
