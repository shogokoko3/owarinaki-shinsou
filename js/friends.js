'use strict';
// 初回は所持数を登録し、以後は冒険中の増減だけを送る。進行状況と装備は端末に残す。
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
  let state=null,busy=false,tab='friends',screen='',action=null,timer;
  const fail=text=>{throw new Error(text);};
  // 先に一つの保存データに仮押さえと送信内容を記録。通信切断後は同じ操作番号で照会する。
  function persist(next) {
    if(!writeSave(next))fail('保存できません。他のタブを閉じて再読み込みするか、端末の空き容量を確認してください。');
    SAVE=next;
    Training.balance();
  }
  function reserve(s,m) {
    const hold=m.op==='offer'||m.op==='accept'?m.give:0;
    if(hold&&!canGive(hold))fail('所持数が足りません。最初の1個は保護されます。');
    const next={...SAVE},after=balance();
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
      if(n)next.relics[id]={wave:old?.wave||0,n,owned};
    }
    next.social={id:p.id,name:p.name,token:s.token,seq:p.seq,base:p.wallet,total:p.total};
    if(s.pending||JSON.stringify(s.base)!==JSON.stringify(p.wallet))persist(next);
    state=p;
    return m.op==='state'?'':p.note;
  }
  async function sync(command){
    let s=config();
    if(!s){
      if(command?.op!=='join')fail('最初に名前を登録してください。');
      reserve({token:random(32),seq:0},{...command,wallet:balance()});
    }else if(!s.pending){
      const delta=balance().map((v,i)=>v-s.base[i]);
      if(command||delta.some(v=>v))reserve(s,{...(command||{op:'sync'}),seq:s.seq+1,nonce:random(16),delta});
    }else if(command)fail('先に通信中の取引を更新してください。');
    s=config();
    const {message,after}=s.pending||{message:{op:'state'},after:balance()};
    const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),12000);
    let data;
    try{
      const res=await fetch(api,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',
        headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({...message,token:s.token}),signal:controller.signal});
      if(!res.ok)throw new Error();
      data=await res.json();
    }catch{fail(s.pending?'通信が途切れました。処理中の内容を保存しました。「更新」で再確認してください。':'通信できません。「更新」で再接続してください。');}
    finally{clearTimeout(timeout);}
    if(data.error)fail(data.error);
    if(config()!==s)fail('データが更新されました。再読み込みしてください。');
    return reconcile(s,data.state,message,after);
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
  function intro(){
    return `<div class="friend-intro"><canvas width="200" height="200" id="friendHero" aria-hidden="true"></canvas>
      <h3>仲間と秘宝を交換する</h3>
      <p>冒険者IDでフレンドを登録して、余った秘宝を別の秘宝やゴールドと交換できます。</p></div>
      <label for="friendName">冒険者名</label>
      <input id="friendName" maxlength="12" autocomplete="off" placeholder="12文字以内・あとから変更不可">
      <p class="friend-hint">本名は避けてください。名前とIDは申請相手に表示されます。登録すると、所持金・秘宝の個数・フレンド・取引履歴がサーバーに保存されます。</p>
      ${button('join','登録して始める','primary wide')}
      <p class="friend-hint">このブラウザのセーブ専用です。データを消すと同じIDに戻れません。アプリとSafariは別のデータになることがあります。</p>`;
  }
  function profile(){
    return `<div class="friend-bar"><div>${person(state.id,state.name)}<strong>${gold(SAVE.gold)}</strong></div>
      ${button('copy','IDコピー','ghost')}${button('reload','更新','ghost')}</div>`;
  }
  function roster(){
    const rows=kind=>contacts(kind).map(([id,v])=>`<div class="friend-line">${person(id,v.name)}
      ${kind==='in'?button('approve','承認','primary',id):kind==='friend'?button('pick','交換','primary',id):''}
      ${button('remove',kind==='in'?'辞退':kind==='out'?'取消':'解除','ghost',id)}</div>`).join('');
    const list=contacts('friend'), inbox=pending().filter(t=>!t.out).length;
    return `${inbox?button('inbox','交換の申し込み '+inbox+' 件を確認','wide primary'):''}${heading('フレンド申請')}<div class="friend-search">
      <input id="friendID" aria-label="相手の冒険者ID" placeholder="相手のIDを入力" maxlength="22" autocomplete="off">
      ${button('request','申請','primary')}</div>
      <p class="friend-hint">上の「IDコピー」で自分のIDを相手に伝えられます。</p>
      ${contacts('in').length?heading('届いた申請')+rows('in'):''}
      ${heading('フレンド',list.length+' 人')}${rows('friend')||'<p class="friend-hint">お互いに承認すると、ここから交換できます。</p>'}
      ${contacts('out').length?heading('申請中')+rows('out'):''}`;
  }
  const relicLabel=i=>Relics.number(i)+(SAVE.relics[i]?' '+Relics.label(i):' 未入手')+(i>=Relics.normalTotal?'・神秘':'');
  function asset(a){
    if(a>0)return `<div class="friend-asset"><i class="coin"></i><b>${gold(a)}</b><small>ゴールド</small></div>`;
    const i=-a-1,record=SAVE.relics[i];
    return `<div class="friend-asset${i>=30?' mystic':''}">${record?Relics.icon(i):Gallery.seal}
      <b>${Relics.label(i)}</b><small>${i>=30?'神秘':'通常'} ・ 所持 ${record?.owned||0}個</small></div>`;
  }
  const pair=(give,want)=>`<div class="friend-pair"><div><span>渡す</span>${asset(give)}</div><div><span>受け取る</span>${asset(want)}</div></div>`;
  function compose(peer=''){
    const peers=contacts('friend'), extras=list().filter(i=>canGive(-i-1));
    if(!peers.length)return heading('秘宝の交換')+'<p class="friend-hint">先にフレンド申請をして、承認を待ちましょう。</p>'+button('roster','フレンドを追加','wide');
    const field=(side,label,ids,own)=>`<label for="${side}">${label}</label>
      <select id="${side}"><option value="">選択してください</option>
        <option value="gold">ゴールド</option>${ids.map(i=>`<option value="${-i-1}">${relicLabel(i)}${own?'（余り '+(SAVE.relics[i].owned-1)+'）':''}</option>`).join('')}</select>
      <input type="text" inputmode="numeric" maxlength="9" autocomplete="off" hidden id="${side}G" aria-label="${label}金額" placeholder="金額を入力（G）">`;
    return `${heading('交換の申し込み')}
      <label for="tradePeer">交換相手</label><select id="tradePeer">${peers.map(([id,v])=>`<option ${peer===id?'selected':''} value="${id}">${v.name}　${idText(id)}</option>`).join('')}</select>
      ${field('tradeGive','渡すもの',extras,true)}
      <p class="friend-hint">${extras.length?'通常・神秘ともに最初の1個は保護されます。':'重複した秘宝がないため、ゴールドでの購入ができます。'}</p>
      ${field('tradeWant','受け取るもの',list(),false)}
      <p class="friend-hint">未入手の秘宝は図鑑の番号で選べます。交換は1回につき各1個です。</p>
      ${button('verify','交換内容を確認','primary wide')}`;
  }
  function history(){
    const closed=state.trades.filter(t=>t.status!=='open');
    const labels={accept:'成立',decline:'辞退',cancel:'取消'};
    const row=t=>`<section class="friend-tx"><div class="friend-line">${person(t.peer,t.name)}
      <b>${t.status==='open'?t.out?'返事待ち':'届いた交換':labels[t.status]}</b></div>
      ${pair(t.give,t.want)}
      ${t.status!=='open'?`<small>${new Date(t.time).toLocaleString('ja-JP')}</small>`:t.out?
        '<p class="friend-hint">渡す分は預かり中です。</p>'+button('cancel','申し込みを取り消す','wide',t.id):
        `<div class="friend-line">${button('decline','辞退','ghost',t.id)}${canGive(t.give)?button('accept','内容を確認','primary',t.id):'<small>所持数が足りません</small>'}</div>`}</section>`;
    return heading('進行中',pending().length+' 件')+(pending().map(row).join('')||'<p class="friend-hint">進行中の交換はありません。</p>')+
      heading('完了した取引','最新50件')+(closed.map(row).join('')||'<p class="friend-hint">まだ取引はありません。</p>');
  }

  function show(view=tab,peer=''){
    tab=view;action=null;screen='';status('');
    const ready=state&&!config()?.pending;
    $('friendTabs').hidden=!ready;
    for(const b of $('friendTabs').children){
      b.setAttribute('aria-pressed',b.dataset.tab===tab);
      const n=b.dataset.tab==='friends'?contacts('in').length:b.dataset.tab==='history'?pending().length:0;
      b.textContent=({friends:'フレンド',trade:'秘宝交換',history:'取引履歴'})[b.dataset.tab]+(n?' '+n:'');
    }
    body().innerHTML=ready?profile()+(tab==='friends'?roster():tab==='trade'?compose(peer):history()):
      config()?heading(config().pending?'処理結果の確認':'フレンド情報')+button('reload','更新','wide'):intro();
    body().scrollTop=0;
    if($('friendHero'))paintHero($('friendHero'),selCls);
    $('openFriends').classList.toggle('waiting',!!(contacts('in').length||pending().some(t=>!t.out)||config()?.pending));
  }
  function review(m){
    const {op,peer,give,want}=m;
    const label={remove:'解除・取り消し',offer:'交換を申し込む',accept:'交換を成立させる',decline:'交換を辞退する',cancel:'申し込みを取り消す'}[op];
    const hint={remove:'この相手とのフレンド登録・申請を解除します。',offer:'渡す分を預かります。相手の承認で成立し、辞退・取消で返却されます。',
      accept:'承認すると交換が成立します。成立後は取り消せません。',decline:'申し込みを断り、相手の預かり分を返します。',cancel:'申し込みを取り消し、預けた分を受け取ります。'}[op];
    action=m;screen='review';
    body().innerHTML=heading(label)+person(peer,state.links[peer].name)+(give?pair(give,want):'')+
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
        offer:'申し込みました。相手の承認をお待ちください。',accept:'交換が成立しました。',cancel:'取り消しました。預けた分を返却しました。',decline:'交換を辞退しました。'};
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
    if(op==='pick')return show('trade',key);
    if(op==='roster')return show('friends');
    if(op==='inbox')return show('history');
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
    addEventListener('storage',e=>{
      if(e.key!==SAVE_KEY||e.newValue===savedCopy||$('staleSave'))return;
      if(!config()&&!e.newValue?.includes('"social":'))return;
      if(S?.mode==='play')openPause();
      const notice=document.createElement('dialog');
      notice.id='staleSave';
      notice.innerHTML='<p>別の画面でセーブが更新されました。交換結果を保護するため、この画面では保存を停止しました。</p><button type="button" class="btn primary">最新のセーブを読み込む</button>';
      notice.querySelector('button').onclick=()=>location.reload();
      notice.oncancel=event=>event.preventDefault();
      document.body.append(notice);
      notice.showModal();
    });
    // 未処理の申請や交換がある場合は、ホームでボタンに印を付ける。
    async function checkInbox(){
      const s=config();
      if(!s||busy||document.hidden||($('title').hidden&&$('home').hidden)||$('friends').open)return;
      if(s.pending){$('openFriends').classList.add('waiting');return;}
      try{
        const res=await fetch(api,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',
          body:JSON.stringify({op:'state',token:s.token}),signal:AbortSignal.timeout(10000)});
        const {state:p}=await res.json();
        if(!p||config()!==s||busy||$('friends').open)return;
        const incoming=Object.values(p.links).some(v=>v.status==='in')||p.trades.some(t=>!t.out&&t.status==='open');
        $('openFriends').classList.toggle('waiting',incoming||p.wallet.some((v,i)=>v!==s.base[i]));
      }catch{ /* オフラインの冒険には影響させない */ }
    }
    setTimeout(checkInbox,1200);
    setInterval(checkInbox,60000);
    $('openFriends').onclick=()=>{
      if(busy)return;
      show('friends');
      $('friends').showModal();
      if(config())update();
      clearInterval(timer);
      timer=setInterval(poll,20000);
    };
    $('friendsClose').onclick=()=>{if(!busy)$('friends').close();};
    $('friends').onclose=()=>clearInterval(timer);
    $('friends').onclick=e=>click(e.target.closest('button[data-do],button[data-tab]')).catch(e=>status(e.message));
    $('friends').onchange=e=>{
      const node=e.target;
      if(['tradeGive','tradeWant'].includes(node.id))$(node.id+'G').hidden=node.value!=='gold';
    };
    $('friends').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  }
  return {init};
})();
