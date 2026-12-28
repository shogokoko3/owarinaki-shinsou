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
      const reload=async()=>{
        await page.reload({waitUntil:'domcontentloaded'});
        await page.waitForSelector('#btnStart:enabled');
        assert.equal(await page.innerText('#btnStart'),'冒険を再開');
        await tap('btnStart');
      };
      await page.goto(url+'?mute=1&resumeTest=1',{waitUntil:'domcontentloaded'});
      await tap('btnStart:enabled');
      await read(()=>{
        SAVE=Training.load({...SAVE,town:{inn:5,smith:5,market:5,stars:5,clock:5,portForge:5}});
        SAVE.smithy.gear.warrior={weapon:8,armor:5};
        SAVE.smithy.marks['warrior/weapon']=2;
        writeSave();
      });
      await tap('btnDungeon');await tap('btnGo');await tap('tripGo');
      await page.context().setOffline(true);
      await read(()=>{
        P.hp=19;
        const e=S.enemies[0];
        addSub('blades');P.subs[0].hit.set(e,S.t);
        shoot({x:P.x,y:P.y,vx:0,vy:0,dmg:8,ty:'pierce',pierce:Infinity,hit:new Set([e]),prey:e});
        openPause();
        const real=Storage.prototype.setItem;
        try {
          Storage.prototype.setItem=()=>{throw Error('quota')};
          Adventure.suspend();
          if(!P || S.mode!=='paused'||!$('suspendStatus').classList.contains('loss'))throw Error('failed save left game');
        } finally {Storage.prototype.setItem=real}
        writeSave();
      });
      await shot('pause');
      await tap('btnSuspend');await shot('title');
      await page.context().setOffline(false);
      assert(await read(()=>Adventure.waiting()&&!P&&!Adventure.portable(savedCopy).includes('"adventure":')));
      await reload();
      assert.deepEqual(await read(()=>[S.mode,P.hp,P.weapon.plus,P.weapon.seal,Forge.stock('warrior'),
        P.subs[0].hit.has(S.enemies[0]),S.shots.at(-1).hit.has(S.enemies[0]),
        S.shots.at(-1).prey===S.enemies[0],S.shots.at(-1).pierce===Infinity]),
        ['paused',19,8,3,{},true,true,true,true]);
      await tap('btnGiveUp');await tap('returnConfirm');await page.waitForSelector('#over');
      assert.deepEqual(await read(()=>[Forge.stock('warrior'),!!SAVE.travel,!!JSON.parse(savedCopy).adventure]),
        [{weapon:8,armor:5},false,false]);
      console.log(width,'suspend, forge, marks, targets, return OK');
      await tap('btnRetry');await tap('tripGo');
      const choice=await read(()=>{
        P.lv=10;S.pending=1;openLevelUp();writeSave();
        return $('luCards').textContent;
      });
      await reload();
      assert.equal(await read(()=>$('luCards').textContent),choice);
      assert.equal(await read(()=>S.pending),0);
      await page.tap('#luCards button');await tap('luConfirm:enabled');
      await reload();
      assert(await read(()=>S.mode==='evolve'&&P.evoS===1&&EVOS.warrior.includes(P.evo)));
      await tap('btnEvoOk:enabled');
      await read(()=>{
        S.chestQueue=[0,1,2].map(tier=>({tier,field:true,floor:5,sourceFloor:1,boss:'スライム',opened:false,wait:0,loot:[]}));
        Adventure.transaction(()=>clearWave(false));
      });
      await reload();
      assert(await read(()=>S.chest===S.chestRound.boxes[0]&&S.chestRound===S.chestLog.at(-1)&&!S.chest.opened));
      const totals=await read(()=>{
        const item=S.chestQueue[0],real=Storage.prototype.setItem;
        try {
          Storage.prototype.setItem=()=>{throw Error('quota')};
          if(Treasure.pack(item)||item.packed||S.chestQueue[0]!==item)throw Error('pack rollback');
        }finally{Storage.prototype.setItem=real}
        if(!Treasure.pack(item)||!Treasure.openAll())throw Error('pack/open');
        return [SAVE.gold,S.chestGold,P.bag.length,JSON.stringify(SAVE.chests),S.packed];
      });
      await reload();
      assert(await read(()=>!Treasure.openAll()&&!Treasure.pack(S.chest)&&
        S.chestRound.batch.rows[0].boxes[1]===S.chest&&S.chestRound.boxes[1].packed));
      assert.deepEqual(await read(()=>[SAVE.gold,S.chestGold,P.bag.length,JSON.stringify(SAVE.chests),S.packed]),totals);
      await read(()=>{
        S.chest.wait=20;Treasure.advance(S.chest);
        countDamage({hp:18},'slash',50);
        P.hp=1;P.inv=0;P.revive=false;P.up.gateRevive=0;
        const real=Storage.prototype.setItem;
        try {
          Storage.prototype.setItem=()=>{throw Error('quota')};
          hurtPlayer(100,'テスト攻撃');
        } finally {Storage.prototype.setItem=real}
      });
      await page.waitForSelector('#over');
      await tap('retrySave');
      assert(await read(()=>SAVE.runHistory.length===2&&SAVE.runHistory[0].damage.slash>=18&&
        $('runAnalysis').textContent.includes('テスト攻撃')&&$('retrySave').disabled));
      await page.tap('#runAnalysis summary');await shot('history');
      assert(await read(()=>!SAVE.travel&&!JSON.parse(savedCopy).adventure&&!Forge.stock('warrior').weapon));
      console.log(width,'level choices, evolution, chest identity, failed write, batch, death OK');
      if(width===390){
        const count=await read(()=>{
          let n=0;
          for(const c of CLASSES) for(const ev of EVOS[c.id]){
            startGame(c.id,null,{});
            P.lv=50;P.evo=ev;P.evoI=EVOS[c.id].indexOf(ev);P.evoS=5;buildTraits();Allies.levelUp();
            S.endless=ev.id;S.clue={id:1,target:25};beginWave(25);spawnBoss();
            for(let i=0;i<45;i++)update(1/60);
            if(ev.id==='kensei')PathAttacks.cleave(0,90,1);
            const timers=S.path?.timers.length;
            openPause();Adventure.suspend();
            if(!Adventure.restore()||S.boss.def!==Abyss.guardianFor(25)||!S.enemies.includes(S.boss)||
                timers!==S.path?.timers.length||!S.allies.every(a=>typeof a.role.act==='function')||P.evo!==ev)throw Error(ev.id);
            resume();for(let i=0;i<25;i++)update(.02);draw();n++;
          }
          return n;
        });
        assert.equal(count,24);
        console.log('All 24 evolutions, allies and abyss guardian OK');
        const gateGold=await read(()=>{
          startGame('warrior',null,{});
          beginWave(100);S.cleared=100;
          S.chest={returnGold:800,opened:true,done:true};
          if(!Journey.finishArea()||!writeSave())throw Error('gate save');
          return SAVE.gold;
        });
        await reload();
        assert(await read(()=>S.mode==='gate'&&$('gateDialog').open));
        await tap('gateReturn');await page.waitForSelector('#over');
        assert(await page.evaluate(before=>S.victory&&!JSON.parse(savedCopy).adventure&&
          SAVE.gold-before===SAVE.runHistory[0].gold&&SAVE.gold-before>=800,gateGold));
        console.log('W100 return bonus settled once OK');
        await read(()=>{
          startGame('warrior',null,{});
          P.hp=33;S.t+=6;
          Adventure.transaction(()=>{});
          if(JSON.parse(JSON.parse(savedCopy).adventure.body).player.hp!==33)throw Error('autosave');
          window.dispatchEvent(new Event('blur'));
          Adventure.suspend();
          if(localStorage.getItem(SAVE_KEY+'-recovery')!==savedCopy)throw Error('missing backup');
          localStorage.setItem(SAVE_KEY,'{"interrupted":');
        });
        await page.reload({waitUntil:'domcontentloaded'});
        await page.waitForSelector('#restoreBackup');
        assert(await read(()=>!writeSave()&&localStorage.getItem(SAVE_KEY)==='{"interrupted":'));
        page.once('dialog',d=>d.accept());
        await Promise.all([page.waitForEvent('domcontentloaded'),tap('restoreBackup')]);
        await tap('btnStart:enabled');
        assert(await read(()=>P.hp===33&&S.mode==='paused'&&SAVE.runHistory.length===3));
        await tap('pauseSettings');await page.tap('#runHistory summary');
        await page.tap('#runHistory details:first-of-type summary');await shot('log');
        await tap('closeSettings');
        await read(()=>{
          const newer=JSON.stringify({...JSON.parse(savedCopy),gold:SAVE.gold+50});
          localStorage.setItem(SAVE_KEY,newer);
          dispatchEvent(new StorageEvent('storage',{key:SAVE_KEY,newValue:newer}));
          if(writeSave()||localStorage.getItem(SAVE_KEY)!==newer||!$('staleSave')?.open)throw Error('stale state');
        });
        console.log('Periodic save, blur, corruption, recovery, history and conflict OK');
      }
      assert.deepEqual(errors,[]);
      await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
