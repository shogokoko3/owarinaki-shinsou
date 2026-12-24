'use strict';
// 通常版の新規セーブで、装備操作から宝箱・帰還までを検証。外部取引には接続しない。
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),live=!!process.env.COMFORT_LIVE;
const base=live?'https://shogokoko3.github.io/owarinaki-shinsou/':'http://comfort.test/';
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    for(const [width,height] of [[320,568],[360,740],[390,844]]){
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
      assert.match(await page.innerText('.smith-goal'),/宿屋 Lv.1/);
      await tap('#townSheetBody summary');assert.match(await page.innerText('#townSheetBody'),/18/);
      assert(await page.isDisabled('#makeLamp'));
      await page.evaluate(()=>{SAVE.smithy.iron=12;SAVE.smithy.stone=4;});
      await tap('#townCancel');await tap('#openSmith');await tap('#makeLamp');
      assert.equal(await page.evaluate(()=>SAVE.smithy.iron),12);
      await tap('#makeLamp');
      assert.deepEqual(await page.evaluate(()=>{const m=Training.load(JSON.parse(localStorage.getItem(SAVE_KEY))).smithy;return [m.iron,m.stone,m.lantern]}),[6,2,1]);
      await tap('#townPay');
      assert(await page.evaluate(()=>$('townNews').getBoundingClientRect().bottom<=$('townBuild').getBoundingClientRect().top));
      await page.waitForTimeout(350);await shot('lamps');
      await tap('#townDress');await tap('#makeLamp');assert(await page.isHidden('#townLamps'));
      await tap('#makeLamp');assert(await page.isVisible('#townLamps'));
      assert.equal(await page.evaluate(()=>SAVE.smithy.iron),6);
      await tap('#townCancel');await tap('#closeTown');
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
      // 装備中の3部位と、かばんから装備中への切り替えで古い対象を操作できないこと。
      for(const slot of ['weapon','armor','acc']){
        await tap('[data-k="eq:'+slot+'"]');
        assert(await page.evaluate(s=>selectedItem()===P[s]&&$('itemDetail').innerText.includes(P[s].name)&&
          !!$('itemDetail').querySelector('li'),slot));
        await tap('#lockItem');
        assert(await page.evaluate(s=>P[s].locked,slot));
        await tap('#lockItem');await tap('#closeDetail');
      }
      await page.evaluate(()=>{P.bag.push(makeItem('weapon',3,1,P.cls));renderBag();});
      await tap(candidate);
      await page.evaluate(()=>document.querySelector('[data-k="eq:acc"]').click());
      assert(await page.evaluate(()=>$('itemDetail').innerText.includes(P.acc.name)&&!$('itemDetail').innerText.includes(P.bag[0].name)));
      await tap('#lockItem');assert(await page.evaluate(()=>P.acc.locked&&!P.bag[0].locked));
      await tap('#bagClose');await tap('#btnPause');await tap('#pauseAutoSkill');
      assert(await page.evaluate(()=>SAVE.autoSkill&&$('autoSkill').getAttribute('aria-checked')==='true'));
      await shot('pause');await tap('#btnGiveUp');
      assert(await page.evaluate(()=>returnPlan().count===1&&returnPlan().sale===Training.salePrice(P.bag[0])));
      await tap('#returnSort');await tap('#cancelSalvage');await tap('#returnBack');
      assert(await page.isVisible('#pause'));await tap('#btnResume');
      await page.evaluate(()=>{
        P.lv=10;P.hp=P.st.maxHp;S.pending=1;
        const up=id=>({type:'up',u:UPGRADES.find(u=>u.id===id)});
        applyChoice(up('leech'));
        openLevelUp();
        luChoices=['leech','vital','affin'].map(up);
        $('luCards').innerHTML=luChoices.map(choiceHtml).join('');
      });
      assert.match(await page.innerText('#luCards'),/2% → 4%/);
      await page.evaluate(()=>{
        const prev=P.upN,subs=P.subs;P.subs=[];P.upN={};
        const paths=EVOS[P.cls.id];P.upN[UP_GROUPS[paths[0].grp].ups[0]]=1;
        $('luEvo').innerHTML=levelForecast({type:'sub',id:paths[1].subs[0]});
        P.upN=prev;P.subs=subs;
      });
      assert(await page.isVisible('.tie-note'));await shot('tie');
      assert(await page.evaluate(()=>$('luEvo').getBoundingClientRect().bottom<=$('luConfirm').getBoundingClientRect().top));
      await page.waitForTimeout(450);await shot('boost');await tap('.card[data-i="0"]');await tap('#luConfirm:enabled');
      await page.waitForSelector('#btnEvoOk:enabled');await shot('evo');
      if(await page.isVisible('#evoMore:enabled'))await tap('#evoMore');
      assert(await page.evaluate(()=>$('evoBody').getBoundingClientRect().bottom<=$('btnEvoOk').getBoundingClientRect().top&&
        $('evoPaths').getBoundingClientRect().bottom<=$('evoBody').getBoundingClientRect().bottom+1));
      await shot('evo-end');await tap('#btnEvoOk');
      await page.evaluate(()=>{
        window.defeat=(floor,n=0)=>{
          beginWave(floor);P.need=1e6;S.pending=0;
          S.chestQueue=Array.from({length:n},()=>({field:true,sourceFloor:floor,floor,tier:0,boss:'スライム',x:P.x,y:P.y,opened:false,wait:0,loot:[]}));
          spawnBoss();hitEnemy(S.boss,1e8,'slash');
        };
        defeat(5);
      });
      await page.waitForSelector('#packReturn');await shot('bossbox');
      assert.match(await page.innerText('#boxGrade'),/突破.*熟練度/);
      await page.evaluate(()=>{
        P.bag=Array.from({length:12},(_,i)=>({...makeItem('armor',2,1,P.cls),locked:i===0}));
      });
      await tap('#packReturn');const initial=await page.evaluate(()=>returnPlan());
      await tap('#returnSort');await shot('sort');
      assert.equal(await page.locator('#confirmItems input').count(),11);
      assert(await page.isDisabled('#doSalvage'));
      await tap('#toggleSalvage');assert.match(await page.innerText('#salvageRange'),/11 \/ 11点/);
      await tap('#doSalvage');await page.waitForSelector('#returnConfirm');
      assert(await page.evaluate(old=>P.bag.length===1&&P.bag[0].locked&&!S.chest.opened&&S.cleared===5&&returnPlan().boxes===old.boxes&&
        returnPlan().sale<old.sale&&$('returnContents').innerText.includes('鍛鉄'),initial));
      await shot('sorted');await tap('#returnBack');await tap('#chestLatch');
      await page.waitForSelector('#chestContinue');
      if((await page.innerText('#chestContinue')).includes('秘宝'))await tap('#chestContinue');
      await page.waitForSelector('#chestReturn');await shot('bossloot');
      if(await page.isVisible('.chest-item')&&!await page.evaluate(()=>S.chest.revealing)){
        await tap('.chest-item');
        assert(await page.evaluate(()=>selectedItem()===S.chest.loot[0].item&&S.floor===5&&S.mode==='bag'));
        await tap('#btnEquip');await tap('#bagClose');
        assert.equal(await page.innerText('.chest-item i'),'装備中');
      }
      await tap('#chestRewards');
      await page.waitForSelector('[data-wave-action="gear"]');
      const lootValue=await page.locator('.loot-value').allInnerTexts().then(rows=>rows.join(' '));
      assert(await page.evaluate(()=>[...document.querySelectorAll('[data-wave-action="gear"]')].every(b=>{
        const it=S.chest.loot[+b.dataset.index].item;
        return b.innerText.includes(it===P[it.slot]?'装備中':upPercent(it));
      })));
      assert.match(lootValue,/%/);
      await shot('bossreport');await tap('[data-wave-action="gear"]');
      assert(await page.evaluate(()=>S.chest.loot.some(r=>r.item===selectedItem())&&$('itemDetail').classList.contains('expanded')));
      await tap('#bagClose');await tap('[data-wave-action="return"]');
      const plan=await page.evaluate(()=>returnPlan());
      assert(plan.sale>0);assert(!plan.success);
      assert.equal(plan.sale,await page.evaluate(()=>Training.saleItems(true).reduce((v,it)=>v+Training.salePrice(it),0)));
      await shot('return');await tap('#returnConfirm');
      await page.waitForSelector('#over');
      assert(await page.evaluate(amount=>S.gaveUp&&S.floor===5&&S.cleared===5&&$('saleTotal').innerText.includes('+'+amount.toLocaleString('ja-JP')+' G'),plan.total));
      // 未開封と個別に開けた箱が混在。踏破時は装備換金とボーナスも一度だけ加算。
      await tap('#btnRetry');await page.evaluate(()=>defeat(100,2));
      await page.waitForSelector('[data-wave-action="return"]');await shot('bosslist');
      await tap('[data-wave-action="select"][data-index="2"]');await tap('[data-wave-action="open"]');
      await page.waitForSelector('#chestContinue');
      if((await page.innerText('#chestContinue')).includes('秘宝'))await tap('#chestContinue');
      await tap('#chestReturn');
      const [fin,before,stock]=await page.evaluate(()=>[returnPlan(),SAVE.gold,SAVE.chests['100:0']||0]);
      assert(fin.success&&fin.sale>0&&fin.bonus>0&&fin.boxes===2);
      await shot('finale');await tap('#returnConfirm');await page.waitForSelector('#over');
      assert(await page.evaluate(([f,g,n])=>S.victory&&!S.gaveUp&&SAVE.gold===g+f.sale+f.mastery+f.bonus&&
        SAVE.chests['100:0']===n+2&&$('saleTotal').innerText.includes('+'+f.total.toLocaleString('ja-JP')+' G'),[fin,before,stock]));
      assert.deepEqual(errors,[]);await page.close();console.log(live?'Live':'Local',width,'comfort OK');
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
