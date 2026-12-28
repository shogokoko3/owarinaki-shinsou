'use strict';
// 施設は職業共通。戦闘のレベルや所持装備と独立して保存する。
const Town = (() => {
  const buildings = [
    {id:'inn',name:'宿屋',price:300,stat:'hp',effect:'最大HP',step:5,unit:'',x:19,y:48,
      stories:['暖炉に火を入れて、旅人を迎えよう。','一階の食堂に、温かなスープの香りが戻った。','二階の客室に、洗いたてのシーツが並ぶ。','旅人のための浴場から白い湯気が立ちのぼる。','食堂に集う冒険者が、深淵の地図を持ち寄った。','満室の夜も、君のための一部屋は空けてある。']},
    // 旧セーブと街の共有データを引き継ぐため、訓練所の保存キーは smith のまま。
    {id:'smith',name:'訓練所',price:500,stat:'atk',effect:'攻撃力',step:1,unit:'%',x:22,y:79,
      stories:['がれきを片付けて、冒険者が腕を磨ける場所を取り戻そう。','木剣が並び、朝一番の鐘とともに稽古が始まった。','的の赤い輪の内側に、少しずつ矢の跡が増えてきた。','深淵から帰った冒険者が、新人に踏み込みのこつを教えている。','夜の稽古にも灯りがともり、広場まで木剣の音が響く。','かつての新人が師範になり、初めて木剣を握る子に手を添えた。']},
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
      {id:'beacon',name:'灯台',budget:280000,stat:'area',effect:'攻撃範囲',step:1,unit:'%',x:50,y:28,
        role:'灯台守',npc:'ニナ',stories:['霧の夜も船が戻れるよう、岬に明かりをともそう。',
          '灯りが見えた？　よかった。今夜から私が番をするね。','レンズを磨くとね、海の底の石畳まで見えるの。','青い灯りを二回。これは港に帰っていい合図だよ。','北の山に小さな火が見える。誰かが返事をしてる！','どんなに深く潜っても、帰り道は私が照らすよ。']},
      {id:'shipyard',name:'造船所',budget:310000,stat:'spd',effect:'移動速度',step:1,unit:'%',x:17,y:75,
        role:'船大工',npc:'ダン',stories:['水門のそばに船台を組み、大工を呼び寄せよう。',
          'おう、立派な船台だ。まずは小舟を一隻、任せとけ。','この竜骨、昔は宿屋の太い梁だったんだぜ。','風を逃がさねえ帆の縫い方を、漁師に習ったよ。','北へ渡るなら氷を割る船首がいる。鋼を打つぞ。','進水式だ！　あんたが最初の客だ、さあ乗った。']},
      {id:'garden',name:'温室',budget:363600,stat:'regen',effect:'HP再生',step:0.1,unit:'/秒',x:83,y:75,
        role:'庭師',npc:'リゼ',stories:['潮風を防ぐガラスの屋根の下で、薬草を育てよう。',
          '土を少し分けてくれる？　旅の種を植えたいの。','芽が出たわ。星の形のふた葉、初めて見るでしょう。','温室の窓に、雪山から渡ってきた蝶がとまったの。','この花の蜜を一さじ。凍えた指先も温まるわ。','金色の種がひとつ実ったの。いつか空に植えてね。']},
      {id:'portForge',name:'港の鍛冶屋',budget:100000,effect:'鍛冶',x:50,y:62,
        stories:['波止場の炉に火をともすと、分解で集めた素材で武器と防具を作れます。',
          '炉に火が戻った。鍛鉄を持ち込んで、職業に合う武器と防具を作ろう。','水車の槌が動き出した。強化石で装備を鍛えられる。',
          '海水で焼き入れた鋼が、月明かりに青く光る。','大炉の熱で、硬い鋼も思いのままに打ち延ばせる。','月凪の炉が完成した。鋼の奥に宿る星の光まで引き出せる。']}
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
  const portForge=sites.find(b=>b.id==='portForge');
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
      (active?'全職業で発動中':'全18施設をLv.5にすると発動')+'</small>'+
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
        // 旧版で港を完成済みなら、開放した地区とその先の建設記録を維持する。
        const inherited=b.id==='portForge' && old && !Object.hasOwn(old,b.id) &&
          ['beacon','shipyard','garden'].every(id=>old[id]===max);
        const n=inherited?max:old?.[b.id];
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
  const value=(b,n)=>b.id==='portForge' ? (n>1?'強化 +'+Forge.cap(n):n?'装備作成':'未復興') : '+'+Number((b.step*n).toFixed(2))+b.unit;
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
    if(!GoldWallet.canPay(fee))return 'ゴールドが足りません。';
    // 引き落としと工事を一度に保存し、失敗時はどちらも適用しない。
    const next={...SAVE,gold:GoldWallet.remaining(fee),town:{...SAVE.town,[id]:expected+1}};
    if(!writeSave(next,true))return '保存できません。ゴールドは消費していません。再読み込みしてください。';
    SAVE=next;
    return '';
  }

  let selected=buildings[0], quote=null;
  const district=()=>districts[selected.district];
  const newest=()=>districts.find(d=>!complete(d))||districts.at(-1);
  function refreshHomeSmith() {
    const lv=level(portForge),icon=$('smithIcon'),button=$('openSmith');
    if(icon.dataset.level!==String(lv)){
      icon.dataset.level=lv;
      icon.style.setProperty('--light',lv/max);
      if(typeof equipmentIcon!=='undefined')icon.innerHTML=equipmentIcon.smith(lv);
    }
    const action=lv?'Lv.'+lv+(lv===1?'　装備作成':'　作成・強化')+'・性能一覧・展示室':
      unlocked(portForge.district)?'復興する　'+gold(cost(portForge)):'星灯りの街を完成させて港へ';
    button.classList.toggle('smith-locked',!lv&&!unlocked(portForge.district));
    button.title='港の鍛冶屋　'+action;
    button.setAttribute('aria-description',button.title);
  }
  // 発展地図で見ている地区と切り離し、セーブから最新の街の姿を決める。
  function refreshIcon() {
    const d=newest(), built=opened(), current=total(d), limit=max*d.sites.length;
    const stage=blessing.active?'crown':d.map||
      (built===0?'ruins':built<buildings.length?'early':'square');
    const icon=$('townIcon');
    const progress=stage==='crown'?blessing.name:d.name+'　'+current+' / '+limit;
    $('openTown').setAttribute('aria-description',progress);
    icon.style.setProperty('--light',current/limit);
    if(icon.dataset.stage===stage)return;
    icon.dataset.stage=stage;
    const clock='art/town-icon.webp?v=clock1';
    icon.onerror=()=>{icon.onerror=null;icon.src=clock;};
    icon.src=stage==='square'?clock:'art/town-icon-'+stage+'.webp?v=growth1';
  }
  const portrait=b=>'<i class="town-face" aria-hidden="true" style="background-position:'+
    (b.portrait%3*50)+'% '+(Math.floor(b.portrait/3)*100/3)+'%"></i>';
  function progressText() {
    if(saleBonus()===20)return '星灯祭が始まり、装備の換金額が20%増えました。';
    if(saleBonus())return '噴水が復活！　装備の換金額 +10%。広場の全施設Lv.5で +20%に。';
    return '広場の全5施設を開くと噴水が復活し、装備の換金額が10%増えます。';
  }

  // 同じ構図の廃墟・再開直後・発展後を施設ごとに重ねる。全施設が次の段階に
  // 入ったら道や噴水などの共有部分も更新する。描画は既存セーブのレベルだけで決まる。
  function scenery(d,lv) {
    const phase=lv===0?'-ruins':lv<3?'-early':'';
    const version=d.map==='harbor'?'quay1':'refuge1';
    return 'art/town'+(d.map?'-'+d.map:'')+phase+'.webp?v='+version;
  }

  // 敷地の輪郭、完成時に輝く場所の座標（原画に対する%）。道や隣の建物は含めない。
  const plots={
    inn:     ['-2,16 32,16 33,34 42,44 41,51 26,52 0,51 -2,51',35,39],
    smith:   ['-2,51 30,52 38,57 47,65 46,85 -2,85',29,72],
    market:  ['54,65 65,54 87,51 102,51 102,84 55,84',81,54],
    stars:   ['69,13 102,13 102,50 86,51 63,52 60,41 69,34',89,24],
    clock:   ['33,-2 68,-2 69,33 58,41 44,41 33,33',51.5,15],
    beacon:  ['27,-2 102,-2 102,35 77,35 67,31 64,28 57,28 54,30 36,31 24,33',50,8],
    shipyard:['-2,45 16,45 24,52 34,56 41,71 37,85 -2,85',20,60],
    garden:  ['63,60 74,55 82,47 102,46 102,83 63,83 59,73',84,57],
    portForge:['24,43 35,33 44,29 55,29 61,27 65,29 63,35 73,40 74,54 63,59 44,60 25,52',50,40],
    gate:    ['-2,-2 102,-2 102,38 79,38 56,45 44,45 20,38 -2,38',50,16],
    range:   ['-2,38 25,39 44,52 44,82 -2,86',24,57],
    armory:  ['56,52 76,38 102,38 102,84 55,80',78,52],
    palace:  ['-2,-2 102,-2 102,33 77,33 68,42 54,46 46,46 32,42 23,33 -2,33',50,14],
    library: ['-2,33 23,33 34,46 39,64 44,81 -2,86',22,62],
    opera:   ['102,33 77,33 66,46 61,64 56,81 102,86',82,50],
    tree:    ['12,-2 90,-2 90,30 74,36 56,44 44,44 15,36',50,21],
    roost:   ['-2,36 16,36 40,44 40,62 45,76 -2,84',34,54],
    skyport: ['59,49 73,36 87,30 102,28 102,84 56,76 60,66',85,44]
  };
  function makePlot(b,thumb=false) {
    const [outline,x,y]=plots[b.id];
    // 背景をつなぐ縁だけをぼかす。小さな画面でも敷地の内側は鮮明に保つ。
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'+
      '<filter id="edge"><feGaussianBlur stdDeviation=".9"/></filter>'+
      '<polygon points="'+outline+'" fill="white" filter="url(#edge)"/></svg>';
    const layer=document.createElement(thumb?'em':'i');
    layer.style.setProperty('--plot','url("data:image/svg+xml,'+encodeURIComponent(svg)+'")');
    if(thumb)return layer;
    // 発光のアニメーションと敷地のマスクを分離し、縮小時も建物の輪郭を保つ。
    layer.append(document.createElement('em'));
    layer.id='site-'+b.id;
    layer.style.setProperty('--glint-x',x+'%');
    layer.style.setProperty('--glint-y',y+'%');
    layer.style.setProperty('--entrance',b.x+'% '+(b.y-4)+'%');
    layer.style.setProperty('--offset',-(b.x%7)*.6+'s');
    return layer;
  }
  // 広場の建物に、砦と同じ訓練用の的や武器棚を配置する。
  function paintPlot(el,b,lv,image) {
    el.style.backgroundImage=image?'url("'+image+'")':'none';
    if(b.id==='smith')el.dataset.practice=lv===0?'ruins':lv<3?'early':'full';
  }
  function miniPlots(d,lv,base) {
    const layers=[];
    for(const b of d.sites){
      const n=lv(b),image=scenery(d,n);
      if(image===base && b.id!=='smith')continue;
      const layer=makePlot(b,true);
      paintPlot(layer,b,n,image===base?null:image);
      layers.push(layer);
    }
    return layers;
  }

  // 施設の合計だけでは開放を判定できないため、地区ごとの完成状況を使う。
  const marks=['導きの星','三日月','双葉','錨','剣と盾','薔薇','王冠'];
  const dyes=[['深碧','#10645f'],['瑠璃','#1c4b91'],['紅蓮','#932735'],['菫','#69418f'],['琥珀','#96511b'],['黒曜','#273249']];
  const skies=['星灯り','灯籠流し','極光','粉雪','花吹雪','流星群'];
  const emblems=[
    'M24 8 27 20 39 24 28 28 24 42 20 28 9 24 21 20Z M11 11l7 5-2 2Z M37 11l-7 5 2 2Z M11 37l7-5-2-2Z M37 37l-7-5 2-2Z',
    'M27 9a15 15 0 1 0 12 20A13 13 0 0 1 27 9Z M32 12l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z',
    'M23 39Q23 29 16 28 8 26 8 15 20 16 22 26L13 20 24 32Q21 12 38 10 40 24 27 27L34 16Q25 25 26 39Z',
    'M24 8a5 5 0 1 0 .01 0M24 11a2 2 0 1 1-.01 0M22 17h4v4h8v3h-8v11q6-1 8-6l-3-1 8-4-1 9-2-2q-3 6-12 10-9-4-12-10l-2 2-1-9 8 4-3 1q2 5 8 6V24h-8v-3h8Z',
    'M24 8l14 6Q38 33 24 41 10 33 10 14Z M24 12l-10 5Q15 31 24 37 33 31 34 17Z M24 15l2 4v7h4v2h-5v5h-2v-5h-5v-2h4v-7Z',
    'M24 8q6 0 8 8 15 3 5 14 1 12-13 7-14 5-13-7-10-11 5-14 2-8 8-8M24 14l-10 7 4 11h12l4-11Z M24 18l6 4-2 7h-8l-2-7Z',
    'M10 17l8 7 6-13 6 13 8-7-4 15H14Z M14 34h20v4H14Z M24 21l-3 5 3 4 3-4Z'
  ];
  const safeName=s=>typeof s==='string'&&/^[\p{L}\p{N}ー・_-]{0,10}$/u.test(s);
  function identity(levels,style){
    // 旧版で共有された17施設のカードも、港の後の地区をずらさずに表示。
    if(levels.length===17)levels=[...levels.slice(0,8),levels.slice(5,8).every(n=>n===max)?max:0,...levels.slice(8)];
    const canEdit=levels.slice(0,5).every(Boolean);
    const rank=districts.filter(d=>d.sites.every(b=>levels[sites.indexOf(b)]===max)).length;
    const pick=(k,n)=>canEdit&&Number.isInteger(style?.[k])&&style[k]>=0&&style[k]<=n?style[k]:0;
    const result={levels,name:canEdit&&safeName(style?.name)?style.name:'',hue:pick('hue',5),mark:pick('mark',Math.min(6,2+rank)),weather:pick('weather',rank)};
    if(canEdit&&typeof Courtyard!=='undefined'&&Courtyard.valid(style?.garden,rank))result.garden=style.garden;
    return result;
  }
  const city=()=>identity(sites.map(level),SAVE.cityStyle);
  function crest(c){
    return '<svg class="city-crest" viewBox="0 0 48 54" aria-hidden="true">'+
      '<path fill="#132034" stroke="#80512e" d="M2 5 24 1 46 5 43 36 24 53 5 36Z"/>'+
      '<path fill="'+dyes[c.hue][1]+'" stroke="#ffde91" stroke-width="2" d="M4 7 24 3 44 7 41 35 24 50 7 35Z"/>'+
      '<path fill="#fff" opacity=".13" d="M5 8 24 4V48L8 34Z"/><path fill="#ffeaac" fill-rule="evenodd" d="'+emblems[c.mark]+'"/></svg>';
  }
  function decor(c){
    if(!c.levels.slice(0,5).every(Boolean))return '';
    const sky=c.weather;
    return '<section class="city-sky sky-'+sky+'" aria-hidden="true">'+(sky?Array.from({length:sky===5?7:18},(_,i)=>
      '<i style="--x:'+(i*29%101)+'%;--y:'+(i*31%93)+'%;--speed:'+(5+i%6)+'s;--wait:-'+(i*.91)+'s"></i>').join(''):'')+
      '</section><strong class="city-ribbon" style="--dye:'+dyes[c.hue][1]+'">'+crest(c)+(c.name||districts[0].name)+'</strong>';
  }
  function describe(c){
    const done=districts.filter(d=>d.sites.every(b=>c.levels[sites.indexOf(b)]===max)).length;
    const index=Math.min(done,districts.length-1);
    return {done,index,pop:c.levels.reduce((a,b)=>a+b,0),district:districts[index].name,
      names:districts.slice(0,index+1).map(d=>d.name)};
  }
  // カード上の街も、本人が実際に改修した区画だけを描く。
  function postcard(c,index=describe(c).index){
    const d=districts[index],lv=b=>c.levels[sites.indexOf(b)];
    const base=scenery(d,Math.min(...d.sites.map(lv)));
    const layers=miniPlots(d,lv,base).map(el=>el.outerHTML).join('');
    return '<section class="city-card"><section class="city-scene" style="background-image:url('+base+')">'+layers+'</section>'+decor(c)+'</section>';
  }
  // 広場の左右に一対の灯りを置く。復興や戦闘能力には影響しない。
  const lampArt='<svg aria-hidden="true" viewBox="0 0 36 76" fill="#172839" stroke="#251923" stroke-width="1.5" stroke-linejoin="round">'+
    '<ellipse cx="18" cy="71" rx="16" ry="4" fill="#071123" opacity=".6"/>'+
    '<path d="M5 71v-6l7-5 3-25h6l3 25 7 5v6Z" fill="#354356"/><path d="M14 61l3-23m-9 28h19M6 69h12" stroke="#e7b55e"/>'+
    '<path d="m10 34-3-17 11-7 11 7-3 17-8 6Z" fill="#eb8532"/><path d="m13 19 5-4 5 4-2 12-3 3-3-3Z" stroke="#ffda6e" fill="#ffffcc"/>'+
    '<path d="M3 18 14 9l4-8 4 8 11 9-15-4ZM7 33l11 3 11-3-6 8H13Z" fill="#947036"/>'+
    '<path d="M6 17 18 9l9 6M10 34l8 3 8-3M13 56h10" stroke="#ffdb86" fill="none"/></svg>';
  function lampPanel(container){
    if(!SAVE.smithy)return;
    const panel=document.createElement('section');
    panel.className='lamp-work';
    const render=()=>{
      const {lantern=0,iron,stone}=SAVE.smithy,cost=Forge.lampCost;
      const ready=!!lantern||GoldWallet.unlimited||iron>=cost.iron&&stone>=cost.stone;
      const label=lantern===1?'灯りをしまう':lantern?'街に飾る':'素材を使って作成';
      panel.innerHTML=lampArt+'<strong>星灯りの街灯</strong><small>星灯りの街に一対の灯りを飾ります。着脱無料。</small>'+
        (!lantern?'<small>必要素材　鍛鉄 '+cost.iron+' ・ 強化石 '+cost.stone+'<br>所持　'+Forge.total(SAVE.smithy)+'</small>':'')+
        '<button id="makeLamp" type="button" class="btn" '+(ready?'':'disabled')+'>'+(ready?label:'素材が足りません')+'</button>'+
        '<small role="status">'+(!ready?'武器や防具を分解して集めましょう。':'')+'</small>';
      const btn=panel.querySelector('button');
      btn.onclick=()=>{
        if(!lantern&&!btn.dataset.confirm){
          btn.dataset.confirm='1';
          btn.textContent=GoldWallet.unlimited?'作成して飾る（消費なし）':'鍛鉄 '+cost.iron+'・強化石 '+cost.stone+' を使う';
          return;
        }
        const error=Forge.lantern(lantern);
        if(error){panel.querySelector('[role=status]').textContent=error;return;}
        refresh();
        render();
        panel.querySelector('[role=status]').textContent=lantern===1?'灯りをしまいました。':'星灯りの街に灯りを飾りました。';
        for(const row of container.querySelectorAll('[data-iron]'))row.textContent='鍛鉄 '+(GoldWallet.unlimited?'∞':SAVE.smithy.iron)+' / '+row.dataset.iron;
      };
    };
    render();container.append(panel);
  }
  function decorate(){
    if(opened()<buildings.length){
      sheet('街を飾る','<p>広場の5施設をすべてLv.1以上にすると、街の名前・紋章・旗の色を選べます。地区の完成で空の演出も増えます。</p>'+
        '<p><strong>開設済み '+opened()+' / 5</strong>　残りは'+buildings.filter(b=>!level(b)).map(b=>b.name).join('、')+'です。</p>');
      lampPanel($('townSheetBody'));
      return;
    }
    const draft=city(), rank=describe(draft).done;
    const group=(key,title,options,limit)=>'<fieldset><legend>'+title+'</legend>'+options.map((label,i)=>
      '<button type="button" data-part="'+key+'" data-choice="'+i+'" aria-pressed="'+(draft[key]===i)+'" '+(i>limit?'disabled':'')+'>'+
      (key==='mark'?crest({...draft,mark:i}):key==='hue'?'<i style="background:'+dyes[i][1]+'"></i>':'')+label+
      (i>limit?'<small>'+districts[key==='mark'?i-3:i-1].name+'完成</small>':'')+'</button>').join('')+'</fieldset>';
    sheet('街を飾る','<section class="city-editor"><section id="cityPreview"></section>'+
      '<label for="cityName">街の名前　<small>10文字まで</small></label><input id="cityName" maxlength="10" autocomplete="off" placeholder="星灯りの街" value="'+draft.name+'">'+
      '<small id="cityError" role="status">自由に変更できます。費用や戦闘への影響はありません。</small>'+
      group('mark','紋章',marks,rank+2)+group('hue','旗の色',dyes.map(d=>d[0]),5)+group('weather','空の演出',skies,rank)+'</section>');
    lampPanel($('townSheetBody'));
    const editor=$('townSheetBody').querySelector('.city-editor'), input=$('cityName');
    const render=()=>{
      const value=input.value.trim(), ok=safeName(value);
      $('townPay').disabled=!ok;
      $('cityError').textContent=ok?'空欄で元の名前に戻せます。変更は何度でも無料です。':'文字・数字と「ー・_-」が使えます。';
      if(!ok)return;
      draft.name=value;
      $('cityPreview').innerHTML=postcard(draft,districts.indexOf(district()));
    };
    input.oninput=render;
    editor.onclick=e=>{
      const btn=e.target.closest('button[data-part]');
      if(!btn||btn.disabled)return;
      draft[btn.dataset.part]=Number(btn.dataset.choice);
      for(const b of btn.parentNode.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===btn));
      if(btn.dataset.part==='hue')for(const b of editor.querySelectorAll('[data-part="mark"] svg path:nth-child(2)'))b.setAttribute('fill',dyes[draft.hue][1]);
      render();
    };
    $('townPay').hidden=false;
    $('townPay').textContent='保存する';
    $('townPay').onclick=()=>{
      if(!safeName(input.value.trim()))return;
      const {levels,...cityStyle}=draft, next={...SAVE,cityStyle:{...SAVE.cityStyle,...cityStyle}};
      if(!writeSave(next,true)){$('cityError').textContent='保存できません。再読み込みしてください。';return;}
      SAVE=next;
      $('townSheet').close();
      refresh();
      $('townNews').textContent='「'+(draft.name||districts[0].name)+'」の装いを保存しました。';
    };
    render();
  }
  function refresh() {
    refreshIcon();
    refreshHomeSmith();
    if(!$('town')?.open)return;
    const b=selected,d=district(),n=level(b),fee=cost(b),done=n===max,finished=complete(d);
    const levels=d.sites.map(level);
    const base=scenery(d,Math.min(...levels));
    $('townMap').style.backgroundImage='url("'+base+'")';
    for(const place of d.sites){
      const lv=level(place),btn=$('pin-'+place.id),layer=$('site-'+place.id);
      btn.setAttribute('aria-pressed',String(b===place));
      btn.setAttribute('aria-label',place.name+(lv?' レベル'+lv+(place.npc?' '+place.npc:''):' 未開放'));
      btn.querySelector('small').textContent=lv?'Lv.'+lv:'';
      if(place.npc)btn.querySelector('i').hidden=!lv;
      layer.dataset.level=lv;
      paintPlot(layer.firstElementChild,place,lv,lv && !finished?scenery(d,lv):null);
    }
    $('townMap').classList.toggle('celebrate',finished);
    const look=city(), key=JSON.stringify(look);
    if($('townDecor').dataset.look!==key){
      $('townDecor').dataset.look=key;
      $('townDecor').innerHTML=decor(look);
      $('townDress').innerHTML=(opened()===buildings.length?crest(look):'')+'街を飾る';
    }
    $('townLamps').hidden=!!d.map||SAVE.smithy?.lantern!==1;
    $('townSpace').classList.toggle('locked',opened()<buildings.length);
    $('townPopulation').textContent='総人口 '+population()+'人';
    if(typeof Townsfolk!=='undefined')Townsfolk.populate(levels,max);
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
    const workshop=b.id==='portForge';
    $('townBonus').innerHTML=(workshop?'<span>武器・防具</span>':'<span>全職業</span>'+b.effect)+
      '<strong>'+value(b,n)+(done?'':' → '+value(b,n+1))+'</strong>';
    $('townForge').hidden=!workshop || !n;
    if(workshop)$('townForge').textContent='鍛冶・展示';
    const buy=$('townBuild');
    const short=!done && !GoldWallet.canPay(fee);
    buy.disabled=short;
    if(finished)buy.textContent=districts[b.district+1]?'次の地区へ　'+districts[b.district+1].name+' ›':'伝説の都　完成の記録 ›';
    else if(done)buy.textContent='残りの施設を選ぶ ›';
    else if(workshop && short)buy.textContent=(n?'改修':'復興')+'まで あと '+gold(fee-SAVE.gold);
    else buy.textContent=(n?'改修する':d.map&&!workshop?'開設する':'復興する')+'　'+gold(fee)+(short?'（あと '+gold(fee-SAVE.gold)+'）':'');
  }
  function focusSite(b) {
    selected=b;
    $('townNews').textContent=blessing.active?blessing.name+'　'+blessingText:'';
    refresh();
  }
  function view(plain) {
    $('townPins').hidden=plain;
    $('townDress').hidden=plain;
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
    if(typeof Townsfolk!=='undefined')Townsfolk.visit(map.dataset.district);
    map.classList.remove('celebrate');
    $('townFlare').classList.remove('shine');
    $('townPins').replaceChildren();
    for(const b of d.sites){
      const btn=document.createElement('button');
      btn.type='button';
      btn.id='pin-'+b.id;
      btn.style.left=b.x+'%';btn.style.top=b.y+'%';
      btn.innerHTML=(b.npc?portrait(b):'')+'<span>'+(b.id==='portForge'?'鍛冶屋':b.name)+'<small></small></span>';
      btn.onclick=()=>focusSite(b);
      $('townPins').append(btn);
    }
    $('townLayers').replaceChildren(...d.sites.map(b=>makePlot(b)));
    $('town').querySelector('.town-body').scrollTop=0;
    focusSite(d.sites.find(b=>!level(b))||d.sites.find(b=>level(b)<max)||d.sites[0]);
    if(complete(d) && !blessing.active)$('townNews').textContent=d.ending;
  }
  function sheet(title,html,b=null) {
    $('townPay').disabled=false;
    $('townPay').onclick=buy;
    quote=b?{id:b.id,lv:level(b)}:null;
    $('townSheetTitle').textContent=title;
    $('townSheetBody').innerHTML=html;
    $('townPay').hidden=!b;
    $('townCancel').textContent=b?'やめる':'閉じる';
    if(b)$('townPay').textContent=GoldWallet.unlimited?'工事を始める':gold(cost(b))+' を使う';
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
  function smithGoal(){
    const next=buildings.filter(b=>level(b)<max).sort((a,b)=>level(a)-level(b)||cost(a)-cost(b))[0];
    if(!next)return null;
    const lv=level(next),milestone=lv+1;
    return {next,lv,milestone,reached:buildings.filter(b=>level(b)>=milestone).length,fee:cost(next)};
  }
  function atlas() {
    const rows=districts.map((d,i)=>{
      const remaining=d.sites.reduce((sum,b)=>sum+b.fees.slice(level(b)).reduce((a,c)=>a+c,0),0);
      const target=i===0&&smithGoal();
      const status=target?'次は '+target.next.name+' Lv.'+target.milestone+'　'+gold(target.fee)+'<br>港まで残り '+gold(remaining):
        complete(d)?'完成':unlocked(i)?'残り '+gold(remaining):districts[i-1].name+'の完成で開放';
      const pic=unlocked(i)?'<i aria-hidden="true"></i>':'<i>◆</i>';
      return '<button type="button" class="town-route" data-stage="'+i+'" '+(unlocked(i)?'':'disabled ')+
        (district()===d?'aria-current="true"':'')+'>'+pic+'<span><b>'+d.title+'　'+d.name+'</b><br>'+(i===1&&unlocked(i)?'鍛冶屋 '+value(d.sites[3],level(d.sites[3]))+' ・ ':'')+status+'</span>'+
        (unlocked(i)?'›':'')+'</button>';
    });
    sheet('発展地図','<p>地区の全施設をLv.5にすると次の地区へ進めます。</p>'+rows.join('')+
      '<p>総人口 '+population()+'人　・　施設の住民 '+residents.filter(level).length+' / '+residents.length+'人</p>'+
      '<p>施設の開設・改修ごとに住民が1人増えます。</p>'+blessingPanel());
    for(const btn of $('townSheetBody').querySelectorAll('[data-stage]')){
      if(btn.disabled)continue;
      // 建物が混在する時も、発展地図には実際に復興した敷地だけを重ねる。
      const d=districts[Number(btn.dataset.stage)],pic=btn.querySelector('i');
      const base=scenery(d,Math.min(...d.sites.map(level)));
      pic.style.backgroundImage='url("'+base+'")';
      pic.append(...miniPlots(d,level,base));
      btn.onclick=()=>{
        $('townSheet').close();
        visit(d);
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
      '<p><strong>全18施設 Lv.5　総人口 '+population()+'人</strong></p><p>最初に宿屋に灯した火は、今も雲の上から見えます。発展地図から、いつでも皆に会いに行けます。</p>');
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
    }else if(GoldWallet.canPay(cost(b))){
      sheet(b.name+'　Lv.'+(n+1)+' へ',(b.id==='portForge'?
        '<p>Lv.1で武器と防具を作成できます。Lv.2から強化でき、Lv.5で最大＋8になります。</p>':
        '<p>全職業に永続効果が付きます。工事は必ず成功します。</p>')+
        (!n && b.npc?'<p>'+b.role+'の'+b.npc+'が街に加わります。</p>':'')+
        '<p><strong>'+b.effect+'　'+value(b,n)+' → '+value(b,n+1)+'</strong></p>'+
        (population()===sites.length*max-1?'<p>この改修で「'+blessing.name+'」が発動します。</p>':'')+
        '<p>'+(GoldWallet.unlimited?'開発用 ・ ゴールド消費なし':'所持金　'+GoldWallet.display()+' → '+gold(GoldWallet.remaining(cost(b))))+'</p>',b);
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
    if(!oldBonus&&saleBonus())news+=' 「街を飾る」と「マイスペース」が開放されました。';
    if(complete(d))news=d.map?d.ending:'星灯祭が開幕！　装備の換金額 +20%。港への道が開きました。';
    if(blessing.active)news=blessing.name+'　'+blessingText;
    if(complete(d))news+=' 空の演出「'+skies[selected.district+1]+'」が開放されました。';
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
    $('townLamps').innerHTML=lampArt+lampArt;
    // 物語の結末で星樹に灯る、各地区で出会った12人の灯り。
    const stars=[[23,10],[30,12],[33,5],[36,8],[41,12],[45,4],[50,9],[55,4],[59,10],[64,6],[68,14],[71,8]];
    for(let i=0;i<18;i++){
      const spark=document.createElement('i');
      spark.style.cssText='--fly-x:'+(6+i*37%88)+'%;--fly-y:'+(9+i*19%78)+'%;--rise:'+(6+i%5)+'s;--delay:-'+(i*.63)+'s';
      if(stars[i]){
        spark.style.setProperty('--branch-x',stars[i][0]+'%');
        spark.style.setProperty('--branch-y',stars[i][1]+'%');
      }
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
    $('openSmith').onclick=()=>{
      if(level(portForge))return ForgeView.open('work',selCls);
      if(unlocked(portForge.district)){
        $('town').showModal();
        visit(districts[portForge.district]);
        focusSite(portForge);
        return;
      }
      const goal='港の解放条件　星灯りの街の全5施設をLv.5にすると、月凪の港で鍛冶屋を復興できます。';
      const done=buildings.filter(b=>level(b)===max).length;
      const {next,lv,fee,milestone,reached}=smithGoal();
      const short=GoldWallet.canPay(fee)?'今すぐ着工できます':'あと '+gold(fee-SAVE.gold);
      const supply=Forge.slots.map(slot=>{
        const need=Forge.firstIron(slot),name=Forge.equipment(CLS[selCls],slot,0).name;
        return '<div>'+name+'<span data-iron="'+need+'">鍛鉄 '+(GoldWallet.unlimited?'∞':SAVE.smithy.iron)+' / '+need+'</span></div>';
      }).join('');
      sheet('港の鍛冶屋　未解放','<p>'+goal+'</p>'+
        '<section class="smith-goal"><b>'+(milestone===max?'最終目標':'途中目標')+'　Lv.'+milestone+'以上　'+reached+' / '+buildings.length+'施設</b>'+
        '<progress max="5" value="'+reached+'"></progress><strong>'+next.name+' Lv.'+(lv+1)+'　'+gold(fee)+'</strong>'+
        '<p>'+next.effect+' '+value(next,lv)+' → '+value(next,lv+1)+'<br>'+short+'</p></section>'+
        '<details><summary>'+CLS[selCls].name+'の作成準備</summary>'+supply+
        '<p>作成は鍛鉄、強化は強化石を使います。初回強化は強化石 '+Forge.stones(0)+'個です。</p></details>'+
        '<p><strong>Lv.5の施設　'+done+' / '+buildings.length+'</strong></p>'+
        buildings.map(b=>'<div>'+b.name+'<span>'+(level(b)?'Lv.'+level(b)+' / '+max:'未復興')+'</span></div>').join(''));
      $('townPay').hidden=false;
      lampPanel($('townSheetBody'));
      $('townSheetBody').querySelector('.smith-goal').after($('townSheetBody').querySelector('.lamp-work'));
      $('townPay').textContent='街の復興へ';
      $('townPay').onclick=()=>{
        $('townSheet').close();
        $('town').showModal();
        visit(districts[0]);
        focusSite(next);
        $('townNews').textContent='港の解放は全施設Lv.5　・　現在Lv.'+milestone+'以上 '+reached+'/'+buildings.length+'施設';
        $('townNews').scrollIntoView({block:'nearest'});
      };
    };
    $('closeTown').onclick=()=>$('town').close();
    $('townAtlas').onclick=atlas;
    $('townDress').onclick=decorate;
    if(typeof Courtyard==='undefined')$('townSpace').hidden=true;
    else {
      Courtyard.init();
      $('townSpace').onclick=()=>{
        if(opened()<buildings.length){
          sheet('マイスペース','<p>広場の5施設をすべてLv.1以上にすると、自分の庭に好きな建物や庭飾りを置けます。</p>'+
            '<p><strong>開設済み '+opened()+' / 5</strong>　残りは'+buildings.filter(b=>!level(b)).map(b=>b.name).join('、')+'です。</p>');
        }else Courtyard.open(city());
      };
    }
    $('townResident').onclick=dialogue;
    $('townEffects').onclick=effects;
    $('townCancel').onclick=()=>$('townSheet').close();
    $('townBuild').onclick=action;
    $('townForge').onclick=()=>ForgeView.open();
    $('townPay').onclick=buy;
  }
  return {load,apply,summary,capacity,saleBonus,population,blessing,restore,refresh,init,city,crest,postcard,describe,identity,decor};
})();
