'use strict';
// 販売開始時に onSale を true にすると無料開放を終了し、購入確認が必須になる。
// セーブに残すのはオン・オフの希望だけ。無料期間の利用を購入実績にしない。
const AutoSkill = (() => {
  const onSale = false;
  const productId = 'owarinaki.auto_skill';
  let owned=false, revision=0;
  const available=()=>!onSale || owned;
  const active=()=>available() && SAVE.autoSkill===true;
  let pending=false;
  function storeControls(){
    const store=window.AbyssStore;
    $('storePanel').hidden=!onSale||!store;
    $('buyAuto').disabled=!onSale||owned||pending||typeof store?.purchase!=='function';
    $('restoreAuto').disabled=!onSale||pending||typeof store?.restore!=='function';
  }
  async function request(method){
    const store=window.AbyssStore;
    if(!onSale||pending||typeof store?.[method]!=='function'||(owned&&method==='purchase'))return;
    pending=true;storeControls();
    const msg=$('storeMessage');
    msg.textContent='ストアに接続しています…';
    try{
      const result=await store[method](productId);
      await refresh();
      msg.textContent=owned?'購入を確認しました。':result?.cancelled?'キャンセルしました。':
        result?.pending?'ストアの承認を待っています。':'有効な購入を確認できませんでした。';
    }catch{
      msg.textContent='ストアに接続できません。通信を確認してから購入を復元してください。';
    }finally{pending=false;storeControls();}
  }
  function sync(status) {
    storeControls();
    for(const toggle of [$('autoSkill'),$('pauseAutoSkill')]){
      toggle.disabled=!available();
      toggle.setAttribute('aria-checked',String(active()));
    }
    const hint=$('pauseAutoHint');
    hint.textContent=status||(!available()?'購入後に利用できます。':'');
    hint.hidden=!hint.textContent;
    const description='敵が射程内にいるときだけ自動発動します。待機中も手動で使えます。';
    $('autoHint').textContent=status || (available()
      ? description+(onSale ? '全職業共通の設定です。' : '現在は無料開放中です。販売開始後は購入が必要です。')
      : '専用の買い切り商品を購入すると使えます。');
    $('skillAuto').hidden=!active();
  }
  // 購入・復元・返金の通知は再照会の合図。通知自体の値は信用しない。
  async function refresh() {
    const token=++revision;
    owned=false;
    if (!onSale) {sync();return;}
    sync('購入情報を確認中…');
    let timeout;
    try {
      const result=await Promise.race([
        window.AbyssStore.getVerifiedPurchase(productId),
        new Promise((_,reject)=>{timeout=setTimeout(()=>reject(new Error('timeout')),8000);})
      ]);
      if(token!==revision)return;
      owned=result?.productId===productId && result.verified===true &&
        result.type==='non_consumable' && result.active===true && result.revoked===false;
      sync();
    } catch {
      if(token===revision)sync('購入情報を確認できません。設定を開き直すと再確認します。');
    } finally {clearTimeout(timeout);}
  }
  function init() {
    $('pauseAutoSkill').onclick=$('autoSkill').onclick=()=>{
      if(!available())return;
      const next={...SAVE,autoSkill:!active()};
      if(!writeSave(next,true)){sync('設定を保存できませんでした。');return;}
      SAVE.autoSkill=next.autoSkill;sync();
    };
    if(onSale){
      $('buyAuto').onclick=()=>request('purchase');
      $('restoreAuto').onclick=()=>request('restore');
      window.addEventListener('abyss-purchase-changed',refresh);
      document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
    }
    refresh();
  }
  function standby(waiting){
    const badge=$('skillAuto'),label=waiting?'自動待機':'オート';
    if(badge.textContent!==label)badge.textContent=label;
  }
  function tick() {
    if(!active() || document.hidden || !P || S.mode!=='play')return;
    if(S.breakT>0 || chestWaiting()){standby(true);return;}
    if(P.skillT>0 || P.dash || S.pending){standby(false);return;}
    const id=P.cls.skill.id;
    const range={quake:175*areaM(),archon:360,frostrain:480,chain:480,
      sanctuary:135*areaM(),shadow:250,raiko:300,frostfog:95*(1+areaM())}[id];
    const target=nearest(P.x,P.y,range);
    // 手動の移動・先置きは制限しない。オートは生存中の対象が必要。
    if(!target || target.dead || target.hp<=0){standby(true);return;}
    standby(false);
    // 突進系はスキルを撃つ瞬間だけ敵へ向け、移動の入力はそのまま戻す。
    const {x,y}=INPUT;
    try {
      if(id==='shadow'||id==='raiko'){INPUT.x=target.x-P.x;INPUT.y=target.y-P.y;}
      if(useSkill())Voices.play(P.cls.id,true);
    } finally {INPUT.x=x;INPUT.y=y;}
  }
  return {init,refresh,tick};
})();
