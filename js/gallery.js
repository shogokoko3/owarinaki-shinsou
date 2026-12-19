'use strict';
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
  const firstWave=id=>BOSS_BY_ID[id]?(BOSS_BY_ID[id].tier+1)*5:ENEMIES[id].from;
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
      return `<button type="button" data-monster="${id}" style="--tint:${known?d.c:'#a4b5cb'}">${known?'<canvas width="160" height="160"></canvas>':seal}<span>${known?d.name:'W'+firstWave(id)+'〜'}</span></button>`;
    }).join('');
    bookIcons=[...$('bookGrid').querySelectorAll('canvas')];
    iconsReady=false;
    const seen=seenCount();
    const beaten=monsters.filter(id=>SAVE.bestiary[id]>0).length;
    $('bookHeading').innerHTML='魔物図鑑 <small>遭遇 '+seen+'　撃破 '+beaten+' / '+monsters.length+'</small>';
    for(const b of $('bookGrid').children) {
      const id=b.dataset.monster, n=SAVE.bestiary[id];
      b.dataset.record=n?'✓':n===0?'◆':'';
      b.setAttribute('aria-label',n==null?'未遭遇　ウェーブ'+firstWave(id)+'から':(BOSS_BY_ID[id]||ENEMIES[id]).name+' '+(n?n+'体撃破':'遭遇済み'));
    }
    showMonster(SAVE.bestiary[monster]!=null?monster:monsters.find(id=>SAVE.bestiary[id]!=null)||monsters[0]);
  }
  function showMonster(id) {
    monster=id;
    const boss=BOSS_BY_ID[id], d=boss||ENEMIES[id], count=SAVE.bestiary[id];
    $('bookPage').innerHTML=count==null?`${seal}<div>
      <p class="role">${boss?'ボス':'通常敵'}　/　ウェーブ ${firstWave(id)} 〜</p>
      <h3>未遭遇</h3><p>初めて遭遇すると、姿と能力が図鑑に記録されます。</p></div>`:`<canvas id="largeBeast" width="300" height="300"></canvas>
      <div><p class="role">${boss?'ボス ・ '+d.title:d.escort!=null?'取り巻き':'通常敵'}　/　ウェーブ ${firstWave(id)} 〜</p>
      <h3 style="color:${d.c}">${d.name} <small>${count?'✓ '+count+'体撃破':'◆ 遭遇済み'}</small></h3>
      ${d.guardian!=null?'<p>「'+Abyss.key(d.guardian)+'」所持時に出現</p>':''}
      ${d.escort!=null?'<p>'+Abyss.guardians[d.escort].name+'の固有技ごとに2体出現。守護者が怒ると5体増え、取り巻きも移動と攻撃が速くなる。</p>':''}
      <p>${boss?[...new Set(d.pat)].map(k=>k==='hunt'?d.skill:patterns[k]).join(' ・ '):d.skill||(d.ranged?'遠距離攻撃':'接触攻撃')}　<span class="base-xp">基本経験値 ${d.xp}</span></p>
      <p>弱点　${d.weak.map(badgeName).join('')}</p><p>耐性　${d.resist.map(badgeName).join('')||'なし'}</p></div>`;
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
