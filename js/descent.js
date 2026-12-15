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
  const area=F=>Math.floor((F-1)/5);
  function zone(F) {
    const i=area(F), j=i%zones.length;
    if (F<=end) return zones[j];
    const a=zones[(7*j+3*Math.floor(i/zones.length))%zones.length];
    const b=zones[(j*3+Math.floor(i/zones.length))%zones.length];
    return {...a,lead:b.lead,wing:b.wing,order:b.order,field:zones[(j+Math.floor(i/20))%20].field};
  }
  const labels={n:'討伐',r:'大群',h:'精鋭狩り',s:'生存',p:'包囲',b:'ボス'};
  function phase(F) {
    const z=zone(F), k=F%5===0?'b':z.order[(F-1)%5];
    const scale=Math.min(1,Math.max(0,(F-5)/35));
    const quota=k==='s'?Math.min(48,28+Math.floor(F/5)):
      k==='h'?Math.min(12,4+Math.floor(F/10)):
      k==='b'?Math.min(65,15+F*2):
      Math.min(26+F*6,105+Math.floor(scale*40))+(k==='r'?25:0);
    return {k,z,quota,label:labels[k]};
  }
  function setup(F) {
    const p=S.phase=phase(F);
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
    return z.name+' ・ '+rule;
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

// 再開地点は通過した職業ごとの「次の区域の開始時」。一時バフやかばん、取得済みの報酬は複製しない。
const Journey = (() => {
  const {zones,end,ranks}=Descent, copy=o=>JSON.parse(JSON.stringify(o));
  const amount=n=>n.toLocaleString('ja-JP')+' G';
  const kinds=['踏破','狩猟','封印'];
  let choice=1, job='', rank=0, kind=0, pendingPoint=1;
  function load(save) {
    const paths={};
    for(const c of CLASSES) {
      const path=save.journeys?.[c.id], gates={}, stars=[];
      for(let i=0;i<zones.length;i++) {
        const f=(i+1)*5+1, p=path?.gates?.[f];
        if(p && Number.isSafeInteger(p.lv) && p.lv>0 && p.gear?.length===3 && Array.isArray(p.subs) &&
           p.subs.every(s=>SUBS[s.id] && s.lv>0 && s.lv<=SUB_LV_MAX) && p.gear.every((it,j)=>it?.slot===['weapon','armor','acc'][j] && Array.isArray(it.mods)))gates[f]=p;
        else break;
        for(let j=0;j<kinds.length;j++){
          const key=i+zones.length*j, n=path?.stars?.[key];
          stars[key]=Number.isInteger(n)?clamp(n,0,ranks):0;
        }
      }
      paths[c.id]={gates,stars,record:Number.isSafeInteger(path?.record)?Math.max(0,path.record):0};
    }
    save.journeys=paths;
  }
  const path=id=>SAVE.journeys[id];
  const highest=id=>Object.keys(path(id).gates).length*5+1;
  const cleared=(id,f)=>!!path(id).gates[f+5];
  const stage=(id,f,k=0)=>path(id).stars[Descent.area(f)+k*zones.length]||0;
  const score=(id,f)=>kinds.reduce((sum,_,k)=>sum+stage(id,f,k),0);
  function unlock(id,f,n,k=0) {
    return Number.isInteger(f) && f>=1 && f<=end+1 && f%5===1 && (f===1 || !!path(id).gates[f]) &&
      Number.isInteger(k) && !!kinds[k] && Number.isInteger(n) && n>=0 && (!n || (cleared(id,f) && n<=Math.min(ranks,stage(id,f,k)+1)));
  }
  function restore(f,n,k=0) {
    const id=P.cls.id;
    if(!unlock(id,f,n,k))return;
    S.kind=n?k:0;
    S.start=f;S.rank=n;
    if(f===1)return;
    const p=copy(path(id).gates[f]);
    P.lv=p.lv;P.xp=p.xp;P.need=xpNeed(P.lv);S.pending=p.pending||0;
    [P.weapon,P.armor,P.acc]=p.gear;
    for(const it of p.gear){it.uid=++UID;it.inherited=true;}
    P.upN=p.upN;
    // 過去の育成値のコピーは使わず、現在の永続強化に冒険中の選択分だけを足す。
    for(const u of UPGRADES)for(let i=0;i<Math.min(u.max,p.upN[u.id]||0);i++)u.f(P);
    P.subs=[];
    for(const s of p.subs)for(let i=0;i<s.lv;i++)addSub(s.id);
    P.evoLast=p.evoLast;
    if(p.evoS && EVOS[id][p.evoI]) {
      P.evoI=p.evoI;P.evoS=p.evoS;P.evo=EVOS[id][p.evoI];
      if(P.evo.gain && !P.aff.includes(P.evo.dt))P.aff.push(P.evo.dt);
      buildTraits();
    }
    recalc(); P.hp=P.st.maxHp; Allies.levelUp();
  }
  function snapshot() {
    path(P.cls.id).gates[S.floor+1]=copy({
      lv:P.lv,xp:P.xp,pending:S.pending,upN:P.upN,subs:P.subs.map(({id,lv})=>({id,lv})),
      gear:[P.weapon,P.armor,P.acc],evoLast:P.evoLast,evoI:P.evoI,evoS:P.evoS
    });
  }
  function payout(f,n) {
    const base=30+Math.min(75,f)+(f%5===0?50:0);
    return Math.round(base*(1+n*.035));
  }
  function prize(f,n) { return n ? 80+10*n : 150+f*3; }
  function reward(boss) {
    const f=S.floor, id=P.cls.id, p=path(id);
    if(S.cleared>=f)return 0;
    S.cleared=f;
    let first=0;
    if(boss && f<=end) {
      if(S.rank) {
        if(S.rank>stage(id,S.start,S.kind)) {
          p.stars[Descent.area(f)+S.kind*zones.length]=S.rank;
          first=prize(f,S.rank);
        }
      } else {
        if(!p.gates[f+1])first=prize(f,0);
        snapshot();
      }
    }
    if(f>end)p.record=Math.max(p.record,f);
    const gain=payout(f,S.rank)+first;
    S.bounty+=gain;S.firstPrize+=first;SAVE.gold+=gain;
    if(!writeSave() && !S.saveWarning){
      toast('端末に保存できません。進行はこの画面でのみ有効です。');S.saveWarning=true;
    }
    return gain;
  }
  function finishArea() {
    if(!S.rank) {
      // ボス撃破直後の保存を、回収・レベルアップが終わった状態で更新する。
      snapshot(); writeSave();
      if(S.floor<end){toast('W'+(S.floor+1)+' から再開できます','#8be8cd');return false;}
    }
    S.mode='gate';KEYS.clear();JOY.on=false;
    const trial=!!S.rank;
    $('gateKicker').textContent=trial?S.theme.name+'　'+kinds[S.kind]+' '+S.rank:'WAVE 100　・　'+P.cls.name;
    $('gateTitle').textContent=trial?'試練達成':'深淵を踏破した';
    $('gateText').textContent=trial?'5ウェーブを生き抜いた。'+(S.rank===ranks?'この試練の全難度を制覇！':'次の難度に挑戦できます。'):
      '深淵の主を倒し、星環の先へ続く道が開いた。W101からは終わりのない戦いが始まります。';
    $('gatePrize').textContent='突破報酬　+'+amount(S.bounty)+(trial?'　装備 '+Training.estimate():'');
    $('gateNext').hidden=trial&&S.rank===ranks;
    $('gateNext').textContent=trial?'次の試練へ ・ '+(S.rank+1):'無限モードへ ・ W101';
    $('gateDialog').showModal();
    return true;
  }
  function sync(id,reset=false) {
    if(job!==id||reset||!unlock(id,choice,rank,kind)){job=id;choice=highest(id);rank=0;kind=0;}
    $('mapCaption').textContent=choice>end?'無限 ・ W101':(rank?kinds[kind]+rank+'・':'')+'W'+choice+' から';
  }
  function selectPoint(f) {
    pendingPoint=f;
    const node=$('routeList').querySelector('[data-floor="'+f+'"]');
    for(const b of $('routeList').children)b.setAttribute('aria-pressed',b===node);
    const ok=cleared(job,f);
    $('trialOpts').hidden=!ok;
    $('trialKind').innerHTML='<option value="-1">通常攻略</option>'+kinds.map((label,k)=>
      `<option value="${k}">${label} ${stage(job,f,k)}/${ranks}</option>`).join('');
    $('trialKind').value=choice===f&&rank?String(kind):'-1';
    levels(choice===f?rank:0);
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
    $('trialHint').textContent=f>end?'敵と地形の組み合わせが変わります。最高突破 '+(path(job).record||'—'):
      n?['5戦を突破','精鋭を狙う','光る陣に入る'][k]+' ・ '+Descent.trialText(n)+' ・ 突破G +'+Number((n*3.5).toFixed(1))+'%':
      (f===1?'初期装備で出発':('保存時のLv.'+path(job).gates[f].lv+'・装備・進化を引き継ぎます'))+'。5戦ごとに再開地点を保存。';
    if(f<=end) {
      const bonus=n?n>stage(job,f,k):!cleared(job,f);
      const pay=Array.from({length:5},(_,i)=>payout(f+i,n)).reduce((a,b)=>a+b,0);
      $('trialHint').textContent+='　5戦で '+amount(pay)+(bonus?' ＋ 初回 '+amount(prize(f+4,n)):'');
    }
    $('applyRoute').textContent=(f>end?'無限':(n?kinds[k]+' '+n:Descent.zone(f).name))+' ・ W'+f+' を選択';
  }
  function openMap(){
    const last=highest(job), count=path(job).stars.reduce((a,b)=>a+b,0);
    $('routeTitle').textContent=CLS[job].name+'の攻略地図';
    const all=CLASSES.reduce((sum,c)=>sum+path(c.id).stars.reduce((a,b)=>a+b,0),0);
    const limit=ranks*zones.length*kinds.length;
    const title=count===limit?'星環の覇者':count>=600?'深淵の征服者':count>=200?'試練の達人':count>=50?'試練の騎士':last>end?'深淵の踏破者':'探索者';
    $('routeProgress').innerHTML=`<div>踏破 ${last-1} / 100　・　試練 ${count} / ${limit}</div><small>${title}　・　全職業の試練 ${all.toLocaleString('ja-JP')} / ${(CLASSES.length*limit).toLocaleString('ja-JP')}</small>`;
    $('routeList').innerHTML=[...zones,null].map((z,i)=>{
      const f=1+i*5, locked=f>last, done=f<last;
      const name=z?z.name:'無限モード';
      const boss=z?BOSS_TIERS[i].map(k=>BOSS_BY_ID[k].name):[];
      const note=z?(boss.length>1?'守護者3種':boss[0])+' ・ '+(i<2?ENEMIES[z.lead].name:Descent.fields[z.field]):'記録に挑戦';
      return `<button data-floor="${f}" type="button" style="--mark:${z?.theme.light||'#f8cc77'}" ${locked?'disabled':''}>
        <span>${z?'W'+f+'–'+(f+4):'W101〜'}</span><span><b>${name}</b><small>${note}</small></span>
        <em>${locked?'未開放':done?'✓ '+score(job,f)+'/'+(ranks*kinds.length):'挑戦可'}</em></button>`;
    }).join('');
    selectPoint(choice);
    $('routeMap').showModal();
    $('routeList').querySelector('[aria-pressed=true]').scrollIntoView({block:'center'});
  }
  function retry() {
    if(S.rank)return {f:S.start,n:S.rank,k:S.kind};
    return {f:Math.min(end+1,1+Math.floor((S.floor-1)/5)*5+(S.cleared===S.floor&&S.isBoss?5:0)),n:0};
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
      kind=Math.max(0,Number($('trialKind').value));choice=pendingPoint;rank=Number($('trialLevel').value);sync(job);$('routeMap').close();
    };
    $('gateDialog').addEventListener('cancel',e=>e.preventDefault());
    $('gateNext').onclick=()=>{
      if(S.mode!=='gate')return;
      $('gateDialog').close();
      if(S.rank) {
        const id=P.cls.id;
        SAVE.mastery[id]=(SAVE.mastery[id]||0)+S.gain;
        const sale=Training.settle(false);
        writeSave();startGame(id,S.start,S.rank+1,S.kind);
        if(sale.total)toast('前の試練の装備　+'+amount(sale.total),'#f5ce78');
      } else {S.mode='play';beginWave(end+1);}
    };
    $('gateReturn').onclick=()=>{
      if(S.mode!=='gate')return;
      $('gateDialog').close();S.victory=true;onDeath(false);
    };
  }
  return {load,init,restore,reward,finishArea,payout,prize,sync,retry,highest,unlock,
    launch:()=>startGame(selCls,choice,rank,kind)};
})();
