'use strict';
// 端末のセーブには触れず、公開版でもゲームの静的ファイルだけを読む。
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),live=!!process.env.COMFORT_LIVE;
const base=live?'https://shogokoko3.github.io/owarinaki-shinsou/':'http://clarity.test/';
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    for(const [width,height] of [[320,568],[390,844]]){
      const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
      const errors=[];
      page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
      page.setDefaultTimeout(live?30000:8000);
      await page.route('**/*',route=>{
        const url=route.request().url();
        if(!url.startsWith(base)||route.request().method()!=='GET')return route.abort();
        if(live)return route.continue();
        const file=path.resolve(root,url.slice(base.length).split('?')[0]||'index.html');
        return file.startsWith(root+path.sep)&&fs.existsSync(file)?route.fulfill({path:file}):route.abort();
      });
      const shot=async label=>{
        if(process.env.FRIEND_SHOTS)await page.screenshot({path:path.join(process.env.FRIEND_SHOTS,'clarity-'+width+'-'+label+'.png')});
      };
      const tap=s=>page.tap(s);
      const start=()=>page.goto(base+'?gold=normal&mute=1',{waitUntil:'domcontentloaded'});
      await start();await tap('#btnStart:enabled');await tap('#openBook');
      const special=await page.evaluate(()=>[...Abyss.escorts,...Abyss.guardians].map(d=>d.id));
      for(const id of special)assert.match(await page.innerText('[data-monster="'+id+'"]'),/特殊 W25/);
      await tap('[data-monster="'+special[0]+'"]');
      assert.match(await page.innerText('#bookPage'),/取り巻き.*無限編.*25/);
      await tap('#closeBook');await tap('#btnDungeon');await tap('#btnGo');
      const metrics=await page.evaluate(()=>{
        S.enemies=[];S.floor=12;S.t=240;P.lv=31;P.need=xpNeed(P.lv);
        Allies.levelUp();
        P.evoI=EVOS.warrior.findIndex(ev=>ev.gain);
        P.evo=EVOS.warrior[P.evoI];evolve();
        for (const id of ['shock','javelin','bolt','pillar']) for(let i=0;i<3;i++)addSub(id);
        renderSubIcons();S.mode='play';$('evolve').hidden=true;
        P.inv=60;
        $('toasts').replaceChildren();S.fx.length=0;S.flash=0;
        P.bag=[];SAVE.autoSalv=-1;
        for(let i=0;i<bagCapacity();i++)gotItem({...makeItem('weapon',1,0,P.cls),dmg:1,mods:[]});
        gotItem({...makeItem('weapon',12,3,P.cls),dmg:999,mods:[]});
        if(!$('toasts').innerText.includes('入れ替え'))throw Error('入れ替え通知');
        SAVE.keepUp=false;SAVE.autoSalv=0;
        for(let i=0;i<3;i++)gotItem(makeItem('weapon',2,0,P.cls));
        banner('ウェーブ 12',Descent.subtitle());updateHUD();
        return [$('allyHUD').getBoundingClientRect().bottom,$('moveHint').hidden,$('toasts').innerText];
      });
      assert(metrics[0]<height*.29 && metrics[1]);assert.match(metrics[2],/入れ替え/);assert.match(metrics[2],/自動分解 ×3/);
      await page.waitForTimeout(320);await shot('compact');
      assert(await page.evaluate(()=>{
        toast('称号A').classList.add('honor-toast');toast('称号B').classList.add('honor-toast');
        toast('回避の予告');
        return [...$('toasts').children].filter(e=>e.offsetHeight).length<=2;
      }));
      await page.evaluate(()=>{
        Object.defineProperty(document,'hidden',{configurable:true,value:true});
        document.dispatchEvent(new Event('visibilitychange'));
        delete document.hidden;
      });
      await page.waitForSelector('#pause');
      await tap('#lootHistory summary');
      assert.equal(await page.locator('#lootEntries li').count(),10);
      assert.match(await page.innerText('#lootEntries'),/自動分解 ×3.*経験値.*鍛鉄/);
      assert.match(await page.innerText('#lootEntries'),/収納.*分解/);
      await shot('history');await tap('#pauseSettings');
      await tap('#detailHud');await tap('#softEffects');
      for(const target of ['muteAll','chestHaptics','autoSkill']){
        await tap('[data-jump="'+target+'"]');
        assert(await page.evaluate(target=>{
          const b=$(target).getBoundingClientRect();
          const el=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
          return $(target).contains(el);
        },target),target);
      }
      await tap('#closeSettings');await tap('#btnResume');
      assert(await page.isVisible('#subIcons .si'));await shot('detail');
      await page.evaluate(()=>onDeath(true));await tap('#saleDetail summary');
      assert.match(await page.innerText('#saleBreakdown'),/装備の換金/);
      assert(await page.locator('#saleDetail').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
      await shot('sale');
      await start();await tap('#btnStart:enabled');await tap('#openSettings');
      for(const id of ['detailHud','softEffects'])assert.equal(await page.getAttribute('#'+id,'aria-checked'),'true');
      // 一時ブラウザ内だけで壊れたセーブを再現。再読み込み後も原文を保護する。
      await page.evaluate(()=>localStorage.setItem(SAVE_KEY,'{"gold":42,'));
      await start();await page.waitForSelector('#saveWarning');await shot('warn');
      await tap('#btnStart:enabled');await tap('#openSettings');await tap('#detailHud');
      assert(await page.isVisible('#displaySaveError'));
      assert(await page.evaluate(()=>!writeSave() && localStorage.getItem(SAVE_KEY)==='{"gold":42,'));
      assert.deepEqual(errors,[]);
      console.log(live?'Live':'Local',width,'clarity OK',metrics[0]);
      await page.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
