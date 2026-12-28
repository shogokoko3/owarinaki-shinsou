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
        window.testChests=(floor,tiers,interleave=false)=>{
          beginWave(floor);
          const rng=Math.random;
          try{
            tiers.forEach((tier,i)=>{
              let roll=0;
              Math.random=()=>roll++===0?0:[.9,.1,0][tier];
              Treasure.fieldDrop({elite:i%2,x:P.x,y:P.y,def:{name:['スライム','ゴーレム','闇の術師'][i%3]}});
              Math.random=rng;
              if(interleave&&i<2)gotItem(makeItem('armor',1,0,P.cls));
            });
          }finally{Math.random=rng;}
          clearWave();S.pending=0;
        };
        SAVE.keepUp=false;SAVE.autoSalv=0;SAVE.detailHud=true; // 素材の内訳まで表示して通知を照合する
        testChests(6,[0,1,2,0,0,1,0,0,0,0,1,0,0],true);
        window.notices=[...$('toasts').children].map(el=>el.textContent);
        SAVE.keepUp=true;SAVE.autoSalv=-1;
        // 開封前から入っていた防具と、先に開けた箱から得た品を両方入れ替える。
        P.bag=Array.from({length:bagCapacity()},()=>({...makeItem('armor',1,0,P.cls),hp:1,arm:0}));
        window.beforeLoot={...SAVE.smithy,xp:P.xp,salvaged:S.salvN};
        window.coinsBefore=SAVE.gold;window.timeBefore=S.t;
        Relics.roll=()=>undefined;
      });
      await page.waitForSelector('#waveChests:visible');
      assert.deepEqual(await page.evaluate(()=>notices),[
        '宝箱を回収 ×13　大当たり 1・当たり 3','自動分解 ×2（経験値 +8）鍛鉄 +2　強化石 +2'
      ]);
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
          // 最初のフレームの位相に依存せず、震えの左右両端でも重ならないこと。
          const original=row.style.getPropertyValue('--shake');
          const aligned=[original,'-2px','2px'].every(offset=>{
            row.style.setProperty('--shake',offset);
            const rects=arts.map(art=>art.getBoundingClientRect());
            return rects.every((r,i)=>r.left>=0&&r.right<=innerWidth&&r.width>0&&
              (!i||r.left>=rects[i-1].right-.1&&Math.abs(r.top-rects[0].top)<.1));
          });
          row.style.setProperty('--shake',original);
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
      const payout=await page.evaluate(()=>({
        count:S.salvN-beforeLoot.salvaged,capacity:bagCapacity(),xp:P.xp-beforeLoot.xp,
        iron:SAVE.smithy.iron-beforeLoot.iron,stone:SAVE.smithy.stone-beforeLoot.stone
      }));
      assert.equal(payout.count,30);
      const summary=await page.locator('#waveChests .smith-result').innerText();
      assert(summary.includes('分解 '+payout.count+'点（かばんから入れ替え '+payout.capacity+'点）'));
      assert(summary.includes('経験値 +'+payout.xp+'　鍛鉄 +'+payout.iron+'　強化石 +'+payout.stone));
      // 画面の並び順と、各ボタンに紐づく装備の両方を確認する。
      assert(await page.evaluate(()=>{
        const rows=[...document.querySelectorAll('#waveChests .wave-gear>div')];
        const kept=S.chestRound.boxes.filter(b=>b.opened).flatMap(b=>b.loot)
          .map(r=>r.item).filter(it=>P.bag.includes(it)||P[it.slot]===it);
        kept.sort((a,b)=>upRatio(b)-upRatio(a));
        return kept.length>1 && rows.length>kept.length && rows.every((row,i)=>{
          const button=row.querySelector('button');
          return i<kept.length ? button?.innerText.includes(upPercent(kept[i])) : !button;
        });
      }));
      await tap('#waveChests .wave-gear button');
      assert(await page.evaluate(()=>{
        const items=S.chestRound.boxes.filter(b=>b.opened).flatMap(b=>b.loot)
          .map(r=>r.item).filter(it=>P.bag.includes(it));
        return items.includes(selectedItem()) && upRatio(selectedItem())===Math.max(...items.map(upRatio));
      }));
      await tap('#bagClose');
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
      assert.equal(await page.locator('#pauseEvo .wave-history .smith-result').innerText(),summary);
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
