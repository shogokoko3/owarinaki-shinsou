'use strict';
// 保管庫はオフラインでも使える。市場だけフレンドと同じ取引口座を使う。
const Market=(()=>{
  const number=n=>n.toLocaleString('ja-JP');
  const gold=n=>number(n)+' G';
  const priceOK=value=>/^[1-9]\d{0,8}$/.test(value);
  // 出品前は見積もり。出品後はサーバーが確定した手数料を使い、旧出品・旧履歴は無料のまま。
  function payout(price,fee=Math.floor(price/10)){
    const amount=price?gold(price-fee):'—';
    return '<div class="market-payout"><span>販売手数料（10%）<b>'+(price?gold(fee):'—')+'</b></span>'+
      '<strong>受取額<b>'+amount+'</b></strong></div>';
  }
  const button=(op,text,key='',cls='')=>'<button type="button" class="btn '+cls+'" data-market="'+op+'" data-key="'+key+'">'+text+'</button>';
  const art=(tier,open=false)=>'<svg class="box-art" aria-hidden="true" viewBox="'+tier*512+' '+(open?490:0)+' 512 480">'+
    '<image href="art/chests.webp" width="1536" height="1024" preserveAspectRatio="none"/></svg>';
  const isRelic=key=>Relics.marketId(key)!==null;
  const valid=item=>item&&(Treasure.validKey(item.key)||isRelic(item.key))&&Number.isInteger(item.price)&&item.price>0&&item.price<=999999999&&
    (item.fee===undefined||Number.isInteger(item.fee)&&item.fee>=0&&item.fee<=item.price)&&
    typeof item.ref==='string'&&/^[a-f0-9-]{36}$/.test(item.ref);
  const body=()=>$('friendBody');
  let tab,page,remote,action,busy=false,sellKey,kind,filter,selected;
  const chartLink=key=>button('chart','相場',key,'ghost');
  function status(text=''){
    $('friendStatus').hidden=!text;
    $('friendStatus').textContent=text;
  }
  function render(html,categories=false){
    const count=kind==='relic'?Object.values(SAVE.relics).reduce((n,r)=>n+r.owned-1,0):
      Treasure.entries().reduce((n,[,qty])=>n+qty,0);
    const inventory=tab==='sales'?'所持ゴールド':kind==='relic'&&tab==='browse'?
      '収集済み <b>'+Object.keys(SAVE.relics).length+' / '+Relics.total+'種</b>':
      (kind==='relic'?'重複した秘宝':'保管中の宝箱')+' <b>'+number(count)+'個</b>';
    const selector=categories?'<div class="market-filter" role="group" aria-label="商品の種類">'+
      [['box','宝箱'],['relic','秘宝']].map(([k,label])=>'<button type="button" data-market="'+k+'" aria-pressed="'+(kind===k)+'">'+label+'</button>').join('')+'</div>':'';
    for(const b of $('marketTabs').children)b.setAttribute('aria-pressed',b.dataset.market===tab);
    body().innerHTML=(tab==='chart'?'':'<div class="box-bar"><span>'+inventory+'</span><strong>'+GoldWallet.display()+'</strong></div>'+selector)+html;
    body().scrollTop=0;
  }
  function summary(key,subtitle,opened=false){
    const id=Relics.marketId(key);
    if(id!==null){
      const art=SAVE.relics[id]?Relics.icon(id):Gallery.seal;
      return '<div class="box-summary market-relic" data-tier="'+(id>=Relics.normalTotal?2:0)+'">'+art+
        '<div><small>'+Relics.number(id)+'　'+Relics.rarity(id)+'</small><b>'+Relics.marketName(id)+'</b><span>'+subtitle+'</span></div></div>';
    }
    const x=Treasure.info(key);
    return '<div class="box-summary" data-tier="'+x.tier+'">'+art(x.tier,opened)+'<div><small>W'+number(x.floor)+'</small><b>'+
      x.label+'の宝箱</b><span>'+subtitle+'</span></div></div>';
  }
  function benefits(key,buying=false){
    const id=Relics.marketId(key);
    if(id!==null){
      const n=SAVE.relics[id]?.owned||0;
      const hint=buying?Relics.marketEffect(id):'最初の1個と図鑑の効果は残ります。';
      return '<dl class="box-benefits"><div><dt>所持数</dt><dd>'+number(n)+'個</dd></div><div><dt>'+
        (buying&&!n?'初入手の効果':'')+'</dt><dd>'+hint+'</dd></div></dl>';
    }
    const x=Treasure.info(key);
    return '<dl class="box-benefits"><div><dt>宝箱のゴールド</dt><dd>'+number(x.coinLow)+'〜'+gold(x.coinHigh)+'</dd></div>'+
      '<div><dt>装備 '+x.count+'点を換金</dt><dd>'+number(x.saleLow)+'〜'+gold(x.saleHigh)+'</dd></div>'+
      '<div><dt>受取合計</dt><dd>'+number(x.low)+'〜'+gold(x.high)+'</dd></div>'+
      '<div><dt>秘宝の当選確率</dt><dd>'+x.rate+'</dd></div></dl>';
  }
  function chart(key){
    if(typeof MarketChart==='undefined')return vault();
    key=key||(selected&&(isRelic(selected)?'relic':'box')===kind?selected:null);
    if(key)kind=isRelic(key)?'relic':'box';
    tab='chart';action=sellKey=filter=null;
    render('<div id="marketChart"></div>');
    const icon=k=>{
      const id=Relics.marketId(k);
      return id===null?art(Treasure.info(k).tier):SAVE.relics[id]?Relics.icon(id):Gallery.seal;
    };
    MarketChart.mount($('marketChart'),kind,key,icon,(type,k)=>{kind=type;selected=k;});
  }
  function vault(){
    tab='vault';action=sellKey=filter=null;
    const retry=SAVE.social?.pending?button('sales','通信中の取引を再確認','', 'wide'):
      SAVE.social?.selling?button('sales','出品状況・売上を確認','','wide'):'';
    if(kind==='relic'){
      const duplicates=Object.keys(SAVE.relics).map(Number).filter(i=>SAVE.relics[i].owned>1);
      const rows=duplicates.map(id=>{
        const n=SAVE.relics[id].owned,key='r:'+id;
        return '<section class="box-row">'+summary(key,'所持 '+number(n)+'個　出品可能 '+number(n-1)+'個')+
          '<div class="friend-choices">'+chartLink(key)+button('sell','1個出品する',key,'primary')+'</div></section>';
      }).join('');
      return render(retry+'<p class="friend-hint">通常・神秘ともに最初の1個は保護されます。重複した分を1個ずつ出品できます。</p>'+
        (rows||'<div class="box-empty">'+Gallery.seal+'<h3>出品できる秘宝はありません</h3>'+
          button('browse','販売中の秘宝を見る','','wide primary')+'</div>'),true);
    }
    const rows=Treasure.entries().map(([key,n])=>({...Treasure.info(key),n})).sort((a,b)=>b.tier-a.tier||b.floor-a.floor);
    const offline=GoldWallet.unlimited;
    const hint=offline?'開発用の保管庫です。オンライン取引は停止中です。':
      rows.length?'未開封のまま出品できます。ここで開けると、宝箱のゴールドと装備の換金額を受け取れます。':'';
    const boxes=rows.map(x=>'<section class="box-row">'+summary(x.key,'所持 '+number(x.n)+'個　秘宝 '+x.rate)+
      '<div class="friend-choices">'+chartLink(x.key)+(offline?'':button('sell','出品する',x.key))+
      button('open','開封する',x.key,'primary')+'</div></section>').join('');
    const empty='<div class="box-empty">'+art(0)+'<h3>保管庫は空です</h3>'+
      (offline?'':'<p>ウェーブ突破後に「未開封で持ち帰る」を選ぶと、ここで開封・出品できます。</p>'+
        button('browse','販売中の宝箱を見る','','wide primary'))+'</div>';
    render(retry+(hint?'<p class="friend-hint">'+hint+'</p>':'')+(boxes||empty),!offline);
  }
  function caption(key,sales){
    const id=Relics.marketId(key);
    if(id===null)return '秘宝 '+Treasure.info(key).rate;
    if(sales)return '1個を出品中';
    return SAVE.relics[id]?'所持 '+number(SAVE.relics[id].owned)+'個':'未入手 ・ '+Relics.marketEffect(id);
  }
  function online(){
    const sales=tab==='sales',list=sales?remote.listings||[]:remote.market.items;
    const rows=list.filter(valid).map(i=>'<section class="box-row">'+summary(i.key,caption(i.key,sales))+
      (sales?(i.fee===undefined?'<p class="friend-hint">手数料改定前の出品です。売上を全額受け取れます。</p>':payout(i.price,i.fee)):'')+
      '<div class="box-price"><strong>'+gold(i.price)+'</strong>'+chartLink(i.key)+button(sales?'take':'buy',sales?'出品取消':'購入へ',i.ref,sales?'ghost':'primary')+'</div></section>');
    let html='<div class="box-price"><b>'+(sales?'出品中 '+rows.length+' / 20':'販売中の'+(kind==='relic'?'秘宝':'宝箱'))+'</b>'+button('refresh','更新','','ghost')+'</div>'+
      (rows.join('')||'<p class="friend-hint">'+(sales?'保管庫から宝箱や重複した秘宝を出品できます。':'このページに出品はありません。')+'</p>');
    if(!sales&&filter){
      html='<div class="box-price"><b>'+MarketChart.name(filter)+' ・ 安い順</b>'+chartLink(filter)+'</div>'+
        '<p class="friend-hint">自分の出品は購入一覧に含まれません。</p>'+html;
    }
    if(!sales){
      html+='<div class="friend-choices">'+(page?button('prev','前の20件'):'')+(remote.market.more?button('next','次の20件'):'')+'</div>';
    }else{
      const log=(remote.sales||[]).filter(valid).map(i=>{
        const amount=i.kind==='sell'?'売却　+'+gold(i.price-(i.fee??0)):'購入　−'+gold(i.price);
        const detail=i.kind==='sell'&&i.fee!==undefined?
          '<div class="market-fees"><span>販売価格 '+gold(i.price)+'</span><span>手数料 '+gold(i.fee)+'</span></div>':'';
        return '<section class="market-history"><div class="box-log">'+summary(i.key,amount)+
          '<small>'+new Date(i.time).toLocaleDateString('ja-JP')+'</small></div>'+detail+'</section>';
      }).join('');
      html+='<h3>売買履歴 <span>最新50件</span></h3>'+(log||'<p class="friend-hint">まだ取引はありません。</p>');
    }
    render(html,!sales&&!filter);
  }
  function registration(){
    render('<div class="box-empty">'+(kind==='relic'?Gallery.seal:art(1))+'<h3>市場で売買を始める</h3></div>'+
      '<p class="friend-hint">フレンドと共通の冒険者登録です。市場には商品情報と価格だけが表示されます。</p>'+
      '<label for="marketName">冒険者名</label><input id="marketName" maxlength="12" autocomplete="off" placeholder="12文字以内・変更不可">'+
      '<p class="friend-hint">名前とIDはフレンド申請時に表示されます。本名は避けてください。所持金・秘宝の個数・取引する宝箱の在庫・フレンド・取引履歴をサーバーに保存します。このブラウザのセーブを削除すると登録を復元できません。</p>'+
      button('join','登録して始める','','wide primary')+button('vault','保管庫に戻る','','wide ghost'));
  }
  function priceForm(initial=''){
    render(summary(sellKey,isRelic(sellKey)?'出品数 1個':'未開封 ・ 1個')+benefits(sellKey)+'<label for="boxPrice">販売価格（G）</label>'+
      '<input id="boxPrice" type="text" inputmode="numeric" maxlength="9" autocomplete="off" placeholder="1〜999,999,999">'+
      '<div id="marketQuote" role="status"></div>'+
      '<p class="friend-hint">販売手数料は1 G未満切り捨てです。出品・取消は無料です。</p>'+
      '<p class="friend-hint">匿名で全プレイヤーに公開されます。出品は宝箱・秘宝を合わせて20件までです。</p>'+
      '<div class="friend-choices market-actions">'+button('vault','戻る','','ghost')+button('quote','出品内容を確認','','primary')+'</div>');
    const input=$('boxPrice');
    input.value=initial;
    const preview=()=>{
      const value=input.value.trim();
      $('marketQuote').innerHTML=payout(priceOK(value)?Number(value):0);
    };
    input.oninput=()=>{status();preview();};
    preview();
  }
  function review(m){
    action=m;
    const {key,op,price}=m;
    const buying=op.startsWith('buy');
    const [title,info,label]=({
      open:['保管庫で開封',GoldWallet.unlimited?'開発用の保管庫から1個使います。':'開封後は出品できません。','1個開封する'],
      list:['出品の確認','売れた時に売上から手数料を差し引きます。','この価格で出品'],
      take:['出品の取り消し','出品中の1個を手元に戻します。','取り消して受け取る'],
      buy:['購入の確認',(isRelic(key)?'秘宝を1個受け取ります。':'未開封のまま保管庫に入ります。')+'購入後の取り消しはできません。','購入を確定']
    })[op.replace(/(Box|Relic)$/,'')];
    const short=buying&&SAVE.gold<price;
    render('<section class="box-review"><h3>'+title+'</h3>'+summary(key,price?gold(price):'未開封 ・ 1個')+
      (op.startsWith('list')?payout(price):benefits(key,buying))+
      (buying?'<p class="trade-total">'+(short?'あと '+gold(price-SAVE.gold)+' 必要です':'購入後の所持金　'+gold(SAVE.gold-price))+'</p>':'')+
      '<p class="friend-hint">'+info+'</p><div class="friend-choices">'+button('back','戻る','','ghost')+
      (short?'':button('yes',label,'','primary'))+'</div></section>');
  }
  function openOne(key){
    const {gold:gain,sale,chestGold,relic,first,rarities}=Treasure.unpack(key);
    Training.balance();
    action=null;
    TreasureView.vaultFeedback(Treasure.info(key).tier,relic);
    const prize=relic===undefined?'':'<div class="box-prize">'+Relics.icon(relic)+'<b>'+Relics.label(relic)+'</b><span>'+
      Relics.rarity(relic)+(first?' ・ 初入手':' ・ 所持 '+SAVE.relics[relic].owned+'個')+'</span></div>';
    render('<div class="box-reveal">'+summary(key,'開封しました',true)+'<strong>+'+gold(gain)+'</strong>'+
      '<p>宝箱 '+gold(chestGold)+' ・ 装備 '+rarities.length+'点を換金 '+gold(sale)+'</p><p>'+[...new Set(rarities)].sort((a,b)=>b-a).map(r=>
        '<span style="color:'+RARITY[r].c+'">'+RARITY[r].name+' ×'+rarities.filter(i=>r===i).length+'</span>').join('　')+
      '</p>'+prize+'</div>'+button('vault','保管庫に戻る','','wide primary'));
  }
  function received(key){
    const id=Relics.marketId(key),record=SAVE.relics[id];
    tab='vault';
    render('<div class="box-reveal relic-received"><h3>秘宝を購入しました</h3>'+
      summary(key,(record.n===1?'初入手　':'')+'所持 '+number(record.owned)+'個')+
      '<p>'+(record.n===1?'図鑑に登録しました。次の冒険から効果が反映されます。':'重複した分は出品・交換できます。')+'</p></div>'+
      button('browse','秘宝の購入に戻る','','wide primary')+button('vault','保管庫に戻る','','wide ghost'));
  }
  async function connect(m){
    if(typeof Friends==='undefined')throw Error('市場に接続できません。再読み込みしてください。');
    if(!SAVE.social&&!m)return registration();
    busy=true;
    $('friendsClose').disabled=true;
    $('friends').setAttribute('aria-busy','true');
    status('市場に接続中…');
    try{
      const stockKey=!m&&Treasure.validKey(sellKey)?sellKey:null;
      const {state,op,note,key}=await Friends.market(m,page,stockKey,kind,filter);
      remote=state;action=null;
      if(!remote.market)throw Error('市場を更新しています。しばらくしてからお試しください。');
      if(/^(list|take|buy)(Box|Relic)$/.test(op)){
        sellKey=null;
        if(!note){
          kind=isRelic(key)?'relic':'box';
          if(op==='buyRelic'){status();return received(key);}
          if(!op.startsWith('list'))vault();
          else{tab='sales';online();}
        }else{tab=op.startsWith('buy')?'browse':'sales';online();}
      }else if(sellKey){
        if(!isRelic(sellKey)&&(remote.boxes?.[sellKey]||0)!==SAVE.chests?.[sellKey]){
          const res=await Friends.market(null,page,sellKey,kind);
          remote=res.state;
        }
        priceForm();
      }else online();
      status(note||({listBox:'出品しました。',listRelic:'秘宝を1個出品しました。',takeRelic:'秘宝を1個手元に戻しました。',
        buyBox:'購入した宝箱を保管庫に入れました。',takeBox:'宝箱を保管庫に戻しました。',join:'登録しました。'})[op]||'');
    }catch(e){
      action=null;
      render('<p class="friend-hint">市場に接続して取引結果を確認してください。</p>'+button('refresh','更新','','wide primary')+button('vault','保管庫に戻る','','wide ghost'));
      status(e.message);
    }finally{
      busy=false;$('friendsClose').disabled=false;$('friends').setAttribute('aria-busy','false');
    }
  }
  function click({market:op,key}){
    if(busy)return;
    status();
    if(op==='chart')return chart(key);
    if(GoldWallet.unlimited&&!['vault','open','back','yes'].includes(op))return;
    if(op==='offers'){
      tab='browse';kind=isRelic(key)?'relic':'box';page=0;filter=key;action=sellKey=null;
      return connect();
    }
    if(op==='box'||op==='relic'){
      if(kind===op)return;
      kind=op;page=0;action=sellKey=filter=null;
      return tab==='vault'?vault():connect();
    }
    if(op==='vault')return vault();
    if(op==='browse'||op==='sales'){tab=op;page=0;sellKey=action=filter=null;return connect();}
    if(op==='join')return connect({op,name:$('marketName').value.trim()});
    if(op==='refresh'||op==='prev'||op==='next'){
      if(op!=='refresh')page=Math.max(0,page+(op==='prev'?-1:1));
      return connect();
    }
    if(op==='sell'){selected=sellKey=key;page=0;return connect();}
    if(op==='open')return review({op,key});
    if(op==='quote'){
      const price=$('boxPrice').value.trim();
      if(!priceOK(price))return status('販売価格は1〜999,999,999 Gの整数で入力してください。');
      return review({op:isRelic(sellKey)?'listRelic':'listBox',key:sellKey,price:Number(price)});
    }
    if(op==='buy'||op==='take'){
      const i=(op==='buy'?remote.market.items:remote.listings).find(i=>i.ref===key);
      return review({op:op+(isRelic(i.key)?'Relic':'Box'),ref:i.ref,price:i.price,key:i.key});
    }
    if(op==='back'){
      if(action?.op.startsWith('list')){priceForm(action.price);action=null;return;}
      action=null;return tab==='vault'?vault():online();
    }
    if(op==='yes'&&action)return action.op==='open'?openOne(action.key):connect(action);
  }
  function init(){
    if(GoldWallet.unlimited){
      for(const b of $('marketTabs').children)b.hidden=!['chart','vault'].includes(b.dataset.market);
    }
    $('openMarket').onclick=()=>{
      $('friendHeading').textContent='市場';
      $('friendTabs').hidden=true;$('marketTabs').hidden=false;
      status();kind='box';page=0;remote=selected=null;
      if(!$('over').hidden||SAVE.social?.pending)vault();else chart();
      $('friends').showModal();
    };
    $('friends').addEventListener('click',async e=>{
      const b=e.target.closest('button[data-market]');
      if(!b||$('marketTabs').hidden)return;
      try{await click(b.dataset);}catch(err){status(err.message);}
    });
    $('friends').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
    if(typeof Friends==='undefined')$('friendsClose').onclick=()=>$('friends').close();
  }
  return {init};
})();
