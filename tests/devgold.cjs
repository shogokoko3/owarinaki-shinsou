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
    page.setDefaultTimeout(10000);
    await page.route('**/*',route=>{
      const u=new URL(route.request().url());
      if(u.pathname==='/exchange')online.push(u.host);
      const here=u.origin===new URL(local).origin;
      if(here&&process.env.DEV_GOLD_URL)return route.continue();
      // 公開ホストの判定も手元のファイルで検証し、外部サーバーには接続しない。
      if(!here&&u.origin!=='https://shogokoko3.github.io')return route.abort();
      const file=path.resolve(root,u.pathname.replace(/^\/(owarinaki-shinsou\/)?/,'')||'index.html');
      return file.startsWith(root+path.sep)&&fs.existsSync(file)?route.fulfill({path:file}):route.abort();
    });
    const original=JSON.stringify({gold:0,last:'mage',social:{name:'test'},chests:{'5:0':1}});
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
    assert.deepEqual(await page.evaluate(()=>{
      const ids='inn smith market stars clock beacon shipyard garden portForge gate range armory palace library opera tree roost skyport'.split(' ');
      for(const id of ids)for(let lv=SAVE.town[id]||0;lv<5;lv++){
        const err=Town.restore(id,lv);
        if(err)throw Error(id+' '+err);
      }
      return [Town.population(),SAVE.gold,!!Forge.craft('mage','weapon',-1)];
    }),[90,0,true]);
    await tap('#openMarket');
    assert.equal(await page.locator('#friends [data-market="sell"]').count(),0);
    await tap('[data-market="open"]');await tap('[data-market="yes"]');
    assert(await page.evaluate(()=>Number.isSafeInteger(SAVE.gold)&&SAVE.gold>0));
    await open(local+'?mute=1');
    assert.deepEqual(await page.evaluate(()=>[Town.population(),SAVE.training.all.hp,GoldWallet.display(),localStorage.getItem(NORMAL_SAVE_KEY)]),
      [90,1,'∞ G',original]);
    assert.deepEqual(online,[]);
    await page.evaluate(()=>localStorage.setItem(NORMAL_SAVE_KEY,JSON.stringify({gold:0})));
    for(const url of [local+'?mute=1&gold=normal','https://shogokoko3.github.io/owarinaki-shinsou/?mute=1&gold=infinite']){
      await open(url);
      assert.deepEqual(await page.evaluate(()=>[SAVE_KEY,GoldWallet.display(),Town.population(),SAVE.training.all.hp,typeof Friends]),
        [normalKey,'0 G',0,0,'object']);
      await tap('#home [data-train]');await tap('#trainList [data-up="0"]');
      assert(await page.isDisabled('#trainBuy'));await tap('#closeTrain');
      await tap('#openTown');await tap('#pin-inn');
      assert(await page.isDisabled('#townBuild'));
    }
    assert.deepEqual(errors,[]);assert.deepEqual(online,[]);
    console.log('OK: zero gold, success/failure, 90 builds, materials, vault, reload, separate saves, normal and public origin');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
