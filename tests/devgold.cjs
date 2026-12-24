'use strict';
// 消音の一時ブラウザで、開発用と通常プレイを同一オリジン上でも切り分ける。
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'..'), normalKey='owarinaki-shinsou-v1';
const local=process.env.DEV_GOLD_URL||'http://127.0.0.1:4176/';
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    const page=await browser.newPage({viewport:{width:360,height:760},isMobile:true,hasTouch:true});
    const errors=[],online=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(process.env.DEV_GOLD_URL?30000:10000);
    await page.route('**/*',route=>{
      const u=new URL(route.request().url());
      if(u.pathname==='/exchange'){
        const msg=route.request().postDataJSON();
        if(msg.op==='quotes'){
          assert.deepEqual(msg,{op:'quotes',kind:'box',days:7,key:null});
          return route.abort();
        }
        online.push(u.host);
      }
      const here=u.origin===new URL(local).origin;
      if(here&&process.env.DEV_GOLD_URL)return route.continue();
      // 公開ホストの判定も手元のファイルで検証し、外部サーバーには接続しない。
      if(!here&&u.origin!=='https://shogokoko3.github.io')return route.abort();
      const file=path.resolve(root,u.pathname.replace(/^\/(owarinaki-shinsou\/)?/,'')||'index.html');
      return file.startsWith(root+path.sep)&&fs.existsSync(file)?route.fulfill({path:file}):route.abort();
    });
    const original=JSON.stringify({gold:0,last:'mage',social:{name:'test'},chests:{'5:0':3}});
    await page.addInitScript(({normalKey,original,local})=>{
      if(location.origin===new URL(local).origin&&!localStorage.getItem(normalKey))localStorage.setItem(normalKey,original);
    },{normalKey,original,local});
    const tap=s=>page.tap(s);
    const open=async url=>{
      await page.goto(url,{waitUntil:'domcontentloaded'});
      await tap('#btnStart:enabled');
    };
    await open(local+'?mute=1');
    assert.equal(await page.innerText('.home-head [data-balance]'),'∞ G');
    assert.deepEqual(await page.evaluate(()=>[SAVE.last,SAVE.gold,!!SAVE.social,typeof Friends,typeof Ranking]),
      ['mage',0,false,'undefined','undefined']);
    await tap('#home [data-train]');
    for(const v of [.99,0]){
      await tap('#trainList [data-up="0"]');
      assert(await page.isEnabled('#trainBuy'));
      await page.evaluate(v=>{
        const rand=Math.random;
        try{ Math.random=()=>v; $('trainBuy').click(); }finally{Math.random=rand;}
      },v);
      assert.equal(await page.evaluate(()=>SAVE.training.all.hp),v===0?1:0);
      assert.equal(await page.evaluate(()=>SAVE.gold),0);
    }
    await tap('#closeTrain');
    await tap('#openTown');await tap('#pin-inn');await tap('#townBuild');
    assert.match(await page.innerText('#townSheetBody'),/消費なし/);
    await tap('#townPay');await tap('#closeTown');
    assert.equal(await page.evaluate(()=>SAVE.town.inn),1);
    assert.equal(await page.evaluate(()=>Forge.recipe('mage','weapon')),null);
    assert.deepEqual(await page.evaluate(()=>{
      const ids='inn smith market stars clock beacon shipyard garden portForge gate range armory palace library opera tree roost skyport'.split(' ');
      for(const id of ids)for(let lv=SAVE.town[id]||0;lv<5;lv++){
        const err=Town.restore(id,lv);
        if(err)throw Error(id+' '+err);
      }
      return [Town.population(),SAVE.gold,SAVE.smithy.iron,SAVE.smithy.stone];
    }),[90,0,0,0]);
    await tap('#openTown');await tap('#townAtlas');await tap('[data-stage="1"]');
    await tap('#pin-portForge');await tap('#townForge');
    await page.selectOption('#smithJob','mage');
    assert.match(await page.innerText('#smithMaterials'),/鍛鉄 ∞\s*強化石 ∞/);
    for(const slot of ['weapon','armor']){
      await tap('[data-work='+slot+']');
      assert.match(await page.innerText('#smithCost'),/素材消費なし.*100%/);
      await tap('#smithMake');
      for(const v of [.99,0]){
        await tap('[data-work='+slot+']');
        assert.match(await page.innerText('#smithCost'),/素材消費なし.*90%/);
        await page.evaluate(v=>{
          const rand=Math.random;
          try{ Math.random=()=>v; $('smithMake').click(); }finally{Math.random=rand;}
        },v);
        if(v)assert.match(await page.innerText('#smithNotice'),/強化失敗.*素材消費なし/);
        assert.equal(await page.evaluate(s=>Forge.stock('mage')[s],slot),v?0:1);
      }
    }
    await tap('#smithClose');await tap('#closeTown');
    assert.deepEqual(await page.evaluate(()=>{
      const rand=Math.random;
      try{
        Math.random=()=>0;
        for(const {id} of CLASSES)for(const slot of Forge.slots){
          for(let n=Forge.stock(id)[slot]??-1;n<8;n++){
            const err=Forge.craft(id,slot,n);
            if(err)throw Error(id+' '+err);
          }
          if(Forge.recipe(id,slot)!==null)throw Error('上限超過');
        }
      }finally{Math.random=rand;}
      return [SAVE.smithy.iron,SAVE.smithy.stone];
    }),[0,0]);
    await tap('#openMarket');
    await page.waitForSelector('.q-notice:has-text("取得できません")');
    assert.equal(await page.locator('#marketTabs button:visible').count(),2);
    await tap('#marketTabs [data-market="vault"]');
    assert.equal(await page.locator('#friends [data-market="sell"]').count(),0);
    assert.equal(await page.locator('[data-market="batchSell"]').count(),0);
    await tap('[data-market="open"]');await tap('[data-market="yes"]');
    await tap('#marketTabs [data-market="vault"]');
    await tap('[data-market="batchOpen"]');await tap('[data-market="reviewLots"]');
    await tap('[data-market="confirmLots"]');assert.deepEqual(await page.evaluate(()=>Treasure.entries()),[]);
    assert(await page.evaluate(()=>Number.isSafeInteger(SAVE.gold)&&SAVE.gold>0));
    await open(local+'?mute=1');
    assert.deepEqual(await page.evaluate(()=>[Town.population(),SAVE.training.all.hp,GoldWallet.display(),localStorage.getItem(NORMAL_SAVE_KEY)]),
      [90,1,'∞ G',original]);
    assert(await page.evaluate(()=>CLASSES.every(c=>Forge.slots.every(s=>Forge.stock(c.id)[s]===8))));
    assert.deepEqual(online,[]);
    await page.evaluate(()=>localStorage.setItem(NORMAL_SAVE_KEY,JSON.stringify({gold:0})));
    const switchMode=async normal=>{
      await tap('#openMode');
      await Promise.all([
        page.waitForURL(url=>url.searchParams.get('gold')===(normal?'normal':null),{waitUntil:'domcontentloaded'}),
        tap('#modeGo')
      ]);
      await tap('#btnStart:enabled');
      assert.equal(new URL(page.url()).searchParams.get('mute'),'1');
    };
    for(const base of new Set([local,'https://shogokoko3.github.io/owarinaki-shinsou/'])){
      await open(base+'?mute=1');
      assert.equal(await page.innerText('.home-head [data-balance]'),'∞ G');
      assert.equal(await page.evaluate(()=>Forge.total(SAVE.smithy)),'鍛鉄 ∞　強化石 ∞');
      assert(await page.evaluate(()=>typeof Friends==='undefined'&&typeof Ranking==='undefined'));
      await tap('#openMode');await tap('#modeCancel');
      assert(await page.isVisible('#home'));
      await switchMode(true);
      assert.deepEqual(await page.evaluate(()=>[SAVE_KEY,GoldWallet.display(),Town.population(),SAVE.training.all.hp,typeof Friends]),
        [normalKey,'0 G',0,0,'object']);
      assert(await page.isVisible('#openFriends')&&await page.isVisible('#openRanking'));
      await tap('#home [data-train]');await tap('#trainList [data-up="0"]');
      assert(await page.isDisabled('#trainBuy'));await tap('#closeTrain');
      await tap('#openTown');await tap('#pin-inn');
      assert(await page.isDisabled('#townBuild'));
      assert.deepEqual(await page.evaluate(()=>{
        SAVE.town.portForge=5;
        return [Forge.total(SAVE.smithy),Forge.craft('mage','weapon',-1)];
      }),['鍛鉄 0　強化石 0','素材が足りません。']);
      await tap('#closeTown');
      await switchMode(false);
      assert.equal(await page.innerText('.home-head [data-balance]'),'∞ G');
      if(base===local)assert.equal(await page.evaluate(()=>Forge.stock('mage').weapon),8);
    }
    assert.deepEqual(errors,[]);assert.deepEqual(online,[]);
    console.log('OK: zero gold, 90 builds, zero materials, success/failure, 16 items +8, vault, reload, separate saves, normal and public origin');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
