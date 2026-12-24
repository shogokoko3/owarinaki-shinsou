'use strict';
// 通常版の新規セーブで、装備操作から宝箱・帰還までを検証。外部取引には接続しない。
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),live=!!process.env.COMFORT_LIVE;
const base=live?'https://shogokoko3.github.io/owarinaki-shinsou/':'http://comfort.test/';
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    for(const [width,height] of [[320,568],[390,844]]){
      const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
      const errors=[];
      page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
      page.setDefaultTimeout(live?30000:6500);
      await page.route('**/*',route=>{
        const url=route.request().url();
        if(!url.startsWith(base)||route.request().method()!=='GET')return route.abort();
        if(live)return route.continue();
        const file=path.resolve(root,url.slice(base.length).split('?')[0]||'index.html');
        return file.startsWith(root+path.sep)&&fs.existsSync(file)?route.fulfill({path:file}):route.abort();
      });
      const shot=async label=>{
        if(process.env.FRIEND_SHOTS)await page.screenshot({path:path.join(process.env.FRIEND_SHOTS,'comfort-'+width+'-'+label+'.png')});
      };
      const tap=s=>page.tap(s);
      const fits=async s=>assert(await page.locator(s).evaluate(el=>el.scrollWidth<=el.clientWidth+1),s);
      await page.goto(base+'?gold=normal&mute=1',{waitUntil:'domcontentloaded'});
      await tap('#btnStart:enabled');await shot('home');
      await tap('#openSmith.smith-locked');await shot('locked');
      await tap('#townPay');await tap('#closeTown');
      await tap('#btnDungeon');await tap('.ccard[data-id="alchemist"]');await tap('#btnGo');
      await page.evaluate(()=>{
        SAVE.autoSkill=true;P.skillT=0;S.enemies=[];
        AutoSkill.tick();
        if(P.skillT!==0||$('skillAuto').textContent!=='自動待機'||!useSkill())throw Error('automatic/manual skill');
        SAVE.autoSkill=false;P.inv=60;
      });
      await shot('battle');await tap('#btnBag');
      await page.evaluate(()=>{
        SAVE.autoSalv=-1;SAVE.keepUp=false;P.up.affdmg=.15;P.need=100000;
        P.weapon={...P.weapon,mods:[],dmg:17,cd:1.05,dtype:'fire'};
        P.bag=[{...makeItem('weapon',1,0,P.cls,'thunder'),dmg:17,cd:1,mods:[]}];
        recalc();renderBag();
      });
      const candidate='[data-k="bag:0"]';
      const box=await page.locator(candidate).boundingBox();
      await tap(candidate);
      assert.equal((await page.locator(candidate).boundingBox()).y,box.y);
      assert.match(await page.innerText('.compare-head'),/-28%/);
      assert.match(await page.innerText('.comparison-body'),/×1.45/);
      assert.equal(await page.locator('#btnSalvage').count(),0);
      if(width===320)assert.match(await page.innerText('#expandDetail'),/ほか\d+項目/);
      await shot('compare');await tap('#expandDetail');await fits('.comparison-body');await shot('expanded');
      await tap('#lockItem');await tap('#expandDetail');await tap(candidate);await tap(candidate);
      assert(await page.evaluate(()=>P.weapon.locked&&P.weapon.dtype==='thunder'));
      await tap(candidate);await tap(candidate);
      assert(await page.evaluate(()=>{
        const keep=P.bag[0];
        if(!keep.locked||P.weapon.dtype!=='fire')return false;
        while(P.bag.length<bagCapacity())P.bag.push({...makeItem('armor',2,0,P.cls),hp:1000});
        gotItem({...makeItem('weapon',10,4,P.cls),dmg:100000},true);
        if(!P.bag.includes(keep)||P.bag.length!==bagCapacity())return false;
        const lockedBag=P.bag.slice();
        for(const it of lockedBag)it.locked=true;
        const fresh={...makeItem('weapon',10,4,P.cls),dmg:1e7};
        if(!gotItem(fresh,true)||!lockedBag.every(it=>P.bag.includes(it)))return false;
        P.bag.splice(1);
        for(let i=0;i<7;i++)P.bag.push(makeItem('armor',i+1,0,P.cls));
        P.bag.push({...makeItem('acc',2,4,P.cls),mods:[{s:'hp',v:50},{s:'aspd',v:.12},{s:'affdmg',v:.2},{s:'regen',v:.6},{s:'spd',v:.06}]});
        renderBag();return true;
      }));
      await tap('[data-k="bag:8"]');await tap('#expandDetail');await shot('stats');
      await fits('.comparison-body');await tap('#closeDetail');
      await tap('[data-bagtab="salvage"]');await shot('settings');await tap('#bulkCheck');
      assert.equal(await page.locator('#confirmItems label').count(),7);
      await fits('#salvageDialog');await shot('bulk');
      const total=await page.innerText('#confirmValue');
      await tap('#confirmItems label:first-child');
      assert.notEqual(total,await page.innerText('#confirmValue'));
      await tap('#toggleSalvage');await tap('#toggleSalvage');
      assert(await page.isDisabled('#doSalvage'));
      await tap('#confirmItems label:last-child');await tap('#doSalvage');
      assert(await page.evaluate(()=>P.bag.length===8&&P.bag[0].locked));
      await tap('#pickSalvage');assert(await page.isDisabled('#doSalvage'));
      assert.equal(await page.locator('#confirmItems label').count(),7);
      await tap('#cancelSalvage');await tap('#bagClose');
      await page.evaluate(()=>{
        window.waveBoxes=(n,f)=>{
          beginWave(f);P.need=1e6;S.pending=0;
          S.chestQueue=Array.from({length:n},()=>({field:true,sourceFloor:f,floor:5,tier:0,boss:'スライム',x:P.x,y:P.y,opened:false,wait:0,loot:[]}));
          clearWave();
        };
        waveBoxes(1,3);
      });
      await tap('#chestLatch');
      await page.waitForSelector('#chestContinue');
      if((await page.innerText('#chestContinue')).includes('秘宝'))await tap('#chestContinue');
      await page.waitForSelector('#chestBag');await shot('one');
      await tap('#chestBag');assert.equal(await page.innerText('#bagClose'),'宝箱に戻る');
      const t=await page.evaluate(()=>S.chest.wait);
      await page.waitForTimeout(160);assert.equal(await page.evaluate(()=>S.chest.wait),t);
      await tap('#bagClose');await tap('#chestRewards');
      await tap('[data-wave-action="bag"]');await tap('#bagClose');
      await tap('[data-wave-action="finish"]');await page.waitForFunction(()=>S.floor===4);
      await page.evaluate(()=>waveBoxes(3,4));
      await tap('[data-wave-action="all"]');await page.waitForSelector('[data-wave-action="bag"]');
      await shot('batch');await tap('[data-wave-action="bag"]');await tap('#bagClose');
      await tap('[data-wave-action="finish"]');await page.waitForFunction(()=>S.floor===5);
      await page.evaluate(()=>{waveBoxes(4,6);onDeath(true);});
      await page.waitForSelector('.packed-count');await shot('result');
      await fits('.result-actions');
      assert.match(await page.innerText('.packed-count'),/4個/);
      await tap('.packed-count');
      for(const op of ['batchOpen','allLots','reviewLots','confirmLots'])await tap('[data-market="'+op+'"]');
      await tap('#friendsClose');
      await page.waitForFunction(()=>document.querySelector('.packed-count').textContent.includes('0個'));
      assert.match(await page.innerText('.packed-record'),/4個/);
      await shot('empty');await tap('#btnResultHome');
      assert(await page.isVisible('#home'));
      await tap('#btnDungeon');await tap('#btnGo');await tap('#btnBag');
      assert(await page.evaluate(()=>!P.weapon.locked&&!P.armor.locked&&P.bag.length===0));
      assert.deepEqual(errors,[]);await page.close();console.log(live?'Live':'Local',width,'comfort OK');
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
