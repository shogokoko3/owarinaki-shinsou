'use strict';
// 実セーブ・音声出力・端末の振動モーターを使わず、開封と振動要求の同期を検証する。
const {chromium}=require('playwright-core'), assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'..');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try {
    for (const [mode,width,height] of [['auto',390,844],['tap',390,844],['none',320,568]]) {
      const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});
      const page=await ctx.newPage(), errors=[];
      page.setDefaultTimeout(6500);
      page.on('pageerror',err=>errors.push(err.message));
      await page.route('**/*',r=>{
        const u=new URL(r.request().url()), file=path.resolve(root,u.pathname.slice(1)||'index.html');
        if (u.hostname!=='chest.test' || !file.startsWith(root+path.sep) || !fs.existsSync(file)) return r.abort();
        return r.fulfill({path:file});
      });
      await page.addInitScript(mode=>{
        window.pulses=[];
        Object.defineProperty(navigator,'vibrate',{value:mode==='auto'?pattern=>{
          if (window.blocked) throw Error('blocked');
          pulses.push(pattern);
          return true;
        }:undefined});
        if (mode==='tap') Object.defineProperty(HTMLInputElement.prototype,'switch',{value:true});
        if (mode==='none') Object.defineProperty(navigator,'maxTouchPoints',{value:0});
        const key='owarinaki-shinsou-v1';
        if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify({muted:true,voice:false,sound:false,music:false}));
      },mode);
      const tap=selector=>page.tap(selector);
      const settings=async()=>{await tap('#btnStart:enabled');await tap('#openSettings');};
      await page.goto('http://chest.test/?mute=1');
      await settings();
      assert.equal(await page.isDisabled('#chestHaptics'),mode==='none');
      assert.equal(await page.isVisible('#testHaptics'),mode==='auto');
      assert.equal(await page.isVisible('#testTouch'),mode==='tap');
      assert(await page.locator('#settings').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      if (mode==='tap') {
        await tap('#testTouch');
        assert(await page.isChecked('#testTouch input'));
        await tap('#chestHaptics');
        assert(await page.isDisabled('#testTouch input'));
        await tap('#chestHaptics');
      }
      if (mode==='auto') {
        await tap('#testHaptics');
        assert.deepEqual(await page.evaluate(()=>pulses),[[36,52,70]]);
        await tap('#chestHaptics');
        assert(await page.isDisabled('#testHaptics'));
        await page.reload();
        await settings();
        assert.equal(await page.getAttribute('#chestHaptics','aria-checked'),'false');
      }
      await tap('#closeSettings');await tap('#btnDungeon');await tap('#btnGo');
      await page.waitForFunction(()=>S.mode==='play');
      await page.evaluate(()=>{
        window.update=()=>{};
        P.need=1e8;
        window.cues=[];
        window.sfx=name=>{if (name==='treasure'||name==='unseal') cues.push(name);};
        window.step=t=>{S.breakT=S.breakMax-t;TreasureView.frame();};
        window.chest=(tier,id)=>{
          beginWave(5);spawnBoss();kill(S.boss,'slash');S.pending=0;
          S.chest.tier=tier;
          S.chest.relic=id==null?null:{id,first:true,saved:true};
          step(.6);
        };
      });
      if (mode==='auto') {
        assert.deepEqual(await page.evaluate(()=>{chest(2,0);step(3);return pulses;}),[]);
        await tap('#btnPause');await tap('#pauseSettings');await tap('#chestHaptics');await tap('#closeSettings');
        assert.deepEqual(await page.evaluate(()=>{
          resume();step(3.1);
          for (const [tier,t] of [[0,.82],[1,1],[2,1.22]]) {
            chest(tier);step(t-.01);
            if (pulses.length!==tier) throw Error('early pulse');
            step(t+.01);step(t+.05);
          }
          openPause();TreasureView.frame();resume();step(2);
          return pulses;
        }),[[40],[36,52,70],[48,55,48,60,115],0]);
        assert.deepEqual(await page.evaluate(()=>{
          pulses.length=0;
          for (const id of [0,Relics.normalTotal]) {
            chest(0,id);step(1);step(2.75);step(2.77);step(3);
          }
          window.blocked=true;chest(1);step(1.5);
          return pulses;
        }),[[40],[85],[40],[65,65,125]]);
        assert.deepEqual(await page.evaluate(()=>{
          window.blocked=false;pulses.length=0;
          chest(2);step(1.3);
          Object.defineProperty(document,'hidden',{value:true,configurable:true});
          document.dispatchEvent(new Event('visibilitychange'));
          chest(1);step(1.1);
          delete document.hidden;
          step(2);
          return pulses;
        }),[[48,55,48,60,115],0]);
      } else {
        const before=await page.evaluate(()=>{chest(0);return [S.bounty,S.gain,S.chest.loot.length];});
        assert.equal(await page.isVisible('#chestLatch'),mode==='tap');
        if (mode==='tap') {
          await tap('#chestLatch');
          await page.waitForFunction(()=>cues.length===1);
          assert(await page.isHidden('#chestTap'));
        }
        assert.deepEqual(await page.evaluate(()=>{step(2);return [S.bounty,S.gain,S.chest.loot.length];}),before);
        assert.deepEqual(await page.evaluate(()=>{chest(1);step(2);return [cues,pulses];}),[['treasure','treasure'],[]]);
      }
      assert.deepEqual(errors,[]);
      console.log('Chest feedback OK:',mode,width,height);
      await ctx.close();
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
