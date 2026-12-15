'use strict';
// 秘宝は装備と独立。図鑑の所持記録から毎回効果を求め、再開や重複入手で重ね掛けしない。
const Relics = (() => {
  const sets = [
    ['燈火の祭壇','#ff945a'], ['沈んだ神殿','#59dcec'],
    ['星詠みの塔','#b19aff'], ['忘却の庭','#70dfaa']
  ];
  // 名前、金細工の輪郭、彫り、宝石の中心。配列の順番は図鑑番号として保存する。
  const items = [
    ['不滅の灯','M32 4Q48 17 43 30L51 23Q60 49 32 59Q6 54 13 26L20 34Q16 23 32 4Z','M32 55Q15 47 32 24Q49 45 32 55M14 38L24 45M48 36L41 45',32,42],
    ['紅蓮の冠','M9 47L4 18L20 29L32 9L44 29L60 18L55 47L32 54Z','M8 37L32 45L56 37M13 24L18 37L24 33M51 24L46 37L40 33M32 11V23',32,32],
    ['灰の聖杯','M10 10H54L50 22L55 17L60 20Q60 36 42 36L36 40V48L48 54V58H16V54L28 48V40L22 36Q4 36 4 20L9 17L14 22Z','M11 16H53M14 22L22 36M50 22L42 36M18 54H46M26 39H38',32,26],
    ['緋の天秤','M32 4L39 12L58 17L51 21L62 39Q49 54 36 39L46 21H36V50L46 56H18L28 50V21H18L28 39Q15 54 2 39L13 21L6 17L25 12Z','M3 39H27M37 39H61M15 21V38M49 21V38M26 51H38',32,16],
    ['陽炎の鏡','M32 3L39 12L51 9L49 21L61 31L49 42L51 55L39 52L32 61L25 52L13 55L15 42L3 31L15 21L13 9L25 12Z','M32 12A20 20 0 1 0 32.1 12M32 18A14 14 0 1 0 32.1 18',32,32],
    ['残火の鍵','M21 5L33 9L37 21L34 28L59 50L51 59L44 53L47 50L42 45L37 49L31 43L35 39L27 33L16 36L6 27L5 15Z','M11 22L15 12L25 11L31 20L24 29L15 28ZM31 32L52 51',21,20],
    ['潮騒の貝','M20 53L5 31L6 21L14 18L17 11L27 12L32 7L39 12L47 11L51 18L59 22V32L44 53L32 58Z','M32 12V40M17 15L27 41M47 15L37 41M8 25L24 44M56 25L40 44M20 51H44',32,45],
    ['蒼海の雫','M32 4C26 20 10 29 12 41C15 66 49 66 52 41C54 29 38 20 32 4Z','M32 18Q3 48 32 54Q61 48 32 18M22 35L28 31',32,40],
    ['人魚の琴','M12 7L26 17L22 24L16 21Q9 44 29 44V15L32 10L35 15V44Q55 44 48 21L42 24L38 17L52 7Q68 38 43 49L40 58H24L21 49Q-4 38 12 7Z','M17 22H47M22 24V42M42 24V42M25 54H39',32,46],
    ['深海の瓶','M22 5H42V12L39 15V23Q58 32 52 48L43 58H21L12 48Q6 32 25 23V15L22 12Z','M23 13H41M24 24H40M15 37Q24 31 32 37T49 36M18 50L24 54H40L46 50',32,42],
    ['竜宮の扇','M32 57L4 25Q32 -5 60 25ZM28 49L36 49L38 59H26Z','M9 30Q32 5 55 30M32 15V41M16 17L30 43M48 17L34 43M6 25L32 45L58 25',32,42],
    ['海路の星','M32 2L39 20L54 10L44 25L62 32L44 39L54 54L39 44L32 62L25 44L10 54L20 39L2 32L20 25L10 10L25 20Z','M32 4V59M5 32H59M32 18A14 14 0 1 0 32.1 18',32,32],
    ['月蝕の輪','M45 6A27 27 0 1 0 58 41Q20 52 45 6Z','M33 9Q3 35 36 56M37 12Q12 39 46 51',24,35],
    ['天球儀','M28 4H36L38 10A21 21 0 0 1 38 51L48 58H16L26 51A21 21 0 0 1 26 10Z','M32 12A18 18 0 1 0 32.1 12M13 32Q33 12 51 32Q33 50 13 32M32 12Q18 32 32 48Q46 32 32 12',32,30],
    ['刻の砂時計','M12 5H52V12L48 14V21L37 32L48 43V50L52 52V59H12V52L16 50V43L27 32L16 21V14L12 12Z','M14 13H50M14 51H50M23 18L32 27L41 18ZM23 47L32 38L41 47Z',32,32],
    ['宵の魔導書','M5 14L19 10L32 16L45 10L59 14V53L45 49L32 55L19 49L5 53Z','M10 15V46L20 43L32 49L44 43L54 46V15M32 17V50M15 23L24 25M15 30L23 32M49 23L40 25M49 30L41 32',32,35],
    ['彗星の羽','M6 58L16 41L14 27L21 32L23 18L30 21L36 10L58 5L55 25L42 29L49 32L38 41L29 40L33 45L18 48Z','M9 55L50 13M24 39V26M29 35L42 34M38 26V16',40,23],
    ['星屑の鈴','M25 11Q32 -2 39 11V15Q51 19 50 36L58 45L53 50H40Q32 64 24 50H11L6 45L14 36Q13 19 25 15Z','M24 15H40M16 34Q32 42 48 34M10 44Q32 50 54 44M25 50H39',32,27],
    ['世界樹の種','M31 60Q27 45 14 41Q4 36 4 14Q25 14 32 30Q36 8 59 5Q61 33 43 39L36 45L35 59Z','M12 23L32 43L51 15M21 25V32H13M43 17V27H53',32,40],
    ['妖精の蝶','M30 22Q13 3 5 12Q3 27 14 33Q4 43 13 54Q23 58 32 44Q41 58 51 54Q60 43 50 33Q61 27 59 12Q51 3 34 22Z','M9 16L30 33L16 33M55 16L34 33L48 33M15 48L32 35L49 48M26 11L32 25L38 11',32,32],
    ['常春の花','M32 4Q43 7 42 19Q55 14 60 28Q58 37 47 38Q53 52 41 57L32 50L23 57Q11 52 17 38Q6 37 4 28Q9 14 22 19Q21 7 32 4Z','M32 12V30M12 27L32 33L52 27M22 48L32 33L42 48',32,32],
    ['苔むす仮面','M5 8L21 18L32 12L43 18L59 8L54 35L45 49L32 60L19 49L10 35Z','M13 25L26 30L28 37L18 35ZM51 25L38 30L36 37L46 35ZM32 38V52L23 44M32 52L41 44',32,23],
    ['茨の腕輪','M32 5L39 11L49 7L51 17L60 23L56 33L60 44L50 47L45 56L32 54L19 56L14 47L4 44L8 33L4 23L13 17L15 7L25 11ZM32 16A16 16 0 1 0 32.1 16Z','M12 29Q12 10 32 11Q52 10 52 29M9 39L22 49H42L55 39',32,48],
    ['永眠の蓮','M32 58Q8 55 3 33L14 36L10 14L24 24L32 4L40 24L54 14L50 36L61 33Q56 55 32 58Z','M32 56Q12 34 32 12Q52 34 32 56M14 36L32 55L50 36M17 25L23 36M47 25L41 36',32,38]
  ];
  const rewards = [
    [1,'最大HP +15','hp',15], [4,'獲得経験値 +5%','xp',.05],
    [8,'全ダメージ +5%','edge',.05], [12,'最大HP +6%','plate',.06],
    [18,'スキル威力 +10%','skill',.10], [24,'全ダメージ +10%','edge',.10]
  ];
  function load(save) {
    const records={};
    for (let i=0;i<items.length;i++) {
      const r=save.relics?.[i];
      if (Number.isSafeInteger(r?.n) && r.n>0 && Number.isSafeInteger(r.wave) && r.wave>0)
        records[i]={n:r.n,wave:r.wave};
    }
    save.relics=records;
  }
  const count=()=>Object.keys(SAVE.relics).length;
  const earned=()=>rewards.filter(([n])=>count()>=n);
  function apply(bonus) {
    for (const [,,key,v] of earned()) bonus[key]+=v;
  }
  // 敵1体で秘宝が1つ出る確率。W100の先も単調に上昇し、無限でも0.00249%未満。
  function chance(wave) {
    const extra=Math.max(0,wave-100);
    return (49+Math.min(100,wave)+100*extra/(100+extra))/1e7;
  }
  function roll(wave) {
    if (Math.random()>=chance(wave)) return;
    const id=Math.floor(Math.random()*items.length);
    const r=SAVE.relics[id];
    if (r) r.n++;
    else SAVE.relics[id]={n:1,wave};
    const reward=!r && rewards.find(([n])=>n===count());
    const drop={id,first:!r,bonus:reward?.[1]};
    S.relicDrops.push(drop);
    const saved=writeSave();
    if (notify) notify(drop,saved);
    return drop;
  }
  const group=i=>sets[Math.floor(i/6)];
  const number=i=>'No.'+String(i+1).padStart(2,'0');
  function icon(i) {
    const [,shape,etch,x,y]=items[i];
    return `<svg viewBox="0 0 64 64" aria-hidden="true" style="color:${group(i)[1]}">
      <path d="${shape}" fill="url(#relic-gold)" fill-rule="evenodd" stroke="#2c1e14" stroke-width="3" stroke-linejoin="round"/>
      <path d="${shape}" fill="none" stroke="#ffe69c" stroke-width="1.15" stroke-linejoin="round"/>
      <path d="${etch}" fill="none" stroke="#704526" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${etch}" transform="translate(0 1)" fill="none" stroke="#fff0b9" stroke-width=".85"/>
      <g transform="translate(${x} ${y})">
        <path d="M0 -10L8 0L0 10L-8 0Z" fill="#161929" stroke="#ffedba" stroke-width="1.7"/>
        <path d="M0 -8L6 0L0 8L-6 0Z" fill="currentColor"/><path d="M-6 0H6L0 8Z" fill="#17183e" opacity=".45"/>
        <path d="M0 -8V0L-6 0Z" fill="white" opacity=".85"/>
      </g></svg>`;
  }
  let notify, timer;
  function init() {
    notify=({id,first,bonus},saved)=>{
      const node=$('relicNotice');
      node.innerHTML=icon(id)+`<span><small>${first?'秘宝を初入手':'秘宝を入手'}　${count()} / 24</small>
        <b>${items[id][0]}</b><small>${!saved?'端末に保存できません':bonus?'次の冒険から '+bonus:first?'図鑑に登録しました':'累計 '+SAVE.relics[id].n+' 個'}</small></span>`;
      node.hidden=false;
      clearTimeout(timer);
      timer=setTimeout(()=>node.hidden=true,5000);
      sfx('rare',4);
    };
    $('relicGrid').onclick=e=>{
      const b=e.target.closest('[data-relic]');
      if (b) detail(+b.dataset.relic);
    };
  }
  function detail(id) {
    const r=SAVE.relics[id], [name,color]=group(id);
    $('relicDetail').innerHTML=`${icon(id)}<div><small>${number(id)}　${name}</small>
      <b style="color:${color}">${items[id][0]}</b>
      <span>${r?'初入手 W'+r.wave+'　累計 '+r.n+' 個':'未入手　全ウェーブで出現'}</span></div>`;
    for(const b of $('relicGrid').querySelectorAll('button'))b.setAttribute('aria-pressed',+b.dataset.relic===id);
  }
  function show() {
    const total=count(), next=rewards.find(([n])=>n>total);
    $('bookHeading').textContent='秘宝図鑑';
    $('relicProgress').innerHTML=`<div><strong>${total} <small>/ 24 種</small></strong>
      <span>${next?'あと '+(next[0]-total)+' 種で '+next[1]:'全種収集 ・ 全効果を解放'}</span></div>
      <progress value="${total}" max="24" aria-label="秘宝の収集数"></progress>`;
    $('relicEffects').innerHTML=rewards.map(([n,e])=>
      `<li class="${total>=n?'earned':''}"><span>${total>=n?'✓ ':''}${n}種</span>${e}</li>`).join('');
    const rate=wave=>(chance(wave)*100).toFixed(5).replace(/0+$/,'')+'%';
    const wave=P?S.floor:Journey.highest(selCls);
    $('relicRate').textContent='W'+wave+'　1体あたり '+rate(wave);
    $('relicGrid').innerHTML=sets.map(([name,color],j)=>{
      const start=j*6, entries=items.slice(start,start+6);
      const n=entries.filter((_,k)=>SAVE.relics[start+k]).length;
      return `<section style="--tint:${color}"><h4>${name}<small>${n} / 6</small></h4><div>${
        entries.map(([title],k)=>{
          const i=start+k, owned=!!SAVE.relics[i];
          return `<button type="button" data-relic="${i}" class="${owned?'found':''}" aria-label="${title}　${owned?'入手済み':'未入手'}">
            ${icon(i)}<span>${owned?title:number(i)}</span></button>`;
        }).join('')}</div></section>`;
    }).join('');
    detail(S?.relicDrops?.at(-1)?.id ?? Number(Object.keys(SAVE.relics)[0]||0));
  }
  function link(node) {
    const drops=S.relicDrops, last=drops.at(-1);
    node.hidden=!last && S.mode!=='paused';
    node.textContent=last?'秘宝　'+drops.map(d=>items[d.id][0]+(d.first?'（新）':'')).join('・')+'　›':
      '秘宝図鑑　'+count()+' / 24　›';
  }
  return {init,load,apply,earned,chance,roll,show,link};
})();
