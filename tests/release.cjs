'use strict';
// The only live requests allowed are GETs for the static game. Both devices talk to a disposable SQLite exchange.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),server=process.env.ABYSS_SERVER||path.resolve(root,'../abyss-exchange');
const live=!!process.env.COMFORT_LIVE;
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
    async function device(width,height){
      const p=await b.newPage({viewport:{width,height},deviceScaleFactor:2,hasTouch:true,isMobile:true});
      p.setDefaultTimeout(live?35000:10000);
      p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
      await p.route('**/*',async route=>{
        const r=route.request(),u=r.url();
        if(u===api+'vault'||u===api+'exchange'){
          const body=r.postData();
          const response=await serve(new Request(u,{method:'POST',body,headers:{origin:new URL(url).origin}}),{DB:db});
          if(lost&&u===api+'vault'){lost=false;return route.abort();}
          return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
        }
        if(!u.startsWith(url)||r.method()!=='GET')return route.abort();
        if(live)return route.continue();
        const file=path.resolve(root,u.slice(url.length).split('?')[0]||'index.html');
        return file.startsWith(root+path.sep)&&fs.existsSync(file)?route.fulfill({path:file}):route.abort();
      });
      await p.goto(url+'?mute=1',{waitUntil:'domcontentloaded'});
      const tap=s=>p.tap(s),shot=async id=>{if(process.env.FRIEND_SHOTS)await p.screenshot({path:path.join(process.env.FRIEND_SHOTS,'release-'+width+'-'+id+'.png'),scale:'css'});};
      await tap('#btnStart:enabled');
      assert(await p.evaluate(()=>!GoldWallet.unlimited&&typeof Friends==='object'));
      return {p,tap,shot};
    }
    const {p,tap,shot}=await device(320,568);
    assert(await p.isDisabled('#openMode'));
    assert.match(await p.innerText('#openMode'),/実装予定/);
    await shot('guild-planned');
    await tap('#openSettings');await shot('settings');
    await p.selectOption('#frameMode','eco');await tap('#closeSettings');
    assert.equal(await p.evaluate(()=>DPR),1.25);
    await tap('#btnDungeon');await tap('#btnGo');
    await p.evaluate(()=>{S.t=5.6;S.enemies=[];P.inv=300;P.need=1e7;updateHUD();});
    assert(await p.isVisible('#guideStep'));await shot('guide');
    await p.evaluate(()=>{beginWave(5);spawnBoss();});
    await p.waitForTimeout(450);await shot('arrival');
    assert(await p.isVisible('#bossSeal'));
    await p.evaluate(()=>{kill(S.boss,'slash');});
    await p.waitForTimeout(320);await shot('win');
    assert(await p.isVisible('#bossSeal.victory'));
    await p.evaluate(()=>{
      for(let f=6;f<=30;f++){S.floor=f;S.kills+=60;Journey.reward(f%5===0);}
      if(SAVE.guild||SAVE.seasons||S.seasonAward)throw Error('unreleased guild progress');
      // 以前に取得した背景・外装は削除せず、公開前は効果・通知を停止。
      SAVE.guild={medals:19,weapon:0,wear:0,owned:{sun:true},loadout:{weapon:'sun'}};
      SAVE.seasons={key:'2026-12',earned:['2026-12'],newScene:'2026-12',wear:'2026-12'};
      initDemo();showScreen('home');TreasureView.frame();
    });
    assert(await p.isHidden('#seasonScene'));
    assert(await p.evaluate(()=>!$('openMode').classList.contains('awarded')&&!$('homeJob').textContent.includes('初陣')));
    await tap('#openFriends');await p.fill('#friendName','テスト星灯');await tap('[data-do="join"]');
    await p.waitForFunction(()=>SAVE.social?.id&&!SAVE.social.pending);
    await tap('#friendsClose');await tap('#openSettings');await tap('#openCloud');await shot('cloud');
    await tap('#cloudCreate');await p.waitForSelector('#cloudCode:visible');
    const code=await p.inputValue('#cloudCode');
    assert.equal(code.length,32);
    const id=await p.evaluate(()=>SAVE.social.id);
    const row=sqlite.prepare('SELECT payload FROM cloud_saves WHERE player=?').get(id);
    assert(row&&!row.payload.includes(code)&&!row.payload.includes('テスト星灯'));
    await p.evaluate(()=>{SAVE.gold+=153;writeSave();});lost=true;
    await tap('#cloudSync');await p.waitForFunction(()=>$('cloudNote').textContent.includes('保存しました'));
    await tap('#cloudClose');await tap('#closeSettings');await tap('#openFriends');
    await p.waitForFunction(()=>!SAVE.social.pending&&$('friends').getAttribute('aria-busy')!=='true');
    await tap('#friendsClose');await p.evaluate(()=>CloudSave.flush());
    const gold=await p.evaluate(()=>SAVE.gold);
    // 旧形式の読み込みを先に確認し、同じコードで圧縮済みの冒険を移行する。
    const other=await device(390,844);
    await other.tap('#openSettings');await other.tap('#openCloud');await other.tap('#cloudRestore summary');
    await other.p.fill('#cloudInput',code);await other.tap('#cloudCheck');await other.p.waitForSelector('#cloudTake');
    assert((await other.p.innerText('#cloudPreviewText')).includes('中断中の冒険なし'));
    await p.evaluate(()=>{
      Object.assign(SAVE.town,{inn:5,smith:5,market:5,stars:5,clock:5,portForge:5});
      SAVE.smithy.gear.warrior={weapon:8};SAVE.smithy.marks['warrior/weapon']=2;
      startGame('warrior',null,Forge.depart('warrior',['weapon']));
      P.lv=50;P.evo=EVOS.warrior[0];P.evoI=0;P.evoS=5;buildTraits();Allies.levelUp();
      beginWave(25);spawnBoss();P.hp=33;P.xp=7;S.boss.hp=482;
      P.bag.push(makeItem('armor',25,2,P.cls));
      S.chestLog=Array.from({length:160},(_,i)=>({floor:i+1,boxes:[{opened:true,boss:'スライム',loot:[],test:'大当たり'.repeat(290)}]}));
      S.chestQueue.push({tier:2,floor:25,sourceFloor:25,field:true,opened:false,wait:0,loot:[]});
      openPause();
    });
    await tap('#btnSuspend');
    await p.waitForFunction(()=>$('titleCloud').textContent.includes('同期済み'));
    assert(await p.evaluate(()=>new TextEncoder().encode(savedCopy).length>240000));
    await shot('cloud-run');
    await other.tap('#cloudTake');await other.p.waitForFunction(()=>$('cloudNote').classList.contains('failed'));
    assert(await other.p.evaluate(()=>!SAVE.social));
    await other.tap('#cloudCheck');await other.p.waitForFunction(()=>$('cloudPreviewText').textContent.includes('W25'));
    await other.shot('transfer');
    // 機種変更後は別のドキュメントになる。回線速度にかかわらず全スクリプトの初期化を待つ。
    await Promise.all([other.p.waitForEvent('domcontentloaded'),other.tap('#cloudTake')]);
    await other.p.waitForSelector('#btnStart:enabled');
    assert.deepEqual(await other.p.evaluate(()=>[SAVE.social.id,SAVE.gold,SAVE.frameMode,SAVE.seasons.earned.length]),[id,gold,'eco',1]);
    assert.deepEqual(await other.p.evaluate(()=>[SAVE.guild.medals,SAVE.guild.weapon,SAVE.guild.friends]),[19,0,undefined]);
    await other.tap('#btnStart:enabled');await other.p.waitForSelector('#pause');
    assert.deepEqual(await other.p.evaluate(()=>[S.floor,P.lv,P.hp,P.xp,P.weapon.plus,P.weapon.seal,
      S.allies.length,S.boss.hp,S.enemies.includes(S.boss),S.chestQueue.length,S.chestLog.length,P.bag.length,Forge.stock('warrior')]),
      [25,50,33,7,8,3,2,482,true,1,160,1,{}]);
    await other.tap('#btnGiveUp');await other.tap('#returnConfirm');await other.p.waitForSelector('#over');
    assert(await other.p.evaluate(()=>Forge.stock('warrior').weapon===8&&!JSON.parse(savedCopy).adventure));
    await other.p.evaluate(()=>{initDemo();showScreen('home');});
    await other.tap('#openFriends');
    await other.p.waitForFunction(()=>!SAVE.social.pending&&$('friends').getAttribute('aria-busy')!=='true');
    assert(!(await other.p.innerText('#friendStatus')).includes('引き継がれています'));
    assert(await p.evaluate(async()=>{SAVE.gold++;writeSave();try{await CloudSave.flush();return false;}catch{return true;}}));
    assert.deepEqual(errors,[]);
    console.log(live?'Live client':'Local client','guide, eco, boss, pending guild, saved cosmetics, compressed battle transfer, inventory, retry, stale preview and device OK');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
