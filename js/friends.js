'use strict';
// 交換には初回の所持数と以後の増減だけを送る。進捗カードは共有を選んだ場合のみ。
const Friends = (() => {
  const api='https://abyss-exchange-shogokoko3.shogokoko3.chatgpt.site/exchange';
  const num=n=>n.toLocaleString('ja-JP');
  const gold=n=>num(n)+' G';
  const list=()=>Array.from({length:Relics.total},(_,i)=>i);
  const balance=()=>[SAVE.gold,...list().map(i=>SAVE.relics[i]?.owned||0)];
  const canGive=a=>Number.isInteger(a)&&a!==0&&(a>0?a<=SAVE.gold:SAVE.relics[-a-1]?.owned>1);
  const random=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
  const nameOK=s=>typeof s==='string'&&/^\p{L}[\p{L}\p{N}ー・_-]{0,11}$/u.test(s);
  const idOK=s=>typeof s==='string'&&/^[A-F0-9]{12}$/.test(s);
  const validValues=q=>Array.isArray(q)&&q.length===37&&q.every(n=>Number.isSafeInteger(n)&&n>=0);
  const validAsset=n=>Number.isInteger(n)&&n!==0&&n>=-36&&n<=999999999;
  const config=()=>SAVE.social;
  const consent='<p class="community-note"><a href="support.html#terms" target="_blank" rel="noopener">利用規約</a>・<a href="support.html#privacy" target="_blank" rel="noopener">プライバシー</a>をご確認ください。嫌がらせや連絡先の掲載は禁止です。</p>';
  function controls(id){
    if(!idOK(id))return '';
    return '<details class="fold moderation"><summary>通報・ブロック</summary>'+
      '<select aria-label="通報理由"><option value="name">不適切な名前</option><option value="bio">不適切な自己紹介</option><option value="trade">不正な取引</option><option value="other">その他の迷惑行為</option></select>'+
      '<div><button type="button" class="btn" data-safe="report" data-peer="'+id+'">通報する</button>'+
      '<button type="button" class="btn" data-safe="block" data-peer="'+id+'">ブロック</button></div></details>';
  }
  function moderate(e,send){
    const b=e.target.closest('button[data-safe]');
    if(!b||busy)return;
    const {safe:op,peer}=b.dataset;
    const reason=b.closest('details')?.querySelector('select')?.value;
    const text=op==='block'?'フレンド関係と申請を解除し、進行中の個人取引を取り消してブロックしますか？':op==='report'?'この冒険者のプロフィールと選択した理由を運営に通報しますか？':'ブロックを解除しますか？';
    if(confirm(text))send({op,peer,reason},op==='block'?'ブロックしました。':op==='report'?'通報を受け付けました。':'解除しました。');
  }
  function myCard(){
    const best=c=>Journey.overall(c.id);
    const job=CLASSES.reduce((a,c)=>best(c)>best(a)?c:a,CLS[SAVE.last]||CLASSES[0]);
    const normal=Relics.count();
    return {job:CLASSES.indexOf(job),lv:masteryLevel(job.id).lv,floor:best(job),normal,
      mystic:Object.keys(SAVE.relics).length-normal,city:Town.city()};
  }
  function progress(){
    const c=myCard();
    // 通信時だけ旧版のW101起点に変換し、既存の進化先別ランキングと比較可能にする。
    const endless={};
    for(const job of CLASSES)for(const [key,wave] of Object.entries(SAVE.journeys[job.id].records)){
      if(wave>0)endless[key]=Descent.end+wave;
    }
    return {job:c.job,lv:c.lv,wave:c.floor,town:c.city.levels.reduce((v,n)=>v+n,0),endless};
  }
  function honors(p,old){
    const b=p?.board;
    if(!b)return old;
    const a=b.me?.titles;
    if(!Number.isSafeInteger(b.until)||!Array.isArray(a)||a.length!==4||
       !a.every(n=>Number.isInteger(n)&&n>=0&&n<=10))fail('称号を確認できません。');
    return {until:b.until,ranks:a};
  }
  function cardFor(id){
    if(id===state.id)return myCard();
    const c=state.links[id]?.status==='friend'&&state.directory?.[id]?.card;
    if(!c||![c.job,c.lv,c.floor,c.normal,c.mystic].every(n=>Number.isSafeInteger(n)&&n>=0)||
       !CLASSES[c.job]||!Array.isArray(c.city?.levels)||![17,18].includes(c.city.levels.length)||
       !c.city.levels.every(n=>Number.isInteger(n)&&n>=0&&n<=5))return null;
    return {...c,city:Town.identity(c.city.levels,c.city)};
  }
  let state=null,busy=false,tab='friends',screen='',action=null,timer;
  const fail=text=>{throw new Error(text);};
  // 先に一つの保存データに仮押さえと送信内容を記録。通信切断後は同じ操作番号で照会する。
  function persist(next) {
    if(!writeSave(next,true))fail('保存できません。他のタブを閉じて再読み込みするか、端末の空き容量を確認してください。');
    SAVE=next;
    Training.balance();
  }
  function reserve(s,m) {
    let hold=m.op==='offer'||m.op==='accept'?m.give:0;
    if(m.op==='buyBox'||m.op==='buyRelic')hold=m.price;
    if(m.op==='listRelic'){
      const id=Relics.marketId(m.key);
      if(id===null)fail('出品する秘宝を確認してください。');
      hold=-id-1;
    }
    if(hold&&!canGive(hold))fail('所持数が足りません。最初の1個は保護されます。');
    const next={...SAVE},after=balance();
    if(m.op==='listBox')Treasure.adjust(next,m.key,-1);
    if(m.op==='listBoxes')for(const {key,qty} of m.lots)Treasure.adjust(next,key,-qty);
    if(hold>0){next.gold-=hold;after[0]-=hold;}
    if(hold<0){
      const id=-hold-1;
      next.relics={...SAVE.relics,[id]:{...SAVE.relics[id],owned:--after[-hold]}};
    }
    next.social={...s,pending:{message:m,after}};
    persist(next);
  }
  function reconcile(s,p,m,after) {
    if(!idOK(p?.id)||!nameOK(p.name)||!validValues(p.wallet)||!validValues(p.total)||
       (s.id&&s.id!==p.id)||p.seq!==(m.seq??s.seq)|| (m.nonce&&m.nonce!==p.nonce))
      fail('取引の照合に失敗しました。もう一度更新してください。');
    for(const [key,value] of Object.entries(p.links))
      if(!idOK(key)||!nameOK(value.name))fail('フレンド情報を確認できません。');
    for(const t of p.trades)
      if(!idOK(t.peer)||!nameOK(t.name)||!validAsset(t.give)||!validAsset(t.want)||
        !/^[a-f0-9-]{36}$/.test(t.id))fail('取引内容を確認できません。');
    const now=balance(), next={...SAVE,relics:{...SAVE.relics}};
    // 返信待ちの間に冒険で増減した分を保持。取り消しによる返却は累計を増やさない。
    next.gold=p.wallet[0]+now[0]-after[0];
    if(!Number.isSafeInteger(next.gold)||next.gold<0)fail('所持金の照合に失敗しました。');
    for(const id of list()){
      const k=id+1,old=SAVE.relics[id];
      const owned=p.wallet[k]+now[k]-after[k];
      const gain=p.total[k]-(m.op==='join'?m.wallet[k]:s.total[k]+(m.delta?.[k]||0));
      const n=(old?.n||0)+gain;
      if(gain<0||!Number.isSafeInteger(n)||owned>n||owned<0||(old&&owned===0))fail('秘宝の照合に失敗しました。');
      if(n){
        next.relics[id]={wave:old?.wave||0,n,owned};
        if(old?.market||(!old&&m.op==='buyRelic'&&!p.note&&m.key==='r:'+id))next.relics[id].market=true;
      }
    }
    // 出品時に仮押さえした箱とサーバー在庫の差だけを反映。通信待ちの間に持ち帰った箱は残す。
    const expected={...s.boxes},boxes=p.boxes||{};
    for(const [k,n] of m.boxDelta||[])expected[k]=(expected[k]||0)+n;
    if(m.op==='listBox')expected[m.key]=(expected[m.key]||0)-1;
    if(m.op==='listBoxes')for(const {key,qty} of m.lots)expected[key]=(expected[key]||0)-qty;
    let changed=false;
    for(const k of new Set([...Object.keys(expected),...Object.keys(boxes)])){
      const n=boxes[k]??0,diff=n-(expected[k]||0);
      if(!Treasure.validKey(k)||!Number.isSafeInteger(n)||n<0)fail('宝箱の照合に失敗しました。');
      if(diff){Treasure.adjust(next,k,diff);changed=true;}
    }
    next.social={id:p.id,name:p.name,token:s.token,seq:p.seq,base:p.wallet,total:p.total,share:!!p.card,boxes,
      enrolled:!!p.enrolled,closed:!!p.closed,honors:honors(p,s.honors),
      selling:p.listings?.length||0,latestSale:p.sales?.[0]?.ref};
    if(s.pending||changed||s.share!==!!p.card||JSON.stringify(s.base)!==JSON.stringify(p.wallet)||
       !!s.enrolled!==!!p.enrolled||!!s.closed!==!!p.closed||JSON.stringify(s.honors)!==JSON.stringify(next.social.honors))persist(next);
    $('openMarket').classList.remove('waiting');
    state=p;
    return m.op==='state'||m.op==='refresh'?'':p.note;
  }
  async function sync(command,marketPage,stockKey,marketKind,board,marketKey){
    let s=config();
    if(!s){
      if(command?.op!=='join')fail('最初に名前を登録してください。');
      if(/https?:|www\.|@|運営公式|公式運営|管理者|死ね|殺す|自殺しろ|レイプ|児童ポルノ|ばか野郎|admin|moderator/i.test(command.name.normalize('NFKC').replace(/[・_ー-]/g,'')))fail('別の冒険者名をお試しください。');
      reserve({token:random(32),seq:0},{...command,wallet:balance()});
    }else if(!s.pending){
      const delta=balance().map((v,i)=>v-s.base[i]);
      const changed=!board&&s.share&&JSON.stringify(state?.card)!==JSON.stringify(myCard());
      // 未登録・保管庫だけの利用では送信しない。出品する種類だけを事前に同期する。
      const keys=Array.isArray(stockKey)?stockKey:stockKey?[stockKey]:[];
      const boxDelta=keys.map(k=>[k,(SAVE.chests?.[k]||0)-(s.boxes?.[k]||0)]).filter(([,diff])=>diff);
      if(command||changed||boxDelta.length||delta.some(v=>v))reserve(s,{...(s.share?{card:myCard()}:{}),
        ...((command?.enabled||s.enrolled)&&command?.enabled!==false?{progress:progress()}:{}),...(command||{op:'sync'}),
        ...(boxDelta.length?{boxDelta}:{}),seq:s.seq+1,nonce:random(16),delta});
    }else if(command)fail('先に通信中の取引を更新してください。');
    s=config();
    // 閲覧だけなら取引番号を進めない。進捗はホームと同じ方法で差分がある時だけ更新する。
    const {message,after}=s.pending||{message:board&&s.enrolled?inboxMessage(s):{op:'state'},after:balance()};
    // 先に仮押さえと操作番号を同期。移行先でも同じ操作の結果だけを再照会できる。
    if(s.pending&&typeof CloudSave!=='undefined')await CloudSave.flush();
    const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),12000);
    let data;
    try{
      const res=await fetch(api,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',
        headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({...message,token:s.token,device:typeof CloudSave!=='undefined'?CloudSave.device():undefined,directory:!board&&marketPage===undefined,marketPage,marketKind,board,marketKey}),signal:controller.signal});
      if(!res.ok)throw new Error();
      data=await res.json();
    }catch{fail(s.pending?'通信が途切れました。処理中の内容を保存しました。「更新」で再確認してください。':'通信できません。「更新」で再接続してください。');}
    finally{clearTimeout(timeout);}
    if(data.error)fail(data.error);
    if(config()!==s)fail('データが更新されました。再読み込みしてください。');
    const note=reconcile(s,data.state,message,after);
    if(!board)rankPages.clear(); // 受信した申請・取引でプロフィールが変わる場合がある。
    return note;
  }
  function inboxMessage(s){
    const msg={op:s.share||s.enrolled?'refresh':'state',token:s.token,version:s.seq};
    if(s.share)msg.card=myCard();
    if(s.enrolled)msg.progress={...progress(),unposted:SAVE.gold-s.base[0],relic:Relics.count()};
    return msg;
  }
  // この端末の同じ参加状態・戦績の間だけ再利用する。サーバーの集計期限を越えない。
  const rankPages=new Map();
  let rankKey='',warming;
  const pageKey=b=>[b.category,b.path||'',b.page].join('/');
  function stamp(s){
    if(!s?.id||s.pending)return '';
    return JSON.stringify([s.id,s.seq,s.closed,s.enrolled,s.enrolled&&progress(),SAVE.gold,Relics.count()]);
  }
  function cached(board){
    const item=rankPages.get(pageKey(board));
    if(!item||Date.now()>=item.expires||rankKey!==stamp(config()))return null;
    return item.state;
  }
  function remember(p){
    const s=config(),key=stamp(s);
    if(!key||!p.board||p.id!==s.id||p.seq!==s.seq||!!p.enrolled!==!!s.enrolled)return;
    const {pack,...b}=p.board;
    const expires=Math.min(b.until,Date.now()+30000);
    if(!Number.isSafeInteger(expires)||expires<=Date.now())return;
    if(rankKey!==key||pack)rankPages.clear();
    rankKey=key;
    function keep(board){
      const state={id:p.id,links:p.links,closed:p.closed,enrolled:p.enrolled,board};
      if(rankPages.size>=40)rankPages.delete(rankPages.keys().next().value);
      rankPages.set(pageKey(board),{expires,state});
    }
    keep(b);
    if(!pack)return;
    for(const row of pack.pages){
      // 空の部門は番号または進化先IDだけを受け取る。
      const {refs=[],category,path=null,total=0,rank=null,best=0}=typeof row==='object'?row:
        typeof row==='string'?{category:4,path:row}:{category:row};
      const items=refs.map(([pos,rank,best])=>({...pack.people[pos],rank,best}));
      keep({category,path,total,items,page:0,until:b.until,places:b.places,me:{...b.me,rank,best}});
    }
  }
  async function ranking(command,board,force=false){
    if(!force&&!command){
      if(warming&&!cached(board))await Promise.race([warming,new Promise(resolve=>setTimeout(resolve,500))]);
      const hit=cached(board);
      if(hit)return {state:hit};
    }
    if(busy)fail('通信中です。');
    if(command?.op==='join'&&!nameOK(command.name))fail('冒険者名はひらがな・カタカナ・漢字・英字などで始まる12文字以内で入力してください。');
    busy=true;
    try{
      if(command||force)rankPages.clear();
      const note=await sync(command,undefined,undefined,undefined,{...board,batch:!board.page,lookVersion:2});
      if(!state.board)fail('ランキングの更新をお待ちください。');
      remember(state);
      return {state,note};
    }finally{busy=false;}
  }
  async function market(command,page,key,kind,marketKey){
    if(busy)fail('通信中です。');
    if(command?.op==='join'&&!nameOK(command.name))fail('冒険者名を日本語か英字で始まる12文字以内で入力してください。');
    busy=true;
    try{
      const sent=command||config()?.pending?.message;
      const note=await sync(command,page,key,kind,undefined,marketKey);
      return {state,op:sent?.op,key:sent?.key,lots:sent?.lots,note};
    }finally{busy=false;}
  }

  const button=(act,label,cls='',key='')=>`<button type="button" class="btn ${cls}" data-do="${act}" data-key="${key}">${label}</button>`;
  const heading=(text,n='')=>`<h3>${text} <span>${n}</span></h3>`;
  const contacts=kind=>Object.entries(state?.links||{}).filter(([,v])=>v.status===kind);
  const pending=()=>state?.trades.filter(t=>t.status==='open')||[];
  const idText=id=>id.match(/.{4}/g).join(' ');
  const body=()=>$('friendBody');
  function status(message){
    $('friendStatus').hidden=!message;
    $('friendStatus').textContent=message||'';
  }
  function person(id,name){
    return `<span class="friend-person"><b>${name}</b><small>${idText(id)}</small></span>`;
  }
  const nameField=id=>`<label for="${id}">冒険者名 <span class="name-rule">12文字以内・登録後は変更不可</span></label>
    <input id="${id}" maxlength="12" autocomplete="off" placeholder="日本語か英字で始めてください">`;
  function intro(){
    return `<div class="friend-intro"><canvas width="200" height="200" id="friendHero" aria-hidden="true"></canvas>
      <h3>冒険者とつながる</h3>
      <p>秘宝を売買・交換したり、フレンドの街を訪ねたりできます。</p></div>
      ${nameField('friendName')}
      <p class="friend-hint">本名は避けてください。名前とIDは申請相手に表示されます。登録すると、所持金・秘宝の個数・フレンド・取引履歴がサーバーに保存されます。</p>
      ${consent}${button('join','規約に同意して登録','primary wide')}
      <p class="friend-hint">登録後にホームの設定でクラウド保存を連携すると、同じIDで機種変更できます。未連携の記録はこのブラウザだけに残ります。</p>`;
  }
  function profile(){
    return `<div class="friend-bar"><div>${person(state.id,state.name)}<strong>${gold(SAVE.gold)}</strong></div>
      ${button('copy','IDコピー','ghost')}${button('reload','更新','ghost')}</div>`;
  }
  function record(id,index){
    const c=cardFor(id), own=id===state.id;
    if(!c)return show('friends');
    screen='record';
    const {names,pop,done}=Town.describe(c.city),job=CLASSES[c.job];
    const district=index??names.length-1;
    const places=names.map((n,i)=>button('visit',n,i===district?'chosen':'ghost',i)).join('');
    const stats=[['最高到達',c.floor?Journey.waveLabel(c.floor):'記録なし'],['総人口',pop+' 人'],['通常の秘宝',c.normal+' / '+Relics.normalTotal],['神秘の秘宝',c.mystic+' / '+(Relics.total-Relics.normalTotal)]];
    body().innerHTML='<section class="friend-record" data-owner="'+id+'"><div class="friend-line">'+
      person(id,own?state.name:state.links[id].name)+button('roster','戻る','ghost')+'</div>'+
      '<div class="friend-job"><canvas width="180" height="180" id="recordHero"></canvas><div><small>'+(c.floor?'最高到達の職業':'選択中の職業')+'</small><b>'+job.name+'　熟練 Lv.'+c.lv+'</b></div></div>'+
      '<dl>'+stats.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'+
      (c.city.garden?.length?button('garden','マイスペースを見る','wide',id):'')+
      heading(names[district],done+' / 5 地区完成')+Town.postcard(c.city,district)+
      (names.length>1?'<nav aria-label="訪問する地区">'+places+'</nav>':'')+
      (own?'<p class="friend-hint">'+(state.card?'フレンドに共有中です。':'自分だけに表示されています。')+'</p>':
      button('pick','このフレンドと秘宝を取引','primary wide',id))+'</section>';
    paintHero($('recordHero'),job.id);
    if(index===undefined)body().scrollTop=0;
  }
  function roster(){
    const rows=kind=>contacts(kind).map(([id,v])=>{
      if(kind!=='friend')return '<div class="friend-line">'+person(id,v.name)+
        (kind==='in'?button('approve','承認','primary',id):'')+button('remove',kind==='in'?'辞退':'取消','ghost',id)+'</div>'+controls(id);
      const c=cardFor(id), info=c&&Town.describe(c.city);
      return '<section class="friend-entry"><div class="friend-line">'+
        (c?Town.crest(c.city):'')+person(id,v.name)+button('remove','解除','ghost',id)+'</div>'+
        (c?'<p><b>'+(c.floor?Journey.waveLabel(c.floor):'記録なし')+'</b>　'+(c.city.name||info.district)+' ・ '+info.pop+'人</p>':'<p>進捗は非公開です</p>')+
        '<div class="friend-choices">'+(c?button('record','進捗・街を見る','',id):'')+button('pick','秘宝を取引','primary',id)+'</div>'+controls(id)+'</section>';
    }).join('');
    const friends=contacts('friend'),inbox=pending().filter(t=>!t.out).length;
    return (inbox?button('inbox','届いた取引 '+inbox+' 件を確認','wide primary'):'')+
      '<section class="friend-share"><div>'+button('record','自分の記録','ghost',state.id)+
      '<button class="btn" role="switch" aria-checked="'+!!state.card+'" data-do="share">進捗の共有　'+(state.card?'オン':'オフ')+'</button></div>'+
      '<p class="friend-hint">街とマイスペースの共有先は承認済みのフレンドだけです。</p>'+
      '<button type="button" class="btn wide" role="switch" aria-checked="'+!state.closed+'" data-do="reception">新規フレンド申請　'+(state.closed?'受付停止中':'受付中')+'</button></section>'+
      (contacts('in').length?heading('届いた申請')+rows('in'):'')+
      heading('フレンド',friends.length+' 人')+(rows('friend')||'<p class="friend-hint">承認後に秘宝を売買・交換できます。</p>')+
      heading('フレンド申請')+'<div class="friend-search"><input id="friendID" aria-label="相手の冒険者ID" placeholder="相手のIDを入力" maxlength="22" autocomplete="off">'+
      button('request','申請','primary')+'</div>'+
      '<p class="friend-hint">「IDコピー」で自分のIDを相手に伝えられます。</p>'+
      (contacts('out').length?heading('申請中')+rows('out'):'')+
      (Object.keys(state.blocked||{}).length?heading('ブロック中')+Object.entries(state.blocked)
        .filter(([id,name])=>idOK(id)&&nameOK(name)).map(([id,name])=>'<div class="friend-line">'+person(id,name)+'<button type="button" class="btn" data-safe="unblock" data-peer="'+id+'">解除</button></div>').join(''):'');
  }
  const relicLabel=i=>Relics.number(i)+(SAVE.relics[i]?' '+Relics.label(i):' 未入手')+(i>=Relics.normalTotal?'・神秘':'');
  function asset(a){
    if(a>0)return `<div class="friend-asset"><i class="coin"></i><b>${gold(a)}</b><small>ゴールド</small></div>`;
    const i=-a-1,record=SAVE.relics[i];
    return `<div class="friend-asset${i>=30?' mystic':''}">${record?Relics.icon(i):Gallery.seal}
      <b>${Relics.label(i)}</b><small>${i>=30?'神秘':'通常'} ・ 所持 ${record?.owned||0}個</small></div>`;
  }
  function pair(give,want,status='open'){
    const [left,right]=status==='open'?['渡す','受け取る']:status==='accept'?['渡した','受け取った']:['提示した品','希望した品'];
    return `<div class="friend-pair"><div><span>${left}</span>${asset(give)}</div><div><span>${right}</span>${asset(want)}</div></div>`;
  }
  const modes={sell:'売る',buy:'買う',swap:'交換する'};
  const kind=(give,want)=>give>0?'購入':want>0?'売却':'交換';
  function compose(peer='',mode){
    const peers=contacts('friend'), extras=list().filter(i=>canGive(-i-1));
    if(!peers.length)return heading('秘宝取引')+'<p class="friend-hint">フレンド登録後に売買や交換を申し込めます。</p>'+button('roster','フレンドを追加','wide');
    mode=mode||(extras.length?'sell':'buy');
    const goldField=(side,label)=>'<input type="text" inputmode="numeric" maxlength="9" autocomplete="off" id="'+side+'G" aria-label="'+label+'" placeholder="金額を入力（G）">';
    const field=(side,label,ids,isGold)=>'<label for="'+side+(isGold?'G':'')+'">'+label+'</label>'+
      (isGold?'<input type="hidden" hidden id="'+side+'" value="gold">'+goldField(side,label):
        '<select id="'+side+'"><option value="">秘宝を選択</option>'+ids.map(i=>'<option value="'+(-i-1)+'">'+relicLabel(i)+
        (side==='tradeGive'?'（余り '+(SAVE.relics[i].owned-1)+'）':'')+'</option>').join('')+'</select>');
    const empty=mode!=='buy'&&!extras.length;
    return '<div class="trade-modes">'+Object.entries(modes).map(([k,n])=>button('mode',n,mode===k?'chosen':'ghost',k)).join('')+'</div>'+
      '<label for="tradePeer">取引相手</label><select id="tradePeer">'+peers.map(([id,v])=>'<option '+(peer===id?'selected':'')+' value="'+id+'">'+v.name+'　'+idText(id)+'</option>').join('')+'</select>'+
      (empty?'<p class="friend-hint">手持ちに重複した秘宝がありません。通常・神秘ともに最初の1個は保護されます。</p>'+button('mode','ゴールドで買う','primary wide','buy'):
      (mode==='buy'?field('tradeWant','買いたい秘宝',list(),false)+field('tradeGive','支払う金額（G）',[],true):
      field('tradeGive',mode==='sell'?'売りたい秘宝':'渡す秘宝',extras,false)+
      field('tradeWant',mode==='sell'?'受け取る金額（G）':'受け取る秘宝',list(),mode==='sell'))+
      '<p class="friend-hint">1回につき秘宝1個。最初の1個は保護されます。'+(mode==='sell'?'':'未入手の品は図鑑番号で指定できます。')+'相手が承認すると成立します。</p>'+
      button('verify','取引内容を確認','primary wide'));
  }
  function history(){
    const closed=state.trades.filter(t=>t.status!=='open');
    const labels={accept:'成立',decline:'辞退',cancel:'取消'};
    const row=t=>`<section class="friend-tx"><div class="friend-line">${person(t.peer,t.name)}
      <b>${kind(t.give,t.want)} ・ ${t.status==='open'?t.out?'返事待ち':'届いた取引':labels[t.status]}</b></div>
      ${t.status==='decline'||t.status==='cancel'?'<p class="trade-void">不成立 ・ 秘宝とゴールドの移動なし</p>':''}
      ${pair(t.give,t.want,t.status)}
      ${t.status!=='open'?`<small>${new Date(t.time).toLocaleString('ja-JP')}</small>`:t.out?
        '<p class="friend-hint">渡す分は預かり中です。</p>'+button('cancel','申し込みを取り消す','wide',t.id):
        `<div class="friend-line">${button('decline','辞退','ghost',t.id)}${canGive(t.give)?button('accept','内容を確認','primary',t.id):'<small>所持数が足りません</small>'}</div>`}</section>`;
    return heading('進行中',pending().length+' 件')+(pending().map(row).join('')||'<p class="friend-hint">進行中の取引はありません。</p>')+
      heading('過去の取引','最新50件')+(closed.map(row).join('')||'<p class="friend-hint">まだ取引はありません。</p>');
  }

  function show(view=tab,peer='',mode){
    tab=view;action=null;screen='';status('');
    const ready=state&&!config()?.pending;
    $('friendTabs').hidden=!ready;
    for(const b of $('friendTabs').children){
      b.setAttribute('aria-pressed',b.dataset.tab===tab);
      const n=b.dataset.tab==='friends'?contacts('in').length:b.dataset.tab==='history'?pending().length:0;
      b.textContent=({friends:'フレンド',trade:'秘宝取引',history:'取引履歴'})[b.dataset.tab]+(n?' '+n:'');
    }
    body().innerHTML=ready?profile()+(tab==='friends'?roster():tab==='trade'?compose(peer,mode):history()):
      config()?heading(config().pending?'処理結果の確認':'フレンド情報')+button('reload','更新','wide'):intro();
    body().scrollTop=0;
    if($('friendHero'))paintHero($('friendHero'),selCls);
    $('openFriends').classList.toggle('waiting',!!(contacts('in').length||pending().some(t=>!t.out)||config()?.pending));
  }
  function review(m){
    const {op,peer,give,want}=m;
    const title=kind(give,want);
    const label={remove:'解除・取り消し',offer:title+'を申し込む',accept:title+'を成立させる',decline:'取引を辞退する',cancel:'申し込みを取り消す'}[op];
    const hint={remove:'この相手とのフレンド登録・申請を解除します。',offer:'渡す分を預かります。相手の承認で成立し、辞退・取消で返却されます。',
      accept:'承認すると取引が成立します。成立後は取り消せません。',decline:'申し込みを断り、相手の預かり分を返します。',cancel:'申し込みを取り消し、預けた分を受け取ります。'}[op];
    action=m;screen='review';
    const forecast=['offer','accept'].includes(op)&&(want>0||give>0)
      ?'<p class="trade-total">成立後の所持金　'+gold(SAVE.gold)+' → <strong>'+gold(SAVE.gold+(want>0?want:-give))+'</strong></p>':'';
    body().innerHTML=heading(label)+person(peer,state.links[peer].name)+(give?pair(give,want):'')+
      forecast+
      `<p class="friend-hint">${hint}</p>${button('confirm',label,'primary wide')}${button('back','戻る','ghost wide')}`;
    body().scrollTop=0;
  }
  function amount(side){
    const raw=$(side).value;
    if(raw!=='gold')return Number(raw);
    const value=$(side+'G').value.trim();
    if(!/^[1-9][0-9]{0,8}$/.test(value))fail('1〜999,999,999 Gの整数を入力してください。');
    return Number(value);
  }
  async function update(m,quiet=false){
    if(busy)return;
    busy=true;
    const old=body().scrollTop, previous=JSON.stringify(state);
    if(!quiet)status('通信中…');
    $('friendsClose').disabled=true;
    $('friends').setAttribute('aria-busy','true');
    try{
      const resumed=config()?.pending?.message.op;
      const note=await sync(m);
      if(quiet&&previous===JSON.stringify(state)){if($('friendStatus').textContent.startsWith('通信'))status('');return;}
      const label={join:'登録しました。自分のIDをフレンドに伝えましょう。',request:'フレンド申請を送りました。',approve:'フレンドになりました。',remove:'登録・申請を解除しました。',
        offer:'申し込みました。相手の承認をお待ちください。',accept:'取引が成立しました。',cancel:'取り消しました。預けた分を返却しました。',decline:'取引を辞退しました。',
        report:'通報を受け付けました。',block:'ブロックしました。',unblock:'ブロックを解除しました。',
        reception:state.closed?'新しい申請を停止しました。届いている申請は個別に辞退できます。':'申請の受付を再開しました。',
        share:state.card?'フレンドに進捗を共有しました。':'フレンド向けの進捗を非公開にしました。'};
      const op=m?.op||resumed;
      show(['offer','accept','decline','cancel'].includes(op)&&!note?'history':tab);
      if(quiet)body().scrollTop=old;
      status(note||label[op]||(quiet?'新しい情報が届きました。':'更新しました。'));
    }catch(e){
      if(config()?.pending||!state)show();
      status(e.message);
    }finally{
      busy=false;
      $('friendsClose').disabled=false;
      $('friends').setAttribute('aria-busy','false');
    }
  }
  async function click(b){
    if(!b||busy)return;
    status('');
    const {do:op,key,tab:view}=b.dataset;
    if(view)return show(view);
    if(op==='reload')return update();
    if(op==='reception')return update({op,closed:!state.closed});
    if(op==='copy'){
      try{await navigator.clipboard.writeText(state.id);status('IDをコピーしました。');}
      catch{status('冒険者ID　'+state.id+'　長押しでコピーできます。');}
      return;
    }
    if(op==='join'){
      const name=$('friendName').value.trim();
      if(!nameOK(name))fail('冒険者名はひらがな・カタカナ・漢字・英字などで始め、12文字以内で入力してください。');
      return update({op,name});
    }
    if(op==='request'){
      const peer=$('friendID').value.toUpperCase().replace(/[\s-]/g,'');
      if(!idOK(peer)||peer===state.id)fail('相手の12桁の冒険者IDを入力してください。');
      return update({op,peer});
    }
    if(op==='approve')return update({op,peer:key});
    if(op==='share'){
      if(state.card)return update({op:'share',card:null});
      screen='review';action={op:'share',card:myCard()};
      body().innerHTML=heading('進捗を共有しますか？')+Town.postcard(action.card.city)+
        '<p class="friend-hint">最高ウェーブとその職業・熟練度、秘宝の種類数、街の名前・装飾・発展度とマイスペースの配置を保存し、承認済みのフレンドに共有します。所持金・装備・秘宝の内訳は相手に見えません。</p>'+
        '<p class="friend-hint">ホームで自動更新されます。共有をオフにすると、サーバー上の進捗カードを削除します。</p>'+
        button('confirm','フレンドに共有する','primary wide')+button('back','戻る','ghost wide');
      body().scrollTop=0;return;
    }
    if(op==='record')return record(key);
    if(op==='garden'){
      const c=cardFor(key);
      if(c?.city.garden?.length)Courtyard.open(c.city,key===state.id?state.name:state.links[key].name);
      return;
    }
    if(op==='visit')return record(body().querySelector('[data-owner]').dataset.owner,Number(key));
    if(op==='mode')return show('trade',$('tradePeer').value,key);
    if(op==='pick')return show('trade',key);
    if(op==='roster')return show('friends');
    if(op==='inbox')return show('history');
    if(op==='back'&&action?.op==='offer'){
      const {peer,give,want}=action;
      show('trade',peer,give>0?'buy':want>0?'sell':'swap');
      for(const [side,value] of [['tradeGive',give],['tradeWant',want]]){
        $(side+(value>0?'G':'')).value=String(value);
      }
      return;
    }
    if(op==='back')return show();
    if(op==='confirm'&&action)return update(action);
    if(op==='remove')return review({op,peer:key});
    if(op==='verify'){
      const give=amount('tradeGive'),want=amount('tradeWant'),peer=$('tradePeer').value;
      if(!validAsset(give)||!validAsset(want)||give===want||(give>0&&want>0))fail('異なる秘宝を選ぶか、秘宝とゴールドを選んでください。');
      if(!canGive(give))fail('所持数またはゴールドが足りません。');
      return review({op:'offer',peer,give,want});
    }
    const tx=pending().find(t=>t.id===key);
    if(tx)review({op,ref:key,peer:tx.peer,give:tx.give,want:tx.want});
  }
  function poll(){
    if(busy||!state||screen||config()?.pending||tab==='trade'||document.hidden||!$('friends').open)return;
    if($('friendID')?.value||document.activeElement===$('friendID'))return;
    update(null,true);
  }
  function init(){
    $('friends').addEventListener('click',e=>moderate(e,m=>update(m)));
    $('eraseAccount').onclick=async()=>{
      const s=config(),error=$('eraseStatus');
      if(!s?.id||busy||$('home').hidden)return;
      if(s.pending){error.textContent='フレンド画面を更新し、通信中の処理を完了してください。';return;}
      if($('eraseConfirm').value!=='削除'){error.textContent='確認欄に「削除」と入力してください。';return;}
      if(!confirm('ID '+s.id+' のアカウント・クラウド・この端末の進行を完全に削除しますか？ 元には戻せません。'))return;
      busy=true;$('settings').inert=true;error.textContent='削除しています…';
      try{
        if(typeof CloudSave!=='undefined')await CloudSave.stop();
        const res=await fetch(api,{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(18000),
          body:JSON.stringify({op:'erase',token:s.token,device:CloudSave.device(),confirm:s.id})});
        const result=await res.json();
        if(!res.ok||!result.deleted)throw Error(result.error||'削除を確認できません。');
        saveReadProblem='アカウント削除済み';
        if(localStorage.getItem(SAVE_KEY)===savedCopy){
          for(const k of [SAVE_KEY+'-recovery','owarinaki-cloud-v1-previous','owarinaki-cloud-v1-stage','owarinaki-cloud-v1',SAVE_KEY])localStorage.removeItem(k);
        }
        location.reload();
      }catch(e){error.textContent=e.message+'　接続を確認して再試行してください。';CloudSave.restart();}
      finally{busy=false;$('settings').inert=false;}
    };
    addEventListener('storage',e=>{
      if(e.key!==SAVE_KEY||e.newValue===savedCopy||$('staleSave'))return;
      if(localStorage.getItem(SAVE_KEY)===savedCopy)return;
      if(S?.mode==='play')openPause();
      const notice=document.createElement('dialog');
      notice.id='staleSave';
      notice.innerHTML='<p>別の画面でセーブが更新されました。冒険や取引の記録を保護するため、この画面では保存を停止しました。</p><button type="button" class="btn primary">最新のセーブを読み込む</button>';
      notice.querySelector('button').onclick=()=>location.reload();
      notice.oncancel=event=>event.preventDefault();
      document.body.append(notice);
      notice.showModal();
    });
    // 未処理の申請や交換がある場合は、ホームでボタンに印を付ける。
    async function checkInbox(preload=false){
      const s=config();
      if(!s||busy||document.hidden||($('title').hidden&&$('home').hidden)||$('friends').open||$('leaderboard')?.open)return;
      if(s.pending){
        const market=/(Box|Boxes|Relic)$/.test(s.pending.message.op)||s.pending.message.boxDelta;
        $(market?'openMarket':'openFriends').classList.add('waiting');return;
      }
      try{
        const msg=inboxMessage(s),key=stamp(s);
        if(preload||s.enrolled&&(!s.honors||s.honors.until<=Date.now()))msg.board={batch:true,lookVersion:2};
        const res=await fetch(api,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',
          body:JSON.stringify({...msg,device:typeof CloudSave!=='undefined'?CloudSave.device():undefined}),signal:AbortSignal.timeout(10000)});
        const {state:p}=await res.json();
        if(!p||config()!==s||busy||$('friends').open||!preload&&$('leaderboard')?.open)return;
        if(p.board&&p.id===s.id&&p.seq===s.seq&&key===stamp(s)){
          const h=honors(p,s.honors);
          if(JSON.stringify(h)!==JSON.stringify(s.honors))persist({...SAVE,social:{...s,honors:h}});
          // 未受領の売上などがあれば、一覧を開いたときに通常の照合を行う。
          if(p.wallet.some((v,i)=>v!==s.base[i]))rankPages.clear();
          else remember(p);
        }
        const incoming=Object.values(p.links).some(v=>v.status==='in')||p.trades.some(t=>!t.out&&t.status==='open');
        const sold=p.sales?.[0]?.kind==='sell'&&p.sales[0].ref!==s.latestSale;
        $('openMarket').classList.toggle('waiting',sold);
        $('openFriends').classList.toggle('waiting',incoming||p.wallet.some((v,i)=>v!==s.base[i]&&(!sold||i)));
      }catch{ /* オフラインの冒険には影響させない */ }
    }
    // 既存の受信確認に最初のページを同梱。タイトルとホームの連続リクエストをまとめる。
    function warmHome(){
      if(!config()||warming||cached({category:0,page:0}))return;
      warming=checkInbox(true).finally(()=>{warming=null;});
    }
    setTimeout(warmHome,1200);
    if(typeof Ranking!=='undefined')Ranking.init();
    else $('openRanking').hidden=true;
    new MutationObserver(()=>{if(!$('home').hidden)warmHome();})
      .observe($('home'),{attributes:true,attributeFilter:['hidden']});
    for(const id of ['town','training'])$(id).addEventListener('close',()=>{if(config()?.enrolled)checkInbox();});
    $('courtyard').addEventListener('close',()=>{if(config()?.share)checkInbox();});
    setInterval(checkInbox,60000);
    $('openFriends').onclick=()=>{
      if(busy)return;
      $('friendHeading').textContent='フレンド';
      $('marketTabs').hidden=true;
      show('friends');
      $('friends').showModal();
      if(config())update();
      clearInterval(timer);
      timer=setInterval(poll,20000);
    };
    $('friendsClose').onclick=()=>{if(!busy)$('friends').close();};
    $('friends').onclose=()=>clearInterval(timer);
    $('friends').onclick=e=>click(e.target.closest('button[data-do],button[data-tab]')).catch(e=>status(e.message));
    $('friends').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  }
  return {init,market,ranking,moderate,controls,consent,nameField};
})();
