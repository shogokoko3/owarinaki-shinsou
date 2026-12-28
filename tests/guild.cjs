'use strict';
// 端末ごとに空のセーブを使う。公開版の確認でも外部取引・クラウド送信は許可しない。
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core');
const live=process.env.RESUME_LIVE==='1',root=path.resolve(__dirname,'..');
const url=live?'https://shogokoko3.github.io/owarinaki-shinsou/':'http://adventure.test/';
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try {
    for (const width of [320,390]) {
      const page=await browser.newPage({viewport:{width,height:width===320?568:844},hasTouch:true,isMobile:true});
      const errors=[];
      page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
      page.setDefaultTimeout(live?45000:8000);
      await page.route('**/*',route=>{
        const u=route.request().url();
        if(!u.startsWith(url)||route.request().method()!=='GET')return route.abort();
        if(live)return route.continue();
        const file=path.resolve(root,u.slice(url.length).split('?')[0]||'index.html');
        return file.startsWith(root+path.sep)&&fs.existsSync(file)?route.fulfill({path:file}):route.abort();
      });
      const tap=id=>page.tap('#'+id), read=fn=>page.evaluate(fn);
      const shot=async id=>{
        if(process.env.RESUME_SHOTS)await page.screenshot({path:path.join(process.env.RESUME_SHOTS,'run-'+width+'-'+id+'.png')});
      };
      await page.goto(url+'?mute=1',{waitUntil:'domcontentloaded'});
      await tap('btnStart:enabled');
      const tab=i=>page.tap('[data-tab="'+i+'"]');
      const act=op=>page.tap('[data-guild="'+op+'"]');
      await tap('openMode');
      for(let i=0;i<6;i++){
        await tab(i);
        assert(await read(()=>{const d=$('modeDialog');return d.scrollWidth<=d.clientWidth+1;}),'overflow at '+i);
        await shot('guild'+i);
      }
      await act('armor-1');await act('weapon-0');
      assert.equal(await read(()=>SAVE.guild.armor),1);
      await read(()=>{
        SAVE.town.inn=1;
        const r=Allies.roles.warrior[0];
        Guild.meet(r.evo);
        for(let i=0;i<30;i++)Guild.defeated({def:ENEMIES.slime,id:'slime'},'ally:'+r.evo.name);
        SAVE.bestiary.skelking=1;SAVE.evos.warrior={[EVOS.warrior[0].id]:5};
        SAVE.smithy.gear.warrior={weapon:8};
        writeSave();
      });
      await tab(1);
      const old=await read(()=>SAVE.gold);
      await act('claim-inn');
      assert.equal(await read(()=>SAVE.gold),old+180);
      assert(await page.isDisabled('[data-guild="claim-inn"]'));
      await tab(2);
      assert.match(await page.innerText('#guildContent'),/30体撃破/);
      await tab(4);await act('badge-0');
      assert.match(await read(()=>$('homeJob').textContent),/初陣の証/);
      await tab(3);
      assert.equal(await page.locator('#gBoss option').count(),2);
      await page.selectOption('#gGear','forge');
      await page.selectOption('#gEvo',{index:1});await page.selectOption('#gAlly0','0');
      const before=await read(()=>localStorage.getItem(SAVE_KEY));
      await act('train');
      await page.waitForFunction(()=>S.practice&&S.t>.6);
      assert(await read(()=>S.allies.length===1&&P.evoS===5&&S.enemies[0].targetDummy&&!Adventure.active()));
      await read(()=>{openPause();$('btnGiveUp').click();});
      await page.waitForSelector('#practiceStats:visible');
      assert.match(await page.innerText('#practiceStats'),/貢献率/);
      assert.equal(await read(()=>localStorage.getItem(SAVE_KEY)),before);
      await page.selectOption('#gBoss','skelking');
      await act('train');
      assert.equal(await read(()=>S.boss.id),'skelking');
      await read(()=>kill(S.boss,'slash'));
      await page.waitForSelector('#practiceStats:visible');
      assert.match(await page.innerText('#practiceStats'),/討伐成功/);
      assert.equal(await read(()=>localStorage.getItem(SAVE_KEY)),before);
      await tab(0);await act('season');
      await tap('tripGo');
      assert(await read(()=>!!S.festival&&!S.trial&&S.floor===1));
      await read(()=>{
        beginWave(5);spawnBoss();P.inv=50;
        if(S.boss.id!==S.festival.boss)throw Error('wrong seasonal boss');
        kill(S.boss,'slash');
        const gold=SAVE.gold;
        Guild.crown();
        if(!SAVE.guild.crowns[S.festival.index]||SAVE.gold!==gold||S.firstPrize!==800)throw Error('seasonal rewards');
        if(SAVE.journeys.warrior.clearedThrough)throw Error('ordinary progress');
        S.chest=null;S.chestRound=null;S.pending=0;S.mode='play';S.breakT=.01;checkFloor(.05);
      });
      await page.waitForSelector('#btnRetry:visible');
      await tap('btnRetry');await tab(3);
      assert(await read(()=>!!$('gGear').querySelector('option[value=history]')));
      assert.deepEqual(errors,[]);
      console.log(width,'guild OK');await page.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
