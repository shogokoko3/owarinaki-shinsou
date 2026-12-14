'use strict';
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
    { key:'skill', name:'スキル威力', step:.06, icon:'power', color:'#fbd078' }
  ];
  const options = id => id==='all' ? common : [unique[id],...specialties];
  const cap = (id,u) => u.max || (id==='all' ? 10 : 6);
  const price = (id,u,lv) => u.base ? u.base*(1+lv*2) : (id==='all'?30:25)+10*lv*(lv+2);
  const value = (u,lv) => u.unit===undefined ? '+'+Math.round(u.step*lv*100)+'%' :
    '+'+Number((u.step*lv).toFixed(2))+u.unit;
  const money = n => n.toLocaleString('ja-JP')+' G';
  const natural = n => Number.isSafeInteger(n) && n>=0 ? n : 0;

  function load(save) {
    save.gold=natural(save.gold);
    const levels={};
    for (const id of ['all',...CLASSES.map(c=>c.id)]) {
      levels[id]={};
      for (const u of options(id)) {
        levels[id][u.key]=Math.min(cap(id,u),natural(save.training?.[id]?.[u.key]));
      }
    }
    save.training=levels;
    return save;
  }
  // 冒険開始時に一度だけ取り込む。装備変更による再計算で重複しない。
  function bonuses(clsId) {
    const result={};
    for (const id of ['all',clsId]) for (const u of options(id)) {
      result[u.key]=u.step*SAVE.training[id][u.key];
    }
    return result;
  }
  function summary(clsId) {
    const effects=[];
    for (const id of ['all',clsId]) for (const u of options(id)) {
      const lv=SAVE.training[id][u.key];
      if (lv) effects.push(u.name+' '+value(u,lv));
    }
    return effects.length ? '<h4>育成による追加効果</h4><p class="train-effects">'+effects.join(' ・ ')+'</p>' : '';
  }
  const salePrice = it => Math.round([8,14,25,45,80][it.rar]*(1+.2*((it.fl||1)-1)));
  function estimate(items=[P.weapon,P.armor,P.acc,...P.bag]) {
    return money(items.reduce((n,it)=>it ? n+salePrice(it) : n,0));
  }
  function settle(gaveUp) {
    const rows=[];
    if (!gaveUp) {
      const equipped=[P.weapon,P.armor,P.acc];
      for (const it of [...equipped,...P.bag]) {
        if (!it) continue;
        rows.push({item:it, worn:equipped.includes(it), amount:salePrice(it)});
      }
    }
    const total=rows.reduce((sum,row)=>sum+row.amount,0);
    SAVE.gold+=total;
    return {rows,total};
  }
  function balance() {
    for (const node of document.querySelectorAll('[data-balance]')) node.textContent=money(SAVE.gold);
  }
  function result({rows,total},gaveUp) {
    $('saleTotal').innerHTML=`<h3>装備の換金 <b>+${money(total)}</b></h3>
      <span>所持ゴールド <strong data-balance></strong></span>`;
    const detail=$('saleDetail');
    detail.open=false;
    detail.querySelector('summary').textContent=gaveUp ? '途中帰還のため換金なし' : '換金した装備 '+rows.length+'点';
    const list=rows.map(({item,worn,amount})=>`<div>
      ${bagIcon(item)}<span><small>${worn?'装備中':'かばん'} ・ ${RARITY[item.rar].name} ・ W${item.fl||1}</small>
      <b style="color:${RARITY[item.rar].c}">${item.name}</b></span><strong>${money(amount)}</strong></div>`);
    $('saleRows').innerHTML=list.join('')+'<p>戦闘不能時に、装備中とかばんに残った品を換金します。分解済みの品は含みません。</p>';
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
  function list(message='') {
    const target=scope==='all'?'すべての職業':CLS[job].name;
    $('trainCommon').setAttribute('aria-pressed',scope==='all');
    $('trainJob').setAttribute('aria-pressed',scope===job);
    $('trainIntro').textContent=target+'に永続的な効果があります。';
    $('trainList').innerHTML=options(scope).map((u,i)=>{
      const lv=SAVE.training[scope][u.key], max=cap(scope,u), cost=price(scope,u,lv);
      return `<button type="button" data-up="${i}" aria-pressed="false" style="--tone:${u.color||Art.accent(job)}" ${lv===max?'disabled':''}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${marks[u.icon]}"/></svg>
        <span class="train-stat"><b>${u.name}</b><span>Lv.${lv} / ${max}</span>
          <span class="train-bar" aria-hidden="true">${Array.from({length:max},(_,j)=>j<lv?'<i class="filled"></i>':'<i></i>').join('')}</span>
          <span class="train-gain">${preview(u,lv)}${lv<max?' → <b>'+preview(u,lv+1)+'</b>':''}</span>
        </span>
        <strong class="${cost>SAVE.gold&&lv<max?'short':''}">${lv===max?'最大':money(cost)}</strong>
      </button>`;
    }).join('');
    selected=null;
    $('trainInfo').textContent=message || '強化は次の冒険から反映されます。';
    $('trainBuy').disabled=true;
    $('trainBuy').textContent=options(scope).every(u=>SAVE.training[scope][u.key]>=cap(scope,u))?'すべて最大レベルです':'強化する項目を選択';
  }
  function chooseUpgrade(button) {
    const u=options(scope)[Number(button.dataset.up)];
    const lv=SAVE.training[scope][u.key], cost=price(scope,u,lv);
    selected=u;
    for(const el of $('trainList').children) el.setAttribute('aria-pressed',el===button);
    $('trainInfo').textContent=u.name+'　'+preview(u,lv)+' → '+preview(u,lv+1);
    $('trainBuy').disabled=cost>SAVE.gold || lv>=cap(scope,u);
    $('trainBuy').textContent=cost>SAVE.gold ? 'あと '+money(cost-SAVE.gold)+' 必要' : money(cost)+' で強化する';
  }
  function buy() {
    const u=selected;
    if (!u || !$('training').open || !options(scope).includes(u)) return;
    const lv=SAVE.training[scope][u.key], cost=price(scope,u,lv);
    if (lv>=cap(scope,u) || SAVE.gold<cost) return;
    SAVE.gold-=cost;
    SAVE.training[scope][u.key]=lv+1;
    const saved=writeSave();
    balance();
    list(saved ? u.name+'を強化しました　Lv.'+(lv+1)+'（'+value(u,lv+1)+'）' : '端末に保存できません。今回のみ有効です。');
    sfx('lvl');
    if (!$('select').hidden) {renderDetail(false);renderTypeChart();}
  }
  function init() {
    balance();
    for (const b of document.querySelectorAll('[data-train]')) {
      b.disabled=false;
      b.onclick=()=>{
        job=selCls; scope='all';
        $('trainJob').textContent=CLS[job].name+'専用';
        list();
        $('training').showModal();
        $('training').querySelector('.train-body').scrollTop=0;
      };
    }
    $('closeTrain').onclick=()=>$('training').close();
    $('trainCommon').onclick=()=>{scope='all';list();};
    $('trainJob').onclick=()=>{scope=job;list();};
    $('trainList').onclick=e=>{
      const b=e.target.closest('button[data-up]');
      if (b && !b.disabled) chooseUpgrade(b);
    };
    $('trainBuy').onclick=buy;
  }
  return { load, init, bonuses, summary, estimate, settle, result };
})();
