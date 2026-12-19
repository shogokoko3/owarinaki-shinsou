'use strict';
// 保管庫はオフラインでも使える。市場だけフレンドと同じ取引口座を使う。
const Market=(()=>{
  const number=n=>n.toLocaleString('ja-JP');
  const gold=n=>number(n)+' G';
  const button=(op,text,key='',cls='')=>'<button type="button" class="btn '+cls+'" data-market="'+op+'" data-key="'+key+'">'+text+'</button>';
  const art=(tier,open=false)=>'<svg class="box-art" aria-hidden="true" viewBox="'+tier*512+' '+(open?490:0)+' 512 480">'+
    '<image href="art/chests.webp" width="1536" height="1024" preserveAspectRatio="none"/></svg>';
  const valid=item=>item&&Treasure.validKey(item.key)&&Number.isInteger(item.price)&&item.price>0&&item.price<=999999999&&
    typeof item.ref==='string'&&/^[a-f0-9-]{36}$/.test(item.ref);
  const body=()=>$('friendBody');
  let tab,page,remote,action,busy=false,sellKey;
  function status(text=''){
    $('friendStatus').hidden=!text;
    $('friendStatus').textContent=text;
  }
  function render(html){
    const count=Treasure.entries().reduce((n,[,qty])=>n+qty,0);
    for(const b of $('marketTabs').children)b.setAttribute('aria-pressed',b.dataset.market===tab);
    body().innerHTML='<div class="box-bar"><span>保管中 <b>'+number(count)+'個</b></span><strong>'+gold(SAVE.gold)+'</strong></div>'+html;
    body().scrollTop=0;
  }
  function summary(key,subtitle,opened=false){
    const x=Treasure.info(key);
    return '<div class="box-summary" data-tier="'+x.tier+'">'+art(x.tier,opened)+'<div><small>W'+number(x.floor)+'</small><b>'+
      x.label+'の宝箱</b><span>'+subtitle+'</span></div></div>';
  }
  function benefits(key){
    const x=Treasure.info(key);
    return '<dl class="box-benefits"><div><dt>装備 '+x.count+'点を換金</dt><dd>'+number(x.low)+'〜'+gold(x.high)+'</dd></div>'+
      '<div><dt>秘宝の当選確率</dt><dd>'+x.rate+'</dd></div></dl>';
  }
  function vault(){
    tab='vault';action=sellKey=null;
    const rows=Treasure.entries().map(([key,n])=>({...Treasure.info(key),n})).sort((a,b)=>b.tier-a.tier||b.floor-a.floor);
    const retry=SAVE.social?.pending?button('sales','通信中の取引を再確認','', 'wide'):
      SAVE.social?.selling?button('sales','出品状況・売上を確認','','wide'):'';
    render(retry+(rows.length?'<p class="friend-hint">未開封のまま出品できます。ここで開けると装備はゴールドに換金されます。</p>'+
      rows.map(x=>'<section class="box-row">'+summary(x.key,'所持 '+number(x.n)+'個　秘宝 '+x.rate)+
        '<div class="friend-choices">'+button('sell','出品する',x.key)+button('open','開封する',x.key,'primary')+'</div></section>').join(''):
      '<div class="box-empty">'+art(0)+'<h3>保管庫は空です</h3><p>ボス撃破後に「未開封で持ち帰る」を選ぶと、ここで開封・出品できます。</p>'+
      button('browse','市場を見に行く','','wide primary')+'</div>'));
  }
  function online(){
    const sales=tab==='sales',list=sales?remote.listings||[]:remote.market.items;
    const rows=list.filter(valid).map(i=>'<section class="box-row">'+summary(i.key,'秘宝 '+Treasure.info(i.key).rate)+
      '<div class="box-price"><strong>'+gold(i.price)+'</strong>'+button(sales?'take':'buy',sales?'出品取消':'購入へ',i.ref,sales?'ghost':'primary')+'</div></section>');
    let html='<div class="box-price"><b>'+(sales?'出品中 '+rows.length+' / 20':'販売中の宝箱')+'</b>'+button('refresh','更新','','ghost')+'</div>'+
      (rows.join('')||'<p class="friend-hint">'+(sales?'保管庫で宝箱を選ぶと出品できます。':'このページに出品はありません。')+'</p>');
    if(!sales){
      html+='<div class="friend-choices">'+(page?button('prev','前の20件'):'')+(remote.market.more?button('next','次の20件'):'')+'</div>';
    }else{
      const log=(remote.sales||[]).filter(valid).map(i=>'<div class="box-log">'+summary(i.key,
        (i.kind==='sell'?'売却　+':'購入　−')+gold(i.price))+'<small>'+new Date(i.time).toLocaleDateString('ja-JP')+'</small></div>').join('');
      html+='<h3>売買履歴 <span>最新50件</span></h3>'+(log||'<p class="friend-hint">まだ取引はありません。</p>');
    }
    render(html);
  }
  function registration(){
    render('<div class="box-empty">'+art(1)+'<h3>宝箱の売買を始める</h3></div>'+
      '<p class="friend-hint">フレンドと共通の冒険者登録です。市場には箱の種類・ウェーブ・価格だけが表示されます。</p>'+
      '<label for="marketName">冒険者名</label><input id="marketName" maxlength="12" autocomplete="off" placeholder="12文字以内・変更不可">'+
      '<p class="friend-hint">名前とIDはフレンド申請時に表示されます。本名は避けてください。所持金・秘宝の個数・取引する宝箱の在庫・フレンド・取引履歴をサーバーに保存します。このブラウザのセーブを削除すると登録を復元できません。</p>'+
      button('join','登録して始める','','wide primary')+button('vault','保管庫に戻る','','wide ghost'));
  }
  function priceForm(){
    render(summary(sellKey,'未開封 ・ 1個')+benefits(sellKey)+'<label for="boxPrice">販売価格（G）</label>'+
      '<input id="boxPrice" type="text" inputmode="numeric" maxlength="9" autocomplete="off" placeholder="1〜999,999,999">'+
      '<p class="friend-hint">すべての登録プレイヤーが購入できます。売れる前なら出品を取り消せます。</p>'+
      button('quote','出品内容を確認','','wide primary')+button('vault','戻る','','wide ghost'));
  }
  function review(m){
    action=m;
    const {key,op,price}=m;
    const [title,info,label]=({
      open:['保管庫で開封','開封後は出品できません。','1個開封する'],
      listBox:['出品の確認','売れるまで市場に預けます。手数料はかかりません。','この価格で出品'],
      takeBox:['出品の取り消し','未開封のまま保管庫に戻します。','取り消して受け取る'],
      buyBox:['購入の確認','未開封のまま保管庫に入ります。購入後の取り消しはできません。','購入を確定']
    })[op];
    const short=op==='buyBox'&&SAVE.gold<price;
    render('<section class="box-review"><h3>'+title+'</h3>'+summary(key,price?gold(price):'未開封 ・ 1個')+benefits(key)+
      (op==='buyBox'?'<p class="trade-total">'+(short?'あと '+gold(price-SAVE.gold)+' 必要です':'購入後の所持金　'+gold(SAVE.gold-price))+'</p>':'')+
      '<p class="friend-hint">'+info+'</p><div class="friend-choices">'+button('back','戻る','','ghost')+
      (short?'':button('yes',label,'','primary'))+'</div></section>');
  }
  function openOne(key){
    const {gold:gain,relic,first,rarities}=Treasure.unpack(key);
    Training.balance();
    action=null;
    TreasureView.vaultFeedback(Treasure.info(key).tier,relic);
    const prize=relic===undefined?'':'<div class="box-prize">'+Relics.icon(relic)+'<b>'+Relics.label(relic)+'</b><span>'+
      Relics.rarity(relic)+(first?' ・ 初入手':' ・ 所持 '+SAVE.relics[relic].owned+'個')+'</span></div>';
    render('<div class="box-reveal">'+summary(key,'開封しました',true)+'<strong>+'+gold(gain)+'</strong>'+
      '<p>装備 '+rarities.length+'点を換金</p><p>'+[...new Set(rarities)].sort((a,b)=>b-a).map(r=>
        '<span style="color:'+RARITY[r].c+'">'+RARITY[r].name+' ×'+rarities.filter(i=>r===i).length+'</span>').join('　')+
      '</p>'+prize+'</div>'+button('vault','保管庫に戻る','','wide primary'));
  }
  async function connect(m){
    if(typeof Friends==='undefined')throw Error('市場に接続できません。再読み込みしてください。');
    if(!SAVE.social&&!m)return registration();
    busy=true;
    $('friendsClose').disabled=true;
    $('friends').setAttribute('aria-busy','true');
    status('市場に接続中…');
    try{
      const {state,op,note}=await Friends.market(m,page,m?null:sellKey);
      remote=state;action=null;
      if(!remote.market)throw Error('市場を更新しています。しばらくしてからお試しください。');
      if(op==='listBox'||op==='takeBox'||op==='buyBox'){
        sellKey=null;
        if(!note&&op!=='listBox')vault();
        else{tab=op==='buyBox'?'browse':'sales';online();}
      }else if(sellKey){
        if(op==='join'||op&&op!=='sync'||(remote.boxes?.[sellKey]||0)!==SAVE.chests?.[sellKey]){
          const res=await Friends.market(null,page,sellKey);
          remote=res.state;
        }
        priceForm();
      }else online();
      status(note||({listBox:'出品しました。',buyBox:'購入した宝箱を保管庫に入れました。',takeBox:'宝箱を保管庫に戻しました。',join:'登録しました。'})[op]||'');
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
    if(op==='vault')return vault();
    if(op==='browse'||op==='sales'){tab=op;page=0;sellKey=action=null;return connect();}
    if(op==='join')return connect({op,name:$('marketName').value.trim()});
    if(op==='refresh'||op==='prev'||op==='next'){
      if(op!=='refresh')page=Math.max(0,page+(op==='prev'?-1:1));
      return connect();
    }
    if(op==='sell'){sellKey=key;page=0;return connect();}
    if(op==='open')return review({op,key});
    if(op==='quote'){
      const price=$('boxPrice').value.trim();
      if(!/^[1-9]\d{0,8}$/.test(price))return status('販売価格は1〜999,999,999 Gの整数で入力してください。');
      return review({op:'listBox',key:sellKey,price:Number(price)});
    }
    if(op==='buy'||op==='take'){
      const i=(op==='buy'?remote.market.items:remote.listings).find(i=>i.ref===key);
      return review({op:op==='buy'?'buyBox':'takeBox',ref:i.ref,price:i.price,key:i.key});
    }
    if(op==='back'){
      if(action?.op==='listBox'){priceForm();$('boxPrice').value=action.price;action=null;return;}
      action=null;return tab==='vault'?vault():online();
    }
    if(op==='yes'&&action)return action.op==='open'?openOne(action.key):connect(action);
  }
  function init(){
    $('openMarket').onclick=()=>{
      $('friendHeading').textContent='宝箱市場';
      $('friendTabs').hidden=true;$('marketTabs').hidden=false;
      status();page=0;remote=null;vault();$('friends').showModal();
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
