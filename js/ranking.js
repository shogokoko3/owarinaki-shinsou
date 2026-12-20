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
  const title=(k,n)=>titles[k][3-grade(n)];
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
  const awards=ranks=>ranks.map((n,k)=>grade(n)?title(k,n)+'　'+effect(k,n):'').filter(Boolean);
  function summary(){
    const h=current(),items=h&&awards(h.ranks);
    return items?.length?'<h4>ランキング称号</h4><p class="train-effects">'+items.join(' ・ ')+'</p>':'';
  }
  const num=n=>n.toLocaleString('ja-JP');
  const format=(k,v)=>k===4?'W'+num(v):['W'+num(v),v+' / 30',num(v)+' G',v+' / 85'][k];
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
      wide('join','登録してランキングを見る')+'<p>登録後に参加を選ぶまで、記録は掲載されません。</p></section>';
  }
  function badge(p){
    const n=p.rank;
    return '<b class="rank-number" data-medal="'+(n<=3?n:0)+'">'+(n?n+'位':'圏外')+'</b>';
  }
  function entry(p,mine=false){
    const h=p.titles.map((r,k)=>title(k,r)).filter(Boolean);
    const caption=category===4?h[0]||job.name+' ・ '+pathName():
      title(category,p.titles[category])||h[0]||CLASSES[p.job].name+' ・ 熟練 Lv.'+p.lv;
    return '<button type="button" class="rank-line'+(mine?' rank-self':'')+'" data-rank="profile" data-value="'+p.id+'">'+badge(p)+
      '<span><b>'+(mine?'あなた':p.name)+'</b><small>'+caption+'</small></span><strong>'+format(category,category===4?p.best:p.stats[category])+'</strong></button>';
  }
  function rules(){
    if(category===4)return '<details class="rank-guide"><summary>無限編の集計方法</summary>'+
      '<p>最終進化ごとに、W101以降で最後まで突破した最高ウェーブを競います。W100からの続行とW101からの出発が対象です。試練と深淵の門は含みません。</p>'+
      '<p>進化先別の集計開始前の記録は含みません。ホームに戻るか「更新」で自己ベストを同期します。隔週土曜0時に集計が切り替わり、参加中は次の同期で再掲載されます。同記録は同順位です。</p>'+
      '<p>称号と効果の対象は総合4部門です。30秒以内に同じ一覧を見直すときは「更新」で最新の順位を確認できます。</p></details>';
    return '<details class="rank-guide"><summary>称号と効果・集計方法</summary><p>隔週土曜 0時（日本時間）に締め切り、確定した上位10位に次の14日間、称号と効果を自動付与。複数部門の効果は重なります。</p>'+
      [1,2,4].map((n,i)=>'<div><small>'+['1位','2〜3位','4〜10位'][i]+'</small><b>'+title(category,n)+'</b><span>'+effect(category,n)+'</span></div>').join('')+
      '<p>期間中に同期した最高到達ウェーブ、通常秘宝の収集種類、所持ゴールド、全17施設の合計Lvを使います。ゴールドは最終同期時の残高です。0は対象外、同点は同順位です。</p>'+
      '<p>ホームに戻るか「更新」で同期します。取得した順位は最長30秒間再利用します。「更新」を押すと最新の順位が表示されます。参加中は次期も同期すると自動参加します。新しい効果は同期後の冒険から有効です。</p></details>';
  }
  function settings(){
    return btn('reception',state.closed?'フレンド申請　受付停止中':'フレンド申請　受付中','','ghost rank-wide')+
      (state.enrolled?btn('leave','ランキングへの掲載を停止','','ghost rank-wide'):'');
  }
  function render(){
    if(!state)return;
    const b=state.board,mine=b.me;
    category=b.category;page=b.page;
    const rows=b.items.map(p=>entry(p,p.id===state.id)).join('');
    const endless=category===4;
    const showMine=mine.stats&&(!endless||mine.rank)&&!b.items.some(p=>p.id===state.id);
    const owned=awards(mine.titles);
    const until=stamp(b.until)+' 0時';
    const disclosure='<p>参加すると冒険者名・ID、職業・熟練度、総合4部門と無限編の進化先別記録、所持称号を他の冒険者に公開します。街の配置や取引履歴は公開されません。</p>';
    const label=endless?pathName()+'　最高突破':labels[category];
    body().innerHTML='<div class="rank-dates"><strong>'+(state.enrolled?'自分の順位':'集計中')+'</strong> '+stamp(b.until-14*86400000)+' 〜 '+until+'（日本時間）</div>'+
      navigation(b)+(endless&&!collapsed?picker():'')+
      (state.enrolled&&mine.stats?(showMine?entry(mine,true):''):'<details class="rank-opt"><summary>ランキングに参加する</summary>'+disclosure+wide('enter','公開して参加する')+'</details>')+
      '<div class="rank-label"><strong>'+label+'　'+num(b.total)+'人</strong>'+(rows?'<small>タップでプロフィール</small>':'')+'</div>'+
      (rows||'<p class="rank-empty">'+(endless?'まだ記録がありません。<br>'+pathName()+'でW101を突破すると記録されます。':'この部門にはまだ記録がありません。')+'</p>')+
      ((page||b.total>20)?'<div class="rank-pager">'+(page?btn('page','前へ',page-1):'')+'<span>'+(page+1)+' / '+Math.max(1,Math.ceil(b.total/20))+'</span>'+((page+1)*20<b.total?btn('page','次へ',page+1):'')+'</div>':'')+
      '<section class="rank-awards"><h3>総合4部門の所持称号</h3>'+(owned.length?owned.map(x=>'<b>'+x+'</b>').join('')+'<small>'+until+'まで有効</small>':'<p>前期の入賞称号はありません。</p>')+'</section>'+
      rules()+settings();
    body().scrollTop=0;
    if(focus)profile(focus);
    clearTimeout(timer);
    const delay=b.until-Date.now();
    if(delay>0)timer=setTimeout(()=>{if(!busy&&$('leaderboard').open){page=0;focus='';refresh();}},delay+1000);
  }
  function profile(id){
    const b=state.board,own=id===state.id,p=own?b.me:b.items.find(i=>i.id===id);
    if(!p?.stats){focus='';return;}
    focus=id;
    const rel=state.links[id]?.status;
    const endless=category===4;
    const hero=endless?job:CLASSES[p.job];
    const subtitle=endless?job.name+' ・ '+pathName():hero.name+'　熟練 Lv.'+p.lv;
    const call=own?settings():rel==='friend'?'<p>フレンド登録済み</p>':rel==='out'?'<p>申請中です</p>':rel==='in'?
      wide('approve','届いた申請を承認')+btn('decline','申請を辞退','','ghost rank-wide'):
      p.closed?'<p>フレンド申請を受け付けていません。</p>':wide('request','フレンド申請を送る');
    body().innerHTML=btn('back','一覧に戻る','','ghost')+
      '<section class="rank-person"><canvas width="200" height="200" id="rankHero"></canvas><div><h3>'+p.name+'</h3><small>ID　'+id+'</small><p>'+subtitle+'</p></div></section>'+
      (endless?'<div class="rank-path-result"><span>無限編　最高突破</span><b>'+num(p.rank)+'位　'+format(4,p.best)+'</b></div>':'')+
      (own?'':call)+'<dl>'+p.stats.map((v,k)=>'<div><dt>'+metrics[k]+'</dt><dd>'+format(k,v)+'</dd></div>').join('')+'</dl>'+
      '<section class="rank-awards"><h3>所持称号</h3>'+(awards(p.titles).map(t=>'<b>'+t+'</b>').join('')||'<p>称号はありません。</p>')+'</section>'+(own?call:'');
    const known=endless&&(evoGot(job.id,form.id)>=EVO_MAX||Journey.endlessForm(job.id,form.id));
    paintHero($('rankHero'),hero.id,0,known?form:null,known?EVO_MAX:0);
    body().scrollTop=0;
  }
  async function refresh(cmd,message='',force=false){
    if(busy)return;
    if(!SAVE.social&&!cmd){body().innerHTML=welcome();status();return;}
    busy=true;status('記録を確認しています…');$('leaderboard').setAttribute('aria-busy','true');
    try{
      const result=await Friends.ranking(cmd,{category,page,path:category===4?form.id:undefined},force);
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
      if(SAVE.social?.pending||!state&&SAVE.social)body().innerHTML='<p>接続後に、保留中の操作も確認します。</p>'+wide('reload','再接続する');
      status(e.message);
    }finally{busy=false;$('leaderboard').removeAttribute('aria-busy');}
  }
  function click(e){
    const b=e.target.closest('[data-rank]');if(!b||busy)return;
    const {rank:op,value}=b.dataset;status();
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
  function init(){
    const dialog=$('leaderboard');
    $('openRanking').hidden=false;
    $('openRanking').onclick=()=>{
      if(busy)return;
      state=null;category=page=scroll=0;focus='';body().replaceChildren();
      job=CLS[SAVE.last]||CLASSES[0];form=preferred(job);
      dialog.showModal();refresh();
    };
    $('rankClose').onclick=()=>dialog.close();
    $('rankRefresh').onclick=()=>refresh(undefined,'',true);
    dialog.onclose=()=>clearTimeout(timer);
    body().onclick=click;
  }
  return {init,apply,summary};
})();
