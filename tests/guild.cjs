'use strict';
// 端末ごとに空のセーブを使う。公開版の確認でも外部取引・クラウド送信は許可しない。
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core');
const live=process.env.RESUME_LIVE==='1',mobile=process.env.MOBILE_WEB,root=mobile||path.resolve(__dirname,'..');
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
      await page.goto(url+(mobile?'?mute=1&build=dev':'?mute=1'),{waitUntil:'domcontentloaded'});
      await tap('btnStart:enabled');
      assert(await page.isDisabled('#openMode'));
      assert.match(await page.innerText('#openMode'),/実装予定/);
      assert(await read(()=>{
        $('openMode').click();Guild.tab(1);
        startGame('warrior',{festival:{}});startGame('warrior',{practice:{}});
        return !Guild.enabled&&!GoldWallet.unlimited&&!$('modeDialog').open&&!SAVE.guild&&S.mode==='title';
      }));
      await shot('planned');
      if(mobile){
        await tap('btnDungeon');await tap('btnGo');
        await page.waitForFunction(()=>S.mode==='play'&&S.t>0);
        assert.deepEqual(errors,[]);console.log(width,'mobile release closed OK');await page.close();continue;
      }
      await page.goto(url+'?mute=1&build=dev',{waitUntil:'domcontentloaded'});
      await tap('btnStart:enabled');
      assert(await read(()=>Guild.enabled&&GoldWallet.unlimited&&typeof Friends==='undefined'));
      const tab=i=>page.tap('[data-tab="'+i+'"]');
      const act=op=>page.tap('[data-guild="'+op+'"]');
      await tap('openMode');
      const layout=()=>read(()=>[...document.querySelectorAll('#modeDialog,#modeTitle,#modeCancel,#guildTabs button,#guildBody')].map(el=>{
        const {x,y,width,height}=el.getBoundingClientRect();return [x,y,width,height];
      }));
      const frame=await layout();
      assert.equal(await page.locator('#guildTabs button').count(),8);
      assert.equal(await page.locator('#guildTabs .g-icon').count(),8);
      const checkTab=async i=>{
        assert.deepEqual(await layout(),frame,'moved after selecting '+i);
        assert.equal(await page.locator('#guildTabs [aria-pressed=true]').getAttribute('data-tab'),String(i));
        assert(await read(()=>{
          const d=$('modeDialog'),body=$('guildBody');
          return !body.scrollTop&&!d.scrollTop&&d.scrollWidth<=d.clientWidth+1&&body.scrollWidth<=body.clientWidth+1;
        }),'scroll position or overflow at '+i);
      };
      for(let i=0;i<6;i++){
        await tab(i);
        await checkTab(i);
        if(i===0)assert.equal(await page.locator('.g-stage canvas').count(),4);
        if(i===1)assert.equal(await page.locator('.g-quest progress').count(),3);
        if(i===2){
          assert.equal(await page.locator('.g-pair .ally-pic').count(),0);
          assert.equal(await page.locator('.g-secret').count(),1);
        }
        await shot('guild'+i);
        await read(()=>{$('guildBody').scrollTop=$('guildBody').scrollHeight;});
        assert.deepEqual(await layout(),frame,'moved while scrolling '+i);
      }
      assert(await page.isDisabled('[data-guild="armor-1"]'));
      assert(await page.isDisabled('[data-guild="weapon-0"]'));
      await act('shop');await checkTab(6);await shot('shop');
      await act('requests');await checkTab(1);await tab(6);
      assert(await page.isDisabled('[data-guild="ask-sun"]'));
      assert(await read(()=>{const d=$('modeDialog');return d.scrollWidth<=d.clientWidth+1;}));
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
      assert.equal(await page.locator('[data-guild="claim-inn"]').count(),0);
      assert.equal(await read(()=>SAVE.guild.medals),2);
      await read(()=>{
        S.floor=6;
        for(let i=0;i<50;i++)Guild.defeated({def:ENEMIES.slime,id:'slime',elite:i<5},'hero');
      });
      await act('grade-1');
      await act('claim-inn:1');assert.equal(await read(()=>SAVE.smithy.iron),5);
      await act('grade-2');await act('claim-inn:2');
      assert.equal(await read(()=>SAVE.smithy.stone),3);
      assert.equal(await read(()=>SAVE.guild.medals),10);
      await tab(5);await act('armor-0');await act('weapon-0');
      assert.equal(await read(()=>SAVE.guild.armor),0);
      await tab(2);
      assert.match(await page.innerText('#guildContent'),/30体撃破/);
      assert.equal(await page.locator('.g-pair .ally-pic').count(),2);
      await read(()=>Object.values(Allies.roles).flat().forEach(r=>Guild.meet(r.evo)));
      await tab(2);await shot('album');
      for(let i=0;i<7;i++)await act('album-'+i);
      assert.equal(await read(()=>SAVE.guild.medals),110);
      assert.equal(await page.locator('[data-guild^="album-"]').count(),0);
      await act('shop');await act('ask-sun');await act('cancel');
      assert.equal(await read(()=>SAVE.guild.medals),110);
      await act('ask-sun');await act('buy-sun');await act('use-sun');
      assert.equal(await read(()=>SAVE.guild.medals),46);
      assert(await page.isDisabled('[data-guild="ask-wall"]'));
      // 新しい週の全27件を満たし、一括受取後の数と翌週のリセットを検証する。
      await read(()=>{
        const old=Date.now;
        try{
          const day=86400000;Date.now=()=>old()+day*7;
          Object.assign(SAVE.town,{inn:1,smith:1,market:1,stars:1,clock:1,portForge:1});
          Guild.tab(1);S.floor=20;
          for(const id of ['slime','bat','skeleton','goblin','ghost','wisp','orc','golem']){
            for(let i=0;i<100;i++)Guild.defeated({id,def:ENEMIES[id],elite:true},'hero');
          }
          for(const id of ['slimequeen','skelking','goblinking','flamebeast'])Guild.defeated({id,def:BOSS_BY_ID[id],boss:true},'hero');
          const wallet=()=>[SAVE.gold,SAVE.smithy.iron,SAVE.smithy.stone,SAVE.guild.medals];
          const before=wallet();
          Guild.tab(1);
          const claim=document.querySelector('[data-guild="claim-all"]');
          if(!claim?.textContent.includes('27件'))throw Error('not all tiers');
          claim.click();claim.click();
          if(wallet().map((n,i)=>n-before[i]).join()!=='3220,45,27,90')throw Error('weekly payout');
          Date.now=()=>old()+day*14;Guild.tab(1);
          if(Object.keys(SAVE.guild.week.progress).length||Object.keys(SAVE.guild.week.claimed).length)throw Error('week rollover');
        }finally{Date.now=old;}
      });
      await read(()=>{SAVE.guild.medals=1000;});
      await tab(4);await act('shop');
      for(const id of ['wall','eye','bell','glass','mist','moon']){
        await act('ask-'+id);await act('buy-'+id);await act('use-'+id);
      }
      assert.deepEqual(await read(()=>SAVE.guild.loadout),{weapon:'moon',armor:'mist',relic:'glass'});
      await tab(4);await act('badge-0');
      assert.match(await read(()=>$('homeJob').textContent),/初陣の証/);
      await tab(3);
      assert.equal(await page.locator('#gBoss option').count(),2);
      assert(await page.isHidden('#gGear'));
      await tap('gSummary');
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
      assert.equal(await page.locator('#gDuel canvas[data-gfoe]').getAttribute('data-gfoe'),'skelking');
      await act('train');
      assert.equal(await read(()=>S.boss.id),'skelking');
      await read(()=>kill(S.boss,'slash'));
      await page.waitForSelector('#practiceStats:visible');
      assert.match(await page.innerText('#practiceStats'),/討伐成功/);
      assert.equal(await read(()=>localStorage.getItem(SAVE_KEY)),before);
      await tab(0);
      await read(()=>{
        const old=Date.now;
        try{
          for(const month of [0,3,6,9]){
            Date.now=()=>Date.UTC(2027,month,10);Guild.tab(0);
            const rows=document.querySelectorAll('#seasonRun .g-stage span');
            if(new Set([...rows].map(e=>e.textContent)).size!==4)throw Error('seasonal boss selection');
          }
        }finally{Date.now=old;Guild.tab(0);}
      });
      await act('season');
      await tap('tripGo');
      assert(await read(()=>S.festival?.end===20&&!S.trial&&S.floor===1&&P.weapon.forged&&P.armor.guildItem==='mist'&&P.guildRelic==='glass'));
      assert(await read(()=>P.up.skill===Training.bonuses('warrior').skill+.08));
      await read(()=>{
        beginWave(5);spawnBoss();P.inv=50;kill(S.boss,'slash');
        S.chest=null;S.chestRound=null;S.pending=0;S.mode='play';S.breakT=.01;checkFloor(.05);
        if(S.floor!==6||S.guildMedals!==3||S.firstPrize)throw Error('first chapter');
        openPause();
      });
      await tap('btnSuspend');await page.reload({waitUntil:'domcontentloaded'});
      await tap('btnStart:enabled');await page.waitForSelector('#pause');
      assert(await read(()=>S.floor===6&&S.festival.end===20&&P.armor.guildItem==='mist'));
      await read(()=>resume());
      await read(()=>{
        if(new Set(S.festival.bosses).size!==4)throw Error('seasonal roster');
        for(const f of [10,15,20]){
          beginWave(f);spawnBoss();P.inv=50;
          if(S.boss.id!==S.festival.bosses[f/5-1])throw Error('wrong seasonal boss');
          kill(S.boss,'slash');
          Guild.crown();
        }
        if(S.guildMedals!==30)throw Error('medals');
        const gold=SAVE.gold;
        Guild.crown();
        if(!SAVE.guild.crowns[S.festival.index]||SAVE.gold!==gold||S.firstPrize!==800)throw Error('seasonal rewards');
        if(SAVE.journeys.warrior.clearedThrough)throw Error('ordinary progress');
        S.chest=null;S.chestRound=null;S.pending=0;S.mode='play';S.breakT=.01;checkFloor(.05);
      });
      await page.waitForSelector('#btnRetry:visible');
      await tap('btnRetry');await tab(3);
      assert(await read(()=>!!$('gGear').querySelector('option[value=history]')));
      await read(()=>{
        const g=SAVE.guild;
        for(const c of CLASSES) {
          newRun(c.id);
          if(!P.weapon.guildItem||!P.armor.guildItem||!P.weapon.name.endsWith(c.wkind))throw Error('guild loadout');
          if(salvageXp(P.armor)||Forge.yieldFor([P.weapon]).iron)throw Error('salvage leak');
          beginWave(25);const damage=P.weapon.dmg;
          beginWave(35);if(P.weapon.dmg!==damage||damage>=legendWeaponMax(c,25))throw Error('guild cap');
        }
        for(const [id,stat,value] of [['bell','bond',.08],['eye','hunt',.05]]){
          g.loadout.relic=id;newRun('warrior');
          if(P.up[stat]!==Training.bonuses('warrior')[stat]+value)throw Error('relic');
        }
        for(let f=1;f<=30;f++){S.floor=f;S.kills+=60;Journey.reward(f%5===0);}
        const key=SAVE.seasons.key;Voyage.mark(true);
        if(SAVE.seasons.earned.length!==1||key!==SAVE.seasons.earned[0])throw Error('season award');
        const old=Date.now;
        try{Date.now=()=>old()+32*86400000;Voyage.mark(false);
          if(key===SAVE.seasons.key||!SAVE.seasons.earned.includes(key)||SAVE.seasons.counts[0]!==1)throw Error('month');
        }finally{Date.now=old;}
      });
      assert.deepEqual(errors,[]);
      console.log(width,'guild OK');await page.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
