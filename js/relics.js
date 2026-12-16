'use strict';
// 秘宝は装備と独立。図鑑の所持記録から毎回効果を求め、再開や重複入手で重ね掛けしない。
const Relics = (() => {
  const sets = [
    ['燈火の祭壇','#ffab69'], ['沈んだ神殿','#6ce4ff'],
    ['星詠みの塔','#c1a0ff'], ['忘却の庭','#7ff3c3'],
    ['極光の氷原','#99caff'], ['星喰いの門','#f998c0']
  ];
  // 配列の添字は保存済みの図鑑番号に対応する。追加時は既存の並びを保つ。
  const items = [
    ['不滅の灯','最後の灯守が去って千年。迷い人の足音が近づくと、いまも炎は背を伸ばす。'],
    ['紅蓮の冠','炎の王が灰に還った夜、冠の棘にだけ赤い火が残った。'],
    ['灰の聖杯','杯の底に積もる灰を吹くと、焼け落ちた都の窓に灯りがともる。'],
    ['緋の天秤','天秤の神殿では、左右の炎にひとつずつ願いをくべたという。'],
    ['陽炎の鏡','溶岩の坑道に朝日は届かない。坑夫たちはこの鏡を東に掲げた。'],
    ['残火の鍵','扉を開くたびに尾羽がひとつ燃え尽き、夜明けにまた生え揃う。'],

    ['潮騒の貝','耳を寄せると、白骨の海峡で消息を絶った船の鐘が聞こえる。'],
    ['蒼海の雫','ひと雫の中を潮が巡る。海を失った民が最後に持ち出した宝。'],
    ['人魚の琴','弦をひとつ爪弾けば、水鏡の聖堂で眠る歌い手が続きを歌う。'],
    ['深海の瓶','封をしたまま百年も渦を巻く。底には小さな灯台が立っている。'],
    ['竜宮の扇','ひと扇ぎで波が退き、沈んだ都へ続く階段が現れる。'],
    ['海路の星','海図の果てまで来ると、針は真下の深淵を指し始める。'],

    ['月蝕の輪','月蝕の庭に落ちた月の欠片。空の月が欠けるほど輪は満ちていく。'],
    ['天球儀','星をひとつ動かすたび、星詠みの塔のどこかで扉が開く。'],
    ['刻の砂時計','砂時計の都で時が止まった日、この砂だけが逆さに流れ始めた。'],
    ['宵の魔導書','忘却の書庫から逃げ出した一冊。閉じるたびに最後の一行が変わる。'],
    ['彗星の羽','夜空を渡る鳥が落とした羽。書いた文字は星座になって浮かび上がる。'],
    ['星屑の鈴','一度鳴らすと、はるか昔に消えた星から返事が届く。'],

    ['世界樹の種','根は石の回廊を越え、まだ誰も踏み入れたことのない空に届く。'],
    ['妖精の蝶','触れると翅の模様が変わる。忘れていた故郷の地図を描くこともある。'],
    ['常春の花','凍りついた庭で一輪だけ咲く花。雪をかぶると春の雨の香りがする。'],
    ['苔むす仮面','森の番人が残した狐の面。雨の夜には、耳の苔から小さな芽が出る。'],
    ['茨の腕輪','城を覆い尽くした茨の先端。棘のひとつひとつに騎士の名が刻まれている。'],
    ['永眠の蓮','花の奥で眠る精霊が寝返りを打つと、翠毒の沼沢に淡い光が走る。'],

    ['氷竜の卵','氷の奥で小さな竜が身を丸めている。殻を通して、かすかな鼓動が伝わる。'],
    ['霜巨人の角笛','氷原に伏した巨人の角。吹雪が吹き込むと遠くの山々が声をそろえる。'],
    ['白梟の胸飾り','極夜を渡った斥候の記章。夜道でだけ、宝石の瞳が帰り道を照らす。'],
    ['六花の結晶','氷の洞に千年に一度だけ降る雪。六本の枝に異なる冬の景色を宿す。'],
    ['雪中の王城','球の中では今日も戴冠式が続く。振ると雪が舞い、城門が静かに開く。'],
    ['極光の織布','夜空を流れる光を織った薄絹。風のない深淵でも、北を向いて揺れ続ける。'],

    ['砕けた凶星','星喰いの門が呑み損ねた星の核。離れた欠片が互いを追って回り続ける。'],
    ['封星の石板','黒鉄の牢獄で鎖につながれていた石板。渦の中心には底知れぬ夜がある。'],
    ['夜鴉の眼','門の向こうを見た鴉の亡骸。紅い眼にはまだ、あの日の光が映っている。'],
    ['獣王の錠','封印を解いた者の名を覚える錠。名を呼ぶたび、獣の牙が一本ずつ開く。'],
    ['虚空の懐中時計','文字盤の星々は一秒ごとに渦へ消える。最後の星が落ちる時を誰も知らない。'],
    ['深淵の星門','掌に収まるほど小さな門。その奥に、冒険の始まりに見た灯りが揺れている。']
  ];
  const total=items.length, mythStart=total-6;
  // 通常の秘宝は各2口、最後の6種は各1口。どのウェーブでも同じ全種から選ぶ。
  const tickets=total+mythStart;
  const rewards = [
    [1,'最大HP +15','hp',15], [4,'獲得経験値 +5%','xp',.05],
    [8,'全ダメージ +5%','edge',.05], [12,'最大HP +6%','plate',.06],
    [18,'スキル威力 +10%','skill',.10], [24,'全ダメージ +10%','edge',.10],
    [30,'精鋭・ボス特効 +8%','hunt',.08], [36,'全ダメージ +10%','edge',.10]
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
  // W1で0.001%、W100で0.00298%。無限でも上がり続け、0.00498%に近づく。
  function chance(wave) {
    const extra=Math.max(0,wave-100);
    return (49+Math.min(100,wave)+100*extra/(100+extra))/5e6;
  }
  function roll(wave) {
    if (Math.random()>=chance(wave)) return;
    const ticket=Math.floor(Math.random()*tickets);
    const id=ticket<2*mythStart?Math.floor(ticket/2):ticket-mythStart;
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
  const rarity=i=>i>=mythStart?'神話秘宝':'秘宝';
  const rate=p=>(p*100).toFixed(7).replace(/0+$/,'')+'%';
  const wave=()=>P?S.floor:Journey.highest(selCls);

  // 3列×4段の原画。絵の中心に合わせて350px四方を切り出す。
  const sheets=[
    ['altar',[190,540,898],[176,530,874,1222]],
    ['stars',[178,540,904],[180,536,891,1251]],
    ['gate',[189,540,899],[180,533,875,1219]]
  ];
  function icon(i) {
    const [sheet,xs,ys]=sheets[Math.floor(i/12)];
    const x=xs[i%3]-175, y=ys[Math.floor(i%12/3)]-175;
    return `<svg class="relic-art" viewBox="${x} ${y} 350 350" aria-hidden="true">
      <image href="art/relics-${sheet}.webp" width="1086" height="1448"/></svg>`;
  }

  let notify,timer,current=0;
  function init() {
    notify=({id,first,bonus},saved)=>{
      const node=$('relicNotice');
      node.style.setProperty('--tint',group(id)[1]);
      node.innerHTML=icon(id)+`<span><small>${rarity(id)}を${first?'初':''}入手　${count()} / ${total}</small>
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
    $('relicClose').onclick=()=>$('relicViewer').close();
    $('relicPrev').onclick=()=>detail((current+total-1)%total);
    $('relicNext').onclick=()=>detail((current+1)%total);
    $('relicViewer').onkeydown=e=>{
      if(e.key==='ArrowLeft')$('relicPrev').click();
      if(e.key==='ArrowRight')$('relicNext').click();
    };
  }
  function detail(id) {
    current=id;
    const record=SAVE.relics[id], [set,color]=group(id), [name,story]=items[id];
    const viewer=$('relicViewer'), stage=wave();
    const perItem=chance(stage)*(id<mythStart?2:1)/tickets;
    viewer.style.setProperty('--tint',color);
    $('relicNumber').textContent=number(id)+'　'+set;
    $('relicDetail').innerHTML=`<div class="relic-display">${icon(id)}</div>
      <small>${rarity(id)}　◇　${record?'入手済み':'未入手'}</small>
      <h3 id="relicTitle">${name}</h3>
      <p>${story}</p>
      <div class="relic-record">${record?'初入手 W'+record.wave+'　累計 '+record.n+' 個':'全ウェーブで入手可能'}</div>
      <div class="relic-chance">W${stage} でこの秘宝が落ちる確率<br>敵1体につき約 1 / ${Math.round(1/perItem).toLocaleString('ja-JP')}</div>`;
    $('relicIndex').textContent=(id+1)+' / '+total;
    if(!viewer.open)viewer.showModal();
    viewer.scrollTop=0;
  }
  function show(inspectLast=false) {
    const owned=count(), next=rewards.find(([n])=>n>owned);
    $('bookHeading').textContent='秘宝図鑑';
    $('relicProgress').innerHTML=`<div><strong>${owned} <small>/ ${total} 種</small></strong>
      <span>${next?'あと '+(next[0]-owned)+' 種で '+next[1]:'全種収集 ・ 全効果を解放'}</span></div>
      <progress value="${owned}" max="${total}" aria-label="秘宝の収集数"></progress>`;
    $('relicEffects').innerHTML=rewards.map(([n,e])=>
      `<li class="${owned>=n?'earned':''}"><span>${owned>=n?'✓ ':''}${n}種</span>${e}</li>`).join('');
    const stage=wave();
    $('relicRate').textContent='W'+stage+'　敵1体あたり '+rate(chance(stage));
    $('relicGrid').innerHTML=sets.map(([name,color],j)=>{
      const start=j*6, entries=items.slice(start,start+6);
      const n=entries.filter((_,k)=>SAVE.relics[start+k]).length;
      return `<section style="--tint:${color}"><h4>${name}${start>=mythStart?' <em>神話</em>':''}<small>${n} / 6</small></h4><div>${
        entries.map(([title],k)=>{
          const i=start+k, found=!!SAVE.relics[i];
          return `<button type="button" data-relic="${i}" class="${found?'found':''}" aria-haspopup="dialog" aria-label="${title}　${found?'入手済み':'未入手'}">
            ${icon(i)}<span>${title}</span><small>${found?'✓ 入手済み':'未入手'}</small></button>`;
        }).join('')}</div></section>`;
    }).join('');
    const last=S.relicDrops.at(-1);
    if(inspectLast && last)detail(last.id);
  }
  function link(node) {
    const drops=S.relicDrops, last=drops.at(-1);
    node.hidden=!last && S.mode!=='paused';
    node.textContent=last?'秘宝　'+drops.map(d=>items[d.id][0]+(d.first?'（新）':'')).join('・')+'　›':
      '秘宝図鑑　'+count()+' / '+total+'　›';
  }
  return {init,load,apply,earned,chance,roll,show,link,total,mythStart};
})();
