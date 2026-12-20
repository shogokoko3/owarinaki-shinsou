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
          P.inv=1e5;
          beginWave(21);
          const defeat=(id,elite,value)=>{
            const e=spawnEnemy(id,{elite}),rng=Math.random;
            Math.random=()=>{Math.random=rng;return value;};
            try{kill(e,'slash');}finally{Math.random=rng;}
            return !!S.clue;
          };
          const rolls=[defeat('golem',false,.005),defeat('slime',true,.005),
            defeat('darkmage',true,.01),defeat(endRun?'fiend':'golem',true,.00999)];
          if(endRun){P.lv=2;S.pending=1;}
          return rolls;
        },endRun);
        assert.deepEqual(results,[false,false,false,true]);
        await page.waitForSelector('#clueDialog[open]');
        assert.equal(await page.textContent('#clueName'),endRun?'不死鳥の羽根':'潮騒の雫');
        assert.match(await page.textContent('#clueUse'),endRun?/灰燼の炉心/:/水没聖堂/);
        assert.match(await page.textContent('#clueWarning'),/活発化.*W25.*失い/s);
        assert.match(await page.textContent('#clueGoal'),endRun?/紅蓮の不死鳥/:/潮喰らいの海竜/);
        const snapshot=()=>page.evaluate(()=>[S.mode,S.t,S.floorT,P.hp,S.spawnT,S.enemies.length]);
        const paused=await snapshot();
        assert.equal(paused[0],'clue');
        await page.keyboard.press('Escape');
        await page.waitForTimeout(720);
        assert.deepEqual(await snapshot(),paused);
        assert(await page.locator('#clueDialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1));
        await shot(endRun?'feather':'found');
        await tap('#clueContinue');
        await page.waitForSelector('#clueDialog',{state:'hidden'});
        if(endRun){
          await page.waitForFunction(()=>S.mode==='levelup');
          await page.evaluate(()=>onDeath(false));
        }else await page.waitForFunction(()=>S.mode==='play'&&S.t>0);
      }
      async function shot(name){
        if(process.env.FRIEND_SHOTS)await page.screenshot({path:path.join(process.env.FRIEND_SHOTS,'abyss-'+width+'-'+name+'.png')});
      }
      await page.goto((live?'https://shogokoko3.github.io/owarinaki-shinsou/':'http://abyss.test/')+'?mute=1',{waitUntil:'domcontentloaded'});
      await tap('#btnStart:enabled');
      assert(await page.isHidden('#openAbyss'));
      await tap('#btnDungeon');await tap('#openMap');await tap('#mapAbyss');
      assert(await page.isHidden('#doorEntry'));assert(await page.isHidden('#doorUnlock'));
      assert.match(await page.textContent('#doorRule'),/潮騒の雫.*水没聖堂.*無限編・深淵の門のW21.*闇の術師・ゴーレム・悪魔.*精鋭.*1%/);
      await page.waitForFunction(()=>getComputedStyle(document.querySelector('#doorVista .clue-gem')).backgroundImage.includes('abyss-clues.png'));
      assert.equal(await page.locator('#doorList .clue-gem').count(),3);
      await tap('#closeDoors');await tap('#closeMap');await tap('#btnGo');
      await page.evaluate(()=>{
        P.need=1e9;P.inv=1e5;
        P.lv=50;for(let i=0;i<EVO_MAX;i++)evolve();
        beginWave(100);spawnBoss();kill(S.boss,'slash');S.chest.tier=2;S.pending=0;
      });
      // テスト用の確定ドロップで装備・秘宝の2ページが、それぞれ確認を待つことを検証。
      await page.evaluate(()=>{
        const roll=Relics.roll;
        Relics.roll=()=>{Relics.roll=roll;return {id:Relics.normalTotal,first:true,saved:true};};
      });
      await tap('#chestLatch');
      for(const [pageName,selector] of [['equipment','.chest-result'],['relic','.chest-secret']]){
        await page.waitForSelector('#chestContinue:visible');
        assert(await page.evaluate(()=>{
          const before=S.t;
          update(600);TreasureView.frame();
          return S.floor===100&&S.t===before&&S.mode==='play'&&!S.chest.done;
        }));
        assert(await page.locator(selector).evaluate(el=>!el.hidden&&Number(getComputedStyle(el).opacity)===1));
        await shot(pageName);
        await tap('#chestContinue');
      }
      await page.waitForSelector('#gateDialog[open]');
      assert.doesNotMatch(await page.textContent('#gateDialog'),/手がかり|精鋭|1%/);
      assert.match(await page.textContent('#gateText'),/通常編.*帰還.*無限編/s);
      assert(await page.isHidden('#gateNext'));
      await shot('rule');
      await tap('#gateReturn');await tap('#retryEndless');
      assert.match(await page.textContent('#endlessBuild'),/W1.*Lv.1/);
      await shot('endless');
      await tap('#startEndless');await page.waitForFunction(()=>S.mode==='play'&&!!S.endless);
      assert.deepEqual(await page.evaluate(()=>[S.floor,P.lv,P.evoS,P.weapon.fl,S.allies.length]),[1,1,0,1,0]);
      await page.waitForFunction(()=>$('floorTxt').textContent==='∞ W1');
      await tap('#btnPause');await shot('endless-start');await tap('#btnResume');
      await checkDrop(false);
      await page.waitForSelector('#clueHUD:not([hidden])');
      assert.match(await page.textContent('#clueHUD'),/W25/);
      await page.evaluate(()=>{
        for(const [id,dx,dy] of [['golem',-156,-154],['darkmage',139,-231],['fiend',165,83],['ghost',-110,224]]){
          spawnEnemy(id,{pos:{x:P.x+dx,y:P.y+dy},elite:false});
        }
        addHz({k:'circle',x:P.x+78,y:P.y+166,r:50,c:'#9eedff',dmg:1,delay:1.9});
      });
      await page.waitForTimeout(690);
      await shot('field');
      await page.waitForFunction(()=>!!Art.sheet('guardians')&&!!Art.sheet('escorts'));
      await page.evaluate(()=>{beginWave(25);spawnBoss();});
      assert.equal(await page.evaluate(()=>S.boss.id),'tidewyrm');
      await page.waitForTimeout(420);
      assert(await page.isVisible('#clueHUD'));
      await shot('hunt');
      await page.evaluate(()=>{kill(S.boss,'slash');S.pending=0;});
      await page.waitForSelector('#boxGrade:visible,#waveChests:visible');
      assert(await page.isHidden('#clueHUD'));
      assert(await page.evaluate(()=>!S.clue&&SAVE.abyss.secured===1));
      await shot('chest');
      // 無限編W21で手がかりの抽選を試した敵からも箱が落ちる。最後のボス箱まで保管する。
      await tap(await page.isVisible('#waveChests')?'[data-wave-action="store"]':'#packChest');
      await page.waitForSelector('#gateDialog[open]');
      assert.match(await page.textContent('#gateText'),/潮騒の雫/);
      await shot('secured');
      await tap('#gateReturn');await tap('#overAbyss');
      await page.waitForFunction(()=>document.getElementById('doorVista').offsetWidth>0);
      await page.waitForTimeout(800);
      await shot('open');
      assert.match(await page.textContent('#doorRule'),/不死鳥の羽根.*灰燼の炉心/);
      assert(await page.locator('.next-clue').evaluate(el=>el.offsetHeight<=28));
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
      await page.evaluate(()=>{beginWave(15);clearWave(true);checkFloor(5);});
      await page.waitForSelector('#gateDialog[open]');
      assert.match(await page.textContent('#gateTitle'),/静寂の鐘楼を突破/);
      assert.match(await page.textContent('#gateText'),/W21.*W25/);
      await shot('waypoint');
      await tap('#gateNext');
      assert.deepEqual(await page.evaluate(()=>[S.floor,S.realm.gate]),[16,0]);
      await checkDrop(true);
      await page.waitForSelector('#overAbyss:visible');
      assert.match(await page.textContent('#overAbyss'),/不死鳥の羽根.*失った/);
      assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem(SAVE_KEY)).abyss),{secured:1,opened:[1,0,0],best:[15,0,0]});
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
        await page.waitForTimeout(900);await shot('crown');
        await tap('#doorEnter');await tap('#btnGo');
        assert.deepEqual(await page.evaluate(()=>[S.floor,S.realm,S.theme.name]),[1,{gate:2,depth:1},'星屑の回廊']);
      }
      await page.waitForFunction(()=>!!Art.sheet('guardians')&&!!Art.sheet('escorts'));
      for(const [id,name] of ['tidewyrm','pyrebird','starregent'].entries()){
        const boss=await page.evaluate(id=>{
          S.enemies=[];S.eshots=[];S.shots=[];S.fx=[];S.texts=[];
          beginWave(25);S.clue={id,target:25};spawnBoss();P.need=1e9;
          S.spawnT=20;P.inv=20;P.atkT=20;
          S.boss.patT=0;
          return S.boss.id;
        },id);
        assert.equal(boss,name);
        await page.waitForFunction(()=>S.boss&&!S.boss.rage&&S.hz.length>0&&$('clueHUD').textContent.includes(S.boss.def.hint));
        const pair=await page.evaluate(()=>S.enemies.filter(e=>e.def.escort!=null&&!e.dead)
          .map(e=>[e.def.escort,e.st,e.minion]));
        assert.deepEqual(pair,[[id,'chase',true],[id,'chase',true]]);
        await page.evaluate(()=>{S.boss.hp=S.boss.maxHp*.4;});
        await page.waitForFunction(()=>S.boss?.rage&&$('clueHUD').textContent.includes('＋5体'));
        const count=()=>page.evaluate(()=>S.enemies.filter(e=>!e.dead&&e.minion&&e.rage&&e.def.escort===S.boss.def.guardian).length);
        assert.equal(await count(),7);
        assert(await page.evaluate(()=>$('clueHUD').getBoundingClientRect().right<=innerWidth));
        await shot(name+'-rally');
        await page.evaluate(()=>{S.boss.st='chase';S.boss.patT=0;});
        await page.waitForFunction(()=>S.enemies.filter(e=>!e.dead&&e.rage&&e.minion).length===9);
        assert.equal(await count(),9);
        await shot(name+'-rage');
      }
      await page.evaluate(()=>$('openBook').click());
      for(const name of ['tidewyrm','pyrebird','starregent','reefdrake','emberwing','starsentry']){
        assert(await page.evaluate(name=>{
          $('bookGrid').querySelector('[data-monster="'+name+'"]').click();
          const d=BOSS_BY_ID[name]||ENEMIES[name],text=$('bookPage').textContent;
          const origin=d.escort!=null?Abyss.guardians[d.escort].name:Abyss.key(d.guardian);
          return text.includes(d.skill)&&text.includes(origin)&&!!$('largeBeast');
        },name));
      }
      assert.deepEqual(errors,[]);
      console.log(live?'Public':'Local',width,'OK: W100, endless and gate W21, W25 guardians, 2 to 7 to 9 escorts, rage HUD, book, chest, return, unlock, reload, level-up, lost clue, retry');
      await ctx.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
