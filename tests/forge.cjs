'use strict';
// 月凪の港の鍛冶屋から帰還・戦闘不能まで。一時セーブと消音のブラウザーで検証。
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const live=!!process.env.FORGE_LIVE,root=path.resolve(__dirname,'..');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    for(const [width,height] of [[320,568],[390,844]]){
      const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});
      const page=await context.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(live?30000:7000);
      if(!live)await page.route('**/*',r=>{
        const u=new URL(r.request().url()),file=path.resolve(root,u.pathname.slice(1)||'index.html');
        if(u.hostname!=='forge.test'||!file.startsWith(root+path.sep)||!fs.existsSync(file))return r.abort();
        return r.fulfill({path:file});
      });
      const shot=async name=>{
        if(process.env.FRIEND_SHOTS)await page.screenshot({path:path.join(process.env.FRIEND_SHOTS,'forge-'+width+'-'+name+'.png')});
      };
      const tap=sel=>page.tap(sel);
      page.on('pageerror',e=>console.error(e.message));
      await page.goto((live?'https://shogokoko3.github.io/owarinaki-shinsou/':'http://forge.test/')+'?mute=1&gold=normal',{waitUntil:'domcontentloaded'});
      await tap('#btnStart:enabled');
      assert.match(await page.getAttribute('#openSmith','aria-description'),/星灯りの街/);
      assert.equal(await page.getAttribute('#smithIcon','data-level'),'0');
      assert(await page.isVisible('#smithIcon svg'));
      await tap('#openSmith');
      assert(await page.isHidden('#town'));
      assert.match(await page.innerText('#townSheetBody'),/全5施設をLv.5/);
      assert.equal(await page.locator('#townSheetBody > div').count(),5);
      await tap('#townPay');
      assert.equal(await page.innerText('#townDistrict'),'星灯りの街');
      assert.match(await page.innerText('#townNews'),/月凪の港/);
      assert.doesNotMatch(await page.innerText('#townPins'),/鍛冶屋/);
      await tap('#pin-smith');
      assert.match(await page.innerText('#townName'),/訓練所/);
      assert.match(await page.innerText('#townBonus'),/攻撃力.*\+1%/s);
      assert(await page.isHidden('#townForge'));
      await tap('#townEffects');
      assert.match(await page.innerText('#townSheetBody'),/訓練所 Lv\.0/);
      await tap('#townCancel');
      await page.evaluate(()=>{SAVE.gold=500;Town.refresh()});
      await tap('#townBuild');
      assert.match(await page.innerText('#townSheetTitle'),/訓練所/);
      assert.match(await page.innerText('#townPay'),/500 G/);
      await tap('#townCancel');
      await tap('#closeTown');
      await page.evaluate(()=>{
        SAVE=Training.load({...SAVE,town:{inn:5,smith:5,market:5,stars:5,clock:5},gold:25000});
        SAVE.smithy.iron=36;SAVE.smithy.stone=16;
        writeSave();Town.refresh();
      });
      assert.match(await page.getAttribute('#openSmith','aria-description'),/8,000 G/);
      await tap('#openSmith');
      assert.equal(await page.getAttribute('#pin-portForge','aria-pressed'),'true');
      assert.equal(await page.evaluate(()=>SAVE.gold),25000);
      assert(await page.isHidden('#townForge'));
      assert(await page.isHidden('#site-portForge'));
      assert.match(await page.locator('#townMap').evaluate(el=>el.style.backgroundImage),/town-harbor-ruins\.webp/);
      for(let i=1;i<=2;i++){
        await tap('#townBuild');await tap('#townPay');
        assert.equal(await page.evaluate(()=>SAVE.town.portForge),i);
        assert.equal(await page.getAttribute('#smithIcon','data-level'),String(i));
        assert.match(await page.getAttribute('#openSmith','aria-description'),i===1?/装備作成/:/作成・強化/);
        if(i===1){
          await tap('#townForge');
          await page.selectOption('#smithJob','mage');
          await page.selectOption('#smithJob','warrior');
          for(const slot of ['weapon','armor']){
            await tap('[data-work='+slot+']');
            await tap('#smithMake');
          }
          assert.equal(await page.locator('.smith-limit').count(),2);
          await tap('#smithClose');
        }
      }
      // 鍛冶屋だけが復興した時も港の同じ敷地に炉と水車が現れる。
      const workshop=await page.locator('#site-portForge').evaluate(async el=>{
        const image=new Image();
        image.src=getComputedStyle(el.querySelector('em')).backgroundImage.split('"')[1];
        await image.decode();
        const {x,y,width}=el.getBoundingClientRect();
        return [new URL(image.src).pathname.split('/').pop(),
          document.elementFromPoint(x+width*.5,y+width*.48)?.closest('button')?.id];
      });
      assert.deepEqual(workshop,['town-harbor-early.webp','pin-portForge']);
      await shot('port');
      await tap('#townForge');
      await tap('[data-work=weapon]');await tap('#smithBack');
      const roll=async value=>page.evaluate(v=>{
        const old=Math.random;
        try{Math.random=()=>v;$('smithMake').click();}finally{Math.random=old;}
      },value);
      await tap('[data-work=weapon]');
      assert.match(await page.innerText('#smithCost'),/90%/);
      await roll(.91);
      assert.match(await page.innerText('#smithNotice'),/失敗/);
      assert.equal(await page.evaluate(()=>Forge.stock('warrior').weapon),0);
      await tap('[data-work=weapon]');await roll(.01);
      assert.deepEqual(await page.evaluate(()=>[SAVE.gold,SAVE.smithy.iron,SAVE.smithy.stone,Forge.stock('warrior')]),[5000,4,8,{weapon:1,armor:0}]);
      assert(await page.evaluate(()=>$('smithBody').scrollWidth<=$('smithBody').clientWidth));
      await page.evaluate(()=>$('smithBody').scrollTop=0);
      await page.waitForTimeout(750);await shot('shop');
      await tap('[data-forge-tab=guide]');
      assert.equal(await page.locator('#smithGuide article').count(),8);
      await shot('guide');await page.selectOption('#smithWave','100');
      const warrior=await page.innerText('#smithGuide article:first-of-type');
      assert.match(warrior,/546/);
      assert.match(warrior,/最高威力\s*474/);
      assert.match(warrior,/710\s*\/\s*51/);
      assert(await page.evaluate(()=>$('smithBody').scrollWidth<=$('smithBody').clientWidth));
      assert.equal(await page.locator('.smith-odds span').count(),8);
      await tap('[data-forge-tab=hall]');
      await tap('[data-pos="0"]');await tap('[data-piece="warrior/weapon"]');
      assert.deepEqual(await page.evaluate(()=>Forge.ready('warrior')),{armor:0});
      await tap('[data-pos="0"]');await tap('#unmount');
      await tap('#smithClose');await tap('#closeTown');
      // 5つのアイコンを同じ行に収め、鍛冶屋から全タブへ進める。
      await page.evaluate(()=>{selCls='summoner';showScreen('home');});
      await shot('home');
      assert(await page.evaluate(()=>{
        const buttons=[...document.querySelectorAll('.home-tools button')];
        return $('home').scrollHeight<=$('home').clientHeight && buttons.length===5 && buttons[2]===$('openSmith') &&
          buttons.every(b=>b.offsetTop===buttons[0].offsetTop && b.offsetHeight>=44 && b.offsetWidth>=44 &&
            b.scrollWidth<=b.clientWidth+1 && b.scrollHeight<=b.clientHeight+1);
      }));
      await tap('#openSmith');
      assert(await page.isVisible('#smithWork'));
      assert.equal(await page.inputValue('#smithJob'),'summoner');
      await tap('[data-forge-tab=guide]');assert(await page.isVisible('#smithGuide'));
      await tap('[data-forge-tab=hall]');assert(await page.isVisible('#smithHall'));
      await tap('#smithClose');
      assert(await page.isHidden('#town'));
      assert(await page.isVisible('#home'));
      await page.reload({waitUntil:'domcontentloaded'});await tap('#btnStart:enabled');await tap('#btnDungeon');await tap('#btnGo');
      await shot('trip');
      await tap('#tripGo');
      assert.deepEqual(await page.evaluate(()=>{
        const stats=[P.weapon.name,P.armor.name,Forge.stock('warrior')];
        openBag('play');
        P.bag=[makeItem('weapon',3,1,P.cls),makeItem('armor',3,0,P.cls),makeItem('acc',1,1,P.cls)];
        bagSel='bag:0';equipSel();
        $('bulkSalv').value='4';SAVE.keepUp=false;
        reviewSalvage(bulkList());
        return [...stats,bulkList().length];
      }),['潮断ちの大剣 +1','黒潮の鎧',{},2]);
      assert.match(await page.innerText('#confirmValue'),/鍛鉄 \+1/);
      await tap('#doSalvage');
      assert.deepEqual(await page.evaluate(()=>{
        const before=P.bag.length;
        P.bag.push(makeItem('weapon',1,1,P.cls));reviewSalvage([P.bag[1]]);commitSalvage();
        SAVE.autoSalv=1;gotItem(makeItem('armor',1,0,P.cls),true);SAVE.autoSalv=-1;
        while(P.bag.length<bagCapacity())P.bag.push(makeItem('weapon',40,4,P.cls));
        gotItem(makeItem('armor',1,0,P.cls),true);
        const ok=P.bag[0].forged;
        closeBag();openPause();
        return [before,ok,SAVE.smithy.iron,SAVE.smithy.stone];
      }),[1,true,9,12]);
      await tap('#btnGiveUp');await tap('#returnConfirm');
      await page.waitForSelector('#overStats .smith-result');
      assert.match(await page.innerText('#overStats'),/持ち帰った鍛冶装備/);
      await tap('#btnRetry');await tap('#tripList input[value=armor]');await tap('#tripGo');
      await page.evaluate(()=>onDeath(false));
      await page.waitForFunction(()=>!$('over').hidden&&$('overStats').textContent.includes('失った鍛冶装備'));
      assert.deepEqual(await page.evaluate(()=>[Forge.stock('warrior'),JSON.parse(localStorage.getItem(SAVE_KEY)).smithy.gear.warrior]),[{armor:0},{armor:0}]);
      await tap('#btnRetry');await tap('#tripGo');
      await page.evaluate(()=>{beginWave(100);S.cleared=S.floor;Journey.finishArea();});
      await tap('#gateReturn');
      assert.deepEqual(await page.evaluate(()=>Forge.stock('warrior')),{armor:0});
      await page.waitForSelector('#over:not([hidden]) .smith-result');
      assert.deepEqual(errors,[]);
      await page.evaluate(()=>{
        const town=Object.fromEntries('inn smith market stars clock beacon shipyard garden gate range armory palace library opera tree roost skyport'.split(' ').map(k=>[k,5]));
        SAVE=Training.load({...SAVE,town});
        showScreen('home');
      });
      await tap('#openTown');await tap('#townAtlas');await tap('[data-stage="1"]');
      await tap('#pin-portForge');
      assert.equal(await page.innerText('#townPopulation'),'総人口 90人');
      assert.match(await page.locator('#townMap').evaluate(el=>el.style.backgroundImage),/town-harbor\.webp/);
      assert.equal(await page.locator('#site-portForge em').evaluate(el=>getComputedStyle(el).backgroundImage),'none');
      await shot('complete');await tap('#townForge');
      assert.match(await page.innerText('#smithLevel'),/＋8/);
      await page.evaluate(()=>{
        SAVE.smithy.gear={warrior:{weapon:8,armor:8},mage:{weapon:4},ranger:{weapon:7},paladin:{armor:6}};
        SAVE.smithy.stone=50;writeSave();
        $('smithJob').value='warrior';$('smithJob').onchange();
      });
      await tap('.smith-piece:first-child summary');
      await tap('[data-slot="weapon"][data-seal="1"]');
      assert.equal(await page.evaluate(()=>Forge.outfit(CLS.warrior).weapon.seal),2);
      await page.waitForTimeout(780);await shot('masterwork');
      await tap('[data-forge-tab=hall]');
      for(const [i,k] of ['warrior/weapon','mage/weapon','ranger/weapon','paladin/armor'].entries()){
        await tap('[data-pos="'+i+'"]');await tap('[data-piece="'+k+'"]');
      }
      assert.equal(await page.locator('.smith-case .gear-art').count(),4);
      assert(await page.evaluate(()=>$('smithBody').scrollWidth<=$('smithBody').clientWidth));
      await shot('hall');
      await tap('#smithClose');await tap('#closeTown');await tap('#btnDungeon');await tap('#btnGo');
      assert.equal(await page.locator('#tripList input').count(),1);
      assert.equal(await page.locator('#tripList input').getAttribute('value'),'armor');
      await tap('#tripGo');
      assert(await page.evaluate(()=>P.armor.plus===8&&!P.weapon.forged));
      await page.evaluate(()=>onDeath(false));
      assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem(SAVE_KEY)).smithy.gear.warrior),{weapon:8});
      assert.deepEqual(errors,[]);
      console.log(live?'Live':'Local',width,'OK: restoration, failure, success, materials, guide, seals, four exhibits, vault, return and defeat');
      await context.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
