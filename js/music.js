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
  // ボス戦用。低弦の短い弓、倍音が開く金管、左右に広がる弦楽の旋律。
  concert: { osc:[{w:'sine'},{w:'triangle',g:.46,d:3},{w:'sine',m:2.003,g:.53},{w:'sine',m:3.012,g:.33}],
    cut:1750,fs:3.1,fd:.12,a:.003,d:.6,s:.12,r:.21,v:.054 },
  spiccato: { osc:[{w:'sawtooth',d:-5},{w:'triangle',d:5,g:.92},{w:'sawtooth',m:2,g:.35}],
    cut:840,fs:3.1,fd:.065,a:.006,d:.14,s:.09,r:.07,v:.054 },
  horns: { osc:[{w:'sawtooth',d:-6},{w:'sawtooth',d:7,g:.75},{w:'triangle',m:.5,g:.6}],
    cut:2050,fs:.24,fd:.066,q:.4,a:.021,d:.21,s:.76,r:.13,vib:[6,5,.34],v:.051 },
  violins: { osc:[{w:'sawtooth',d:-9},{w:'sawtooth',d:8,g:.83},{w:'triangle',d:2,g:.64}],
    cut:2750,fs:.53,fd:.084,q:.38,a:.024,d:.22,s:.78,r:.14,vib:[10,5.4,.22],v:.047 },
  iron: { osc:[{w:'sawtooth',d:-5},{w:'triangle',m:2,g:.63}],dist:2.3,
    cut:710,fs:2.5,fd:.08,q:.42,a:.005,d:.14,s:.49,r:.068,v:.082 },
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
//       war 大太鼓 / field 軍楽スネア / impacts 合奏の一撃を入れる小節（先頭を0とする）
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
};
const SONG_PARTS = ['pad', 'bass', 'arp', 'lead', 'alt', 'piano', 'drum'];

// 探索は弱く弾いた長い余韻、ボスは強い打鍵。読み込み中は同じ譜面を合成音で演奏。
// ゲーム同梱の音源。差し替え時は音源のSHA-256先頭10桁を更新する。
const PIANO_FILES={
  'F.mp3':'45f97bf859','G.mp3':'3e704c0b44','H.mp3':'3250273dfe','I.mp3':'3c2903f4d0',
  'J.mp3':'7fcb0e7f31','K.mp3':'16db807040','L.mp3':'698dd0de23',
  'M.mp3':'bc74d34af4','N.mp3':'4cffca1611','O.mp3':'bf22e06b59','P.mp3':'048ad1d92b',
  'Q.mp3':'34be15ee37','R.mp3':'a7acb0fd64','S.mp3':'fbf1cb6d14',
  'battle.wav':'ddf7ef04b4','explore.wav':'ba3214bab6'
};
const audioAsset=file=>'audio/piano/'+file+'?v='+PIANO_FILES[file];
function makePianoBank({file, slot, first, count, soft = false}) {
  let bank = null, loading = null;
  function prepare(ctx) {
    if (!ctx || bank || typeof window === 'undefined') return;
    if (!loading) {
      loading = fetch(audioAsset(file)).then(r => {
        if (!r.ok) throw new Error(String(r.status));
        return r.arrayBuffer();
      }).then(bytes => ctx.decodeAudioData(bytes)).then(buffer => {
        if (Math.abs(buffer.duration - count * slot) >= .01) throw new Error(file);
        bank = buffer;
      }).catch(() => { loading = null; });
    }
    return loading;
  }
  function strike(ctx, dest, t, midi, dur, accent) {
    if (!bank) {
      playNote({c:ctx}, dest, soft ? INS.felt : INS.concert, t, midiHz(midi), dur, accent);
      return;
    }
    const index = Math.max(0, Math.min(count - 1, Math.round((midi - first) / 3)));
    const speed = 2 ** ((midi - first - index * 3) / 12);
    const key = ctx.createBufferSource(), gain = ctx.createGain();
    key.buffer = bank;
    key.playbackRate.value = speed;
    // 短い刻みでも打鍵の余韻を残し、次の録音が始まる前に消す。
    const length = Math.min((slot - .01) / speed, dur + (soft ? .68 : .25));
    const release = Math.min(length - (soft ? .49 : .16), dur + (soft ? .09 : .045));
    gain.gain.setValueAtTime((soft ? .137 : .165) * accent * (midi < 48 ? .82 : 1), t);
    gain.gain.setTargetAtTime(0, t + release, soft ? .11 : .039);
    key.connect(gain); gain.connect(dest);
    key.start(t, index * slot);
    key.stop(t + length);
  }
  return {prepare, strike};
}
const BossPiano = makePianoBank({file:'battle.wav', slot:1.2, first:30, count:23});
const ExplorePiano = makePianoBank({file:'explore.wav', slot:2, first:42, count:14, soft:true});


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
      const pats = [].concat(p.pat || 'c');
      put('pad', bi, words(pats[bi % pats.length]), () => tones.map(s => s + o));
    }
    if (sg.bass) {
      const p = sg.bass, o = 12 * (p.oct == null ? -1 : p.oct), pats = [].concat(p.pat);
      put('bass', bi, [...pats[bi % pats.length].replace(/\s/g, '')], x =>
        x === 'x' ? ch[0] + o : x === 'o' ? ch[0] + o + 12 : x === 'f' ? ch[2] + o : x === 't' ? ch[1] + o : null);
    }
    if (sg.piano) {
      // 左手の低音八度 L、右手の八度 O、和音 C、分散和音 0〜9。間奏は音階指定の旋律を弾く。
      const root = ch[0], fold = sg.root + root > 58 ? -12 : 0;
      put('piano', bi, [...sg.piano.patterns[bi]], key => {
        if (key === 'L') return [root-12,root];
        if (key === 'O') return [root+fold,root+fold+12];
        if (key === 'C') return [ch[2]+fold,root+fold+12,ch[1]+fold+12];
        const n = Number(key);
        return ch[n%3] + 12 * Math.floor(n/3) + fold;
      });
      if (sg.piano.solo[bi]) {
        put('piano', bi, words(sg.piano.solo[bi]), key => {
          const n = degSemi(sc,key);
          return n == null ? null : n+12;
        });
      }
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
      const pats = [].concat(sg.drum[d] || '');
      const p = d === 's' && sg.drum.fill && bi === nb - 1 ? sg.drum.fill : pats[bi % pats.length];
      [...p].forEach((x, i) => { if (x === 'x' || x === 'X') ev[bi * B + Math.round(i * B / p.length)].push(['drum', d, x === 'X' ? 1.3 : 1]); });
    }
    if (sg.drum.crash !== false) ev[0].push(['drum', 'c', 1]);
    // 区切りの一撃は各楽器を少しずらして重ねる。大太鼓と中域の胴鳴りを両立。
    for (const bar of sg.drum.impacts || []) ev[bar * B].push(['drum', 'impact', bar===0 ? 1 : .78]);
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
  war: (o,d,t,v) => {
    thump(o,d,t,136,58,.49,.70*v);
    thump(o,d,t+.007,233,142,.27,.36*v,'triangle');
    noiseHit(o,d,t,.085,'bandpass',1050,.72,.41*v);
  },
  impact: (o,d,t,v) => {
    thump(o,d,t,104,38,.95,.7*v);
    thump(o,d,t+.018,187,103,.75,.43*v);
    noiseHit(o,d,t,.31,'bandpass',590,.58,.47*v);
    noiseHit(o,d,t+.012,1.28,'highpass',3300,.5,.26*v);
  },
  field: (o,d,t,v) => {
    noiseHit(o,d,t,.16,'bandpass',2500,.72,.52*v);
    thump(o,d,t,245,155,.16,.36*v,'triangle');
    if (v>1) noiseHit(o,d,t+.024,.21,'bandpass',1550,.69,.33*v);
  },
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
  return { f, ch, score:sg };
}
const DRUM_GAIN = 0.22; // 打楽器は音が強いので、ほかのパートに合わせて下げる
function bgmFade(grp,v,tc,at) {
  for(const g of Object.values(grp.f)){
    g.gain.cancelScheduledValues(at);
    g.gain.setTargetAtTime(v,at,tc);
  }
}
const midiHz = n => 440 * Math.pow(2, (n - 69) / 12);
function bgmStep(o, sg, grp, st, t, spb) {
  const ev = songCompile(sg), i = st % ev.length;
  for (const e of ev[i]) {
    if (e[0] === 'drum') { DRUMS[e[1]](o, grp.ch.drum, t, e[2]); continue; }
    const p = sg[e[0]], f = midiHz(sg.root + e[1]), dur = e[2] * spb * 0.95;
    // 弱拍は少し遅らせ、フレーズの山で音を膨らませる。
    const bar=sg.bar||16, pulse=i%bar;
    const shaped=!!sg.lead?.pan || !!sg.arp?.pan;
    const accent=shaped?(pulse===0?1.06:pulse%4===0?.98:.85)*(.96+.06*Math.sin(i*TAU/(bar*4))):1;
    if (e[0] === 'piano') {
      const midi = sg.root + e[1];
      const touch = pulse%4===0 ? 1 : .93;
      const bank = p.soft ? ExplorePiano : BossPiano;
      bank.strike(o.c,grp.ch.piano,t+(midi<55?0:.006),midi,dur,accent*touch);
    } else {
      playNote(o, grp.ch[e[0]], INS[p.ins], t+(shaped && pulse%4!==0?.009:0), f, dur, accent);
    }
  }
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
const BGM = { level:1, o: null, sg: null, grp: null, step: 0, nextT: 0, rage: false, lvl: -1 };
function bgmReady() {
  const c = SND.ctx;
  if (!c) return null;
  if (!BGM.o || BGM.o.c !== c) {
    try { BGM.o = bgmGraph(c, AudioMix.output('music')); }
    catch (error) { console.warn('BGMを初期化できませんでした', error); return null; }
  }
  return BGM.o;
}
// 遊んでいる間は普通の大きさ、一時停止や選択画面では小さく、音楽オフや別のタブでは消す
const audition = () => !!document.getElementById('soundRoom')?.open;
function bgmLevel() {
  return AudioMix.enabled('music') ? BGM.level : 0;
}
function bgmPlay(id,step=0,fury=false) {
  const sg = SONGS[id], o = sg && bgmReady();
  if (!o) return;
  bgmStop(0.3);
  const now = o.c.currentTime;
  const score=fury && sg.fury ? sg.fury : sg;
  o.delay.delayTime.cancelScheduledValues?.(now);
  o.delay.delayTime.setValueAtTime(45 / score.bpm, now);
  Object.assign(BGM, { sg, grp:bgmGroup(o,score,0), step, nextT:now+.06, rage:fury, lvl:-1 });
}
function bgmRage(active = true) { if (BGM.sg?.fury) BGM.rage = active; }
function bgmStop(fade = 1, win = false) {
  const o = BGM.o;
  if (!o || !BGM.sg) return;
  const now = o.c.currentTime, grp = BGM.grp, sg = grp.score, lv = bgmLevel();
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
  if (lv !== BGM.lvl) {
    if(lv>0 && BGM.sg.piano) (BGM.sg.piano.soft?ExplorePiano:BossPiano).prepare(o.c);
    bgmFade(BGM.grp,lv,BGM.lvl<0 ? (BGM.sg.fury ? .055 : .175) : .12,now);
    BGM.lvl = lv;
  }
  if (!lv) { BGM.nextT = 0; return; }
  if (BGM.nextT < now) BGM.nextT = now + 0.03; // 止まっていたら、今から続ける
  while (BGM.nextT < now + .2) {
    // 次の拍で第2楽章へ。先に予約した音の末尾だけを短く残す。
    const target = BGM.rage ? BGM.sg.fury : BGM.sg;
    if (target !== BGM.grp.score && BGM.step % 4 === 0) {
      const old = BGM.grp;
      bgmFade(old, 0, .036, BGM.nextT);
      setTimeout(() => { for (const g of Object.values(old.f)) g.disconnect(); }, 1100);
      BGM.grp = bgmGroup(o, target, lv);
      BGM.step = 0;
      o.delay.delayTime.setValueAtTime(45/target.bpm, BGM.nextT);
    }
    const score = BGM.grp.score, spb = 15 / score.bpm;
    bgmStep(o, score, BGM.grp, BGM.step++, BGM.nextT, spb);
    BGM.nextT += spb;
  }
}
