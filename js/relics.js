'use strict';
// 秘宝は装備と独立。図鑑の所持記録から毎回効果を求め、再挑戦や重複入手で重ね掛けしない。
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
  // 通常の秘宝は入手順に1段ずつ解放する。配列の添字と図鑑番号は別。
  const rewards = [
    ['最大HP +15','hp',15], ['移動速度 +3%','spd',.03],
    ['HP再生 +0.3/秒','regen',.3], ['獲得経験値 +5%','xp',.05],
    ['攻撃力 +2%','atk',.02], ['防御 +1','armor',1],
    ['攻撃速度 +2%','aspd',.02], ['全ダメージ +5%','edge',.05],
    ['攻撃範囲 +3%','area',.03], ['会心率 +2%','crit',.02],
    ['仲間のHP・威力 +5%','bond',.05], ['最大HP +6%','plate',.06],
    ['HP再生 +0.3/秒','regen',.3], ['移動速度 +3%','spd',.03],
    ['スキル短縮 +3%','cdr',.03], ['獲得経験値 +3%','xp',.03],
    ['得意属性の倍率 +0.05','affdmg',.05], ['スキル威力 +10%','skill',.10],
    ['防御 +1','armor',1], ['攻撃速度 +3%','aspd',.03],
    ['攻撃範囲 +3%','area',.03], ['最大HP +10','hp',10],
    ['被ダメージ軽減 +2%','ward',.02], ['全ダメージ +10%','edge',.10],
    ['会心率 +2%','crit',.02], ['仲間のHP・威力 +10%','bond',.10],
    ['攻撃力 +3%','atk',.03], ['与ダメ吸収 +1%','leech',.01],
    ['得意属性の倍率 +0.05','affdmg',.05], ['精鋭・ボス特効 +8%','hunt',.08]
  ];
  // 神秘の秘宝は保存IDごとに固有の効果を持ち、収集数には含めない。
  const powers = {
    30:['全ダメージ +15%','edge',.15],
    31:['被ダメージ軽減 +8%','ward',.08],
    32:['スキル威力 +30%','skill',.30],
    33:['精鋭・ボス特効 +25%','hunt',.25],
    34:['攻撃速度 +20%','aspd',.20],
    35:['冒険ごとに1回、HP50%で復活','gateRevive',1]
  };
  const total=items.length, normalTotal=total-Object.keys(powers).length;
  // 通常の秘宝は各2口、神秘の秘宝は各1口。
  const tickets=total+normalTotal;
  function load(save) {
    const records={};
    for (let i=0;i<items.length;i++) {
      const r=save.relics?.[i];
      // wave=0 は取引で初めて手に入れた秘宝。旧版は累計すべてが手元にある。
      if (Number.isSafeInteger(r?.n) && r.n>0 && Number.isSafeInteger(r.wave) && r.wave>=0) {
        const owned=r.owned===undefined?r.n:r.owned;
        records[i]={n:r.n,wave:r.wave,owned:Number.isSafeInteger(owned)?Math.max(1,Math.min(owned,r.n)):1};
        if(r.market===true&&!r.wave)records[i].market=true;
      }
    }
    save.relics=records;
  }
  const count=()=>Object.keys(SAVE.relics).filter(id=>!powers[id]).length;
  const earned=()=>rewards.slice(0,count());
  const unlocked=()=>Object.keys(powers).filter(id=>SAVE.relics[id]);
  function add(bonus,[,key,value]) {
    bonus[key]=(bonus[key]||0)+value;
  }
  function apply(bonus) {
    for (const effect of earned()) add(bonus,effect);
    for (const id of unlocked()) add(bonus,powers[id]);
  }
  function summary() {
    const rows=earned().map(([label],i)=>(i+1)+'種　'+label);
    for(const id of unlocked())rows.push(items[id][0]+'　'+powers[id][0]);
    return rows.length?`<details class="fold"><summary>秘宝による追加効果</summary>
      <p class="train-effects">${rows.join('<br>')}</p></details>`:'';
  }
  // W1で0.001%、W100で0.00298%。無限でも上がり続け、0.00498%に近づく。
  function chance(wave) {
    const extra=Math.max(0,wave-100);
    const base=(49+Math.min(100,wave)+100*extra/(100+extra))/5e6;
    return Town.blessing.active?base*Town.blessing.relic:base;
  }
  // 敵1体の当選率に対する倍率。箱ごとに設定し、星冠の祝福はchanceで一度だけ適用する。
  const tiers=[['通常',80],['当たり',120],['大当たり',1000]];
  const chestChance=(wave,tier=0)=>chance(wave)*tiers[tier][1];
  function acquire(save,id,wave=0) {
    if(!Number.isInteger(id)||id<0||id>=total)throw new RangeError('秘宝番号が不正です');
    const r=save.relics[id];
    if(!r)save.relics[id]={n:1,wave,owned:1};
    else if(r.n<Number.MAX_SAFE_INTEGER){r.n++;r.owned++;}
    return !r;
  }
  function draw(wave, chest=false, tier=0) {
    if (Math.random()>=(chest?chestChance(wave,tier):chance(wave))) return;
    const ticket=Math.floor(Math.random()*tickets);
    return ticket<2*normalTotal?Math.floor(ticket/2):ticket-normalTotal;
  }
  function roll(wave, chest=false, tier=0) {
    const id=draw(wave,chest,tier);
    if(id===undefined)return;
    const first=acquire(SAVE,id,wave);
    const reward=first && (powers[id] || rewards[count()-1]);
    // 神秘の効果だけは初入手した冒険にも即時反映。次の冒険ではapplyから一度だけ反映。
    if (first && powers[id] && P) {
      add(P.up,powers[id]);
      recalc();
    }
    const drop={id,first,bonus:reward?.[0]};
    S.relicDrops.push(drop);
    const saved=writeSave();
    if (chest) drop.saved=saved;
    else if (notify) notify(drop,saved);
    return drop;
  }
  const group=i=>sets[Math.floor(i/6)];
  const number=i=>'No.'+String(i+1).padStart(2,'0');
  const rarity=i=>powers[i]?'神秘の秘宝':'通常の秘宝';
  function marketId(key){
    if(typeof key!=='string'||!/^r:(?:0|[1-9]\d?)$/.test(key))return null;
    const id=Number(key.slice(2));
    return id<total?id:null;
  }
  // 買う前に商品名と自分が得られる効果を確認できる。イラストは初入手まで伏せる。
  const marketName=id=>items[id][0];
  const marketEffect=id=>SAVE.relics[id]?'効果は重複しません':(powers[id]||rewards[count()])[0];
  const rate=(p,digits=7)=>Number((p*100).toFixed(digits))+'%';
  const wave=()=>P?S.floor:1;
  const bossWave=stage=>Math.ceil(stage/5)*5;
  function chestRates(stage) {
    const floor=bossWave(stage);
    const waves=floor===100?[5,100]:[floor,100].sort((a,b)=>a-b);
    const head=waves.map(f=>`<th scope="col">W${f}</th>`).join('');
    const rows=tiers.map(([label,mult],i)=>`<tr><th scope="row">${label} <span>${mult/tiers[0][1]}倍</span></th><td>${Treasure.appearance[i]}%</td>${
      waves.map(f=>`<td>${rate(chestChance(f,i),5)}</td>`).join('')}</tr>`).join('');
    return `<p>宝箱のドロップ率は通常の敵が${rate(Treasure.fieldRate(false))}、精鋭が${rate(Treasure.fieldRate(true))}、ボスが100%です。箱のWは5ウェーブごとに共通です（W1〜5ならW5）。</p>
      <p>通常の宝箱の秘宝当選率は、箱に表示されたウェーブの敵1体の${tiers[0][1]}倍です。表の倍率は通常の宝箱を基準にしています。</p>
      <table class="chest-rates" aria-label="宝箱の出現率と1箱あたりの秘宝当選率">
      <thead><tr><th scope="col" rowspan="2">宝箱</th><th scope="col" rowspan="2">出現率</th>
        <th scope="colgroup" colspan="2">秘宝の当選率</th></tr>
        <tr>${head}</tr></thead><tbody>${rows}</tbody></table>`;
  }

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
      const progress=powers[id]?'':'　'+count()+' / '+normalTotal;
      const info=bonus?(powers[id]?bonus:'次の冒険から　'+bonus):'再入手　所持 '+SAVE.relics[id].owned+' 個';
      node.innerHTML=icon(id)+`<span><small>${rarity(id)}を${first?'初':''}入手${progress}</small>
        <b>${items[id][0]}</b><small>${saved?info:'端末に保存できません'}</small></span>`;
      node.hidden=false;
      clearTimeout(timer);
      timer=setTimeout(()=>node.hidden=true,5000);
      sfx('rare',4);
    };
    $('relicRewards').ontoggle=()=>{
      if(!$('relicRewards').open)return;
      const list=$('relicEffects'), focus=list.querySelector('.next')||list.lastElementChild;
      if(focus)list.scrollTop=focus.offsetTop-(list.clientHeight-focus.offsetHeight)/2;
    };
    $('relicGrid').onclick=e=>{
      const b=e.target.closest('[data-relic]');
      if (b) detail(+b.dataset.relic);
    };
    $('relicClose').onclick=()=>$('relicViewer').close();
    $('relicPrev').onclick=()=>move(-1);
    $('relicNext').onclick=()=>move(1);
    $('relicViewer').onkeydown=e=>{
      if(e.key==='ArrowLeft')$('relicPrev').click();
      if(e.key==='ArrowRight')$('relicNext').click();
    };
  }
  function move(delta) {
    const start=powers[current]?normalTotal:0, size=start?total-normalTotal:normalTotal;
    detail(start+(current-start+delta+size)%size);
  }
  function detail(id) {
    current=id;
    const record=SAVE.relics[id], [set,color]=group(id), [name,story]=items[id];
    const viewer=$('relicViewer'), stage=wave();
    const weight=(id<normalTotal?2:1)/tickets, chestWave=bossWave(stage);
    const odds=p=>Math.round(1/(p*weight)).toLocaleString('ja-JP');
    viewer.style.setProperty('--tint',color);
    $('relicNumber').textContent=number(id)+'　'+set;
    const power=powers[id], hint=power?'この秘宝を手に入れると、固有効果がすぐに発動します。':'入手すると姿と物語が明らかになり、収集ボーナスを1段階解放します。';
    $('relicDetail').innerHTML=`<div class="relic-display">${record?icon(id):Gallery.seal}</div>
      <small>${rarity(id)}　◇　${record?'入手済み':'未入手'}</small>
      <h3 id="relicTitle">${record?name:'封印された秘宝'}</h3>
      ${power?`<strong class="relic-power">${power[0]}</strong>`:''}
      <p>${record?story:hint}</p>
      <div class="relic-record">${record?(record.wave?'初入手 W'+record.wave:record.market?'市場で初入手':'交換で初入手')+'　所持 '+record.owned+' 個　累計 '+record.n+' 個':'全ウェーブで入手可能'}</div>
      <div class="relic-chance">この秘宝が落ちる確率<br>W${stage} 敵1体　約 1 / ${odds(chance(stage))}
        ${tiers.map(([label],i)=>`<br>W${chestWave} ${label}の宝箱　約 1 / ${odds(chestChance(chestWave,i))}`).join('')}
        ${Town.blessing.active?'<br>'+Town.blessing.name+' ×'+Town.blessing.relic+' 反映済み':''}</div>`;
    $('relicIndex').textContent=power?(id+1-normalTotal)+' / '+(total-normalTotal):(id+1)+' / '+normalTotal;
    if(!viewer.open)viewer.showModal();
    viewer.scrollTop=0;
  }
  function show(mystic=false,last=null) {
    const owned=count(), next=rewards[owned];
    $('bookHeading').textContent='秘宝図鑑';
    $('relicRewards').open=false;
    $('relicRewards').hidden=mystic;
    $('relicProgress').innerHTML=mystic?
      '<p>1個目から固有効果が発動し、全職業に引き継がれます。同じ秘宝の効果は重なりません。</p>':
      `<div><strong>${owned} <small>/ ${normalTotal} 種</small></strong>
        <span>${next?'次は '+next[0]:'全30段階を解放'}</span></div>
        <progress value="${owned}" max="${normalTotal}" aria-label="通常の秘宝の収集数"></progress>`;
    $('relicEffects').innerHTML=mystic?'':rewards.map(([label],i)=>
      `<li class="${owned>i?'earned':i===owned?'next':''}"><span>${owned>i?'✓ ':i===owned?'次 ':''}${i+1}種</span>${label}</li>`).join('');
    const stage=wave();
    $('relicRate').textContent='W'+stage+'　敵1体あたり '+rate(chance(stage));
    $('relicExamples').innerHTML=chestRates(stage)+(Town.blessing.active?
      `<p>${Town.blessing.name}（${Town.blessing.relic}倍）反映済み</p>`:'');
    $('relicGrid').classList.toggle('mystic',mystic);
    $('relicGrid').innerHTML=sets.map(([name,color],j)=>{
      const start=j*6;
      if(!!powers[start]!==mystic)return '';
      const entries=items.slice(start,start+6);
      const n=entries.filter((_,k)=>SAVE.relics[start+k]).length;
      return `<section style="--tint:${color}"><h4>${name}${mystic?'':'<small>'+n+' / 6</small>'}</h4><div>${
        entries.map(([title],k)=>{
          const i=start+k, found=!!SAVE.relics[i];
          return `<button type="button" data-relic="${i}" class="${found?'found':''}" aria-haspopup="dialog">
            ${found?icon(i):Gallery.seal}<span>${found?title:number(i)}</span>
            ${mystic?`<strong class="relic-power">${powers[i][0]}</strong>`:''}
            <small>${found?'所持 '+SAVE.relics[i].owned+' 個':'未入手'}</small></button>`;
        }).join('')}</div></section>`;
    }).join('');
    if(last)detail(last.id);
  }
  function link(node) {
    const drops=S.relicDrops, last=drops.at(-1);
    node.hidden=!last && S.mode!=='paused';
    node.textContent=last?'秘宝　'+drops.map(d=>items[d.id][0]+(d.first?'（新）':'')).join('・')+'　›':
      '秘宝図鑑　通常 '+count()+' / '+normalTotal+'　›';
  }
  const label=id=>SAVE.relics[id]?items[id][0]:number(id);
  return {init,load,apply,earned,summary,chance,chestChance,draw,roll,show,link,total,normalTotal,count,acquire,label,number,icon,rarity,marketId,marketName,marketEffect};
})();
