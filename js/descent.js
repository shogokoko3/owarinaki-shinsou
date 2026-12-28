'use strict';
// 1区域5戦。先頭4文字は討伐・大群・精鋭狩り・生存・包囲の順序。
// 予告のある地形攻撃は区域と守護者で共有。無限では地形と敵部隊を組み替える。
const Descent = (() => {
  const end = 100, ranks = 20;
  const fields = {
    rain:'星降り', cross:'十字の光', fault:'地割れ', spiral:'渦の刻印', cage:'光の檻',
    fang:'双牙', tide:'引き潮', crown:'日蝕の環'
  };
  const routes = [
    ['石の回廊',   'slime',    'bat',      'nnrn','rain'],
    ['骨の墓所',   'skeleton', 'ghost',    'nrhn','cross'],
    ['溶岩の坑道', 'orc',      'wisp',     'rnsh','fault'],
    ['氷の洞',     'golem',    'darkmage', 'nspr','spiral'],
    ['深淵',       'ghost',    'fiend',    'hnsp','cage','abysseye','千瞳の番人','封印を見守る眼','cage fan blink spiral','holy slash','dark','#c696ff'],
    ['翠毒の沼沢', 'slime',    'goblin',   'nrps','fang','hydra','沼の毒牙','水面に潜む影','fang trail ring summon','ice pierce','fire','#88efaa','arcade','#245745'],
    ['砂時計の都', 'goblin',   'golem',    'rsnh','tide','colossus','砂塵の巨像','時を砕く拳','tide leap nova wall','thunder blunt','pierce','#ffce68','crypt','#765632'],
    ['紅蓮の祭壇', 'wisp',     'orc',      'pnhr','crown','flamebeast','紅蓮の獅子','祭火の化身','crown charge meteor trail','ice dark','fire','#ff8058','magma','#7c3028'],
    ['水鏡の聖堂', 'ghost',    'bat',      'hsrn','tide','frostwyrm','水鏡の竜','鏡界の守り手','tide lines blink ring','thunder fire','ice','#76e2fe','iceCave','#27516b'],
    ['忘却の書庫', 'darkmage', 'skeleton', 'sphr','cross','skelking','禁書の司祭','名を失った王','cross summon nova spiral','blunt holy','dark','#eeacff','depths','#56376b'],
    ['雷鳴の尖塔', 'bat',      'darkmage', 'rpns','rain','thunderbird','紫電の飛翼','雷雲を纏うもの','rain fan leap lines','pierce ice','thunder','#ffe376','iceCave','#454677'],
    ['黒鉄の牢獄', 'golem',    'orc',      'phsr','cage','deathknight','黒鉄の看守','断罪の騎士','cage trail wall nova','fire blunt','slash','#ff9964','crypt','#593d36'],
    ['月蝕の庭',   'fiend',    'ghost',    'snhr','crown','slimequeen','月蝕の女帝','月を呑む雫','crown blink summon fan','slash dark','holy','#9bdafa','arcade','#26536a'],
    ['白骨の海峡', 'skeleton', 'golem',    'hrps','fang','goblinking','骨刃の提督','亡者の艦長','fang wall charge summon','fire holy','ice','#eff1bd','crypt','#515d51'],
    ['灰燼の戦場', 'orc',      'fiend',    'prsh','fault','demonlord','戦灰の将軍','終戦を拒む者','fault charge summon meteor','ice slash','fire','#ff8276','magma','#693444'],
    ['極光の氷原', 'bat',      'wisp',     'rhsp','spiral','frostwyrm','極光の古竜','凍てつく七彩','spiral fan cage leap','blunt thunder','ice','#70fff1','iceCave','#226265'],
    ['星喰いの門', 'darkmage', 'fiend',    'srph','cage','abysseye','星を喰らう瞳','天幕を裂くもの','cage spiral blink rain','pierce holy','dark','#b3aaff','depths','#403679'],
    ['天秤の神殿', 'skeleton', 'darkmage', 'hpsr','cross','fallen','天秤の審判者','最後の秤','cross lines fan tide','dark thunder','holy','#ffdd97','arcade','#72583e'],
    ['虚無の玉座', 'fiend',    'golem',    'psrh','spiral','demonlord','虚無の皇帝','王冠なき暴君','spiral fault trail summon blink','ice pierce','dark','#ff8196','magma','#66213a'],
    ['終焉の星環', 'fiend',    'darkmage', 'shpr','crown','fallen','深淵の主','終焉と再生の守護者','crown lines blink fault rain spiral','holy dark','fire','#ffe3a1','depths','#324363']
  ];
  const zones=routes.map(([name,lead,wing,order,field,skin,boss,title,pat,weak,resist,c,music,wall],i)=>{
    if (i>=THEMES.length) THEMES.push({name,music,wall,light:c,wallTop:wall,f1:'#121b25',f2:'#19232d',line:'#080d16'});
    if (skin) {
      const id='warden'+(i+1), base=BOSS_BY_ID[skin];
      const def={...base,id,skin,name:boss,title,c,tier:i,pat:pat.split(' '),weak:weak.split(' '),
        resist:resist.split(' '),minion:wing,mn:4,r:i===19?50:40,hp:i===19?860:380+i*9,
        xp:500+30*i,dmg:9,spd:Math.min(86,base.spd+5)};
      BOSSES.push(def); BOSS_BY_ID[id]=def; BOSS_TIERS.push([id]);
    }
    return {name,lead,wing,order,field,theme:THEMES[i],index:i};
  });
  for(const b of Abyss.guardians){BOSSES.push(b);BOSS_BY_ID[b.id]=b;}
  for(const unit of Abyss.escorts)ENEMIES[unit.id]=unit;
  const area=F=>Math.floor((F-1)/5);
  function zone(F) {
    const i=area(F), j=i%zones.length;
    if (F<=end) return zones[j];
    const a=zones[(7*j+3*Math.floor(i/zones.length))%zones.length];
    const b=zones[(j*3+Math.floor(i/zones.length))%zones.length];
    return {...a,lead:b.lead,wing:b.wing,order:b.order,field:zones[(j+Math.floor(i/20))%20].field};
  }
  const labels={n:'討伐',r:'大群',h:'精鋭狩り',s:'生存',p:'包囲',b:'ボス'};
  function phase(F,z=zone(F)) {
    const k=F%5===0?'b':z.order[(F-1)%5];
    const scale=Math.min(1,Math.max(0,(F-5)/35));
    const quota=k==='s'?Math.min(48,28+Math.floor(F/5)):
      k==='h'?Math.min(12,4+Math.floor(F/10)):
      k==='b'?Math.min(65,15+F*2):
      Math.min(26+F*6,105+Math.floor(scale*40))+(k==='r'?25:0);
    return {k,z,quota,label:labels[k]};
  }
  function setup(F) {
    // 試練を指定していても、その区域に着くまでは通常のウェーブを進める。
    const active=S.trial && F>=S.trial.floor && F<S.trial.floor+5;
    S.rank=active?S.trial.rank:0;
    S.kind=active?S.trial.kind:0;
    const p=S.phase=phase(F,S.realm?Abyss.zone(F):undefined);
    S.seal=null;S.seals=0;
    if(S.rank && p.k!=='b') {
      if(S.kind===1)Object.assign(p,{k:'h',label:'精鋭狩り',quota:Math.min(15,9+Math.floor(F/14))});
      if(S.kind===2)Object.assign(p,{k:'seal',label:'封印',quota:4+Math.floor(S.rank/10)});
    }
    if(S.rank && !['b','s','seal'].includes(p.k)){
      p.quota=Math.ceil(p.quota*(1+S.rank*.018));
    }
    S.quota=p.quota; S.hunted=0; S.fieldT=5; S.fieldStep=0; S.eliteT=1;
    S.isBoss=p.k==='b';
    S.enchant=trial(S.rank);
    if(S.festival?.bosses)S.enchant=trial(Math.floor((F-1)/5));
    if(S.realm)S.enchant.hp+=Abyss.boost(S.realm.depth)/100;
    S.ambushT=8; S.sealT=1;
  }
  function progress() {
    const k=S.phase.k;
    return Math.min(S.quota,k==='seal'?S.seals:k==='s'?Math.floor(S.floorT):k==='h'?S.hunted:S.floorKills);
  }
  function goal() {
    const k=S.phase.k;
    return k==='s'?'生存 あと'+(S.quota-progress())+'秒':
      (k==='b'?'ボスまで':S.phase.label)+' '+progress()+'/'+S.quota;
  }
  function subtitle() {
    const {z,k,label}=S.phase;
    const rule=k==='seal'?'光る陣に入って封印':k==='s'?'生存 '+S.quota+'秒':k==='h'?'精鋭を'+S.quota+'体倒す':k==='b'?'ボス戦':label;
    return S.practice?'訓練場 ・ 制限時間60秒':(S.festival?.name||z.name)+' ・ '+rule;
  }
  // 発動時の位置を狙う。着弾まで1秒以上の予告を表示する。
  function cast(type,x,y,damage,c,step) {
    const a=step*2.399, co=Math.cos(a), si=Math.sin(a);
    const point=(dx,dy,r,delay=1.4)=>addHz({k:'circle',x:x+dx*co-dy*si,y:y+dx*si+dy*co,r,delay,dmg:damage,c});
    const ray=(v,o,w,d)=>{
      const u=Math.cos(v),t=Math.sin(v);
      addHz({k:'line',x:x-u*440-o*t,y:y-t*440+o*u,x2:x+u*440-o*t,y2:y+t*440+o*u,w,delay:d,dmg:damage,c});
    };
    switch(type) {
      case 'rain': for(let j=0;j<5;j++)point(j*70,Math.sin(j*2)*64,54,1.25+j*.21);break;
      case 'cross':ray(a,0,42,1.25);ray(a+Math.PI/2,0,42,1.55);break;
      case 'fault':for(let j=-3;j<=3;j++)point(j*74,0,47,1.25+Math.abs(j)*.17);break;
      case 'spiral':for(let j=0;j<7;j++)point(26*j*Math.cos(j),26*j*Math.sin(j),44,1.3+.13*j);break;
      case 'cage':for(const j of [-1,1]){ray(a,j*116,28,1.5);ray(a+Math.PI/2,j*116,28,1.5);}point(0,0,51,1.35);break;
      case 'fang':for(const j of [-1,1]){ray(a+j*.44,0,37,1.35);point(148,j*68,54,1.65);}break;
      case 'tide':for(let j=-1;j<=2;j++)ray(a,j*104,47,1.5+j*.29);break;
      case 'crown':point(0,0,58,1.25);for(let j=0;j<8;j++)if(j!==step%8)point(162*Math.cos(j*TAU/8),162*Math.sin(j*TAU/8),46,1.92);break;
    }
  }
  function tick(dt) {
    if(S.breakT>0 || S.mode!=='play')return;
    const {k,z}=S.phase;
    if(k==='seal'){
      if(!S.seal && (S.sealT-=dt)<=0){
        const a=rand(0,TAU);
        S.seal={x:clamp(P.x+Math.cos(a)*175,75,ROOM-75),y:clamp(P.y+Math.sin(a)*175,75,ROOM-75),fill:0};
      }
      const s=S.seal;
      if(s && d2(P.x,P.y,s.x,s.y)<=59*59 && (s.fill+=dt/1.8)>=1){
        S.seals++;S.seal=null;S.sealT=3.7;
        burst(s.x,s.y,'#70ffe8',24);sfx('seal');
        S.fx.push({ k:'ring',x:s.x,y:s.y,R:125,c:'#83faeb',t:0,dur:.48 });
      }
    }
    if(k==='h' && (S.eliteT-=dt)<=0 && S.enemies.length<ENEMY_CAP) {
      spawnEnemy(S.hunted%2?z.wing:z.lead,{elite:true}); S.eliteT=2.65;
    }
    if(S.rank>=10 && (S.ambushT-=dt)<=0 && !S.boss && S.enemies.length<ENEMY_CAP-4){
      S.ambushT=12;
      for(let i=0;i<(S.rank>=15?4:2);i++)spawnEnemy(i%2?z.lead:z.wing,{elite:i===0});
    }
    if(S.boss?.def.guardian!=null)return;
    if(S.realm)return Abyss.field(dt);
    if((k==='p'||k==='s'||k==='seal'||S.rank>=3||S.floor>end) && (S.fieldT-=dt)<=0) {
      const typ=S.rank>=5 && S.fieldStep%2===1 ? zones[(z.index+S.rank)%20].field:z.field;
      cast(typ,P.x,P.y,6*dmgScale(S.floor),z.theme.light,S.fieldStep++);
      S.fieldT=(k==='p'?5.4:k==='s'?6.9:10.8)*(S.rank>=8?.79:1);
    }
  }
  function trial(n) {
    return {hp:1+.042*n+.004*n*n, dmg:1+.045*n, speed:1+.012*n, heal:n>=6?.75:1};
  }
  function trialText(n){
    if(!n)return '通常攻略';
    const t=trial(n);
    return '敵HP ×'+t.hp.toFixed(2)+'・攻撃 ×'+t.dmg.toFixed(2)+'・移動 +'+Math.round(1.2*n)+'%'+
      (n>=3?'・地形攻撃': '')+(n>=5?'2種':'')+(n>=6?'・突破回復減':'')+(n>=8?'・予告頻度増':'')+(n>=10?'・増援'+(n>=15?4:2)+'体':'');
  }
  return {end,ranks,fields,zones,zone,area,phase,setup,progress,goal,subtitle,tick,cast,trial,trialText};
})();

// 踏破と試練は職業別。無限編の出発権はW100を倒した最終進化ごとに記録する。
const Journey = (() => {
  const {zones,end,ranks}=Descent;
  const amount=n=>n.toLocaleString('ja-JP')+' G';
  const kinds=['踏破','狩猟','封印'];
  let job='', planned=null, pendingPoint=1;
  function load(save) {
    const paths={};
    for(const c of CLASSES) {
      const old=save.journeys?.[c.id], stars=Array(zones.length*kinds.length).fill(0);
      let clearedThrough=0;
      for(let i=0;i<zones.length;i++) {
        const f=(i+1)*5;
        // 旧版の再開地点は直前のボスを倒した証としてのみ読み込む。
        if(Number.isInteger(old?.clearedThrough)) {
          if(f>old.clearedThrough)break;
        } else if(!old?.gates?.[f+1])break;
        clearedThrough=f;
        for(let j=0;j<kinds.length;j++){
          const key=i+zones.length*j, n=old.stars?.[key];
          if(Number.isInteger(n))stars[key]=clamp(n,0,ranks);
        }
      }
      // 旧版の無限編はW101始まり。版を職業ごとに残し、再読込で再び100を引かない。
      const offset=old?.endlessW1?0:end;
      const readWave=n=>Number.isSafeInteger(n)&&n>offset?n-offset:0;
      const best=save.best?.[c.id];
      const p=paths[c.id]={clearedThrough,stars,endless:[],legacy:[],records:{},endlessW1:true,
        record:readWave(old?.record),reached:readWave(old?.reached)};
      if(best?.floor>end){
        p.reached=Math.max(p.reached,best.floor-end);
        save.best[c.id]={floor:end,legacy:true};
      }
      p.reached=Math.max(p.reached,p.record);
      if(clearedThrough!==end)continue;
      const keys=EVOS[c.id].map(ev=>ev.id);
      // 職業全体の旧記録は進化先を特定できないので流用しない。
      for(const key of keys){
        const wave=readWave(old?.records?.[key]);
        if(wave&&wave<=p.record)p.records[key]=wave;
      }
      if(Array.isArray(old.endless)){
        p.endless=keys.filter(k=>old.endless.includes(k));
        if(Array.isArray(old.legacy))p.legacy=keys.filter(k=>old.legacy.includes(k)&&!p.endless.includes(k));
        continue;
      }
      // 旧版の踏破職のみ移行。候補は移行時点で最終段階まで到達済みの系統に固定する。
      const gate=old.gates?.[end+1];
      const previous=gate?.evoS===EVO_MAX && Number.isInteger(gate.evoI) && keys[gate.evoI];
      const reached=keys.filter(k=>save.evos?.[c.id]?.[k]===EVO_MAX);
      if(previous)p.endless=[previous];
      else if(reached.length===1)p.endless=reached;
      else p.legacy=reached;
    }
    save.journeys=paths;
    Abyss.load(save);
  }
  const path=id=>SAVE.journeys[id];
  // 総合順位と既存称号の境界は従来のまま。無限編の保存値はW1起点で独立させる。
  const overall=id=>path(id).reached?end+path(id).reached:Math.min(end,SAVE.best[id]?.floor||0);
  const waveLabel=wave=>wave>end?'無限W'+(wave-end).toLocaleString('ja-JP'):'W'+wave.toLocaleString('ja-JP');
  const highest=id=>path(id).clearedThrough+1;
  function endlessForm(id,key) {
    const p=path(id);
    return p?.clearedThrough===end && p.endless.includes(key)
      ? EVOS[id].find(ev=>ev.id===key) : null;
  }
  function claimLegacy(id,key) {
    const p=path(id);
    if(p?.clearedThrough!==end || !p.legacy.includes(key))return false;
    const updated={...p,legacy:[],endless:[...p.endless,key]};
    const next={...SAVE,journeys:{...SAVE.journeys,[id]:updated}};
    if(!writeSave(next,true))return false;
    SAVE=next;
    return true;
  }
  const cleared=(id,f)=>f+4<=path(id).clearedThrough;
  const stage=(id,f,k=0)=>path(id).stars[Descent.area(f)+k*zones.length]||0;
  const score=(id,f)=>kinds.reduce((sum,_,k)=>sum+stage(id,f,k),0);
  function plan(id,target) {
    if(!target)return null;
    const {floor,kind,rank}=target;
    if(!Number.isInteger(floor) || floor<1 || floor%5!==1 || !cleared(id,floor))return null;
    if(!Number.isInteger(kind) || !kinds[kind] || !Number.isInteger(rank) ||
       rank<1 || rank>Math.min(ranks,stage(id,floor,kind)+1))return null;
    return {floor,kind,rank};
  }
  function payout(f,n) {
    const base=30+Math.min(75,f)+(f%5===0?50:0);
    const coins=Math.round(base*(1+n*.035));
    const bonus=(Town.blessing.active?Town.blessing.gold:0)+(P?.up?.honor?.gold||0);
    return Math.round(coins*(100+bonus)/100);
  }
  function prize(f,n) { return n ? 80+10*n : 150+f*3; }
  function reward(boss) {
    const f=S.floor, id=P.cls.id, p=path(id);
    if(S.cleared>=f)return 0;
    S.cleared=f;
    if(typeof Voyage!=='undefined')Voyage.mark(boss);
    let first=0;
    if(S.festival){
      if(boss)Guild.crown();
    }else if(S.realm){
      const i=S.realm.gate;
      SAVE.abyss.best[i]=Math.max(SAVE.abyss.best[i],f);
    }else if(S.endless){
      const key=S.endless;
      if(f>(p.records[key]||0))S.endlessBest=true;
      p.records[key]=Math.max(p.records[key]||0,f);
      p.record=Math.max(p.record,f);
      p.reached=Math.max(p.reached,f);
    }else if(boss && f<=end) {
      if(S.rank) {
        if(S.rank>stage(id,f,S.kind)) {
          p.stars[Descent.area(f)+S.kind*zones.length]=S.rank;
          first=prize(f,S.rank);
        }
      } else if(f>p.clearedThrough) {
        first=prize(f,0);
        p.clearedThrough=f;
      }
      // 別の系統での再踏破も記録する。初回報酬の判定とは分ける。
      if(!S.trial && f===end && p.clearedThrough===end && P.evoS===EVO_MAX &&
         EVOS[id].includes(P.evo) && !p.endless.includes(P.evo.id)){
        p.endless.push(P.evo.id);
        p.legacy=p.legacy.filter(k=>k!==P.evo.id);
        S.newEndless=P.evo.id;
      }
    }
    const gain=payout(f,S.rank)+first;
    S.bounty+=gain;S.firstPrize+=first;SAVE.gold+=gain;
    if(!writeSave() && !S.saveWarning){
      toast('端末に保存できません。進行はこの画面でのみ有効です。');S.saveWarning=true;
    }
    return gain;
  }
  function atGate(){
    return !!(S.isBoss&&S.cleared===S.floor&&(S.rank||S.lastFind?.wave===S.floor||
      (S.realm?S.floor%15===0:!S.endless&&S.floor===end)));
  }
  // 一括開封や順番を入れ替えた場合も、踏破ボーナスはボス箱の分だけ。
  const bonusBox=()=>S.chestRound?.boxes.find(b=>b.returnGold)||S.chest;
  const returnBonus=()=>bonusBox()?.returnGold||0;
  function returnAtGate(){
    if(!atGate()||!['gate','paused'].includes(S.mode))return;
    const box=bonusBox();
    if(box?.returnGold){
      S.bounty+=box.returnGold;
      SAVE.gold+=box.returnGold;
      box.returnGold=0;
    }
    S.victory=true;
    onDeath(false);
  }
  function finishArea() {
    const found=S.lastFind?.wave===S.floor, waypoint=S.realm&&S.floor%15===0;
    const finale=!S.rank&&!S.realm&&!S.endless&&S.floor===end;
    if(!atGate())return false;
    S.mode='gate';KEYS.clear();JOY.on=false;
    const trial=!!S.rank;
    $('gateKicker').textContent=trial?S.theme.name+'　'+kinds[S.kind]+' '+S.rank:'WAVE 100　・　'+P.cls.name;
    $('gateTitle').textContent=trial?'試練達成':'深淵を踏破した';
    $('gateText').textContent=trial?'5ウェーブを生き抜いた。'+(S.rank===ranks?'この試練の全難度を制覇！':'次の難度に挑戦できます。'):
      '通常編の全100ウェーブを踏破しました。街へ帰還して報酬を受け取ります。';
    if(found||waypoint){
      $('gateKicker').textContent='WAVE '+S.floor+'　・　'+(S.realm?Abyss.label(S.realm):'無限編');
      $('gateTitle').textContent=found?'手がかりを確保':S.theme.name+'を突破';
      $('gateText').textContent=found?'「'+Abyss.key(S.lastFind.id)+'」を確保しました。探索を続けても失いません。帰還後、深淵の門で使えます。':
        S.floor<Abyss.clueStart&&S.floor+15>=Abyss.clueStart?
          'W'+Abyss.clueStart+'から一部の精鋭が手がかりを落とします。次の守護者を倒して確保しましょう（最短W'+Abyss.guardianWave(Abyss.clueStart)+'）。':
          'この先も探索を続けられます。さらに奥へ進みますか？';
    }
    if(finale && S.newEndless){
      $('gateText').textContent+='\n「'+evoName(P.evo,EVO_MAX)+'」の無限編を解放！\n職業選択からW1・Lv.1で挑戦できます。';
    }
    $('gateGem').innerHTML=found?Abyss.icon(S.lastFind.id):'';
    if(S.saveWarning)$('gateText').textContent+=' 端末への保存に失敗しました。';
    const plan=returnPlan();
    $('gatePrize').textContent='帰還時の合計　+'+amount(plan.total)+
      '\n装備換金 '+amount(plan.sale)+' ・ 未開封 '+plan.boxes+'箱'+
      (plan.bonus?'\n踏破ボーナス '+amount(plan.bonus)+' 込み':'')+
      (S.smithLoot?'\n'+Forge.earned(S.smithLoot):'')+(S.carried&&Object.keys(S.carried).length?'\n鍛冶装備は持ち帰ります':'');
    $('gateNext').hidden=finale||trial&&S.rank===ranks;
    $('gateNext').textContent=finale?'':trial?'W1から難度 '+(S.rank+1)+' に挑む':'探索を続ける ・ W'+(S.floor+1);
    $('gateReturn').className=$('gateNext').hidden?'btn primary':'btn';
    $('gateDialog').showModal();
    return true;
  }
  function sync(id,reset=false) {
    if(reset||(job!==id&&!Abyss.destination(planned)))planned=null;
    job=id;
    const split=!planned && highest(job)>end;
    $('openEndless').hidden=!split;
    $('btnGo').innerHTML=split?'通常編<small>W1から</small>':CLS[job].name+'で挑む';
    $('mapCaption').textContent=split?'記録・試練':!planned?'W1から開始':Abyss.destination(planned)?Abyss.label(planned):planned.floor===1?'W1から試練':'W1→W'+planned.floor+'試練';
  }
  function selectPoint(f) {
    pendingPoint=f;
    const node=$('routeList').querySelector('[data-floor="'+f+'"]');
    for(const b of $('routeList').children)b.setAttribute('aria-pressed',b===node);
    const ok=cleared(job,f);
    $('trialOpts').hidden=!ok;
    $('trialKind').innerHTML='<option value="-1">通常攻略</option>'+kinds.map((label,k)=>
      `<option value="${k}">${label} ${stage(job,f,k)}/${ranks}</option>`).join('');
    const selected=planned?.floor===f?planned:null;
    $('trialKind').value=selected?String(selected.kind):'-1';
    levels(selected?.rank);
  }
  function levels(selected=0) {
    const k=Number($('trialKind').value), done=k<0?0:stage(job,pendingPoint,k);
    $('trialLevel').hidden=k<0;
    $('trialLevel').innerHTML=k<0?'<option value="0">通常</option>':
      Array.from({length:Math.min(ranks,done+1)},(_,i)=>`<option value="${i+1}">難度 ${i+1} ${i<done?'✓':'初挑戦'}</option>`).join('');
    if(k>=0)$('trialLevel').value=String(selected||Math.min(ranks,done+1));
    describe();
  }
  function describe() {
    const n=Number($('trialLevel').value), f=pendingPoint, k=Number($('trialKind').value);
    $('trialHint').textContent=f>end?'踏破済みの進化先を選び、W1・Lv.1から育成。無限編の最高突破 '+(path(job).record?'W'+path(job).record:'—'):
      n?'W1から進み、W'+f+'〜'+(f+4)+'で試練に挑戦。'+['5戦を突破','精鋭を狙う','光る陣に入る'][k]+' ・ '+Descent.trialText(n)+' ・ 突破G +'+Number((n*3.5).toFixed(1))+'%':
      '通常編はW1・Lv.1から初期装備で出発します。';
    if(f<=end) {
      const bonus=n?n>stage(job,f,k):!cleared(job,f);
      const pay=Array.from({length:5},(_,i)=>payout(f+i,n)).reduce((a,b)=>a+b,0);
      $('trialHint').textContent+='\n5戦で '+amount(pay)+(bonus?' ＋ 初回 '+amount(prize(f+4,n)):'');
    }
    if(Town.blessing.active)$('trialHint').textContent+='　'+Town.blessing.name+'で突破G +'+Town.blessing.gold+'%'+(f<=end?'（反映済み）':'');
    $('applyRoute').textContent=f>end?'無限編の進化先を選ぶ':n?'W'+f+'〜'+(f+4)+'の試練を設定':planned?'通常攻略に戻す':'地図を閉じる';
  }
  function openMap(){
    const last=highest(job), count=path(job).stars.reduce((a,b)=>a+b,0);
    $('routeTitle').textContent=CLS[job].name+'の攻略地図';
    const all=CLASSES.reduce((sum,c)=>sum+path(c.id).stars.reduce((a,b)=>a+b,0),0);
    const limit=ranks*zones.length*kinds.length;
    const title=count===limit?'星環の覇者':count>=600?'深淵の征服者':count>=200?'試練の達人':count>=50?'試練の騎士':last>end?'深淵の踏破者':'探索者';
    const line=(label,n,max)=>'<div><span>'+label+'</span><b>'+n.toLocaleString('ja-JP')+' / '+max.toLocaleString('ja-JP')+'</b></div>';
    $('routeProgress').innerHTML='<strong>'+title+'</strong>'+line('踏破',last-1,end)+
      line('この職業の試練',count,limit)+line('全職業の試練',all,CLASSES.length*limit);
    $('routeList').innerHTML=[...zones,null].map((z,i)=>{
      const f=1+i*5, locked=f>last, done=f<last;
      const name=z?z.name:'無限編';
      const boss=z?BOSS_TIERS[i].map(k=>BOSS_BY_ID[k].name):[];
      const note=z?(boss.length>1?'守護者3種':boss[0])+' ・ '+(i<2?ENEMIES[z.lead].name:Descent.fields[z.field]):locked?'最終進化ごとにW100踏破で解放':'W1・Lv.1から出発';
      return `<button data-floor="${f}" type="button" style="--mark:${z?.theme.light||'#f8cc77'}" ${locked?'disabled':''}>
        <span>${z?'W'+f+'–'+(f+4):'W1〜∞'}</span><span><b>${name}</b><small>${note}</small></span>
        <em>${locked?'未開放':done?'✓ '+score(job,f)+'/'+(ranks*kinds.length):z?'未踏破':path(job).endless.length+'/3'}</em></button>`;
    }).join('');
    selectPoint(planned?.floor||1);
    $('routeMap').showModal();
    $('routeList').querySelector('[aria-pressed=true]').scrollIntoView({block:'center'});
  }
  function init(){
    $('openMap').onclick=openMap;
    $('closeMap').onclick=()=>$('routeMap').close();
    $('routeList').onclick=e=>{
      const b=e.target.closest('button[data-floor]');
      if(b&&!b.disabled)selectPoint(Number(b.dataset.floor));
    };
    $('trialKind').onchange=()=>levels();
    $('trialLevel').onchange=describe;
    $('applyRoute').onclick=()=>{
      if(pendingPoint===end+1){
        $('routeMap').close();
        openEndless(job);
        return;
      }
      planned=plan(job,{floor:pendingPoint,kind:Number($('trialKind').value),rank:Number($('trialLevel').value)});
      sync(job);
      $('routeMap').close();
    };
    $('gateDialog').addEventListener('cancel',e=>e.preventDefault());
    $('gateNext').onclick=()=>{
      if(S.mode!=='gate' || S.cleared!==S.floor || S.rank>=ranks || $('gateNext').hidden)return;
      $('gateDialog').close();
      if(S.rank) {
        const id=P.cls.id;
        const {gold}=grantMastery(SAVE,id,S.gain);
        const sale=Training.settle(false);
        // 次の試練の初期状態と精算を一緒に保存し、復帰時の二重精算を防ぐ。
        startGame(id,{...S.trial,rank:S.rank+1},S.carried||{});
        if(sale.total)toast('前の試練の装備　+'+amount(sale.total),'#f5ce78');
        if(gold)toast('熟練度報酬　+'+amount(gold),'#f5ce78');
      } else {
        S.mode='play';
        const next=()=>beginWave(S.floor+1);
        if(typeof Adventure!=='undefined')Adventure.transaction(next);else next();
      }
    };
    $('gateReturn').onclick=()=>{
      if(S.mode!=='gate')return;
      $('gateDialog').close();
      returnAtGate();
    };
  }
  return {load,init,plan,reward,finishArea,atGate,returnBonus,returnAtGate,payout,prize,sync,highest,overall,waveLabel,endlessForm,claimLegacy,
    chooseRealm:target=>{planned=Abyss.destination(target);sync(selCls);},
    launch:()=>startGame(selCls,planned)};
})();
