// 終わりなき深淵。手がかりは次のボスを討つまで冒険中の一時データにのみ置く。
const Abyss=(()=>{
  const clueChance=.01;
  const carriers=['darkmage','golem','fiend'];
  const isClueCarrier=e=>e.elite&&carriers.includes(e.id);
  const clueStart=21;
  const isClueWave=f=>!!(S.endless||S.realm)&&f>=clueStart;
  const guardianWave=f=>Math.ceil(f/5)*5;
  const dropRule='無限編・深淵の門の<b>W'+clueStart+'以降</b>、ボス出現前に'+carriers.map(id=>ENEMIES[id].name).join('・')+
    'の精鋭を倒すと、1体につき<b>'+(clueChance*100)+'%</b>で入手。魔物が活発化し、次の守護者を倒すと確保できます。';
  const gates=[
    {name:'水没聖堂',key:'潮騒の雫',color:'#83f6ee',wall:'#185265',hue:0,
      note:'水路を横切る三連の潮波。波の進む向きと逆に抜けよう。',
      rooms:[
        ['沈んだ礼拝堂',8,'slime','ghost','nrhs','slimequeen'],
        ['氷鏡の水路',15,'ghost','wisp','shrp','frostwyrm'],
        ['静寂の鐘楼',13,'golem','darkmage','phrs','warden9']
      ]},
    {name:'灰燼の炉心',key:'不死鳥の羽根',color:'#ffb46a',wall:'#672b23',hue:224,
      note:'足元から火柱が連鎖する。最初の炎を避けたら左右の余波に注意。',
      rooms:[
        ['灰かぶりの坑道',2,'goblin','wisp','rnph','goblinking'],
        ['熔鉄の大橋',7,'wisp','orc','prhs','flamebeast'],
        ['不死鳥の火床',14,'fiend','golem','srph','warden8']
      ]},
    {name:'星葬の天球',key:'欠けた星冠',color:'#d1acff',wall:'#432e66',hue:104,
      note:'星が輪を描いて降り注ぐ。星の欠けた方角を見つけて外へ逃れよう。',
      rooms:[
        ['星屑の回廊',12,'bat','skeleton','nphr','skelking'],
        ['月蝕の観測所',16,'darkmage','ghost','hsrp','abysseye'],
        ['天の墓標',18,'fiend','darkmage','rpsh','warden17']
      ]}
  ];
  // gates と同じ順序。通常のウェーブ抽選には参加しない。
  const guardians=[
    {id:'tidewyrm',name:'潮喰らいの海竜',c:'#4feade',hp:3400,spd:66,weak:['thunder','pierce'],resist:['ice'],
      pat:['hunt','wall','fan','hunt','leap'],skill:'逆巻く海嘯',hint:'波の切れ目へ'},
    {id:'pyrebird',name:'紅蓮の不死鳥',c:'#ff8946',hp:3500,spd:79,weak:['ice','pierce'],resist:['fire'],
      pat:['hunt','trail','meteor','hunt','ring'],skill:'焔翼の羽雨',hint:'翼の外へ'},
    {id:'starregent',name:'砕星の王',c:'#c39aff',hp:3650,spd:64,weak:['holy','blunt'],resist:['dark'],
      pat:['hunt','blink','charge','hunt','lines'],skill:'星断ちの剣',hint:'斬撃の隙間へ'}
  ].map((b,guardian)=>({...b,guardian,title:gates[guardian].name+'の守護者',tier:20,r:46,dmg:16,xp:1150}));
  const guardianFor=f=>S.clue?.target===f?guardians[S.clue.id]:null;
  const escorts=[
    {id:'reefdrake',name:'潮牙の幼竜',skill:'予告線に沿って突進',hp:45,spd:102},
    {id:'emberwing',name:'焔羽の雛',skill:'狙いを定めて火球を放つ',hp:36,spd:116},
    {id:'starsentry',name:'星槍の近衛',skill:'直線上を星の槍で貫く',hp:58,spd:86}
  ].map((d,escort)=>{
    const {c,weak,resist}=guardians[escort];
    return {...d,escort,c,weak,resist,from:105,r:20,dmg:5,xp:6,w:0};
  });
  // 壁際でも2体を離し、プレイヤーと重ならない位置から追跡を始める。
  function escortSpawn(boss,side){
    const x=clamp(boss.x,153,ROOM-153)+side*118;
    const y=clamp(boss.y+(boss.y>P.y?-30:30),36,ROOM-36);
    if(d2(x,y,P.x,P.y)>=130*130)return {x,y};
    return {x,y:P.y+(P.y<ROOM/2?146:-146)};
  }
  // 固有技による増援も、召喚時点の守護者の怒り状態を引き継ぐ。
  function summonEscorts(boss,positions){
    const def=escorts[boss.def.guardian];
    for(const [i,pos] of positions.entries()){
      const m=spawnEnemy(def.id,{pos,elite:false});
      m.minion=true;m.st='chase';m.rage=boss.rage;m.shootT=.8+i*.45;
      S.fx.push({k:'seal',x:m.x,y:m.y+16,c:m.rage?'#ff5940':def.c,R:42,t:0,dur:.6});
    }
  }
  const rageCount=5;
  // 怒りに移行した瞬間だけ。生存中の取り巻きのHPや予告中の技はそのまま。
  function enrage(boss){
    for(const m of S.enemies){
      if(!m.dead&&m.def.escort===boss.def.guardian)m.rage=true;
    }
    // 片側に弧を描いて呼び、背後に退路を残す。壁際では隊列を室内に寄せる。
    const dir=P.y<340?1:P.y>ROOM-340?-1:boss.y>P.y?1:-1;
    const center=clamp(P.x,198,ROOM-198);
    const positions=Array.from({length:rageCount},(_,i)=>{
      const slot=i-2,x=center+80*slot;
      let y=P.y+dir*(226-17*slot*slot);
      if(d2(x,y,boss.x,boss.y)<76**2)y=P.y+dir*(Math.abs(boss.y-P.y)<216?296:136);
      return {x,y};
    });
    summonEscorts(boss,positions);
    // 同じ瞬間に次の固有技の2体まで現れないよう、召喚の間を空ける。
    boss.pi=0;
    boss.patT=Math.max(boss.patT,1.6);
    boss.rallyUntil=S.t+1.8;
  }
  // 接近するまでは通常の近接敵と同じ追跡。技を使い終えたら再び追う。
  function escortAI(e,dt,dx,dy,sp,dd){
    const kind=e.def.escort;
    if(e.st==='charge'){
      e.x+=e.cvx*dt;e.y+=e.cvy*dt;
      if((e.stT-=dt)<=0)e.st='chase';
      return;
    }else if(e.st==='tele'||e.st==='aim'){
      if((e.stT-=dt)>0)return;
      if(kind===0){e.st='charge';e.stT=.6;}
      else{
        if(kind===1){
          eshoot(e.x,e.y,e.ax,e.ay,178,e.dmg,e.def.c,8).escort=true;
        }
        e.st='chase';e.attackUntil=S.t+.32;
      }
      return;
    }else if((e.shootT-=dt*(e.rage?RAGE_RATE:1))<=0&&dd>1&&dd<=135){
      e.shootT=3.8;e.stT=.9;
      if(kind===0){
        e.st='tele';e.cvx=dx*480;e.cvy=dy*480;
      }else{
        e.st='aim';e.ax=dx;e.ay=dy;
        if(kind===2)addHz({k:'line',x:e.x,y:e.y,x2:e.x+dx*390,y2:e.y+dy*390,
          c:e.def.c,w:24,delay:.9,dmg:e.dmg,escort:e});
      }
      return;
    }
    e.x+=dx*sp*dt;e.y+=dy*sp*dt;
  }
  // 通常のボスと違い最初から足元を狙うため、初撃の前に画面内に姿を見せる。
  function arrival(){
    const gap=clamp(S.viewH*.26,214,265);
    return {x:P.x+(P.x<ROOM/2?65:-65),y:P.y+(P.y+gap+55<ROOM?gap:-gap)};
  }
  // 予告時点の位置に固定する。怒り状態でも予告は短くしない。
  function cast(e){
    const {c,guardian}=e.def, x=P.x,y=P.y,dmg=e.dmg*1.1;
    summonEscorts(e,[escortSpawn(e,-1),escortSpawn(e,1)]);
    const circle=(dx,dy,r,delay)=>addHz({k:'circle',x:x+dx,y:y+dy,r,delay,dmg,c,guardian});
    e.st='still';e.stT=1.65;e.patT=2.4;
    e.hintUntil=S.t+2.4;
    if(guardian===0){
      // 一列ずつ逆方向に切れ目を移す。中央の列は足元まで届く。
      const side=x<ROOM/2?1:-1;
      for(let row=0;row<(e.rage?3:2);row++){
        const gap=row%2?side:0;
        for(let i=-3;i<=3;i++)if(i!==gap)circle(i*90,(row-1)*102,48,1.3+.52*row);
      }
    }else if(guardian===1){
      const dir=e.y<y?1:-1;
      circle(0,0,68,1.3);
      for(const side of [-1,1])for(let j=1;j<=3;j++){
        circle(side*80*j,-dir*(j*72-j*j*10),50,1.3+.2*j);
      }
      if(e.rage)circle(0,dir*128,64,2.15);
    }else{
      for(const angle of e.rage?[1,3,0,2]:[1,3]){
        const a=Math.PI/4*angle,u=520*Math.cos(a),v=520*Math.sin(a);
        addHz({k:'line',x:x-u,y:y-v,x2:x+u,y2:y+v,w:52,delay:angle%2?1.4:2.15,dmg,c,guardian});
      }
    }
  }
  const natural=n=>Number.isSafeInteger(n)&&n>0?n:0;
  // 入手順は3種の巡回。総確保数から各種の累計を復元し、門の深度だけ消費済みとする。
  const total=(n,i)=>Math.floor(n/gates.length)+Number(i<n%gates.length);
  function load(save){
    const raw=save.abyss, secured=natural(raw?.secured);
    const opened=gates.map((_,i)=>Math.min(total(secured,i),natural(raw?.opened?.[i])));
    save.abyss={secured,opened,best:opened.map((d,i)=>d?natural(raw?.best?.[i]):0)};
  }
  const stock=i=>total(SAVE.abyss.secured,i)-SAVE.abyss.opened[i];
  const nextClue=()=>SAVE.abyss.secured%gates.length;
  const valid=i=>Number.isInteger(i)&&i>=0&&i<gates.length;
  function unlock(i){
    if(!valid(i)||stock(i)<1)return false;
    const opened=SAVE.abyss.opened.slice();
    opened[i]++;
    const next={...SAVE,abyss:{...SAVE.abyss,opened}};
    if(!writeSave(next,true))return false;
    SAVE=next;
    return true;
  }
  function destination(target){
    if(!valid(target?.gate)||!natural(target.depth)||target.depth>SAVE.abyss.opened[target.gate])return null;
    return {gate:target.gate,depth:target.depth};
  }
  const label=r=>gates[r.gate].name+'・第'+r.depth+'層';
  function kill(e){
    if(e.def?.escort===2)S.hz=S.hz.filter(h=>h.escort!==e);
    if(S.mode!=='play'||S.breakT>0)return;
    if(!isClueWave(S.floor))return;
    if(e.boss){
      if(!S.clue||e!==S.boss||e.def!==guardianFor(S.floor))return;
      // 直後の clearWave → Journey.reward で突破報酬と一緒に保存。
      SAVE.abyss.secured++;
      S.finds=(S.finds||0)+1;
      S.lastFind={id:S.clue.id,wave:S.floor};
      S.clue=null;
    }else if(!e.minion&&!S.bossSpawned&&!S.clue&&isClueCarrier(e)&&Math.random()<clueChance){
      const id=nextClue(), g=gates[id], target=guardianWave(S.floor);
      S.clue={id,target};
      // 取得したフレームから被弾を止め、同時に発生したレベルアップは説明の後に表示する。
      S.mode='clue';KEYS.clear();JOY.on=false;S.flash=0;
      S.spawnT=Math.min(S.spawnT,.3);
      burst(e.x,e.y,g.color,24);
      S.fx.push({k:'ring',x:P.x,y:P.y,R:184,c:g.color,dur:.8,t:0});
      sfx('seal');
    }
  }
  function zone(f){
    const {gate,depth}=S.realm, g=gates[gate];
    const [name,index,lead,wing,order,boss]=g.rooms[Descent.area(f)%g.rooms.length];
    const base=Descent.zones[index];
    const theme={...base.theme,name,wall:g.wall,wallTop:g.wall,light:g.color,mark:gate};
    const shift=(depth-1)%4;
    return {...base,name,lead,wing,boss,theme,order:order.slice(shift)+order.slice(0,shift)};
  }
  // 深度が上がっても攻撃の予告時間は短縮しない。
  function field(dt){
    if((S.fieldT-=dt)>0)return;
    const {gate,depth}=S.realm, c=gates[gate].color, x=P.x,y=P.y;
    const dmg=5*dmgScale(S.floor), a=S.fieldStep++*2.399;
    const point=(dir,dist,r,delay)=>addHz({k:'circle',x:x+Math.cos(dir)*dist,y:y+Math.sin(dir)*dist,r,delay,dmg,c});
    if(gate===0){
      const u=Math.cos(a),v=Math.sin(a);
      for(let i=-1;i<=1;i++){
        const ox=x-i*114*v,oy=y+i*114*u;
        addHz({k:'line',x:ox-440*u,y:oy-440*v,x2:ox+440*u,y2:oy+440*v,w:46,delay:1.7+.36*i,dmg,c});
      }
    }else if(gate===1){
      point(a,0,66,1.4);
      for(const side of [-1,1])for(let n=1;n<=2;n++)point(a,side*n*88,54,1.4+.32*n);
    }else{
      point(a,0,56,1.4);
      for(let i=1;i<7;i++)point(a+i*TAU/7,130,49,2.05);
    }
    S.fieldT=(S.boss?13:10)-Math.min(3,(depth-1)*.35);
  }
  // 抽選開始直前か、門を手動で開いたときにだけ3種を読み込む。
  let atlas;
  function prepare(){
    if(atlas)return;
    atlas=Art.image('abyss-clues','png');
    atlas.onload=()=>document.documentElement.style.setProperty('--clue-atlas','url("'+atlas.src+'")');
  }
  function icon(i){
    return '<span class="clue-gem" aria-hidden="true" style="background-position:'+i*50+'% center;color:'+gates[i].color+'"></span>';
  }
  function explain(){
    const dialog=$('clueDialog');
    if(dialog.open)return;
    const {id,target}=S.clue, gate=gates[id];
    $('banner').classList.remove('show');
    $('clueJewel').innerHTML=icon(id);
    $('clueName').textContent=gate.key;
    $('clueUse').innerHTML='持ち帰ると<span>「'+gate.name+'」</span>の'+(SAVE.abyss.opened[id]?'さらに深い層':'門')+'を開けます。';
    Art.sheet('guardians');
    Art.sheet('escorts');
    $('clueGoal').textContent='W'+target+'　'+guardians[id].name+'を討て';
    dialog.showModal();
  }
  function hud(hint,rage,rally){
    const el=$('clueHUD');
    el.hidden=!S.clue;
    if(!S.clue)return;
    const b=guardians[S.clue.id];
    const status=hint?'<b style="color:'+b.c+'">'+b.skill+'</b> '+b.hint+(rally?' <b>＋'+rageCount+'体</b>':''):
      rally?'<b>守護者激昂</b> 取り巻き＋'+rageCount+'体':
      S.boss?.def===b?'<b>'+(rage?'守護者激昂':'魔物活発化')+'</b> 討伐で手がかりを確保':
      '<b>'+(rage?'守護者激昂':'魔物活発化')+'</b> W'+S.clue.target+'・'+b.name;
    el.innerHTML=icon(S.clue.id)+status;
  }
  function home(){
    const btn=$('openAbyss'), a=SAVE.abyss;
    btn.hidden=!a.secured&&!Object.values(SAVE.journeys).some(p=>p.clearedThrough>=Descent.end);
    const count=a.secured-a.opened.reduce((s,n)=>s+n,0);
    btn.textContent='深淵の門'+(count?'　'+count:'');
  }
  function result(){
    const el=$('overAbyss'), lost=S.lostClue;
    el.hidden=!S.finds&&!S.realm&&!lost;
    if(el.hidden)return;
    el.innerHTML=(S.realm?'<span>'+label(S.realm)+' ・ 最高突破 W'+SAVE.abyss.best[S.realm.gate]+'</span>':'')+
      (S.finds?'<span>手がかりを持ち帰った　×'+S.finds+'</span>':'')+
      (lost?'<span>W'+lost.target+'未討伐で「'+gates[lost.id].key+'」を失った</span>':'')+'深淵の門へ　›';
  }
  let selected=0;
  function draw(i){
    selected=i;
    const g=gates[i],a=SAVE.abyss,d=a.opened[i],n=stock(i);
    const panel=$('abyssDoors');
    panel.style.setProperty('--tone',g.color);
    panel.style.setProperty('--tint',g.hue+'deg');
    panel.classList.toggle('sealed',!d);
    $('doorList').innerHTML=gates.map((item,j)=>'<button type="button" data-door="'+j+'" aria-pressed="'+(j===i)+'">'+icon(j)+item.name+
      '<small>'+(stock(j)?'手がかり ×'+stock(j):a.opened[j]?'第'+a.opened[j]+'層まで':'封印中')+'</small></button>').join('');
    $('doorVista').innerHTML=icon(i)+'<h3>'+g.name+'</h3><span>'+g.key+'　× '+n+'</span>';
    $('doorNote').textContent=g.note;
    const j=nextClue(), next=gates[j];
    $('doorRule').innerHTML='<span class="next-clue">'+icon(j)+'次の手がかり <strong style="color:'+next.color+'">'+next.key+'</strong> → '+next.name+'</span>'+
      dropRule+(d?' 同じ手がかりで次の層を開けます。':'');
    $('doorUnlock').hidden=!n;
    $('doorUnlock').textContent=g.key+'を使い'+(d?'第'+(d+1)+'層':'門')+'を開く';
    $('doorEntry').hidden=!d;
    $('doorStatus').textContent=d?(a.best[i]?'最高突破 W'+a.best[i]+' ・ ':'')+'全職業で何度でもW1から挑戦可能':n?'一度開くと全職業で探索できます':'封印中 ・ '+g.key+'が必要です';
    depthInfo(d);
  }
  let depth=0;
  function depthInfo(d){
    const max=SAVE.abyss.opened[selected];
    depth=d;
    $('doorDepth').textContent='第'+d+'層';
    $('doorStepper').hidden=max<2;
    $('doorPrev').disabled=d<=1;
    $('doorNext').disabled=d>=max;
    $('doorScale').textContent=d<=1?'基本の強さ':'敵HP ＋'+boost(d)+'%';
    $('doorEnter').textContent='第'+d+'層へ ・ 職業を選ぶ';
  }
  const boost=d=>Math.min(100,(d-1)*5);
  function open(){
    prepare();
    const i=gates.findIndex((_,j)=>stock(j)>0);
    draw(i>=0?i:S.realm?.gate??0);
    $('abyssDoors').showModal();
  }
  function init(){
    $('clueDialog').addEventListener('cancel',e=>e.preventDefault());
    $('clueContinue').onclick=()=>{
      if(S.mode!=='clue')return;
      $('clueDialog').close();
      if(S.pending>0)openLevelUp();
      else S.mode='play';
    };
    $('openAbyss').onclick=$('mapAbyss').onclick=$('overAbyss').onclick=open;
    $('closeDoors').onclick=()=>$('abyssDoors').close();
    $('doorList').onclick=e=>{
      const btn=e.target.closest('[data-door]');
      if(btn)draw(Number(btn.dataset.door));
    };
    $('doorUnlock').onclick=()=>{
      if(!unlock(selected)){
        $('doorStatus').textContent='保存できません。手がかりは消費していません。';
        return;
      }
      draw(selected);home();
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        $('doorVista').animate([{filter:'brightness(2.6)'},{filter:'brightness(1)'}],{duration:850,easing:'ease-out'});
      }
      $('doorStatus').textContent='第'+SAVE.abyss.opened[selected]+'層が開きました。何度でも探索できます。';
      $('doorEnter').scrollIntoView({block:'nearest'});
      sfx('unseal',2);
    };
    $('doorPrev').onclick=()=>depthInfo(depth-1);
    $('doorNext').onclick=()=>depthInfo(depth+1);
    $('doorEnter').onclick=()=>{
      const r=destination({gate:selected,depth});
      if(!r)return;
      $('abyssDoors').close();
      if($('routeMap').open)$('routeMap').close();
      initDemo();renderSelect();showScreen('select');Journey.chooseRealm(r);
    };
  }
  return {load,stock,unlock,destination,label,kill,zone,field,boost,home,hud,result,init,icon,explain,prepare,
    clueStart,isClueWave,guardianWave,guardians,guardianFor,arrival,cast,escorts,escortAI,enrage,rageCount,key:i=>gates[i].key};
})();
