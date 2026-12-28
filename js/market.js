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
  let tab,page,remote,action,busy=false,sellKey,kind,filter,selected,batch;
  const chartLink=key=>GoldWallet.unlimited?'':button('chart','相場',key,'ghost');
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
    batch=null;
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
    const rows=stock();
    const offline=GoldWallet.unlimited;
    const hint=offline?'開発版では開封のみ可能です。市場への出品は通常版の保管庫で行えます。':
      rows.length?'未開封のまま出品できます。ここで開けると、宝箱のゴールドと装備の換金額を受け取れます。':'';
    const boxes=rows.map(x=>'<section class="box-row">'+summary(x.key,'所持 '+number(x.n)+'個　秘宝 '+x.rate)+
      '<div class="friend-choices">'+chartLink(x.key)+(offline?'':button('sell','出品する',x.key))+
      button('open','開封する',x.key,'primary')+'</div></section>').join('');
    const empty='<div class="box-empty">'+art(0)+'<h3>保管庫は空です</h3>'+
      (offline?'':'<p>ウェーブ突破後に「未開封で持ち帰る」を選ぶと、ここで開封・出品できます。</p>'+
        button('browse','販売中の宝箱を見る','','wide primary'))+'</div>';
    const tools=rows.length?'<div class="friend-choices lot-tools">'+button('batchOpen','一括開封','','primary')+
      (offline||SAVE.social?.pending?'':button('batchSell','一括出品'))+'</div>':'';
    render(tools+retry+(hint?'<p class="friend-hint">'+hint+'</p>':'')+(boxes||empty),!offline);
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
      Friends.consent+button('join','規約に同意して登録','','wide primary')+button('vault','保管庫に戻る','','wide ghost'));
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
  const stock=()=>Treasure.entries().map(([key,n])=>({...Treasure.info(key),n})).sort((a,b)=>b.tier-a.tier||b.floor-a.floor);
  const lotName=x=>'W'+number(x.floor)+' '+Treasure.labels[x.tier];
  const totalQty=lots=>lots.reduce((sum,r)=>sum+r.qty,0);
  function batchForm(){
    const sell=batch.sell,limit=sell?20-(remote.listings?.length||0):Infinity;
    if(limit<=0){
      vault();status('出品枠がいっぱいです。「出品・履歴」から確認できます。');return;
    }
    batch.limit=limit;
    const rows=batch.rows??=stock().map(x=>({...x,qty:sell?0:x.n,price:''}));
    const fields=rows.map((x,i)=>{
      const name=lotName(x);
      return '<section class="lot-row" data-row="'+i+'">'+
        '<button type="button" class="lot-check" aria-pressed="false">'+art(x.tier)+
        '<span><b>'+name+'</b><small>所持 '+number(x.n)+'個 ・ 秘宝 '+x.rate+'</small></span></button>'+
        '<div class="lot-edit"><div class="lot-qty"><button type="button" data-add="-1" aria-label="'+name+'を減らす">−</button>'+
        '<input aria-label="'+name+'の個数" inputmode="numeric" maxlength="13" value="'+x.qty+'">'+
        '<button type="button" data-add="1" aria-label="'+name+'を増やす">＋</button></div>'+
        (sell?'<div class="lot-unit"><input inputmode="numeric" maxlength="9" placeholder="1箱の価格" aria-label="'+name+'の単価" value="'+x.price+'"> G</div>':
        '<small>1箱 '+number(x.low)+'〜'+gold(x.high)+'</small>')+'</div></section>';
    }).join('');
    const many=rows.reduce((s,x)=>s+x.n,0)>limit;
    render('<h3>'+(sell?'一括出品 <span>空き '+limit+' / 20枠</span>':'一括開封')+'</h3>'+
      '<p class="friend-hint">'+(sell?'1箱ずつ出品します。宝箱を選び、種類ごとに1箱の価格を入力してください。':'開ける宝箱を選んでください。残したい分は個数を減らせます。')+'</p>'+
      '<div class="friend-choices">'+button('allLots',many?'上から'+limit+'個を選択':'すべて選択')+button('clearLots','選択を解除','','ghost')+'</div>'+
      (sell?'<div class="lot-common"><input id="lotCommon" inputmode="numeric" maxlength="9" placeholder="共通の単価（G）" aria-label="共通の単価（G）">'+
        button('setLots','選択分に適用')+'</div>':'')+
      '<div id="lotRows">'+fields+'</div><div class="lot-footer"><div id="lotTotal" role="status"></div>'+
      '<div class="friend-choices">'+button('vault','戻る','','ghost')+button('reviewLots',sell?'出品内容を確認':'開封内容を確認','','primary')+'</div></div>');
    const root=$('lotRows');
    const room=x=>Math.min(x.n,limit-totalQty(rows)+x.qty);
    function update(){
      const count=totalQty(rows);
      for(const [i,x] of rows.entries()){
        const row=root.children[i],input=row.querySelector('.lot-qty input');
        row.querySelector('.lot-check').setAttribute('aria-pressed',x.qty>0);
        row.querySelector('[data-add="-1"]').disabled=!x.qty;
        row.querySelector('[data-add="1"]').disabled=x.qty>=Math.min(x.n,limit-count+x.qty);
        if(input!==document.activeElement||Number(input.value)!==x.qty)input.value=x.qty;
      }
      $('lotTotal').innerText=number(count)+'個を選択'+(sell?'　残り '+(limit-count)+'枠':'');
      body().querySelector('[data-market="reviewLots"]').disabled=!count;
    }
    const digits=s=>s.trim().replace(/[０-９]/g,c=>String(c.charCodeAt(0)-65296));
    root.onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      const x=rows[b.closest('[data-row]').dataset.row],max=room(x);
      if(!max)return status('出品枠の上限です。ほかの宝箱の個数を減らしてください。');
      x.qty=b.dataset.add?Math.max(0,Math.min(max,x.qty+Number(b.dataset.add))):x.qty?0:max;
      status();update();
    };
    root.oninput=e=>{
      const input=e.target,x=rows[input.closest('[data-row]').dataset.row];
      input.value=digits(input.value);
      if(!/^\d*$/.test(input.value)){
        input.value=input.closest('.lot-unit')?x.price:x.qty;
        return status('数字のみを入力してください。');
      }
      status();
      if(input.closest('.lot-unit'))x.price=input.value;
      else{
        const max=room(x);
        if(Number(input.value)>max)status('選択できるのは '+number(max)+'個までです。');
        x.qty=Math.min(max,Number(input.value));update();
      }
    };
    root.onfocusout=e=>{if(e.target.closest('.lot-qty')&&!e.target.value)e.target.value='0';};
    batch.choose=all=>{
      let left=all?limit:0;
      for(const x of rows){x.qty=Math.min(left,x.n);left-=x.qty;}
      update();
    };
    batch.setPrice=()=>{
      const price=digits($('lotCommon').value);
      if(!totalQty(rows))return status('先に宝箱を選択してください。');
      if(!priceOK(price))return status('1箱の価格を1〜999,999,999 Gで入力してください。');
      for(const [i,x] of rows.entries())if(x.qty)root.children[i].querySelector('.lot-unit input').value=x.price=price;
      status('選択した宝箱に1箱 '+gold(Number(price))+' を設定しました。');
    };
    update();
  }

  function batchReview(){
    const {rows,sell,limit}=batch,count=totalQty(rows);
    if(!count||count>limit)return status('選択した個数を確認してください。');
    const lots=[];
    let fee=0,total=0;
    for(const [i,x] of rows.entries()){
      if(!x.qty)continue;
      if(sell&&!priceOK(x.price)){
        $('lotRows').children[i].querySelector('.lot-unit input').focus();
        return status(lotName(x)+'の価格を1〜999,999,999 Gで入力してください。');
      }
      const price=Number(x.price);
      lots.push({key:x.key,qty:x.qty,...(sell?{price}:{})});
      fee+=Math.floor(price/10)*x.qty;
      total+=price*x.qty;
    }
    action={op:sell?'listBoxes':'unpack',lots};
    const lines=lots.map(l=>{
      const x=Treasure.info(l.key);
      return '<div class="lot-line">'+art(x.tier)+'<span>'+lotName(x)+' × '+number(l.qty)+'</span>'+
        (sell?'<b>1箱 '+gold(l.price)+'</b>':'')+'</div>';
    }).join('');
    render('<h3>'+number(count)+'個の'+(sell?'出品':'開封')+'を確認</h3>'+lines+
      (sell?'<div class="lot-line">完売時の売上<b>'+gold(total)+'</b></div>'+payout(total,fee)+
        '<p class="friend-hint">1箱ずつ販売します。手数料は各箱の売価の10％で、1 G未満は切り捨てます。</p>':
        '<p class="friend-hint">装備はゴールドに換金し、秘宝は図鑑に加えます。開封後は出品できません。</p>')+
      '<div class="friend-choices">'+button('editLots','選び直す','','ghost')+button('confirmLots',number(count)+'個を'+(sell?'出品':'開封'),'','primary')+'</div>');
  }

  function openLots(lots){
    const rewards=Treasure.unpackMany(lots);
    action=batch=null;
    Training.balance();
    const rarity=[0,0,0,0,0],relics=new Map(),groups=new Map();
    let coins=0,sale=0,tier=0;
    for(const r of rewards){
      tier=Math.max(tier,r.tier);
      coins+=r.chestGold;sale+=r.sale;
      for(const rar of r.rarities)rarity[rar]++;
      if(r.relic!==undefined){
        if(!relics.has(r.relic))relics.set(r.relic,{first:r.first,n:0});
        relics.get(r.relic).n++;
      }
      if(!groups.has(r.key))groups.set(r.key,{tier:r.tier,floor:r.floor,amount:0,qty:0});
      const group=groups.get(r.key);
      group.amount+=r.gold;group.qty++;
    }
    const prizes=[...relics].map(([id,{first,n}])=>'<div class="lot-prize">'+Relics.icon(id)+
      '<div><b>'+Relics.label(id)+' × '+n+'</b><small>'+Relics.rarity(id)+(first?' ・ 初入手':'')+'</small></div></div>').join('');
    const detail=[...groups.values()].map(g=>'<div class="lot-line">'+art(g.tier,true)+'<span>'+lotName(g)+' × '+number(g.qty)+'</span><b>+'+gold(g.amount)+'</b></div>').join('');
    const items=rarity.map((n,i)=>n?'<span style="color:'+RARITY[i].c+'">'+RARITY[i].name+' ×'+number(n)+'</span>':'').filter(Boolean).reverse().join('　');
    render('<div class="lot-result"><h3>'+number(rewards.length)+'個を開封しました</h3>'+
      '<div id="lotBurst"></div><strong>+'+gold(coins+sale)+'</strong></div>'+
      prizes+'<dl class="box-benefits"><div><dt>宝箱のゴールド</dt><dd>'+gold(coins)+'</dd></div>'+
      '<div><dt>装備 '+number(rarity.reduce((n,v)=>n+v,0))+'点を換金</dt><dd>'+gold(sale)+'</dd></div></dl>'+
      '<p class="friend-hint">'+items+'</p><h3>宝箱ごとの合計</h3>'+detail+button('vault','保管庫に戻る','','wide primary'));
    TreasureView.vaultFeedback(tier,relics.size?Math.max(...relics.keys()):undefined);
    const burst=$('lotBurst');
    function show(i){
      if(!burst.isConnected||!$('friends').open)return;
      const end=Math.min(i+5,rewards.length);
      burst.innerHTML=rewards.slice(i,end).map(r=>'<span data-tier="'+r.tier+'">'+art(r.tier)+art(r.tier,true)+'</span>').join('');
      if(end<rewards.length&&!matchMedia('(prefers-reduced-motion: reduce)').matches)setTimeout(()=>show(end),650);
    }
    show(0);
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
      if(m?.op==='listBoxes'){
        // 先に対象の在庫だけ同期する。切断時はこの段階と出品確定を区別して再照会する。
        const keys=m.lots.map(l=>l.key);
        await Friends.market(null,page,keys,kind);
      }
      const {state,op,note,key,lots}=await Friends.market(m,page,stockKey,kind,filter);
      remote=state;action=null;
      if(!remote.market)throw Error('市場を更新しています。しばらくしてからお試しください。');
      if(op==='listBoxes'){
        batch=null;tab='sales';kind='box';online();
        status(note||'宝箱を'+number(totalQty(lots))+'個出品しました。');return;
      }else if(/^(list|take|buy)(Box|Relic)$/.test(op)){
        sellKey=null;
        if(!note){
          kind=isRelic(key)?'relic':'box';
          if(op==='buyRelic'){status();return received(key);}
          if(!op.startsWith('list'))vault();
          else{tab='sales';online();}
        }else{tab=op.startsWith('buy')?'browse':'sales';online();}
      }else if(batch?.sell){
        status(note||'');batchForm();return;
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
    if(['chart','browse','sales','box','relic'].includes(op))batch=null;
    if(op==='chart')return chart(key);
    if(op==='batchOpen'||op==='batchSell'){
      const sell=op==='batchSell';
      if(sell&&(GoldWallet.unlimited||SAVE.social?.pending))return;
      batch={sell};action=sellKey=filter=null;page=0;kind='box';
      return sell?connect():batchForm();
    }
    if(batch){
      if(op==='allLots'||op==='clearLots')return batch.choose(op==='allLots');
      if(op==='setLots')return batch.setPrice();
      if(op==='reviewLots')return batchReview();
      if(op==='editLots'){action=null;return batchForm();}
      if(op==='confirmLots'&&action){
        if(action.op==='unpack')return openLots(action.lots);
        if(action.op==='listBoxes'&&!GoldWallet.unlimited)return connect(action);
      }
    }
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
      for(const b of $('marketTabs').children)b.hidden=b.dataset.market!=='vault';
      $('openMarket').lastChild.textContent='保管庫';
    }
    $('openMarket').onclick=()=>{
      $('friendHeading').textContent=GoldWallet.unlimited?'保管庫':'市場';
      $('friendTabs').hidden=true;$('marketTabs').hidden=false;
      status();kind='box';page=0;remote=selected=batch=null;
      if(GoldWallet.unlimited||!$('over').hidden||SAVE.social?.pending)vault();else chart();
      $('friends').showModal();
    };
    $('friends').addEventListener('click',async e=>{
      const b=e.target.closest('button[data-market]');
      if(!b||$('marketTabs').hidden)return;
      try{await click(b.dataset);}catch(err){status(err.message);}
    });
    $('friends').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
    $('friends').addEventListener('close',()=>{batch=null;});
    if(typeof Friends==='undefined')$('friendsClose').onclick=()=>$('friends').close();
  }
  return {init};
})();
