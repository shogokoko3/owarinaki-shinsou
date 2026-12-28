'use strict';
const Ranking=(()=>{
  const labels=['ウェーブ','秘宝','ゴールド','街の復興'];
  const metrics=['最高到達','通常の秘宝','所持金','施設の合計レベル'];
  const titles=[
    ['深淵の覇者','深淵の征服者','深淵の先駆者'],
    ['万象の蒐集王','秘宝の守護者','秘宝の探求者'],
    ['黄金の君主','黄金の大商人','金貨の収集家'],
    ['創都の大賢者','都の建築家','復興の功労者']
  ];
  const grade=n=>n===1?3:n>=2&&n<=3?2:n>=4&&n<=10?1:0;
  const title=(k,n)=>({name:titles[k][3-grade(n)],rarity:grade(n)+1});
  // 0〜5 は従来の自動・入賞部門・非表示。100 以上は表示専用で、戦闘補正には使わない。
  // 番号は公開済みのプロフィールと共通。並び替えても同じ職業・進化先に対応させる。
  const jobs=['warrior','summoner','ranger','mage','paladin','assassin','samurai','alchemist'];
  const collections=[
    ['旅立ち',100,['灯火の旅人','宵闇の放浪者','門前の剣客','星を読む者','深夜の探索者','気ままな傭兵']],
    ['冒険',110,['初陣の勇士','闇を切り拓く者','奈落の案内人','百層の挑戦者','果てなき旅路','深淵の超越者'],[5,20,50,100,150,200]],
    ['秘宝',120,['最初の輝き','宝物の目利き','遺跡の鑑定士','秘宝の語り部','忘れられた王','万宝の継承者'],[1,5,10,15,20,30]],
    ['街の復興',130,['街の灯守','星灯りの恩人','月凪の船主','城壁の守り手','王宮の建築師','伝説の都の主'],[5,25,45,60,75,90]],
    ['無限編',140,['百層を越えし者','八つの道標','境界を渡る者','二十四道の極み'],[1,8,16,24]],
    ['職業',150,['鋼の先陣','精霊の盟友','森の追跡者','星詠みの賢者','誓いの盾','影を縫う者','一刀の求道者','真理の探究者']],
    ['熟練度',184,[0,1].flatMap(n=>jobs.map(id=>MASTERY_JOBS[id].titles[n]))],
    ['最終進化',160,[
      '天を斬る者','大地を砕く者','煉獄の刃','熾天の御使い','冥府の統率者','天雷の契約者',
      '星を射る者','白銀の狩人','嵐を駆る者','日輪の化身','雷鳴の指揮者','氷雪の支配者',
      '救済の光','不滅の城壁','終焉の黒騎士','死を告げる刃','夜を統べる者','紅蓮の影',
      '剣の極致','鳴神の一閃','鬼神の咆哮','星を砕く者','凍土の錬師','賢者の石の主'
    ]]
  ];
  // 同じ条件で別職業の称号を得る場合は全職業で同じ枠にする。プロフィールの外枠とは独立。
  const tiers={
    100:0,110:[0,1,1,2,3,4],120:[0,1,2,2,3,4],130:[0,1,2,2,3,4],
    140:[2,3,3,4],150:1,160:2,184:[3,4].flatMap(n=>jobs.map(()=>n))
  };
  const honors=new Map();
  for(const [,base,names] of collections){
    const tier=tiers[base];
    names.forEach((name,i)=>honors.set(base+i,{name,rarity:Array.isArray(tier)?tier[i]:tier}));
  }
  for(const t of HuntTitles.all)honors.set(t.id,t);
  honors.set(158,{name:MASTERY_ALL_TITLE,rarity:4});
  const paths=['kensei','hakai','maken','seirei','shiryou','raiyrei','sogeki','hyouka','arashi',
    'entei','raitei','hyoushou','seija','jousai','kurokishi','shokei','yoru','shinobi',
    'kengou','raijin','shura','bakuha','touki','ougon'];
  function milestones(){
    const wave=Math.max(...CLASSES.map(c=>Journey.overall(c.id)));
    const relics=Relics.count(),town=Town.city().levels.reduce((sum,v)=>sum+v,0);
    const records=Object.assign({},...CLASSES.map(c=>SAVE.journeys[c.id].records));
    const cleared=paths.filter(id=>records[id]>=1).length;
    const baseTitles=collections.flatMap(([group,base,names,goals])=>names.map((name,i)=>{
      let value=0,need=goals?.[i]||0,rule='最初から使用可能';
      if(base===110){
        value=wave;rule=Journey.waveLabel(need)+'に到達';
        if(need>Descent.end){value=Math.max(0,value-Descent.end);need-=Descent.end;}
      }
      if(base===120){value=relics;rule='通常秘宝 '+need+'種類';}
      if(base===130){value=town;rule='施設合計 Lv.'+need;}
      if(base===140){value=cleared;rule=need+'系統で無限編W1突破';}
      if(base===150){
        const c=CLS[jobs[i]];
        value=masteryLevel(c.id).lv;need=5;rule=c.name+' 熟練Lv.5';
      }
      if(base===184){
        const c=CLS[jobs[i%jobs.length]];
        value=masteryLevel(c.id).lv;need=i<jobs.length?50:100;rule=c.name+' 熟練Lv.'+need;
      }
      if(base===160){
        const c=CLS[jobs[Math.floor(i/3)]],ev=EVOS[c.id].find(e=>e.id===paths[i]);
        value=unlocked(c,ev);need=EVO_MAX;rule=evoName(ev,need)+'に進化';
      }
      return {group,id:base+i,name,value,need,rule,available:value>=need};
    }));
    const value=masteredJobs();
    baseTitles.push({group:'熟練度',id:158,name:MASTERY_ALL_TITLE,value,need:jobs.length,rule:'全職業で熟練Lv.100',available:value===jobs.length});
    return baseTitles.concat(HuntTitles.all.map(t=>{
      const count=SAVE.bestiary[t.key];
      return {...t,value:count||0,available:count>=t.need,unseen:count==null,rule:t.monster+' '+num(t.need)+'体'};
    }));
  }
  const effect=(k,n)=>['攻撃力','獲得経験値','ウェーブ突破G','最大HP'][k]+' +'+grade(n)*[1,2,2,1][k]+'%';
  const current=()=>{
    const h=SAVE.social?.honors;
    return h?.until>Date.now()&&Array.isArray(h.ranks)&&h.ranks.length===4?h:null;
  };
  function apply(up){
    const h=current();
    if(!h)return;
    const [attack,xp,gold,hp]=h.ranks.map(grade);
    if(!attack&&!xp&&!gold&&!hp)return;
    up.honor={until:h.until,atk:attack/100,xp:xp/50,gold:gold*2,plate:hp/100};
    up.atk+=up.honor.atk;up.xp+=up.honor.xp;up.plate+=up.honor.plate;
  }
  const awards=ranks=>ranks.map((n,k)=>grade(n)?'<div class="honor-award">'+honorFrame(title(k,n))+
    '<span>'+effect(k,n)+'</span></div>':'').filter(Boolean);
  function summary(){
    const h=current(),items=h&&awards(h.ranks);
    return items?.length?'<h4>ランキング称号</h4>'+items.join(''):'';
  }
  const num=n=>n.toLocaleString('ja-JP');
  const format=(k,v)=>k===4?'W'+num(Math.max(0,v-Descent.end)):[Journey.waveLabel(v),v+' / 30',num(v)+' G',v+' / 90'][k];
  const stamp=t=>new Date(t).toLocaleDateString('ja-JP',{timeZone:'Asia/Tokyo',month:'long',day:'numeric'});
  const body=()=>$('rankBody');
  const btn=(op,text,value='',style='')=>'<button type="button" class="btn '+style+'" data-rank="'+op+'" data-value="'+value+'">'+text+'</button>';
  const wide=(op,text,v)=>btn(op,text,v,'primary rank-wide');
  let state,category=0,page=0,busy=false,focus='',scroll=0,timer;
  let job,form,collapsed=false;
  const pathName=()=>evoName(form,EVO_MAX);
  const best=(c,ev)=>SAVE.journeys[c.id].records[ev.id]||0;
  const preferred=c=>EVOS[c.id].reduce((a,e)=>best(c,e)>best(c,a)?e:a);
  function navigation(b){
    const active=category===4;
    const tabs=labels.map((s,k)=>{
      const rank=b.places?.[k];
      return '<button type="button" data-rank="category" data-value="'+k+'" aria-pressed="'+(k===category)+'">'+s+
        (state.enrolled?'<span>'+(rank?num(rank)+'位':'―')+'</span>':'')+'</button>';
    }).join('');
    const more='<button type="button" class="rank-infinite" data-rank="category" data-value="4" aria-pressed="'+active+'" aria-expanded="'+(active&&!collapsed)+'">'+
      '<b><i aria-hidden="true">∞</i> 無限編</b><span>'+(active?job.name+' ・ '+pathName():'進化先別ランキング　24種')+'</span>'+
      '<i aria-hidden="true">'+(active?(collapsed?'＋':'−'):'›')+'</i></button>';
    return '<div class="rank-switch"><nav aria-label="総合4部門とあなたの順位">'+tabs+'</nav>'+more+'</div>';
  }
  function picker(){
    const choice=(kind,id,on,label)=>'<button type="button" data-rank="'+kind+'" data-value="'+id+'" aria-pressed="'+on+'">'+label+'</button>';
    return '<div class="rank-jobs" role="group" aria-label="職業">'+CLASSES.map(c=>choice('job',c.id,c===job,c.name)).join('')+'</div>'+
      '<div class="rank-paths" role="group" aria-label="進化先とあなたの最高突破">'+EVOS[job.id].map(ev=>{
        const n=best(job,ev);
        return choice('path',ev.id,ev===form,evoName(ev,EVO_MAX)+'<span>'+(n?'自己最高 W'+num(n):'自己記録なし')+'</span>');
      }).join('')+'</div>';
  }
  function status(s=''){$('rankMessage').hidden=!s;$('rankMessage').textContent=s;}
  function welcome(){
    return '<section class="rank-intro"><h3>冒険者の記録</h3><p>総合4部門と無限編の進化先別ランキングを見られます。総合4部門では次の2週間に役立つ称号を獲得できます。</p>'+
      '<label for="rankName">冒険者名</label><input id="rankName" maxlength="12" autocomplete="off" placeholder="12文字以内・変更不可">'+
      '<p>フレンド・市場と共通の登録です。本名は避けてください。登録すると所持金、秘宝の個数、フレンド、取引履歴がサーバーに保存されます。この端末のセーブを消すと復元できません。</p>'+
      Friends.consent+wide('join','規約に同意して登録')+'<p>登録後に参加を選ぶまで、記録は掲載されません。</p></section>';
  }
  function badge(p){
    const n=p.rank;
    return '<b class="rank-number" data-medal="'+(n<=3?n:0)+'">'+(n?n+'位':'圏外')+'</b>';
  }
  function featuredTitle(p,look){
    if(honors.has(look.honor))return honors.get(look.honor);
    const k=look.honor?look.honor-1:p.titles.findIndex(grade);
    return grade(p.titles[k])?title(k,p.titles[k]):'';
  }
  function entry(p,mine=false){
    const look=p.look||initial,honor=featuredTitle(p,look);
    const {c,ev,stage}=portraitOf(p,look);
    const avatar=ev?evoName(ev,stage):c.name;
    const caption=honor?'<small class="rank-honor">'+honorFrame(honor)+'</small>':
      '<small>'+avatar+(!ev&&c===CLASSES[p.job]?' ・ 熟練 Lv.'+p.lv:'')+'</small>';
    const score=format(category,category===4?p.best:p.stats[category]);
    return '<button type="button" class="rank-line'+(mine?' rank-self':'')+(score.length>9?' rank-long':'')+
      '" data-rank="profile" data-value="'+p.id+'" data-edge="'+look.frame+'">'+badge(p)+
      emblem(look.frame,'rank-icon',avatar)+
      '<span class="rank-name"><b>'+(mine?'あなた':p.name)+'</b>'+caption+'</span><strong>'+score+'</strong></button>';
  }
  // 画面から離れた行のために、全職業の進化画像を先読みしない。
  let rowObserver;
  function drawEntries(b){
    const players=new Map(b.items.map(p=>[p.id,p]));
    players.set(b.me.id,b.me);
    function draw(canvas){
      const p=players.get(canvas.closest('[data-rank="profile"]').dataset.value);
      drawPortrait(canvas,portraitOf(p,p.look||initial));
    }
    rowObserver=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver((entries,observer)=>{
      for(const {target,isIntersecting} of entries){
        if(!isIntersecting||!target.isConnected)continue;
        observer.unobserve(target);
        draw(target);
      }
    },{root:body(),rootMargin:'72px 0px'});
    for(const canvas of body().querySelectorAll('.rank-avatar')){
      if(rowObserver)rowObserver.observe(canvas);
      else draw(canvas);
    }
  }
  function rules(){
    if(category===4)return '<details class="rank-guide"><summary>無限編の集計方法</summary>'+
      '<p>無限編で出発時に選んだ系統ごとに、最後まで突破した最高ウェーブを競います。旧W101は無限編W1として引き継ぎます。通常編・試練・深淵の門は対象外です。</p>'+
      '<p>進化先別の集計開始前の記録は含みません。ホームに戻るか「更新」で自己ベストを同期します。隔週土曜0時に集計が切り替わり、参加中は次の同期で再掲載されます。同記録は同順位です。</p>'+
      '<p>称号と効果の対象は総合4部門です。30秒以内に同じ一覧を見直すときは「更新」で最新の順位を確認できます。</p></details>';
    return '<details class="rank-guide"><summary>称号と効果・集計方法</summary><p>隔週土曜 0時（日本時間）に締め切り、確定した上位10位に次の14日間、称号と効果を自動付与。複数部門の効果は重なります。</p>'+
      [1,2,4].map((n,i)=>'<div><small>'+['1位','2〜3位','4〜10位'][i]+'</small>'+honorFrame(title(category,n))+'<span>'+effect(category,n)+'</span></div>').join('')+
      '<p>ウェーブ部門では通常編W100の次に無限編W1からの最高到達を集計します。他の部門は通常秘宝の収集種類、所持ゴールド、全18施設の合計Lvを使います。ゴールドは最終同期時の残高です。0は対象外、同点は同順位です。</p>'+
      '<p>ホームに戻るか「更新」で同期します。取得した順位は最長30秒間再利用します。「更新」を押すと最新の順位が表示されます。参加中は次期も同期すると自動参加します。新しい効果は同期後の冒険から有効です。</p></details>';
  }
  function settings(){
    return btn('reception',state.closed?'フレンド申請　受付停止中':'フレンド申請　受付中','','ghost rank-wide')+
      (state.enrolled?btn('leave','ランキングへの掲載を停止','','ghost rank-wide'):'');
  }
  function render(){
    if(!state)return;
    rowObserver?.disconnect();
    const b=state.board,mine=b.me;
    category=b.category;page=b.page;
    const rows=b.items.map(p=>entry(p,p.id===state.id)).join('');
    const endless=category===4;
    const showMine=mine.stats&&(!endless||mine.rank)&&!b.items.some(p=>p.id===state.id);
    const owned=awards(mine.titles);
    const until=stamp(b.until)+' 0時';
    const disclosure='<p>参加すると冒険者名・ID、編集したプロフィールとひとこと、職業・熟練度、総合4部門と無限編の進化先別記録、所持称号を他の冒険者に公開します。街の配置や取引履歴は公開されません。</p>';
    const label=endless?pathName()+'　最高突破':labels[category];
    body().innerHTML='<div class="rank-dates"><strong>'+(state.enrolled?'自分の順位':'集計中')+'</strong> '+stamp(b.until-14*86400000)+' 〜 '+until+'（日本時間）</div>'+
      navigation(b)+(endless&&!collapsed?picker():'')+
      (state.enrolled&&mine.stats?(showMine?entry(mine,true):''):'<details class="rank-opt"><summary>ランキングに参加する</summary>'+disclosure+wide('enter','公開して参加する')+'</details>')+
      '<div class="rank-label"><strong>'+label+'　'+num(b.total)+'人</strong>'+btn('profile','マイプロフィール ›',state.id,'ghost rank-mine')+'</div>'+
      (rows||'<p class="rank-empty">'+(endless?'まだ記録がありません。<br>'+pathName()+'の系統を選び、無限編W1を突破すると記録されます。':'この部門にはまだ記録がありません。')+'</p>')+
      ((page||b.total>20)?'<div class="rank-pager">'+(page?btn('page','前へ',page-1):'')+'<span>'+(page+1)+' / '+Math.max(1,Math.ceil(b.total/20))+'</span>'+((page+1)*20<b.total?btn('page','次へ',page+1):'')+'</div>':'')+
      '<section class="rank-awards"><h3>総合4部門の所持称号</h3>'+(owned.length?owned.join('')+'<small>'+until+'まで有効</small>':'<p>前期の入賞称号はありません。</p>')+'</section>'+
      rules()+settings();
    body().scrollTop=0;
    if(focus)profile(focus);
    if(!focus)drawEntries(b);
    clearTimeout(timer);
    const delay=b.until-Date.now();
    if(delay>0)timer=setTimeout(()=>{if(!busy&&$('leaderboard').open){page=0;focus='';refresh();}},delay+1000);
  }
  // 一覧とプロフィールで同じキャラ・進化段階・称号の表示設定を使う。
  const scenes=[
    ['深淵の門','entrance','44%'],['星の回廊','home','38%'],
    ['港町','town-harbor','42%'],['城塞','town-fortress','27%'],
    ['王宮','town-palace','22%'],['伝説の都','town-legend','23%'],
    ['桜月夜'],['溶岩の城'],['精霊の森'],['氷の宮殿'],['星見の書庫'],['紫の蝕']
  ];
  const frames=['黄金','翡翠','紫水晶','紅玉','天翼','魔角','氷晶','獄炎',
    '三日月','桜花','古樹','歯車','聖盾','星詠','鳥居','冥王'];
  function emblem(frame,kind,avatar){
    const size=avatar?112:kind==='rank-emblem'?240:144;
    const role=avatar?'class="rank-avatar" role="img" aria-label="'+avatar+'"':'aria-hidden="true"';
    // 4列×4段の装飾画を、保存済みの枠番号のまま参照する。
    const x=frame%4*100/3,y=Math.floor(frame/4)*100/3;
    return '<span class="avatar-art '+kind+'" data-edge="'+frame+'" style="background-position:'+x+'% '+y+'%">'+
      '<canvas '+role+' width="'+size+'" height="'+size+'"></canvas></span>';
  }
  // 2列×3段の原画。隣の景色が映らないよう境界の数ピクセルを除く。
  function scenery(i,thumb=false){
    // 見本は全12景の同じ比率の切り抜き。各街の大きな原画は選んだときだけ読む。
    if(thumb)return '<span class="vista" aria-hidden="true" style="background-position:'+
      i%3*50+'% '+Math.floor(i/3)*100/3+'%"></span>';
    const [,file,pos]=scenes[i];
    if(file){
      const src=file+'.webp'+(file==='town-harbor'?'?v=quay1':file.startsWith('town-')?'?v=refuge1':'');
      return '<img class="vista" alt="" src="art/'+src+'" style="object-position:50% '+pos+'">';
    }
    const tile=i-6,x=tile%2*768+3,y=Math.round(Math.floor(tile/2)*1024/3)+3;
    return '<svg class="vista" aria-hidden="true" viewBox="'+x+' '+y+' 762 334" preserveAspectRatio="xMidYMid slice">'+
      '<image width="1536" height="1024" href="art/profile-realms.webp"/></svg>';
  }
  const initial={hero:0,form:0,stage:0,scene:0,frame:0,honor:0,line:''};
  let draft,tab=0,decor=0,honorFilter='全種類',ownership='owned',huntKey='';
  const unlocked=(c,ev)=>Journey.endlessForm(c.id,ev.id)?EVO_MAX:evoGot(c.id,ev.id);
  function portraitOf(p,look){
    const route=category===4&&p.rank&&!look.hero;
    const c=look.hero?CLASSES[look.hero-1]:route?job:CLASSES[p.job]||CLS[SAVE.last]||CLASSES[0];
    const ev=route?form:EVOS[c.id][look.form-1],stage=route?EVO_MAX:look.stage;
    const visible=ev&&unlocked(c,ev)>=stage;
    const name=ev?c.name+' ・ '+evoName(ev,stage):c.name;
    return {c,ev:visible?ev:null,stage:visible?stage:0,name};
  }
  function card(p,look=p.look||initial){
    const {name}=portraitOf(p,look);
    const badge=featuredTitle(p,look);
    return '<section class="rank-person" data-edge="'+look.frame+'">'+scenery(look.scene)+
      emblem(look.frame,'rank-emblem')+
      '<div class="rank-identity">'+(badge?honorFrame(badge):'')+
      '<h3>'+p.name+'</h3><span>'+name+'</span><small>ID　'+p.id+'</small></div>'+
      '<div class="rank-motto" dir="auto"></div></section>';
  }
  function drawCard(p,look=p.look||initial){
    body().querySelector('.rank-motto').textContent=look.line;
    drawPortrait(body().querySelector('.rank-emblem canvas'),portraitOf(p,look));
  }
  function drawPortrait(canvas,{c,ev,stage}){
    // 初めて開く職業では、アトラスが読み込まれ次第、初期の姿から差し替える。
    const paint=()=>{
      paintHero(canvas,c.id,0,ev,stage);
      // 16個の試着用アイコンには同じ原画を共有。各枠で読み込み待ちを増やさない。
      if(canvas.closest('#lookPreview'))for(const target of body().querySelectorAll('.look-frames canvas')){
        const ctx=target.getContext('2d');
        ctx.clearRect(0,0,target.width,target.height);
        ctx.drawImage(canvas,0,0,target.width,target.height);
      }
    };
    paint();
    const sheet=ev?c.id:'heroes';
    if(!Art.sheet(sheet)){
      let left=60;
      const retry=()=>{
        if(!canvas.isConnected||!$('leaderboard').open)return;
        if(Art.sheet(sheet))paint();
        else if(--left)setTimeout(retry,100);
      };
      setTimeout(retry,100);
    }
  }
  const choice=(field,v,active,label)=>'<button type="button" data-rank="choose" data-field="'+field+
    '" data-value="'+v+'" aria-pressed="'+active+'">'+label+'</button>';
  function characterChoices(){
    const c=CLASSES[draft.hero-1],ev=c&&EVOS[c.id][draft.form-1];
    let html='<div class="look-jobs">'+CLASSES.map((cls,i)=>choice('hero',i+1,c===cls,
      '<canvas width="120" height="120" aria-hidden="true"></canvas>'+cls.name)).join('')+'</div>';
    if(c){
      html+='<h4>進化の姿</h4><div class="look-forms">'+choice('form',0,!ev,'初期')+
        EVOS[c.id].map((e,i)=>{
          const n=unlocked(c,e);
          return n?choice('form',i+1,ev===e,evoName(e,n)):'<button disabled>未解放</button>';
        }).join('')+'</div>';
      if(ev)html+='<div class="look-levels">'+EVO_LVS.map((lv,i)=>unlocked(c,ev)>i?
        choice('stage',i+1,draft.stage===i+1,'Lv.'+lv):'<button disabled>Lv.'+lv+'</button>').join('')+'</div>';
    }
    return html+'<div class="look-auto">'+choice('hero',0,!c,'ランキングの職業に合わせる')+'</div>'+
      '<p>進化した姿は、見る人がまだ解放していない場合、初期の姿で表示されます。</p>';
  }
  function decorationChoices(){
    const header='<div class="look-decor" role="group" aria-label="装飾の種類">'+
      choice('decor',0,!decor,'アイコン枠　'+frames.length)+choice('decor',1,!!decor,'背景　'+scenes.length)+'</div>';
    if(decor)return header+'<div class="look-scenes">'+scenes.map(([label],i)=>
      choice('scene',i,draft.scene===i,scenery(i,true)+label)).join('')+'</div>';
    return header+'<div class="look-frames">'+frames.map((label,i)=>
      choice('frame',i,i===draft.frame,emblem(i,'look-icon')+label)).join('')+'</div>';
  }
  function textChoices(){
    return '<label for="lookLine">ひとこと <span id="lookCount"></span></label>'+
      '<input id="lookLine" maxlength="64" autocomplete="off" placeholder="例　秘宝を集めています！">'+
      '<p>ランキング参加中は他のプレイヤーに公開されます。個人情報は書かないでください。</p>'+
      '<div class="look-auto">'+choice('tab',3,false,'称号を選ぶ　›')+'</div>';
  }
  function huntPicker(){
    const groups=new Map();
    for(const [key,{kind,monster,titles}] of HuntTitles.species){
      const kills=SAVE.bestiary[key];
      if(kills==null)continue;
      if(!huntKey)huntKey=key;
      const earned=titles.filter(t=>kills>=t.need).length;
      const option='<option value="'+key+'"'+(key===huntKey?' selected':'')+'>'+monster+'　'+num(kills)+'体撃破　('+earned+'/3)</option>';
      groups.set(kind,(groups.get(kind)||'')+option);
    }
    if(!groups.size)return '';
    return '<select id="huntFilter" aria-label="討伐対象">'+Array.from(groups,([kind,list])=>
      '<optgroup label="'+kind+'">'+list+'</optgroup>').join('')+'</select>';
  }
  function honorChoices(){
    const all=milestones();
    const ranked=state.board.me.titles.flatMap((rank,k)=>grade(rank)?
      [{id:k+1,...title(k,rank),rule:labels[k]+' '+rank+'位',available:true,group:'入賞'}]:[]);
    const groups=['全種類','魔物討伐',...collections.map(([group])=>group),'入賞'];
    const options=groups.map(group=>{
      const list=all.filter(row=>row.group===group);
      const count=group==='全種類'?'':group==='入賞'?'　'+ranked.length:
        '　'+list.filter(row=>row.available).length+' / '+list.length;
      return '<option'+(group===honorFilter?' selected':'')+' value="'+group+'">'+group+count+'</option>';
    }).join('');
    const hunting=honorFilter==='魔物討伐',picker=hunting?huntPicker():'';
    let group;
    if(honorFilter==='全種類')group=[...ranked,...all];
    else if(honorFilter==='入賞')group=ranked;
    else if(hunting)group=all.filter(row=>row.key===huntKey);
    else group=all.filter(row=>row.group===honorFilter);
    const held=group.filter(t=>t.available).length;
    const filters=[['all','すべて',group.length],['owned','獲得済み',held],['locked','未獲得',group.length-held]];
    const switches=filters.map(([key,label,count])=>'<button type="button" data-rank="ownership" data-value="'+key+
      '" aria-pressed="'+(ownership===key)+'">'+label+' <span>'+count+'</span></button>').join('');
    const rows=group.filter(t=>ownership==='all'||t.available===(ownership==='owned'));
    const unseen=rows.filter(t=>t.unseen).length;
    // 「自動」は先頭の入賞称号。保存済みの装着とプレビュー中の選択は区別する。
    const equipped=state.board.me.look?.honor||ranked[0]?.id;
    const preview=draft.honor||ranked[0]?.id;
    const items=rows.filter(t=>!t.unseen).map(row=>{
      const {id,rule,available,value,need}=row;
      const item=honors.get(id)||row;
      const mark=!available?'locked':id===equipped?'equipped':id===preview?'preview':'owned';
      const goal=hunting?num(need)+'体':rule;
      const progress=available?'':'<span class="honor-progress">'+(hunting?'あと'+num(need-value)+'体':num(value)+' / '+num(need))+'</span>';
      const caption='<span class="honor-meta">'+honorMark(mark)+'<em data-rarity="'+item.rarity+'">'+RARITY[item.rarity].name+
        '</em></span>'+honorFrame(item)+'<small>'+goal+progress+'</small>';
      if(!available)return '<button type="button" disabled>'+caption+'</button>';
      return choice('honor',id,draft.honor===id,caption);
    }).join('');
    let empty=ownership==='owned'?'この種類の称号はまだ獲得していません。':'この種類の未獲得の称号はありません。';
    if(honorFilter==='入賞')empty='総合4部門で10位以内に入ると、次の2週間だけ選べます。';
    if(hunting&&!picker)empty='魔物に出会うと、その魔物の称号が表示されます。';
    return '<div class="honor-tools"><select id="honorFilter" aria-label="称号の種類">'+options+'</select>'+
      choice('honor',0,!draft.honor,'自動')+choice('honor',5,draft.honor===5,'非表示')+'</div>'+
      picker+'<div class="honor-states" role="group" aria-label="獲得状況で絞り込み">'+switches+'</div>'+
      (items?'<div class="look-honors'+(hunting?' hunt-choices':'')+'">'+items+'</div>':unseen?'':'<p>'+empty+'</p>')+
      (unseen?'<p>未遭遇の魔物の称号 '+unseen+'種は、初めて出会ったときに表示されます。</p>':'')+
      '<p>自動では入賞称号を優先します。表示を変えても、入賞による能力ボーナスは変わりません。</p>';
  }
  function validLine(){
    const text=draft.line.trim().normalize('NFC');
    return [...text].length<=32&&!/[\p{Cc}\p{Cs}\p{Bidi_Control}<>]/u.test(text);
  }
  function updateLine(){
    draft.line=$('lookLine').value;
    const text=draft.line.trim().normalize('NFC');
    $('lookCount').textContent=[...text].length+' / 32';
    $('lookLine').setAttribute('aria-invalid',String(!validLine()));
    body().querySelector('.rank-motto').textContent=text;
    status(validLine()?'':'32文字以内で入力してください。半角の < > や制御文字は使えません。');
  }
  function editPanel(resetScroll=false){
    const panel=$('lookOptions'),top=resetScroll?0:panel.scrollTop;
    $('lookPreview').innerHTML=card(state.board.me,draft);
    $('lookTabs').innerHTML=['キャラ','背景・枠','自己紹介','称号'].map((s,i)=>choice('tab',i,tab===i,s)).join('');
    panel.innerHTML=[characterChoices,decorationChoices,textChoices,honorChoices][tab]();
    drawCard(state.board.me,draft);
    if(tab===3)$('honorFilter').onchange=e=>{honorFilter=e.target.value;ownership='all';editPanel(true);};
    if($('huntFilter'))$('huntFilter').onchange=e=>{huntKey=e.target.value;ownership='all';editPanel(true);};
    if(tab===0)panel.querySelectorAll('canvas').forEach((el,i)=>paintHero(el,CLASSES[i].id));
    if(tab===2){
      $('lookLine').value=draft.line;
      $('lookLine').oninput=updateLine;
      updateLine();
    }
    panel.scrollTop=top;
  }
  function editProfile(start=0,key=''){
    clearTimeout(timer);
    decor=0;
    draft={...initial,...state.board.me.look};tab=start;honorFilter=key?'魔物討伐':'全種類';ownership=key?'all':'owned';
    const current=HuntTitles.all.find(t=>t.id===draft.honor);
    huntKey=key||(current&&SAVE.bestiary[current.key]!=null?current.key:'');
    if(draft.honor>=1&&draft.honor<=4&&!grade(state.board.me.titles[draft.honor-1]))draft.honor=0;
    $('rankHeading').textContent='プロフィール編集';
    $('rankRefresh').hidden=true;$('rankClose').textContent='キャンセル';
    body().innerHTML='<div class="look-editor"><div id="lookPreview"></div>'+
      '<div id="lookTabs" role="group" aria-label="編集項目"></div><div id="lookOptions"></div>'+
      '<div class="look-actions">'+btn('resetLook','初期設定に戻す','','ghost')+
      btn('saveLook',state.enrolled?'保存して公開':'保存する','','primary')+'</div></div>';
    editPanel(true);
  }
  function stopEdit(){
    draft=null;
    $('rankHeading').textContent='ランキング';$('rankRefresh').hidden=false;$('rankClose').textContent='閉じる';
  }
  function choose(field,n){
    if(field==='decor'){decor=n;return editPanel(true);}
    if(field==='tab')tab=n;
    else{
      if(draft[field]===n)return;
      draft[field]=n;
      if(field==='hero')draft.form=draft.stage=0;
      if(field==='form'){
        const c=CLASSES[draft.hero-1];
        draft.stage=n?unlocked(c,EVOS[c.id][n-1]):0;
      }
    }
    editPanel(field==='tab');
    if(field==='form'&&n)$('lookOptions').querySelector('.look-levels').scrollIntoView({block:'nearest'});
  }
  function profile(id){
    const b=state.board,own=id===state.id,p=own?b.me:b.items.find(i=>i.id===id);
    if(!p||(!own&&!p.stats)){focus='';return;}
    rowObserver?.disconnect();
    focus=id;
    const rel=state.links[id]?.status;
    const endless=category===4&&p.rank;
    const call=own?settings():rel==='friend'?'<p>フレンド登録済み</p>':rel==='out'?'<p>申請中です</p>':rel==='in'?
      wide('approve','届いた申請を承認')+btn('decline','申請を辞退','','ghost rank-wide'):
      p.closed?'<p>フレンド申請を受け付けていません。</p>':wide('request','フレンド申請を送る');
    body().innerHTML='<div class="rank-actions">'+btn('back','‹ 一覧に戻る','','ghost')+
      (own?btn('edit','プロフィール編集','','primary'):'')+'</div>'+card(p)+
      (own?btn('equip','<span>✦　称号を選ぶ</span><span>常設 '+milestones().filter(row=>row.available).length+' / '+honors.size+'　›</span>','','ghost honor-open'):'')+
      (endless?'<div class="rank-path-result"><span>無限編　'+job.name+' ・ '+pathName()+'</span><b>'+num(p.rank)+'位　'+format(4,p.best)+'</b></div>':'')+
      (own?'':call)+(p.stats?'<dl><div><dt>最高到達の職業</dt><dd>'+CLASSES[p.job].name+'　熟練 Lv.'+p.lv+'</dd></div>'+
        p.stats.map((v,k)=>'<div><dt>'+metrics[k]+'</dt><dd>'+format(k,v)+'</dd></div>').join('')+'</dl>':
        '<p>現在は非公開です。ランキングに参加するとプロフィールと戦績が公開されます。</p>')+
      '<section class="rank-awards"><h3>入賞称号と効果</h3>'+(awards(p.titles).join('')||'<p>前期の入賞称号はありません。</p>')+'</section>'+(own?call:'');
    if(!own)body().insertAdjacentHTML('beforeend',Friends.controls(id));
    drawCard(p);
    body().scrollTop=0;
  }
  async function refresh(cmd,message='',force=false){
    if(busy)return;
    if(!SAVE.social&&!cmd){body().innerHTML=welcome();status();return;}
    busy=true;status('記録を確認しています…');$('leaderboard').setAttribute('aria-busy','true');
    try{
      const result=await Friends.ranking(cmd,{category,page,path:category===4?form.id:undefined},force);
      if(cmd?.op==='profile'){
        if(result.note){status(result.note);return;}
        stopEdit();
      }
      state=result.state;
      render();status(result.note||message);
    }catch(e){
      // 閲覧だけの通信失敗では、表示中の一覧と選択中の進化先を一致させる。
      if(state){
        const b=state.board;
        category=b.category;page=b.page;
        if(category===4){
          job=CLASSES.find(c=>EVOS[c.id].some(ev=>ev.id===b.path));
          form=EVOS[job.id].find(ev=>ev.id===b.path);
        }
      }
      if(SAVE.social?.pending||!state&&SAVE.social){
        stopEdit();
        body().innerHTML='<p>接続後に、保留中の操作も確認します。</p>'+wide('reload','再接続する');
      }
      status(e.message);
    }finally{busy=false;$('leaderboard').removeAttribute('aria-busy');}
  }
  function click(e){
    if(!busy&&e.target.closest('[data-safe]'))return Friends.moderate(e,(cmd,msg)=>{if(cmd.op==='block')focus='';refresh(cmd,msg,true);});
    const b=e.target.closest('[data-rank]');if(!b||busy)return;
    const {rank:op,value}=b.dataset;status();
    if(op==='edit'&&focus===state.id)return editProfile();
    if(op==='equip'&&focus===state.id)return editProfile(3);
    if(op==='ownership'&&draft){ownership=value;return editPanel(true);}
    if(op==='choose'&&draft)return choose(b.dataset.field,+value);
    if(op==='resetLook'&&draft){draft={...initial};return editPanel(true);}
    if(op==='saveLook'&&draft){
      if(!validLine()){tab=2;editPanel(true);$('lookLine').focus();return;}
      const look={...draft,line:draft.line.trim().normalize('NFC')};
      const reset=Object.keys(initial).every(k=>look[k]===initial[k]);
      const item=look.honor>=100&&milestones().find(row=>row.id===look.honor);
      if(item&&!item.available&&look.honor!==state.board.me.look?.honor){status('この称号はまだ獲得していません。');return;}
        const proof=item&&item.need&&(item.id>=150||!state.enrolled)?{milestone:item.value+([114,115].includes(item.id)?Descent.end:0)}:{};
      return refresh({op:'profile',look:reset?null:look,...proof},'プロフィールを保存しました。');
    }
    if(op==='profile'){scroll=body().scrollTop;profile(value);return;}
    if(op==='back'){focus='';render();body().scrollTop=scroll;return;}
    if(op==='page')page=+value;
    if(op==='category'){
      if(+value===4&&category===4){collapsed=!collapsed;render();return;}
      collapsed=false;category=+value;page=0;
    }
    if(op==='job'){if(job===CLS[value])return;job=CLS[value];form=preferred(job);page=0;}
    if(op==='path'){form=EVOS[job.id].find(ev=>ev.id===value);page=0;}
    if(op==='join')return refresh({op,name:$('rankName').value.trim()});
    if(op==='enter'||op==='leave'){
      focus='';page=0;
      return refresh({op:'participate',enabled:op==='enter'},op==='enter'?'参加しました。':'現在の記録を非公開にしました。');
    }
    if(op==='reception')return refresh({op,closed:!state.closed},state.closed?'受付を再開しました。':'新規の申請を停止しました。');
    if(op==='request'||op==='approve'||op==='decline')return refresh({op:op==='decline'?'remove':op,peer:focus},
      {request:'申請を送りました。',approve:'フレンドになりました。',decline:'申請を辞退しました。'}[op]);
    return refresh();
  }
  async function openBoard(key=''){
    if(busy)return;
    state=null;category=page=scroll=0;focus='';body().replaceChildren();
    job=CLS[SAVE.last]||CLASSES[0];form=preferred(job);
    $('leaderboard').showModal();
    await refresh();
    if(key&&state&&$('leaderboard').open){
      focus=state.id;
      editProfile(3,key);
    }
  }
  function init(){
    const dialog=$('leaderboard');
    $('openRanking').hidden=false;
    $('openRanking').onclick=()=>openBoard();
    function cancelEdit(){
      if(busy)return;
      stopEdit();status();render();
    }
    $('rankClose').onclick=()=>draft?cancelEdit():dialog.close();
    dialog.oncancel=e=>{if(draft){e.preventDefault();cancelEdit();}};
    $('rankRefresh').onclick=()=>refresh(undefined,'',true);
    dialog.onclose=()=>{clearTimeout(timer);rowObserver?.disconnect();stopEdit();};
    body().onclick=click;
  }
  return {init,apply,summary,openHunt:openBoard};
})();
