'use strict';
// 消音・独立したブラウザ領域でボス撃破から次の冒険までを確認。
const {chromium}=require('playwright-core'), assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'), live=!!process.env.ABYSS_LIVE;
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    for(const [width,height] of live?[[390,844]]:[[390,844],[320,568]]){
      const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});
      const page=await ctx.newPage(),errors=[];
      page.setDefaultTimeout(live?30000:6500);
      page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
      if(!live)await page.route('**/*',r=>{
        const u=new URL(r.request().url()), file=path.resolve(root,u.pathname.slice(1)||'index.html');
        if(u.hostname!=='abyss.test'||!file.startsWith(root+path.sep)||!fs.existsSync(file))return r.abort();
        return r.fulfill({path:file});
      });
      const tap=sel=>page.tap(sel);
      async function checkDrop(endRun){
        const results=await page.evaluate(endRun=>{
          P.need=1e9;
          if(endRun)beginWave(101);
          const defeat=(id,elite,value)=>{
            const e=spawnEnemy(id,{elite}),rng=Math.random;
            Math.random=()=>{Math.random=rng;return value;};
            try{kill(e,'slash');}finally{Math.random=rng;}
            return !!S.clue;
          };
          const rolls=[defeat('golem',false,.005),defeat('slime',true,.005),
            defeat('darkmage',true,.01),defeat(endRun?'fiend':'golem',true,.00999)];
          S.pending=0;
          if(endRun)onDeath(false);
          return rolls;
        },endRun);
        assert.deepEqual(results,[false,false,false,true]);
      }
      async function shot(name){
        if(process.env.FRIEND_SHOTS)await page.screenshot({path:path.join(process.env.FRIEND_SHOTS,'abyss-'+width+'-'+name+'.png')});
      }
      await page.goto((live?'https://shogokoko3.github.io/owarinaki-shinsou/':'http://abyss.test/')+'?mute=1',{waitUntil:'domcontentloaded'});
      await tap('#btnStart:enabled');
      assert(await page.isHidden('#openAbyss'));
      await tap('#btnDungeon');await tap('#openMap');await tap('#mapAbyss');
      assert(await page.isHidden('#doorEntry'));assert(await page.isHidden('#doorUnlock'));
      assert.match(await page.textContent('#doorRule'),/闇の術師・ゴーレム・悪魔.*精鋭.*1%/);
      await tap('#closeDoors');await tap('#closeMap');await tap('#btnGo');
      await page.evaluate(()=>{
        P.need=1e9;P.inv=1e5;
        beginWave(100);spawnBoss();kill(S.boss,'slash');S.pending=0;
      });
      await tap('#packChest');
      await page.waitForSelector('#gateDialog[open]');
      assert.match(await page.textContent('#gateText'),/闇の術師・ゴーレム・悪魔.*精鋭.*1%/);
      await shot('rule');
      await tap('#gateNext');
      await checkDrop(false);
      await page.waitForSelector('#clueHUD:not([hidden])');
      assert.match(await page.textContent('#clueHUD'),/W105/);
      await shot('field');
      await page.evaluate(()=>{beginWave(105);spawnBoss();kill(S.boss,'slash');S.pending=0;});
      await page.waitForSelector('#boxGrade:not([hidden])');
      await shot('chest');
      await tap('#packChest');
      await page.waitForSelector('#gateDialog[open]');
      assert.match(await page.textContent('#gateText'),/潮騒の雫/);
      await shot('secured');
      await tap('#gateReturn');await tap('#overAbyss');
      await page.waitForFunction(()=>document.getElementById('doorVista').offsetWidth>0);
      await page.waitForTimeout(800);
      await shot('open');
      assert(await page.locator('#abyssDoors').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await tap('#doorUnlock');assert(await page.isHidden('#doorUnlock'));
      await page.waitForTimeout(960);await shot('unlocked');
      await tap('#doorEnter');await tap('#classGrid [data-id="ranger"]');
      assert.match(await page.textContent('#mapCaption'),/水没聖堂/);
      await tap('#btnGo');
      assert.deepEqual(await page.evaluate(()=>[P.cls.id,P.lv,S.floor,S.realm,S.theme.name]),['ranger',1,1,{gate:0,depth:1},'沈んだ礼拝堂']);
      await page.evaluate(()=>{P.inv=1e5;Descent.tick(5.1);});
      await page.waitForTimeout(750);
      await shot('water');
      await page.reload({waitUntil:'domcontentloaded'});await tap('#btnStart:enabled');
      await shot('home');
      assert(await page.locator('.home-scene').evaluate(el=>el.clientWidth>=el.parentNode.clientWidth-2));
      await tap('#openAbyss');assert(await page.isHidden('#doorUnlock'));
      await tap('#doorEnter');await tap('#btnGo');
      await checkDrop(true);
      await page.waitForSelector('#overAbyss:visible');
      assert.match(await page.textContent('#overAbyss'),/不死鳥の羽根.*失った/);
      assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem(SAVE_KEY)).abyss),{secured:1,opened:[1,0,0],best:[0,0,0]});
      await tap('#btnRetry');
      assert.deepEqual(await page.evaluate(()=>[S.floor,S.realm,!!S.clue]),[1,{gate:0,depth:1},false]);
      if(!live){
        await page.evaluate(()=>{SAVE.abyss.secured=4;writeSave();});
        await page.reload();await tap('#btnStart:enabled');await tap('#openAbyss');
        await tap('#doorUnlock');
        await tap('#doorPrev');assert.equal(await page.textContent('#doorDepth'),'第1層');
        await tap('#doorNext');assert.equal(await page.textContent('#doorDepth'),'第2層');
        await shot('deeper');
        await tap('[data-door="1"]');await tap('#doorUnlock');await tap('[data-door="2"]');await tap('#doorUnlock');
        await tap('#doorEnter');await tap('#btnGo');
        assert.deepEqual(await page.evaluate(()=>[S.floor,S.realm,S.theme.name]),[1,{gate:2,depth:1},'星屑の回廊']);
      }
      assert.deepEqual(errors,[]);
      console.log(live?'Public':'Local',width,'OK: W100 rules, W101 elite-only 1% roll, W105 boss, chest, return, unlock, class, reload, lost clue, retry');
      await ctx.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
