'use strict';
// 施設は職業共通。戦闘のレベルや所持装備と独立して保存する。
const Town = (() => {
  const buildings = [
    {id:'inn',name:'宿屋',price:300,stat:'hp',effect:'最大HP',step:5,unit:'',x:19,y:48,
      stories:['暖炉に火を入れて、旅人を迎えよう。','一階の食堂に、温かなスープの香りが戻った。','二階の客室に、洗いたてのシーツが並ぶ。','旅人のための浴場から白い湯気が立ちのぼる。','食堂に集う冒険者が、深淵の地図を持ち寄った。','満室の夜も、君のための一部屋は空けてある。']},
    {id:'smith',name:'鍛冶屋',price:500,stat:'atk',effect:'攻撃力',step:1,unit:'%',x:22,y:79,
      stories:['崩れた煙突を積み直せば、もう一度、炉に火を入れられる。','火床に赤い炎が舞い、街に槌の音が響いた。','大きなふいごが、硬い鉄を真紅に染めていく。','職人のもとに、初めての弟子がやって来た。','深淵の鉱石を鍛えられる炉が完成した。','師匠と弟子の二つの槌音が、街の朝を告げる。']},
    {id:'market',name:'交易所',price:800,effect:'かばんの容量',step:1,unit:'枠',x:78,y:79,
      stories:['破れた天幕を張り替えて、行商人たちを呼び戻そう。','橋を渡る荷馬車が、新しい革のかばんを届けた。','朝市に並ぶ品が増え、露店の列が広場まで延びた。','倉庫が完成し、遠い港からの荷も預かれるようになった。','革職人が、軽くて丈夫な旅袋を縫い上げた。','深淵の縁に、王都にも負けない市が立つ。']},
    {id:'stars',name:'天文台',price:1200,stat:'skill',effect:'スキル威力',step:2,unit:'%',x:81,y:45,
      stories:['割れたレンズを磨き直し、夜空に浮かぶ古い星図を読もう。','望遠鏡の先に、航路を示す星がまたたいた。','星図に青いインクで新しい星座が描き込まれた。','回転する天蓋が、流れる星の軌跡を追う。','学者たちが、光の軌道を術式に写し取った。','今宵、街の名を冠した星座がひとつ生まれた。']},
    {id:'clock',name:'時計塔',price:1800,stat:'cdr',effect:'スキル短縮',step:1,unit:'%',x:51,y:31,
      stories:['止まった大時計に、新しい歯車をはめ込もう。','長い沈黙を破り、大時計が時を刻み始めた。','金色の文字盤が、夜道をゆく旅人を照らす。','行方知れずだった鐘守が、古い鍵を手に戻って来た。','修復した鐘の音が、谷の向こうまで響く。','すべての針が重なると、塔の頂に星の光が宿る。']}
  ];
  // 施設ごとに建設費と4回分の改修費を合わせた総額を設定する。
  // 住民の肖像は各地区につき左から3人。会話は施設レベルに連動する。
  const districts=[
    {name:'星灯りの街',title:'街の復興',sites:buildings,ending:'広場に星灯祭の灯がともり、海へ続く運河が開きました。'},
    {name:'月凪の港',title:'街の拡張',map:'harbor',ending:'出港の鐘が響き、北の雪山から城門の鍵が届きました。',sites:[
      {id:'beacon',name:'灯台',budget:280000,stat:'area',effect:'攻撃範囲',step:1,unit:'%',x:50,y:38,
        role:'灯台守',npc:'ニナ',stories:['霧の夜も船が戻れるよう、岬に明かりをともそう。',
          '灯りが見えた？　よかった。今夜から私が番をするね。','レンズを磨くとね、海の底の石畳まで見えるの。','青い灯りを二回。これは港に帰っていい合図だよ。','北の山に小さな火が見える。誰かが返事をしてる！','どんなに深く潜っても、帰り道は私が照らすよ。']},
      {id:'shipyard',name:'造船所',budget:310000,stat:'spd',effect:'移動速度',step:1,unit:'%',x:22,y:73,
        role:'船大工',npc:'ダン',stories:['水門のそばに船台を組み、大工を呼び寄せよう。',
          'おう、立派な船台だ。まずは小舟を一隻、任せとけ。','この竜骨、昔は宿屋の太い梁だったんだぜ。','風を逃がさねえ帆の縫い方を、漁師に習ったよ。','北へ渡るなら氷を割る船首がいる。鋼を打つぞ。','進水式だ！　あんたが最初の客だ、さあ乗った。']},
      {id:'garden',name:'温室',budget:363600,stat:'regen',effect:'HP再生',step:0.1,unit:'/秒',x:78,y:73,
        role:'庭師',npc:'リゼ',stories:['潮風を防ぐガラスの屋根の下で、薬草を育てよう。',
          '土を少し分けてくれる？　旅の種を植えたいの。','芽が出たわ。星の形のふた葉、初めて見るでしょう。','温室の窓に、雪山から渡ってきた蝶がとまったの。','この花の蜜を一さじ。凍えた指先も温まるわ。','金色の種がひとつ実ったの。いつか空に植えてね。']}
    ]},
    {name:'雪嶺の砦',title:'城塞都市',map:'fortress',ending:'北門が開きました。雪解けの街道の先に、王都の旗が見えます。',sites:[
      {id:'gate',name:'城門',budget:280000,stat:'ward',effect:'被ダメージ軽減',step:0.4,unit:'%',x:50,y:40,
        role:'守備隊長',npc:'ロルフ',stories:['北の街道を守るため、獅子の紋章を掲げよう。',
          '灯台の合図を見ていたぞ。今度はこちらが港を守る番だ。','門をくぐる者の名を、一人ずつこの帳面に記す。','雪崩で孤立した村に、夜のうちに食糧を届けた。','昨晩初めて、全員の名に帰還の印を押せたよ。','この門は開けておこう。帰ってくる者がいる限り。']},
      {id:'range',name:'弓場',budget:300000,stat:'crit',effect:'会心率',step:0.6,unit:'%',x:23,y:72,
        role:'弓術師範',npc:'サヤ',stories:['城壁の風を読めるよう、雪原に的を立てよう。',
          '弓を引いてみて。まずは、息を吐くことから。','雪が斜めに流れてる。狙いを指一本分だけ左へ。','的の奥の鈴が鳴った。今の感覚、忘れないで。','新入りが初めて的を射抜いた。今日はお祝いだね。','吹雪の向こうの旗が見える？　あれが王都だよ。']},
      {id:'armory',name:'防具工房',budget:320000,stat:'armor',effect:'防御',step:1,unit:'',x:77,y:73,
        role:'鎧職人',npc:'ブリナ',stories:['城壁の炉に火を入れ、雪にも強い鎧を作ろう。',
          'この炉なら大盾も入るね！　ちょっと肩幅を測らせて。','留め金を替えたよ。ほら、腕が楽に上がるだろ？','竜の鱗をまねて、薄い鋼を何枚も重ねたんだ。','きずだらけの盾は取っておくよ。皆を守った証だ。','最高の鎧だ。あとは君の体に合わせて仕上げよう。']}
    ]},
    {name:'薔薇の王都',title:'王都',map:'palace',ending:'王都の祝歌に応え、雲の上へ続く星の橋が架かりました。',sites:[
      {id:'palace',name:'王宮',budget:280000,stat:'bond',effect:'仲間のHP・威力',step:2,unit:'%',x:50,y:39,
        role:'女王',npc:'セレネ',stories:['長く閉ざされた謁見の間を、街の人々に開こう。',
          'おかえりなさい。あなたの仲間にも席を用意しました。','港からの最初の贈り物は、一輪の金色の花でした。','城門を守った人々の名を、この広間の壁に刻みましょう。','旅人と住民が同じ食卓を囲む。これが私の望んだ王都です。','星の橋を渡るあなたに、この国の旗を託します。']},
      {id:'library',name:'大図書館',budget:300000,stat:'affdmg',effect:'得意属性倍率',step:0.01,unit:'',x:23,y:72,
        role:'司書',npc:'ホルン',stories:['散逸した魔導書を集め、失われた術式を読み解こう。',
          'ほう、来客かね。返却日は次の満月で頼むよ。','古い本の余白にね、逆さまの星図があるんだ。','星図を噴水に映してごらん。橋が見えるだろう？','最後の頁が白紙だ。何百年も書き手を待っている。','さあ、羽根ペンをどうぞ。この先は君が書く物語だ。']},
      {id:'opera',name:'歌劇場',budget:320000,stat:'aspd',effect:'攻撃速度',step:1,unit:'%',x:77,y:72,
        role:'吟遊詩人',npc:'フィオ',stories:['赤い緞帳を上げ、街じゅうに音楽を響かせよう。',
          '最初の一曲は、君が宿屋に灯した小さな火の歌さ。','港の鐘の音を借りたよ。ほら、少し潮の匂いがする。','城門の兵士たちが足踏みで拍子をとってくれたんだ。','女王が口ずさんだ古い旋律を、ようやく思い出したよ。','客席の歌声が雲を割った！　さあ、最後の幕が上がる。']}
    ]},
    {name:'星冠の都',title:'伝説の都',map:'legend',ending:'星樹の枝に十二の灯がともり、星冠の都が伝説になりました。',sites:[
      {id:'tree',name:'星樹の社',budget:140000,stat:'plate',effect:'最大HP',step:1,unit:'%',x:50,y:42,
        role:'星樹の精',npc:'ルミナ',stories:['港の温室で実った金の種を、雲上の社に植えよう。',
          'あの小さな種を覚えていますか。私の声、届きましたね。','根を伸ばすと、遠い広場の噴水の音が聞こえます。','枝の間に小さな星が宿りました。あれは誰かの願い。','葉の一枚一枚に、帰りを待つ人の顔が映っています。','さあ、手を重ねて。あなたの鼓動が、この都の時を刻みます。']},
      {id:'roost',name:'銀竜の巣',budget:150000,stat:'hunt',effect:'精鋭・ボス特効',step:2,unit:'%',x:23,y:73,
        role:'銀竜',npc:'ネーヴェ',stories:['蒼い炎で古い祭壇を温め、空の守り手を迎えよう。',
          'ふわあ……。千年ぶりの客人か。少し隣へ寄るがよい。','地上の盾に我の鱗をまねたものがあるな。見事だ。','深淵の主の足音を知っておる。耳を澄ませてみよ。','雲の上からも灯台が見える。懐かしい、帰還の合図だ。','我が背に乗れ。そなたが築いた街を、共に眺めよう。']},
      {id:'skyport',name:'飛空港',budget:160000,stat:'edge',effect:'全ダメージ',step:1,unit:'%',x:77,y:73,
        role:'飛空艇長',npc:'エルド',stories:['星の風をつかむ桟橋を架け、空の航路を開こう。',
          '港のダンが帆を縫ってくれた。今度は空の旅だぞ。','時計塔の鐘に合わせて、最初の便を飛ばそう。','王都からの手紙だ。乗客名簿がもう三冊目だよ。','下を見てみな。街の明かりがひとつの星座になってる。','行き先は決まったか？　どこへ飛んでも、ここが母港だ。']}
    ]}
  ];
  const costs=[1,4,14,45,120], max=costs.length;
  const shares=[8,12,18,26,36];
  const sites=districts.flatMap((d,i)=>d.sites.map((b,j)=>{
    b.district=i;
    b.portrait=(i-1)*3+j;
    b.fees=b.budget?shares.map(p=>b.budget/100*p):costs.map(m=>b.price*m);
    return b;
  }));
  const residents=sites.filter(b=>b.npc);
  const gold=n=>n.toLocaleString('ja-JP')+' G';
  const level=b=>SAVE.town[b.id]||0;
  const cost=b=>b.fees[level(b)]||0;
  const total=d=>d.sites.reduce((sum,b)=>sum+level(b),0);
  const complete=d=>total(d)===max*d.sites.length;
  const unlocked=i=>i===0 || complete(districts[i-1]);
  const opened=()=>buildings.filter(level).length;
  const saleBonus=()=>complete(districts[0])?20:opened()===buildings.length?10:0;
  const capacity=()=>BAG_MAX+SAVE.town.market;
  // 人口と祝福は施設のレベルから求める。旧セーブも再購入や受取操作は不要。
  const population=()=>sites.reduce((sum,b)=>sum+level(b),0);
  const blessing={
    get active(){return sites.every(b=>level(b)===max);},
    name:'星冠の祝福', relic:1.5, gold:20
  };
  const blessingText='秘宝ドロップ率 '+blessing.relic+'倍　突破G +'+blessing.gold+'%';
  function blessingPanel() {
    const active=blessing.active;
    return '<section class="town-blessing'+(active?' active':'')+'">'+
      '<strong>✦　'+blessing.name+'　✦</strong><small>'+
      (active?'全職業で発動中':'全17施設をLv.5にすると発動')+'</small>'+
      '<b>通常・神秘の秘宝ドロップ率 <em>×'+blessing.relic+'</em></b>'+
      '<b>ウェーブ突破ゴールド <em>+'+blessing.gold+'%</em></b>'+
      '<small>初回ボーナスと装備換金は対象外</small></section>';
  }
  function load(save) {
    // 進行フラグを別に保存せず、直前の地区が完成している場合だけ次の施設を読み込む。
    const old=save.town;
    save.town={};
    for(const d of districts){
      for(const b of d.sites){
        const n=old?.[b.id];
        save.town[b.id]=Number.isSafeInteger(n)?Math.min(max,Math.max(0,n)):0;
      }
      if(d.sites.some(b=>save.town[b.id]<max))break;
    }
  }
  function apply(stats) {
    for(const b of sites)if(b.stat && level(b)){
      stats[b.stat]=(stats[b.stat]||0)+level(b)*b.step/(b.unit==='%'?100:1);
    }
  }
  const value=(b,n)=>'+'+Number((b.step*n).toFixed(2))+b.unit;
  function summary() {
    const active=sites.filter(level).map(b=>b.effect+' '+value(b,level(b)));
    if(!active.length)return '';
    if(saleBonus())active.push('装備換金 +'+saleBonus()+'%');
    if(blessing.active)active.unshift(blessing.name+'　'+blessingText);
    return '<details class="fold"><summary>街の復興・発展効果</summary><p class="train-effects">'+active.join(' ・ ')+'</p></details>';
  }
  function restore(id,expected) {
    const b=sites.find(x=>x.id===id);
    if(!b || !unlocked(b.district) || level(b)!==expected || expected>=max)return '施設の状態が変わりました。';
    const fee=cost(b);
    if(SAVE.gold<fee)return 'ゴールドが足りません。';
    // 引き落としと工事を一度に保存し、失敗時はどちらも適用しない。
    const next={...SAVE,gold:SAVE.gold-fee,town:{...SAVE.town,[id]:expected+1}};
    if(!writeSave(next,true))return '保存できません。ゴールドは消費していません。再読み込みしてください。';
    SAVE=next;
    return '';
  }

  let selected=buildings[0], quote=null;
  const district=()=>districts[selected.district];
  const newest=()=>districts.find(d=>!complete(d))||districts.at(-1);
  const portrait=b=>'<i class="town-face" aria-hidden="true" style="background-position:'+
    (b.portrait%3*50)+'% '+(Math.floor(b.portrait/3)*100/3)+'%"></i>';
  function progressText() {
    if(saleBonus()===20)return '星灯祭が始まり、装備の換金額が20%増えました。';
    if(saleBonus())return '噴水が復活！　装備の換金額 +10%。広場の全施設Lv.5で +20%に。';
    return '広場の全5施設を開くと噴水が復活し、装備の換金額が10%増えます。';
  }

  // 先頭は各施設の帰還者。続く通行人は改修が進むにつれて増える。
  // [歩行絵の番号, 始点x, 始点y, 終点x, 終点y] は原画に対する足元の百分率。
  const streets={
    square:[
      [0,35,52,41,53],[1,39,81,45,81],[2,55,82,61,82],[3,59,52,66,51],[4,48,44,52,48],
      [8,39,59,46,61],[6,54,61,61,59],[10,47,68,51,74],[7,46,86,48,90],[9,52,90,54,85]
    ],
    harbor:[
      [5,46,49,53,50],[2,35,70,44,69],[6,56,70,65,74],
      [8,43,57,49,56],[0,48,64,54,64],[4,11,43,22,40],[9,44,78,48,84],[10,52,83,55,78],[3,52,55,58,54]
    ],
    fortress:[
      [7,45,48,54,48],[8,38,73,45,69],[1,55,70,62,74],
      [10,38,54,43,57],[4,56,57,61,54],[2,45,80,48,84],[6,52,84,55,80],[5,48,68,51,72],[0,47,35,53,35]
    ],
    palace:[
      [10,44,46,55,46],[3,32,82,43,79],[9,57,79,67,82],
      [11,46,62,53,65],[6,36,55,41,59],[2,57,59,62,54],[8,46,73,53,75],[0,45,86,48,89],[7,52,89,56,85]
    ],
    legend:[
      [11,46,51,53,52],[10,35,77,43,70],[5,57,70,65,77],
      [3,42,57,46,59],[8,46,65,54,65],[9,54,59,58,57],[7,45,81,48,77],[6,52,77,55,81],[2,48,89,52,86]
    ]
  };
  function populate(d) {
    const street=$('townWalkers'), key=d.map||'square';
    const routes=streets[key], open=d.sites.filter(level).length;
    const extras=Math.floor((total(d)-open)*(routes.length-d.sites.length)/(d.sites.length*(max-1)));
    // 押すたびに歩行が先頭に戻らないよう、既にいる住民はそのままにする。
    if(street.dataset.place!==key){
      street.replaceChildren();
      street.dataset.place=key;
    }
    routes.forEach(([sprite,x,y,toX,toY],i)=>{
      const present=i<d.sites.length?level(d.sites[i])>0:i<d.sites.length+extras;
      const old=street.querySelector('[data-path="'+i+'"]');
      if(!present){old?.remove();return;}
      if(old)return;
      const walker=document.createElement('span'), size=5.2+y*.034;
      walker.dataset.path=i;
      const dx=(toX-x)*100/size,dy=(toY-y)*100/size;
      const cycle=5+(i%4)*.6;
      walker.style.cssText='left:'+x+'%;top:'+y+'%;width:'+size+'%;z-index:'+y+
        ';--walk:translate('+dx+'%,'+dy+'%);--cycle:'+cycle+'s;--offset:'+(-cycle*((i*7)%11)/11)+'s;'+
        '--frame:'+(sprite%3*40)+'%;--row:'+(Math.floor(sprite/3)*100/3)+'%';
      walker.innerHTML='<i></i>';
      street.append(walker);
    });
  }
  function refresh() {
    if(!$('town')?.open)return;
    const b=selected,d=district(),n=level(b),fee=cost(b),done=n===max,finished=complete(d);
    for(const place of d.sites){
      const lv=level(place),btn=$('pin-'+place.id),layer=$('site-'+place.id);
      btn.setAttribute('aria-pressed',String(b===place));
      btn.setAttribute('aria-label',place.name+(lv?' レベル'+lv+(place.npc?' '+place.npc:''):' 未開放'));
      btn.querySelector('small').textContent=lv?'Lv.'+lv:'';
      if(place.npc)btn.querySelector('i').hidden=!lv;
      layer.classList.toggle('lit',lv>0);
      layer.style.setProperty('--light',String(.84+lv*.04));
    }
    $('townMap').classList.toggle('celebrate',finished);
    $('townPopulation').textContent='総人口 '+population()+'人';
    populate(d);
    if(!d.map)$('site-fountain').classList.toggle('lit',saleBonus()>0);
    $('townTitle').textContent=d.title;
    $('townDistrict').textContent=d.name;
    $('townCount').textContent=finished?(d.map?'完成':'星灯祭 開催中'):
      (d.map?'発展度 ':'復興度 ')+total(d)+' / '+(max*d.sites.length);
    $('townProgress').max=max*d.sites.length;
    $('townProgress').value=total(d);
    $('townName').innerHTML=b.name+' <small>'+(n?'Lv.'+n:d.map?'未開放':'未復興')+'</small>';
    $('townStars').innerHTML='<b>'+'◆'.repeat(n)+'</b>'+'◇'.repeat(max-n);
    $('townStory').hidden=!!(n && b.npc);
    $('townStory').textContent=b.stories[n];
    $('townResident').hidden=!$('townStory').hidden;
    if(n && b.npc)$('townResident').innerHTML=portrait(b)+'<span><b>'+b.role+'　'+b.npc+'</b><small>会話の記録 ›</small><br>'+b.stories[n]+'</span>';
    $('townBonus').innerHTML='<span>全職業</span>'+b.effect+' <strong>'+value(b,n)+(done?'':' → '+value(b,n+1))+'</strong>';
    const buy=$('townBuild');
    buy.disabled=!done && fee>SAVE.gold;
    if(finished)buy.textContent=districts[b.district+1]?'次の地区へ　'+districts[b.district+1].name+' ›':'伝説の都　完成の記録 ›';
    else if(done)buy.textContent='残りの施設を選ぶ ›';
    else buy.textContent=(n?'改修する':d.map?'開設する':'復興する')+'　'+gold(fee)+(fee>SAVE.gold?'（あと '+gold(fee-SAVE.gold)+'）':'');
  }
  function focusSite(b) {
    selected=b;
    $('townNews').textContent=blessing.active?blessing.name+'　'+blessingText:'';
    refresh();
  }
  function view(plain) {
    $('townPins').hidden=plain;
    $('townAtlas').hidden=plain;
    $('townMap').classList.toggle('plain',plain);
    $('townView').setAttribute('aria-pressed',String(plain));
    $('townView').textContent=plain?'施設を表示':'街を見る';
  }
  function visit(d) {
    if(!unlocked(districts.indexOf(d)))return;
    view(false);
    const map=$('townMap');
    map.setAttribute('aria-label',d.name+'の施設を選ぶ');
    map.dataset.district=d.map||'square';
    map.classList.remove('celebrate');
    $('townFlare').classList.remove('shine');
    $('townPins').replaceChildren();
    for(const b of d.sites){
      const btn=document.createElement('button');
      btn.type='button';
      btn.id='pin-'+b.id;
      btn.style.left=b.x+'%';btn.style.top=b.y+'%';
      btn.innerHTML=(b.npc?portrait(b):'')+'<span>'+b.name+'<small></small></span>';
      btn.onclick=()=>focusSite(b);
      $('townPins').append(btn);
    }
    const layers=d.map?d.sites:[...d.sites,{id:'fountain'}];
    $('townLayers').innerHTML=layers.map(b=>'<i id="site-'+b.id+'"></i>').join('');
    $('town').querySelector('.town-body').scrollTop=0;
    focusSite(d.sites.find(b=>!level(b))||d.sites.find(b=>level(b)<max)||d.sites[0]);
    if(complete(d) && !blessing.active)$('townNews').textContent=d.ending;
  }
  function sheet(title,html,b=null) {
    quote=b?{id:b.id,lv:level(b)}:null;
    $('townSheetTitle').textContent=title;
    $('townSheetBody').innerHTML=html;
    $('townPay').hidden=!b;
    $('townCancel').textContent=b?'やめる':'閉じる';
    if(b)$('townPay').textContent=gold(cost(b))+' を使う';
    $('townSheet').showModal();
    $('townSheetBody').scrollTop=0;
  }
  function effects() {
    const rows=districts.filter(d=>d===district()||total(d)).map(d=>
      '<p><strong>'+d.name+'</strong></p>'+d.sites.map(b=>
        '<div><b>'+b.name+' Lv.'+level(b)+'</b><span>'+b.effect+' '+value(b,level(b))+'</span></div>').join('')).join('');
    sheet('街の効果',blessingPanel()+'<p>次の冒険から全職業に適用されます。</p>'+rows+
      '<p><strong>広場の噴水　'+opened()+' / '+buildings.length+' 施設</strong></p><p>'+progressText()+'</p>');
  }
  function atlas() {
    const rows=districts.map((d,i)=>{
      const remaining=d.sites.reduce((sum,b)=>sum+b.fees.slice(level(b)).reduce((a,c)=>a+c,0),0);
      const status=complete(d)?'完成':unlocked(i)?'残り '+gold(remaining):districts[i-1].name+'の完成で開放';
      const pic=unlocked(i)?'<i style="background-image:url(art/town'+(d.map?'-'+d.map:complete(d)?'':'-ruins')+'.webp)"></i>':'<i>◆</i>';
      return '<button type="button" class="town-route" data-stage="'+i+'" '+(unlocked(i)?'':'disabled ')+
        (district()===d?'aria-current="true"':'')+'>'+pic+'<span><b>'+d.title+'　'+d.name+'</b><br>'+status+'</span>'+
        (unlocked(i)?'›':'')+'</button>';
    });
    sheet('発展地図','<p>地区の全施設をLv.5にすると次の地区へ進めます。</p>'+rows.join('')+
      '<p>総人口 '+population()+'人　・　施設の住民 '+residents.filter(level).length+' / '+residents.length+'人</p>'+
      '<p>施設の開設・改修ごとに住民が1人増えます。</p>'+blessingPanel());
    for(const btn of $('townSheetBody').querySelectorAll('[data-stage]')){
      btn.onclick=()=>{
        $('townSheet').close();
        visit(districts[Number(btn.dataset.stage)]);
      };
    }
  }
  function dialogue() {
    const b=selected;
    if(!b.npc || !level(b))return;
    const log=b.stories.slice(1,level(b)+1).map((line,i)=>'<p><strong>Lv.'+(i+1)+'</strong>　'+line+'</p>');
    sheet(b.role+'　'+b.npc,'<section class="town-speaker">'+portrait(b)+'<b>'+district().name+'・'+b.name+'</b></section>'+log.join(''));
  }
  function finale() {
    sheet('伝説の都、完成',blessingPanel()+'<p>'+district().ending+'</p><section class="town-album">'+
      residents.map(b=>'<span>'+portrait(b)+b.npc+'</span>').join('')+'</section>'+
      '<p><strong>全17施設 Lv.5　総人口 '+population()+'人</strong></p><p>最初に宿屋に灯した火は、今も雲の上から見えます。発展地図から、いつでも皆に会いに行けます。</p>');
  }
  function action() {
    const b=selected,d=district(),n=level(b);
    if(complete(d)){
      const next=districts[b.district+1];
      if(next)visit(next);
      else finale();
    }else if(n===max){
      const remaining=d.sites.filter(site=>level(site)<max);
      focusSite(remaining.sort((a,c)=>cost(a)-cost(c))[0]);
    }else if(cost(b)<=SAVE.gold){
      sheet(b.name+'　Lv.'+(n+1)+' へ','<p>全職業に永続効果が付きます。工事は必ず成功します。</p>'+
        (!n && b.npc?'<p>'+b.role+'の'+b.npc+'が街に加わります。</p>':'')+
        '<p><strong>'+b.effect+'　'+value(b,n)+' → '+value(b,n+1)+'</strong></p>'+
        (population()===sites.length*max-1?'<p>この改修で「'+blessing.name+'」が発動します。</p>':'')+
        '<p>所持金　'+gold(SAVE.gold)+' → '+gold(SAVE.gold-cost(b))+'</p>',b);
    }
  }
  function buy() {
    if(!quote || !$('townSheet').open || !$('town').open)return;
    const {id,lv}=quote,oldBonus=saleBonus();
    quote=null;
    $('townSheet').close();
    const error=restore(id,lv);
    Training.balance();
    if(error){$('townNews').textContent=error;return;}
    const d=district();
    let news=selected.name+' Lv.'+(lv+1)+'　住民 +1人';
    if(!lv && selected.npc)news=selected.npc+'が街に加わりました。';
    if(oldBonus!==saleBonus())news=progressText();
    if(complete(d))news=d.map?d.ending:'星灯祭が開幕！　装備の換金額 +20%。港への道が開きました。';
    if(blessing.active)news=blessing.name+'　'+blessingText;
    $('townNews').textContent=news;
    $('townNews').scrollIntoView({block:'nearest'});
    const flare=$('townFlare');
    flare.style.left=selected.x+'%';
    flare.style.top=(selected.y-10)+'%';
    flare.classList.remove('shine');
    void flare.offsetWidth;
    flare.classList.add('shine');
    sfx('lvl');
    if(blessing.active)finale();
  }
  function init() {
    for(let i=0;i<18;i++){
      const spark=document.createElement('i');
      spark.style.cssText='left:'+(6+i*37%88)+'%;top:'+(9+i*19%78)+'%;--rise:'+(6+i%5)+'s;--delay:-'+(i*.63)+'s';
      $('townLights').append(spark);
    }
    $('townView').onclick=()=>{
      view(!$('townPins').hidden);
      $('town').querySelector('.town-body').scrollTop=0;
    };
    $('openTown').onclick=()=>{
      $('town').showModal();
      visit(newest());
    };
    $('closeTown').onclick=()=>$('town').close();
    $('townAtlas').onclick=atlas;
    $('townResident').onclick=dialogue;
    $('townEffects').onclick=effects;
    $('townCancel').onclick=()=>$('townSheet').close();
    $('townBuild').onclick=action;
    $('townPay').onclick=buy;
  }
  return {load,apply,summary,capacity,saleBonus,population,blessing,restore,refresh,init};
})();
