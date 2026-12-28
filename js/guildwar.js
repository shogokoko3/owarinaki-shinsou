'use strict';
// 開発版だけが読み込む。共有するのは対抗戦の所属・寄付・戦績のみ。
const GuildWar=(()=>{
  const endpoint='https://abyss-exchange-shogokoko3.shogokoko3.chatgpt.site/guild-dev';
  const gates=[
    ['血戦の門','flamebeast','5分の殲滅戦。通常1点、精鋭15点、毎分のボス150点。'],
    ['王獣の門','hydra','5分の総ダメージ。両角を壊して本体を弱らせ、変身と増援を迎え撃とう。'],
    ['永劫の門','abysseye','最長10分。30秒ごとに敵が強化され、安全圏が縮小。同秒なら撃破数で決着。']
  ];
  const beasts=[
    ['紅蓮竜','flamebeast','周囲を焼き払う','#ff8453'],['氷晶竜','frostwyrm','広域を凍らせて減速','#82e5ff'],
    ['雷鳴獣','thunderbird','近い敵を連鎖攻撃','#fff09b'],['冥界の獣','demonlord','倒した魔物を死霊にする','#b58dff'],
    ['聖光獣','fallen','一定時間、攻撃を防ぐ','#fff0ca'],['深淵の魔眼','abysseye','ボス・精鋭への与ダメージ増加','#f7a8ff']
  ];
  const rooms=[['ギルド本部','各施設の上限と守護獣の育成枠が拡大'],['作戦会議室','レベルごとに作戦を解放'],
    ['勇者の石像','攻撃力＋1％'],['守護の祭壇','最大HP＋2％'],['魔力の泉','スキル短縮＋1％'],
    ['星獣の庭','仲間のHP・威力＋2％'],['宝物庫','戦報のG・素材＋2％'],['英雄の殿堂','戦績を最大26期まで展示']];
  const plans=['作戦なし','総攻撃　攻撃＋5％','鉄壁防衛　被ダメージ−8％','魔力解放　短縮＋8％','百獣進軍　仲間の威力＋15％','一点突破　指定門で攻撃＋10％'];
  const ranks=['ブロンズ ・ 鉄の旗団','シルバー ・ 白銀の騎士団','ゴールド ・ 黄金の盟約','プラチナ ・ 星冠の軍勢','ダイヤモンド ・ 深淵の覇者','マスター ・ 神域の征服者','レジェンド ・ 永劫の王者'];
  const tabs=['三門','団員','拠点','戦報'];
  const num=n=>n.toLocaleString('ja-JP');
  const day=t=>new Date(t).toLocaleDateString('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric'});
  const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
  const btn=(op,name,main=false,disabled=false)=>'<button type="button" data-war="'+op+'" class="btn'+(main?' primary':'')+'" '+(disabled?'disabled':'')+'>'+name+'</button>';
  const select=(id,label,values,v)=>'<label class="g-select">'+label+'<select id="'+id+'">'+values.map((x,i)=>'<option value="'+i+'" '+(v===i?'selected':'')+'>'+x+'</option>').join('')+'</select></label>';
  const card=html=>'<section class="g-box">'+html+'</section>';
  const row=html=>'<div class="war-row">'+html+'</div>';
  const art=id=>'<canvas data-wart="'+id+'" width="144" height="144" aria-hidden="true"></canvas>';
  const outcome=n=>['敗北','引き分け','勝利'][n+1];
  const where=()=>SAVE.guild?.war||{};
  const head=()=>document.querySelector('#guildContent .war');
  const format=(i,n)=>num(n)+[' 点',' ダメージ',' 秒'][i];
  const who=p=>p.name+' <small>· '+p.tag.slice(0,4)+'</small>';
  const crest=g=>'<b class="'+(g.champ?'war-crown':'')+'">'+g.name+'</b>';
  let state=null,page=0,gate=0,hero=0,evo=0,busy=false,notice='',result='',ask='',showDrop=false;
  function commit(war,grant){
    const guild={...SAVE.guild,war},next={...SAVE,guild};
    if(grant){
      next.gold+=grant.gold||0;
      next.smithy={...SAVE.smithy,stone:SAVE.smithy.stone+(grant.stone||0),iron:SAVE.smithy.iron+(grant.iron||0)};
      guild.medals=(guild.medals||0)+(grant.medals||0);
      if(grant.prism)guild.owned={...guild.owned,prism:true};
      if(grant.skin)guild.warSkins={...guild.warSkins,[grant.skin]:true};
      if(Number.isInteger(grant.relic)){
        const id=grant.relic,r=SAVE.relics[id]||{wave:0,n:0,owned:0};
        next.relics={...SAVE.relics,[id]:{...r,n:r.n+1,owned:r.owned+1}};
      }
    }
    if(Guild.training()||!writeSave(next,true))throw Error('保存できません。ほかのタブを閉じて再読み込みしてください。');
    SAVE=next;
    if(grant)Training.balance();
  }
  function loot(p){
    return [p.gold&&num(p.gold)+' G',p.medals&&'徽章 '+p.medals+'枚',p.iron&&'鍛鉄 '+p.iron,p.stone&&'強化石 '+p.stone,
      p.boxes&&'宝箱 '+p.boxes+'個',p.prism&&'限定秘宝　三門の星晶',p.skin&&(p.skin==='armor'?'外装　永劫の夜衣':'外装　王獣の雷牙'),
      Number.isInteger(p.relic)&&'秘宝　'+Relics.label(p.relic)].filter(Boolean).join(' ・ ');
  }
  function refresh(reset=false){
    if(head()&&$('modeDialog').open)Guild.tab(7,!reset);
  }
  // Persist a command before sending it. Retrying the same nonce recovers the exact grant.
  async function sync(op='read',args={}){
    if(busy||!GoldWallet.unlimited||Guild.training())return;
    busy=true;notice='';ask='';showDrop=false;
    const old=where(),token=old.token||random();
    let cmd=old.pending||{...args,op};
    try{
      if(!old.pending&&op!=='read'){
        cmd={...cmd,seq:(state?.me?.seq||0)+1,nonce:random()};
        commit({...old,token,pending:cmd});
      }
      refresh();
      const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
      let reply;
      try{
        const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain'},credentials:'omit',
          body:JSON.stringify({...cmd,token}),signal:controller.signal});
        if(!r.ok)throw Error();
        reply=await r.json();
      }finally{clearTimeout(timeout);}
      if(reply.error){
        if(where().pending)commit({...where(),pending:null});
        notice=reply.error;
        if(cmd.op!=='read')state=null;
        return;
      }
      const me=reply.me;
      if(!reply.clock||!Array.isArray(reply.list))throw Error();
      if(cmd.op!=='read'&&me?.seq!==cmd.seq)throw Error();
      const grant=['claim','open'].includes(cmd.op)?me.grant:null;
      const crown=me?.champ?reply.clock.end:0;
      if(where().pending||crown!==(where().crown||0))
        commit({...where(),pending:null,crown,wear:crown&&where().wear,latest:grant||where().latest},grant);
      state=reply;decorate();
      if(me?.gate!=null&&cmd.op!=='finish')gate=me.gate;
      if(grant){notice=loot(grant);showDrop=cmd.op==='open';page=3;}
      else if(cmd.op==='finish')notice=me.best?'記録を送信しました。自己ベスト　'+format(me.gate,me.best.score):'前期の記録を送信しました。';
      else if(cmd.op==='start'&&me.ticket&&head()&&$('modeDialog').open){launch(me.ticket);return;}
      else if(cmd.op==='create'||cmd.op==='join'){notice='ギルドに参加しました。';page=1;}
      else if(cmd.op==='donate')notice='資材を寄付しました。';
      else if(cmd.op!=='read')notice='更新しました。';
    }catch(e){
      notice=(e.message?.startsWith('保存')?e.message:'通信できません。'+(where().pending?'「再送」で同じ操作を確認できます。':'練習はオフラインでも遊べます。'));
    }finally{busy=false;refresh(showDrop||!!notice&&op!=='donate'&&op!=='raise');}
  }
  function lobby(){
    const me=state?.me,g=state?.group;
    if(!state)return '<p>接続後に団員や募集を確認できます。</p>';
    if(!g)return Guild.panorama(7,'団員募集','仲間を集めて三門へ')+
      card('<p>名前・戦績は共有されます。個人情報は入力しないでください。</p>'+
      (me?'<p>'+who(me)+'</p>':'<label>団員名<input id="warName" maxlength="12" placeholder="団員名（12文字まで）"></label>')+
      '<label>新しいギルド名<input id="warTitle" maxlength="12" placeholder="設立する場合のみ"></label>'+
      btn('create','設立する　100,000 G',true)+'<small>開発版ではゴールド・素材は消費しません。</small>')+
      '<h3>募集中のギルド</h3>'+(state.list.filter(x=>!x.locked&&x.size<20).map(x=>card(row(crest(x)+'<span>'+x.size+' / 20人</span>')+
        '<p>'+ranks[x.tier]+'</p>'+btn('join:'+x.id,'加入する'))).join('')||'<p>現在、募集はありません。</p>');
    return Guild.panorama(7,'ギルド酒場','団員 '+g.size+' / 20人',Guild.meter(g.size,20,'団員数'))+
      card(row('<h3>'+crest(g)+'</h3><span>'+g.rating+' pt</span>')+'<small>'+ranks[g.tier]+'</small>'+
      (g.locked?'<p>対戦中は団員を固定しています。</p>':state.clock.battle?'<p>今期の組み合わせは確定済みです。次期の準備期間に登録できます。</p>':
      '<p>'+(g.ready?'登録済み。締め切り時に団員5人以上で組み合わせの対象です。':'5人以上で団長が対戦登録できます。奇数組の場合は休戦になることがあります。')+'</p>'+
      (me.master?btn('ready',g.ready?'今期の登録を取り消す':'今期の対戦に登録',!g.ready,g.size<5):''))+
      g.members.map((p,i)=>'<details class="war-person'+(p.champ?' crowned':'')+'"><summary>'+
        (i===0?'団長　':'')+who(p)+(p.tag===me.tag?'　自分':'')+'</summary>'+
        '<div class="war-pick"><span class="avatar-art" data-edge="'+(p.champ?4:1)+'" style="background-position:'+(p.champ?'0 33.333%':'33.333% 0')+'">'+
        '<canvas data-member="'+i+'" width="150" height="150"></canvas></span><div>'+
        (p.champ?'<b class="war-crown">前期優勝</b><br>':'')+(p.gate==null?'未出撃':gates[p.gate][0])+
        (p.best?'<br>'+EVOS[CLASSES[p.best.hero].id][p.best.evo].names[4]+' ・ '+format(p.gate,p.best.score):'')+
        '<small>寄付 '+p.given+'回</small></div></div></details>').join('')+
      (ask==='leave'?'<p>'+(g.size===1?'最後の団員が脱退すると拠点や戦績も失われます。':me.master?'次の団員に団長を引き継ぎます。':'このギルドから脱退します。')+'</p>'+row(btn('cancel','戻る')+btn('leave','脱退を確定')):btn('quit','脱退する',false,g.locked)));
  }
  function contest(){
    const g=state?.group,m=g?.match,me=state?.me;
    const rank=m?.gates[gate],fixed=me?.gate!=null&&gate!==me.gate;
    const board=m?card(row(crest(g)+'<strong>'+m.w+' 対 '+m.l+'</strong><b>'+m.foe+'</b>')+'<small>各門の上位'+g.limit+'人を集計 ・ 2門以上で勝利</small>'):'';
    const table=rank?'<details><summary>両軍の戦績 ・ 各上位'+g.limit+'人</summary>'+[rank.us,rank.them].map((side,i)=>'<h3>'+(i?m.foe:g.name)+'</h3>'+
      (side.rows.map((p,k)=>row('<span>'+(k<g.limit?'◆ ':'')+who(p)+'</span><span>'+num(p.score)+(gate===2?'秒 ・ '+p.kills+'体':'')+'</span>')).join('')||'<p>戦績なし</p>')).join('')+'</details>':'';
    return board+'<div class="war-gates">'+gates.map(([title,id],i)=>{
      const r=m?.gates[i];
      return '<button type="button" data-war="gate:'+i+'" aria-pressed="'+(gate===i)+'">'+art(id)+'<b>'+title+'</b><small>'+(r?['劣勢','互角','優勢'][r.win+1]:i===2?'生存 10分':i===1?'王獣 5分':'殲滅 5分')+'</small></button>';
    }).join('')+'</div>'+card('<p class="war-goal">'+gates[gate][2]+'</p>'+
      (rank?row('<b>'+num(rank.us.score)+'</b><span>対</span><b>'+num(rank.them.score)+'</b>')+table:'')+
      '<div class="war-choices">'+select('warHero','職業',CLASSES.map(c=>c.name),hero)+select('warEvo','最終進化',EVOS[CLASSES[hero].id].map(e=>e.names[4]),evo)+'</div>'+
      '<small>Lv.50 ・ 規定装備 ・ 仲間2体</small>'+
      (g?'<div class="war-pick">'+art(beasts[g.beast][1])+'<div>'+beasts[g.beast][0]+' Lv.'+g.lv+'<small>'+plans[g.plan]+(g.plan===5?' '+gates[g.target][0]:'')+'</small></div></div>':'')+
      btn('practice','練習する　回数無制限',!m,!!where().pending||Adventure.waiting())+
      (m?'<p>担当は'+(me.gate==null?'初出撃で固定':gates[me.gate][0])+'。今期の自己ベストのみ採用。'+(me.best?' 現在 '+format(me.gate,me.best.score):'')+'</p>'+
        (ask==='start'?'<p>開始時に1回消費します。'+(me.ticket?'前の未送信の挑戦を終了します。':'')+'30分以内に結果を送信してください。</p>'+row(btn('cancel','戻る')+btn('start','出撃を確定',true)):
          btn('fight',fixed?'今期は別の門を担当':'本戦へ　本日残り'+(3-me.tries)+'回',true,fixed||me.tries>=3||Adventure.waiting())):
        btn('page:1',g?'団員・対戦登録':'ギルドに参加して本戦へ')))+
        '<details><summary>対抗戦のルール</summary><p>個人の育成や装備は持ち込めません。準備7日、対戦7日。登録した5〜20人のギルドを人数・育成・戦績で組み合わせます。1日3回まで挑戦でき、午前0時に回復します（日本時間）。</p><p>各門で人数の少ない側の3分の1（端数切り捨て、最大5人）を両軍とも集計。終了時に2門を取った側が勝ち、どちらも届かなければ引き分けです。</p></details>';
  }
  function town(){
    const g=state?.group,me=state?.me;
    if(!g)return '<div class="war-town"><strong>ギルド拠点</strong><span>仲間と8つの施設を復興</span></div>'+
      btn('page:1','ギルドを探す・設立する',true)+'<h3 class="g-subtitle">育てられる守護獣</h3>'+
      '<div class="war-lineup">'+beasts.map(([n,id,d])=>'<div>'+art(id)+'<b>'+n+'</b><small>'+d+'</small></div>').join('')+'</div>';
    const can=me.master&&!g.locked;
    function raise(i,n){
      const end=i===8?10:5,ok=g.bank[0]>=10000*(n+1);
      if(n>=end)return '<small>最大レベル</small>';
      if(i&&n>=g.levels[0]*(i===8?2:1))return '<small>本部の強化が必要です</small>';
      return can?btn('raise:'+i,(i===8?'育成':n?'強化':'復興')+'　資材 '+(n+1)+'口',ok,!ok):'';
    }
    const form=g.lv>=8?3:g.lv>=4?2:1;
    return card('<div class="war-town lv'+g.levels[0]+'"><strong>'+g.name+'</strong><span>ギルド本部 Lv.'+g.levels[0]+'</span></div>'+
      '<h3>共有資材　'+num(g.bank[0]/10000)+'口</h3>'+Guild.rewards({gold:g.bank[0],iron:g.bank[1],stone:g.bank[2]})+
      btn('donate','1口寄付　本日残り'+(3-me.gifts)+'回',true,me.gifts>=3)+
      '<small>1口は10,000 G・鍛鉄20・強化石10。開発版は消費なし。</small>'+
      '<small>'+(g.locked?'対戦中は寄付のみ。施設・編成は固定です。':can?'本部の強化で育成上限アップ':'団長が施設の強化と作戦を決めます。')+'</small>')+
      card('<h3>作戦会議</h3>'+(can&&g.levels[1]?select('warPlan','作戦',plans.slice(0,g.levels[1]+1),g.plan)+select('warTarget','一点突破の対象',gates.map(a=>a[0]),g.target)+btn('plan','作戦を決定'):
        '<p>'+(g.levels[1]?plans[g.plan]:'作戦会議室の復興で解放')+'</p>'))+
      card('<h3>守護獣　Lv.'+g.lv+'</h3><div class="war-beast form'+form+'">'+art(beasts[g.beast][1])+'<b>'+beasts[g.beast][0]+' ・ 第'+form+'形態</b></div><p>'+beasts[g.beast][2]+'。戦闘中に自動発動。Lv.4・8で進化、育成は全種共通。</p>'+raise(8,g.lv)+
        '<details><summary>守護獣6種'+(can?' ・ 変更':'')+'</summary>'+beasts.map(([n,id,d],i)=>'<div class="war-pick">'+art(id)+'<div><strong>'+n+'</strong><small>'+d+'</small></div>'+(can?btn('beast:'+i,g.beast===i?'選択中':'選択',false,g.beast===i):'')+'</div>').join('')+'</details>')+
      '<h3 class="g-subtitle">施設の復興</h3><div class="war-build">'+rooms.map(([name,bonus],i)=>
        '<section class="g-facility">'+Guild.icon([14,7,3,13,11,2,6,4][i])+'<b>'+name+'</b>'+
        '<span>'+(g.levels[i]?'Lv.'+g.levels[i]:'未復興')+'</span>'+Guild.meter(g.levels[i],5,name)+
        '<small>'+bonus+(i>=2&&i<=6?' / Lv.':'')+'</small>'+raise(i,g.levels[i])+'</section>').join('')+'</div>';
  }
  function reports(){
    const g=state?.group,me=state?.me;
    const items=me?.rewards||[],latest=where().latest;
    const hall=g?.levels[7];
    return (items.length?card('<h3>'+outcome(items[0].win)+' ・ 戦報 '+items.length+'件</h3>'+Guild.rewards(items[0])+btn('claim','報酬を受け取る',true)):'')+
      card('<div class="war-chest">'+Guild.icon(showDrop?6:15)+'<div><h3>三門の宝箱</h3><b>未開封 '+(me?.boxes||0)+'個</b></div></div>'+
      (showDrop?'<div class="war-loot"><span>封印解放</span><strong>'+loot(latest)+'</strong></div>':latest?'<p>前回の獲得　'+loot(latest)+'</p>':'')+
        (me?.boxes?btn('open','宝箱を1個開ける',true):'')+
        '<details><summary>報酬と宝箱の中身</summary><p>戦績を送った団員が対象。勝利・引分・敗北の順に、徽章30 / 20 / 15枚、宝箱3 / 2 / 1個、15,000 / 10,000 / 7,500 G、鍛鉄50 / 35 / 25、強化石30 / 20 / 15。リーグと宝物庫の倍率はG・素材に適用します。</p><p>宝箱1個につき1品。5,000 G 40％、強化石10個 25％、鍛鉄20個 15％、徽章5枚 12％、限定外装 5％、通常秘宝 2.5％、限定秘宝「三門の星晶」0.5％。外装・星晶は重複しても効果は重なりません。</p></details>')+
      (me?.champ?card('<h3 class="war-crown">優勝記念 ・ 星冠の都</h3><p>今期の終了まで団員枠と限定ホーム背景を利用できます。</p>'+btn('wear',where().wear?'背景を戻す':'ホームに飾る',true)):'')+
      (g?card(row('<h3>英雄の殿堂</h3><b>優勝 '+g.trophies+'回</b>')+
       (g.history.slice(0,hall?Math.min(26,6*hall):1).map(r=>'<p class="'+(r.star?'war-crown':'')+'">'+(r.star?'優勝 ・ ':'')+r.foe+' 戦　'+outcome(r.win)+' '+r.w+'−'+r.l+'</p>'+
         r.scores.map(([a,b],i)=>row('<small>'+gates[i][0]+'</small><span>'+num(a)+' 対 '+num(b)+'</span>')).join('')).join('')||'<p>決着後に結果が届きます。</p>')+
       (!hall?'<small>復興前は直近1期を表示します。</small>':'')):'')+
      card('<h3>ギルド順位</h3>'+
      (state?.list||[]).map((x,i)=>row('<span>'+(i+1)+'　'+crest(x)+'</span><span>'+x.rating+' pt</span>')+'<small>'+ranks[x.tier]+'</small>').join('')+
      '<details><summary>リーグと報酬倍率</summary><p>勝利＋50、引分＋10、敗北−25。100 ptごとに昇格。今期の勝者のうち最高順位のギルドが優勝します。</p>'+ranks.map((r,i)=>row('<span>'+r+'</span><b>×'+(1+i/10).toFixed(1)+'</b>')).join('')+'</details>');
  }
  function decorate(){
    const active=where().crown>Date.now()&&!!where().wear;
    $('home').classList.toggle('war-winner',active);
  }
  function render(){
    const c=state?.clock,stamp=c?(c.battle?'対戦中':'準備中')+' ・ '+day(c.battle?c.end:c.end-604800000)+' 0時まで':'開発リーグ';
    const bar=$('guildWarBar');
    if(!bar.childElementCount){
      bar.innerHTML='<div class="war-title"><div><h3>深淵の三門争奪戦</h3><span></span></div>'+btn('read','更新')+'</div>'+
        '<nav aria-label="ギルド対抗戦">'+tabs.map((label,i)=>'<button type="button" data-war="page:'+i+'" aria-controls="guildBody">'+label+'</button>').join('')+'</nav>';
    }
    bar.querySelector('.war-title span').textContent=stamp;
    bar.querySelector('[data-war="read"]').textContent=busy?'通信中':where().pending?'再送':'更新';
    bar.querySelectorAll('nav button').forEach((el,i)=>{
      el.setAttribute('aria-pressed',i===page);
      el.textContent=tabs[i]+(i===3&&state?.me?.rewards.length?' ●':'');
    });
    $('guildContent').innerHTML='<div class="war">'+
      (notice&&!showDrop?'<p class="war-note" role="status">'+notice+'</p>':'')+(result&&page===0?'<p class="war-result">'+result+'</p>':'')+
      [contest,lobby,town,reports][page]()+'</div>';
    const root=head();
    bar.querySelectorAll('button').forEach(el=>el.disabled=busy||!!where().pending&&el.dataset.war!=='read');
    if(busy||where().pending)root.querySelectorAll('button,select,input').forEach(el=>el.disabled=true);
    root.querySelectorAll('canvas[data-member]').forEach(el=>{
      const entry=state.group.members[+el.dataset.member].best;
      const id=CLASSES[entry?.hero||0].id;
      el.closest('details').addEventListener('toggle',()=>{
        if(!el.closest('details').open)return;
        Art.prepare(id);
        let n=0;
        function portrait(){
          if(!el.isConnected)return;
          Art.portrait(el,id,1,entry?EVOS[id][entry.evo]:null,entry?5:0);
          if(entry&&!Art.sheet(id)&&++n<20)setTimeout(portrait,180);
        }
        portrait();
      });
    });
    const draw=()=>root.querySelectorAll('canvas[data-wart]').forEach(el=>Art.beast(el,el.dataset.wart,1));
    draw();
    let attempts=0;
    function redraw(){
      if(!root.isConnected)return;
      if(Art.sheet('bosses'))draw();
      else if(++attempts<24)setTimeout(redraw,180);
    }
    if(!Art.sheet('bosses'))setTimeout(redraw,180);
  }
  function open(){
    if(busy)return;
    hero=Math.max(0,CLASSES.findIndex(c=>c.id===selCls));evo=0;page=0;result='';ask='';
    Guild.tab(7);sync();
  }
  function init(dialog){
    dialog.addEventListener('change',ev=>{
      if(ev.target.id==='warHero'){hero=+ev.target.value;evo=0;refresh();}
      if(ev.target.id==='warEvo')evo=+ev.target.value;
    });
    dialog.addEventListener('click',ev=>{
      const el=ev.target.closest('[data-war]');
      if(!el||busy||el.disabled)return;
      const [op,v]=el.dataset.war.split(':');
      const args={hero,evo,gate};
      ask='';notice='';showDrop=false;
      if(op==='page'){page=+v;refresh(true);return;}
      if(op==='gate'){gate=+v;result='';refresh();return;}
      if(op==='practice'){launch(args);return;}
      if(op==='fight'||op==='quit'||op==='cancel'){
        ask=op==='fight'?'start':op==='quit'?'leave':'';refresh();
        head()?.querySelector('[data-war="cancel"]')?.scrollIntoView({block:'nearest'});return;
      }
      if(op==='wear'){
        commit({...where(),wear:!where().wear});decorate();refresh();return;
      }
      if(op==='create'||op==='join'){
        const name=$('warName')?.value.trim()||state?.me?.name,title=$('warTitle')?.value.trim();
        if(!name||op==='create'&&!title){$('guildNote').textContent='名前を入力してください。';$('guildNote').hidden=false;return;}
        sync(op,{name,title,gid:v});return;
      }
      if(op==='plan'){sync(op,{plan:+$('warPlan').value,target:+$('warTarget').value});return;}
      if(op==='start'){sync(op,args);return;}
      if(op==='beast'||op==='raise'){sync(op,{[op==='beast'?'beast':'index']:+v});return;}
      sync(op);
    });
  }
  function launch(t){
    const g=state?.group;
    if(Adventure.waiting())return;
    Guild.battle({...t,limit:t.gate===2?600:300,kills:0,score:0,levels:g?.levels||Array(8).fill(0),
      plan:g?.plan||0,target:g?.target,lv:g?.lv||1,beast:g?.beast??0,phase:0,broken:0,stage:0,
      pack:0,hazard:3,nextBoss:60,roar:8,pulse:0,blessing:9});
  }
  function finish(w,t,reason){
    const seconds=Math.min(w.limit,Math.floor(t));
    if(w.gate===2)w.score=seconds;
    document.querySelector('#hud .xp span').textContent='EXP';
    page=0;gate=w.gate;result=(w.id?'本戦':'練習')+' ・ '+reason+'<br>'+gates[w.gate][0]+'　'+format(w.gate,w.score)+'<br>'+fmtTime(seconds)+' ・ '+w.kills+'体撃破';
    notice='';ask='';Guild.tab(7);
    if(w.id)sync('finish',{id:w.id,score:w.score,kills:w.kills,seconds});
  }
  function setup(){
    const w=S.practice.war,c=P.cls;
    document.querySelector('#hud .xp span').textContent='守護';
    P.lv=50;P.need=xpNeed(50);P.mastery=1;P.skillTier=0;P.revive=false;P.subs=[];
    P.evo=EVOS[c.id][w.evo];P.evoI=w.evo;P.evoS=5;P.aff=c.aff.slice();
    if(P.evo.gain&&!P.aff.includes(P.evo.dt))P.aff.push(P.evo.dt);
    buildTraits();
    [P.weapon,P.armor,P.acc]=startItems(c,1,null);
    Object.assign(P.weapon,{dmg:dropWeaponDamage(c,25,4,1),rar:4});
    Object.assign(P.armor,{arm:15,hp:550,rar:4});
    const l=w.levels,p=w.plan;
    const attack=p===1 ? .05 : p===5&&w.target===w.gate ? .1 : 0;
    P.up={atk:.45+l[2]*.01+attack,hp:0,aspd:.35,crit:.1,area:.2,
      spd:.15,cdr:.18+l[4]*.01+(p===3 ? .08 : 0),skill:.25,armor:5,regen:4,xp:0,leech:.02,
      summon:0,affdmg:0,edge:0,hunt:0,ward:p===2 ? .08 : 0,bond:l[5]*.02,plate:l[3]*.02};
    beginWave(25);S.enemies=[];S.hz=[];S.pickups=[];S.minions=[];
    recalc();P.hp=P.st.maxHp;Allies.levelUp();
    if(w.gate===1){
      spawnBoss({...BOSS_BY_ID.hydra,name:'双角の王獣',title:'深淵の門番',pat:['fan','ring','trail'],weak:[],resist:[]});
      Object.assign(S.boss,{king:true,hp:1e12,maxHp:1e12,x:P.x,y:P.y-130,r:53,dmg:38,spd:42,pi:0});
      horns(w);
    }else for(let i=0;i<8;i++)enemy(w,i,false,155);
    if(w.gate!==1)banner(gates[w.gate][0],w.id?'三門争奪戦 ・ 本戦':'練習 ・ 戦績と消費なし');
    markBag();
  }
  function enemy(w,i,elite,dist=245){
    const a=i*2.39996;
    const e=spawnEnemy(['skeleton','bat','slime','orc','wisp'][i%5],{elite,
      pos:{x:clamp(P.x+Math.cos(a)*dist,35,ROOM-35),y:clamp(P.y+Math.sin(a)*dist,35,ROOM-35)}});
    const r=w.gate===2?w.stage:Math.floor(S.t/60);
    e.spd=(58+i%4*9)*(1+.045*r);
    e.dmg=(13+2.4*r)*(elite?1.5:1);
    e.hp=e.maxHp=Math.round((200+i%4*50)*(elite?4:1)*(1+r*.2));
    return e;
  }
  function horns(w){
    w.broken=0;
    for(const side of [-1,1]){
      const b=S.boss,e=spawnEnemy('golem',{elite:false,pos:{x:b.x+side*60,y:b.y}});
      Object.assign(e,{horn:side,spd:0,kbRes:0,dmg:10,hp:3200,maxHp:3200,r:16,def:{...e.def,name:'王獣の角',weak:[],resist:[]}});
    }
  }
  function hit(e,d){
    const w=S.practice.war;
    if(w.weaken>S.t&&(e.boss||e.elite))d=Math.round(d*1.25);
    if(e.king){
      d=Math.round(d*(1+.15*w.broken));
      w.score+=d;
    }
    return d;
  }
  function kill(e){
    const w=S.practice.war;
    burst(e.x,e.y,e.def.c,e.boss?20:5);
    if(e.horn){
      ++w.broken;toast('角を破壊 ・ 王獣への威力＋'+w.broken*15+'％','#ffcd82');return;
    }
    ++w.kills;
    if(w.gate===0)w.score+=e.boss?150:e.elite?15:1;
    if(e.boss){S.boss=null;S.bossSpawned=false;}
    if(!e.boss&&((w.raise>S.t&&w.souls>0)||P.trs.some(t=>t.k==='raise'&&Math.random()<t.p))&&S.minions.filter(m=>m.temp).length<6){
      w.souls=Math.max(0,(w.souls||0)-1);
      const spirit=newMinion(false);
      Object.assign(spirit,{x:e.x,y:e.y,temp:true,life:12,born:S.t,form:{id:e.id,boss:false,elite:e.elite,shade:true,ph:e.ph,st:'chase'}});
      S.minions.push(spirit);
    }
  }
  function invoke(w){
    const [name,,desc,c]=beasts[w.beast];
    w.pulse=S.t+1.6;w.blessing=S.t+30-w.lv;
    const power=W().dmg*(4+w.lv*.6),range=260+5*w.lv;
    const enemies=S.enemies.filter(e=>!e.dead&&d2(e.x,e.y,P.x,P.y)<range*range)
      .sort((a,b)=>d2(a.x,a.y,P.x,P.y)-d2(b.x,b.y,P.x,P.y));
    toast(name+' ・ '+desc,c);
    S.fx.push({k:'ring',x:P.x,y:P.y,R:range,c,t:0,dur:.72});
    if(w.beast===0||w.beast===1){
      for(const e of enemies){
        hitEnemy(e,power*(w.beast ? .5 : 1),w.beast?'ice':'fire',{owner:'summon'});
        if(w.beast){e.frozenUntil=S.t+2+w.lv*.18;e.slow=6;}
      }
    }else if(w.beast===2){
      const pts=[[P.x,P.y-48]];
      for(const e of enemies.slice(0,5+w.lv)){pts.push([e.x,e.y]);hitEnemy(e,power*1.6,'thunder',{owner:'summon'});}
      if(pts.length>1)S.fx.push({k:'bolt',pts,t:0,dur:.46});
    }else if(w.beast===3){w.raise=S.t+10;w.souls=2+Math.floor(w.lv/3);}
    else if(w.beast===4)P.inv=Math.max(P.inv,2.5+.3*w.lv);
    else w.weaken=S.t+7+w.lv*.6;
  }
  function king(w){
    const b=S.boss;
    if((!w.phase&&w.score>=45000)||(w.phase===1&&w.score>=150000)){
      ++w.phase;
      for(const e of S.enemies)if(e.horn)e.dead=true;
      const rage=w.phase===2;
      b.def={...b.def,name:rage?'暴怒の王獣':'焔の王獣',skin:rage?'demonlord':'flamebeast',
        pat:rage?['nova','spiral','charge','ring']:['meteor','trail','fan']};
      b.pi=0;b.rage=rage;b.dmg+=7;b.spd+=6;w.roar=S.t;
      horns(w);banner(b.def.name,'角が再生した ・ 増援に注意',true);
    }
    for(const e of S.enemies)if(e.horn){e.x=b.x+e.horn*53;e.y=b.y-12;}
    if(S.t>=w.roar){
      w.roar=S.t+11-w.phase;
      for(let i=0;i<2+w.phase&&S.enemies.length<48;i++)enemy(w,w.pack++,false,195);
      for(let i=-1;i<=1;i++)addHz({k:'circle',x:P.x+105*i,y:P.y,r:51,delay:1.3+i*.18,dmg:b.dmg*1.6,c:'#fc5251'});
    }
  }
  function tick(dt){
    const w=S.practice.war;
    if(S.t>=w.limit){
      if(w.gate===2)w.score=w.limit;
      Guild.finish('時間終了');return true;
    }
    if(S.t>=w.blessing)invoke(w);
    if(w.gate===1){king(w);return false;}
    const step=Math.floor(S.t/30);
    if(step>w.stage){
      w.stage=step;
      if(w.gate===2){
        for(const e of S.enemies){e.dmg+=2.4;e.spd+=3;}
        toast('安全圏が縮小 ・ 敵強化 '+step,'#ff8f7d');
      }
    }
    if((S.spawnT-=dt)<=0){
      S.spawnT=w.gate===0 ? .85-step*.05 : 1.3-step*.032;
      const n=w.gate===0?3+Math.floor(step/2):2+Math.floor(step/5);
      for(let i=0;i<n&&S.enemies.length<85;i++){
        ++w.pack;enemy(w,w.pack,w.pack%12===0);
      }
    }
    if(w.gate===0&&w.nextBoss<300&&S.t>=w.nextBoss&&!S.boss){
      const b=BOSS_BY_ID[['flamebeast','frostwyrm','colossus','fallen'][w.nextBoss/60-1]];
      w.nextBoss+=60;
      spawnBoss(b);Object.assign(S.boss,{dmg:38,hp:12000,maxHp:12000,x:P.x,y:clamp(P.y-165,50,ROOM-50)});
    }
    if(w.gate===2){
      w.score=Math.floor(S.t);w.radius=470-20*step;
      if(Math.hypot(P.x-ROOM/2,P.y-ROOM/2)>w.radius)hurtPlayer(120,'安全圏の外');
      if(S.t>=w.hazard){
        w.hazard=S.t+4-step*.13;
        addHz({k:'circle',x:P.x,y:P.y,r:45+step*1.2,delay:1.25,dmg:45+3*step,c:'#fa574e'});
      }
    }
    return S.mode!=='play';
  }
  function hud(){
    const w=S.practice.war;
    setTxt('floorTxt',gates[w.gate][0]);setTxt('timeTxt',fmtTime(Math.ceil(w.limit-S.t)));
    setTxt('killTxt',w.kills+'体');
    setTxt('xpTxt',beasts[w.beast][0]+' '+Math.max(0,Math.ceil(w.blessing-S.t))+'秒');
    setW('xpFill',1-Math.max(0,w.blessing-S.t)/(30-w.lv));
    const score=format(w.gate,w.score);
    if(S.boss){
      setTxt('bossName',w.gate===1?num(w.score)+(w.score>=1e6&&S.viewW<385?'':' ダメージ'):score);
      setW('bossFill',w.gate===1?(w.phase===2?1:w.score/(w.phase?150000:45000)):S.boss.hp/S.boss.maxHp);
    }else{
      setTxt('progTxt',w.gate===2?'安全圏 '+(w.radius||470):score);
      setW('progFill',S.t/w.limit);
    }
  }
  function horn(ctx,e){
    const phase=S.practice.war.phase;
    const glowColor=['#6bf7c6','#ff984a','#ff3760'][phase];
    ctx.save();ctx.scale(e.horn,1);
    const grad=ctx.createLinearGradient(-12,0,12,0);
    grad.addColorStop(0,'#1b102e');grad.addColorStop(.45,glowColor);
    grad.addColorStop(.55,'#fffbd9');grad.addColorStop(1,'#462440');
    ctx.shadowBlur=7;ctx.shadowColor=glowColor;
    ctx.fillStyle=e.flash>0?'#fffadc':grad;ctx.strokeStyle='#ffe4a6';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(-19,12);ctx.quadraticCurveTo(-1,0,14,-32);
    ctx.quadraticCurveTo(18,1,0,16);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.shadowBlur=0;ctx.strokeStyle='#451938';ctx.lineWidth=2;
    for(let i=0;i<3;i++){
      ctx.beginPath();ctx.moveTo(-12+i*6,6-6*i);ctx.lineTo(-4+i*6,10-6*i);
      ctx.lineTo(6+i*3,6-6*i);ctx.stroke();
    }
    ctx.fillStyle=glowColor;ctx.beginPath();ctx.arc(-4,4,3,0,TAU);ctx.fill();ctx.restore();
  }
  function paint(ctx,t){
    const w=S.practice.war;
    ctx.save();
    if(w.gate===2&&w.radius){
      const mid=ROOM/2,off=Math.hypot(P.x-mid,P.y-mid)>w.radius;
      ctx.strokeStyle='#91efd6';ctx.lineWidth=3;
      ctx.beginPath();ctx.arc(mid,mid,w.radius,0,TAU);ctx.stroke();
      ctx.rect(0,0,ROOM,ROOM);ctx.fillStyle='rgba(154,23,42,.23)';ctx.fill('evenodd');
      if(off){
        ctx.translate(P.x,P.y);ctx.rotate(Math.atan2(mid-P.y,mid-P.x));
        ctx.beginPath();ctx.moveTo(54,0);ctx.lineTo(36,-9);ctx.lineTo(36,9);ctx.fillStyle='#adffe1';ctx.fill();
      }
    }
    ctx.restore();
    if(w.pulse<=S.t)return;
    const [,id,,c]=beasts[w.beast],phase=1+(w.lv>=4)+(w.lv>=8);
    ctx.save();ctx.translate(P.x,P.y-73);ctx.globalAlpha=Math.min(.8,(w.pulse-S.t)*2);
    ctx.shadowColor=c;ctx.shadowBlur=7;ctx.strokeStyle=c;
    for(let i=1;i<phase;i++){
      ctx.beginPath();ctx.arc(0,0,30+i*9,t+i,t+i+5.5);ctx.stroke();
    }
    Art.monster(ctx,{id,boss:true,st:'chase'},t,55+phase*12,true);
    ctx.restore();
  }
  return {init,open,render,setup,tick,paint,horn,kill,hit,hud,finish,decorate};
})();
