'use strict';
// node tests/descent.cjs [--battle]  ブラウザのセーブを使わず、ゲーム本体と同じ戦闘関数を検証する。
const fs=require('node:fs'),path=require('node:path');
const source=['data','abyss','descent','relics','core','pathattacks','treasure','town','forge','training','allies','music','soundtrack','playback'].map(file=>fs.readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8')).join('\n');
const ui=fs.readFileSync(path.join(__dirname,'../js/ui.js'),'utf8');
const roll=ui.slice(ui.indexOf('function rollChoices()'),ui.indexOf('function levelForecast'));
const test=fs.readFileSync(__filename,'utf8').replaceAll('\r','').split('// BODY\n').pop();
require('node:vm').runInThisContext('(function checkCampaign(require, fs, path, __dirname){'+source+'\n'+roll+'\n'+test+'\n})')(require,fs,path,__dirname);
process.exit(0);
// BODY

const assert=require('node:assert/strict');
let seed=87631;
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const nothing=()=>{}, recordMonster=nothing, banner=nothing, toast=nothing, sfx=nothing, markBag=nothing;
let writable=true;
const SND={ctx:null},JOY={},KEYS=new Set(),INPUT={x:0,y:0}, writeSave=()=>writable, node={showModal:nothing};
const nodes={}, $=id=>nodes[id]??={showModal:nothing,close:nothing,addEventListener:nothing};
const startGame=newRun;
Journey.init();
const onDeath=()=>{S.mode='dead';};
const empty=()=>Training.load({mastery:{},autoSalv:-1,keepUp:true,bestiary:{},evos:{},best:{}});
let SAVE=empty();
const legacy=Training.load({gold:879,training:{warrior:{armor:5},all:{hp:8}}});
for(const [cls,seconds] of [['assassin',.58],['samurai',.5]]){
  SAVE=empty();newRun(cls);P.lv=30;Allies.levelUp();
  const [one,two]=S.allies;
  one.unit.inv=0;two.unit.inv=2;
  const old=one.unit.hp, hp=P.hp;
  useSkill();assert(P.dash);
  assert(Math.abs(one.unit.inv-seconds)<1e-8);assert.equal(two.unit.inv,2);
  hurtPlayer(500);Allies.hurt(one,500);
  assert.equal(P.hp,hp);assert.equal(one.unit.hp,old);
  for(let t=0;t<40;t++){updatePlayer(1/60);Allies.update(1/60);}
  hurtPlayer(20);Allies.hurt(one,20);
  assert(P.hp<hp&&one.unit.hp<old);
  P.skillT=0;one.unit=null;useSkill();assert.equal(one.unit,null);
}
// 本体と分身の世代を区別し、実際の戦闘時計・敵・ダメージ判定を使う。
function checkShadows() {
  const step = frames => {
    for (let n=0;n<frames;n++) { S.t+=1/60; Allies.update(1/60); }
  };
  const down = s => { s.unit.inv=0; Allies.hurt(s,1e6); };
  SAVE=empty();newRun('assassin');S.enemies=[];
  P.lv=29;Allies.levelUp();assert.equal(Allies.members().length,0);
  P.lv=30;Allies.levelUp();
  const [a,b]=S.allies;
  assert.notEqual(a.ty,b.ty);
  assert(Allies.roles.assassin.every(r=>Allies.maxHp(r)===205));
  const start={...a.unit};
  step(60);
  assert(d2(start.x,start.y,a.unit.x,a.unit.y)>40**2);
  step(239);assert.equal(S.shadows.length,0);
  step(1);assert.equal(S.shadows.length,2);
  const child=S.shadows[0];
  assert.equal(a.role,child.role);assert.notEqual(a.unit,child.unit);
  assert.equal(a.unit.maxHp,child.unit.maxHp);
  assert(d2(a.unit.x,a.unit.y,child.unit.x,child.unit.y)<=58**2+.01);
  step(300);assert.equal(S.shadows.length,6);
  step(300);assert.equal(S.shadows.length,10);
  step(300);assert.equal(Allies.members().length,12);
  for(const s of [a,child]){
    s.unit.inv=0;Allies.hurt(s,100);assert.equal(s.unit.hp,205-68);
  }
  P.lv=50;Allies.levelUp();recoverParty(1);
  assert(Allies.members().every(s=>s.role.evolved && s.unit.lv===50 && s.unit.hp===293));
  useSkill();assert(Allies.members().every(s=>s.unit.inv>=.58-1e-9));
  down(a);down(b);
  for(const s of S.shadows.slice(1))down(s);
  assert.equal(S.shadows.length,1);
  step(299);assert.equal(S.shadows.length,1);
  step(1);assert.equal(S.shadows.length,2);
  step(300);assert.equal(S.shadows.length,4);
  assert(S.shadows.every(s=>s.role===child.role && s.unit.maxHp===293));
  assert(S.allies.every(s=>!s.unit));
  step(50*60+1);
  assert.equal(S.shadows.length,10);
  assert(a.unit && b.unit && a.ty!==b.ty && a.role.evolved && b.role.evolved);
  assert.equal(new Set(Allies.members().map(s=>s.i)).size,12);
  for(const s of S.shadows)s.unit.inv=0;
  P.inv=1;addHz({k:'circle',x:P.x,y:P.y,r:ROOM,delay:0,dmg:1e6});
  updateHazards(1/60);assert.equal(S.shadows.length,0);
  assert(a.unit && b.unit);

  newRun('assassin');P.lv=30;Allies.levelUp();S.enemies=[];step(300);
  const guard=S.shadows[0].unit;
  Object.assign(guard,{x:P.x+170,y:P.y+70,inv:0});
  const e=spawnEnemy('slime',{elite:false,pos:{x:guard.x+60,y:guard.y-30}});
  assert.equal(Allies.guardTarget(e,Allies.members()),guard);
  const y=e.y, hp=P.hp;
  updateEnemies(1/60);assert(e.y>y);
  e.x=guard.x;e.y=guard.y;updateEnemies(1/60);
  assert.equal(P.hp,hp);assert(guard.hp<guard.maxHp);
  guard.inv=0;
  const before=guard.hp;
  eshoot(guard.x+1,guard.y,-1,0,60,10,'#fff');updateEShots(1/60);
  assert.equal(S.eshots.length,0);assert(guard.hp<before);
  assert.equal(P.hp,hp);
  for(const c of CLASSES.filter(c=>c.id!=='assassin')){
    newRun(c.id);P.lv=50;Allies.levelUp();S.enemies=[];step(960);
    assert.equal(S.shadows.length,0);assert.equal(Allies.members().length,2);
  }
  console.log('Ninja guards OK: patrol, targeting, contact, projectiles, 5s generations, cap, evolution, damage, independent survival and respawn');
}
checkShadows();
function checkAllyMovement() {
  const tick = () => { S.t+=1/60; Allies.update(1/60); };
  let count=0;
  for(const c of CLASSES.filter(c=>c.id!=='assassin')){
    for(const role of Allies.roles[c.id])for(const lv of [30,50]){
      SAVE=empty();newRun(c.id);P.lv=lv;S.enemies=[];Allies.levelUp();
      const [slot,other]=S.allies;
      // 抽選枠も全種類を検証。もう一方は復帰待ち。
      other.unit=null;other.backAt=60;
      slot.role=Allies.form(role,lv);slot.ty=slot.role.ty;
      const u=slot.unit, start={...u};
      for(let i=0;i<60;i++)tick();
      assert(d2(start.x,start.y,u.x,u.y)>40**2,slot.role.name+' patrol');
      const e=spawnEnemy('slime',{elite:false,pos:{x:P.x-220,y:P.y}});
      e.hp=e.maxHp=1e7;
      let attacked=false;
      for(let i=0;i<240;i++){
        tick();
        if(u.swing>0)attacked=true;
      }
      const distance=Math.hypot(e.x-u.x,e.y-u.y);
      assert.equal(u.foe,e);
      assert(attacked && distance<slot.role.range,slot.role.name+' reach '+distance);
      assert(distance>slot.role.range*.5,slot.role.name+' spacing '+distance);
      e.dead=true;tick();assert.equal(u.foe,null);
      P.x=P.y=18;
      for(let i=0;i<600;i++){
        tick();
        assert(u.x>=18 && u.x<=ROOM-18 && u.y>=18 && u.y<=ROOM-18);
      }
      assert(d2(P.x,P.y,u.x,u.y)<480**2,slot.role.name+' regroup');
      assert.equal(S.shadows.length,0);
      count++;
    }
    newRun(c.id);P.lv=30;S.enemies=[];Allies.levelUp();
    for(const side of [-1,1])spawnEnemy('slime',{pos:{x:P.x+side*220,y:P.y}});
    tick();
    const [a,b]=S.allies;
    assert.equal(a.unit.foe,S.enemies[0]);assert.equal(b.unit.foe,S.enemies[1]);
    a.unit.inv=0;Allies.hurt(a,1e6);S.t=a.backAt;tick();
    assert(a.unit && a.role.tile!==b.role.tile);
    tick();assert(a.unit.foe);
  }
  console.log('Autonomous allies OK:',count,'forms, patrol, spacing, attacks, split targets, bounds, regroup and replacement');
}
checkAllyMovement();
function checkStarSpirits() {
  const spirits=Allies.roles.summoner.filter(r=>r.rank===3);
  assert.equal(spirits.length,4);
  assert(Allies.roles.ranger.every(r=>!r.spirit && !r.evo.spirit));
  assert(Allies.roles.summoner.filter(r=>r.rank<3).every(r=>!r.spirit && !r.evo.spirit));
  function setup(type,lv){
    SAVE=empty();newRun('summoner');P.lv=lv;Allies.levelUp();S.enemies=[];
    P.st.crit=0;
    const slot=S.allies[0];
    slot.role=Allies.form(spirits.find(r=>r.spirit===type),lv);
    slot.ty=slot.role.ty;
    Object.assign(slot.unit,{x:P.x,y:P.y,cd:0});
    S.allies[1].unit=null;S.allies[1].backAt=60;
    return slot;
  }
  function target(dx,dy=0){
    const e=spawnEnemy('slime',{elite:false,pos:{x:P.x+dx,y:P.y+dy}});
    e.maxHp=e.hp=1e6;e.def={...e.def,weak:[],resist:[]};
    return e;
  }
  for(const lv of [30,50]){
    const evolved=lv===50;
    const sun=setup('sun',lv), a=target(170), b=target(275);
    Allies.update(0);assert.equal(a.sunUntil,2);assert(!b.sunUntil);
    assert.equal(sun.unit.cd,1.6);
    updateZones(.33);assert.equal(!!b.sunUntil,evolved);
    // 固定した乱数で印の対象、対象外、持続ダメージと失効後を比較。
    const strike=dot=>{seed=31;return hitEnemy(a,1000,'slash',{dot,kb:0});};
    const marked=strike(false), normal=strike(true);
    assert(Math.abs(marked/normal-1.15)<.002);
    S.t=2;assert.equal(strike(false),normal);

    setup('gravity',lv);const center=target(135), pulled=target(135,85), boss=target(135,-70);
    boss.boss=true;Allies.update(0);
    assert(center.hp<center.maxHp && pulled.ky<0 && pulled.slow===1.2);
    assert(boss.hp<boss.maxHp && !boss.kx && !boss.ky && !boss.slow);
    assert.equal(S.zones.length,Number(evolved));

    const fox=setup('fox',lv), blocker=target(65), elite=target(110), main=target(190);
    elite.elite=true;main.boss=true;Allies.update(0);
    assert.equal(fox.unit.foe,main);assert.equal(S.shots.length,evolved?3:1);
    assert(S.shots.every(s=>s.prey===main));
    const first=S.shots[0];
    const base=fox.role.power*lvGrow()*1.2+W().dmg*.2;
    assert.equal(first.dmg,base*(1+P.up.bond));
    for(let i=0;i<50;i++)updateShots(1/60);
    assert.equal(blocker.hp,blocker.maxHp);assert.equal(elite.hp,elite.maxHp);
    assert(main.hp<main.maxHp-first.dmg*P.st.affMult*1.35);
    main.dead=true;fox.unit.cd=0;Allies.update(0);
    assert.equal(fox.unit.foe,elite);
    elite.dead=true;updateShots(1/60);assert(S.shots.every(s=>!s.prey));

    setup('eclipse',lv);const victim=target(155);
    Allies.update(0);const powers=S.shots.map(s=>s.dmg);
    for(let i=0;i<45;i++)updateShots(1/60);
    assert.equal(S.zones.length,evolved?2:1);
    assert(S.zones.every(z=>z.r===105 && powers.includes(z.dmg*2)));
    const hp=victim.hp;
    updateZones(.34);assert.equal(victim.hp,hp);
    updateZones(.03);assert(victim.hp<hp);assert.equal(S.zones.length,0);
  }
  console.log('Star spirits OK: 4 exclusive effects, both stages, mark expiry, boss immunity, target priority and afterblasts');
}
checkStarSpirits();
function checkStarAnimals() {
  const animals=Allies.roles.ranger;
  function setup(name,lv) {
    SAVE=empty();newRun('ranger');P.lv=lv;Allies.levelUp();S.enemies=[];
    P.st.crit=0;P.weapon.dmg=100;P.up.bond=.2;
    const [slot,other]=S.allies;
    other.unit=null;other.backAt=60;
    slot.role=Allies.form(animals.find(a=>a.name===name),lv);
    slot.ty=slot.role.ty;
    Object.assign(slot.unit,{x:P.x,y:P.y,cd:0});
    return slot;
  }
  function target(dx,dy=0) {
    const e=spawnEnemy('slime',{elite:false,pos:{x:P.x+dx,y:P.y+dy}});
    e.hp=e.maxHp=1e6;e.def={...e.def,weak:[],resist:[]};
    return e;
  }
  for(const lv of [30,50]) {
    const panther=setup('影豹',lv), blocker=target(40), elite=target(80), boss=target(130);
    elite.elite=true;boss.boss=true;
    const power=()=> (panther.role.power*lvGrow()*1.2+P.weapon.dmg*.2)*(1+P.up.bond);
    // 同じ乱数で通常の命中計算と照合。追撃の相手には主撃の強敵補正を持ち越さない。
    seed=41;
    const expected=hitEnemy(boss,power()*1.6,'dark');
    const extra=lv===50?hitEnemy(blocker,power()*.6,'dark'):0;
    boss.hp=boss.maxHp;blocker.hp=blocker.maxHp;
    seed=41;Allies.update(0);
    assert.equal(panther.unit.foe,boss);assert.equal(boss.maxHp-boss.hp,expected);
    assert.equal(blocker.maxHp-blocker.hp,extra);assert.equal(elite.hp,elite.maxHp);
    assert(S.fx.some(f=>f.k==='fang'&&f.strong));
    boss.dead=blocker.dead=true;panther.unit.cd=0;P.weapon.dmg=200;
    seed=72;
    const first=hitEnemy(elite,power()*1.6,'dark');
    const second=lv===50?hitEnemy(elite,power()*.32*1.6,'dark'):0;
    elite.hp=elite.maxHp;
    seed=72;Allies.update(0);
    assert.equal(panther.unit.foe,elite);assert.equal(elite.maxHp-elite.hp,first+second);

    const bear=setup('大熊',lv), front=target(65), rear=target(-90), side=target(0,145);
    const main=target(0,-145), chilled=target(-145), far=target(0,195);
    main.boss=true;side.elite=true;chilled.slow=2;
    Allies.update(0);
    assert(front.hp<front.maxHp);assert.equal(rear.hp<rear.maxHp,lv===50);
    const wave=S.zones[0];
    assert(wave.tremor&&wave.R===160);
    assert.equal(wave.dmg,(bear.role.power*lvGrow()*1.2+20)*1.2*.6);
    updateZones(.12);assert.equal(side.hp,side.maxHp);
    updateZones(.21);
    assert(side.hp<side.maxHp&&side.ky>0&&side.slow===1);
    assert(main.hp<main.maxHp&&!main.kx&&!main.ky&&!main.slow);
    assert.equal(chilled.slow,2);assert(rear.slow===1);
    const hp=side.hp;
    updateZones(.04);assert.equal(side.hp,hp);assert.equal(far.hp,far.maxHp);
    assert.equal(S.zones.length,0);
  }
  console.log('Star animals OK: weapon scaling, priority, pursuit, shockwave, slow and boss immunity');
}
checkStarAnimals();
SAVE=empty();S=null;P=null;seed=87631;
assert.equal(legacy.gold,879);assert.equal(legacy.training.warrior.armor,5);assert.equal(legacy.training.all.hp,8);
const pianoFiles=new Set();
assert.equal(SoundRoom.albums.piano.map(row=>row[1]).join(''),'MQRSPNOKLGFHIJ');
for (const [id,no] of SoundRoom.albums.piano) {
  const track=PIANO_TRACKS[id];
  assert(track.title && track.hint && track.bpm>0 && !SONGS[id]);
  const file=path.join(__dirname,'../audio/piano',no+'.mp3');
  const data=fs.readFileSync(file);
  assert(data.length>1e6 && data.includes(Buffer.from(track.title)),id);
  pianoFiles.add(require('node:crypto').createHash('sha256').update(data).digest('hex'));
}
assert.equal(pianoFiles.size,14);
// 試聴室と本編で使う音源・曲割りを同じデータで検証する。
const document={hidden:false,getElementById:()=>node};
assert.equal(PIANO_TRACKS[HOME_TRACK].title,'月影の回廊');
assert.deepEqual(SoundRoom.albums.piano[0],['homeM','M','標準のホーム曲']);
assert.equal(SceneMusic.home(AudioMix.settings({})),HOME_TRACK);
const oldHome=AudioMix.settings({homeMusic:'homeG',muted:true,levels:{music:43},gold:1234});
assert.equal(oldHome.homeMusic,'homeM');
assert(oldHome.muted && oldHome.levels.music===43 && oldHome.gold===1234);
assert.equal(AudioMix.settings({homeMusic:'auto'}).homeMusic,'auto');
for(const [id] of [...SoundRoom.albums.piano,...SoundRoom.albums.home]){
  if(id!=='homeG')assert.equal(AudioMix.settings({homeMusic:id}).homeMusic,id);
  assert.equal(SceneMusic.home(AudioMix.settings({homeMusic:id,homeMusicChosen:true})),id);
}
const savedLevels=AudioMix.settings({music:false,voice:false,levels:{music:114,sound:-1,voice:54}});
assert.equal(savedLevels.music,false);assert.equal(savedLevels.voice,false);assert.equal(savedLevels.sound,false);
assert.deepEqual(savedLevels.levels,{music:100,sound:0,voice:54});
for(const homeMusic of ['fake','homeUnknown','constructor','__proto__',null,{}]){
  assert.equal(SceneMusic.home(AudioMix.settings({homeMusic})),HOME_TRACK);
}
for(const [file,hash] of Object.entries(PIANO_FILES)){
  const bytes=fs.readFileSync(path.join(__dirname,'../audio/piano',file));
  assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex').slice(0,10),hash);
}
for(const b of BOSSES){
  for(const rage of [false,true]){
    const pick=SceneMusic.select({mode:'play',boss:{id:b.id,rage}});
    assert.equal(pick.id,b.id);assert.equal(pick.fury,rage);
  }
}
for(const theme of THEMES)assert.equal(SceneMusic.select({mode:'play',theme}).id,theme.music);
console.log(SoundRoom.albums.piano.length+SoundRoom.albums.home.length,'home choices, asset versions, 20 dungeons, 31 bosses and rage scenes OK');
assert.equal(SoundRoom.albums.home.length,5);
assert.equal(SoundRoom.albums.area.length,20);
assert.equal(SoundRoom.albums.boss.length,31);
const scores=new Set();
function checkSong(id,song){
  assert(song && song.title,id);
  const bars=song.prog.split(' ').length;
  const events=songCompile(song);
  assert.equal(events.length,bars*(song.bar||16));
  assert(events.flat().length>20);
  for(const [part,n,d] of events.flat()){
    assert(d>0 && (part==='drum'?DRUMS[n]:(INS[song[part].ins] && Number.isFinite(n))),id);
  }
  scores.add(JSON.stringify(events));
}
for(const [id] of Object.values(SoundRoom.albums).flat()){
  if(!PIANO_TRACKS[id])checkSong(id,SONGS[id]);
}
assert.equal(scores.size,56);
// 主旋律、伴奏、怒りの譜面をそれぞれ確認。テンポだけを変えた重複は許さない。
const themes=new Set(),pianoRiffs=new Set();
for (const [file,seconds] of [['battle',23*1.2],['explore',14*2]]) {
  const bank=fs.readFileSync(path.join(__dirname,'../audio/piano',file+'.wav'));
  assert.equal(bank.toString('ascii',0,4),'RIFF');
  assert.equal(bank.toString('ascii',8,12),'WAVE');
  const dataOffset=bank.indexOf('data');
  assert(dataOffset>0);
  assert.equal(bank.readUInt32LE(dataOffset+4),seconds*24000*2);
}
const interludes=new Set();
function pianoRate(song) {
  const events=songCompile(song);
  return events.flat().filter(([part])=>part==='piano').length*song.bpm/(15*events.length);
}
for (const {music} of THEMES) {
  const song=SONGS[music],bar=song.bar||16;
  const {patterns,solo,soft}=song.piano;
  assert(soft && patterns.length===24 && solo.length===24,music);
  assert(patterns.every(p=>(p==='.' || p.length===bar/2) && /^[0-5.\-]+$/.test(p)),music);
  const bridge=solo.slice(8,12);
  for (const line of bridge) {
    const keys=line.split(' ');
    assert.equal(keys.length,bar/2,music);
    assert(keys.every(k=>k==='.'||k==='-'||degSemi(SCALES[song.sc],k)!==null),music);
  }
  interludes.add(bridge.join('|'));
  const events=songCompile(song);
  const keys=events.flat().filter(([k])=>k==='piano');
  assert(keys.length>=36 && keys.every(([,n])=>n+song.root>=42 && n+song.root<=81),music);
  assert(events[0].some(([k])=>k==='piano'),music);
  assert(!events.slice(8*bar,12*bar).flat().some(([k])=>['arp','lead','alt'].includes(k)),music);
}
assert.equal(interludes.size,20);
console.log('20 distinct soft piano interludes and both sample banks OK');
function attacks(song){
  const events=songCompile(song);
  return events.flat().length*song.bpm/(15*events.length);
}
for(const {id,tier} of BOSSES){
  const area=SONGS[Descent.zone((tier+1)*5).theme.music],boss=SONGS[id];
  checkSong(id+'-rage',boss.fury);
  assert(!boss.piano.soft && !boss.fury.piano.soft && pianoRate(boss)>pianoRate(area)*2,id);
  assert(boss.bpm>area.bpm && boss.fury.bpm>boss.bpm,id);
  assert(attacks(boss)>attacks(area) && attacks(boss.fury)>attacks(boss),id);
  for(const score of [boss,boss.fury]){
    const events=songCompile(score),[start]=events;
    pianoRiffs.add(score.piano.patterns[0]);
    assert.equal(score.piano.patterns.length,16);
    for(const [i,pattern] of score.piano.patterns.entries()){
      assert.equal(pattern.length,score.bar,id);
      assert.match(pattern,/^[LOC0-9.\-]+$/);
      const keys=events.slice(i*score.bar,(i+1)*score.bar).flat().filter(([k])=>k==='piano');
      assert(keys.length>0 && keys.every(([,n])=>n+score.root>=30 && n+score.root<=96),id);
    }
    assert(start.some(([part,k])=>part==='drum' && k==='impact'),id);
    assert.notEqual(score.prog,area.prog);
    const hook=score.lead.mel.split('|').slice(0,4).join('|');
    assert.notEqual(hook,area.lead.mel.split('|').slice(0,4).join('|'));
    themes.add(hook);
    for(const line of score.lead.mel.split('|')){
      if(line!=='.')assert.equal(line.split(' ').length,score.bar/2,id);
    }
    for(const part of ['war','field','t','h']){
      for(const pattern of score.drum[part])assert(!pattern || score.bar%pattern.length===0,id+' '+part);
    }
  }
}
assert.equal(pianoRiffs.size,62);
assert.equal(themes.size,62);
assert.equal(scores.size,87);
console.log('31 bosses, distinct normal and rage themes OK');
assert.equal(BOSSES.length,31);assert.equal(THEMES.length,20);
const sum=Object.values(Training.budget()).reduce((a,b)=>a+b,0);
console.log('budget',Training.budget(),sum);
function confirmLoot(){
  const b=S.chest;
  assert(!Treasure.advance(b));
  const before=[S.floor,S.t,S.floorT,P.hp,P.skillT,P.bag.length,SAVE.gold,S.gain];
  for(let page=0;page<(b.relic?2:1);page++){
    update(600);checkFloor(600);useSkill();
    assert.deepEqual([S.floor,S.t,S.floorT,P.hp,P.skillT,P.bag.length,SAVE.gold,S.gain],before);
    assert.equal(!!b.revealing,page===1);
    S.mode='paused';assert(!Treasure.advance(b));S.mode='play';
    assert(!Treasure.advance({...b}));assert(Treasure.advance(b));assert(!Treasure.advance(b));
  }
  assert(b.done);
}
function step(){
  if(S.isBoss){
    S.floorKills=S.quota;checkFloor(.01);
    assert(S.boss);assert.equal(S.boss.def.tier,Descent.area(S.floor));
    for(const skill of S.boss.def.pat)startPat(S.boss,skill,1,0);
    kill(S.boss,'slash');
    checkFloor(120);
    assert.equal(S.mode,'play');assert.equal(S.chest.opened,false);
    assert(Treasure.open(S.chest));
    confirmLoot();
  }else{
    S.seals=S.hunted=S.floorKills=S.quota;S.floorT=S.quota;checkFloor(.01);
  }
  assert.equal(S.cleared,S.floor);
  const after=SAVE.gold;
  assert.equal(Journey.reward(S.isBoss),0);assert.equal(SAVE.gold,after);
  checkFloor(5);
}
// 旧版で W26 を開放済み。再開用の装備・レベルは消え、報酬や試練の記録は残る。
const oldRun={lv:57,xp:10,subs:[],upN:{},gear:['weapon','armor','acc'].map(slot=>({slot,mods:[],fl:25}))};
SAVE=Training.load({...empty(),gold:892,mastery:{warrior:125},journeys:{warrior:{
  gates:Object.fromEntries([6,11,16,21,26].map(f=>[f,oldRun])),stars:[3,1,0,2,5]
}}});
assert.equal(Journey.highest('warrior'),26);
assert(!('gates' in SAVE.journeys.warrior));
SAVE=Training.load(JSON.parse(JSON.stringify(SAVE)));
newRun('warrior',26,5,0);
assert.equal(S.floor,1);assert.equal(P.lv,1);assert.equal(P.weapon.fl,1);
assert.equal(SAVE.gold,892);assert.equal(SAVE.mastery.warrior,125);
assert.equal(SAVE.journeys.warrior.stars[4],5);
assert(!Journey.plan('warrior',{floor:26,kind:0,rank:1}));
assert(!Journey.plan('warrior',{floor:21,kind:0,rank:7}));
for(let f=1;f<=25;f++)step();
assert.equal(S.firstPrize,0);
for(let f=26;f<=30;f++)step();
assert.equal(S.firstPrize,Journey.prize(30,0));
assert.equal(Journey.highest('warrior'),31);
SAVE=empty();
for(const {id} of CLASSES){
  newRun(id,101,0);assert.equal(S.floor,1);
  for(let f=1;f<=100;f++){
    assert.equal(S.floor,f);
    assert.equal(S.theme,THEMES[Descent.area(f)]);
    assert(Number.isFinite(S.enemies[0].hp));
    if(f===20){
      P.lv=50;P.need=xpNeed(50);Allies.levelUp();
      applyChoice({type:'up',u:UPGRADES[0]});addSub(Object.keys(SUBS)[0]);
      for(let i=0;i<5;i++)evolve();
    }
    step();
  }
  assert.equal(S.mode,'gate');assert.equal(Journey.highest(id),101);
  const player=P, key=P.evo.id;
  assert($('gateNext').hidden);
  $('gateNext').onclick();
  assert.equal(S.floor,100);assert.equal(S.mode,'gate');
  $('gateReturn').onclick();assert.equal(S.mode,'dead');
  newRun(id,{endless:key});assert.notEqual(P,player);assert.equal(S.endless,key);assert.equal(S.floor,1);
  assert.equal(P.lv,1);assert.equal(S.allies.length,0);assert.equal(P.evoS,0);
  beginWave(100);clearWave(true);checkFloor(5);assert.equal(S.floor,101);
  clearWave();checkFloor(5);
  beginWave(105);spawnBoss();assert(S.boss.def);
  SAVE=Training.load(JSON.parse(JSON.stringify(SAVE)));
  assert.equal(SAVE.journeys[id].record,101);
  assert.equal(SAVE.journeys[id].records[key],101);
  assert(!('gates' in SAVE.journeys[id]));
  for(const f of [6,21,96,101]){
    newRun(id,f,2,1);
    assert.equal(S.floor,1);assert.equal(P.lv,1);assert.equal(P.xp,0);assert.equal(S.rank,0);
    assert.equal(P.evoS,0);assert.equal(S.allies.length,0);assert.equal(P.subs.length,0);
    for(const slot of ['weapon','armor','acc'])assert.equal(P[slot].name,CLS[id].start[slot].name);
  }
  for(let k=0;k<3;k++)for(let i=1;i<=20;i++){
    if(i===1)newRun(id,{floor:21,rank:i,kind:k});
    else $('gateNext').onclick();
    assert.equal(S.floor,1);assert.equal(P.lv,1);
    for(let f=1;f<=20;f++){assert.equal(S.rank,0);step();}
    assert.equal(S.firstPrize,0);
    for(let f=21;f<=25;f++){
      assert.equal(S.floor,f);assert.equal(S.kind,k);assert.equal(S.rank,i);
      step();
    }
    assert.equal(S.firstPrize,Journey.prize(25,i));
    assert(!S.gift && S.chest.bonus.includes('得意'));
    assert.equal(S.mode,'gate');assert.equal(SAVE.journeys[id].stars[4+k*20],i);
  }
  assert.equal(Journey.highest(id),101);
  assert.equal(SAVE.journeys[id].record,101);
}
console.log('8 jobs, W1 campaign, old saves, 100 waves, W101/105, trials and non-duplicate payouts OK');
function checkEndlessStarts(){
  const beforeSeed=seed;
  const old=(clearedThrough,evos)=>Training.load({...empty(),evos:{warrior:evos},journeys:{warrior:{clearedThrough}}});
  SAVE=old(95,{kensei:5});assert(!Journey.endlessForm('warrior','kensei'));
  SAVE=old(100,{kensei:5,maken:4});assert(Journey.endlessForm('warrior','kensei'));
  SAVE=old(100,{kensei:5,maken:5,hakai:4});
  assert(!Journey.endlessForm('warrior','maken'));
  SAVE.evos.warrior.hakai=5;
  SAVE=Training.load(JSON.parse(JSON.stringify(SAVE)));
  assert(!Journey.claimLegacy('warrior','hakai'));
  writable=false;
  assert(!Journey.claimLegacy('warrior','maken'));assert(!Journey.endlessForm('warrior','maken'));
  writable=true;
  assert(Journey.claimLegacy('warrior','maken'));
  SAVE=Training.load(JSON.parse(JSON.stringify(SAVE)));
  assert(Journey.endlessForm('warrior','maken'));assert(!Journey.claimLegacy('warrior','kensei'));
  assert(!Journey.endlessForm('warrior','kensei'));
  SAVE=empty();
  for(const {id} of CLASSES){
    const forms=EVOS[id];
    SAVE.evos[id]=Object.fromEntries(forms.map(ev=>[ev.id,EVO_MAX]));
    SAVE.mastery[id]=100000;
    for(const [i,ev] of forms.entries()){
      // Lv.50に到達しただけの系統や、別の職業で踏破した系統は使用できない。
      const entry={endless:ev.id};
      newRun(id,entry);assert.equal(S.floor,1);assert.equal(P.lv,1);
      P.evo=ev;P.evoI=i;P.evoS=EVO_MAX;buildTraits();recalc();
      beginWave(100);assert(!Journey.endlessForm(id,ev.id));
      clearWave(true);
      assert.equal(S.firstPrize,i?0:Journey.prize(100,0));
      assert.equal(S.newEndless,ev.id);
      SAVE=Training.load(JSON.parse(JSON.stringify(SAVE)));
      assert.equal(Journey.endlessForm(id,ev.id),ev);
      assert.equal(SAVE.journeys[id].endless.length,i+1);
      assert.equal(SAVE.journeys[id].records[ev.id],undefined);
      assert(!Journey.endlessForm(CLASSES.find(c=>c.id!==id).id,ev.id));
      const saved=JSON.stringify(SAVE),startSeed=seed;
      const initial=()=>JSON.stringify([P.lv,P.st,P.hp,P.subs,P.upN,P.up,P.weapon.name,P.armor.name,P.acc.name]);
      newRun(id);const normal=initial();seed=startSeed;
      newRun(id,entry);
      assert.equal(S.floor,1);assert.equal(S.cleared,0);assert.equal(S.t,0);assert.equal(S.pending,0);
      assert(!S.realm&&!S.trial&&!S.rank&&!S.chest&&!S.clue&&!S.bounty&&!S.gain&&!S.firstPrize);
      assert.equal(initial(),normal);assert.equal(P.need,xpNeed(1));assert.equal(P.hp,P.st.maxHp);
      assert.equal(S.endless,ev.id);assert.equal(P.evo,null);assert.equal(P.evoS,0);
      assert.equal(P.trs.length,0);assert.equal(S.allies.length,0);
      assert([P.weapon,P.armor,P.acc].every(it=>!it.issued&&it.fl===1));
      assert.equal(JSON.stringify(SAVE),saved);
      assert.equal(Journey.reward(false),Journey.payout(1,0));assert.equal(Journey.reward(false),0);
      assert.equal(SAVE.journeys[id].records[ev.id],1);
      for(const lv of EVO_LVS){
        P.lv=lv;Allies.levelUp();P.evoLast=(i+1)%3;
        assert.equal(evolve(),ev);
        assert.equal(S.allies.length,lv<30?0:2);
      }
      assert.equal(P.evoS,5);assert(S.allies.every(a=>a.unit.lv===50&&a.role.evolved));
      beginWave(100);spawnBoss();kill(S.boss,'slash');assert(Treasure.open(S.chest));
      assert(!S.chest.returnGold&&S.gift);confirmLoot();checkFloor(5);
      assert.equal(S.floor,101);assert.equal(S.firstPrize,0);
      beginWave(102+i);Journey.reward(false);
      SAVE=Training.load(JSON.parse(JSON.stringify(SAVE)));
      assert.deepEqual(Object.values(SAVE.journeys[id].records),forms.slice(0,i+1).map((_,j)=>102+j));
      newRun(id,entry);Journey.reward(false);
      assert.equal(SAVE.journeys[id].records[ev.id],102+i);
      newRun(id);assert.equal(S.floor,1);assert.equal(P.lv,1);assert(!P.evo);
    }
  }
  SAVE=empty();SAVE.abyss.secured=1;SAVE.abyss.opened[0]=1;
  newRun('warrior',{gate:0,depth:1});beginWave(100);
  P.evo=EVOS.warrior[0];P.evoS=EVO_MAX;clearWave(true);
  assert.equal(Journey.highest('warrior'),1);assert(!Journey.endlessForm('warrior',P.evo.id));
  beginWave(101);Journey.reward(false);assert.deepEqual(SAVE.journeys.warrior.records,{});
  SAVE=Training.load({...empty(),journeys:{warrior:{clearedThrough:100,record:176,endless:['kensei']}}});
  assert.deepEqual(SAVE.journeys.warrior.records,{});
  newRun('warrior',{floor:96,kind:0,rank:1});
  P.evo=EVOS.warrior[1];P.evoS=EVO_MAX;beginWave(100);clearWave(true);
  assert(!Journey.endlessForm('warrior',P.evo.id));
  newRun('warrior',{floor:1,kind:0,rank:1});
  assert(S.trial);P.evo=EVOS.warrior[0];P.evoS=EVO_MAX;
  beginWave(101);Journey.reward(false);assert.deepEqual(SAVE.journeys.warrior.records,{});
  SAVE=empty();seed=beforeSeed;
  SAVE=Training.load({...empty(),best:{warrior:{floor:134}},journeys:{warrior:{clearedThrough:100,record:134,endless:['kensei'],records:{kensei:134}}}});
  for(let i=0;i<2;i++){
    assert.equal(SAVE.best.warrior.floor,100);assert.equal(SAVE.journeys.warrior.record,34);
    assert.equal(SAVE.journeys.warrior.records.kensei,34);assert.equal(Journey.waveLabel(Journey.overall('warrior')),'無限W34');
    SAVE=Training.load(JSON.parse(JSON.stringify(SAVE)));
  }
  SAVE=empty();
  console.log('Endless W1 OK: 24 paths, same level-1 builds, fixed evolutions, allies, W100 continuation and legacy W134 -> W34');
}
checkEndlessStarts();
// ボス撃破と宝箱の開封を別の操作として検証する。
// 抽選を1回だけ固定し、その後の演出・報酬などは元の乱数を使う。
function at(value,fn){
  const rng=Math.random;
  Math.random=()=>{Math.random=rng;return value;};
  try {return fn();} finally {Math.random=rng;}
}
function checkTreasure() {
  const rng=Math.random;
  const ready=(floor,id='warrior')=>{SAVE=empty();newRun(id);beginWave(floor);spawnBoss();};
  const grant=tier=>{
    at([.8,.1,.005][tier],()=>Treasure.drop(S.boss));
    S.breakT=S.breakMax=BOSS_BREAK;
    assert(Treasure.open(S.chest));
  };
  assert.deepEqual([0,.00999,.01,.17999,.18,.99].map(Treasure.grade),[2,2,1,1,0,0]);
  const counts=[0,0,0];
  for(let i=0;i<10000;i++)counts[Treasure.grade(i/10000)]++;
  assert.deepEqual(counts,[8200,1700,100]);
  assert.deepEqual(Treasure.appearance,counts.map(n=>n/100));
  // W100で各箱の当落を分ける乱数を開封処理に渡し、敵の抽選とは独立に検証。
  const original=Relics.roll;
  for(const [tier,draw,won] of [[0,.002383,true],[0,.002385,false],[1,.003575,true],[1,.003577,false],[2,.02979,true],[2,.02981,false]]){
    ready(100);
    let calls=0;
    Relics.roll=(f,chest,grade)=>{
      calls++;assert(chest);assert.equal(grade,tier);
      return at(draw,()=>original(f,chest,grade));
    };
    try {grant(tier);} finally {Relics.roll=original;}
    assert.equal(calls,1);assert.equal(!!S.chest.relic,won);
    assert.equal(S.relicDrops.length,Number(won));
  }
  for (const {id} of CLASSES) for (const f of [5,10,15,20]) for (const n of [0,1,2]) {
    ready(f,id);P.hp=1;grant(n);
    assert.equal(P.bag.length,[2,3,5][n]);
    assert(P.bag[0].rar>=3 && P.bag.at(-1).rar>=2);
    assert(P.bag.some(it=>it.slot==='weapon' && isAff(it.dtype) && it.rar>=(n?4:3)));
    assert(P.hp>=P.st.maxHp*.5 && !S.gift);
    if (n===2) assert.equal(P.bag[1].rar,4);
  }
  ready(5);evolve();addSub('blades');grant(0);
  assert.equal(P.subs[0].lv,2);
  P.subs[0].lv=5;grant(0);assert.equal(P.subs[0].lv,5);assert(S.chest.bonus.includes('得意'));
  ready(25);P.bag=Array.from({length:Town.capacity()-1},()=>({...P.armor}));grant(2);
  assert.equal(P.bag.length,Town.capacity());assert.equal(S.salvN,4);
  const box=S.chest;
  for(const row of box.loot)assert.equal(!row.salvage,P.bag.includes(row.item));
  assert(box.loot.filter(row=>!row.salvage).length>1);
  // 撃破直後に集まる通常ドロップにも同じ選別を適用し、箱の履歴を更新する。
  for(let i=0;i<Town.capacity();i++)gotItem({...P.weapon,dmg:1e7});
  assert(box.loot.every(row=>row.salvage==='満杯で分解'));
  ready(20);SAVE.autoSalv=4;SAVE.keepUp=false;grant(2);assert.equal(S.salvN,5);assert.equal(P.bag.length,0);

  for (const boss of BOSSES) {
    ready(105);S.boss.id=boss.id;S.boss.def=boss;
    const dead=S.boss;
    kill(dead,'slash');
    const first=S.chest;
    assert(first && !first.opened && !S.gift && !S.lastChest && first.mastery>0 && first.coins>0);
    assert.equal(S.breakT,4.5);assert.equal(S.allies.length,P.lv>=30?2:0);
    kill(dead,'slash');assert.equal(S.chest,first);assert.equal(S.bossKills,1);
    const stats=()=>[S.floor,S.t,S.floorT,S.breakT,P.skillT,P.hp,P.bag.length,S.relicDrops.length,SAVE.gold,S.gain];
    const before=stats();
    update(600);checkFloor(600);useSkill();
    assert.deepEqual(stats(),before);assert.equal(first.loot.length,0);
    S.mode='paused';assert(!Treasure.open(first));S.mode='play';
    assert(!Treasure.open({...first}));assert(Treasure.open(first));
    assert(S.gift && S.gift.until===110 && S.lastChest===first);
    const after=stats();
    assert(!Treasure.open(first));assert.deepEqual(stats(),after);
    confirmLoot();
    checkFloor(5);
    assert(!S.chest && S.gift && S.floor===106);
    S.viewW=500;S.viewH=950;
    const e=S.enemies.find(foe=>!foe.dead);Object.assign(e,{x:P.x+50,y:P.y,hp:100000,maxHp:100000});
    if (S.gift.kind==='mirror') {
      const health=P.hp;at(.1,()=>hurtPlayer(5));assert.equal(P.hp,health);
    } else if (S.gift.kind==='venom') {
      hitEnemy(e,1,'slash');const health=e.hp;updateEnemies(.51);
      assert(e.venom && e.hp<health);
    } else {
      Treasure.tick(1);updateZones(.45);
    }
    assert(e.hp<100000,boss.id+' '+S.gift.name);
    beginWave(110);assert(S.gift);beginWave(111);assert(!S.gift);
  }
  ready(100);P.bag=Array(Town.capacity()).fill(P.armor);
  const real=Relics.roll, rolls=[];
  Relics.roll=(floor,chest,tier)=>{
    rolls.push(!!chest);
    if (!chest) return at(.99,()=>real(floor));
    const values=[.00238,.999];Math.random=()=>values.shift()??rng();
    try {return real(floor,true,tier);} finally {Math.random=rng;}
  };
  kill(S.boss,'slash');
  checkFloor(600);
  assert.deepEqual(rolls,[false]);assert.equal(S.floor,100);assert.equal(S.mode,'play');
  assert(Treasure.open(S.chest));assert(!Treasure.open(S.chest));
  assert.deepEqual(rolls,[false,true]);assert.equal(S.relicDrops.length,1);
  assert.equal(S.chest.relic.id,Relics.total-1);assert(S.chest.relic.first && S.chest.relic.saved);
  assert.equal(P.up.gateRevive,1);
  assert(!Relics.roll(100,true).first);assert.equal(SAVE.relics[Relics.total-1].owned,2);
  Relics.roll=real;
  // 同じ抽選値で通常箱のW100は外れ、W105は当選する。
  assert(!at(.0024,()=>Relics.roll(100,true)));
  assert(at(.0024,()=>Relics.roll(105,true)));
  confirmLoot();
  checkFloor(5);assert.equal(S.mode,'gate');
  const before=SAVE.gold, extra=Training.salePrice({fl:100,rar:3});
  $('gateReturn').onclick();$('gateReturn').onclick();assert.equal(SAVE.gold,before+extra);
  ready(100);kill(S.boss,'slash');Treasure.open(S.chest);confirmLoot();checkFloor(5);
  const proceed=SAVE.gold;$('gateNext').onclick();assert.equal(SAVE.gold,proceed);
  assert.equal(S.floor,100);assert(!S.gift);
  newRun('warrior');assert(!S.chest && !S.gift && !S.lastChest);
  for(const floor of [5,100,105])for(const tier of [0,1,2]){
    ready(floor);kill(S.boss,'slash');
    const box=S.chest,key=floor+':'+tier;
    box.tier=tier;
    const stats=()=>[P.hp,P.bag.length,S.relicDrops.length,SAVE.gold,S.gain];
    const before=stats();
    writable=false;assert(!Treasure.pack(box));assert.equal(S.chest,box);assert.deepEqual(Treasure.entries(),[]);
    writable=true;assert(Treasure.pack(box));assert(!Treasure.open(box));assert(!Treasure.pack(box));
    assert.deepEqual(stats(),before);assert.deepEqual(Treasure.entries(),[[key,1]]);
    assert(!S.chest&&!S.gift&&S.lastChest.packed);
    checkFloor(2);
    if(floor===100){assert.equal(S.mode,'gate');$('gateReturn').onclick();}
    else assert.equal(S.floor,floor+1);
    const {count,low,high}=Treasure.info(key);
    const previous=JSON.stringify(SAVE);
    Math.random=()=>0;
    writable=false;assert.throws(()=>Treasure.unpack(key));assert.equal(JSON.stringify(SAVE),previous);
    writable=true;
    const result=Treasure.unpack(key);
    Math.random=rng;
    assert.equal(result.gold,low);assert(high>=low);assert.equal(result.rarities.length,count);
    assert.equal(result.relic,0);assert.equal(SAVE.relics[0].wave,floor);
    assert.equal(SAVE.gold,before[3]+low);assert.deepEqual(Treasure.entries(),[]);
    assert.throws(()=>Treasure.unpack(key));
  }
  {
    const lots=[{key:'5:0',qty:2},{key:'25:2',qty:1}];
    for(const {key,qty} of lots)Treasure.adjust(SAVE,key,qty);
    const previous=JSON.stringify(SAVE),gold=SAVE.gold,owned=SAVE.relics[0].owned;
    Math.random=()=>0;
    assert.throws(()=>Treasure.unpackMany([...lots,lots[0]]));
    writable=false;assert.throws(()=>Treasure.unpackMany(lots));assert.equal(JSON.stringify(SAVE),previous);
    writable=true;
    const results=Treasure.unpackMany(lots);
    Math.random=rng;
    assert.equal(results.length,3);assert.deepEqual(Treasure.entries(),[]);
    assert.equal(SAVE.relics[0].owned,owned+3);
    assert.equal(SAVE.gold,gold+Treasure.info('5:0').low*2+Treasure.info('25:2').low);
    assert.throws(()=>Treasure.unpackMany(lots));
  }
  console.log('Sealed boxes OK: save failure, W5/W100/infinite, all tiers, home gold and relics, no double rewards');
  console.log('Boss chests OK: 3 grades, 8 jobs, 31 powers, salvage, independent relic rolls and W100 return');
}
checkTreasure();

function checkFieldChests(){
  const rng=Math.random;
  const fresh=f=>{SAVE=empty();newRun('warrior');beginWave(f);P.need=1e9;};
  const drop=(elite=false)=>at(0,()=>Treasure.fieldDrop({...S.enemies[0],elite}));
  fresh(1);
  for(const elite of [false,true]){
    let hits=0;
    const target={...S.enemies[0],elite};
    for(let i=0;i<10000;i++)if(at(i/10000,()=>Treasure.fieldDrop(target)))hits++;
    assert.equal(hits,elite?1000:100);
  }
  assert.equal(S.chestQueue.length,1100);
  assert(!chestWaiting());assert(!S.chestGold);
  Treasure.retainDrops();Treasure.retainDrops();
  assert.equal(S.packed,1100);assert.equal(SAVE.gold,0);
  assert.equal(Treasure.entries().reduce((n,[,count])=>n+count,0),1100);

  fresh(6);
  const enemy=S.enemies[0];
  Math.random=()=>0;
  try{kill(enemy,'slash');kill(enemy,'slash');}finally{Math.random=rng;}
  assert.equal(S.chestQueue.length,1);
  assert(S.fx.some(f=>f.k==='boxDrop'));
  assert(!Treasure.open(S.chestQueue[0]));
  drop(true);
  clearWave();
  const a=S.chest,b=S.chestQueue[0],gold=SAVE.gold;
  assert(a.field&&a.sourceFloor===6&&a.floor===10&&a.tier===2);
  assert.equal(S.chestQueue.length,1);
  writable=false;assert(!Treasure.pack(a));writable=true;
  assert(Treasure.pack(a));assert.equal(S.chest,b);assert(!Treasure.pack(a));
  assert.equal(SAVE.gold,gold);assert.equal(SAVE.chests['10:2'],1);
  checkFloor(10);assert.equal(S.floor,6);
  assert(Treasure.open(b));assert(!Treasure.open(b));assert(!Treasure.pack(b));
  assert.equal(SAVE.gold,gold+b.gold);assert.equal(S.chestGold,b.gold);
  assert(b.loot.every(row=>row.item.fl===10));confirmLoot();
  checkFloor(10);assert.equal(S.floor,7);
  assert.equal(SAVE.gold,gold+b.gold);

  fresh(100);
  const previous=S.gift={name:'前の区域',until:100};
  drop();spawnBoss();kill(S.boss,'slash');
  assert(S.chest.field&&S.chestQueue.length===1);
  assert(Treasure.open(S.chest));assert.equal(S.chest.returnGold,0);
  assert.equal(S.gift,previous);confirmLoot();checkFloor(10);
  assert(!S.chest.field&&S.chest.coins>0&&S.mode==='play');
  assert(Treasure.open(S.chest));assert(!S.gift);
  const bonus=S.chest.returnGold,earned=SAVE.gold;
  assert(bonus>0);confirmLoot();checkFloor(10);assert.equal(S.mode,'gate');
  $('gateReturn').onclick();assert.equal(SAVE.gold,earned+bonus);

  for(const f of [1,5,6,50,100,101,155])for(let tier=0;tier<3;tier++){
    const floor=Math.ceil(f/5)*5, key=floor+':'+tier;
    const min=(15+floor)*[1,2,5][tier];
    for(const high of [false,true]){
      fresh(f);drop();clearWave();
      const box=S.chest;box.tier=tier;
      const x=Treasure.info(key),coins=high?min*2:min,before=SAVE.gold;
      assert.equal(x.coinLow,min);assert.equal(x.coinHigh,min*2);
      assert.equal(x.low,x.saleLow+min);assert.equal(x.high,x.saleHigh+min*2);
      Treasure.adjust(SAVE,key,1);
      Math.random=()=>high ? .999999 : 0;
      try{
        assert(Treasure.open(box));assert.equal(box.gold,coins);
        assert.equal(SAVE.gold,before+coins);
        const home=Treasure.unpack(key);
        assert.equal(home.chestGold,coins);
        assert.equal(home.sale,high?x.saleHigh:x.saleLow);
        assert.equal(home.gold,home.sale+coins);
        assert.equal(SAVE.gold,before+coins+home.gold);
      }finally{Math.random=rng;}
    }
  }
  // 同時開封の端数と所要時間。通常箱が5個までは同じ長さで、6個目から次の列。
  for(const count of [2,3,4,5,6,9,10,11,12,15]){
    fresh(6);
    for(let i=0;i<count;i++){drop();S.chestQueue[i].tier=0;}
    clearWave();
    const order=S.chestRound.boxes;
    assert(at(.9,()=>Treasure.openAll()));
    const {rows,duration}=S.chestRound.batch;
    assert.equal(rows.length,Math.ceil(count/5));
    assert(rows.every((r,i)=>r.boxes.length===Math.min(5,count-i*5)));
    assert(rows.flatMap(r=>r.boxes).every((box,i)=>box===order[i]));
    assert(Math.abs(duration-rows.length*1.17)<1e-6);
    update(duration-.01);assert(!Treasure.advance(S.chest));
    update(.02);assert(Treasure.advance(S.chest));
  }
  // 先に開けたボス箱の帰還報酬は、残りの一括保管・一括開封のどちらでも有効。
  for(const store of [true,false]){
    fresh(100);drop(true);drop();spawnBoss();kill(S.boss,'slash');
    const [a,b,boss]=S.chestRound.boxes;
    assert(!boss.field&&a.field&&b.field);
    S.mode='paused';assert(!Treasure.openAll()&&!Treasure.packAll());S.mode='play';
    assert(Treasure.open(boss));assert.equal(S.chest,boss);
    assert(!Treasure.openAll()&&!Treasure.packAll()&&!Treasure.open(a));
    confirmLoot();
    const before=SAVE.gold,extra=boss.returnGold;
    assert(extra>0&&S.chest===a);
    if(store){
      writable=false;assert(!Treasure.packAll());writable=true;
      assert(!a.packed&&!b.packed&&S.packed===0&&Treasure.entries().length===0);
      assert(Treasure.packAll());assert.equal(S.packed,2);
      assert.equal(SAVE.gold,before);assert(a.packed&&b.packed);
    }else{
      const roll=Relics.roll;
      let n=0;
      Relics.roll=(floor,chest,tier)=>{n++;return at(0,()=>roll(floor,chest,tier));};
      try{assert(Treasure.openAll());}finally{Relics.roll=roll;}
      assert.equal(n,2);assert.equal(SAVE.gold,before+a.gold+b.gold);
      assert(a.relic&&b.relic&&a.done&&!b.done);
      assert.equal(S.chestRound.batch.rows.length,1);assert(S.chestRound.batch.rows[0].secret>0);
      assert(!Treasure.advance(b));update(600);checkFloor(600);
      assert.equal(S.mode,'play');assert(Treasure.advance(b));assert(!Treasure.advance(b));
    }
    assert(!Treasure.packAll()&&!Treasure.openAll());
    assert.equal(S.chest,boss);assert(!S.gift);
    const total=SAVE.gold;
    checkFloor(5);assert.equal(S.mode,'gate');$('gateReturn').onclick();
    assert.equal(SAVE.gold,total+extra);
  }
  fresh(4);drop();drop();Treasure.retainDrops();Treasure.retainDrops();
  assert.equal(S.chestLog[0].floor,4);assert.equal(S.packed,2);
  assert(S.chestLog[0].boxes.every(b=>b.packed&&!b.opened));
  assert.equal(Treasure.entries().reduce((sum,[key,n])=>sum+(key.startsWith('5:')?n:0),0),2);
  console.log('Wave chest list OK: W100 boss first, batch open, 2 relics, single gate payout, save failure, early exit');
  console.log('Field chests OK: normal 100/10000, elite 1000/10000, queue, retention, W100 boss, 42 gold bounds in battle and storage');
}
checkFieldChests();

function checkAbyss(){
  Abyss.init();
  const resumeClue=()=>{
    assert.equal(S.mode,'clue');
    S.pending=0;$('clueContinue').onclick();assert.equal(S.mode,'play');
  };
  SAVE=empty();
  assert.equal(Abyss.destination({gate:0,depth:1}),null);
  newRun('warrior',{gate:0,depth:1});
  assert(!S.realm);
  const carrier=(id='darkmage')=>({id,elite:true});
  const defeat=(id,draw)=>{
    const e=spawnEnemy(id,{elite:true});
    at(draw,()=>kill(e,'slash'));
  };
  // 対象外は抽選自体を行わない。
  function excluded(enemy){
    const rng=Math.random;
    Math.random=()=>assert.fail('unexpected clue roll: '+enemy.id);
    try{Abyss.kill(enemy);}finally{Math.random=rng;}
  }
  const infinite=id=>{
    const key=EVOS[id][0].id;
    Object.assign(SAVE.journeys[id],{clearedThrough:100,endless:[key]});
    newRun(id,{endless:key});assert.equal(S.endless,key);
  };
  beginWave(21);excluded(carrier());beginWave(100);excluded(carrier());
  assert.equal(normalBossIds.length,28);
  assert(normalBossIds.every(id=>BOSS_BY_ID[id].guardian==null));
  beginWave(105);spawnBoss();excluded(carrier());excluded(S.boss);
  assert.equal(S.boss.def.guardian,undefined);
  kill(S.boss,'slash');assert(Treasure.pack(S.chest));checkFloor(5);
  assert.equal(S.floor,106);assert(!S.clue);assert.equal(SAVE.abyss.secured,0);
  infinite('warrior');beginWave(20);excluded(carrier());
  beginWave(21);
  for(const id of Object.keys(ENEMIES)){
    excluded({id,elite:false});
    excluded({...carrier(id),minion:true});
    if(!['darkmage','golem','fiend'].includes(id)){
      excluded(carrier(id));
      continue;
    }
    let wins=0;
    for(let n=0;n<10000;n++){
      at(n/10000,()=>Abyss.kill(carrier(id)));
      if(S.clue){wins++;resumeClue();S.clue=null;}
    }
    assert.equal(wins,100,id);
  }
  defeat('darkmage',.01);assert(!S.clue);
  defeat('golem',.999);assert(!S.clue);
  defeat('fiend',.009999);assert.deepEqual(S.clue,{id:0,target:25});
  resumeClue();
  excluded(carrier());
  S.spawnT=1;updateSpawns(.4);assert.equal(S.spawnT,.5);
  clearWave();
  while(S.chest?.field)assert(Treasure.pack(S.chest));
  checkFloor(5);
  assert.equal(S.floor,22);assert.equal(S.clue.target,25);
  assert.equal(SAVE.abyss.secured,0);
  SAVE=Training.load(JSON.parse(JSON.stringify(SAVE)));
  infinite('mage');assert(!S.clue);assert.equal(Abyss.stock(0),0);
  beginWave(101);
  for(let j=0;j<4;j++){
    const target=105+j*5;
    defeat('darkmage',.5);assert(!S.clue);
    defeat('golem',0);resumeClue();excluded(carrier());
    assert.deepEqual(S.clue,{id:j%3,target});
    Treasure.retainDrops(); // このテストでは中間のウェーブを飛ばす
    beginWave(target);spawnBoss();
    const boss=S.boss;
    assert.equal(boss.id,['tidewyrm','pyrebird','starregent'][j%3]);
    assert.equal(boss.def.pat[boss.pi],'hunt');
    for(const rage of [false,true]){
      boss.hp=boss.maxHp*(rage ? .45 : 1);boss.st='chase';boss.patT=0;
      bossAI(boss,.01,0,1);
      assert.equal(boss.rage,rage);
      if(rage){
        assert.equal(S.hz.length,0);
        assert.equal(S.enemies.filter(m=>!m.dead&&m.def.escort!=null&&m.rage).length,7);
        boss.patT=0;bossAI(boss,.01,0,1);
      }
      assert.equal(S.hz.length,(rage?[18,8,4]:[12,7,2])[j%3]);
      assert(S.hz.some(h=>inHazard(h,P)));
      assert(S.hz.every(h=>h.delay>=1.3&&h.dmg>0&&Number.isFinite(h.x+h.y+(h.r??h.x2+h.y2+h.w))));
      S.hz=[];
    }
    Abyss.kill({...boss});
    assert.equal(SAVE.abyss.secured,j);
    if(!j)at(0,()=>Treasure.fieldDrop(S.enemies.find(e=>e.def.escort!=null)));
    kill(boss,'slash');kill(boss,'slash');
    assert(!S.clue);assert.equal(SAVE.abyss.secured,j+1);
    checkFloor(5);assert.equal(S.mode,'play');
    if(!j)assert(S.chest.field);
    while(S.chest?.field){
      assert(Treasure.pack(S.chest));checkFloor(5);assert.equal(S.mode,'play');
    }
    assert(j%2?Treasure.open(S.chest):Treasure.pack(S.chest));
    if(j%2)confirmLoot();
    checkFloor(5);assert.equal(S.mode,'gate');
    assert.equal($('gateTitle').textContent,'手がかりを確保');
    $('gateNext').onclick();assert.equal(S.floor,target+1);
  }
  SAVE=Training.load(JSON.parse(JSON.stringify(SAVE)));
  assert.deepEqual([0,1,2].map(Abyss.stock),[2,1,1]);
  writable=false;assert(!Abyss.unlock(0));assert.equal(Abyss.stock(0),2);writable=true;
  for(const id of [0,1,2,0])assert(Abyss.unlock(id));
  assert(!Abyss.unlock(0));assert(!Abyss.unlock(3));
  SAVE=Training.load(JSON.parse(JSON.stringify(SAVE)));
  assert.deepEqual(SAVE.abyss.opened,[2,1,1]);
  assert(!Abyss.destination({gate:1,depth:2}));
  assert(!Abyss.destination({gate:1,depth:0}));
  const normal=JSON.stringify(SAVE.journeys);
  const rooms=new Set();
  for(let gate=0;gate<3;gate++){
    newRun('ranger',{gate,depth:1});
    assert.equal(P.lv,1);assert.equal(S.floor,1);assert(!S.trial);
    for(let f=1;f<=15;f++){
      assert.equal(S.floor,f);assert.equal(S.theme.mark,gate);
      rooms.add(S.theme.name);
      Descent.tick(5.1);assert.equal(S.hz.length,[3,5,7][gate]);
      if(f%5===0){
        spawnBoss();assert.equal(S.boss.id,S.phase.z.boss);
        kill(S.boss,'pierce');Treasure.open(S.chest);confirmLoot();
      } else clearWave();
      checkFloor(5);
    }
    assert.equal(S.mode,'gate');assert.match($('gateText').textContent,/W21.*W25/);
    $('gateNext').onclick();assert.equal(S.floor,16);
    assert.equal(SAVE.abyss.best[gate],15);
    beginWave(20);excluded(carrier());
    beginWave(21);
    excluded({...carrier(),minion:true});excluded(carrier('slime'));
    at(.01,()=>Abyss.kill(carrier()));assert(!S.clue);
    const id=(gate+1)%3;
    defeat(['darkmage','golem','fiend'][gate],.009999);
    assert.deepEqual(S.clue,{id,target:25});
    resumeClue();excluded(carrier());Treasure.retainDrops();
    beginWave(25);spawnBoss();
    assert.equal(S.boss.id,['tidewyrm','pyrebird','starregent'][id]);
    kill(S.boss,'slash');assert(!S.clue);assert.equal(Abyss.stock(id),1);
    assert(Treasure.pack(S.chest));checkFloor(5);
    assert.equal(S.mode,'gate');assert.equal($('gateTitle').textContent,'手がかりを確保');
    $('gateNext').onclick();assert.equal(S.floor,26);
    assert.equal(SAVE.abyss.best[gate],25);
    assert.equal(JSON.stringify(SAVE.journeys),normal);
  }
  assert.equal(rooms.size,9);
  newRun('ranger',{gate:0,depth:2});assert.equal(S.enchant.hp,1.05);
  beginWave(20);excluded(carrier());
  beginWave(21);at(0,()=>Abyss.kill(carrier()));assert.deepEqual(S.clue,{id:1,target:25});
  newRun('ranger',{gate:0,depth:2});
  beginWave(25);spawnBoss();excluded(carrier());assert.equal(S.boss.id,S.phase.z.boss);
  beginWave(109);defeat('darkmage',.009);assert.deepEqual(S.clue,{id:1,target:110});
  resumeClue();
  beginWave(110);spawnBoss();assert.equal(S.boss.id,'pyrebird');
  console.log('Abyss OK: 100/10000 per eligible elite, W20/21/25 in all 3 gates, W101–120, 3 guardians and rage attacks, loss, repeat loot, persistence, 9 rooms');
}
checkAbyss();
function checkMastery(){
  const total=lv=>Array.from({length:lv-1},(_,i)=>masteryNeed(i+1)).reduce((sum,n)=>sum+n,0);
  assert.equal(total(10),4618);assert.equal(total(100),1298750);
  const run=Array.from({length:100},(_,i)=>floorMastery(i+1)).reduce((a,b)=>a+b)+20*BOSS_MASTERY;
  assert.equal(run,17350);assert.equal(Math.ceil(total(100)/run),75);
  let legacy=Training.load({mastery:{warrior:total(50),mage:total(100)+100},gold:42});
  assert.equal(grantMastery(legacy,'warrior',0).gold,13000);
  assert.equal(grantMastery(legacy,'mage',0).gold,51750);
  legacy=Training.load(JSON.parse(JSON.stringify(legacy)));
  assert.equal(grantMastery(legacy,'mage',1).gold,0);
  assert.equal(grantMastery(legacy,'warrior',total(100)-total(50)).gold,38750);
  assert.equal(legacy.gold,42+2*51750);
  assert.equal(masteryLevel('mage',legacy).need,0);
  assert.equal(legacy.mastery.mage,total(100)+101);
  const previous=SAVE;
  SAVE=empty();
  for(const {id} of CLASSES){
    let last=0;
    for(let lv=1;lv<=100;lv++){
      const award=grantMastery(SAVE,id,total(lv)-last);last=total(lv);
      assert.equal(award.after.lv,lv);assert.equal(award.gold,lv>=15&&lv%5===0?50*lv:0);
      if(![10,19,20,29,30,39,40,49,50,59,60,69,70,79,80,89,90,99,100].includes(lv))continue;
      newRun(id);const tier=lv<50?0:lv<100?1:2;
      assert.equal(P.skillTier,tier);
      assert.equal(bagCapacity(),12+Number(lv>=40)+Number(lv>=80));
      const st={...P.st};
      P.mastery=10;recalc();
      assert(Math.abs(st.atk-P.st.atk-(lv-10)*.001)<1e-8);
      assert(Math.abs(st.skill-P.st.skill-.05*(Number(lv>=30)+Number(lv>=70)))<1e-8);
      assert(Math.abs(st.spd-P.st.spd-P.cls.base.spd*(lv>=90 ? .03 : 0))<1e-8);
      P.mastery=lv;recalc();assert.equal(st.maxHp,P.st.maxHp);
      S.pickups=[100,120].map(dx=>({x:P.x+dx,y:P.y,t:0}));
      updatePickups(.01);
      assert.deepEqual(S.pickups.map((p,i)=>p.x<P.x+100+20*i),[lv>=20,lv>=60]);
      S.enemies=[];
      if(id==='mage')for(let n=0;n<10;n++)spawnEnemy('slime',{pos:{x:P.x+50+n*5,y:P.y}});
      useSkill();
      const close=(a,b)=>assert(Math.abs(a-b)<1e-7,id+' '+lv);
      if(id==='warrior')close(S.fx.find(f=>f.k==='quake').R,175*areaM()*(1+tier*.1));
      if(id==='summoner')assert.equal(S.minions.find(m=>m.big).life,10+tier);
      if(id==='ranger')assert.equal(S.shots.length,20+tier*2);
      if(id==='mage')assert.equal(S.fx.find(f=>f.k==='bolt').pts.length,8+tier);
      if(id==='paladin')close(S.zones[0].r,135*areaM()*(1+tier*.1));
      if(id==='assassin')close(P.dash.w,34*areaM()*(1+tier*.15));
      if(id==='samurai')close(P.dash.dmg,W().dmg*3.5*sk()*(1+tier*.1));
      if(id==='alchemist')close(S.zones[0].r,95*areaM()*(1+tier*.1));
    }
  }
  assert.equal(SAVE.gold,414000);assert.equal(masteredJobs(),8);
  SAVE=previous;
  console.log('Mastery OK: all 100 levels, 8 skills, thresholds, retroactive gold, reload, overflow and W100 pace');
}
checkMastery();
function checkAffinity(){
  const previous=SAVE, rng=seed;
  SAVE=empty();
  const spawn=(x=80,y=0)=>{
    const e=spawnEnemy('slime',{pos:{x:P.x+x,y:P.y+y},elite:false});
    e.hp=e.maxHp=1e6;
    return e;
  };
  const hit=(e,ty,n)=>{for(let i=0;i<n;i++)hitEnemy(e,1,ty,{kb:0});};
  for(const ty of DT_KEYS){
    newRun(CLASSES.find(c=>c.aff.includes(ty)).id);
    S.enemies=[];P.need=1e9;P.st.crit=0;
    const e=spawn(),near=spawn(140),off=spawn(80,64),boss=spawn(120,50);
    boss.boss=true;
    const line=Array.from({length:6},(_,i)=>spawn(185+45*i));
    hitEnemy(e,1,ty,{dot:true});hitEnemy(e,1,ty,{ninjutsu:true});
    hit(e,DT_KEYS.find(t=>!P.aff.includes(t)),5);
    hit(e,ty,2);castAffinitySkills();
    const stat=S.affinity[ty];
    assert.equal(stat.charge,2);assert.equal(stat.casts,0);
    if(ty==='slash')near.hp=4e5;
    hit(e,ty,2);castAffinitySkills();
    assert.equal(stat.casts,1);assert.equal(stat.charge,0);assert.equal(stat.target,null);
    assert.equal(S.fx.filter(f=>f.k==='affinity'&&f.ty===ty).length,1);
    if(ty==='slash')assert(4e5-near.hp>1e6-off.hp);
    if(ty==='pierce')assert(line.every(v=>v.hp<1e6)&&off.hp===1e6);
    if(ty==='blunt')assert(near.kx>600);
    if(ty==='fire'){
      const hp=near.hp;updateZones(.25);assert(near.hp<hp);
      for(let n=0;n<7;n++)updateZones(.25);
      assert.equal(S.zones.length,0);
    }
    if(ty==='ice'){assert.equal(near.frozenUntil,1.4);assert(!boss.frozenUntil);}
    if(ty==='thunder'){
      // 7体目はちょうど外周に接する。そこから隣にいる圏外の敵へは伝わらない。
      assert.equal(line[2].x-e.x,AFF_SKILLS.thunder.radius+line[2].r);
      assert.deepEqual(S.enemies.filter(v=>v.hp<1e6),[e,near,off,boss,...line.slice(0,3)]);
      assert.equal(stat.detail,'7体命中');
    }
    if(ty==='dark')assert(near.kx<0&&off.ky<0&&!boss.kx);
    if(ty==='holy'){
      P.inv=P.st.armor=P.up.ward=0;
      const hp=P.hp;
      hurtPlayer(20);assert.equal(P.hp,hp-13);assert.equal(S.wardUntil,0);
      P.inv=0;hurtPlayer(20);assert.equal(P.hp,hp-33);
    }
    S.t=5.99;hit(e,ty,4);castAffinitySkills();assert.equal(stat.charge,0);assert.equal(stat.casts,1);
    S.t=6;hit(e,ty,3);castAffinitySkills();assert.equal(stat.casts,2);
  }
  // 発動の契機となった敵が倒れても、中心を移さず密集した全員に一度ずつ命中する。
  {
    newRun('mage');S.enemies=[];P.need=1e9;P.st.crit=0;
    const origin=spawn(),crowd=Array.from({length:40},(_,i)=>spawn(80+i*4,0));
    const outside=spawn(276);
    hit(origin,'thunder',2);
    origin.hp=1;hit(origin,'thunder',1);assert(origin.dead);
    castAffinitySkills();
    const fx=S.fx.find(f=>f.k==='affinity'&&f.ty==='thunder');
    assert.deepEqual(fx.pts,crowd.map(e=>[e.x,e.y]));
    assert(crowd.every(e=>e.hp<1e6));
    assert.equal(outside.hp,1e6);
  }
  // 武器の威力とダメージ乱数を固定して、物理3技の境界と重複を検証。
  const random=Math.random;
  try{
    Math.random=()=>.5;
    for(const lv of [7,8]){
      newRun('warrior');S.enemies=[];P.mastery=lv;
      W().dmg=200;P.st.crit=P.st.atk=P.st.skill=0;P.st.affMult=1;
      const e=spawn(),near=spawn(130);
      hit(e,'slash',3);castAffinitySkills();
      assert.equal(1e6-near.hp,lv===7?220:231);
    }
    for(const [id,ty] of [['warrior','slash'],['ranger','pierce'],['paladin','blunt']]){
      newRun(id);S.enemies=[];P.need=1e9;
      W().dmg=100;P.st.crit=P.st.atk=P.st.skill=0;P.st.affMult=1;
      const e=spawn();
      if(ty==='slash'){
        const low=spawn(200),above=spawn(190),out=spawn(225);
        low.boss=true;low.hp=400000;above.hp=400001;
        hit(e,ty,3);castAffinitySkills();
        assert.equal(low.hp,400000-220);assert.equal(above.hp,400001-110);
        assert.equal(out.hp,1e6);assert.equal(S.affinity.slash.detail,'威力2倍');
      }else if(ty==='pierce'){
        const line=[730,300,220,160,110].map(x=>spawn(x,35));
        const miss=spawn(190,50),past=spawn(860);
        hit(e,ty,3);const hp=e.hp;castAffinitySkills();
        assert.equal(hp-e.hp,180);
        assert.deepEqual(line.map(v=>1e6-v.hp),[360,360,315,270,225]);
        assert.equal(miss.hp,1e6);assert.equal(past.hp,1e6);
        assert.equal(S.affinity.pierce.detail,'6体貫通');
      }else{
        const boss=spawn(220);boss.boss=true;
        hit(e,ty,3);castAffinitySkills();
        assert.equal(boss.hp,1e6-150);assert.equal(boss.brokenUntil,3);
        assert.equal(hitEnemy(boss,100,'slash',{dot:true}),100);
        S.t=2.99;assert.equal(hitEnemy(boss,100,'slash'),120);
        S.t=3;assert.equal(hitEnemy(boss,100,'slash'),100);
      }
    }
  }finally{Math.random=random;}
  for(const {id} of CLASSES){
    newRun(id);S.enemies=[];
    // 実際の初期武器でも、ボタンや進化なしに得意技を使える。
    P.inv=100;S.spawnT=100;
    const dummy=spawn(50);
    for(let i=0;i<30*12&&!S.fx.some(f=>f.k==='affinity');i++){
      dummy.x=P.x+50;dummy.y=P.y;update(1/30);
    }
    assert(S.fx.some(f=>f.k==='affinity'&&P.aff.includes(f.ty)),id);
    newRun(id);S.enemies=[];
    P.evoI=EVOS[id].findIndex(ev=>ev.gain);
    if(P.evoI>=0){P.evo=EVOS[id][P.evoI];evolve();assert.equal(P.aff.length,3);}
    const e=spawn();
    for(const ty of P.aff)hit(e,ty,3);
    castAffinitySkills();
    for(const ty of P.aff)assert.equal(S.affinity[ty].casts,1);
  }
  for(const m of [1,8,100]){
    newRun('warrior');P.mastery=m;recalc();P.need=1e9;
    P.st.xp=.1;
    for(const ty of ['slash','ice','blunt']){
      const e=spawn(),before=P.xp;e.xp=10;kill(e,ty);
      assert.equal(P.xp-before,11);
    }
    assert.deepEqual(S.reward,{kills:3,xp:33,life:.85});
    assert.equal(S.affKills,2);
  }
  newRun('mage');assert.deepEqual(S.affinity,{});
  assert.equal(P.need,24);gainXp(23);assert.equal(P.lv,1);
  gainXp(1);assert.equal(P.lv,2);assert.equal(S.pending,1);assert.equal(P.need,30);
  for(let lv=1;lv<=100;lv++){
    const previous=Math.floor(6+6*lv+.5*lv**2+.012*lv*lv*lv);
    assert.equal(xpNeed(lv)-previous,[12,10,8,6,4,2][lv-1]||0);
  }
  SAVE=previous;seed=rng;
  console.log('Affinity OK: 8 skills, cooldowns, evolution, mastery 8, attribute-independent XP and opening pace');
}
checkAffinity();
function checkEscorts(){
  const live=()=>S.enemies.filter(e=>e.def.escort!=null&&!e.dead);
  for(const [id,name] of ['reefdrake','emberwing','starsentry'].entries()){
    newRun('warrior',{endless:EVOS.warrior[0].id});beginWave(105);S.enemies=[];
    for(let n=0;n<500;n++)assert.equal(ENEMIES[pickType()].escort,undefined);
    P.atkT=P.inv=S.spawnT=99;P.need=1e9;
    if(id===1){P.x=ROOM-20;P.y=20;}
    S.clue={id,target:105};spawnBoss();
    const b=S.boss,stock=SAVE.abyss.secured;
    assert.equal(live().length,0);
    b.spd=0;b.patT=0;
    bossAI(b,1/60,0,1);
    const [a,other]=live();
    assert.equal(live().length,2);
    assert(a.x<other.x);
    for(const m of live()){
      assert(m.id===name&&m.minion&&!m.elite&&m.x>m.r&&m.x<ROOM-m.r&&m.y>m.r&&m.y<ROOM-m.r);
      assert(d2(m.x,m.y,P.x,P.y)>=130**2);
    }
    // 予告中から、左右ともボスを離れてプレイヤーを追う。
    const dist=m=>d2(m.x,m.y,P.x,P.y);
    const initial=live().map(dist);
    for(let n=0;n<30;n++)update(1/60);
    assert(b.hintUntil>S.t&&live().every((m,i)=>m.st==='chase'&&dist(m)<initial[i]));
    b.patT=99;
    let attack=false;
    for(let n=0;n<200;n++){
      update(1/60);
      if(id===0?live().some(m=>m.st==='charge'):id===1?S.eshots.some(s=>s.escort):S.hz.some(h=>h.escort===a))attack=true;
    }
    assert(attack,name);
    // HP50%では発動せず、下回った瞬間に5体。元の2体のHPと行動はそのまま。
    startPat(b,'ring',0,1);
    const ordinary=spawnEnemy('slime',{elite:false});
    b.hp=b.maxHp*.5;b.st='chase';b.patT=1;
    bossAI(b,1/60,0,1);
    assert(!b.rage&&live().length===2&&live().every(m=>!m.rage));
    a.hp-=10;
    const before=[a.hp,a.st,a.shootT];
    b.hp--;b.patT=0;
    bossAI(b,1/60,0,1);
    assert(b.rage&&live().length===7&&live().every(m=>m.rage&&m.id===name));
    assert(live().includes(a)&&live().includes(other)&&!ordinary.rage);
    assert.deepEqual([a.hp,a.st,a.shootT],before);
    const added=live().slice(2);
    for(const m of added){
      assert(m.x>m.r&&m.x<ROOM-m.r&&m.y>m.r&&m.y<ROOM-m.r&&dist(m)>=130**2);
      assert(added.every(o=>o===m||d2(o.x,o.y,m.x,m.y)>=(m.r+o.r)**2));
    }
    bossAI(b,1/60,0,1);
    assert.equal(live().length,7);
    b.patT=0;
    bossAI(b,1/60,0,1);
    assert(live().length===9&&live().every(m=>m.rage));
    kill(a,'pierce');assert.equal(live().length,8);
    assert(!S.hz.some(h=>h.escort===a));
    assert(P.xp>0&&S.kills===1&&S.floorKills===0&&!S.chest&&S.clue);
    assert.equal(SAVE.abyss.secured,stock);
    startPat(b,'hunt',0,1);
    assert(live().length===10&&live().includes(other)&&live().every(m=>m.rage));
    // 固有技の最中も通常敵と同じ接触ダメージが入る。
    P.inv=0;P.hp=1e6;
    other.x=P.x;other.y=P.y;other.st='chase';
    updateEnemies(1/60);
    assert(P.hp<1e6&&P.inv>0);
    kill(b,'slash');
    assert.equal(live().length,0);assert(S.chest&&!S.clue);
    assert.equal(SAVE.abyss.secured,stock+1);
    // 初回の固有技より先に激昂した場合。移動と再使用は加速し、予告時間は一定。
    newRun('warrior',{endless:EVOS.warrior[0].id});beginWave(105);S.enemies=[];
    S.clue={id,target:105};spawnBoss();
    const early=S.boss;
    early.hp=1;early.patT=0;early.spd=0;
    bossAI(early,.01,0,1);
    assert(live().length===5&&live().every(m=>m.rage));
    const m=live()[0],prior=Math.sqrt(dist(m)),cd=m.shootT;
    updateEnemies(.05);
    assert(Math.abs(prior-Math.sqrt(dist(m))-m.spd*1.15*1.2*.05)<1e-6);
    assert(Math.abs(cd-m.shootT-1.4*.05)<1e-6);
    m.shootT=0;Abyss.escortAI(m,.01,1,0,10,100);
    assert.equal(m.stT,.9);
    kill(early,'slash');
    assert.equal(live().length,0);
  }
  console.log('Guardian escorts OK: 2+5+2, early rage, speed, cooldown, pursuit, contact, 3 attacks, XP, retreat, clue and chest');
}
checkEscorts();
// 手がかりの守護者だけが長期戦の対象。攻撃が重なっても既存の無敵時間を守る。
function checkGuardianEndurance(){
  SAVE=empty();newRun('warrior');beginWave(25);S.clue={id:0,target:25};spawnBoss();
  assert.equal(incomingDamage(300,460),20);
  assert.equal(incomingDamage(11,460),11);
  const fullHP=[3949029,4065177,4239399];
  for(const wave of [105,150,305])for(const id of [0,1,2]){
    SAVE=empty();newRun('warrior');beginWave(wave);S.enemies=[];
    P.lv=30;Allies.levelUp();
    S.clue={id,target:wave};
    assert.equal(incomingDamage(300,500),300);
    spawnBoss();
    const b=S.boss,slot=S.allies[0],u=slot.unit;
    assert.equal(b.def.guardian,id);
    if(wave===105)assert.equal(b.maxHp,fullHP[id]);
    else assert(b.maxHp>fullHP[id]);
    assert.equal(incomingDamage(14.6,503),15);
    assert.equal(incomingDamage(300,503),100);
    S.spawnT=0;updateSpawns(.01);
    assert(Math.abs(S.spawnT-.41*4.5)<1e-6);
    for(const rage of [false,true]){
      if(rage){b.hp=b.maxHp*.49;bossAI(b,.01,1,0);}
      assert.equal(b.rage,rage);
      P.hp=P.st.maxHp;P.inv=0;u.hp=u.maxHp;u.inv=0;
      hurtPlayer(1e8);Allies.hurt(slot,1e8);
      hurtPlayer(1e8);Allies.hurt(slot,1e8);
      assert.equal(P.hp,P.st.maxHp-Math.floor(P.st.maxHp/5));
      assert.equal(u.hp,u.maxHp-Math.floor(u.maxHp/5));
      P.inv=0;P.hp=1;P.revive=false;hurtPlayer(b.dmg);
      assert.equal(S.mode,'dead');
      S.mode='play';
    }
    kill(b,'slash');
    assert.equal(incomingDamage(300,500),300);
  }
  SAVE=empty();newRun('warrior');beginWave(105);spawnBoss();
  assert.equal(S.boss.def.guardian,undefined);
  assert.equal(incomingDamage(300,500),300);
  S.spawnT=0;updateSpawns(.01);
  assert(Math.abs(S.spawnT-.41*1.8)<1e-6);
  console.log('Guardian endurance OK: HP, party hit limit, invulnerability, rage, defeat, normal bosses and spawn cadence');
}
checkGuardianEndurance();
// フレームの間に通過する小型の敵も含め、一直線に並ぶ全員に各1回命中する。
function checkRangerPiercingArrow(){
  for(const fps of [20,30,60,120]){
    SAVE=empty();newRun('ranger');beginWave(95);S.enemies=[];S.fx=[];
    const place=(d,side=0)=>spawnEnemy('slime',{elite:false,pos:{
      x:P.x+.6*d-.8*side,y:P.y+.8*d+.6*side
    }});
    const row=Array.from({length:13},(_,i)=>place(25+i*50));
    const last=place(639),outside=place(671),side=place(100,21);
    P.atkT=0;ATTACKS.arrow(1/fps);
    const [main,sub]=S.shots;
    assert.equal(main.dmg,W().dmg);assert.equal(sub.pierce,1);
    S.shots=[main];P.x+=80;P.y-=60;
    for(let i=0;i<fps;i++)updateShots(1/fps);
    assert.equal(S.shots.length,0);
    assert(Math.abs(Math.hypot(main.x-main.sx,main.y-main.sy)-640)<1e-6);
    assert.equal(main.hit.size,row.length+1);
    for(const e of [...row,last])assert(main.hit.has(e)&&e.hp<e.maxHp);
    assert.equal(S.fx.filter(f=>f.k==='impact'&&f.through).length,row.length+1);
    assert.equal(side.hp,side.maxHp);assert.equal(outside.hp,outside.maxHp);
  }
  console.log('Ranger piercing arrow OK: all 14 in line once, off-line miss, range and 20-120 fps');
}
checkRangerPiercingArrow();
function checkRangerVolley(){
  const setup=(path=-1)=>{
    SAVE=empty();newRun('ranger');beginWave(95);S.enemies=[];
    if(path>=0){P.evo=EVOS.ranger[path];P.evoS=1;recalc();}
  };
  const mob=(x,y)=>spawnEnemy('slime',{elite:false,pos:{x:P.x+x,y:P.y+y}});
  const fire=()=>{P.atkT=0;ATTACKS.arrow(1/60);return S.shots;};
  for(const fps of [20,60,120]){
    const dt=1/fps;
    setup();
    const first=mob(45,0), moving=mob(0,225);
    const [,sub]=fire();
    assert.equal(sub.k,'guided');assert.equal(sub.target,moving);
    assert(sub.hit.has(first));assert.equal(sub.dmg,W().dmg*.7);
    S.shots=[sub];
    for(let i=0;i<fps && sub.target;i++){
      moving.x+=160*dt;updateShots(dt);
      if(i===0)assert(sub.vx<0);
    }
    assert(moving.hp<moving.maxHp);assert.equal(first.hp,first.maxHp);
    assert.equal(sub.target,null);assert.equal(sub.pierce,0);
    const {x,y,vx,vy}=sub;
    const beyond=mob(x-P.x+vx*.14,y-P.y+vy*.14),third=mob(x-P.x+vx*.28,y-P.y+vy*.28);
    for(let i=0;i<fps;i++)updateShots(dt);
    assert.equal(sub.vx,vx);assert.equal(sub.vy,vy);
    assert(beyond.hp<beyond.maxHp);assert.equal(third.hp,third.maxHp);
    assert.equal(S.shots.length,0);
    setup(1);
    const primary=mob(45,0), lost=mob(0,130), one=mob(0,205), two=mob(160,220);
    const [,ice]=fire();S.shots=[ice];assert.equal(ice.target,lost);
    lost.dead=true;updateShots(dt);assert.equal(ice.target,one);
    for(let i=0;i<fps && ice.target===one;i++)updateShots(dt);
    assert(one.hp<one.maxHp);assert.equal(ice.target,two);
    for(let i=0;i<fps;i++)updateShots(dt);
    assert(two.hp<two.maxHp);assert.equal(primary.hp,primary.maxHp);
    assert.equal(S.shots.length,0);
  }
  for(const path of [-1,0]){
    setup(path);mob(60,0);
    const flank=mob(180,22);
    S.shots=[fire()[0]];
    for(let i=0;i<40;i++)updateShots(1/60);
    assert.equal(flank.hp<flank.maxHp,path===0);
  }
  setup(2);mob(120,0);mob(240,0);
  for(let i=1;i<=3;i++){
    S.shots=[];assert.equal(fire().length,2);
    assert.equal(P.stormDelay>0,i===3);
  }
  ATTACKS.arrow(.04);assert.equal(S.shots.length,2);
  ATTACKS.arrow(.05);assert.equal(S.shots.length,3);
  const bolt=S.shots[2];
  assert(bolt.storm);assert.equal(bolt.ty,'thunder');assert.equal(bolt.dmg,W().dmg*.5);
  assert.equal(bolt.pierce,Infinity);assert.equal(P.stormShots,0);
  ATTACKS.arrow(.05);assert.equal(S.shots.length,3);
  setup();mob(90,0);assert.equal(fire().length,1);
  console.log('Ranger volley OK: steering, lost target, 2-hit limit, wide shot, chain and lightning burst');
}
checkRangerVolley();
function checkRangerFocus(){
  const volley=()=>{
    S.shots=[];P.atkT=0;ATTACKS.arrow(1/60);
    return S.shots.find(s=>s.focus);
  };
  SAVE=empty();newRun('ranger');beginWave(105);S.enemies=[];
  const mob=spawnEnemy('slime',{elite:false,pos:{x:P.x+80,y:P.y}});
  assert.equal(volley(),undefined);assert.equal(S.shots.length,1);
  S.clue={id:0,target:105};spawnBoss();
  const boss=S.boss;
  boss.y=P.y;
  P.weapon={...W(),dtype:'ice'};
  for(const distance of [60,560]){
    boss.x=P.x+distance;assert.equal(volley(),undefined);
  }
  boss.x=P.x+110;assert.equal(volley().dmg,W().dmg*.6);
  boss.x=P.x+200;
  const shot=volley();
  assert.equal(S.shots.length,3);
  assert.equal(S.shots[0].ty,'ice');assert.equal(S.shots[0].pierce,Infinity);
  assert(S.shots[1].hit.has(mob));assert.equal(S.shots[1].dmg,W().dmg*.7);
  assert.equal(shot.focus,boss);assert.equal(shot.ty,'pierce');
  assert.equal(shot.dmg,W().dmg*1.2);
  S.shots=[shot];
  for(let i=0;i<18;i++)updateShots(1/60);
  assert.equal(mob.hp,mob.maxHp);assert(boss.hp<boss.maxHp);
  assert.equal(S.shots.length,0);
  S.shots=[volley()];boss.dead=true;updateShots(1/60);
  assert.equal(S.shots.length,0);assert.equal(volley(),undefined);
  newRun('ranger');beginWave(5);S.enemies=[];spawnBoss();
  S.boss.x=P.x+160;S.boss.y=P.y;
  assert.equal(volley().dmg,W().dmg*.2);assert.equal(S.shots.length,2);
  S.shots=[];SKILLS.frostrain();
  assert.equal(S.shots.length,20);assert(S.shots.every(s=>s.ty==='ice'&&!s.focus));
  console.log('Ranger focus OK: range, power, target, pierce, cleanup and frost rain');
}
checkRangerFocus();

function checkPathAttacks(){
  const oldSeed=seed, dt=1/60;
  const mob=x=>spawnEnemy('slime',{elite:false,pos:{x:P.x+x,y:P.y}});
  const setup=(id,i,stage)=>{
    SAVE=empty();newRun(id);beginWave(95);S.enemies=[];
    P.evoI=i;P.evo=EVOS[id][i];P.evoS=stage;buildTraits();recalc();
  };
  const paths=Object.values(EVOS).flat().map(ev=>ev.id);
  assert.equal(paths.length,24);
  assert.deepEqual(Object.keys(PATH_MOVES).sort(),paths.sort());
  for(const id of Object.keys(EVOS))for(let i=0;i<3;i++)for(let n=1;n<=EVO_MAX;n++){
    setup(id,i,n);
    assert.equal(evoStageLines(P.evo,n)[0][0],PATH_MOVES[P.evo.id][0]);
    const target=mob(58);P.atkT=0;
    for(let frame=0;frame<110;frame++){
      S.t+=dt;ATTACKS[P.cls.attack.id](dt);updateMinions(dt);
      PathAttacks.tick(dt);updateShots(dt);updateZones(dt);
    }
    assert(Number.isFinite(target.hp)&&target.hp<target.maxHp,P.evo.id+' '+n);
    beginWave(96);assert.equal(S.path,null);
  }
  setup('paladin',1,5);
  const shot=(dx,ordinary)=>({x:P.x+dx,y:P.y,ordinary});
  const back=shot(-30,true),special=shot(30,false);
  S.eshots=[shot(30,true),back,special];
  PathAttacks.hammer(0);
  assert.deepEqual(S.eshots,[back,special]);
  setup('alchemist',2,5);
  const close=mob(36),far=mob(440);
  for(let n=0;n<3;n++)PathAttacks.flask({gx:close.x,gy:close.y,dmg:100,path:'ougon'});
  assert(close.hp<close.maxHp);assert.equal(far.hp,far.maxHp);
  seed=oldSeed;
  console.log('Path attacks OK: 24 paths at all five stages, wave reset, shield and overlapping seals');
}
checkPathAttacks();
// 満杯時に残す品と分解経験値。比較の基準は常に現在装備中の同じ部位。
function checkBagPriority(){
  for(const market of [0,5]){
    SAVE=empty();SAVE.town.market=market;newRun('warrior');
    P.need=1e8;
    const cap=Town.capacity(), worn=[P.weapon,P.armor,P.acc];
    const weapon=(power,rar=0)=>({...P.weapon,dmg:P.weapon.dmg*power,rar});
    const armor=power=>({...P.armor,hp:P.armor.hp*power,arm:P.armor.arm*power});
    const low=weapon(.8,4), incoming=armor(1.3);
    P.bag=Array.from({length:cap},(_,i)=>weapon(1.1+i*.01));
    P.bag[3]=low;
    const xp=P.xp;
    collect({type:'item',item:incoming});
    assert.equal(P.bag.length,cap);assert(P.bag.includes(incoming) && incoming.isNew);
    assert(!P.bag.includes(low));assert.equal(P.xp-xp,salvageXp(low));
    assert.deepEqual([P.weapon,P.armor,P.acc],worn);
    const before=P.bag.slice();
    assert.equal(gotItem(weapon(.9,4)),'満杯で分解');
    assert.equal(gotItem({...before[0]}),'満杯で分解');
    assert.deepEqual(P.bag,before);assert.equal(S.salvN,3);
    // 全品が▲でも強化率が高い新着に入れ替える。品質指定と保護はそのまま。
    SAVE.autoSalv=3;SAVE.keepUp=false;
    const best=weapon(2);
    assert.equal(gotItem(best),'自動分解');assert.deepEqual(P.bag,before);
    SAVE.keepUp=true;
    const fresh=weapon(2);
    assert.equal(gotItem(fresh),'');assert(P.bag.includes(fresh));assert(!P.bag.includes(before[0]));
    // 武器を着け替えると手持ちの武器の強化率が下がり、比較結果も変わる。
    SAVE.autoSalv=-1;
    [P.weapon,P.bag[0]]=[P.bag[0],P.weapon];recalc();
    assert.equal(gotItem(armor(1.01)),'');assert(!P.bag.includes(worn[0]));
    const all=P.bag.slice();
    for(let i=0;i<80;i++){
      const item=makeItem(['weapon','armor','acc'][i%3],1+i%30,i%5,P.cls);
      all.push(item);gotItem(item,true);
    }
    const order=(a,b)=>upRatio(b)-upRatio(a);
    assert.deepEqual(P.bag.slice().sort(order).map(upRatio),all.sort(order).slice(0,cap).map(upRatio));
    assert.equal(S.salvN,86);
  }
  console.log('Bag OK: 12/17 slots, mixed upgrades, ties, salvage XP, protection, equipment changes and consecutive loot');
}
checkBagPriority();
// 装備の着脱では回復しない。恒久的な成長・進化の回復は維持する。
function checkHpAndFocus(){
  const savedSeed=seed;
  const upgrade=id=>({type:'up',u:UPGRADES.find(u=>u.id===id)});
  for(const {id} of CLASSES){
    SAVE=empty();newRun(id);
    const max=P.st.maxHp;
    P.hp=40;
    for(const slot of ['armor','weapon','acc']){
      const old=P[slot];
      const better=slot==='armor'?{...old,hp:old.hp+40}:{...old,mods:[...old.mods,{s:'hp',v:40}]};
      for(let i=0;i<3;i++){
        P[slot]=better;recalc();assert.equal(P.st.maxHp,max+40);assert.equal(P.hp,40);
        P[slot]=old;recalc();assert.equal(P.st.maxHp,max);assert.equal(P.hp,40);
      }
    }
    applyChoice(upgrade('vital'));assert.equal(P.hp,65);
    evolve();assert.equal(P.hp,P.st.maxHp);
  }
  SAVE=empty();newRun('warrior',null,{armor:8});
  P.hp=40;
  const max=P.st.maxHp;
  beginWave(2);assert(P.st.maxHp>max);assert.equal(P.hp,40+P.st.maxHp-max);
  P.armor={...P.cls.start.armor,mods:[]};
  P.hp=P.st.maxHp;recalc();assert.equal(P.hp,P.st.maxHp);
  P.lv=90;P.hp=40;
  const before=P.st.maxHp;
  gainXp(P.need);assert.equal(P.hp,40+P.st.maxHp-before);

  // 熟練度、職業育成、初期装飾品と集中で上限をまたぐ。ほかの候補は取得済みにする。
  SAVE=empty();SAVE.training.mage.cdr=6;newRun('mage');P.mastery=6;recalc();
  const focus=upgrade('focus');
  for(const u of UPGRADES)if(u.id!=='focus')P.upN[u.id]=u.max;
  for(const id of Object.keys(SUBS).slice(0,SUB_MAX))for(let i=0;i<SUB_LV_MAX;i++)addSub(id);
  applyChoice(focus);
  assert.equal(rollChoices()[0].u,focus.u);
  assert.match(choiceHtml(focus,0),/49% → 60%/);
  applyChoice(focus);
  assert.equal(P.st.cdr,.6);
  assert.equal(rollChoices()[0].type,'heal');
  const acc=P.acc;
  P.acc={...acc,mods:[]};recalc();
  assert.equal(rollChoices()[0].u,focus.u);
  P.acc=acc;recalc();P.upN.might=0;
  assert.deepEqual(rollChoices().map(o=>o.u.id),['might']);
  // 0.6よりごく小さい浮動小数点の誤差で再出現しない。
  P.up.cdr=.60-.15-.10-Number.EPSILON;recalc();
  assert.deepEqual(rollChoices().map(o=>o.u.id),['might']);
  seed=savedSeed;
  console.log('HP and focus OK: 8 jobs, all slots, recovery, cooldown cap and fallback');
  for(const c of CLASSES){
    SAVE=empty();newRun(c.id);
    const before=JSON.stringify(P);
    for(const u of UPGRADES){
      const text=upgradePreview(u);
      assert(text.includes(' → ')&&!/undefined|NaN/.test(text),c.id+' '+text);
    }
    assert.equal(JSON.stringify(P),before);
  }
  for(const id of BOSS_TIERS[0]){
    for(const endless of [false,true]){
      SAVE=empty();newRun('warrior');beginWave(5);
      if(endless)S.endless='test';
      S.bossSeen=BOSS_TIERS[0].filter(k=>k!==id);
      spawnBoss();
      const e=S.boss;
      assert.equal(e.id,id);
      assert.equal(e.maxHp,Math.round(e.def.hp*hpScale(5)*(endless?1:1.24)));
      if(endless){assert(!e.opener);continue;}
      const dx=P.x-e.x,dy=P.y-e.y,d=Math.hypot(dx,dy);
      for(let i=0;i<64;i++)bossAI(e,1/30,dx/d,dy/d);
      assert.equal(e.st,id==='slimequeen'?'leap':'tele');
      assert((e.ldur||e.stT)>1);
      assert(!e.opener);
      // 飛びかかり／突進を横に避けた時だけ一度停止する。無敵で受けても成功にはしない。
      const orig=structuredClone({e,hz:S.hz}),x=P.x,y=P.y;
      for(const avoid of [false,true]){
        const copy=structuredClone(orig),boss=S.boss=copy.e;
        S.hz=copy.hz;P.inv=10;
        P.x=x+(avoid?-dy/d*175:0);P.y=y+(avoid?dx/d*175:0);
        for(let frame=0;frame<60&&boss.st!=='still';frame++){
          bossAI(boss,1/30,dx/d,dy/d);
          updateHazards(1/30);
        }
        assert.equal(boss.st,avoid?'still':'chase',id);
        assert.equal(boss.evadeLesson,!avoid,id);
      }
    }
  }
  console.log('Initial encounter OK: upgrade previews, W5 openings and independent endless scaling');
}
checkHpAndFocus();
if(!process.argv.includes('--battle'))return;
const sample=process.argv.includes('--trials'),samples=[];
// --battle 0.5 --seed=1 のように指定して抽選を再現する。通常・精鋭別に落ちた時点で集計する。
const battleSeed=process.argv.find(arg=>arg.startsWith('--seed='));
if(battleSeed)seed=Number(battleSeed.slice(7))>>>0;
let drops;
const fieldDrop=Treasure.fieldDrop;
Treasure.fieldDrop=e=>{
  const index=e.elite?1:0;
  drops.kills[index]++;
  const hit=fieldDrop(e);
  if(hit){
    drops.boxes[index]++;
    drops.byWave[S.floor-1]++;
  }
  return hit;
};
// 出現した実際の敵のウェーブを使い、珍しい秘宝の短時間の偏りをならす。
let expectedDrops=0,fieldBoxes=0;
const endurance=process.argv.includes('--endurance');
const loadStats={runs:0,seconds:0,peaks:{},nonfinite:0};
if(endurance)globalThis.Voyage={limited:()=>true,boss:nothing,mark:nothing};
const realDrop=Relics.roll;
Relics.roll=(f,chest,tier)=>{
  if(chest&&S.chest?.field)fieldBoxes++;
  expectedDrops+=chest?Relics.chestChance(f,tier):Relics.chance(f);
  return realDrop(f,chest,tier);
};
for(const {id} of CLASSES){
  SAVE=empty();
  const full=Number(process.argv[3]||0);
  if(full>0)SAVE.mastery[id]=Array.from({length:MASTERY_MAX-1},(_,i)=>masteryNeed(i+1)).reduce((a,b)=>a+b);
  for(const key of ['all','forge',id])for(const u of Training.options(key))
    SAVE.training[key][u.key]=Math.round(Training.cap(key,u)*full);
  function play(f,n,k=0){
  expectedDrops=fieldBoxes=0;
  drops={kills:[0,0],boxes:[0,0],byWave:Array(Descent.end).fill(0)};
  const before=SAVE.gold;
  newRun(id,n?{floor:f,rank:n,kind:k}:null);
  const startLevel=P.lv;
  let swaps=0;
  for(let i=0;i<30*5400 && S.mode==='play';i++){
    const a=S.t*1.35,r=132;
    INPUT.x=1100+Math.cos(a)*r-P.x;INPUT.y=1100+Math.sin(a)*r-P.y;
    S.viewW=500;S.viewH=970;
    if(S.kind===2){
      INPUT.x=S.seal?S.seal.x-P.x:0;INPUT.y=S.seal?S.seal.y-P.y:0;
      if(!S.seal||d2(P.x,P.y,S.seal.x,S.seal.y)<15*15){INPUT.x=0;INPUT.y=0;}
      if(S.phase.k==='b'){INPUT.x=1100+Math.cos(a)*r-P.x;INPUT.y=1100+Math.sin(a)*r-P.y;}
    }
    if(i%6===0)useSkill();
    update(1/30);
    if(S.chest?.opened===false)Treasure.open(S.chest);
    if(Treasure.ready(S.chest))Treasure.advance(S.chest);
    if(S.mode!=='play')break;
    while(S.pending>0){
      S.pending--;const lv=P.lv-S.pending;
      const opts=rollChoices();
      const score=o=>o.type==='sub'?(isAff(SUBS[o.id].dtype)?5:1):o.type==='up'?(['might','vital','affin','guard','haste','leech'].includes(o.u.id)?4:2):0;
      applyChoice(opts.sort((a,b)=>score(b)-score(a))[0]);
      if(canEvolve(lv))evolve();
    }
    if(i%15===0){
      if(P.bag.length>=10) {
        for(const it of P.bag.filter(it=>!isUpgrade(it)))gainXp(salvageXp(it));
        P.bag=P.bag.filter(isUpgrade);
      }
      const idx=P.bag.findIndex(isUpgrade);
      if(idx>=0){
        const slot=P.bag[idx].slot;
        [P.bag[idx],P[slot]]=[P[slot],P.bag[idx]];recalc();swaps++;
      }
    }
    if(endurance&&i%30===0){
      for(const key of ['parts','fx','texts','shots','eshots','enemies','pickups']){
        loadStats.peaks[key]=Math.max(loadStats.peaks[key]||0,S[key].length);
      }
      assert(S.parts.length<=150);
      if(![P.x,P.y,P.hp,S.t].every(Number.isFinite))loadStats.nonfinite++;
    }
    if(S.floorT>240)break;
  }
  const sale=Training.settle(false);
  loadStats.runs++;loadStats.seconds+=S.t;
  const seconds=S.t+Math.max(0,Math.min(90,P.lv)-startLevel)*3+swaps*4+25;
  if(n) samples.push({id,f,n,k,seconds,expectedDrops,kills:S.kills,net:SAVE.gold-before,sale:sale.total,clear:S.mode==='gate'});
  else {
    const field=drops.boxes[0]+drops.boxes[1];
    assert.equal(drops.kills[0]+drops.kills[1]+S.bossKills,S.kills);
    if(S.mode==='gate'){
      assert.equal(S.bossKills,20);
      assert.equal(field,fieldBoxes);
    }
    console.log(id,S.mode,'W',S.floor,'Lv',P.lv,'sec',Math.round(S.t),'wave',S.bounty,'field boxes',field,'chest gold',S.chestGold,'sale',sale.total,'swaps',swaps,'G/h',Math.round((SAVE.gold-before)*3600/seconds));
    if(process.argv.includes('--chests'))console.log('CHESTS',JSON.stringify({id,mode:S.mode,wave:S.floor,...drops,boss:S.bossKills,gold:S.chestGold}));
  }
  }
  play(1,0);
  if(endurance)play(1,0);
  if(sample)for(const f of [1,26,51,76,96]){
    if(Journey.highest(id)<=f)continue;
    for(const k of [0,1,2])for(const n of [1,10,20]){
      SAVE.journeys[id].stars[Descent.area(f)+20*k]=n-1;
      play(f,n,k);
    }
  }
}
if(sample){
  function summary(list){
    const total=k=>list.reduce((a,x)=>a+Number(x[k]),0);
    console.log(list.length,'wins',total('clear'),'G',total('net'),'sale',total('sale'),'secs',Math.round(total('seconds')),'G/hour',Math.round(total('net')*3600/total('seconds')));
  }
  for(const k of [0,1,2])summary(samples.filter(s=>s.k===k));
  for(const n of [1,10,20])summary(samples.filter(s=>s.n===n));
  summary(samples);
  const hours=samples.reduce((s,row)=>s+row.seconds,0)/3600;
  const hourly=key=>samples.reduce((s,row)=>s+row[key],0)/hours;
  // 未入手の通常 a 種、神秘 b 種から全種が揃うまでの平均ドロップ個数。
  const regular=Relics.normalTotal, myth=Relics.total-regular, tickets=2*regular+myth;
  const mean=Array.from({length:regular+1},()=>Array(myth+1).fill(0));
  for(let a=0;a<=regular;a++)for(let b=0;b<=myth;b++) {
    if(!a&&!b)continue;
    mean[a][b]=(tickets+(a?2*a*mean[a-1][b]:0)+(b?b*mean[a][b-1]:0))/(2*a+b);
  }
  const needed=mean[regular][myth];
  console.log('Trial kills/h',Math.round(hourly('kills')),'expected relics/h',hourly('expectedDrops').toFixed(4),
    'expected relics to complete',needed.toFixed(2),'estimated hours to '+Relics.total,Math.round(needed/hourly('expectedDrops')));
}
if(endurance){console.log('Endurance',JSON.stringify(loadStats));assert.equal(loadStats.nonfinite,0);}
