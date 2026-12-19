
'use strict';
// 自作のテーマ候補 A〜E とダンジョン曲は本編と同じ音源で演奏する。
Object.assign(SCALES,{dor:[0,2,3,5,7,9,10],maj:[0,2,4,5,7,9,11]});
Object.assign(INS,{
  felt:{osc:[{w:'sine'},{w:'sine',d:-3,g:.31},{w:'triangle',m:2.002,g:.31},{w:'sine',m:3.007,g:.15},{w:'sine',m:5.04,g:.046}],
    cut:1220,fs:3.7,fd:.16,a:.006,d:1.94,s:0,r:.54,ring:true,v:.071},
  strings:{osc:[{w:'triangle',d:-6},{w:'sawtooth',d:4,g:.36},{w:'triangle',m:2,d:7,g:.34}],
    cut:1640,fs:.6,fd:.24,q:.32,a:.115,d:.64,s:.74,r:.48,vib:[7,5.1,.23],v:.057},
  zither:{osc:[{w:'triangle'},{w:'sine',m:2.01,g:.48},{w:'sine',m:4.05,g:.18},{w:'sawtooth',g:.16}],
    cut:1450,fs:3.2,fd:.095,a:.003,d:.82,s:0,r:.25,ring:true,gl:1.026,v:.083},
  breath:{osc:[{w:'sine',d:2},{w:'triangle',m:2,d:-3,g:.25},{w:'sine',m:3,g:.074}],
    cut:2400,a:.085,d:.56,s:.69,r:.52,vib:[12,4.3,.23],gl:.989,v:.069}
});
const HOME_SCORES=[
  ['homeA','星のこぼれる夜','静かなピアノと遠い弦'],
  ['homeB','黎明の旗','弦楽と太鼓の冒険譚'],
  ['homeC','霧の向こうの灯','笛とハープの幻想曲'],
  ['homeD','深淵の聖歌','オルガンと聖歌隊の響き'],
  ['homeE','月下、花は舞う','琴と和太鼓の疾走感']
];
const tune=s=>motif(s).join('|');
SONGS.homeA={
  title:HOME_SCORES[0][1],bpm:69,root:50,sc:'min',vol:1.32,rv:.48,
  prog:'1 6 3 7 4 1 6 5^ 3 7 1 4 6 3 5^ 1 6 7 3 1 4 1 5^ 1',
  pad:{ins:'gateAir',v:.61},bass:{ins:'felt',pat:['x-------f-------','x---------------'],v:.78},
  arp:{ins:'felt',v:.48,pan:-.33,pat:['. . 2 3 . . 4 .','. 2 3 . . 1 2 .','. . . . 2 . 3 .',' . 1 2 . . . . .']},
  lead:{ins:'felt',oct:1,dl:.09,v:1.13,mel:tune(
    "5--23-1-|6,---..12|3-5-7--5|4---2-..|1-4-6-54|3--21-..|6,-3-1---|2---....|"+
    "....3-5-|4-2-..5-|1'--75-3-|4---....|..123-6-|5---3-..|2-5-#7-2'-|1'---....|"+
    "1'--56-3-|4--57--6|5-3-..23|1---....|4--32-1-|3--.5,-1-|2-#7,-2-..|1---....")},
  alt:{ins:'gateViola',v:.77,pan:.34,mel:tune(".|.|.|.|4-6-|5-3-|1---|#7,-..|3-57|2'-7-|5---|6-54|3-4-|5---|#7---|1'-5-|6---|7---|3-5-|1---|6,-1-|3---|#7,---|.")}
};
SONGS.homeB={
  title:HOME_SCORES[1][1],bpm:112,root:48,sc:'dor',vol:1.12,rv:.34,
  prog:'1 7 4 1 3 7 4 5 1 3 4 7 6 4 7 5 1 7 4 3 6 4 7 1',
  pad:{ins:'gateAir',v:.92},bass:{ins:'cello',v:.83,pat:['x--.x-f-o---f-x-','x---f--.o-x-f---','x--.x--.f--.o---','x-------o---f---']},
  arp:{ins:'gateHarp',pat:['0 . 2 . 4 3 2 .','0 2 3 . 4 . 2 .'],pan:-.35,v:.62},
  lead:{ins:'strings',oct:1,pan:.12,mel:tune(
    "1-.23-5-|4-2-7,-.2|4--56-4-|5---..12|3-5-7--5|4---2-3-|4-6-1'--6|5---....|"+
    ".|.|6-5-4---|2---....|6-.53-1-|4--31-..|2-4-7-4-|5---..57|"+
    "1'-.75-3-|4--57---|6-4-1'-6-|7---5-.3|6--53-1-|4-5-6---|7-4-2-7,-|1---....")},
  alt:{ins:'brass',pan:-.16,v:.49,mel:tune("1-5-|7,-..|4-1-|1---|.|.|4---|5-..|1-35|7-53|4---|7,---|.|.|7,-2-|5---|1-35|7-4-|4-6-|5-3-|6---|4-1-|2-7,-|1---")},
  drum:{b:'X.......x.......',t:'......x.......x.',m:'............x...',h:'..x.......x.....',crash:false,v:.57}
};
SONGS.homeC={
  title:HOME_SCORES[2][1],bpm:86,root:53,sc:'maj',bar:12,vol:1.17,rv:.62,
  prog:'6 4 1 5 2 6 4 5 1 3 4 6 2 4 5 5 6 4 1 5 2 5 1 3',
  pad:{ins:'gateAir',v:.73},bass:{ins:'gateViola',pat:'x-----------',v:1.05},
  arp:{ins:'gateHarp',v:.87,dl:.12,pan:-.33,pat:['0 2 3 4 3 2','0 2 4 . 3 2','0 1 2 3 5 .','0 2 3 . 2 .']},
  lead:{ins:'breath',oct:1,v:.79,mel:tune(
    "6,-123-|4--31-|5-3-21|2---..|2-4-6-|531-..|4-321-|2---..|"+
    "3-5-1'-|7---5-|6-431-|3---..|.|.|2-5-7-|5---..|"+
    "6-1'76-|4--31-|5-3-21|2---5,-|6,-124-|2--17,-|1---..|.")},
  alt:{ins:'bell',v:.4,oct:1,pan:.36,dl:.18,mel:tune(".|.|.|5.7|.|.|.|.25|.|.|.|3.1|246|4.1|.|7,.5,|.|.|.|.|.|.|.53|7,..")}
};
SONGS.homeD={
  title:HOME_SCORES[3][1],bpm:76,root:45,sc:'hmin',vol:1.18,rv:.66,
  prog:'1 5 6 4 1 6 2 5 4 1 6 5 4 6 5 1 1 5 6 4 2 5 1 1',
  pad:{ins:'choir',v:1.05},bass:{ins:'organ',pat:['x---------------','x-------f-------'],v:1.35},
  arp:{ins:'felt',pan:.3,v:.45,pat:['0 . . 2 3 . . .','. . 1 . . . 2 .','0 . . . 4 . 3 .','0 . . . . . . .']},
  lead:{ins:'organ',v:1.32,oct:1,mel:tune(
    "1---5---|7-5-2---|3---1---|4---..34|5-3-1---|6---3-1-|2-4-6---|5---....|"+
    "4---1'---|5---3---|6--53---|2---....|1-4-6-4-|3---1---|7,---2---|1---....|"+
    "1'---5---|7-5-2---|3---6---|4---1---|2---4---|5-2-7,---|1-------|.")},
  alt:{ins:'strings',v:.69,pan:-.28,mel:tune(".|.|.|.|3-5-|6---|4-2-|7,---|6-4-|3-5-|1'-6-|7---|6-54|3-1-|2-7,-|1---|3-5-|2---|1'-6-|4-6-|4-2-|7,---|1---|.")},
  drum:{b:'X...............',crash:false,v:.36}
};
SONGS.homeE={
  title:HOME_SCORES[4][1],bpm:128,root:50,sc:'phr',vol:1.08,rv:.32,
  prog:'1 2 1 7 4 2 5 1 6 4 2 1 4 6 7 1 1 2 4 7 6 2 7 1',
  pad:{ins:'gateAir',v:.68},bass:{ins:'cello',v:.75,pat:['x--.o-x-f--.x---','x---.---f-x-o---','x--.x--.o--.f-x-','x-------f-------']},
  arp:{ins:'zither',pan:-.36,v:.52,pat:['0 . 2 3 . 3 2 .','0 2 . 3 2 . . 1','0 . . 2 . 3 4 .','0 . 3 . 2 . . .']},
  lead:{ins:'zither',oct:1,dl:.095,pan:.22,v:1.04,mel:tune(
    "121.5,.1.|2.456.4.|5..421.2|4.2.7,...|145.6.54|2.124...|5.654.2.|1.......|"+
    ".|4.6.54..|.|1.5,.1...|.|6.541.4.|2.4.2.7,.|1.....5,.|"+
    "121.5.1'.|6.456.4.|5.654.1.|2..17,.4.|6.5.41.2|4..2124.|2.7,.4.2.|1.......")},
  alt:{ins:'breath',oct:1,pan:-.15,v:.7,mel:tune(".|.|5---|4-2-|.|.|2-4-|1---|6-54|1---|246-|5---|4564|1'---|7-42|1-..|5-1'-|6-4-|4-1-|2---|6-4-|2---|4-2-|1---")},
  drum:{b:'X......x..x.....',t:'....x.......x.x.',r:'..x...x...x...x.',crash:false,v:.62}
};

// 区域ごとの探索曲。守護者戦は別の譜面を使う。
const REGION_SCORES=[
  ['蛍の渡し場',50,96,'dor','breath','gateHarp','1 4 3 7 1 6 4 5','1-345-6-|5---4-..|3-5-7-5-|4-2-7,--.','6--5134-|3-1-6,--.|4-6-1\'--6|5---....'],
  ['砂に沈む鐘',48,107,'pdom','zither','felt','1 2 4 1 6 4 2 1','5.421-3-|4---2-..|1-456-4-|3-2-1-..','6-5-34--|1-4-6-..|4--3212-|1---....'],
  ['赤き灰の舞',47,119,'min','strings','zither','1 6 7 1 4 3 6 5^','1--3532-|1-6,-1-..|2-4-7-4-|5---3-..','4-6-5-4-|3--57-..|6-5-3-1-|2---....'],
  ['光を映す水',53,81,'dor','pipe','gateHarp','4 1 7 3 4 6 5 1','4---6--5|3-1-5-..|7-.542--|3---....','6-4-1--2|3-6-5---|2-3-52--|1---....'],
  ['消えた一節',46,93,'hmin','gateViola','harpsi','1 5 6 1 2 4 5 1','3---1-5-|2-7,-2-..|3-165--3|1---....','2-.46-4-|1--24-..|5-2-7,--2|1---....'],
  ['雲を駆ける',52,124,'min','flute','pluck','1 7 4 6 3 4 7 5^','5-351\'-7-|4-2-4-..|6-4-1-4-|3---....','3-575-3-|4-1-6-5-|7--542--|5---....'],
  ['鉄鎖の脈動',45,101,'phr','organ','zither','1 1 2 7 4 2 7 1','1--5.421|5,---1-..|2-6-4-2-|7,---....','4-1-4--5|6-4-2-..|7,-2-4-2-|1---....'],
  ['月の雫',51,84,'min','breath','felt','6 3 1 7 4 6 5^ 1','6--531--|5-7-5-..|3---5--3|2---....','1-465--4|3-1-6,--.|2-5-2-7,|1---....'],
  ['潮騒の葬列',49,105,'dor','strings','gateHarp','1 4 7 3 6 4 5 1','1-5-3--2|4---6-..|7-4-2--4|3---....','6-3-1-3-|4-.561\'--|5-4-2--7,|1---....'],
  ['戦火の余韻',46,116,'hmin','reed','felt','1 4 6 5 1 3 4 5','5--313--|4-6-4-..|3-1-6,-1-|2---....','1-357--5|3-5-7---|6--541--|5---....'],
  ['北天のヴェール',54,90,'maj','pipe','gateHarp','6 3 4 1 2 6 4 5','3-6-1\'--7|5-3-7,-..|4---61\'6-|5---....','2-4-6-5-|3--21-..|1-4-6--4|2---....'],
  ['消えゆく星座',47,99,'phr','gateViola','bell','1 2 6 4 7 2 4 1','1--254--|2---6-..|6-5-3--5|4---....','7-4-27,-.|2-4-6---|5-4-1-2-|1---....'],
  ['金の天秤',48,110,'hmin','organ','gateHarp','4 1 5 6 4 2 5 1','4--565--|3-1-5---|7-5-2-5-|6---....','6-4-1\'--6|4-2-4-..|5--27,--2|1---....'],
  ['王なき行進',44,117,'pdom','strings','zither','1 2 7 1 4 6 2 1','1-3-545-|6-4-2-..|4-2-7,--2|1---....','4--561\'--|6-3-1-..|2-4-6-2-|1---....'],
  ['星環の彼方',50,104,'min','strings','felt','1 6 3 7 4 1 6 5^','5--23-1-|6,---..12|3-5-7--5|4-2-7,--.','1-4-6-54|3-2-1-..|6-5-31--|2---5-7-']
];
function motif(text){
  return text.split('|').map(bar=>bar.match(/[#b]?[1-7][',]?|[-.]/g).join(' '));
}
function arrangeRegion(row,i) {
  const [walk,root,bpm,sc,solo,strings,chords,a,b]=row;
  const A=motif(a), B=motif(b), rest=['.','.','.','.'];
  const bridge=chords.split(' ').slice(4).join(' ')+' '+chords.split(' ').slice(0,4).join(' ');
  const pulses=[
    ['x---f---x-t-o---','x--.o---f---t---'],['x--.o-x-f---o---','x---.---f-x-o---'],
    ['x-------t---f---','x---o--.f-------'],['x--.f--.o--.x---','x--.t--.f-------']
  ];
  const scales=[['0 2 3 . 4 3 2 .','0 . 2 . 3 . 2 1'],['0 . 1 2 4 . 3 .','0 2 . 3 . 5 4 2'],
    ['0 . 2 . . 3 . .','0 . 3 . 4 2 . .'],['0 1 2 . 4 . 5 .','0 3 . 2 1 . 2 .']];
  const oct=solo==='reed'?0:1;
  return {
    title:walk,bpm,root,sc,vol:.89,rv:.4,
    prog:chords+' '+bridge+' '+chords,
    pad:{ins:'gateAir',v:.8,pan:.13},
    bass:{ins:'cello',pat:pulses[i%4],v:.72},
    arp:{ins:strings,pat:scales[i%4],dl:.12,pan:-.3,v:strings==='bell'?.45:.64},
    lead:{ins:solo,oct,pan:.08,v:solo==='reed'?.59:.84,
      mel:[...A,...B,...rest,...A,...rest,...B].join('|')},
    alt:{ins:i%2?'gateViola':'felt',oct:1,pan:.32,v:.57,
      mel:[...rest,...rest,...B,...rest,...A,...rest].join('|')},
    drum:{t:i%2?'X.......x.....x.':'X.........x.....',m:'......x.....x...',h:'..x.......x.....',crash:false,v:.42}
  };
}
// 区域1〜5の探索は music.js の個別曲を使用。
REGION_SCORES.forEach((row,i)=>{
  const area=i+6, id='explore'+area;
  SONGS[id]=arrangeRegion(row,area-5);
  THEMES[area-1].music=id;
});

// 探索の弱奏。曲ごとの分散和音2種と、9〜12小節でピアノに受け渡す旋律。
// 0〜5 はその小節の和音の音、旋律の 1〜7 は曲の音階。墓所と氷の洞は3拍子。
const EXPLORE_PIANO = [
  ['0-2-4--3','1--23-..','5--4321-|3---.5-7|6-4--.32|2---7,--.'], // 回廊
  ['0--2-.','..13--','4--.61\'|5-32--|4--1-6,|7,---..'], // 墓所
  ['0-.21-..','0--3.21-','1--.5-43|3--.7-5-|4-2--.7,1|4-1---..'], // 坑道
  ['3-.5-4','2--.4-','6.1\'3\'--|7-5--3|4.61\'-6|5-3---'], // 氷の洞
  ['0---.32-','1--.4---','5---.31-|2--.7,--2|3-1--.6,-|5,---.7,-.'], // 深淵
  ['0--23-.2','.12-4-3-','3-5--.65|6--.4-3-|1\'-6-.54-|5--2-...'], // 沼沢
  ['0.2--13-','1--.32-.','6-.1\'7-6-|4---1-24|6-4--.32|3-21--..'], // 砂時計
  ['0-1.3--2','2-.34-..','4-.61\'--6|5-3-.235|6--.3-1-|2-#7,--...'], // 祭壇
  ['2---4-5-','3--.1--.','1\'---6-4-|3---.1-3|5-7-2\'--7|5---3-..'], // 聖堂
  ['0-23..1-','..2-4-2-','2-.46--4|1---.6,1-|7,-2--.54|3--21---'], // 書庫
  ['0-.2.34-','1-3--.2-','3-.57-5-|6--.1\'-6-|7-.42--4|5---2-..'], // 尖塔
  ['0--.2-1-','0-2..3--','4---.16,-|2-.42--1|7,---4-21|1---.5,-.'], // 牢獄
  ['2-.4--5-','1---.3--','6---1\'-76|3--.1--3|2-5--.43|1---.5,-.'], // 月蝕
  ['0--.23-2','1-.23---','3--.4-6-|1\'--.6-4-|2\'-7-.5-4|3--21-..'], // 海峡
  ['0-.12--.','0---32-.','1-.35-3-|7--.5-3-|4---.6-4|2-7,--...'], // 戦場
  ['0-2--45-','2--.4-3-','4-6--.21|3-1--.35|6---.1\'76|5---2-..'], // 氷原
  ['3-.2.1--','..4-2--.','7-4--.21|2---.46-|1\'--.6-4-|3---1-..'], // 星喰い
  ['0-1-3-.2','2-.13--.','4-.61\'-6-|4-.62-4-|5-2--.7,-|1--.3---'], // 天秤
  ['0--2.31-','0-.32-1-','1--.4-6-|3--.1-6,2|4-.26--4|3--21-..'], // 玉座
  ['0-2.4--5','1--.3-2-','6-1\'--.76|5--43-1-|3-6--.43|2--.5---'], // 星環
];
EXPLORE_PIANO.forEach(([a,b,melody],i)=>{
  const song=SONGS[THEMES[i].music], three=song.bar===12;
  const hold=three?'0---..':'0---....', echo=three?'...3--':'....3---';
  const patterns=[a,b,a,hold, '.',echo,'.',b, hold,'.',hold,'.',
                  b,a,b,echo, hold,echo,hold,'.', a,b,echo,hold];
  const solo=Array(24).fill('.');
  solo.splice(8,4,...motif(melody));
  song.piano={ins:'felt', soft:true, patterns, solo, pan:-.12, v:.9, rv:.42};
  // ハープなどの伴奏とは交互に弾く。間奏は低音とパッドを残し、主奏は一度休む。
  const old=[].concat(song.arp.pat);
  song.arp.pat=patterns.map((_,bar)=>
    (bar>=4 && bar<7 || bar>=16 && bar<20) ? old[bar%old.length] : '.');
  for (const part of [song.lead,song.alt]) {
    part.mel=part.mel.split('|').map((m,k)=>k>=8 && k<12 ? '.' : m).join('|');
  }
  if (song.drum) song.drum.v*=.73;
});

// 各ボスの調、速さ、リズム、主奏、和音と主題。前半8小節と怒りの4小節を独立して作曲。
// 1文字は原則8分音符。' は上のオクターブ、, は下。三拍子の舞曲は1小節6音。
const BATTLE_SCORES={
  tidewyrm:['渦潮の咆哮',174,48,'min','storm','violins',
    '1 4 6 5^ 1 3 7 4 6 2 4 5^',
    "1-351'653|2-462'754|3-561'653|2-4-#75-2|5-351'3'1'6|3-51'3'1'53|7-2'7-542|4-61'642-",
    "6-1'3'5'3'1'6|2'64246-2|4'2'1'641'64|#72'5'2'#7525"],
  pyrebird:['灰より翔ける翼',186,50,'min','hunt','horns',
    '1 6 7 1 4 1 2 5^ 6 4 1 5^',
    "151'1'-753|6-61'3'1'65|752'2'-754|531'3'1'5-3|461'4'4'1'64|351'3'3'1'53|2462'6426|5-#72'5'2'#75",
    "61'3'3'5'3'1'6|41'4'4'61'64|3'1'5351'3'5'|5'2'#752#725"],
  starregent:['砕けた星の玉座',178,46,'hmin','march','organ',
    '1 5 6 4 2 7 1 5^ 4 6 2 5^',
    "1--51'7-5|2-752-75|6-31'6-31'|4-61'4'2'1'6|2--462'64|7-2'74-27|1'--531-3|5-752-75",
    "4'1'6-41'64|3'1'6-31'63|2'642462'6|752'5'2'757"],
  skelking:['骸骨王の葬列',156,50,'hmin','march','horns',
    '1 1 6 5 4 6 2 5 6 4 1 5',
    "1-15--43|1.137-5-|6-51'--65|7-425-7,1|4-46-51'6|3--561'3'1'|2'61'6-42-|7-2'7547,-",
    "1'1'3'1'6-53|4-61'4'3'2'1'|5-31'--75|2'742757-"],
  slimequeen:['ぬめる女王の円舞曲',178,48,'hmin','waltz','violins',
    '1 5 4 5 6 4 1 5 4 1 6 5',
    "5-3153|72'7-54|6-41'64|7-2'4'2'7|1'3'1'653|4-6-1'2'|3'1'51'35|7-547,-",
    "4'3'2'1'64|31'3'51'3'|6-1'3'1'6|74'2'757"],
  goblinking:['略奪団の戦太鼓',166,45,'min','hunt','brass',
    '1 1 7 1 4 6 7 5^ 1 4 6 5^',
    "1.134-31|5-431.57|2.247-42|31-1.357|4-461'1'64|6-531'653|7-2'7-542|#7-52#7,2-5",
    "1'1'51'-.35|4.61'4'1'64|3'1'653561'|2'-#7-5#72'5"],
  flamebeast:['灼熱の咆哮',174,52,'phr','rush','horns',
    '1 2 1 2 6 7 4 2 1 6 7 2',
    "1-21175,1|234-21-7,|1.121-35|2-345-62|6-561'-65|7-671'2'1'7|4-6-1'4'3'1'|2'6212-42",
    "5-1'2'1'75-|6-1'3'1'653|7427472'7|2'2'61'6421"],
  colossus:['山崩しの足音',148,50,'hmin','siege','horns',
    '1 1 6 6 4 1 2 5 1 4 6 5',
    "1--.51-1|1-23--.5|6--.13-6|1'--65--3|4--.61'-4|5-35--.1|2--461'64|7---52-7,",
    "1'-51'-531|4-61'4'--1'|3'-1'653-1|2'-7-2457"],
  frostwyrm:['凍てつく鱗',160,47,'min','storm','violins',
    '1 6 3 7 1 4 6 5^ 4 6 7 5^',
    "1'-75--34|6-1'6531'6|7-53-235|42-17,24-|1'7-5--34|6-1'2'4'-1'6|3'2'1'-653-|#7-2'5'#7-54",
    "1'4'3'2'1'-64|3'1'63-61'3'|2'74'2'7-42|#7-52'4'2'#7-"],
  abysseye:['覗く深淵',158,48,'loc','hunt','organ',
    '1 2 1 7 6 4 7 2 1 2 6 2',
    "5-14.351|2-64.2-4|5.1-54-3|747-2-42|6-1'7-5-3|4-6-1'4'1'6|7-2'7-242|2-42642-",
    "1'5153-51|2'6-42'1'64|6.1'3'6-1'3'|2'-64-212"],
  thunderbird:['雷雲を裂いて',182,54,'min','storm','violins',
    '6 7 1 1 4 6 7 5^ 1 3 6 5^',
    "1'-76-71'6|2'1'75-72'7|1'--5351'5|1'2'3'-2'1'75|4-61'4'1'64|3'-1'3'1'6-5|7-2'47-2'4'|5'-#7-2'45#7",
    "5-1'3'51'3'1'|3-573'752|61'3'6-51'3'|2'#7524#72'5'"],
  deathknight:['亡霊騎士の突撃',172,52,'hmin','rush','brass',
    '1 1 6 6 4 4 5 5 4 6 2 5',
    "1-33551'5|7-1'765-3|6-561'3'1'6|3--513-6|4-661'4'3'1'|6-1'654-6|7-2'742'47|5-7425-7",
    "4'1'64461'4'|3'1'6-531'6|2'6-41'642|7-2'75-47"],
  demonlord:['玉座に灯る業火',162,48,'hmin','siege','horns',
    '1 6 4 5 1 6 2 5 6 4 5 5',
    "1'--71'551|6--561'3-|4-61'4'-1'6|2'74-5--2|3'2'1'71'531|6-1'3'1'653|2-4642-6|7-2'75-27",
    "3'1'6531'3'1'|4'-1'61'4'1'6|72'4'72574'|5'--42'75-"],
  hydra:['毒沼の三つ首',162,50,'pdom','hunt','horns',
    '1 1 2 1 7 6 4 2 1 7 6 2',
    "5-653-23|13-12343|4-642.46|32-1-135|7-1'765-4|6-543-16|4-64-21'6|2-426-21",
    "1'5351'531|742-71'2'7|6-1'31'653|2'642'4-21"],
  fallen:['堕天の聖歌',168,45,'min','march','violins',
    '1 6 3 7 4 6 7 5^ 6 7 1 5^',
    "5-1'2'3'--5|1'761'--56|7-1'55357|432-7,-24|4-61'4'--6|3'2'1'6-1'3'6|7-1'2'4'-2'7|2'#75-24#75",
    "3'--1'6-51'|2'74'2'7-42|1'3'5'3'1'-53|#7-2'5'4'2'#75"],
  warden5:['千の瞳が開く時',164,49,'phr','siege','organ',
    '1 2 1 6 7 4 1 2 6 7 4 2',
    "1-15.321|2-262-46|3-51'7531|6-1'653-6|72472'-74|4-1'64-21|51'535-32|2-426421",
    "6-51'3'1'63|7-42'4'2'74|1'4'1'641'64|2'642-121"],
  warden6:['翠毒の円舞',174,50,'hmin','waltz','violins',
    '1 4 2 5 6 4 1 5 1 6 4 5',
    "31-535|4-1'614|26-421|7,24-57|6-3'1'65|41'46-2|31'5351|727,24-",
    "3'1'51'31'|63'1'651|41'4'61'4'|2'74'2'75"],
  warden7:['刻を奪う巨影',150,48,'pdom','siege','horns',
    '1 6 2 1 4 7 6 2 2 4 7 2',
    "1---1531|6-31-635|2.246-42|3--.5121|4-1'6-421|7,-24742-|6-1'3'1'-53|2--.6212",
    "2'.62'4'2'64|4'-61'4-61'|72'7427-4|6-2'6-421"],
  warden8:['炎冠の咆哮',180,47,'min','rush','brass',
    '1 1 6 7 4 1 7 5^ 6 4 1 5^',
    "1.551.53|1-3571'75|631'65316|7-42'7-24|4.1'1'461'6|5-31'5-31|724'2'7427|#7-52'#7-42",
    "3'-61'3'1'65|4'61'64-24|1'55351'3'5'|2'4'2'#75-42"],
  warden9:['湖底の竜歌',158,53,'min','storm','violins',
    '1 7 6 5^ 4 6 3 5^ 1 4 7 5^',
    "5-3-51'21|742-7,42-|6-3-61'65|#7-4-52#75|1'--64-21|3-1'651'36|757-3-57|#7-2'75-42",
    "1'3'5'1'35-1'|4'-61'6461'|72'4'2'71'75|2'#75#7-245"],
  warden10:['禁忌の頁',164,46,'hmin','march','organ',
    '1 4 6 5 2 5 1 5 4 2 1 5',
    "1.31-571'|6-41'64-2|3.63-51'6|7-24-57,2|2-4642-6|7-42'75-4|3-531'315|2-7,24572",
    "1'4'1'64-61'|2'642-462|51'3'1'53-1|74'2'7-542"],
  warden11:['落雷の翼',184,52,'hmin','rush','violins',
    '1 6 2 5 1 4 6 5 1 5 4 5',
    "5.531'531|61'6531'-6|2-462'642|7-52'4'2'75|1'71'3'5'3'1'5|41'46-421|63'1'65316|57-42'752",
    "1'31'51'3'51'|752'75'2'75|6-41'4'1'64|2'74'752'7-"],
  warden12:['鉄獄の掟',166,45,'phr','hunt','horns',
    '1 7 1 2 6 1 4 2 4 7 1 2',
    "1-1.15-1|7,-2.47,42|1-1.35-1|2.2464-2|6-13-61'6|3-55.321|4.641'6-4|2-1.2642",
    "4-1'4'1'6-4|7-2'47-42|531'5351'5|2'62'46-21"],
  warden13:['夜の戴冠',172,51,'hmin','waltz','organ',
    '1 6 5 1 4 2 6 5 1 4 2 5',
    "1'-7351'|61'6536|7-4257|53-1-3|4'1'6-41|2'642-4|3'1'6536|7-2'475",
    "1'533'1'5|61'4'1'64|2-4'2'64|72'74'2'7"],
  warden14:['白い帆の亡霊',166,49,'min','hunt','brass',
    '1 3 7 1 4 6 7 5^ 6 3 4 5^',
    "1--51351|3-575-32|7,-247-42|1-351'753|4-641'6-4|6-31'6-35|72'4'2'7-45|#7-2'5-24#7",
    "6-1'3'6-1'6|75-3573'5|41'4'1'641'6|2'5#72'4'2'#75"],
  warden15:['赤錆の軍勢',176,46,'hmin','march','horns',
    '1 1 4 5 6 2 1 5 4 6 2 5',
    "1.115315|3.33571'5|4.4461'64|7.775247|6-1'3'6536|2-464-21|35-1'5315|7427,2-5-",
    "4'4'1'61'4'64|3'-1'6-31'6|2'2642462|75'2'75-47"],
  warden16:['氷に刻む虹',172,51,'min','storm','violins',
    '1 6 7 3 4 1 2 5^ 6 7 4 5^',
    "3-51'3'1'53|6-1'6-356|42'742'7-5|3-757-32|61'4'-1'641|53-1'7531|2462'6426|#72'4'2'#75-2",
    "6-3'1'3'1'65|72'74'2'742|4'1'-641'64|#7-5'2'4'2'#75"],
  warden17:['星を裂くもの',178,47,'phr','rush','organ',
    '1 2 6 1 4 7 1 2 1 4 6 2',
    "1'2'1'5.351|2'64246-2|61'3'1'6-53|5.1'1'5351|4'1'64.1'64|2'742'7-42|351'53-21|26-42'642",
    "1'-53'1'535|4'1'61'6461'|3'1'6-31'63|2'4'2'64-21"],
  warden18:['審判の鐘',164,48,'hmin','siege','horns',
    '1 5 6 4 2 1 4 5 6 1 2 5',
    "1---51'53|7,--24752|6---31'65|4--1461'4|2'--64246|3'1'531'--3|41'4'1'6-42|7-42'7-52",
    "6-3'1'63-6|1'-53-51'3'|2'4'2'64246|72'5'-4'2'75"],
  warden19:['玉座を巡る戦い',182,44,'pdom','hunt','brass',
    '1 2 1 7 6 4 1 2 1 6 7 2',
    "1.151'531|2.264246|31'5351'3'1'|7-42'4'2'74|61'6531'63|41'64-261'|5.531'531|2-4262'64",
    "1'3'5'1'5351|6-3'1'6-31'|2'7427-2'7|4'2'64-212"],
  // 終幕で「門の灯」の下降する四音を重い行進に変える。
  warden20:['終わりなき深淵',176,50,'min','march','violins',
    '1 6 4 5^ 1 3 7 5^ 6 7 4 5^',
    "5--43-21|6,-1-3-56|4-61'4'3'1'6|#7-2'5'4'2'#75|1'--7531'5|3'2'1'7-535|7-2'4'2'742|#7-5-24#75",
    "3'-1'6-531'|4'2'7-2'4'2'7|1'4'6'4'1'641'|5'-4'2'#752'5'"]
};

// 大太鼓・軍楽スネア・低弦・刻みの順。強拍だけが揃うよう、裏拍をパート間で受け渡す。
const BATTLE_RHYTHMS={
  march: ['X.....x.X...x...', '....X..x....X.x.', 'x--xf-x-o-x-f-t-', '0.202.320.203.2.'],
  siege: ['X.......X.....x.', '........X...xx..', 'x---x-fox---f-x-', '002.0023032.002.'],
  hunt:  ['X..x..x.X..x..x.', '....X.......X..x', 'x--x--f-x--o--f-', '0.302.10.2302.1.'],
  storm: ['X...x..x..x...x.', '....X..x....X.x.', 'x-f-o-x-t-f-o-f-', '023.432.024.532.'],
  rush:  ['X.x...x.X.xx..x.', '....X.......X.xx', 'x.xx.-x.x.xx.-f-', '0.2.302.0.2.4032'],
  waltz: ['X.....x..x..',     '....X...X..x',     'x--xf-x-o-f-',     '023.102.304.']
};
// 合奏の合間にボス固有の音を残す。長い余韻の楽器は刻みから外す。
const BATTLE_COLOURS={
  tidewyrm:'flute',pyrebird:'power',starregent:'harpsi',
  skelking:'organ',slimequeen:'harpsi',goblinking:'reed',flamebeast:'power',
  frostwyrm:'flute',thunderbird:'reed',deathknight:'organ',hydra:'reed',
  warden6:'harpsi',warden7:'zither',warden9:'flute',warden10:'organ',
  warden12:'power',warden14:'reed',warden16:'flute',warden18:'organ',warden19:'power'
};
// ボスごとのピアノのリフ。左が登場、右が怒り。1区切り1拍、1文字16分音符。
const PIANO_RIFFS={
  tidewyrm:   ['L.35 8653 O.24 7542','L358 9863 O247 8754'],
  pyrebird:   ['L05O 85.C 03O5 8530','L058 C853 O358 9853'],
  starregent: ['L--5 C.53 O--7 7542','L.75 3C53 O.75 2C52'],
  skelking:   ['L--. O.35 C--. 5432','L.23 56C. O235 7653'],
  slimequeen: ['L-23 C.53 C.32',     'L235 C653 7643'],
  goblinking: ['L.0O ..2O .35. C.20','L02O .320 O.35 C653'],
  flamebeast: ['L.00 2.O. L.02 C.53','L020 3.O3 0356 8653'],
  colossus:   ['L--- .O.O L--- C-32','L..L O.32 L.02 356C'],
  frostwyrm:  ['L.35 64.2 O.46 53.2','L356 8753 2468 7642'],
  abysseye:   ['L..2 4.2. O..3 6.42','L.24 6.42 3.56 8642'],
  thunderbird:['L.36 535. O.35 7643','L363 5368 9763 5732'],
  deathknight:['L023 .O23 L.02 3.C.','L023 O235 L356 8532'],
  demonlord:  ['L--- C-53 O--- 2356','L--3 C653 O.23 5678'],
  hydra:      ['L02. 30.2 4.20 .C.3','L24. 642. 0246 8642'],
  fallen:     ['L.23 5.67 C-53 .O32','L235 76C. 3578 9753'],
  warden5:    ['L--2 642. L.24 6.O.','L.26 4246 O.24 6876'],
  warden6:    ['L.24 6.42 C.42',     'L.42 C246 8642'],
  warden7:    ['L.O. .3.2 L.O. .C53','L.O2 4352 L.O3 6573'],
  warden8:    ['L.03 O.03 L.35 6C53','L030 O353 L356 C875'],
  warden9:    ['L.46 7542 O.24 6754','L246 8642 3579 8753'],
  warden10:   ['L--3 4.23 C..3 6753','L235 4320 C.35 8765'],
  warden11:   ['L.35 6353 O26. 537.','L353 6358 O263 8675'],
  warden12:   ['L.O. 0L.3 2.O. L.C.','L.02 0L35 C.32 0L53'],
  warden13:   ['L--3 C.64 O.53',     'L.36 C864 6532'],
  warden14:   ['L..O 3.2. L..O 5.32','L02O 532O 356O 8765'],
  warden15:   ['L..L O235 C..C 5320','L03L 2356 C53C 8763'],
  warden16:   ['L.25 7642 L.35 8653','L257 8642 C357 9865'],
  warden17:   ['L42. 6.42 L64. 8.64','L426 8246 O642 8684'],
  warden18:   ['L--- C.53 L--. C.64','L.35 C853 L.46 C864'],
  warden19:   ['L.3O .53O .65O .C53','L23O 356O 568O 9753'],
  warden20:   ['L.23 56C. O.35 8653','L235 68C5 3579 8653']
};
function pianoPart(id,angry,bar,phrases){
  const [opening,fury]=PIANO_RIFFS[id].map(s=>s.replaceAll(' ',''));
  const triple=bar===12;
  const patterns=[],solo=[];
  for(let i=0;i<16;i++){
    const run=triple?'L.2356865320':'L.02356798654320';
    const answer=triple?'L-20O-35C-53':'L-20O-35C-53O-32';
    if(i>=8 && i<12){
      // 間奏ではピアノが主旋律を引き継ぐ。左手のオクターブで拍を保つ。
      solo[i]=phrases[i-8];
      patterns.push(triple?'L---2---O---':angry?'L--02--0O--23--2':'L---2---O---2---');
    }else if(i%4===3){
      patterns.push(angry||i===15?run:answer);
    }else if(i%4===1){
      patterns.push(angry?answer:triple?'O-32C.53C-32':'O-32C-53O-32C-53');
    }else{
      patterns.push(angry||i>=12?fury:opening);
    }
  }
  return {ins:'concert',patterns,solo,pan:.11,v:angry?1.13:1.08,rv:.29};
}
function battleScore(id,row,angry){
  const [title,bpm,root,sc,rhythm,solo,changes,theme,outcry]=row;
  const [war,field,bass,ost]=BATTLE_RHYTHMS[rhythm];
  const triple=rhythm==='waltz', bar=war.length;
  const lines=motif(theme), chords=changes.split(' ');
  const blocks=[lines.slice(0,4),lines.slice(4),motif(outcry)];
  // 前半は主題→応答→低声の間奏→合奏。怒りでは新しい主題で割り込み、高声と低声が交代する。
  const order=angry?[2,0,1,2]:[0,1,0,1];
  const blank=['.','.','.','.'];
  const main=order.flatMap((n,i)=>i===2?blank:blocks[n]);
  // 最終戦の間奏では「灯りを継ぐ者」冒頭の跳躍をニ短調・四拍子で再現する。
  const reprise=id==='warden20' && !angry && motif("351'7-535|1'--6-356|1'-63-461'|5---.24#7");
  const reply=order.flatMap((n,i)=>{
    if(i===2 && reprise)return blank;
    if(i>=2)return blocks[n];
    // 主奏が息をつくところで低声が追いかける。最後の合奏まで全音を重ねない。
    return blocks[n].map((phrase,measure)=>{
      if(measure%2===0)return '.';
      return phrase.split(' ').map((note,j)=>j<bar/4?'.':note).join(' ');
    });
  });
  const lead=angry?(solo==='violins'?'horns':'violins'):solo;
  const counter=(!angry&&BATTLE_COLOURS[id])||(['violins','organ'].includes(lead)?'horns':'violins');
  const counterLevel={power:1.46,organ:1.35,reed:.62,harpsi:1.8,flute:.74,zither:.94};
  const pad=triple?'c - . c - .':rhythm==='hunt'?'c . . c . . c .':'c - . . c . . .';
  const hit=triple?'c . . . . .':'c . . . . . . .';
  const fanfare=triple?'x-fox-t-f-o-':'x-fox-f-o-fto-f-';
  const drive=triple?'X.x..xX.x..x':'X..x.xx.X.x..xx.';
  const roll=triple?'....X..xxXxx':'....X...x.x.xxXx';
  const climax=triple?'X.x.xxX.xxXx':'X.x.X.xxXxXxXxXx';
  const quiet=triple?'0..2..3.2...':'0...2..30...2.3.';
  const parts={pad:[],bass:[],arp:[],war:[],field:[],tom:[],cym:[]};
  for(let i=0;i<16;i++){
    const fill=i%4===3, bridge=i>=8&&i<12, last=i>=12;
    const hot=angry||last, breakBar=bridge&&!angry&&i<10;
    parts.pad.push(breakBar?'.':fill?hit:hot||i%2===0?pad:'c');
    parts.bass.push(breakBar?(triple?'x-----f-----':'x-------f-------'):fill||angry&&i%2?fanfare:bass);
    // ピアノの速いパッセージでは低弦の手数を抑える。
    const strings=bridge?'.':fill||hot&&i%2===0?quiet:ost;
    parts.arp.push([...strings].join(' '));
    parts.war.push(breakBar?'X...':hot&&i%2?drive:war);
    parts.field.push(breakBar?'':fill?(last||angry?climax:roll):field);
    parts.tom.push(fill?(triple?'......x.x.x.':'..........x.x.x.'):angry?(triple?'..x...x...x.':'..x...x...x...x.'):'');
    parts.cym.push(breakBar?'':angry?(triple?'x.x.x.x.x.x.':'x.x.x.x.x.x.x.x.'):(triple?'..x...x...x.':'..x...x...x...x.'));
  }
  const choir=solo==='organ'||rhythm==='siege'||(angry&&solo==='violins')||id==='fallen'||id==='warden20';
  return {
    title,bpm:angry?Math.round(bpm*1.075):bpm,root,sc,bar,vol:angry?.94:.97,rv:.23,
    prog:order.flatMap(n=>chords.slice(n*4,n*4+4)).join(' '),
    pad:{ins:choir?'choir':'brass',v:choir?1.04:.48,pat:parts.pad,rv:.43,pan:.16},
    bass:{ins:'iron',v:1.04,pat:parts.bass,rv:.07},
    arp:{ins:'spiccato',v:angry?.75:.69,pat:parts.arp,pan:-.38,rv:.18},
    piano:pianoPart(id,angry,bar,reprise||blocks[order[2]]),
    lead:{ins:lead,oct:1,pan:-.07,rv:.28,v:lead==='organ'?1.52:1.04,mel:main.join('|')},
    alt:{ins:counter,oct:['flute','harpsi','zither'].includes(counter)?1:0,pan:.38,rv:.3,
      v:counterLevel[counter]||.84,mel:reply.join('|')},
    drum:{war:parts.war,field:parts.field,t:parts.tom,h:parts.cym,rv:.17,v:angry?.82:.76,
      crash:false,impacts:angry?[0,4,8,12,14]:[0,4,12]}
  };
}
for(const [id,row] of Object.entries(BATTLE_SCORES)){
  SONGS[id]={...battleScore(id,row,false),fury:battleScore(id,row,true)};
}

// タイトルと試聴室は同じ音源を使う。試聴室では曲を選ぶまで読み込まない。
const HOME_TRACK='homeM';
const pianoFile=id=>audioAsset(id.slice(-1)+'.mp3');
const PIANO_TRACKS = {
  homeM:{title:'月影の回廊',hint:'ピアノに応える独奏',bpm:64},
  homeQ:{title:'水鏡の祈り',hint:'静かな三拍子',bpm:70},
  homeR:{title:'夜を渡る鳥',hint:'ハープと弦の対話',bpm:86},
  homeS:{title:'水底の鐘',hint:'鐘の響きと男声合唱',bpm:70},
  homeP:{title:'終わりなき深淵',hint:'七音の主題',bpm:70},
  homeN:{title:'星降る礼拝堂',hint:'星をつむぐ三拍子',bpm:68},
  homeO:{title:'名もなき鎮魂歌',hint:'祈りの声とヴァイオリン',bpm:60},
  homeK:{title:'水底の聖堂',hint:'ピアノと祈りの合唱',bpm:66},
  homeL:{title:'門が目覚める刻',hint:'低い弦から広がる混声合唱',bpm:84},
  homeG:{title:'灯りを継ぐ者',hint:'希望を運ぶアルペジオ',bpm:92},
  homeF:{title:'門の下に朝は来ない',hint:'静寂と余韻の夜想曲',bpm:68},
  homeH:{title:'影の足音',hint:'迫りくる低音のリズム',bpm:126},
  homeI:{title:'仮面たちの夜会',hint:'妖しいワルツ',bpm:104},
  homeJ:{title:'深淵に星を灯す',hint:'重厚な和音と高鳴り',bpm:79}
};
// 試聴もゲームと同じ再生系を使う。閉じたら直前の場面の続きに戻る。
const SoundRoom=(()=>{
  const albums={
    piano:Object.entries(PIANO_TRACKS).map(([id,track])=>[id,id.slice(-1),id===HOME_TRACK?'標準のホーム曲':track.hint]),
    home:HOME_SCORES.map(([id,title,hint],i)=>[id,String.fromCharCode(65+i),hint]),
    area:THEMES.map((z,i)=>[z.music,'W'+(i*5+1)+'–'+(i*5+5),z.name]),
    boss:BOSSES.map(b=>[b.id,'W'+(b.tier+1)*5,b.name])
  };
  const song=id=>PIANO_TRACKS[id]||SONGS[id];
  const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  let playing='',fury=false,stamp='';
  function setPhase(active){
    fury=active;
    $('phaseCalm').setAttribute('aria-pressed',!active);
    $('phaseFury').setAttribute('aria-pressed',active);
    for(const b of $('soundList').children){
      const score=song(b.dataset.track);
      b.querySelector('small span').textContent=(active?score.fury:score).bpm;
    }
    refresh();
  }
  function preview(){
    return playing?{key:'preview',id:playing,fury,volume:PIANO_TRACKS[playing]?1:.84}:null;
  }
  function update(){
    const state=GameMusic.previewState();
    if(!playing||state?.id!==playing)return;
    const time=state.duration?clock(state.time)+' / '+clock(state.duration):'';
    if(stamp===time+playing+fury)return;
    stamp=time+playing+fury;
    $('soundNow').textContent=(fury?'怒り　':'再生中　')+song(playing).title;
    if(!time)return;
    const seek=$('pianoSeek');
    seek.disabled=false;seek.max=state.duration;seek.value=state.time;
    seek.setAttribute('aria-valuetext',time);
    $('pianoTime').textContent=time;
  }
  function refresh(){
    stamp='';
    for(const b of $('soundList').children)b.setAttribute('aria-pressed',b.dataset.track===playing);
    $('soundNow').textContent=playing?'読み込み中　'+song(playing).title:
      AudioMix.enabled('music')?'曲をタップして試聴':'設定でBGMの音量と消音を確認してください';
    $('soundStop').disabled=!playing;
    $('pianoSeek').disabled=true;
    $('pianoSeek').value=0;
    $('pianoSeek').removeAttribute('aria-valuetext');
    $('pianoTime').textContent='–:–– / –:––';
    const use=$('setHome');
    use.hidden=!playing.startsWith('home');
    use.disabled=SAVE.homeMusic===playing;
    use.textContent=use.disabled?'ホームに設定済み':'ホーム曲に設定';
    update();
  }
  function stop(){
    if(playing)GameMusic.stopPreview(playing);
    playing='';refresh();
  }
  function failed(){
    stop();
    $('soundNow').textContent='再生できません。もう一度タップしてください';
  }
  function list(album){
    stop();
    $('pianoProgress').hidden=album!=='piano';
    $('bossPhase').hidden=album!=='boss';
    for(const b of $('soundRoom').querySelectorAll('[data-album]'))b.setAttribute('aria-pressed',b.dataset.album===album);
    $('soundList').innerHTML=albums[album].map(([id,no,hint])=>`<button type="button" data-track="${id}">
      <em>${no}</em><span><b>${song(id).title}</b><small>${hint} ・ <span>${song(id).bpm}</span> BPM</small></span>
      <i aria-hidden="true"></i></button>`).join('');
    $('soundList').scrollTop=0;
    setPhase(false);
  }
  function open(album){
    list(album);$('soundRoom').showModal();
    GameMusic.pause();
  }
  function init(){
    const options=$('homeMusic');
    for(const [id] of [...albums.piano,...albums.home]){
      options.add(new Option(song(id).title+(id===HOME_TRACK?'（標準）':''),id));
    }
    options.value=SAVE.homeMusic;
    options.onchange=()=>{
      SAVE.homeMusic=options.value;
      SAVE.homeMusicChosen=true;
      writeSave();unlockAudio();
    };
    $('setHome').onclick=()=>{
      if(!playing.startsWith('home'))return;
      options.value=playing;
      options.onchange();
      refresh();
    };
    $('listen').onclick=()=>open('piano');
    $('soundClose').onclick=()=>$('soundRoom').close();
    $('soundRoom').onclose=stop;
    $('soundStop').onclick=stop;
    $('phaseCalm').onclick=()=>setPhase(false);
    $('phaseFury').onclick=()=>setPhase(true);
    $('pianoSeek').oninput=e=>{GameMusic.seek(Number(e.target.value));stamp='';update();};
    for(const b of $('soundRoom').querySelectorAll('[data-album]')){
      b.onclick=()=>{if(b.getAttribute('aria-pressed')!=='true')list(b.dataset.album);};
    }
    $('soundList').onclick=e=>{
      const b=e.target.closest('[data-track]');if(!b)return;
      const id=b.dataset.track,wasPlaying=id===playing;
      stop();if(wasPlaying||!AudioMix.enabled('music'))return;
      unlockAudio();
      if(!SND.ctx){failed();return;}
      playing=id;refresh();
      GameMusic.tick();
    };
    const album=new URLSearchParams(location.search).get('music');
    if(Object.prototype.hasOwnProperty.call(albums,album))open(album);
  }
  return {init,albums,preview,update,failed};
})();
