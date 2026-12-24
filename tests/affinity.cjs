'use strict';
// 実際の戦闘処理で発動させ、演出の途中で止めて確認する。セーブは一時プロファイル内のみ。
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const live=!!process.env.AFFINITY_LIVE,root=path.resolve(__dirname,'..');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    for(const [width,height] of [[320,568],[390,844]]){
      const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});
      const page=await context.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(live?30000:7000);
      if(!live)await page.route('**/*',r=>{
        const u=new URL(r.request().url()),file=path.resolve(root,u.pathname.slice(1)||'index.html');
        if(u.hostname!=='affinity.test'||!file.startsWith(root+path.sep)||!fs.existsSync(file))return r.abort();
        return r.fulfill({path:file});
      });
      const shot=async name=>{
        if(process.env.FRIEND_SHOTS)await page.screenshot({path:path.join(process.env.FRIEND_SHOTS,'affinity-'+width+'-'+name+'.png')});
      };
      await page.goto((live?'https://shogokoko3.github.io/owarinaki-shinsou/':'http://affinity.test/')+'?mute=1',{waitUntil:'domcontentloaded'});
      await page.tap('#btnStart:enabled');await page.tap('#btnDungeon');
      assert.doesNotMatch(await page.locator('#classDetail').textContent(),/撃破経験値/);
      assert.equal(await page.locator('#typeChart .tc-skill').count(),8);
      await page.tap('#btnGo');
      await page.waitForFunction(()=>Art.sheet('impact-forge')?.naturalWidth===1536);
      await page.waitForFunction(()=>Art.sheet('arcana')?.naturalWidth===1536);
      const types=await page.evaluate(()=>DT_KEYS);
      assert.equal(types.length,8);
      for(const ty of [...types,'trio']){
        const status=await page.evaluate(ty=>{
          const trio=ty==='trio';
          startGame(trio?'warrior':CLASSES.find(c=>c.aff.includes(ty)).id);
          S.enemies=[];S.t=4;P.lv=trio?30:7;P.need=xpNeed(P.lv);
          if(trio){
            Allies.levelUp();
            P.evoI=EVOS.warrior.findIndex(ev=>ev.gain);
            P.evo=EVOS.warrior[P.evoI];evolve();
            P.subs=['shock','javelin','bolt','pillar'].map(id=>({id,lv:3}));
            renderSubIcons();
          }
          $('banner').classList.remove('show');$('moveHint').hidden=true;
          $('toasts').replaceChildren();
          const spawn=(x,y,hp)=>{
            const e=spawnEnemy('slime',{pos:{x:P.x+x,y:P.y+y},elite:false});
            e.maxHp=e.hp=hp;e.xp=10;
            return e;
          };
          const e=spawn(58,-105,250),uses=trio?P.aff:[ty];
          for(const t of uses){hitEnemy(e,1,t);hitEnemy(e,1,t);}
          S.t+=1;updateFx(1);
          if(ty==='slash')e.hp=100;
          spawn(85,-156,1);spawn(-14,-74,1);spawn(122,-94,240);
          spawn(-100,120,20);spawn(136,94,20);spawn(-73,-185,20);
          if(ty==='thunder'){
            spawn(-99,-105,240);spawn(-52,-8,240);spawn(83,32,240);spawn(30,-218,240);
          }
          for(const t of uses)hitEnemy(e,12,t);
          castAffinitySkills();updateFx(.19);S.t+=.19;S.mode='paused';draw();updateHUD();
          if(!trio&&!S.texts.some(tx=>tx.aff===ty&&tx.s.includes(' + ')))throw Error('Missing follow-up damage: '+ty);
          const sub=$('subIcons');
          const suffix={slash:' 威力2倍',pierce:' 2体貫通',blunt:' 破甲',thunder:' 9体命中'};
          return {name:$('affCast').innerText,expected:uses.map(t=>AFF_SKILLS[t].name).join('・')+(suffix[ty]||''),
            fits:sub.scrollWidth<=sub.clientWidth+1,charges:sub.querySelectorAll('.cooling').length};
        },ty);
        assert.equal(status.name,status.expected);assert(status.fits,ty);assert.equal(status.charges,ty==='trio'?3:1);
        await page.waitForTimeout(140);
        await shot(ty);
        // 初動・中盤・消え際のすべてで新しい素材が描かれ、描画状態が戻ることを確認。
        if(ty!=='trio')await page.evaluate(ty=>{
          const fx=S.fx.find(f=>f.k==='affinity'&&f.ty===ty);
          const atlas=Art.sheet(ElementFx.has(ty)?'arcana':'impact-forge');
          const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
          const renderer=createElementFx(ctx),paint=ctx.drawImage;
          let stamps=0;
          ctx.drawImage=function(img,...args){
            if(img===atlas)stamps++;
            return paint.call(this,img,...args);
          };
          for(const phase of [.12,.31,.68]){
            stamps=0;
            renderer.affinity(fx,phase);
            if(!stamps||!ctx.getTransform().isIdentity||ctx.globalAlpha!==1||ctx.globalCompositeOperation!=='source-over')
              throw Error('Effect draw failed: '+ty+' '+phase);
          }
          if(ty==='fire'){
            stamps=0;
            renderer.zone({...S.zones.find(z=>z.lotus),t:1.6},S.t);
            if(!stamps)throw Error('Missing firebed');
          }
        },ty);
        await page.evaluate(()=>{
          const sheet=Art.sheet;
          try{Art.sheet=id=>id==='impact-forge'||id==='arcana'?null:sheet(id);draw();}
          finally{Art.sheet=sheet;}
        });
        await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>draw());
        await page.emulateMedia({reducedMotion:'no-preference'});
      }
      await page.evaluate(()=>{S.t+=2;updateFx(2);updateHUD();});
      assert.equal(await page.innerText('#affRates'),'威力 ×1.3');
      const stats=await page.evaluate(()=>{renderStats();return $('statList').textContent;});
      assert.match(stats,/獲得経験値/);assert.doesNotMatch(stats,/得意属性の経験値/);
      await shot('rates');
      await page.evaluate(()=>{S.mode='play';openPause();});
      const report=page.locator('#pauseEvo .aff-report');
      assert.equal(await report.getAttribute('open'),null);
      await report.locator('summary').tap();
      assert.equal(await report.locator('strong').count(),3);
      assert.match(await report.innerText(),/発動 1回/);
      assert(await report.evaluate(el=>{el.scrollIntoView({block:'center'});return el.scrollWidth<=el.clientWidth+1;}));
      await shot('pause');
      const total=await report.locator('summary').innerText();
      assert.match(total,/得意技 3回/);
      assert.doesNotMatch(await report.textContent(),/XP/);
      await page.evaluate(()=>{resume();onDeath(true);});
      await page.waitForSelector('#overStats .aff-report');
      assert.equal(await page.innerText('#overStats .aff-report summary'),total);
      await page.tap('#overStats .aff-report summary');
      assert.doesNotMatch(await page.locator('#overStats .aff-report').textContent(),/XP/);
      assert.equal(await page.locator('#overStats .aff-report[open] strong').count(),3);
      assert.deepEqual(errors,[]);
      console.log(live?'Live':'Local',width,'OK: 8 effects, reduced motion, 3 affinities, pause and results');
      await context.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
