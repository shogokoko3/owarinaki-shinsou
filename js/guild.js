'use strict';
// 常設の収集記録と日本時間の週替わり依頼。訓練中は複製したセーブだけを用いる。
const Guild=(()=>{
  const seasons=[
    ['白銀の遺跡','雪明かりの守人',['ghost','skeleton'],'skelking','#94dcff'],
    ['芽吹きの庭','若葉の導き手',['slime','goblin'],'slimequeen','#96edb4'],
    ['焔の坑道','真夏の火守',['wisp','bat'],'flamebeast','#ff9b68'],
    ['黄昏の砦','月夜の狩人',['goblin','skeleton'],'goblinking','#ffcc83']
  ];
  const quarter=()=>{
    const j=new Date(Date.now()+32400000),m=j.getUTCMonth();
    const index=Math.floor(((m+1)%12)/3),[name,title,foes,boss,tint]=seasons[index];
    return {index,key:(j.getUTCFullYear()+Number(m===11))+'-'+index,name,title,foes,boss,tint,
      until:['2月末','5月末','8月末','11月末'][index]};
  };
  const rotation=['slime','bat','skeleton','goblin','ghost','wisp'];
  const errands=[
    ['inn','宿屋の女将','食料庫の見張り','slime',25,180],
    ['smith','訓練所の師範','街道の安全確保','goblin',35,240],
    ['market','交易所の行商人','荷馬車を守れ','orc',16,320],
    ['stars','天文台の星読み','消えた星の観測','wisp',35,340],
    ['clock','鐘守','夜明けを告げる鐘','ghost',40,420],
    ['portForge','港の鍛冶師','鋼の心臓','golem',15,580]
  ];
  const badges=[
    ['初陣の証','初めてボスを倒す',()=>BOSSES.some(b=>SAVE.bestiary[b.id]>0)],
    ['星獣の友','仲間を10種類発見',()=>found().length>=10],
    ['群星の主','35種類の仲間の進化を記録',()=>found().filter(r=>seen(r.evo)).length>=35],
    ['百層の灯','通常編を踏破',()=>Object.values(SAVE.journeys).some(v=>v.clearedThrough>=100)],
    ['街の守り手','依頼を10件達成',()=>data().completed>=10],
    ['無傷の刃','ダメージを受けずにボスを倒す',()=>data().perfect],
    ...seasons.map(([name,title],i)=>[title,name+'を踏破',()=>data().crowns?.[i]])
  ];
  const data=()=>SAVE.guild??={};
  const seen=r=>!!data().friends?.[r.name];
  const found=()=>Object.values(Allies.roles).flat().filter(r=>seen(r)||seen(r.evo));
  const nowWeek=()=>Math.floor((Date.now()+32400000-4*86400000)/604800000);
  let weekKey=-1,missions,origin=null,job,view,options;
  function weekly(){
    const key=nowWeek();
    if(key!==weekKey){
      weekKey=key;
      const foes=[rotation[key%6],rotation[(key+3)%6],['slimequeen','skelking','goblinking','flamebeast'][key%4]];
      missions=foes.map((id,i)=>['week'+i,['巡回討伐','街道の魔物','指名手配'][i],'',id,[30,45,1][i],[200,320,620][i]]).concat(errands);
    }
    const g=data();
    if(g.week?.key!==key)g.week={key,progress:{},claimed:{}};
    return g.week;
  }
  function meet(role){
    if(origin)return;
    const log=data().friends??={};
    log[role.name]??={kills:0};
    if(role.before)log[role.before]??={kills:0};
  }
  function defeated(e,owner){
    if(origin)return;
    const g=data();
    if(owner.startsWith('ally:')){
      const name=owner.slice(5),entry=(g.friends??={})[name]??={kills:0};
      entry.kills++;
    }
    if(e.boss&&!S.bossHurt)g.perfect=true;
    const w=weekly();
    for(const [key,,,id,n] of missions)if(e.id===id&&(key.startsWith('week')||SAVE.town[key]>0)){
      w.progress[key]=Math.min(n,(w.progress[key]||0)+1);
      if(w.progress[key]===n&&!w.notified?.[key]){(w.notified??={})[key]=true;toast('依頼達成　'+e.def.name+' ・ ギルドで受取','#ffe197');}
    }
  }
  function claim(key){
    const w=weekly(),task=missions.find(a=>a[0]===key);
    if(!task||w.claimed[key]||!(w.progress[key]>=task[4]))return;
    const g=data(),guild={...g,completed:(g.completed||0)+1,week:{...w,claimed:{...w.claimed,[key]:true}}};
    if(save({guild,gold:SAVE.gold+task[5]})){Training.balance();tab(1,true);note('報酬を受け取りました　＋'+task[5]+' G');}
  }
  function crown(){
    const g=data(),f=S.festival;
    (g.crowns??={})[f.index]=true;
    if(g.lastSeason!==f.key){g.lastSeason=f.key;S.bounty+=800;SAVE.gold+=800;S.firstPrize+=800;toast(f.title+'　初踏破 ＋800 G','#ffd37b');}
  }
  function home(){
    const b=badges[SAVE.guild?.wear],el=$('homeJob');
    el.style.color='';
    if(b&&b[2]()){
      el.textContent='✦ '+b[0];
      el.style.color=seasons[(SAVE.guild.wear+2)%4][4];
    }
  }
  function save(changes){
    const next={...SAVE,...changes};
    if(!writeSave(next,true)){note('保存できません。空き容量や他の画面を確認してください。');return false;}
    SAVE=next;return true;
  }
  function note(msg=''){
    $('guildNote').textContent=msg;
    $('guildNote').hidden=!msg;
  }
  const btn=(op,label,primary=false,disabled=false)=>'<button type="button" class="btn'+(primary?' primary':'')+'" data-guild="'+op+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
  const select=(id,label,list,value)=>'<label class="g-select">'+label+'<select id="'+id+'">'+list.map(([v,n])=>'<option value="'+v+'" '+(v===value?'selected':'')+'>'+n+'</option>').join('')+'</select></label>';
  const jobs=()=>select('guildJob','職業',CLASSES.map(c=>[c.id,c.name]),job);
  function season(){
    const f=quarter();
    return '<section class="g-box" style="--accent:'+f.tint+'"><h3>'+f.name+'　<small>'+f.until+'まで</small></h3>'+
      '<p>'+f.foes.map(id=>ENEMIES[id].name).join('・')+'が多く潜む全5ウェーブ。限定称号「'+f.title+'」と初踏破 800 G。</p>'+
      jobs()+btn('season',data().lastSeason===f.key?'踏破済み ・ 再挑戦':'季節のダンジョンに挑む',true)+'</section>';
  }
  function requests(){
    const w=weekly(),list=missions.map(([key,from,name,id,n,gold])=>{
      const active=key.startsWith('week')||SAVE.town[key]>0,done=w.claimed[key],count=w.progress[key]||0;
      const target=(ENEMIES[id]||BOSS_BY_ID[id]).name;
      return '<section class="g-box"><h3>'+from+'</h3>'+
        (!active?'<p>対応する施設を復興すると依頼が届きます。</p>':
        '<p>'+(name?name+' ・ ':'')+target+'を討伐</p><div class="g-line"><progress value="'+count+'" max="'+n+'"></progress><b>'+count+' / '+n+'</b></div>'+
        btn('claim-'+key,done?'受取済み':count<n?'報酬　'+gold+' G':gold+' G を受け取る',!done&&count>=n,done||count<n))+'</section>';
    });
    return '<p>毎週月曜 0時更新（日本時間）<br>自動受注 ・ 報酬は更新前にお受け取りください。</p>'+list.slice(0,3).join('')+'<h3>街からの依頼</h3>'+list.slice(3).join('');
  }
  function collection(){
    return '<h3>仲間図鑑　'+found().length+' / 35</h3>'+jobs()+'<p>Lv.30で出会い、Lv.50で進化。分身の撃破も本体に含みます。</p>'+
      Allies.roles[job].map(r=>'<section class="g-box">'+[r,r.evo].map(u=>seen(u)?
        '<div class="g-friend">'+allyIcon(u)+'<span><b>'+u.name+'</b> '+allyStars(u)+'<br>'+(u.skill||DT[u.ty].name)+' ・ '+data().friends[u.name].kills+'体撃破</span></div><p>'+u.desc+'</p>':
        '<div class="g-friend locked"><strong>？</strong>'+(u.evolved?'進化後 ・ 未発見':'未発見')+'</div>').join('')+'</section>').join('');
  }
  function achievements(){
    return '<h3>実績 ・ ホーム称号</h3><p>達成すると称号と紋章の色を解放。ランキングの称号は変わりません。</p>'+
      btn('badge--1','職業名に戻す')+badges.map(([name,goal,met],i)=>{
        const open=met(),wear=data().wear===i;
        return '<section class="g-box '+(open?'':'locked')+'"><h3>'+name+'</h3><p>'+goal+'</p>'+btn('badge-'+i,wear?'使用中':open?'この称号を飾る':'未達成',open&&!wear,!open||wear)+'</section>';
      }).join('');
  }

  const forms=Object.values(Allies.roles).flat().flatMap(r=>[r,r.evo]);
  const labels={hero:'本人',summon:'精霊・死霊',gift:'ボスの恩恵',affinity:'得意技',sub:'サブ武器'};
  function contribution(panel,by){
    const entries=Object.entries(by||{}).filter(([,n])=>Number.isFinite(n)&&n>0).sort((a,b)=>b[1]-a[1]);
    const total=entries.reduce((n,[,d])=>n+d,0);
    if(!total)return;
    const head=document.createElement('p');head.textContent='ダメージ貢献率';panel.append(head);
    for(const [key,d] of entries){
      const r=key.startsWith('ally:')&&forms.find(f=>f.name===key.slice(5));
      const line=document.createElement('div'),name=document.createElement('span'),pct=document.createElement('b');
      name.textContent=r?(r.rank?'★'+r.rank+' ':'')+r.name:labels[key]||'その他';
      pct.textContent=(d*100/total).toFixed(1)+'%';
      line.style.setProperty('--share',pct.textContent);
      line.style.setProperty('--element',r?'#90e6cd':key==='hero'?'#f6cc83':'#9bbffc');
      line.append(name,document.createElement('i'),pct);panel.append(line);
    }
  }

  const historyGear=()=>SAVE.runHistory?.find(r=>r.cls===job&&r.gear?.length===3&&r.gear.every(it=>it&&Array.isArray(it.mods)))?.gear;
  function arena(){
    const picks=Allies.roles[job].flatMap((r,i)=>seen(r)&&
      (+options.level<50||seen(r.evo))?[[i,+options.level>=50?r.evo.name:r.name]]:[]);
    const items=[['base','初期装備'],['legend','W25 レジェンド']];
    if(Object.keys(Forge.stock(job)).length)items.push(['forge','鍛冶屋の所持品']);
    if(historyGear())items.push(['history','前回の最終装備']);
    return '<h3>訓練場 ・ ボス再戦</h3><p>60秒の模擬戦。報酬や消費はなく、記録も変わりません。強化選択は行わず、同じ条件で比べられます。</p>'+
      '<section id="practiceStats" class="run-report" hidden></section>'+
      '<section class="g-box">'+jobs()+
      select('gLevel','レベル',[[30,'Lv.30'],[50,'Lv.50'],[100,'Lv.100']],options.level)+
      select('gEvo','進化',[['','初期の姿'],...EVOS[job].filter(e=>evoGot(job,e.id)).map(e=>[e.id,evoName(e,Math.min(evoGot(job,e.id),Math.floor(options.level/10),5))])],options.evo)+
      select('gGear','装備',items,options.gear)+
      select('gBoss','相手',[['','訓練人形'],...BOSSES.filter(b=>SAVE.bestiary[b.id]>0).map(b=>[b.id,b.name])],options.boss)+
      [0,1].map(i=>select('gAlly'+i,'仲間 '+(i+1),[[-1,'なし'],...picks],options.team[i])).join('')+
      '<p>討伐済みのボスをW25の強さで再現します。仲間と進化先は発見済みの姿から選べます。</p>'+btn('train','訓練を始める',true)+'</section>';
  }
  function readOptions(){
    return {level:+$('gLevel').value,evo:$('gEvo').value,gear:$('gGear').value,boss:$('gBoss').value,
      team:[+$('gAlly0').value,+$('gAlly1').value]};
  }
  function train(){
    if(origin||Adventure.waiting())return;
    options=readOptions();
    const {level,evo,gear,boss,team}=options;
    if(team[0]!==-1&&team[0]===team[1]){note('別々の仲間を選んでください。');return;}
    const copy=structuredClone(SAVE);
    origin={save:SAVE,selCls};
    SAVE=copy;
    $('modeDialog').close();
    try {
      startGame(job,{practice:{team:team.filter(i=>i>=0)}},gear==='forge'?{...Forge.stock(job)}:{});
      P.lv=level;P.need=xpNeed(level);
      const ev=EVOS[job].find(e=>e.id===evo);
      if(ev){
        P.evo=ev;P.evoI=EVOS[job].indexOf(ev);P.evoS=Math.min(evoGot(job,evo),Math.floor(level/10),5);
        if(ev.gain&&!P.aff.includes(ev.dt))P.aff.push(ev.dt);
        buildTraits();
      }
      if(gear==='legend'){
        P.weapon=makeItem('weapon',25,4,P.cls,P.cls.aff[0]);
        P.armor=makeItem('armor',25,4,P.cls);
      }else if(gear==='history'&&historyGear())[P.weapon,P.armor,P.acc]=historyGear();
      beginWave(25);S.enemies=[];S.hz=[];
      recalc();P.hp=P.st.maxHp;
      if(team.some(i=>i>=0))Allies.levelUp();
      const b=BOSS_BY_ID[boss];
      if(b){
        if(b.guardian!=null)S.clue={id:b.guardian,target:25};
        spawnBoss(b);S.boss.x=P.x+100;S.boss.y=P.y;
      }else{
        const target=spawnEnemy('golem',{elite:false,pos:{x:P.x+65,y:P.y}});
        Object.assign(target,{targetDummy:true,hp:1e9,maxHp:1e9,dmg:0,kbRes:0});
      }
      banner('訓練場', (b?.name||'訓練人形')+' ・ 60秒');markBag();
    }catch(err){finish('訓練の準備に失敗しました');throw err;}
  }
  function finish(reason){
    if(!origin||S.mode==='dead')return;
    S.mode='dead';
    const t=S.t,by=S.bySource||{};
    setTimeout(()=>{
      SAVE=origin.save;selCls=origin.selCls;origin=null;
      $('pause').hidden=true;initDemo();showScreen('home');$('openMode').click();tab(3);
      const stats=$('practiceStats');
      stats.hidden=false;
      const dps=Object.values(by).reduce((a,n)=>a+n,0)/Math.max(t,.01);
      stats.textContent=reason+' ・ '+t.toFixed(1)+'秒 ・ 毎秒 '+Math.round(dps).toLocaleString('ja-JP')+' ダメージ';
      contribution(stats,by);
    },0);
  }
  const skins={
    weapon:[['暁の大剣','fire'],['月影の霊杖','dark'],['霜夜の弓','ice'],['天光の戦槌','holy']],
    armor:[['竜鱗の鎧','fire'],['魔導士のローブ','dark'],['旅人の外套','ice'],['聖別の鎧','holy']]
  };
  function skin(it){
    const choice=skins[it.slot]?.[SAVE.guild?.[it.slot]];
    return choice?{...it,name:choice[0],dtype:choice[1]}:it;
  }
  function wardrobe(){
    return '<h3>装備の外見</h3><p>装備中のアイコンと戦闘中の光を変えます。能力・属性・職業の姿はそのままです。</p>'+
      Object.entries(skins).map(([slot,list])=>'<section class="g-box"><h3>'+SLOT_NAME[slot]+' ・ '+(slot==='armor'?'足元の紋章':'武器の光')+'</h3>'+
        list.map(([name,dtype],i)=>btn(slot+'-'+i,(typeof equipmentIcon==='function'?equipmentIcon({slot,name,dtype}):'')+name,data()[slot]===i)).join('')+
        btn(slot+'--1','標準に戻す',false,!(data()[slot]>=0))+'</section>').join('');
  }
  function aura(ctx,t){
    const a=skins.armor[SAVE.guild?.armor],w=skins.weapon[SAVE.guild?.weapon];
    if(!a&&!w)return;
    ctx.save();ctx.translate(P.x,P.y);ctx.globalCompositeOperation='lighter';
    if(a){
      ctx.save();ctx.translate(0,9);ctx.scale(1,.48);ctx.rotate(t*.55);
      ctx.strokeStyle=DT[a[1]].c;ctx.lineWidth=1.6;ctx.globalAlpha=.56;
      for(const r of [24,28]){ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.stroke();}
      for(let i=0;i<6;i++){ctx.rotate(TAU/6);ctx.beginPath();ctx.moveTo(20,-4);ctx.lineTo(32,0);ctx.lineTo(20,4);ctx.stroke();}
      ctx.restore();
    }
    if(w){
      ctx.rotate(P.aim);ctx.strokeStyle=DT[w[1]].c;
      for(let i=1;i<=3;i++){ctx.lineWidth=i*i;ctx.globalAlpha=.8/i;
        ctx.beginPath();ctx.arc(0,0,24+Math.sin(3*t)*2,-.53,.53);ctx.stroke();}
    }
    ctx.restore();
  }
  function tab(i,keep=false){
    if(!job)job=selCls;
    if(!options)options={level:50,team:[-1,-1],gear:'legend'};
    view=i;note();
    $('guildTabs').innerHTML=['遠征','依頼','仲間','訓練','実績','外装'].map((n,k)=>
      '<button type="button" data-tab="'+k+'" aria-pressed="'+(i===k)+'">'+n+'</button>').join('');
    $('monthlyPanel').hidden=i!==0;
    $('seasonRun').innerHTML=i===0?season():'';
    $('guildContent').innerHTML=i===0?'':[null,requests,collection,arena,achievements,wardrobe][i]();
    if(!keep)$('modeDialog').scrollTop=0;
  }
  function init(){
    const dialog=$('modeDialog');
    dialog.addEventListener('change',ev=>{
      if(view===3)options=readOptions();
      if(ev.target.id==='guildJob'){
        job=ev.target.value;options.team=[-1,-1];options.evo='';tab(view,true);
      }else if(ev.target.id==='gLevel')tab(view,true);
    });
    dialog.addEventListener('click',ev=>{
      const el=ev.target.closest('button');
      if(!el)return;
      if(el.dataset.tab!=null){tab(+el.dataset.tab);return;}
      const op=el.dataset.guild;
      if(!op)return;
      if(op==='season'){
        if(!Adventure.waiting()){dialog.close();startGame(job,{festival:quarter()});}
      }else if(op==='train')train();
      else if(op.startsWith('claim-'))claim(op.slice(6));
      else {
        const key=op.split('-')[0],i=Number(op.slice(key.length+1));
        if(key==='badge'&&i!==-1&&!badges[i]?.[2]())return;
        if(save({guild:{...data(),[key==='badge'?'wear':key]:i}})){
          $('homeJob').textContent=CLS[selCls].name;home();tab(view,true);
        }
      }
    });
  }
  return {init,home,tab,meet,defeated,crown,training:()=>!!origin,finish,contribution,skin,aura};
})();
