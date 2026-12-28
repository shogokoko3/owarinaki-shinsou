'use strict';
// クラウドの利用は通常版で明示的に連携した人だけ。復元コードも復号鍵も送信しない。
const CloudSave=(()=>{
  const endpoint='https://abyss-exchange-shogokoko3.shogokoko3.chatgpt.site/vault';
  const localKey='owarinaki-cloud-v1',bytes=s=>new TextEncoder().encode(s);
  const hex=a=>Array.from(a,n=>n.toString(16).padStart(2,'0')).join('');
  const random=(n=32)=>crypto.getRandomValues(new Uint8Array(n));
  const secret=()=>hex(random());
  function encode(a){
    let s='';
    for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));
    return btoa(s).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  }
  const decode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  async function keys(code){
    if(!/^[\w-]{32}$/.test(code))throw Error('32文字の引き継ぎコードを確認してください。');
    const seed=await crypto.subtle.importKey('raw',decode(code),'HKDF',false,['deriveBits']);
    const material=new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:bytes('owarinaki-v1'),info:bytes('vault')},seed,512));
    return {key:hex(material.slice(0,32)),aes:await crypto.subtle.importKey('raw',material.slice(32),'AES-GCM',false,['encrypt','decrypt'])};
  }
  // 上限は暗号化と文字列化の後で32万文字。従来の非圧縮データも読み込む。
  const limit=239972;
  async function pack(data){
    const raw=bytes(data);
    if(typeof CompressionStream==='undefined'||(!data.includes('"adventure":')&&raw.length<=limit))return raw;
    const stream=new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'));
    const compressed=new Uint8Array(await new Response(stream).arrayBuffer());
    return compressed.length<raw.length?compressed:raw;
  }
  async function unpack(raw){
    const decoder=new TextDecoder('utf-8',{fatal:true});
    if(raw[0]!==31||raw[1]!==139)return decoder.decode(raw);
    if(typeof DecompressionStream==='undefined')throw Error('この冒険の復元には新しいブラウザが必要です。');
    const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    let total=0,text='';
    for(;;){
      const {done,value}=await reader.read();
      if(done)return text+decoder.decode();
      if((total+=value.length)>16*1024*1024){await reader.cancel();throw Error('保存内容を確認できません。');}
      text+=decoder.decode(value,{stream:true});
    }
  }
  async function encrypt(aes,data){
    const iv=random(12);
    let raw=await pack(data);
    if(raw.length>limit)raw=await pack(Adventure.compact(data));
    if(raw.length>limit)throw Error('保存容量を超えました。端末の冒険と前回のクラウド記録は残ります。');
    const cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},aes,raw));
    const out=new Uint8Array(cipher.length+12);
    out.set(iv);out.set(cipher,12);
    const text=encode(out);
    if(text.length>320000)throw Error('クラウドの保存容量を超えています。端末の記録は残ります。');
    return text;
  }
  let link=null, active=false, timer, chain=Promise.resolve(), last='', conflict=false, draft, syncError='';
  const current=()=>link?.version>0 && link.id===SAVE.social?.id;
  const device=()=>current()?link.device:undefined;
  const date=t=>new Date(t).toLocaleString('ja-JP');
  function indicator(){
    const button=$('titleCloud');
    button.classList.toggle('failed',!!(conflict||syncError));
    button.textContent=!current()?'クラウド引き継ぎ':conflict?'要復元':syncError?'未同期・再試行':
      last===savedCopy?'クラウド\n同期済み':'クラウド\n同期中…';
  }
  const note=(s,error=false)=>{
    $('cloudNote').textContent=s;
    $('cloudNote').classList.toggle('failed',error);
    $('cloudStatus').textContent=conflict?'要確認':error?'未同期':current()?'連携中':'未連携';
    $('openSettings').classList.toggle('cloud-warning',!!(error&&current()));
    indicator();
  };
  async function send(body){
    const data=JSON.stringify(body);
    for(let attempt=0;attempt<2;attempt++){
      try{
        const res=await fetch(endpoint,{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
          headers:{'Content-Type':'text/plain;charset=UTF-8'},body:data,signal:AbortSignal.timeout(14000)});
        if(res.status>=500)throw Error();
        const result=await res.json();
        if(result.error){
          if(result.code==='conflict'&&body.op==='put')conflict=true;
          throw Object.assign(Error(result.error),{known:true});
        }
        if(!Number.isSafeInteger(result.version)||!Number.isSafeInteger(result.updated))throw Error();
        return result;
      }catch(e){
        if(e.known)throw e;
        if(attempt)throw Error('通信を確認し、もう一度お試しください。端末の記録は残ります。');
      }
    }
  }
  function keep(next){
    localStorage.setItem(localKey,JSON.stringify(next));
    link=next;
  }
  function checked(){
    if(saveReadProblem||!savedCopy||localStorage.getItem(SAVE_KEY)!==savedCopy)throw Error('端末のセーブを確認できません。再読み込みしてください。');
    if(link&&localStorage.getItem(localKey)!==JSON.stringify(link))throw Error('別の画面で更新されました。再読み込みしてください。');
  }
  function complete(snapshot,r){
    keep({...link,version:r.version,updated:r.updated});
    last=snapshot;conflict=false;syncError='';
    $('cloudTime').textContent='最終保存　'+date(r.updated);
    note('クラウドに保存しました。');
  }
  async function upload(){
    if(!current()||!active)return;
    if(conflict)throw Error('別の端末に最新の記録があります。設定から復元してください。');
    checked();
    const snap=savedCopy,identity=link;
    if(last===snap)return;
    const {key,aes}=await keys(link.code);
    const payload=await encrypt(aes,snap);
    const r=await send({op:'put',key,payload,version:identity.version,device:identity.device,stamp:secret()});
    if(link!==identity||localStorage.getItem(localKey)!==JSON.stringify(identity))throw Error('別の画面で更新されました。再読み込みしてください。');
    complete(snap,r);
  }
  function flush(){
    clearTimeout(timer);timer=null;
    const operation=chain.then(upload);
    chain=operation.catch(e=>{syncError=e.message;note(syncError,true);});
    return operation;
  }
  function schedule(){
    if(!active||!link?.version||conflict||last===savedCopy)return;
    indicator();
    const immediate=document.hidden||S?.mode==='paused'||S?.mode==='dead';
    // 高頻度の更新でいつまでも送れなくなるのを防ぎ、戦闘中の通信量を抑える。
    if(timer&&!immediate)return;
    clearTimeout(timer);
    timer=setTimeout(()=>flush().catch(()=>{}),immediate?0:S?.mode==='play'?12000:1800);
  }
  function reset(){
    draft=null;
    for(const id of ['cloudPreview','cloudSecret'])$(id).hidden=true;
    $('cloudInput').value='';$('cloudCode').value='';
    $('cloudCreate').hidden=!!current()||!SAVE.social?.id;
    $('cloudConnect').hidden=!!SAVE.social?.id;
    $('cloudLinked').hidden=!current();
    $('cloudPlayer').textContent=SAVE.social?.id?'フレンドID　'+SAVE.social.id:'新しく連携するにはフレンドで名前を登録してください。';
    $('cloudTime').textContent=link?.updated?'最終保存　'+date(link.updated):'';
    $('cloudRestore').open=!!conflict;
    if(conflict)note('別の端末で更新されました。最新の記録を復元してください。',true);
    else if(syncError)note(syncError,true);
    else note(current()?'冒険・所持品・取引の記録を自動で同期します。':'連携すると、中断した冒険も暗号化して保存します。');
  }
  function reveal(){
    $('cloudSecret').hidden=false;$('cloudCode').value=link.code;
    $('cloudCode').focus();$('cloudCode').select();
  }
  async function create(){
    if(SAVE.social?.pending||!SAVE.social?.id)throw Error('先にフレンドか市場で通信中の処理を更新してください。');
    checked();
    const snapshot=savedCopy;
    const initial=link?.version===0 ?link:{code:encode(random(24)),version:0,id:SAVE.social.id,device:secret(),stamp:secret()};
    keep(initial);
    const {key,aes}=await keys(initial.code);
    const result=await send({op:'link',key,device:initial.device,stamp:initial.stamp,version:0,payload:await encrypt(aes,snapshot),token:SAVE.social.token,seq:SAVE.social.seq});
    complete(snapshot,result);reset();reveal();
    if(snapshot!==savedCopy)schedule();
  }
  async function inspect(){
    draft=null;$('cloudPreview').hidden=true;
    const code=$('cloudInput').value.replace(/\s/g,'');
    const {key,aes}=await keys(code);
    const r=await send({op:'read',key}),raw=decode(r.payload);
    const data=await unpack(new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(0,12)},aes,raw.slice(12))));
    const save=JSON.parse(data),s=save.social;
    if(!s||!/^[A-F0-9]{12}$/.test(s.id)||!/^([a-f0-9]{64})$/.test(s.token)||!save.journeys||!save.mastery||!Number.isSafeInteger(save.gold))
      throw Error('保存データを確認できません。');
    if(SAVE.social?.id&&SAVE.social.id!==s.id)throw Error('別のIDを使用中です。未登録のブラウザから復元してください。');
    if(SAVE.social?.pending&&!conflict)throw Error('取引の結果を先に更新してください。');
    let battle;
    try {battle=Adventure.inspect(save);}catch{throw Error('中断した冒険を確認できません。更新後にもう一度お試しください。');}
    const preview=battle?battle.route+' W'+battle.wave+'　'+battle.job+' Lv.'+battle.lv+'　HP '+battle.hp:'中断中の冒険なし';
    draft={code,key,r,data,id:s.id,old:savedCopy};
    $('cloudPreviewText').textContent=s.name+'　ID '+s.id+'\n'+date(r.updated)+'　'+save.gold.toLocaleString('ja-JP')+' G\n'+preview+
      (battle?.record.shortLog?'\n開封履歴は直近5回分です。':'');
    $('cloudPreview').hidden=false;$('cloudTake').scrollIntoView({block:'nearest'});
    note('復元するIDと保存日時をご確認ください。');
  }
  async function take(){
    if(!draft||draft.old!==savedCopy||localStorage.getItem(SAVE_KEY)!==savedCopy)throw Error('記録が更新されました。もう一度確認してください。');
    const {code,key,r,data,id,old}=draft,device=secret();
    // 保存容量がない場合は引き継ぎ前に中止。元のローカルデータも退避しておく。
    localStorage.setItem(localKey+'-stage',data);
    if(old)localStorage.setItem(localKey+'-previous',old);
    const result=await send({op:'take',key,device,version:r.version,stamp:secret()});
    if(localStorage.getItem(SAVE_KEY)!==old)throw Error('別の画面が更新されました。コードを再入力してください。');
    active=false;
    localStorage.removeItem(localKey+'-stage');
    Adventure.store(data);
    keep({code,id,device,version:result.version,updated:result.updated});
    // 再読み込み中のpagehideで旧セーブを書き戻さない。
    saveReadProblem='引き継ぎ中';location.reload();
  }
  function init(){
    if(!window.crypto?.subtle)return;
    $('titleCloud').hidden=false;
    $('openCloud').hidden=false;
    try{link=JSON.parse(localStorage.getItem(localKey));}catch{}
    active=true;reset();
    if(current()&&link.version>0)schedule();
    const panel=$('cloudPanel');
    let busy=false;
    const bind=(id,fn)=>$(id).onclick=async()=>{
      if(busy)return;
      busy=true;$('cloudActions').inert=true;$('cloudClose').disabled=true;
      note('確認中…');
      try{
        await chain;
        await fn();
      }catch(e){note(e.message||'データを確認できません。',true);}
      finally{busy=false;$('cloudActions').inert=false;$('cloudClose').disabled=false;}
    };
    $('titleCloud').onclick=$('openCloud').onclick=()=>{
      if(!panel.open){
        reset();panel.showModal();panel.scrollTop=0;
      }
    };
    $('cloudClose').onclick=()=>panel.close();
    panel.oncancel=e=>{if(busy)e.preventDefault();};
    panel.onclose=()=>{draft=null;$('cloudInput').value='';$('cloudCode').value='';};
    $('cloudInput').oninput=()=>{draft=null;$('cloudPreview').hidden=true;};
    $('cloudConnect').onclick=()=>{
      if(typeof Friends==='undefined')return note('フレンド機能を読み直してください。',true);
      panel.close();$('settings').close();
      $('friends').addEventListener('close',()=>{if(SAVE.social?.id)$('openCloud').click();},{once:true});
      $('openFriends').click();
    };
    bind('cloudCreate',create);
    bind('cloudSync',async()=>{
      if(Adventure.active()&&!writeSave(SAVE,true))throw Error('端末に保存できません。空き容量をご確認ください。');
      last='';await flush();
    });
    $('cloudReveal').onclick=reveal;
    $('cloudCopy').onclick=async()=>{
      try{
        await navigator.clipboard.writeText(link.code);
        note('コードをコピーしました。端末の外に保管してください。');
      }catch{reveal();note('コードを選択しました。長押しでコピーしてください。');}
    };
    bind('cloudCheck',inspect);bind('cloudTake',take);
    addEventListener('online',()=>{if(current()&&!conflict)flush().catch(()=>{});});
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&current())flush().catch(()=>{});});
  }
  function blocked(){
    if(conflict)$('openCloud').click();
    return conflict;
  }
  async function stop(){active=false;clearTimeout(timer);timer=null;await chain;}
  function restart(){active=true;schedule();}
  return {init,device,schedule,flush,blocked,stop,restart};
})();
