'use strict';
// 一時ブラウザ内だけで回収数を固定し、実際のタップで開封・保管・履歴を確認。
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),live=!!process.env.CHESTS_LIVE;
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    for(const [width,height] of [[390,844],[320,568]]){
      const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
      const page=await ctx.newPage(),errors=[];
      if(width===390)await page.addInitScript(()=>{
        Object.defineProperty(navigator,'vibrate',{value:undefined});
        Object.defineProperty(HTMLInputElement.prototype,'switch',{value:true});
      });
      page.setDefaultTimeout(live?30000:8000);
      page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
      const url=live?'https://shogokoko3.github.io/owarinaki-shinsou/':'http://wave.test/';
      await page.route('**/*',route=>{
        const uri=route.request().url();
        if(!uri.startsWith(url))return route.abort();
        if(live)return route.continue();
        const file=path.resolve(root,uri.slice(url.length).split('?')[0]||'index.html');
        return file.startsWith(root+path.sep)&&fs.existsSync(file)?route.fulfill({path:file}):route.abort();
      });
      const shot=name=>process.env.FRIEND_SHOTS?page.screenshot({path:path.join(process.env.FRIEND_SHOTS,'wave-'+width+'-'+name+'.png')}):null;
      const tap=selector=>page.tap(selector);
      const action=(op,i)=>tap('[data-wave-action="'+op+'"]'+(i==null?'':'[data-index="'+i+'"]'));
      const fits=()=>page.locator('#waveChests').evaluate(p=>p.scrollHeight<=p.clientHeight+1&&
        [...p.querySelectorAll('.wave-grid,button,.wave-list,.wave-report')].every(el=>el.scrollWidth<=el.clientWidth+1));
      await page.goto(url+'?mute=1',{waitUntil:'domcontentloaded'});
      await tap('#btnStart:enabled');await tap('#btnDungeon');await tap('#btnGo');
      await page.evaluate(()=>{
        P.need=4500;P.xp=355;P.lv=16;P.inv=1e5;
        window.testChests=(floor,tiers)=>{
          beginWave(floor);
          const rng=Math.random;
          try{
            Math.random=()=>0;
            tiers.forEach((tier,i)=>{
              Treasure.fieldDrop({elite:i%2,x:P.x,y:P.y,def:{name:['スライム','ゴーレム','闇の術師'][i%3]}});
              S.chestQueue.at(-1).tier=tier;
            });
          }finally{Math.random=rng;}
          clearWave();S.pending=0;
        };
        testChests(6,[0,1,2,0,0,1,0,0,0,0,1,0,0]);
        window.coinsBefore=SAVE.gold;window.timeBefore=S.t;
        Relics.roll=()=>undefined;
      });
      await page.waitForSelector('#waveChests:visible');
      if(width===390)assert.equal(await page.locator('#waveChests input[switch]').count(),2);
      assert.deepEqual(await page.locator('#waveChests .wave-icon').evaluateAll(icons=>{
        const rows={};
        for(const icon of icons){
          if(icon.textContent.trim()||!icon.querySelector('.box-art'))throw Error('Not an icon');
          const y=Math.round(icon.getBoundingClientRect().top);
          rows[y]=(rows[y]||0)+1;
        }
        return Object.values(rows);
      }),[5,5,3]);
      assert(await fits());
      await shot('list');
      await tap('#btnPause');await tap('#btnResume');
      await action('select',2);
      await action('select',0);
      await action('pack',0);assert.equal(await page.evaluate(()=>SAVE.chests['10:0']),1);
      await action('select',1);
      await action('open',1);
      await page.waitForSelector('#chestContinue:visible');
      assert(await page.evaluate(()=>S.t===timeBefore&&S.chest.tier===1&&S.chest.loot.length===3));
      await shot('single');await tap('#chestRewards');
      assert.equal(await page.locator('#waveChests .wave-gear>div').count(),3);
      await action('finish');
      await page.waitForSelector('#waveChests:visible');
      assert.equal(await page.locator('[data-wave-action="select"]').count(),11);
      await shot('mixed');
      await action('report');await action('back');
      await page.evaluate(()=>{
        let n=0;
        window.cues=[];
        window.scenes=[];
        const stage=document.querySelector('.chest-stage');
        const observer=new MutationObserver(()=>{
          const row=stage.querySelector('.chest-row');
          if(!row)return;
          const phase=row.dataset.phase,arts=[...row.querySelectorAll('.box-art')];
          const rects=arts.map(art=>art.getBoundingClientRect());
          const aligned=rects.every((r,i)=>r.left>=0&&r.right<=innerWidth&&r.width>0&&
            (!i||r.left>=rects[i-1].right-.1&&Math.abs(r.top-rects[0].top)<.1));
          scenes.push([phase,arts.length,arts.filter(a=>a.viewBox.baseVal.y===490).length,aligned]);
        });
        observer.observe(stage,{childList:true,subtree:true,attributes:true,attributeFilter:['data-phase']});
        window.stopScenes=()=>observer.disconnect();
        window.sfx=(name,tier)=>{if(name==='treasure'||name==='unseal')cues.push([name,tier]);};
        Relics.roll=(wave,box,tier)=>{
          if(n++>=2)return;
          const id=tier?Relics.normalTotal:0;
          return {id,first:Relics.acquire(SAVE,id,wave),saved:writeSave()};
        };
      });
      await action('all');
      await page.waitForFunction(()=>cues.length===1);
      await page.waitForTimeout(400);await shot('batch');
      await tap('#btnPause');
      const paused=await page.evaluate(()=>S.chest.wait);
      await page.waitForTimeout(160);assert.equal(await page.evaluate(()=>S.chest.wait),paused);
      await tap('#btnResume');
      await page.waitForSelector('.chest-row[data-phase="revealed"]');
      await page.waitForTimeout(350);await shot('relics');
      await page.waitForSelector('[data-wave-action="finish"]');
      assert.deepEqual(await page.evaluate(()=>{stopScenes();return scenes;}),[
        ['sealed',5,0,true],['opened',5,5,true],['unsealing',5,3,true],['revealed',5,5,true],
        ['sealed',5,0,true],['opened',5,5,true],['sealed',1,0,true],['opened',1,1,true]
      ]);
      assert.deepEqual(await page.evaluate(()=>cues),[
        ['treasure',2],['unseal',1],['treasure',1],['treasure',0]
      ]);
      assert(await fits());assert.equal(await page.locator('#waveChests .wave-relic').count(),2);
      assert(await page.evaluate(()=>{
        const boxes=S.chestRound.boxes;
        const gold=boxes.reduce((s,b)=>s+(b.gold||0),0);
        update(600);TreasureView.frame();
        return boxes[0].packed&&!boxes[0].opened&&S.chestRound.batch.rows.length===3&&S.t===timeBefore&&
          SAVE.gold===coinsBefore+gold&&S.chestGold===SAVE.gold-coinsBefore&&
          document.querySelector('#waveChests .wave-gold b').textContent==='+'+gold.toLocaleString('ja-JP')+' G'&&
          document.querySelectorAll('#waveChests .wave-gear>div').length===boxes.flatMap(b=>b.loot).length&&
          !Treasure.openAll()&&!Treasure.packAll()&&S.chestQueue.length===0&&!S.chest.done;
      }));
      await shot('result');
      const last=page.locator('#waveChests .wave-gear>div').last();
      await last.scrollIntoViewIfNeeded();
      assert(await last.evaluate(el=>el.getBoundingClientRect().bottom<=document.querySelector('#waveChests footer').getBoundingClientRect().top+1));
      await tap('#btnPause');await tap('#btnResume');await page.waitForSelector('[data-wave-action="finish"]:visible');
      await action('finish');await page.waitForFunction(()=>S.floor===7);
      await page.evaluate(()=>testChests(7,[1,0,0,1,1,2,0,0]));
      await action('store');
      await page.waitForFunction(()=>S.floor===8);
      assert.deepEqual(await page.evaluate(()=>[S.packed,S.chestLog.length,SAVE.chests['10:0'],SAVE.chests['10:1'],SAVE.chests['10:2']]),[9,2,5,3,1]);
      await tap('#btnPause');await tap('#pauseEvo .wave-history>summary');
      assert.equal(await page.locator('#pauseEvo .wave-history>details').count(),2);
      await tap('#pauseEvo .wave-history>details:last-child>summary');
      await page.waitForSelector('#pauseEvo .wave-history .wave-gear');
      assert.equal(await page.locator('#pauseEvo .wave-history .wave-icon').count(),13);
      await shot('history');
      await tap('#btnResume');await page.evaluate(()=>onDeath(true));
      await page.waitForSelector('#overStats .wave-history:visible');
      assert.equal(await page.locator('#overStats .wave-history>details').count(),2);
      await tap('#overStats .wave-history>summary');await shot('end');
      assert.deepEqual(errors,[]);
      console.log(live?'Public':'Local',width,'wave chests: mixed storage, simultaneous 5+5+1 reveals, 2 relics, rewards, wait and history OK');
      await ctx.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
