'use strict';
// 装備と共通のレア度。称号名と枠はゲーム内で定義した組み合わせだけを表示する。
function honorFrame({name,rarity}){
  const label=RARITY[rarity].name+'　'+name;
  return '<b class="honor-plate" role="img" data-rarity="'+rarity+'" title="'+label+'" aria-label="'+label+'">'+
    '<i'+(name.length>=8?' class="honor-long"':'')+' style="--letters:'+name.length+'">'+name+'</i></b>';
}

// レア度と所持状態を区別する。図鑑と称号選択のどちらでも同じ目印を使う。
const honorMark=(()=>{
  const symbols={
    owned:['獲得済み','<circle cx="10" cy="10" r="8"/><path d="m6 10 3 3 5-6"/>'],
    locked:['未獲得','<rect x="3.5" y="8" width="13" height="10" rx="2"/><path d="M6 8V6a4 4 0 0 1 8 0v2M10 12v2"/>'],
    equipped:['装着中','<path d="M2 5 6 9 10 3 14 9 18 5 16 14H4ZM5 17H15"/>'],
    preview:['選択中','<path d="M10 2 18 10 10 18 2 10ZM8 10h4M10 8v4"/>']
  };
  return state=>{
    const [label,path]=symbols[state];
    return '<span class="honor-mark" data-state="'+state+'"><svg viewBox="0 0 20 20" aria-hidden="true">'+path+'</svg>'+label+'</span>';
  };
})();

// 魔物図鑑の累計を唯一の獲得記録とする。先頭の番号は公開プロフィールで使う固定ID。
const HuntTitles=(()=>{
  const species=new Map(), all=[];
  function add(kind,goals,rows){
    for(const [base,key,...names] of rows){
      const monster=(BOSS_BY_ID[key]||ENEMIES[key]).name;
      const start=BOSS_BY_ID[key]?2:1;
      const titles=names.map((name,i)=>({id:base+i,key,monster,name,rarity:start+i,need:goals[i],group:'魔物討伐'}));
      species.set(key,{kind,monster,titles});
      all.push(...titles);
    }
  }
  add('通常の魔物',[100,1000,10000],[
    [200,'slime','スライム狩り','翠玉の採り手','千変万化の雫'],
    [203,'bat','蝙蝠狩り','夜翼の追跡者','常夜の空を征す者'],
    [206,'goblin','ゴブリン狩り','略奪団の天敵','緑の軍勢を退けし者'],
    [209,'skeleton','骨砕き','白骨の掃討者','不死の行軍を断つ者'],
    [212,'wisp','鬼火消し','宵の火守','魂の灯を導く者'],
    [215,'ghost','亡霊狩り','迷える魂の送り人','黄泉路の渡し守'],
    [218,'orc','オーク狩り','剛腕殺し','戦場を制す剛傑'],
    [221,'darkmage','術師狩り','呪文封じ','禁呪を葬る者'],
    [224,'golem','石割り','巨岩の粉砕者','大地を揺らす拳'],
    [227,'fiend','悪魔祓い','魔族の天敵','魔界を震わす者']
  ]);
  add('取り巻き',[5,25,100],[
    [230,'reefdrake','幼竜狩り','潮牙を折る者','荒波を鎮めし者'],
    [233,'emberwing','焔羽の射手','火の鳥を追う者','紅蓮を纏う翼'],
    [236,'starsentry','星槍崩し','近衛隊の宿敵','星の陣を穿つ者']
  ]);
  add('ボス',[1,10,50],[
    [239,'skelking','骸骨王討ち','墓所の解放者','死王の冠を砕く者'],
    [242,'slimequeen','女王の天敵','沼地の征服者','翠の王冠を継ぐ者'],
    [245,'goblinking','頭目狩り','山砦の破壊者','略奪の世を終えし者'],
    [248,'flamebeast','火獣討ち','業火の踏破者','獄炎を喰らう者'],
    [251,'colossus','巨人殺し','岩窟の覇者','山脈を割る者'],
    [254,'frostwyrm','氷竜狩り','氷晶の砕き手','永久凍土の竜殺し'],
    [257,'abysseye','魔眼封じ','深淵を見返す者','闇を見通す瞳'],
    [260,'thunderbird','雷鳥狩り','雷雲の切り手','天を翔ける雷光'],
    [263,'deathknight','首なし卿の宿敵','亡き騎士の弔い手','黒き誓いを解く者'],
    [266,'demonlord','魔公討ち','魔城を落とす者','魔界の簒奪者'],
    [269,'hydra','大蛇狩り','毒沼の浄化者','尽きぬ首を断つ者'],
    [272,'fallen','堕天使討ち','失楽の翼','天の裁きを超えし者'],
    [275,'warden5','千瞳封じ','封印を解く者','千の視線を逃れし者'],
    [278,'warden6','毒牙折り','翠毒の踏破者','毒をも喰らう者'],
    [281,'warden7','巨像崩し','砂都の解放者','時の砂を操る者'],
    [284,'warden8','獅子狩り','祭火を鎮める者','紅蓮の獅子心'],
    [287,'warden9','水竜討ち','鏡界の旅人','水鏡を渡る者'],
    [290,'warden10','禁書の読み手','司祭の秘密を知る者','忘却に抗う者'],
    [293,'warden11','紫電の追手','尖塔の征服者','稲妻より速き翼'],
    [296,'warden12','看守討ち','黒鉄の鎖を断つ者','自由の旗手'],
    [299,'warden13','女帝の挑戦者','月蝕を晴らす者','月光の戴冠者'],
    [302,'warden14','亡者の船乗り','骨刃の好敵手','白骨海峡の覇者'],
    [305,'warden15','将軍討ち','戦灰を払う者','終戦の使者'],
    [308,'warden16','古竜狩り','七彩の竜鱗','極光を纏う者'],
    [311,'warden17','星門の番人','星喰いの天敵','星空を取り戻す者'],
    [314,'warden18','審判を退けし者','天秤の傾きを正す者','運命を量る者'],
    [317,'warden19','皇帝殺し','虚無を斬る者','空位の王座を継ぐ者'],
    [320,'warden20','深淵の主を討つ者','終焉の星を巡る者','輪廻を断ち切る者']
  ]);
  add('深淵の守護者',[1,3,10],[
    [323,'tidewyrm','海竜討ち','逆巻く潮の征服者','大海を従える者'],
    [326,'pyrebird','不死鳥狩り','灰から蘇る者','不滅の焔を継ぐ者'],
    [329,'starregent','砕星王の宿敵','星断ちの剣聖','砕けた星の継承者']
  ]);
  return {species,all};
})();

// Preview state never changes the player's evolution or their saved record.
const Gallery = (() => {
  const seal='<svg class="sealed-art" viewBox="0 0 100 100" aria-hidden="true"><use href="#sealedMark"/></svg>';
  const monsters=[...Object.keys(ENEMIES), ...BOSSES.map(b=>b.id)];
  const seenCount=()=>monsters.filter(id=>SAVE.bestiary[id]!=null).length;
  // 各シートは上段左から4列×2段。段階の間も進み具合に応じて光を強める。
  function homeIcon(id,label,value,steps) {
    const icon=$(id), button=icon.parentElement;
    const rank=steps.filter(n=>value>=n).length;
    const start=steps[rank-1]||0, next=steps[rank];
    const fraction=next?(value-start)/(next-start):0;
    icon.dataset.rank=rank+1;
    icon.style.backgroundPosition=(rank%4*100/3)+'% '+(rank<4?0:100)+'%';
    icon.style.setProperty('--light',(rank+fraction)/steps.length);
    button.title=label+' '+value+' / '+steps.at(-1)+(next?'　次の姿まであと'+(next-value):'　最終段階');
    button.setAttribute('aria-description',button.title);
  }
  function refreshHomeIcons() {
    const {level,max}=Training.progress();
    homeIcon('trainingIcon','育成の合計レベル',level,[1,10,30,100,300,700,max]);
    homeIcon('bestiaryIcon','遭遇した魔物の種類',seenCount(),[1,5,10,16,24,32,monsters.length]);
    homeIcon('relicsIcon','通常の秘宝の種類',Relics.count(),[1,3,6,12,18,24,Relics.normalTotal]);
  }
  // 守護者の強さを表す tier と、図鑑の出現条件は別。取り巻きも守護者と同じ戦闘に出現。
  const isGuardianFight=d=>d.guardian!=null || d.escort!=null;
  function firstWave(id) {
    const boss=BOSS_BY_ID[id], d=boss||ENEMIES[id];
    if(isGuardianFight(d))return Abyss.guardianWave(Abyss.clueStart);
    return boss ? (boss.tier+1)*5 : d.from;
  }
  const waveHint=id=>(isGuardianFight(BOSS_BY_ID[id]||ENEMIES[id])?'無限編・深淵の門 ':'')+'ウェーブ '+firstWave(id)+' 〜';
  const patterns={...Descent.fields,summon:'召喚',charge:'突進',trail:'火走り',ring:'全方位弾',spiral:'渦巻き弾',fan:'扇状弾',meteor:'落下攻撃',nova:'衝撃波',lines:'光線',leap:'跳躍',blink:'瞬間移動',wall:'弾の壁'};
  let path=0, stage=1, monster='skelking', lastPaint=-1, actionAt=-5;
  let paths=[], bookIcons=[], iconsReady=false;
  function init(){
    $('openBook').onclick=$('selectBook').onclick=$('beastsTab').onclick=()=>openBook('beasts');
    $('relicsTab').onclick=()=>openBook('relics');
    $('mysticTab').onclick=()=>openBook('mystic');
    for(const b of document.querySelectorAll('[data-relic-book]'))b.onclick=()=>{
      const last=(b.id==='pauseRelics'||b.id==='overRelics') && S.relicDrops.at(-1);
      openBook(last && last.id>=Relics.normalTotal?'mystic':'relics',last);
    };
    $('closeBook').onclick=()=>$('book').close();
    $('bookGrid').onclick=e=>{
      const b=e.target.closest('[data-monster]');
      if(b) { showMonster(b.dataset.monster); $('book').scrollTop=0; }
    };
    $('profileTabs').onclick=e=>{
      const tab=e.target.closest('[data-page]');
      if(tab)page(tab.dataset.page);
    };
    $('classDetail').onclick=e=>{
      const b=e.target.closest('[data-path],[data-stage],[data-pose]');
      if(!b)return;
      if(b.dataset.path!=null) path=+b.dataset.path;
      if(b.dataset.stage!=null) {
        stage=+b.dataset.stage;
      }
      if(b.dataset.pose!=null)actionAt=performance.now()/1000+.15;
      sync();
    };
  }
  let currentPage='overview';
  function page(name) {
    currentPage=name;
    for(const tab of $('profileTabs').children)tab.setAttribute('aria-pressed',tab.dataset.page===name);
    for(const part of $('classDetail').querySelectorAll('[data-pages]'))part.hidden=!part.dataset.pages.split(' ').includes(name);
    $('classDetail').dataset.view=name;
    const scroller=$('selectScroll'), col=$('classDetail').parentElement;
    const above=scroller.getBoundingClientRect().top-col.getBoundingClientRect().top;
    if(above>0)scroller.scrollTop-=above;
    sync();
  }
  function panel(c) {
    return `<section class="wardrobe" data-pages="overview evolution">
      <div class="spotlight">
        <button type="button" data-pose aria-label="攻撃モーションを再生">
          <canvas id="detailHero" width="320" height="320"></canvas>${seal}<small>動きを見る</small>
        </button>
        <div class="jobinfo">
          <p class="role" id="formStatus"></p><h3 id="formName"></h3>
          <p class="affline" id="formAff"></p><p id="formDesc"></p>
        </div>
      </div>
      <div data-pages="evolution" hidden>
        <h4>進化ルートを比較</h4>
        <div class="branches">${EVOS[c.id].map((ev,i)=>
          `<button type="button" data-path="${i}" style="--tint:${Art.accent(c.id,ev)}">
          <canvas width="192" height="192"></canvas>${seal}<span></span></button>`).join('')}</div>
        <div class="stages">${EVO_LVS.map((lv,i)=>`<button type="button" data-stage="${i+1}">Lv.${lv}</button>`).join('')}</div>
        <p class="evo-help">Lv.10までの強化とサブ武器で進化先が決まります。各ルートで到達した段階まで、姿と動きが解放されます。</p>
        <details class="fold"><summary>進化の条件と特性</summary><div id="pathDetails"></div></details>
      </div>
    </section>`;
  }
  function setPortrait(canvas,locked) {
    // ロック中は描画自体を止める。選択切替直後も前の姿を残さない。
    canvas.parentElement.classList.toggle('sealed',locked);
    canvas.hidden=locked;
    canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
  }
  function sync(){
    const c=CLS[selCls], ev=currentPage==='evolution'?EVOS[c.id][path]:null;
    $('formName').textContent=ev?evoName(ev,stage):c.name;
    $('formName').style.color=ev?ev.look.aura:'#ffedca';
    $('formAff').innerHTML=[...c.aff,...(ev?.gain?[ev.dt]:[])].map(badgeName).join('');
    $('formDesc').textContent=ev?ev.desc:c.desc;
    const locked=!!ev && evoGot(c.id,ev.id)<stage;
    $('formStatus').textContent=ev?'進化 '+EVO_ROMAN[stage]+' ・ '+(locked?'未到達':'到達済み'):c.role+'　熟練 Lv.'+masteryLevel(c.id).lv;
    const hero=$('detailHero'), pose=hero.parentElement;
    setPortrait(hero,locked);
    pose.disabled=locked;
    pose.querySelector('small').textContent=locked?'Lv.'+EVO_LVS[stage-1]+'で解放':'動きを見る';
    pose.setAttribute('aria-label',locked?'このルートのLv.'+EVO_LVS[stage-1]+'で姿を解放':'攻撃モーションを再生');
    paths.forEach((canvas,i)=>{
      const branch=EVOS[c.id][i], hidden=evoGot(c.id,branch.id)<stage;
      const button=canvas.parentElement;
      setPortrait(canvas,hidden);
      button.setAttribute('aria-pressed',i===path);
      button.querySelector('span').textContent=evoName(branch,stage);
      button.setAttribute('aria-label',evoName(branch,stage)+(hidden?' 未到達':' 到達済み'));
    });
    for(const b of $('classDetail').querySelectorAll('[data-stage]')){
      const n=+b.dataset.stage, got=ev && n<=evoGot(c.id,ev.id);
      b.setAttribute('aria-pressed',n===stage);
      b.classList.toggle('reached',!!got);
      b.setAttribute('aria-label',b.textContent+(got?' 到達済み':' 未到達'));
    }
    if(ev && $('pathDetails').dataset.path!==String(path)) {
      $('pathDetails').dataset.path=String(path);
      $('pathDetails').innerHTML=evoCardHtml(c,ev,path);
    }
    lastPaint=-1;
  }
  function select(reset){
    if(reset){path=0;stage=1;}
    actionAt=-5;
    Art.prepare(selCls);
    paths=[...$('classDetail').querySelectorAll('.branches canvas')];
    page(reset?'overview':currentPage);
  }
  function openBook(tab,last=null){
    const relics=tab!=='beasts';
    for (const id of ['beasts','relics','mystic'])$(id+'Tab').setAttribute('aria-pressed',id===tab);
    $('bookPage').hidden=$('bookGrid').hidden=relics;
    $('relicPage').hidden=!relics;
    if(!$('book').open)$('book').showModal();
    $('book').scrollTop=0;
    if(relics){Relics.show(tab==='mystic',last);return;}
    Art.sheet('bosses'); Art.sheet('bosses-strike'); Art.sheet('motionF');
    // 遭遇が増えた場合も、次に図鑑を開いた時点で一覧を更新する。
    $('bookGrid').innerHTML=monsters.map(id=>{
      const d=BOSS_BY_ID[id]||ENEMIES[id], known=SAVE.bestiary[id]!=null;
      return `<button type="button" data-monster="${id}" style="--tint:${known?d.c:'#a4b5cb'}">${known?'<canvas width="160" height="160"></canvas>':seal}<span>${known?d.name:(isGuardianFight(d)?'特殊 ':'')+'W'+firstWave(id)+'〜'}</span></button>`;
    }).join('');
    bookIcons=[...$('bookGrid').querySelectorAll('canvas')];
    iconsReady=false;
    const seen=seenCount();
    const beaten=monsters.filter(id=>SAVE.bestiary[id]>0).length;
    $('bookHeading').innerHTML='魔物図鑑 <small>遭遇 '+seen+'種　撃破 '+beaten+' / '+monsters.length+'種</small>';
    for(const b of $('bookGrid').children) {
      const id=b.dataset.monster, n=SAVE.bestiary[id];
      b.dataset.record=n?'✓':n===0?'◆':'';
      b.setAttribute('aria-label',n==null?'未遭遇　'+waveHint(id):(BOSS_BY_ID[id]||ENEMIES[id]).name+' '+(n?n+'体撃破':'遭遇済み'));
    }
    showMonster(SAVE.bestiary[monster]!=null?monster:monsters.find(id=>SAVE.bestiary[id]!=null)||monsters[0]);
  }
  function huntPanel(id,count){
    const {titles}=HuntTitles.species.get(id);
    const next=titles.find(t=>count<t.need);
    const canEquip=typeof Ranking!=='undefined'&&!$('openRanking').hidden&&
      (!$('home').hidden||!$('select').hidden)&&count>=titles[0].need;
    const equip=SAVE.social?'<button type="button" id="wearHunt">この魔物の称号を選ぶ　›</button>':
      '<p>ランキングで冒険者名を登録すると称号を装着できます。</p>';
    const fmt=n=>n.toLocaleString('ja-JP');
    return '<section class="hunt-panel"><div><b>討伐称号</b><span>'+
      (next?'次の称号まで あと'+fmt(next.need-count)+'体':'全称号を獲得')+'</span></div>'+
      '<ol>'+titles.map(t=>'<li class="'+(count>=t.need?'earned':t===next?'next':'')+'">'+
        honorFrame(t)+'<span class="hunt-goal">'+honorMark(count>=t.need?'owned':'locked')+fmt(t.need)+'体</span></li>').join('')+'</ol>'+
      (canEquip?equip:'')+'</section>';
  }
  function showMonster(id) {
    monster=id;
    const boss=BOSS_BY_ID[id], d=boss||ENEMIES[id], count=SAVE.bestiary[id];
    $('bookPage').innerHTML=count==null?`${seal}<div>
      <p class="role">${boss?'ボス':d.escort!=null?'取り巻き':'通常敵'}　/　${waveHint(id)}</p>
      <h3>未遭遇</h3><p>初めて遭遇すると、姿と能力が図鑑に記録されます。</p></div>`:`<canvas id="largeBeast" width="300" height="300"></canvas>
      <div><p class="role">${boss?'ボス ・ '+d.title:d.escort!=null?'取り巻き':'通常敵'}　/　${waveHint(id)}</p>
      <h3 style="color:${d.c}">${d.name} <small>${count?'✓ '+count.toLocaleString('ja-JP')+'体撃破':'◆ 遭遇済み'}</small></h3>
      ${d.guardian!=null?'<p>「'+Abyss.key(d.guardian)+'」所持時に出現</p>':''}
      ${d.escort!=null?'<p>'+Abyss.guardians[d.escort].name+'の固有技ごとに2体出現。守護者が怒ると5体増え、取り巻きも移動と攻撃が速くなる。</p>':''}
      <p>${boss?[...new Set(d.pat)].map(k=>k==='hunt'?d.skill:patterns[k]).join(' ・ '):d.skill||(d.ranged?'遠距離攻撃':'接触攻撃')}　<span class="base-xp">基本経験値 ${d.xp}</span></p>
      <p>弱点　${d.weak.map(badgeName).join('')}</p><p>耐性　${d.resist.map(badgeName).join('')||'なし'}</p></div>`+huntPanel(id,count);
    if($('wearHunt'))$('wearHunt').onclick=()=>Ranking.openHunt(id);
    for(const b of $('bookGrid').children)b.setAttribute('aria-pressed',b.dataset.monster===id);
  }
  function draw(t){
    if(t-lastPaint<1/24&&t>=lastPaint)return;
    lastPaint=t;
    if($('book').open){
      if(!$('relicPage').hidden)return;
      if(Art.reduced.matches)t=0;
      if ($('largeBeast')) Art.beast($('largeBeast'),monster,t);
      if (!iconsReady) {
        bookIcons.forEach(cv=>Art.beast(cv,cv.parentElement.dataset.monster,0));
        iconsReady=!!(Art.sheet('foes') && Art.sheet('bosses') && Art.sheet('motionF') &&
          (!Abyss.guardians.some(b=>SAVE.bestiary[b.id]!=null)||Art.sheet('guardians')) &&
          (!Abyss.escorts.some(b=>SAVE.bestiary[b.id]!=null)||Art.sheet('escorts')));
      }
    } else if(!$('home').hidden){
      Art.portrait($('homeHero'),selCls,t);
    } else if(!$('select').hidden){
      if(Art.reduced.matches)t=0;
      const c=CLS[selCls], list=EVOS[c.id];
      const preview=currentPage==='evolution';
      if((preview||currentPage==='overview') && !$('detailHero').hidden) Art.portrait($('detailHero'),selCls,t,preview?list[path]:null,stage,t-actionAt);
      if(preview) paths.forEach((cv,i)=>{ if(!cv.hidden) Art.portrait(cv,selCls,t,list[i],stage); });
      for(const cv of $('classGrid').querySelectorAll('canvas'))Art.portrait(cv,cv.dataset.hero,t);
    }
  }
  return {init,panel,select,draw,seal,refreshHomeIcons};
})();
