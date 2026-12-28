'use strict';
// 開発用の残高表示と支払いだけを切り替え、実際の獲得額は整数のまま保存する。
const GoldWallet = (() => {
  const unlimited = typeof PREVIEW_GOLD !== 'undefined' && PREVIEW_GOLD;
  const canPay = cost => unlimited || SAVE.gold >= cost;
  const remaining = cost => unlimited ? SAVE.gold : SAVE.gold - cost;
  const display = () => unlimited ? '∞ G' : SAVE.gold.toLocaleString('ja-JP')+' G';
  return {unlimited,canPay,remaining,display};
})();

// 換金・育成。所持金は全職業で共有し、強化レベルは対象別にセーブする。
const Training = (() => {
  const common = [
    { key:'hp', name:'最大HP', step:5, unit:'', icon:'heart', color:'#ff8a85' },
    { key:'atk', name:'攻撃力', step:.02, icon:'power', color:'#ffa562' },
    { key:'xp', name:'獲得経験値', step:.02, icon:'book', color:'#83e6cd' }
  ];
  const unique = {
    warrior:   { key:'armor', name:'防御', step:1, unit:'', icon:'shield' },
    summoner:  { key:'summon', name:'影の精霊', step:1, unit:'体', icon:'soul', max:2, base:180 },
    ranger:    { key:'aspd', name:'攻撃速度', step:.03, icon:'swift' },
    mage:      { key:'cdr', name:'スキル短縮', step:.02, icon:'clock' },
    paladin:   { key:'regen', name:'HP再生', step:.3, unit:'/秒', icon:'heart' },
    assassin:  { key:'crit', name:'会心率', step:.02, icon:'target' },
    samurai:   { key:'area', name:'攻撃範囲', step:.03, icon:'target' },
    alchemist: { key:'area', name:'攻撃範囲', step:.03, icon:'target' }
  };
  const specialties = [
    { key:'affdmg', name:'得意属性の倍率', step:.05, unit:'倍', icon:'gem', color:'#c3acff' },
    { key:'skill', name:'スキル威力', step:.06, icon:'power', color:'#fbd078' },
    { key:'hunt', name:'精鋭・ボス特効', step:.015, max:60, icon:'target', color:'#ffae80' },
    { key:'ward', name:'被ダメージ軽減', step:.005, max:60, icon:'shield', color:'#a0dafa' }
  ];
  const forge=[
    { key:'edge', name:'鍛刃・全ダメージ', step:.012, max:100, icon:'power', color:'#ffa465' },
    { key:'plate', name:'重装・最大HP', step:.012, max:100, icon:'shield', color:'#a3d7ff' },
    { key:'bond', name:'絆・仲間のHPと威力', step:.02, max:100, icon:'soul', color:'#90f6db' }
  ];
  const options = id => id==='all' ? common : id==='forge'?forge:[unique[id],...specialties];
  const cap = (id,u) => u.max || (id==='all' ? 10 : 6);
  const scopes = ['all','forge',...CLASSES.map(c=>c.id)];
  function progress() {
    let level=0, max=0;
    for(const id of scopes) for(const u of options(id)) {
      level+=SAVE.training[id][u.key];
      max+=cap(id,u);
    }
    return {level,max};
  }
  // 導入の能力は数戦で入手できる。鍛造と職業の奥義は別の曲線で積み上げる。
  function targetCost(id,u,lv) {
    if(id==='forge') return Math.round(200+25*lv+1.95*lv**2);
    if(u.max===60) return Math.round(160+24*lv+4.7*lv**2);
    return u.base ? u.base*(1+lv*3) : (id==='all'?40:35)+20*lv*(lv+3);
  }
  // 成功率は現在の強化段階だけで決まる。各段階の1回あたりの費用は旧版のまま。
  const tier=(id,u,lv)=>Math.min(11,Math.floor(11*lv/(cap(id,u)-1)));
  const odds=(id,u,lv)=>85-5*tier(id,u,lv);
  const priceDivisors=[1.15,1.2,1.2625,1.33,1.4025,1.48,1.568125,1.665,1.771375,1.888,2.01928125,2.1655];
  const price=(id,u,lv)=>Math.round(targetCost(id,u,lv)/priceDivisors[tier(id,u,lv)]);
  function budget() {
    const totals={};
    for(const id of scopes) {
      totals[id]=0;
      for(const u of options(id))for(let n=0;n<cap(id,u);n++)totals[id]+=price(id,u,n)*100/odds(id,u,n);
      totals[id]=Math.round(totals[id]);
    }
    return totals;
  }
  const value = (u,lv) => u.unit===undefined ? '+'+Number((u.step*lv*100).toFixed(1))+'%' :
    '+'+Number((u.step*lv).toFixed(2))+u.unit;
  const money = n => n.toLocaleString('ja-JP')+' G';
  const natural = n => Number.isSafeInteger(n) && n>=0 ? n : 0;

  function load(save) {
    save.gold=natural(save.gold);
    const mastery={}, paid={};
    for(const {id} of CLASSES){
      const points=natural(save.mastery?.[id]), level=natural(save.masteryPaid?.[id]);
      if(points)mastery[id]=points;
      if(level)paid[id]=Math.min(level,MASTERY_MAX);
    }
    save.mastery=mastery;
    save.masteryPaid=paid;
    const levels={};
    for (const id of scopes) {
      levels[id]={};
      for (const u of options(id)) {
        levels[id][u.key]=Math.min(cap(id,u),natural(save.training?.[id]?.[u.key]));
      }
    }
    save.training=levels;
    delete save.trainingMisses; // 旧版の失敗回数は引き継がない
    Relics.load(save);
    Journey.load(save);
    Town.load(save);
    if(typeof Forge!=='undefined')Forge.load(save);
    return save;
  }
  // 冒険開始時に一度だけ取り込む。装備変更による再計算で重複しない。
  function bonuses(clsId) {
    const result={};
    for (const id of ['all','forge',clsId]) for (const u of options(id)) {
      result[u.key]=u.step*SAVE.training[id][u.key];
    }
    Relics.apply(result);
    Town.apply(result);
    if(typeof Ranking!=='undefined')Ranking.apply(result);
    return result;
  }
  function summary(clsId) {
    const effects=[];
    for (const id of ['all','forge',clsId]) for (const u of options(id)) {
      const lv=SAVE.training[id][u.key];
      if (lv) effects.push(u.name+' '+value(u,lv));
    }
    const training=effects.length ? '<h4>育成による追加効果</h4><p class="train-effects">'+effects.join(' ・ ')+'</p>' : '';
    return training+Town.summary()+Relics.summary()+(typeof Ranking!=='undefined'?Ranking.summary():'');
  }
  const salePrice = it => {
    if(it.issued)return 0;
    const base=Math.round([6,10,17,30,55][it.rar]*(1+.025*Math.min(70,(it.fl||1)-1)));
    return Math.round(base*(100+Town.saleBonus())/100);
  };
  function estimate(items=[P.weapon,P.armor,P.acc,...P.bag]) {
    return money(items.reduce((n,it)=>it ? n+salePrice(it) : n,0));
  }
  // 通常装備は途中帰還でも同額。出撃直後の帰還による初期装備の換金だけを防ぐ。
  function saleItems(retreat) {
    return [P.weapon,P.armor,P.acc,...P.bag].filter(it=>
      it&&!it.issued&&!it.forged&&(!retreat||S.cleared>0||!it.starter));
  }
  function settle(gaveUp) {
    const rows=saleItems(gaveUp).map(item=>({item,worn:P[item.slot]===item,amount:salePrice(item)}));
    const total=rows.reduce((sum,row)=>sum+row.amount,0);
    SAVE.gold+=total;
    return {rows,total};
  }
  function balance() {
    for (const node of document.querySelectorAll('[data-balance]')) node.textContent=GoldWallet.display();
    Town.refresh();
    Gallery.refreshHomeIcons();
  }
  function result({rows,total},gaveUp,masteryBonus=0) {
    $('saleTotal').innerHTML=`<h3>獲得合計 <b>+${money(total+S.bounty+S.chestGold+masteryBonus)}</b></h3>
      <span>所持ゴールド <strong data-balance></strong></span>`;
    const detail=$('saleDetail');
    detail.open=false;
    detail.querySelector('summary').textContent='獲得額の内訳・換金装備 '+rows.length+'点';
    const amounts=[['突破',S.bounty-S.firstPrize],['初回',S.firstPrize],['宝箱',S.chestGold],['装備の換金',total]];
    if(masteryBonus)amounts.push(['熟練度報酬',masteryBonus]);
    $('saleBreakdown').innerHTML=amounts.map(([name,value])=>`<div>${name}<b>${money(value)}</b></div>`).join('')+
      (Town.blessing.active && S.bounty>0 ? '<p>'+Town.blessing.name+'　突破G +'+Town.blessing.gold+'% 反映済み</p>' : '');
    const list=rows.map(({item,worn,amount})=>`<div>
      ${bagIcon(item)}<span><small>${worn?'装備中':'かばん'} ・ ${RARITY[item.rar].name} ・ W${item.fl||1}</small>
      <b style="color:${RARITY[item.rar].c}">${item.name}</b></span><strong>${money(amount)}</strong></div>`);
    $('saleRows').innerHTML=list.join('')+'<p>通常装備は帰還・戦闘不能で同額換金。W1突破前の途中帰還では初期装備を除きます。分解済みの品と鍛冶装備は対象外です。</p>';
    balance();
  }

  const marks={
    heart:'M12 20 4 12C-2 5 7 0 12 7C17 0 26 5 20 12ZM5 12H9L11 9L13 15L15 12H19',
    power:'M14 2 4 14H11L10 22 20 9H13Z',
    book:'M12 7Q7 4 2 5V18Q7 17 12 20Q17 17 22 18V5Q17 4 12 7V20M5 9 9 10M15 10 19 9M5 13 9 14M15 14 19 13',
    shield:'M12 2Q16 5 21 5L20 13Q19 18 12 22Q5 18 4 13L3 5Q8 5 12 2ZM12 6V18L7 13 6 8Z',
    soul:'M15 2C14 9 22 8 20 16C18 24 4 23 4 14C4 11 6 9 7 8Q7 13 9 12Q8 6 15 2ZM12 20Q7 18 12 13Q17 18 12 20Z',
    swift:'M4 6 10 12 4 18M10 6 16 12 10 18M16 6 22 12 16 18',
    clock:'M12 4A9 9 0 1 1 11.9 4ZM12 8V13L16 15M9 1H15',
    target:'M12 4A8 8 0 1 1 11.9 4ZM12 1V8M12 16V23M1 12H8M16 12H23',
    gem:'M2 9 7 4H17L22 9 12 21ZM2 9H22M12 4 8 9 12 21 16 9Z'
  };
  let job, scope, selected;
  function preview(u,lv) {
    if (u.key!=='affdmg') return value(u,lv);
    const base=masteryLevel(job).lv>=3 ? AFF_DMG_M : AFF_DMG;
    return '×'+(base+lv*u.step).toFixed(2);
  }
  function list(message='',keep=null) {
    const target=scope==='all'||scope==='forge'?'すべての職業':CLS[job].name;
    $('trainForge').setAttribute('aria-pressed',scope==='forge');
    $('trainCommon').setAttribute('aria-pressed',scope==='all');
    $('trainJob').setAttribute('aria-pressed',scope===job);
    $('trainIntro').textContent=target+'が対象。'+(GoldWallet.unlimited?'開発用 ・ 消費なし':'失敗時も費用を消費します。');
    if(!keep) {
      $('training').querySelector('.train-body').scrollTop=0;
      $('training').querySelector('.train-rules').open=false;
    }
    $('trainList').innerHTML=options(scope).map((u,i)=>{
      const lv=SAVE.training[scope][u.key], max=cap(scope,u), cost=price(scope,u,lv);
      const rate=odds(scope,u,lv), short=lv<max&&!GoldWallet.canPay(cost);
      return `<button type="button" data-up="${i}" aria-pressed="false" style="--tone:${u.color||Art.accent(job)}" ${lv===max?'disabled':''}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${marks[u.icon]}"/></svg>
        <span class="train-stat"><b>${u.name}</b><span>Lv.${lv} / ${max}</span>
          <span class="train-bar" aria-hidden="true">${Array.from({length:Math.min(max,20)},(_,j)=>j<Math.floor(lv*Math.min(max,20)/max)?'<i class="filled"></i>':'<i></i>').join('')}</span>
          <span class="train-gain">${preview(u,lv)}${lv<max?' → <b>'+preview(u,lv+1)+'</b>':''}</span>
        </span>
        <strong class="${short?'short':''}">${lv===max?'最大':money(cost)+'<small>成功 '+rate+'%</small>'}${short?'<small>あと '+money(cost-SAVE.gold)+'</small>':''}</strong>
      </button>`;
    }).join('');
    selected=null;
    $('trainInfo').textContent=message || '成功した強化は次の冒険から反映されます。';
    $('trainBuy').disabled=true;
    $('trainBuy').textContent=options(scope).every(u=>SAVE.training[scope][u.key]>=cap(scope,u))?'すべて最大レベルです':'強化する項目を選択';
    if(keep && SAVE.training[scope][keep.key]<cap(scope,keep)) {
      chooseUpgrade($('trainList').children[options(scope).indexOf(keep)],message);
    }
  }
  function chooseUpgrade(button,message='') {
    const u=options(scope)[Number(button.dataset.up)];
    const lv=SAVE.training[scope][u.key], cost=price(scope,u,lv);
    selected=u;
    for(const el of $('trainList').children) el.setAttribute('aria-pressed',el===button);
    const rate=odds(scope,u,lv);
    $('trainInfo').textContent=(message?message+'\n次回　':u.name+'　')+preview(u,lv)+' → '+preview(u,lv+1)+
      (message?'':GoldWallet.unlimited?'\n開発用 ・ ゴールド消費なし':'\n失敗しても '+money(cost)+' を消費します');
    $('trainBuy').disabled=!GoldWallet.canPay(cost) || lv>=cap(scope,u);
    $('trainBuy').textContent=!GoldWallet.canPay(cost) ? 'あと '+money(cost-SAVE.gold)+' 必要' :
      (GoldWallet.unlimited?'挑戦する':money(cost)+' で挑戦')+'（'+rate+'%）';
  }
  function attempt(id,u) {
    if (!options(id).includes(u)) return;
    const lv=SAVE.training[id][u.key];
    if (lv>=cap(id,u)) return;
    const cost=price(id,u,lv);
    if (!GoldWallet.canPay(cost)) return;
    const success=Math.random()<odds(id,u,lv)/100;
    SAVE.gold=GoldWallet.remaining(cost);
    if (success) SAVE.training[id][u.key]++;
    return {success,lv:SAVE.training[id][u.key],cost,saved:writeSave()};
  }
  function buy() {
    const u=selected;
    if (!u || !$('training').open) return;
    const outcome=attempt(scope,u);
    if(!outcome)return;
    const {success,lv,saved,cost}=outcome;
    balance();
    const msg=success ? u.name+' 強化成功　Lv.'+lv+'（'+preview(u,lv)+'）'+(lv===cap(scope,u)?' 最大':'') :
      u.name+' 強化失敗　'+(GoldWallet.unlimited?'消費なし':'−'+money(cost));
    list(msg+(saved?'':'　端末に保存できません。今回のみ有効です。'),u);
    if(success) {
      sfx('lvl');
      if (!$('select').hidden) {renderDetail(false);renderTypeChart();}
    }
  }
  function init() {
    balance();
    if(GoldWallet.unlimited)$('trainPayment').textContent='開発用ではゴールドを消費しません。';
    for (const b of document.querySelectorAll('[data-train]')) {
      b.disabled=false;
      b.onclick=()=>{
        job=selCls; scope='all';
        $('trainJob').textContent=CLS[job].name+'専用';
        list();
        $('training').showModal();
      };
    }
    $('closeTrain').onclick=()=>$('training').close();
    $('trainCommon').onclick=()=>{scope='all';list();};
    $('trainJob').onclick=()=>{scope=job;list();};
    $('trainForge').onclick=()=>{scope='forge';list();};
    $('trainList').onclick=e=>{
      const b=e.target.closest('button[data-up]');
      if (b && !b.disabled) chooseUpgrade(b);
    };
    $('trainBuy').onclick=buy;
  }
  return { load, init, bonuses, summary, estimate, salePrice, saleItems, settle, result, budget, price, odds, attempt, options, cap, balance, progress };
})();
