'use strict';
// アプリ側の購入検証が完了してからだけ使える、買い切り特典。
// 販売開始時にストア側の商品IDを合わせて有効化する。購入情報はセーブに入れない。
const AutoSkill = (() => {
  const onSale = false;
  const productId = 'owarinaki.auto_skill';
  let owned=false, revision=0;
  function sync(status) {
    const active=owned && SAVE.autoSkill===true;
    const toggle=$('autoSkill');
    toggle.disabled=!owned;
    toggle.setAttribute('aria-checked',String(active));
    $('autoHint').textContent=status || (owned
      ? '敵が射程に入ると、再使用できるスキルを自動で発動します。設定は全職業共通です。'
      : onSale ? '専用の買い切り商品を購入すると使えます。' : '買い切り特典・販売準備中');
    $('skillAuto').hidden=!active;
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
    $('autoSkill').onclick=()=>{
      if(!owned)return;
      const next={...SAVE,autoSkill:!SAVE.autoSkill};
      if(!writeSave(next,true)){sync('設定を保存できませんでした。');return;}
      SAVE.autoSkill=next.autoSkill;sync();
    };
    if(onSale){
      window.addEventListener('abyss-purchase-changed',refresh);
      document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
    }
    refresh();
  }
  function tick() {
    if(!owned || !SAVE.autoSkill || document.hidden || !P || S.mode!=='play' ||
       P.skillT>0 || P.dash || S.pending || S.breakT>0 || chestWaiting())return;
    const id=P.cls.skill.id;
    const range={quake:175*areaM(),archon:360,frostrain:480,chain:480,
      sanctuary:135*areaM(),shadow:250,raiko:300,frostfog:95*(1+areaM())}[id];
    const target=nearest(P.x,P.y,range);
    if(!target)return;
    // 突進系はスキルを撃つ瞬間だけ敵へ向け、移動の入力はそのまま戻す。
    const {x,y}=INPUT;
    try {
      if(id==='shadow'||id==='raiko'){INPUT.x=target.x-P.x;INPUT.y=target.y-P.y;}
      if(useSkill())Voices.play(P.cls.id,true);
    } finally {INPUT.x=x;INPUT.y=y;}
  }
  return {init,refresh,tick};
})();
