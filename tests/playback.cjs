'use strict';
// NODE_PATHにplaywright-coreのあるディレクトリを指定。実セーブとは別のオリジンで、音声出力を消して計測する。
const {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const shots=process.env.BGM_SHOTS;
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--autoplay-policy=no-user-gesture-required']});
  try{
    const errors=[];
    for(const [width,height,session] of [[390,844,'supported'],[320,568,'missing'],[430,932,'blocked']]){
      const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});
      const page=await ctx.newPage();
      page.setDefaultTimeout(5500);
      const music=[];
      let failed=false,release;
      const held=new Promise(resolve=>{release=resolve;});
      page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
      page.on('console',m=>{if(m.type()==='warning'&&m.text().includes('BGM')){console.log(m.text());errors.push(m.text());}});
      await page.route('**/*',route=>{
        const u=new URL(route.request().url()),file=path.resolve(root,u.pathname.slice(1)||'index.html');
        if(u.hostname!=='audio.test'|| !file.startsWith(root+path.sep)|| !fs.existsSync(file))return route.abort();
        if(u.pathname.startsWith('/audio/piano/')){
          music.push(path.basename(file));
          if(file.endsWith('I.mp3'))return held.then(()=>route.fulfill({path:file})).catch(()=>{});
          if(failed && file.endsWith('F.mp3'))return route.fulfill({status:404,body:''});
        }
        return route.fulfill({path:file});
      });
      await page.addInitScript(mode=>{
        // Chromeで用途指定の可否と、Web Audioの開始・復帰時点の設定を検証する。
        const probe=window.audioProbe={type:'auto',created:[],resumed:[]};
        Object.defineProperty(navigator,'audioSession',{value:mode==='missing'?undefined:{
          get type(){return probe.type;},
          set type(value){
            if(mode==='blocked')throw new DOMException('blocked','InvalidStateError');
            probe.type=value;
          }
        }});
        window.AudioContext=class extends AudioContext {
          constructor(...args){probe.created.push(probe.type);super(...args);}
          resume(){probe.resumed.push(probe.type);return super.resume();}
        };
        const key='owarinaki-shinsou-v1';
        if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
          homeMusic:mode==='supported'?undefined:'homeG',music:false,sound:false,voice:false,gold:1234
        }));
      },session);
      const expectedType=session==='supported'?'ambient':'auto';
      const tap=sel=>page.locator(sel).first().tap();
      const check=async sel=>assert(await page.locator(sel).evaluate(el=>el.scrollWidth<=el.clientWidth+1),width+' '+sel);
      const snap=async name=>{if(shots)await page.screenshot({path:path.join(shots,'bgm-'+name+width+'.png')})};
      const start=async()=>{
        await page.waitForFunction(()=>!document.getElementById('btnStart').disabled);
        await page.waitForFunction(()=>document.getElementById('loadError').hidden);
      };
      const scene=async id=>page.waitForFunction(key=>BGM.sg===SONGS[key] && BGM.step>0,id);
      const audible=async()=>page.waitForFunction(()=>{
        const wave=new Float32Array(meter.fftSize);
        meter.getFloatTimeDomainData(wave);
        return wave.some(v=>Math.abs(v)>.0001);
      });
      await page.goto('http://audio.test/?gold=normal');
      await start();
      assert(await page.evaluate(()=>!SND.ctx));
      await tap('#btnStart');await check('#home');
      assert(await page.evaluate(()=>$('home').scrollHeight<=$('home').clientHeight));
      assert.deepEqual(await page.locator('.home-menu button:visible').allTextContents().then(a=>a.map(t=>t.replace(/\s/g,''))),
        ['戦いの準備をする','育成','街の復興','鍛冶屋','魔物図鑑','秘宝図鑑','ランキング','市場','フレンド','実装予定ギルド','設定']);
      assert.equal(await page.textContent('#home [data-balance]'),'1,234 G');
      await snap('home');
      await tap('#openTown');await page.waitForSelector('#town[open]');
      await tap('#pin-market');await tap('#townBuild');
      await page.waitForSelector('#townSheet[open]');await tap('#townCancel');
      assert(await page.evaluate(()=>SAVE.gold===1234 && Town.capacity()===12));
      await tap('#closeTown');
      await tap('#home [data-train]');await page.waitForSelector('#training[open]');await tap('#closeTrain');
      await tap('#openBook');await page.waitForSelector('#book[open] #bookGrid');await tap('#closeBook');
      await tap('#home [data-relic-book]');await page.waitForSelector('#book[open] #relicPage');await tap('#closeBook');
      await tap('#openFriends');await page.waitForSelector('#friends[open]');await tap('#friendsClose');
      await tap('#homeBack');await page.waitForSelector('#title');
      await tap('#btnStart');
      await tap('#openSettings');await check('#settings');
      await tap('#testSound');
      assert.match(await page.innerText('#soundResult'),/効果音をオン/);
      assert(await page.evaluate(()=>!SND.ctx && !SAVE.sound));
      assert.equal(await page.inputValue('#homeMusic'),'homeM');
      assert.equal(await page.locator('#homeMusic option:checked').textContent(),'月影の回廊（標準）');
      await page.waitForTimeout(150);
      assert.deepEqual(music,[]);
      assert.equal(await page.evaluate(()=>audioProbe.type),'auto');
      await tap('#titleMusic');
      await page.waitForFunction(()=>SND.ctx?.state==='running');
      await page.evaluate(()=>{
        window.meter=SND.ctx.createAnalyser();
        AudioMix.output('music').connect(window.meter);
      });
      await audible();
      assert.deepEqual(music,['M.mp3']);
      assert.deepEqual(await page.evaluate(()=>audioProbe.created),[expectedType]);
      await page.locator('#musicVolume').evaluate(el=>{
        el.value=43;el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'));
      });
      await snap('settings');
      await tap('#listen');
      const late=page.waitForRequest(req=>req.url().includes('/I.mp3'));
      await tap('[data-track="homeI"]');
      await late;
      await tap('[data-track="homeG"]');release();
      await page.waitForFunction(()=>!$('pianoSeek').disabled);
      await check('#soundRoom');await snap('preview');
      await page.locator('#pianoSeek').evaluate(el=>{el.value=23;el.dispatchEvent(new Event('input'));});
      assert(await page.evaluate(()=>GameMusic.previewState().id==='homeG' && GameMusic.previewState().time>=22.9));
      assert.equal(music.filter(f=>f==='G.mp3').length,1);
      await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
      await page.waitForFunction(()=>SND.ctx.state==='suspended');
      await page.evaluate(()=>{audioProbe.type='auto';audioProbe.resumed=[];});
      await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
      await page.waitForFunction(()=>GameMusic.previewState()?.time>=22.9);
      assert.equal(await page.evaluate(()=>audioProbe.resumed[0]),expectedType);
      await audible();
      await tap('#soundStop');
      await tap('[data-track="homeG"]');
      await page.waitForFunction(()=>GameMusic.previewState()?.time<2);
      for(const track of ['homeJ','homeL','homeK','homeM','homeN','homeO','homeP','homeQ','homeR','homeS']){
        await tap('[data-track="'+track+'"]');
        await page.waitForFunction(id=>GameMusic.previewState()?.id===id,track);
        await audible();
        if(['homeM','homeN','homeO','homeP','homeQ','homeR','homeS'].includes(track)){
          await page.evaluate(()=>GameMusic.seek(GameMusic.previewState().duration-.3));
          await page.waitForFunction(()=>GameMusic.previewState()?.time<1);
          await audible();
        }
        await tap('#setHome');
        assert.equal(await page.evaluate(()=>SAVE.homeMusic),track);
      }
      await snap('choir');
      await tap('[data-album="boss"]');
      await tap('#soundList button');
      await page.waitForFunction(()=>BGM.sg?.fury && !BGM.rage);
      await tap('#phaseFury');await page.waitForFunction(()=>BGM.grp.score===BGM.sg.fury);
      await tap('#soundClose');await tap('#closeSettings');
      await audible();
      await page.reload();await start();
      assert(await page.evaluate(()=>SAVE.homeMusic==='homeS' && SAVE.levels.music===43 && SAVE.gold===1234));
      await page.waitForFunction(()=>SND.ctx?.state==='running');
      await page.evaluate(()=>{
        window.meter=SND.ctx.createAnalyser();
        AudioMix.output('music').connect(meter);
      });
      await audible();
      assert.equal(music.at(-1),'S.mp3');
      await tap('#btnStart');
      await tap('#btnDungeon');
      await page.waitForFunction(()=>SND.ctx?.state==='running');
      assert.deepEqual(await page.evaluate(()=>audioProbe.created),[expectedType]);
      await tap('#openMap');await scene('homeC');
      await tap('#closeMap');
      await tap('#selectBook');await scene('homeA');
      await tap('#closeBook');await tap('#select [data-train]');await scene('homeE');
      await tap('#closeTrain');await tap('#btnGo');
      await page.waitForFunction(()=>BGM.sg===SONGS[S.theme.music]&&BGM.step>0);
      await page.evaluate(()=>{P.inv=999;window.meter=SND.ctx.createAnalyser();AudioMix.output('music').connect(meter);});
      await audible();
      await page.evaluate(()=>{window.songGroup=BGM.grp;beginWave(2);});
      await page.waitForTimeout(160);
      assert(await page.evaluate(()=>songGroup===BGM.grp));
      await tap('#btnBag');await page.waitForFunction(()=>S.mode==='bag' && BGM.lvl===.38);
      await page.evaluate(()=>closeBag());
      await tap('#btnPause');await page.waitForFunction(()=>BGM.lvl===.38);
      await tap('#pauseSettings');
      await tap('#titleSound');await tap('#titleVoice');
      await check('#settings');
      await tap('#muteAll');
      await page.waitForFunction(()=>['music','voice','sound'].every(k=>AudioMix.output(k).gain.value===0)&&!BGM.sg);
      await tap('#closeSettings');await tap('#btnResume');
      const before=music.length;
      await page.evaluate(()=>{beginWave(5);spawnBoss();S.boss.hp*=.48;});
      await page.waitForFunction(()=>S.boss.rage);
      await page.waitForTimeout(280);
      assert.equal(music.length,before);
      await tap('#btnPause');await tap('#pauseSettings');await tap('#muteAll');await tap('#closeSettings');
      await page.waitForFunction(()=>BGM.sg===SONGS[S.boss.id]&&BGM.grp.score===BGM.sg.fury);
      await tap('#btnResume');await audible();
      await page.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));});
      await page.waitForFunction(()=>S.mode==='paused' && !BGM.sg && SND.ctx.state==='suspended');
      await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
      await tap('#btnResume');await page.waitForFunction(()=>BGM.sg?.fury && BGM.rage);
      await page.evaluate(()=>{kill(S.boss,'slash');});
      await page.waitForFunction(()=>!BGM.sg);
      await page.evaluate(()=>{S.mode='gate';});
      await scene('homeB');
      await page.evaluate(()=>{S.mode='play';beginWave(101);});
      await page.waitForFunction(()=>BGM.sg===SONGS[S.theme.music]);
      await page.evaluate(()=>{S.mode='levelup';});
      await page.waitForFunction(()=>BGM.lvl===.38);
      await page.evaluate(()=>{S.mode='evolve';});
      await page.waitForFunction(()=>BGM.lvl===.50);
      await page.evaluate(()=>onDeath(false));await scene('homeD');
      await tap('#btnRetry');
      assert.deepEqual(await page.evaluate(()=>[S.floor,P.lv]),[1,1]);
      await page.waitForFunction(()=>BGM.sg===SONGS[S.theme.music]);
      await page.evaluate(()=>onDeath(true));await scene('homeC');
      await tap('#btnToSelect');
      failed=true;
      await tap('#selBack');await tap('#openSettings');
      await page.selectOption('#homeMusic','homeF');
      await scene('gate');
      await page.selectOption('#homeMusic','homeG');
      await page.waitForFunction(()=>!BGM.sg);
      assert(music.includes('battle.wav')&&music.includes('explore.wav'));
      await page.reload();await start();
      assert.equal(await page.evaluate(()=>SAVE.homeMusic),'homeG');
      console.log(width,session,'title, mixer, preview, save, 3 menus, W1, mute, boss, rage, resume, win, infinite, defeat, retry, retreat, fallback OK');
      await ctx.close();
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
