'use strict';
// 常設の収集記録と日本時間の週替わり依頼。訓練中は複製したセーブだけを用いる。
const Guild=(()=>{
  // 公開時はここだけを切り替える。開発版のセーブと取引は本番から独立。
  const GUILD_RELEASED = false;
  const enabled=GUILD_RELEASED||GoldWallet.unlimited;
  const routes=[
    ['frostwyrm','deathknight','fallen'],['colossus','thunderbird','hydra'],
    ['colossus','abysseye','demonlord'],['flamebeast','deathknight','hydra']
  ];
  const seasons=[
    ['白銀の遺跡','雪明かりの守人',['ghost','skeleton'],'skelking','#94dcff'],
    ['芽吹きの庭','若葉の導き手',['slime','goblin'],'slimequeen','#96edb4'],
    ['焔の坑道','真夏の火守',['wisp','bat'],'flamebeast','#ff9b68'],
    ['黄昏の砦','月夜の狩人',['goblin','skeleton'],'goblinking','#ffcc83']
  ];
  const quarter=()=>{
    const j=new Date(Date.now()+32400000),m=j.getUTCMonth();
    const index=Math.floor(((m+1)%12)/3),[name,title,foes,boss,tint]=seasons[index];
    return {index,key:(j.getUTCFullYear()+Number(m===11))+'-'+index,name,title,foes,boss,tint,end:20,bosses:[boss,...routes[index]],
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
  function data(){
    const g=SAVE.guild??={};
    // 旧版で実際に選択していた外装は再び選べる状態で保持する。
    g.legacySkins??={weapon:g.weapon??-1,armor:g.armor??-1};
    return g;
  }
  const seen=r=>!!data().friends?.[r.name];
  const found=()=>Object.values(Allies.roles).flat().filter(r=>seen(r)||seen(r.evo));
  const nowWeek=()=>Math.floor((Date.now()+32400000-4*86400000)/604800000);
  let weekKey=-1,missions,origin=null,job,view,options;
  function weekly(){
    const key=nowWeek();
    if(key!==weekKey){
      weekKey=key;
      const foes=[rotation[key%6],rotation[(key+3)%6],['slimequeen','skelking','goblinking','flamebeast'][key%4]];
      missions=foes.map((id,i)=>['week'+i,['巡回討伐','街道の魔物','指名手配'][i],'',id,[30,45,1][i],[200,320,620][i]]).concat(errands).flatMap(tasks);
    }
    const g=data();
    if(g.week?.key!==key)g.week={key,progress:{},claimed:{}};
    return g.week;
  }
  function meet(role){
    if(!enabled||origin)return;
    const log=data().friends??={};
    log[role.name]??={kills:0};
    if(role.before)log[role.before]??={kills:0};
  }
  // 週ごとに対象だけ入れ替え、全難度を並行して数える。初級は旧セーブと同じキー。
  const grades=['初級','中級','上級'];
  let grade=0,confirmItem='';
  function tasks(row){
    const [key,from,name,id,n,gold]=row, boss=key==='week2',foe=(ENEMIES[id]||BOSS_BY_ID[id]).name;
    return [
      {label:foe,need:n,prize:{gold,medals:2},match:e=>e.id===id},
      {label:boss?'W10以降のボス':'W6以降の'+foe,need:boss?2:n*2,prize:{iron:5,medals:3},
        match:e=>boss?e.boss&&S.floor>=10:e.id===id&&S.floor>=6},
      {label:boss?'W15以降のボス':'精鋭の'+foe,need:boss?3:Math.ceil(n/5),prize:{stone:3,medals:5},
        match:e=>boss?e.boss&&S.floor>=15:e.id===id&&e.elite}
    ].map((t,rank)=>({...t,id,from,name,site:key,rank,key:rank?key+':'+rank:key}));
  }
  const active=t=>t.site.startsWith('week')||SAVE.town[t.site]>0;
  const ready=(t,w)=>active(t)&&!w.claimed[t.key]&&w.progress[t.key]>=t.need;
  function defeated(e,owner){
    if(!enabled||origin)return;
    const g=data();
    if(owner.startsWith('ally:')){
      const name=owner.slice(5),entry=(g.friends??={})[name]??={kills:0};
      entry.kills++;
    }
    if(e.boss&&!S.bossHurt)g.perfect=true;
    const w=weekly();
    for(const t of missions){
      if(!active(t)||w.claimed[t.key]||w.progress[t.key]>=t.need||!t.match(e))continue;
      const n=w.progress[t.key]=(w.progress[t.key]||0)+1;
      if(n===t.need)toast(grades[t.rank]+'依頼達成　'+t.from+' ・ ギルドで受取','#ffe197');
    }
  }

  const prizeText=p=>[p.gold&&p.gold+' G',p.iron&&'鍛鉄 '+p.iron,p.stone&&'強化石 '+p.stone,
    p.medals&&'徽章 '+p.medals+'枚'].filter(Boolean).join(' ＋ ');
  const balance=()=>Number.isSafeInteger(data().medals)?data().medals:0;
  function award(guild,prize){
    const smithy={...SAVE.smithy};
    smithy.iron+=prize.iron||0;smithy.stone+=prize.stone||0;
    guild.medals=balance()+(prize.medals||0);
    if(save({guild,smithy,gold:SAVE.gold+(prize.gold||0)})){
      Training.balance();tab(view,true);note('獲得　'+prizeText(prize));
    }
  }
  function claim(key){
    const w=weekly(),selected=missions.filter(t=>(key==='all'||t.key===key)&&ready(t,w));
    if(!selected.length){tab(1,true);return;}
    const g=data(),claimed={...w.claimed},prize={};
    for(const t of selected){
      claimed[t.key]=true;
      for(const [k,v] of Object.entries(t.prize))prize[k]=(prize[k]||0)+v;
    }
    award({...g,completed:(g.completed||0)+selected.length,week:{...w,claimed}},prize);
  }
  const medalsByFloor={5:3,10:5,15:8,20:14};
  function crown(){
    if(!enabled||origin)return;
    const g=data(),f=S.festival,w=S.floor;
    if(!f||!S.isBoss||S.cleared!==w||w>(f.end||5))return;
    // 旧5Wの中断データは元の区切りで帰還。新しい遠征の区間報酬には含めない。
    if(f.end&&medalsByFloor[w]){
      const key=f.key;
      const log=g.season?.key===key?g.season:(g.season={key,claimed:{}});
      if(!log.claimed[w]){
        log.claimed[w]=true;
        const add=medalsByFloor[w];
        g.medals=balance()+add;
        S.guildMedals=(S.guildMedals||0)+add;
        toast('区間初突破　ギルド徽章 ＋'+add+'枚',f.tint);
      }
    }
    if(w!==(f.end||5))return;
    (g.crowns??={})[f.index]=true;
    if(g.lastSeason!==f.key){g.lastSeason=f.key;S.bounty+=800;SAVE.gold+=800;S.firstPrize+=800;toast(f.title+'　初踏破 ＋800 G','#ffd37b');}
  }
  function home(){
    if(!enabled)return;
    if(GoldWallet.unlimited)GuildWar.decorate();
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
  // 絵は施設を開いたときに読み込む。数値・条件は常にセーブと同じデータから組み立てる。
  const icon=i=>'<i class="g-icon" aria-hidden="true" style="--ix:'+i%4*100/3+'%;--iy:'+Math.floor(i/4)*100/3+'%"></i>';
  const panorama=(i,title,info='',extra='')=>'<div class="g-panorama" style="--gx:'+(i%2*100)+'%;--gy:'+Math.floor(i/2)*100/3+'%">'+
    (title?'<div class="g-caption"><h3>'+title+'</h3>'+(info?'<small>'+info+'</small>':'')+'</div>':'')+extra+'</div>';
  const fold=(title,body)=>'<details class="g-help"><summary>'+title+'</summary>'+body+'</details>';
  const foepic=id=>'<canvas width="156" height="156" data-gfoe="'+id+'" aria-hidden="true"></canvas>';
  const rewards=(p,materials=false)=>'<div class="g-rewards">'+[['gold',9,'ゴールド',' G'],['iron',10,'鍛鉄',''],['stone',11,'強化石',''],['medals',8,'徽章','枚'],['boxes',15,'三門の宝箱','個']]
    .filter(([k])=>p[k]>0).map(([k,i,name,unit])=>'<span title="'+name+'" aria-label="'+name+' '+p[k]+'">'+icon(i)+(materials&&!unit?name:'')+p[k].toLocaleString('ja-JP')+unit+'</span>').join('')+'</div>';
  const meter=(value,max,name)=>'<progress aria-label="'+name+'" value="'+Math.min(value,max)+'" max="'+max+'"></progress>';
  let repaint;
  function illustrate(){
    clearTimeout(repaint);
    const root=$('guildBody'),foes=[...root.querySelectorAll('canvas[data-gfoe]')],hero=root.querySelector('#guildFighter');
    if(!foes.length&&!hero)return;
    let attempts=0;
    function draw(){
      if(!$('modeDialog').open)return;
      let loading=false;
      const time=Art.reduced.matches?0:performance.now()/1000;
      for(const el of foes){
        const id=el.dataset.gfoe;
        if(!Art.sheet(BOSS_BY_ID[id]?'bosses':'foes'))loading=true;
        Art.beast(el,id,time);
      }
      if(hero){
        const path=EVOS[job].find(e=>e.id===options.evo);
        if(!Art.sheet(path?job:'heroes'))loading=true;
        const stage=path?Math.min(evoGot(job,path.id),Math.floor(options.level/10),5):0;
        Art.portrait(hero,job,time,path,stage);
      }
      if(loading&&++attempts<30)repaint=setTimeout(draw,130);
      else if(hero&&!Art.reduced.matches&&!SAVE.softEffects&&SAVE.frameMode!=='eco')repaint=setTimeout(draw,100);
    }
    draw();
  }
  function season(){
    const f=quarter(),g=data(),paid=g.lastSeason===f.key;
    const earned=w=>g.season?.key===f.key&&g.season.claimed[w];
    const next=f.bosses.findIndex((_,i)=>!earned((i+1)*5));
    const route=f.bosses.map((id,i)=>{
      const w=(i+1)*5,done=earned(w),name=BOSS_BY_ID[id].name;
      return '<div class="g-stage '+(done?'won':i===next?'next':'')+'" aria-label="W'+w+' '+name+'">'+
        '<b>W'+w+'</b>'+foepic(id)+'<span>'+name+'</span><em>'+(done?'✓ 受取済':icon(8)+medalsByFloor[w]+'枚')+'</em></div>';
    });
    return panorama(0,f.name,(paid?'踏破済み':'全20ウェーブ')+'　'+f.until+'まで')+
      '<div class="g-route">'+route.join('')+'</div>'+
      '<div class="g-clear">'+icon(14)+'<div><small>'+(paid?'獲得済み':'初踏破の称号')+'</small><strong>'+f.title+'</strong></div>'+rewards({gold:800})+'</div>'+
      '<div class="g-depart">'+jobs()+btn('season',paid?'もう一度挑む':'遠征に出発',true)+'</div>'+
      fold('遠征のルール','<p>'+f.foes.map(id=>ENEMIES[id].name).join('・')+'が多く出現。5ウェーブごとにボスが待ち受けます。</p>'+
        '<p>各区間の徽章と初踏破報酬はシーズンごとに1回、全職業共通です。</p>')+
      '<h3 class="g-subtitle">今月のホーム背景</h3>';
  }
  function requests(){
    const w=weekly(),all=missions.filter(t=>ready(t,w)).length;
    const list=missions.filter(t=>t.rank===grade);
    function location(t){
      if(t.site!=='week2'){
        const first=Math.max(ENEMIES[t.id].from,grade===1?6:1);
        return '通常編 W'+first+'以降'+(grade===2?' ・ 精鋭のみ':'');
      }
      if(grade)return 'W'+(grade===1?10:15)+'以降 ・ どのボスでも可';
      const tier=BOSS_TIERS.findIndex(ids=>ids.includes(t.id)),stage=quarter().bosses.indexOf(t.id);
      return (tier<0?'':'通常編 W'+(tier+1)*5+'で抽選')+(stage<0?'':' ／ 遠征 W'+(stage+1)*5);
    }
    function mission(t){
      const done=w.claimed[t.key],count=Math.min(t.need,w.progress[t.key]||0),complete=ready(t,w);
      const art=t.site==='week2'&&grade>0?icon(14):foepic(t.id);
      const face='<div class="g-target">'+art+'</div>'+
        '<div><small>'+(t.name||t.from)+'</small><h3>'+t.label+'を討伐</h3>'+
        '<div class="g-line">'+meter(count,t.need,'討伐数 '+count+' / '+t.need)+'<b>'+(count<t.need?'あと'+(t.need-count)+'体':'達成')+'</b></div>'+
        (done?'<strong class="g-got">✓ 受取済み</strong>':rewards(t.prize,true))+'</div>';
      if(!done&&!complete)return '<details class="g-hunt" data-quest="'+t.key+'"><summary class="g-quest">'+face+'</summary>'+
        '<div class="g-hint"><b>'+grades[grade]+' ・ '+location(t)+'</b><small>討伐 '+count+' / '+t.need+'体　訓練は対象外</small>'+
        '<small>報酬　'+prizeText(t.prize)+'</small>'+
        btn('prepare','戦いの準備をする')+'</div></details>';
      return '<section class="g-quest '+(done?'claimed':'ready')+'">'+face+
        (complete?btn('claim-'+t.key,'受け取る',true):'')+'</section>';
    }
    const locked=list.filter(t=>!active(t));
    const tiers=grades.map((name,i)=>{
      const n=missions.filter(t=>t.rank===i&&ready(t,w)).length;
      return btn('grade-'+i,name+(n?' ●':''),grade===i);
    }).join('');
    return panorama(1,'今週の依頼','受注不要 ・ 討伐で自動進行')+
      '<div class="g-grades">'+tiers+'</div>'+
      (all?btn('claim-all','まとめて受け取る　'+all+'件',true):'')+list.slice(0,3).map(mission).join('')+
      '<h3 class="g-subtitle">街からの依頼</h3>'+list.slice(3).filter(active).map(mission).join('')+
      (locked.length?fold('街の復興で解放　'+locked.length+'件',locked.map(t=>'<div class="g-locked">'+icon(12)+t.from+' ・ '+t.name+'</div>').join('')):'')+
      fold('依頼の進め方','<p>依頼をタップすると出現先を確認できます。受注は不要で、すべての難度が同時に進みます。訓練・対抗戦は対象外です。</p><p>毎週月曜 0時（日本時間）に未受取の報酬もリセットされます。</p>');
  }
  const milestones=[
    ['発見',3,{medals:4,iron:5}],['発見',10,{medals:8,stone:4}],
    ['発見',20,{medals:12,iron:15}],['発見',35,{medals:20,stone:10}],
    ['進化',10,{medals:10,stone:5}],['進化',20,{medals:16,iron:20}],['進化',35,{medals:30,stone:20}]
  ];
  const evolved=()=>found().filter(r=>seen(r.evo)).length;
  const enough=([type,n])=>(type==='発見'?found().length:evolved())>=n;
  function collectPrize(target){
    const g=data(),collected={...g.collected},prize={};
    milestones.forEach((item,i)=>{
      if(target!=='all'&&target!==String(i)||collected[i]||!enough(item))return;
      collected[i]=true;
      for(const [key,n] of Object.entries(item[2]))prize[key]=(prize[key]||0)+n;
    });
    if(!Object.keys(prize).length)return;
    award({...g,collected},prize);
    if(target!=='all')$('guildContent').querySelector('.g-album').open=true;
  }
  function album(){
    const g=data();
    const rows=milestones.map((item,i)=>{
      const [type,n,p]=item,done=g.collected?.[i];
      return '<div class="g-mile"><div><b>'+type+' '+n+'種</b>'+rewards(p)+'</div>'+
        (done?'受取済み':enough(item)?btn('album-'+i,'受け取る',true):icon(12))+'</div>';
    });
    const n=milestones.filter((m,i)=>!g.collected?.[i]&&enough(m)).length;
    return (n?btn('album-all',n>1?'まとめて受け取る　'+n+'件':'収集報酬を受け取る',true):'')+
      '<details class="g-album"><summary>収集報酬の明細　進化 '+evolved()+' / 35</summary>'+rows.join('')+'</details>';
  }
  function collection(){
    const count=found().length,roles=Allies.roles[job],met=roles.filter(r=>seen(r)||seen(r.evo));
    const entry=u=>seen(u)?
      '<article>'+allyIcon(u)+'<strong>'+u.name+'</strong>'+allyStars(u)+'<small>'+data().friends[u.name].kills+'体撃破</small>'+
        '<details><summary>'+(u.skill||DT[u.ty].name)+'</summary><p>'+u.desc+'</p></details></article>':
      '<article class="g-hidden">'+icon(12)+'<span>未発見</span></article>';
    const missing=roles.length-met.length;
    return panorama(2,'仲間図鑑','発見 '+count+' / 35',meter(count,35,'仲間の発見'))+jobs()+album()+
      '<div class="g-pair g-steps"><b>Lv.30　加入</b><b>Lv.50　進化</b></div>'+
      met.map(r=>'<div class="g-pair">'+entry(r)+entry(r.evo)+'</div>').join('')+
      (missing?'<div class="g-secret">'+icon(12)+'<div><b>まだ見ぬ仲間　'+missing+'種</b><small>'+CLS[job].name+'でLv.30を目指そう</small></div></div>':'')+
      (met.length&&job==='assassin'?'<p class="g-secondary">分身が倒した数も仲間の撃破数に含まれます。</p>':'');
  }
  function achievements(){
    const total=badges.filter(b=>b[2]()).length;
    return panorama(4,'ホーム称号','獲得 '+total+' / '+badges.length,meter(total,badges.length,'称号の獲得'))+
      (badges[data().wear]?.[2]()?btn('badge--1','職業名に戻す'):'')+
      badges.map(([name,goal,met],i)=>{
        const open=met(),wear=data().wear===i;
        return '<div class="g-badge '+(open?'earned':'')+'"><div>'+honorFrame({name,rarity:[1,2,4,4,2,3,3,3,3,3][i]})+
          '<small>'+goal+'</small></div>'+(open?btn('badge-'+i,wear?'使用中':'飾る',!wear,wear):icon(12))+'</div>';
      }).join('')+'<p class="g-secondary">ホームの称号と紋章の色が変わります。ランキングの称号はそのままです。</p>';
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
  // 直近2回の比較はこの起動中だけ。訓練の記録で冒険のセーブを更新しない。
  const sessions=[];
  // 訓練では抽選幅の中間値を使用。持ち込み品の固有効果は残し、通常戦の抽選には触れない。
  function trainingItems(cls,mlv,carried){
    const [w,a,c]=startItems(cls,1,carried);
    function fixed(it,keys,count){
      for(const s of keys){
        if(!count)break;
        if(it.mods.some(m=>m.s===s))continue;
        const [min,max]=MODS[s].r;
        it.mods.push({s,v:rollMod(s,it.fl,it.rar,(min+max)/2)});
        count--;
      }
    }
    if(mlv>=5){
      for(const it of [w,a,c])if(!it.forged)it.rar=2;
      fixed(w,['atk','aspd','crit','area','affdmg','cdr'],2);
      fixed(a,['hp','armor','regen','spd','cdr'],2);
      fixed(c,['cdr','area'],1);
    }
    if(S.practice.gear==='legend'){
      const f=25,r=RARITY[4],dtype=cls.aff[0];
      Object.assign(w,{fl:f,rar:4,starter:false,dtype,name:DT_PREFIX[dtype]+cls.wkind,mods:[],
        dmg:dropWeaponDamage(cls,f,4,1),cd:Math.round(cls.start.weapon.cd*.99*100)/100});
      Object.assign(a,{fl:f,rar:4,starter:false,name:'訓練用の鎧',mods:[],
        hp:Math.round((8+5*f)*r.mult),arm:Math.round((1+f*.35)*r.mult)});
      fixed(w,['atk','aspd','crit','area'],r.mods);
      fixed(a,['hp','armor','regen','spd'],r.mods);
    }
    return [w,a,c];
  }
  function measure(){
    const total=Object.values(S.bySource||{}).reduce((sum,n)=>sum+n,0);
    return {total:Math.round(total),dps:Math.round(total/Math.max(.01,S.t)),left:Math.max(0,Math.ceil(60-S.t))};
  }
  function report(){
    const stats=$('practiceStats');
    if(!sessions.length)return;
    stats.hidden=false;
    sessions.forEach(({reason,setup,by,t,total,dps},i)=>{
      const box=document.createElement('details'),head=document.createElement('summary');
      const label=document.createElement('small'),body=document.createElement('p');
      head.textContent=(i?'前々回':'前回')+'　毎秒 '+dps.toLocaleString('ja-JP')+' ダメージ　'+t.toFixed(1)+'秒';
      label.textContent=setup.title;
      body.textContent=reason+' ・ 累計 '+total.toLocaleString('ja-JP')+'\n'+setup.team;
      head.append(label);box.append(head,body);contribution(box,by);stats.append(box);
    });
  }
  function arena(){
    const picks=Allies.roles[job].flatMap((r,i)=>seen(r)&&
      (+options.level<50||seen(r.evo))?[[i,+options.level>=50?r.evo.name:r.name]]:[]);
    const items=[['base','初期装備'],['legend','W25 レジェンド']];
    if(['weapon','armor','relic'].some(selected))items.push(['guild','ギルド装着品']);
    if(Object.keys(Forge.stock(job)).length)items.push(['forge','鍛冶屋の所持品']);
    if(historyGear())items.push(['history','前回の最終装備']);
    return '<section id="practiceStats" class="run-report" aria-label="訓練結果" hidden></section>'+
      '<div id="gDuel"></div><div class="g-setup">'+jobs()+
      select('gBoss','相手',[['','訓練人形'],...BOSSES.filter(b=>SAVE.bestiary[b.id]>0).map(b=>[b.id,b.name])],options.boss)+'</div>'+
      '<details class="g-advanced" '+(customizing?'open':'')+'><summary id="gSummary"></summary>'+
      select('gLevel','レベル',[[30,'Lv.30'],[50,'Lv.50'],[100,'Lv.100']],options.level)+
      select('gEvo','進化',[['','初期の姿'],...EVOS[job].filter(e=>evoGot(job,e.id)).map(e=>[e.id,evoName(e,Math.min(evoGot(job,e.id),Math.floor(options.level/10),5))])],options.evo)+
      select('gGear','装備',items,options.gear)+
      [0,1].map(i=>select('gAlly'+i,'仲間 '+(i+1),[[-1,'なし'],...picks],options.team[i])).join('')+
      '</details>'+btn('train',sessions.length?'再挑戦する　60秒':'訓練を始める　60秒',true)+
      fold('訓練のルール','<p>訓練用の装備性能と初期サブ武器は固定です。直近2回の結果をゲームを閉じるまで比較できます。</p><p>報酬・消費なし。冒険の記録には残りません。強化選択はなく、討伐済みのボスをW25の強さで再現します。仲間や進化先は発見済みの姿から選べます。</p>');
  }
  let customizing=false;
  function duel(){
    options=readOptions();
    const team=options.team.filter(n=>n>=0).map(n=>{
      const ally=Allies.roles[job][n];return allyIcon(options.level>=50?ally.evo:ally);
    }).join('');
    $('gDuel').innerHTML=panorama(3,'','',
      '<canvas id="guildFighter" width="192" height="192" aria-hidden="true"></canvas><b>VS</b>'+foepic(options.boss||'golem')+
      (team?'<div class="g-squad">'+team+'</div>':''));
    $('gSummary').textContent='編成　Lv.'+options.level+' ・ '+$('gGear').selectedOptions[0].text+(options.gear==='legend'?'（固定）':'');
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
    const choice=id=>$(id).selectedOptions[0].text;
    const setup={
      title:choice('guildJob')+' Lv.'+level+' ・ '+choice('gGear')+' ・ '+choice('gBoss'),
      team:choice('gEvo')+' ・ 仲間 '+(team.map((n,i)=>n<0?'':choice('gAlly'+i)).filter(Boolean).join('、')||'なし')
    };
    const copy=structuredClone(SAVE);
    origin={save:SAVE,selCls,setup};
    SAVE=copy;
    $('modeDialog').close();
    try {
      startGame(job,{practice:{team:team.filter(i=>i>=0),gear,guild:gear==='guild'}},gear==='forge'?{...Forge.stock(job)}:{});
      P.lv=level;P.need=xpNeed(level);
      const ev=EVOS[job].find(e=>e.id===evo);
      if(ev){
        P.evo=ev;P.evoI=EVOS[job].indexOf(ev);P.evoS=Math.min(evoGot(job,evo),Math.floor(level/10),5);
        if(ev.gain&&!P.aff.includes(ev.dt))P.aff.push(ev.dt);
        buildTraits();
      }
      if(gear==='history'&&historyGear())[P.weapon,P.armor,P.acc]=historyGear();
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
  function battle(settings){
    if(!enabled||!GoldWallet.unlimited||origin||Adventure.waiting())return;
    const copy=structuredClone(SAVE);
    origin={save:SAVE,selCls};
    SAVE=copy;
    $('modeDialog').close();
    try{
      startGame(CLASSES[settings.hero].id,{practice:{war:settings,team:[0,1]}},{});
      GuildWar.setup();
    }catch(err){finish('準備に失敗しました');throw err;}
  }
  function finish(reason){
    if(!origin||S.mode==='dead')return;
    S.mode='dead';
    const t=S.t,war=S.practice?.war;
    if(!war&&origin.setup){
      sessions.unshift({reason,setup:origin.setup,by:{...S.bySource},t,...measure()});
      sessions.length=Math.min(sessions.length,2);
    }
    setTimeout(()=>{
      SAVE=origin.save;selCls=origin.selCls;origin=null;
      $('pause').hidden=true;initDemo();showScreen('home');$('openMode').click();
      if(war){GuildWar.finish(war,t,reason);return;}
      tab(3);
      const latest=$('practiceStats').querySelector('details');
      if(latest)latest.open=true;
    },0);
  }
  const skins={
    weapon:[['暁の大剣','fire'],['月影の霊杖','dark'],['霜夜の弓','ice'],['天光の戦槌','holy'],['王獣の雷牙','thunder']],
    armor:[['竜鱗の鎧','fire'],['魔導士のローブ','dark'],['旅人の外套','ice'],['聖別の鎧','holy'],['永劫の夜衣','dark']]
  };
  // 徽章の交換品は売買用の秘宝台帳とは独立。装備した各部位の1品だけを取り込む。
  const goods=[
    {id:'sun',slot:'weapon',name:'日輪の',price:64,color:'fire',mods:[['atk',.12],['crit',.04]],desc:'攻撃力＋12％、会心率＋4％'},
    {id:'moon',slot:'weapon',name:'月詠の',price:84,color:'ice',mods:[['aspd',.12],['affdmg',.12]],desc:'攻撃速度＋12％、得意属性ダメージ＋12％'},
    {id:'wall',slot:'armor',name:'城門守の鎧',price:64,color:'holy',mods:[['armor',5],['regen',1]],desc:'防御＋5、毎秒HPを1回復'},
    {id:'mist',slot:'armor',name:'夜霧の外套',price:84,color:'dark',mods:[['spd',.08],['cdr',.07]],desc:'移動速度＋8％、スキル短縮＋7％'},
    {id:'eye',slot:'relic',name:'竜狩りの琥珀',price:120,color:'#ffb759',effect:'hunt',amount:.05,desc:'精鋭・ボス特効＋5％'},
    {id:'bell',slot:'relic',name:'星獣の鈴',price:144,color:'#75e9c4',effect:'bond',amount:.08,desc:'仲間の最大HPと威力＋8％'},
    {id:'glass',slot:'relic',name:'刻渡りの砂時計',price:180,color:'#c2a3ff',effect:'skill',amount:.08,desc:'スキル威力＋8％'},
    {id:'prism',slot:'relic',name:'三門の星晶',exclusive:true,color:'#ffdc8b',effect:'plate',amount:.06,desc:'最大HP＋6％'}
  ];
  const goodName=(it,c)=>it.name+(it.slot==='weapon'?c.wkind:'');
  function selected(slot){
    const g=SAVE.guild,id=g?.loadout?.[slot];
    return g?.owned?.[id]&&goods.find(it=>it.id===id&&it.slot===slot);
  }
  function scale(c,slot,f){
    const wave=Math.min(25,f);
    return slot==='weapon'?{dmg:dropWeaponDamage(c,wave,3,1)}:
      {hp:Math.max(c.start.armor.hp+5,Math.round((8+wave*5)*1.18)),arm:Math.max(c.start.armor.arm+1,Math.round((1+wave*.35)*1.18))};
  }
  function outfit(c,kit){
    if(!enabled||!SAVE.guild?.loadout)return kit;
    for(const slot of ['weapon','armor']){
      const g=selected(slot),it=kit[slot];
      if(!g||it.forged)continue;
      const mods=g.mods.map(([s,v])=>({s,v}));
      kit[slot]={...it,slot,...scale(c,slot,1),name:goodName(g,c),rar:3,issued:true,guildItem:g.id,mods};
    }
    return kit;
  }
  function equip(p){
    if(S.practice&&!S.practice.guild)return;
    outfit(p.cls,p);
    p.guildKit=!!(p.weapon.guildItem||p.armor.guildItem);
    const r=selected('relic');
    if(r){
      p.guildRelic=r.id;
      p.up[r.effect]+=r.amount;
    }
  }
  function attune(p,f){
    if(f>25)return;
    for(const it of [p.weapon,p.armor,...p.bag]){
      if(it.guildItem)Object.assign(it,scale(p.cls,it.slot,f),{fl:f});
    }
    if(p.armor.guildItem)recalc({healGrowth:true});
  }
  const relicName=id=>goods.find(it=>it.slot==='relic'&&it.id===id)?.name;
  function rewardArt(g){
    if(g.slot!=='relic')return typeof equipmentIcon==='function'?equipmentIcon({name:goodName(g,CLS[job]),slot:g.slot,dtype:g.color}):'';
    const shape={
      prism:'<path d="M13 34L17 15L27 26L38 15L43 34L28 43Z"/><path fill="currentColor" d="M28 10L34 20L28 30L22 20Z"/>',
      eye:'<path d="M9 29 Q26 8 47 27 Q27 48 9 29Z"/><path d="M28 17L33 27L28 38L23 27Z" fill="currentColor"/>',
      bell:'<path d="M17 34Q20 31 20 24Q20 16 28 16Q36 16 36 24Q36 31 39 34ZM25 37Q28 43 31 37M28 12V16"/><path d="M28 20L31 26L28 30L25 26Z" fill="currentColor"/>',
      glass:'<path d="M18 14H38M18 42H38M21 15Q20 24 28 28Q20 32 21 41M35 15Q36 24 28 28Q36 32 35 41"/><path d="M23 20H33L28 26ZM22 40L28 34L34 40Z" fill="currentColor"/>'
    }[g.id];
    return '<svg class="g-gem" style="color:'+g.color+'" viewBox="0 0 56 56" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">'+
      '<path d="M28 2L49 15V41L28 54L7 41V15Z" fill="#0b1723" stroke="#c19a59"/><circle cx="28" cy="28" r="20" opacity=".55"/>'+shape+'</svg>';
  }
  function shop(){
    const g=data(),c=CLS[job];
    return panorama(6,'徽章交換所','所持　'+balance().toLocaleString('ja-JP')+'枚')+jobs()+
      (balance()<goods[0].price?btn('requests','依頼で徽章を集める'):'')+
      goods.filter(it=>!it.exclusive||g.owned?.[it.id]).map(it=>{
        const own=g.owned?.[it.id],worn=selected(it.slot)===it,missing=it.price-balance(),asking=confirmItem===it.id;
        const title={sun:'武器',wall:'防具',eye:'限定秘宝'}[it.id];
        return (title?'<h3 class="g-subtitle">'+title+'</h3>':'')+
          '<section class="g-offer '+(worn?'g-worn':'')+'">'+rewardArt(it)+
          '<div><h3>'+goodName(it,c)+'</h3><small>'+it.desc+'</small></div>'+
          (own?btn('use-'+it.id,worn?'外す':'装着',!worn):
            asking?'<div class="g-confirm"><small>全職業で共通'+(it.slot==='weapon'?' ・ 職業に応じて武器の姿が変化':'')+'</small>'+
              '<b>徽章 '+it.price+'枚　交換後の残り '+(-missing)+'枚</b><div class="g-grades">'+btn('cancel','戻る')+btn('buy-'+it.id,'交換する',true)+'</div></div>':
            btn('ask-'+it.id,icon(8)+it.price+'枚<small>'+(missing>0?'あと'+missing+'枚':'交換へ')+'</small>',missing<=0,missing>0))+'</section>';
      }).join('')+
      fold('装着と成長のルール','<p>全職業で繰り返し使用可能。各部位1点まで、交換後に「装着」を押してください。</p><p>武器は職業で姿が変わります。武器と防具はW25まで成長し、鍛冶装備を持ち込んだ部位では支給を休みます。限定秘宝は装着1点まで。図鑑の収集数には含まれず、交換・出品はできません。</p>');
  }
  function exchange(action,id){
    const g=data(),item=goods.find(it=>it.id===id);
    if(view!==6||!item||item.exclusive&&action!=='use')return;
    if(action==='use'&&g.owned?.[id]){
      const worn=selected(item.slot)===item;
      if(save({guild:{...g,loadout:{...g.loadout,[item.slot]:worn?null:id}}})){
        tab(6,true);note(goodName(item,CLS[job])+(worn?'を外しました':'を装着しました'));
      }
    }else if(!g.owned?.[id]&&balance()>=item.price){
      if(action==='ask'){
        tab(6,true,id);
        const confirm=$('guildContent').querySelector('.g-confirm');
        confirm.closest('.g-offer').scrollIntoView({block:'nearest',behavior:'instant'});
        confirm.querySelector('button').focus({preventScroll:true});
        return;
      }
      if(action!=='buy'||confirmItem!==id)return;
      if(save({guild:{...g,medals:balance()-item.price,owned:{...g.owned,[id]:true}}})){
        tab(6,true);note(goodName(item,CLS[job])+'を入手しました');
      }
    }
  }
  const skinGoals={
    weapon:[['ボスを1体倒す',badges[0][2]],['依頼報酬を5件受取',()=>data().completed>=5],
      ['仲間10種類を発見',badges[1][2]],['季節の遠征を踏破',()=>Object.values(data().crowns||{}).some(Boolean)]],
    armor:[['依頼報酬を3件受取',()=>data().completed>=3],['仲間5種類を発見',()=>found().length>=5],
      ['仲間10種類の進化を記録',()=>evolved()>=10],['通常編W100を踏破',badges[3][2]]]
  };
  for(const slot of ['weapon','armor'])skinGoals[slot].push(['対抗戦の宝箱から獲得',()=>data().warSkins?.[slot]]);
  const unlocked=(slot,i)=>!!(data().legacySkins?.[slot]===i||skinGoals[slot]?.[i]?.[1]());
  function skin(it){
    if(!enabled)return it;
    const choice=skins[it.slot]?.[SAVE.guild?.[it.slot]];
    return choice?{...it,name:choice[0],dtype:choice[1]}:it;
  }
  function wardrobe(){
    const g=data();
    return panorama(5,'外装工房','装備の見た目と光を変更')+
      Object.entries(skins).map(([slot,list])=>'<h3 class="g-subtitle">'+(slot==='armor'?'足元の紋章':'武器の光')+'</h3><div class="g-closet">'+
        list.map(([name,dtype],i)=>{
          const open=unlocked(slot,i),worn=g[slot]===i;
          const art=typeof equipmentIcon==='function'?equipmentIcon({slot,name,dtype}):'';
          return btn(slot+'-'+i,art+'<b>'+name+'</b><small>'+(open?(worn?'使用中':'装着する'):skinGoals[slot][i][0])+'</small>'+(!open?icon(12):''),worn,!open);
        }).join('')+
        btn(slot+'--1',icon(slot==='armor'?13:3)+'<b>標準</b><small>'+(g[slot]>=0?'元に戻す':'使用中')+'</small>',false,!(g[slot]>=0))+'</div>').join('')+
        '<p class="g-secondary">能力・属性・職業の姿は変わりません。</p>';
  }
  function aura(ctx,t){
    if(!enabled)return;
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
  function tab(i,keep=false,confirm=''){
    if(!enabled||i===7&&!GoldWallet.unlimited)return;
    const scroll=$('guildBody'),top=keep&&view===i?scroll.scrollTop:0;
    customizing=!!(i===3&&view===3&&scroll.querySelector('.g-advanced')?.open);
    confirmItem=confirm;
    if(!job)job=selCls;
    if(!options)options={level:50,team:[-1,-1],gear:'legend'};
    view=i;note();
    for(const el of $('guildTabs').children)el.setAttribute('aria-pressed',+el.dataset.tab===i);
    const week=weekly();
    $('guildTabs').children[1].classList.toggle('g-notify',missions.some(t=>ready(t,week)));
    $('guildTabs').children[2].classList.toggle('g-notify',milestones.some((m,k)=>!data().collected?.[k]&&enough(m)));
    $('guildBalance').textContent=balance().toLocaleString('ja-JP')+'枚';
    $('guildWarBar').hidden=i!==7;
    $('guildFooter').replaceChildren();
    $('monthlyPanel').hidden=i!==0;
    $('seasonRun').innerHTML=i===0?season():'';
    if(i===7)GuildWar.render();
    else $('guildContent').innerHTML=i===0?'':[null,requests,collection,arena,achievements,wardrobe,shop][i]();
    if(i===3){
      duel();report();
      if(sessions.length)$('guildFooter').append(scroll.querySelector('[data-guild=train]'));
    }
    illustrate();
    scroll.scrollTop=top;
  }
  function init(){
    if(!enabled)return;
    const dialog=$('modeDialog');
    const tabs=['遠征','依頼','仲間','訓練','実績','外装','交換所'];
    if(GoldWallet.unlimited)tabs.push('対抗戦');
    $('guildTabs').innerHTML=tabs.map((name,i)=>
      '<button type="button" data-tab="'+i+'" aria-controls="guildBody"'+
      (i===6?' data-guild="shop"':i===7?' data-guild="wars"':'')+'>'+icon(i)+name+'</button>').join('');
    if(GoldWallet.unlimited)GuildWar.init(dialog);
    dialog.addEventListener('toggle',ev=>{
      if(!ev.target.open||!ev.target.matches('.g-hunt,.g-album'))return;
      const first=ev.target.querySelector('.g-mile');
      if(first&&first.getBoundingClientRect().top<$('guildBody').getBoundingClientRect().top)return;
      (first||ev.target).scrollIntoView({block:'nearest',behavior:'instant'});
    },true);
    dialog.addEventListener('change',ev=>{
      if(view===3)options=readOptions();
      if(ev.target.id==='guildJob'){
        job=ev.target.value;options.team=[-1,-1];options.evo='';tab(view,true);
      }else if(ev.target.id==='gLevel')tab(view,true);
      else if(view===3){duel();illustrate();}
    });
    dialog.addEventListener('click',ev=>{
      const el=ev.target.closest('button');
      if(!el)return;
      if(el.dataset.tab!=null){
        const target=+el.dataset.tab;
        if(target===7)GuildWar.open();else tab(target);
        return;
      }
      const op=el.dataset.guild;
      if(!op)return;
      const [action,target]=op.split('-');
      if(op==='requests')tab(1);
      else if(op==='prepare'){
        const key=el.closest('.g-hunt').dataset.quest;
        dialog.close();$('btnDungeon').click();
        $('selBack').dataset.quest=key;
        $('selBack').textContent='‹ 依頼へ';
      }
      else if(op==='cancel')tab(6,true);
      else if(['ask','buy','use'].includes(action))exchange(action,target);
      else if(action==='grade'&&grades[+target]){grade=+target;tab(1);}
      else if(action==='album')collectPrize(target);
      else if(op==='season'){
        if(!Adventure.waiting()){dialog.close();startGame(job,{festival:quarter()});}
      }else if(op==='train')train();
      else if(op.startsWith('claim-'))claim(op.slice(6));
      else {
        const key=op.split('-')[0],i=Number(op.slice(key.length+1));
        if(!['badge','weapon','armor'].includes(key)||!Number.isInteger(i))return;
        if(i!==-1&&!(key==='badge'?badges[i]?.[2]():unlocked(key,i)))return;
        if(save({guild:{...data(),[key==='badge'?'wear':key]:i}})){
          $('homeJob').textContent=CLS[selCls].name;home();tab(view,true);
        }
      }
    });
  }
  return {enabled,outfit,equip,attune,relicName,init,home,tab,meet,defeated,crown,training:()=>!!origin,finish,battle,measure,trainingItems,contribution,skin,aura,icon,panorama,rewards,meter};
})();
