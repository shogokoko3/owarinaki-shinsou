'use strict';
// 消音・一時セーブのみ。旧セーブへの一括付与と、冒険終了時の精算をブラウザで確認。
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const live=!!process.env.MASTERY_LIVE,root=path.resolve(__dirname,'..');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    for(const [width,height] of live?[[390,844]]:[[320,568],[390,844]]){
      const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});
      const page=await context.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(live?30000:7000);
      if(!live)await page.route('**/*',r=>{
        const u=new URL(r.request().url()),file=path.resolve(root,u.pathname.slice(1)||'index.html');
        if(u.hostname!=='mastery.test'||!file.startsWith(root+path.sep)||!fs.existsSync(file))return r.abort();
        return r.fulfill({path:file});
      });
      const shot=async name=>{
        if(process.env.FRIEND_SHOTS)await page.screenshot({path:path.join(process.env.FRIEND_SHOTS,'mastery-'+width+'-'+name+'.png')});
      };
      await page.addInitScript(()=>{
        const key='owarinaki-shinsou-v1';
        if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({last:'summoner',gold:60,
          mastery:{warrior:1298750,summoner:243098,ranger:1298749},sound:false,music:false,voice:false}));
      });
      await page.goto((live?'https://shogokoko3.github.io/owarinaki-shinsou/':'http://mastery.test/')+'?mute=1',{waitUntil:'domcontentloaded'});
      const gold=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(SAVE_KEY)).gold);
      const expected=60+51750+13000+46750;
      await page.tap('#btnStart:enabled');
      assert.equal(await gold(),expected);
      assert.equal(await page.textContent('#homeMastery'),'熟練 Lv.50');
      await page.waitForSelector('#home .mastery-credit');
      await page.waitForTimeout(360);
      await shot('home');
      await page.reload({waitUntil:'domcontentloaded'});await page.tap('#btnStart:enabled');
      assert.equal(await gold(),expected);
      await page.tap('#btnDungeon');
      await page.tap('[data-page="mastery"]');
      const panel=page.locator('[data-pages="mastery"]');
      assert.match(await panel.innerText(),/光霊の導き手/);
      assert.match(await panel.innerText(),/召喚時間 11秒/);
      const inspect=async name=>{
        await panel.evaluate(el=>el.scrollIntoView({block:'start'}));
        assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        await shot(name);
      };
      await inspect('mid');
      for(const id of ['warrior','mage','ranger']){
        await page.tap('#classGrid [data-id="'+id+'"]');
        if(!await panel.isVisible())await page.tap('[data-page="mastery"]');
        await inspect(id);
        if(id==='warrior')assert.match(await panel.innerText(),/最大レベル.*大地を割る覇王/s);
        if(id==='mage')assert.match(await panel.innerText(),/次の特典.*Lv.2/s);
      }
      await page.tap('#btnGo');
      await page.evaluate(()=>{
        P.inv=100;S.gain=1;S.gainFloors=1;S.cleared=S.floor;
        onDeath(true);onDeath(true);
      });
      await page.waitForSelector('#overMastery .mastery-bonus');
      const report=page.locator('#overMastery');
      assert.match(await report.innerText(),/Lv.99.*Lv.100.*5,000 G.*天を穿つ神弓/s);
      assert.equal(await page.textContent('#saleTotal h3 b'),'+5,000 G');
      assert.equal(await gold(),expected+5000);
      await report.evaluate(el=>el.scrollIntoView({block:'start'}));
      await shot('result');
      await page.reload({waitUntil:'domcontentloaded'});await page.tap('#btnStart:enabled');
      assert.equal(await gold(),expected+5000);
      assert.equal(await page.textContent('#homeMastery'),'熟練 Lv.100');
      assert.deepEqual(errors,[]);
      console.log(live?'Public':'Local',width,'OK: Lv.1/50/99/100, old saves, gold once, skills and title');
      await context.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
