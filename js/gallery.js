'use strict';
// Preview state never changes the player's evolution or their saved record.
const Gallery = (() => {
  const monsters=[...Object.keys(ENEMIES), ...BOSSES.map(b=>b.id)];
  const patterns={summon:'召喚',charge:'突進',trail:'火走り',ring:'全方位弾',spiral:'渦巻き弾',fan:'扇状弾',meteor:'落下攻撃',nova:'衝撃波',lines:'光線',leap:'跳躍',blink:'瞬間移動',wall:'弾の壁'};
  let path=0, stage=1, monster='skelking', lastPaint=-1, actionAt=-5;
  let roster=[], paths=[], bookIcons=[], iconsReady=false;
  function heroes(){
    $('titleHeroes').innerHTML=CLASSES.map(c=>
      `<button data-job="${c.id}" type="button" aria-pressed="${c.id===selCls}" style="--tint:${Art.accent(c.id)}">
        <canvas width="176" height="176"></canvas><span>${c.name}</span>
      </button>`).join('');
    $('featured').addEventListener('animationend',()=>$('featured').classList.remove('arrive'));
    roster=[...$('titleHeroes').querySelectorAll('canvas')];
    $('titleHeroes').onclick=e=>{
      const b=e.target.closest('[data-job]');
      if(!b) return;
      selCls=b.dataset.job;
      Art.sheet(CLASSES.indexOf(CLS[selCls])<4?'motionA':'motionB');
      for(const el of $('titleHeroes').children)el.setAttribute('aria-pressed',el===b);
      $('featured').classList.remove('arrive');
      void $('featured').offsetHeight;
      $('featured').classList.add('arrive');
      actionAt=performance.now()/1000+.2;
    };
    $('openBook').onclick=$('selectBook').onclick=openBook;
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
          <canvas id="detailHero" width="320" height="320"></canvas><small>動きを見る</small>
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
          <canvas width="192" height="192"></canvas><span></span></button>`).join('')}</div>
        <div class="stages">${EVO_LVS.map((lv,i)=>`<button type="button" data-stage="${i+1}">Lv.${lv}</button>`).join('')}</div>
        <p class="evo-help">進化後のプレビューです。Lv.10までに選んだ強化とサブ武器で進化先が決まります。</p>
        <details class="fold"><summary>進化の条件と特性</summary><div id="pathDetails"></div></details>
      </div>
    </section>`;
  }
  function sync(){
    const c=CLS[selCls], ev=currentPage==='evolution'?EVOS[c.id][path]:null;
    $('formName').textContent=ev?evoName(ev,stage):c.name;
    $('formName').style.color=ev?ev.look.aura:'#ffedca';
    $('formAff').innerHTML=[...c.aff,...(ev?.gain?[ev.dt]:[])].map(badgeName).join('');
    $('formDesc').textContent=ev?ev.desc:c.desc;
    $('formStatus').textContent=ev?'進化 '+EVO_ROMAN[stage]+' ・ '+(evoGot(c.id,ev.id)>=stage?'到達済み':'未到達'):c.role+'　熟練 Lv.'+masteryLevel(c.id).lv;
    paths.forEach((canvas,i)=>{
      canvas.parentElement.setAttribute('aria-pressed',i===path);
      canvas.nextElementSibling.textContent=evoName(EVOS[c.id][i],stage);
    });
    for(const b of $('classDetail').querySelectorAll('[data-stage]'))b.setAttribute('aria-pressed',+b.dataset.stage===stage);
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
  function openBook(){
    Art.sheet('bosses'); Art.sheet('bosses-strike'); Art.sheet('motionF');
    if (!bookIcons.length){
      $('bookGrid').innerHTML=monsters.map(id=>{
        const d=BOSS_BY_ID[id]||ENEMIES[id];
        return `<button type="button" data-monster="${id}" style="--tint:${d.c}"><canvas width="160" height="160"></canvas><span>${d.name}</span></button>`;
      }).join('');
      bookIcons=[...$('bookGrid').querySelectorAll('canvas')];
    }
    const seen=monsters.filter(id=>SAVE.bestiary[id]!=null).length;
    const beaten=monsters.filter(id=>SAVE.bestiary[id]>0).length;
    $('bookHeading').innerHTML='魔物図鑑 <small>遭遇 '+seen+'　撃破 '+beaten+' / '+monsters.length+'</small>';
    for(const b of $('bookGrid').children) {
      const id=b.dataset.monster, n=SAVE.bestiary[id];
      b.dataset.record=n?'✓':n===0?'◆':'';
      b.setAttribute('aria-label',(BOSS_BY_ID[id]||ENEMIES[id]).name+' '+(n?n+'体撃破':n===0?'遭遇済み':'未遭遇'));
    }
    showMonster(monster);$('book').showModal();$('book').scrollTop=0;
  }
  function showMonster(id) {
    monster=id;
    const boss=BOSS_BY_ID[id], d=boss||ENEMIES[id], count=SAVE.bestiary[id];
    $('bookPage').innerHTML=`<canvas id="largeBeast" width="300" height="300"></canvas>
      <div><p class="role">${boss?'ボス ・ '+d.title:'通常敵'}　/　ウェーブ ${boss?(d.tier+1)*5:d.from} 〜</p>
      <h3 style="color:${d.c}">${d.name} <small>${count?'✓ '+count+'体撃破':count===0?'◆ 遭遇済み':'未遭遇'}</small></h3>
      <p>${boss?d.pat.map(k=>patterns[k]).join(' ・ '):d.ranged?'遠距離攻撃':'接触攻撃'}　<span class="base-xp">基本経験値 ${d.xp}</span></p>
      <p>弱点　${d.weak.map(badgeName).join('')}</p><p>耐性　${d.resist.map(badgeName).join('')||'なし'}</p></div>`;
    for(const b of $('bookGrid').children)b.setAttribute('aria-pressed',b.dataset.monster===id);
  }
  function draw(t){
    if(t-lastPaint<1/24&&t>=lastPaint)return;
    lastPaint=t;
    if($('book').open){
      if(Art.reduced.matches)t=0;
      Art.beast($('largeBeast'),monster,t);
      if (!iconsReady) {
        bookIcons.forEach((cv,i)=>Art.beast(cv,monsters[i],0));
        iconsReady=!!(Art.sheet('foes') && Art.sheet('bosses') && Art.sheet('motionF'));
      }
    } else if(!$('title').hidden){
      const at=Art.reduced.matches?0:t;
      const delay=at-actionAt;
      Art.portrait($('featured'),selCls,at,null,0,delay);
      roster.forEach((cv,i)=>Art.portrait(cv,CLASSES[i].id,at+i*.27));
    } else if(!$('select').hidden){
      if(Art.reduced.matches)t=0;
      const c=CLS[selCls], list=EVOS[c.id];
      const preview=currentPage==='evolution';
      if(preview||currentPage==='overview') Art.portrait($('detailHero'),selCls,t,preview?list[path]:null,stage,t-actionAt);
      if(preview) paths.forEach((cv,i)=>Art.portrait(cv,selCls,t,list[i],stage));
      for(const cv of $('classGrid').querySelectorAll('canvas'))Art.portrait(cv,cv.dataset.hero,t);
    }
  }
  return {heroes,panel,select,draw};
})();
