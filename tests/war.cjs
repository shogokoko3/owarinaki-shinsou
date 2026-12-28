'use strict';
// The only live requests allowed are GETs for the static game. All dev players talk to a disposable SQLite exchange.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),server=process.env.ABYSS_SERVER||path.resolve(root,'../abyss-exchange');
const live=!!process.env.WAR_LIVE;
const url='https://shogokoko3.github.io/owarinaki-shinsou/';
const api='https://abyss-exchange-shogokoko3.shogokoko3.chatgpt.site/';
const sqlite=new (require('node:sqlite').DatabaseSync)(':memory:');
for(const f of fs.readdirSync(path.join(server,'drizzle')).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(fs.readFileSync(path.join(server,'drizzle',f),'utf8'));
const db={
  batch(ops){sqlite.exec('BEGIN');try{const result=ops.map(x=>x.run());sqlite.exec('COMMIT');return result;}catch(e){sqlite.exec('ROLLBACK');throw e;}},
  prepare(sql){
    const q=sqlite.prepare(sql);
    const bind=(...args)=>({all:()=>({results:q.all(...args)}),run:()=>({meta:q.run(...args)})});
    return {bind,...bind()};
  }
};
(async()=>{
  const {serve}=await import(require('node:url').pathToFileURL(path.join(server,'worker/exchange.mjs')));
  const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  const errors=[];
  let lost=false;
  try{
    const epoch=Date.UTC(2026,11,18,15),day=86400000;
    let simulated=0,posts=0;
    const clock=Date.now;
    async function request(body){
      const req=new Request(api+'guild-dev',{method:'POST',body:JSON.stringify(body),headers:{origin:new URL(url).origin}});
      Date.now=()=>epoch+simulated;
      try{return await serve(req,{DB:db});}finally{Date.now=clock;}
    }
    const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
    p.setDefaultTimeout(live?45000:8000);
    await p.route('**/*',async route=>{
      const r=route.request(),u=r.url();
      if(u===api+'guild-dev'){
        posts++;
        const res=await request(JSON.parse(r.postData()));
        if(lost){lost=false;return route.abort();}
        return route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()});
      }
      if(!u.startsWith(url)||r.method()!=='GET')return route.abort();
      if(live)return route.continue();
      const file=path.resolve(root,u.slice(url.length).split('?')[0]||'index.html');
      return file.startsWith(root+path.sep)&&fs.existsSync(file)?route.fulfill({path:file}):route.abort();
    });
    const enter=async dev=>{
      await p.goto(url+(dev?'?build=dev&mute=1':'?mute=1'),{waitUntil:'domcontentloaded'});
      await p.tap('#btnStart:enabled');
    };
    const war=x=>p.tap('[data-war="'+x+'"]:enabled');
    const ready=async()=>p.waitForSelector('[data-war=read]:enabled');
    const shot=async s=>{
      if(process.env.WAR_SHOTS)await p.screenshot({path:path.join(process.env.WAR_SHOTS,s+'.png')});
      assert(await p.evaluate(()=>['modeDialog','guildBody','guildWarBar'].every(id=>$(id).scrollWidth<=$(id).clientWidth+1)),'overflow '+s);
    };
    await enter(false);
    assert(await p.evaluate(()=>typeof GuildWar==='undefined'&&!Guild.enabled&&$('openMode').disabled));
    assert.equal(posts,0);
    await enter(true);
    await p.tap('#openMode');await p.tap('[data-guild=wars]');await ready();
    const frame=()=>p.evaluate(()=>[...document.querySelectorAll('#modeDialog,#guildTabs,#guildWarBar button,#guildBody')].map(el=>{
      const {x,y,width,height}=el.getBoundingClientRect();return [x,y,width,height];
    }));
    for(const [width,height] of [[320,568],[540,1080],[390,844]]){
      await p.setViewportSize({width,height});
      const initial=await frame();
      for(const tab of [1,2,3,0]){
        await p.evaluate(()=>{$('guildBody').scrollTop=$('guildBody').scrollHeight;});
        assert.deepEqual(await frame(),initial,'controls moved during scroll');
        await war('page:'+tab);
        assert.deepEqual(await frame(),initial,'controls moved on tab '+tab);
        if(tab===2){
          assert.equal(await p.locator('.war-lineup canvas').count(),6);
          if(width===390)await shot('beasts');
        }
        if(tab===3)assert.equal(await p.locator('.war-chest .g-icon').count(),1);
        assert(await p.evaluate(()=>$('guildBody').scrollWidth<=$('guildBody').clientWidth+1));
        assert.equal(await p.evaluate(()=>$('guildBody').scrollTop),0);
      }
    }
    await shot('gates');
    for(const k of [0,1,2]){
      await war('gate:'+k);await war('practice');
      await p.waitForFunction(()=>S.mode==='play'&&S.t>.25);
      assert.equal(await p.evaluate(()=>S.practice.war.gate),k);
      await p.evaluate(k=>{
        for(let i=0;i<6;i++){
          S.practice.war.beast=i;S.practice.war.blessing=0;update(.04);
        }
        if(k===1){
          for(const e of S.enemies.filter(e=>e.horn))hitEnemy(e,50000,'slash');
          if(S.practice.war.broken!==2)throw Error('horn');
          hitEnemy(S.boss,3e5,'fire');update(.05);update(.05);
          if(!S.boss.rage||S.practice.war.phase!==2)throw Error('rage');
        }
        S.t=61;update(.05);
      },k);
      await p.waitForTimeout(210);await shot('battle'+k);
      assert(await p.evaluate(()=>S.mode==='play'&&P.lv===50&&P.evoS===5&&S.allies.length===2));
      await p.evaluate(()=>{S.t=S.practice.war.limit;update(.02);});
      await p.waitForSelector('.war-result');
    }
    assert.equal(posts,1);
    if(process.env.WAR_ENDURANCE){
      for(let gate=0;gate<3;gate++){
        const run=await p.evaluate(async gate=>{
          document.querySelector('[data-war="gate:'+gate+'"]').click();
          document.querySelector('[data-war=practice]').click();
          const w=S.practice.war;
          // Force survival to exercise the final seconds of all three timers.
          for(let i=0;i<=20*w.limit+1&&S.mode==='play';i++){
            P.inv=2;useSkill();update(.05);
          }
          const result={gate,kills:w.kills,score:w.score,stage:w.stage,phase:w.phase,time:S.t,ended:S.mode==='dead'};
          await new Promise(r=>setTimeout(r,20));
          return result;
        },gate);
        assert(run.ended&&run.time>=(gate===2?600:300)&&run.score>0);
        if(gate===1)assert.equal(run.phase,2);
        if(gate===2)assert.equal(run.score,600);
        console.log('timers',run);
      }
    }
    if(process.env.WAR_ROSTER){
      // Keep the main animation frame paused during each deterministic time advance.
      const cases=await p.evaluate(async()=>{
        const runs=[];
        for(let hero=0;hero<8;hero++)for(let evo=0;evo<3;evo++)for(let gate=0;gate<3;gate++){
          document.querySelector('[data-war="gate:'+gate+'"]').click();
          for(const [id,v] of [['warHero',hero],['warEvo',evo]]){
            $(id).value=v;$(id).dispatchEvent(new Event('change',{bubbles:true}));
          }
          document.querySelector('[data-war=practice]').click();
          const w=S.practice.war;
          if(P.cls!==CLASSES[hero]||P.evo!==EVOS[P.cls.id][evo]||w.gate!==gate)throw Error('roster');
          for(let frame=0;frame<250&&S.mode==='play';frame++){
            useSkill();update(.05);
          }
          if(!Number.isFinite(w.score+P.hp)||w.score<=0)throw Error('invalid score '+[hero,evo,gate,w.score,P.hp]);
          runs.push([hero,evo,gate,w.score]);Guild.finish('練習終了');
          await new Promise(r=>setTimeout(r,5));
        }
        return runs.length;
      });
      assert.equal(cases,72);console.log('8 jobs × 3 paths × 3 gates OK');
    }
    await p.setViewportSize({width:320,height:568});
    await war('page:1');
    await p.fill('#warName','星の旅人');await p.fill('#warTitle','星の灯台');
    await war('create');await ready();await shot('created');
    await p.tap('.war-person summary');await shot('member');
    const run=async op=>{await war(op);await ready();};
    await run('page:2');await run('donate');await run('raise:1');await shot('hall');
    assert.equal(await p.locator('.war-build .g-facility progress').count(),8);
    await p.selectOption('#warPlan','1');await run('plan');
    const my=await p.evaluate(()=>SAVE.guild.war.token);
    const rpc=async(token,op,seq,fields={})=>{
      const res=await request({op,seq,token,nonce:require('node:crypto').randomBytes(32).toString('hex'),...fields});
      const x=await res.json();assert(!x.error,x.error);return x;
    };
    const self=await rpc(my,'read');
    assert.equal(self.group.plan,1);
    const other='b'.repeat(64);
    const second=await rpc(other,'create',1,{name:'スバル',title:'月の騎士'});
    for(let i=0;i<8;i++)await rpc(String(i).repeat(64),'join',1,{gid:(i%2?second:self).group.id,name:'星'+i});
    await run('page:1');await run('read');await run('ready');
    await rpc(other,'ready',2);
    simulated=7*day;
    await run('read');await run('page:0');await run('gate:0');await shot('match');
    await run('fight');await war('start');
    await p.waitForFunction(()=>!!S.practice?.war?.id&&S.t>.2);
    simulated+=62000;
    await p.evaluate(()=>{S.t=61;kill(S.enemies[0],'slash');Guild.finish('終了');});
    await p.waitForSelector('.war-result');await ready();
    assert((await rpc(my,'read')).me.best.score>0);
    simulated=14*day;
    await run('read');await run('page:3');await shot('reward');
    const count=await p.evaluate(()=>SAVE.guild.medals||0);
    lost=true;
    await run('claim');
    assert.equal(await p.evaluate(()=>!!SAVE.guild.war.pending),true);
    await run('read');
    assert.equal(await p.evaluate(()=>SAVE.guild.medals),count+20);
    await run('open');await shot('chest');
    assert.equal((await rpc(my,'read')).me.boxes,1);
    assert.deepEqual(errors,[]);
    console.log('war: release locked, practice, 3 gates, 6 guardians, guild, match, settlement, recovered award and chest OK');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
