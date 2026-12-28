'use strict';
// Run against a disposable local test server. Only game files and the exchange route are served.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const url='https://shogokoko3.github.io/owarinaki-shinsou/';
const key='owarinaki-shinsou-v1';
const api='https://abyss-exchange-shogokoko3.shogokoko3.chatgpt.site/exchange';
const shotDir=process.env.FRIEND_SHOTS;
async function run(handle){
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 const errors=[];
 let lose=false,dropMarket=false;
 try {
  async function start(width,height,seed){
   const ctx=await b.newContext({viewport:{width,height},isMobile:true,hasTouch:true});
   const page=await ctx.newPage();
   let rankCalls=0;
   page.setDefaultTimeout(12000);
   page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
   page.on('console',m=>{if(m.type()==='error'&&m.text().includes('CORS'))console.log(m.text().slice(0,230))});
   await page.route('**/*',async route=>{
     const u=route.request().url();
     if(u===api){
       const request=route.request();
       if(request.postDataJSON()?.board)rankCalls++;
       const result=await handle(request);
       if(dropMarket&&['buyBox','buyRelic','listBoxes'].includes(request.postDataJSON()?.op)){dropMarket=false;return route.abort();}
       if(lose&&request.postDataJSON()?.op==='accept'){lose=false;return route.abort();}
       return route.fulfill(result);
     }
     if(!u.startsWith(url))return route.abort();
     // 公開ゲームを検証するときも、交換・ランキングの通信は上で一時DBに限定する。
     if(process.env.TEST_RANK&&process.env.RANK_LIVE)return route.continue();
     const file=path.resolve(root,u.slice(url.length).split('?')[0]||'index.html');
     return file.startsWith(root+path.sep)&&fs.existsSync(file)?route.fulfill({path:file}):route.abort();
   });
   await page.addInitScript(({key,seed})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({...seed,muted:true}))},{key,seed});
   const tap=async sel=>page.locator(sel).first().tap();
   const wait=()=>page.waitForFunction(()=>document.getElementById('friends').getAttribute('aria-busy')!=='true');
   const act=async op=>{await tap('[data-do="'+op+'"]');await wait()};
   const tab=async name=>{await tap('[data-tab="'+name+'"]');await wait()};
   const fill=(id,v)=>page.fill('#'+id,v);
   const snap=async name=>{
     const over=await page.evaluate(()=>[...document.querySelectorAll('#friends[open] #friendBody,.home-menu button,#friends[open] .btn,#leaderboard[open] #rankBody,#leaderboard[open] button')].filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>[el.id,el.textContent.trim().slice(0,20)]));
     assert.deepEqual(over,[]);
     if(shotDir)await page.screenshot({path:path.join(shotDir,'friends-'+name+'.png')});
   };
   const data=()=>page.evaluate(()=>({gold:SAVE.gold,r:SAVE.relics,id:SAVE.social?.id,pending:!!SAVE.social?.pending}));
   const info=()=>page.locator('#friendStatus').textContent();
   const open=async()=>{await tap('#openFriends');await wait()};
   const reg=async name=>{
     await fill('friendName',name);await act('join');
     const q=await data();assert(q.id,await info());return q.id;
   };
   const make=async(give,want)=>{
     await tab('trade');
     const mode=give>0?'buy':want>0?'sell':'swap';
     await tap('[data-do="mode"][data-key="'+mode+'"]');
     for(const [sel,v] of [['tradeGive',give],['tradeWant',want]]){
       if(v>0)await fill(sel+'G',String(v));
       else await page.selectOption('#'+sel,String(v));
     }
     await snap('compose'+width);await act('verify');await snap('review'+width);
     if(mode!=='swap'){
       assert.match(await page.locator('.trade-total').innerText(),/成立後の所持金/);
       await act('back');assert.equal(await page.inputValue(give>0?'#tradeGiveG':'#tradeWantG'),String(Math.max(give,want)));
       await act('verify');
     }
     await act('confirm');
     assert((await info()).includes('申し込みました'),await info());
   };
   await page.goto(url+'?mute=1&gold=normal');await page.waitForFunction(()=>!$('btnStart').disabled);
   await tap('#btnStart');
   await snap('home'+width);
   await open();
   const market=async op=>{await tap('[data-market="'+op+'"]');await wait();};
   return {page,snap,act,tab,fill,tap,data,info,reg,open,make,market,rankCalls:()=>rankCalls};
  }
  async function testVault(width){
    const p=await start(width,width===320?600:844,{gold:133,chests:{'5:0':26,'10:1':3,'25:2':2}});
    const {page,market,tap,snap}=p;
    const qty=(i,n)=>page.locator('.lot-qty input').nth(i).fill(String(n));
    const held=()=>page.evaluate(()=>SAVE.chests);
    await tap('#friendsClose');await tap('#openMarket');await market('vault');await snap('bulk-vault'+width);
    await market('batchOpen');
    assert.match(await page.innerText('#lotTotal'),/31個/);
    await market('clearLots');await tap('.lot-check');await tap('[data-add="-1"]');
    await qty(1,1);await qty(2,5);await snap('bulk-select'+width);
    await market('reviewLots');await market('editLots');
    assert.match(await page.innerText('#lotTotal'),/7個/);
    await market('reviewLots');await market('confirmLots');
    const gained=(await p.data()).gold-133;
    assert(gained>0);
    assert.equal(await page.innerText('.lot-result strong'),'+'+gained.toLocaleString('ja-JP')+' G');
    assert.deepEqual(await held(),{'5:0':21,'10:1':2,'25:2':1});
    assert.match(await page.innerText('#friendBody'),/W25 大当たり × 1[\s\S]*W10 当たり × 1[\s\S]*W5 通常 × 5/);
    await snap('bulk-opened'+width);
    await tap('#marketTabs [data-market="vault"]');
    await market('batchSell');await p.fill('marketName','夜市');await market('join');
    await market('allLots');assert.match(await page.innerText('#lotTotal'),/20個/);
    await qty(2,1);await p.fill('lotCommon','109');await market('setLots');
    await page.locator('.lot-unit input').first().fill('259');
    await snap('bulk-prices'+width);
    await market('reviewLots');
    assert.match(await page.innerText('.market-payout'),/55 G[\s\S]*531 G/);
    await market('editLots');assert.equal(await page.locator('.lot-unit input').first().inputValue(),'259');
    await market('reviewLots');await snap('bulk-review'+width);
    dropMarket=true;await market('confirmLots');assert((await p.data()).pending);
    await page.reload();await tap('#btnStart:enabled');await tap('#openMarket');await market('sales');
    assert.equal(await page.locator('[data-market="take"]').count(),4);
    assert.match(await p.info(),/4個出品/);
    assert.deepEqual(await held(),{'5:0':20});
    await market('vault');await market('batchSell');await market('allLots');
    assert.match(await page.innerText('#lotTotal'),/16個/);
    await p.fill('lotCommon','999');await market('setLots');await market('reviewLots');await market('confirmLots');
    assert.equal(await page.locator('[data-market="take"]').count(),20);
    await market('vault');await market('batchSell');assert.match(await p.info(),/いっぱい/);
    await market('batchOpen');await market('reviewLots');await market('confirmLots');
    assert.deepEqual(await held(),{});
    await page.context().close();
    console.log('Bulk vault OK: selection, rewards, prices, listing limit, fees and interrupted submission at '+width);
  }
  if(process.env.TEST_BULK){
    for(const width of [390,320])await testVault(width);
    assert.deepEqual(errors,[]);return;
  }
  if(process.env.TEST_RANK){
    const contestants=[];
    for(const [width,height,name,gold] of [[390,844,'星降る城',400],[320,568,'星灯の旅人',800]]){
      const bestiary=width===390?{slime:1000,bat:99,reefdrake:5,skelking:1,tidewyrm:0}:{slime:100,bat:0};
      const u=await start(width,height,{gold,bestiary,best:{warrior:{floor:105}},relics:{0:{wave:10,n:2,owned:2}}});
      await u.page.evaluate(full=>{
        for(const [j,c] of CLASSES.entries()){
          if(!full&&j)continue;
          const p=SAVE.journeys[c.id];
          p.clearedThrough=100;p.record=100;p.reached=101;
          p.endless=EVOS[c.id].map(ev=>ev.id);
          p.records=full?Object.fromEntries(p.endless.map((key,i)=>[key,1+j*3+i])):{kensei:12,hakai:1};
        }
        SAVE.best.warrior.floor=100;
        writeSave();
      },width===390);
      contestants.push(u);
      u.rank=async (sel)=>{
        await u.tap(sel.startsWith('#')||sel.startsWith('.')?sel:'[data-rank="'+sel+'"]');
        await u.page.waitForFunction(()=>!$('leaderboard').hasAttribute('aria-busy'));
      };
      await u.tap('#friendsClose');await u.rank('#openRanking');
      await u.fill('rankName',name);await u.rank('join');
      await u.tap('.rank-opt summary');await u.rank('enter');
      assert.equal(await u.page.evaluate(()=>SAVE.social.enrolled),true);
      await u.snap('rank'+width);
    }
    const [x,y]=contestants;
    await x.rank('#rankRefresh');
    assert.equal(await x.page.locator('.rank-self .rank-honor').innerText(),'深淵の覇者');
    const frameOf=(u,scope)=>u.page.locator(scope+' .honor-plate').getAttribute('data-rarity');
    assert.equal(await frameOf(x,'.rank-self'),'4');
    const choose=(u,field,n)=>u.rank('#rankBody [data-field="'+field+'"][data-value="'+n+'"]');
    const motto='月明かりの下で、一緒に秘宝を探そう。';
    await x.rank('.rank-mine');await x.rank('edit');
    const editing=x.rankCalls();
    await choose(x,'hero',2);await choose(x,'form',2);
    await choose(x,'stage',2);assert.match(await x.page.locator('.rank-person').innerText(),/死霊術師/);
    await choose(x,'stage',5);await x.snap('edit-hero');
    await choose(x,'tab',1);
    assert.equal(await x.page.locator('.look-frames button').count(),16);
    await x.page.waitForFunction(()=>[...document.querySelectorAll('.look-frames canvas')].every(el=>
      el.getContext('2d').getImageData(0,0,el.width,el.height).data.some(v=>v)));
    const frameArt=await x.page.locator('.look-frames .avatar-art').evaluateAll(async nodes=>{
      const styles=nodes.map(el=>getComputedStyle(el));
      const img=new Image();img.src=styles[0].backgroundImage.split('"')[1];await img.decode();
      return {width:img.naturalWidth,height:img.naturalHeight,tiles:styles.map(s=>
        [s.backgroundPositionX,s.backgroundPositionY].map(v=>Math.round(parseFloat(v)*3/100)))};
    });
    assert.equal(frameArt.width,frameArt.height);
    assert(frameArt.width>=4*224);
    assert.deepEqual(frameArt.tiles,Array.from({length:16},(_,i)=>[i%4,Math.floor(i/4)]));
    await choose(x,'frame',4);await x.snap('crests-top');
    await choose(x,'frame',15);await x.snap('crests-bottom');
    await choose(x,'decor',1);await choose(x,'scene',5);
    assert.equal(await x.page.locator('.look-scenes button').count(),12);
    const scenes=await x.page.locator('.look-scenes .vista').evaluateAll(async tiles=>{
      const img=new Image();img.src=getComputedStyle(tiles[0]).backgroundImage.split('"')[1];await img.decode();
      return tiles.map(el=>{
        const s=getComputedStyle(el);
        return [s.backgroundImage.includes('profile-scenes.webp'),Math.round(el.clientWidth/el.clientHeight),
          Math.round(parseFloat(s.backgroundPositionX)*2/100),Math.round(parseFloat(s.backgroundPositionY)*3/100)];
      });
    });
    assert.deepEqual(scenes,Array.from({length:12},(_,i)=>[true,2,i%3,Math.floor(i/3)]));
    assert(await x.page.locator('.look-scenes').evaluate(el=>
      el.getBoundingClientRect().bottom<=el.parentElement.getBoundingClientRect().bottom));
    for(const [index,town] of ['harbor','fortress','palace','legend'].entries()){
      await choose(x,'scene',index+2);
      const vista=x.page.locator('#lookPreview img.vista');
      assert.equal(await vista.getAttribute('src'),'art/town-'+town+'.webp?v='+(town==='harbor'?'quay1':'refuge1'));
      await vista.evaluate(el=>el.decode());
    }
    await x.snap('town-scenes');
    await x.page.evaluate(async()=>{const img=new Image();img.src='art/profile-realms.webp';await img.decode();});
    await choose(x,'scene',11);
    await x.snap('edit-scene');
    await choose(x,'scene',6);
    await choose(x,'decor',0);await choose(x,'frame',4);await x.snap('crests-sakura');
    await choose(x,'decor',1);await choose(x,'scene',11);
    await choose(x,'decor',0);await choose(x,'frame',15);
    await choose(x,'tab',3);await choose(x,'honor',3);await choose(x,'tab',2);
    await x.fill('lookLine','<test>');await x.rank('saveLook');
    assert.equal(await x.page.locator('#lookLine').getAttribute('aria-invalid'),'true');
    await x.fill('lookLine',motto);await x.snap('edit-line');
    assert.equal(x.rankCalls(),editing);
    await x.rank('saveLook');
    assert.equal(await x.page.locator('.rank-motto').textContent(),motto);
    assert.equal(await x.page.locator('.rank-person').getAttribute('data-edge'),'15');
    assert.equal(await x.page.locator('.rank-person .vista').getAttribute('viewBox'),'771 686 762 334');
    await x.snap('profile-own');
    await x.rank('edit');await x.rank('resetLook');await x.rank('#rankClose');
    assert.equal(await x.page.locator('.rank-motto').textContent(),motto);
    await x.rank('back');
    const selected='黄金の大商人';
    assert.equal(await x.page.locator('.rank-self .rank-honor').innerText(),selected);
    assert.equal(await x.page.locator('.rank-self .rank-avatar').getAttribute('aria-label'),'冥王');
    await x.page.waitForFunction(()=>{
      const el=document.querySelector('.rank-self .rank-avatar');
      if(!Art.sheet('summoner'))return false;
      const ref=document.createElement('canvas');ref.width=el.width;ref.height=el.height;
      paintHero(ref,'summoner',0,EVOS.summoner[1],EVO_MAX);
      return ref.toDataURL()===el.toDataURL();
    });
    await x.snap('list-hero390');
    await y.rank('.rank-mine');await y.rank('edit');await choose(y,'hero',2);
    assert.equal(await y.page.locator('.look-forms button:disabled').count(),3);
    await y.snap('edit320');await choose(y,'tab',1);
    await choose(y,'frame',7);await y.snap('crests320');
    await choose(y,'frame',14);await y.snap('torii320');
    await choose(y,'decor',1);await choose(y,'scene',9);await y.snap('vista320');
    assert(await y.page.locator('#lookPreview').evaluate(el=>el.getBoundingClientRect().top>=0));
    await choose(y,'tab',2);
    await y.fill('lookLine','夜'.repeat(32));await y.snap('edit320line');
    await y.rank('#rankClose');await y.rank('back');
    await x.rank('reception');
    await y.rank('#rankRefresh');
    const peer='.rank-line:not(.rank-self)';
    // 相手の選んだ称号・フレームを反映。未解放の進化姿は初期の姿にする。
    assert.equal(await y.page.locator(peer+' .rank-avatar').getAttribute('aria-label'),'召喚士');
    assert.equal(await y.page.locator(peer).getAttribute('data-edge'),'15');
    const peerFrame=await y.page.locator(peer+' .rank-icon').evaluate(async el=>{
      const style=getComputedStyle(el),img=new Image();
      img.src=style.backgroundImage.split('"')[1];await img.decode();
      return {pos:style.backgroundPosition,width:img.naturalWidth,height:img.naturalHeight};
    });
    assert.deepEqual(peerFrame,{pos:'100% 100%',width:640,height:640});
    assert.equal(await y.page.locator(peer+' .rank-honor').innerText(),selected);
    await y.snap('list-hero320');
    await y.rank(peer);await y.snap('rank-profile');
    assert.equal(await y.page.locator('.rank-identity b').innerText(),selected);
    assert.equal(await frameOf(y,'.rank-identity'),'3');
    assert.equal(await y.page.locator('.rank-motto').textContent(),motto);
    assert.equal(await y.page.locator('.rank-person').getAttribute('data-edge'),'15');
    assert.equal(await y.page.locator('.rank-emblem').evaluate(el=>getComputedStyle(el).backgroundPosition),'100% 100%');
    assert.equal(await y.page.locator('.rank-person .vista').getAttribute('viewBox'),'771 686 762 334');
    console.log('16 crests, 12 backgrounds, frame previews, save and peer compatibility OK');
    assert.equal(await y.page.locator('[data-rank="edit"]').count(),0);
    assert.match(await y.page.locator('#rankBody').innerText(),/受け付けていません/);
    await x.rank('reception');await y.rank('#rankRefresh');
    await y.rank('request');assert.match(await y.page.locator('#rankBody').innerText(),/申請中/);
    await x.rank('#rankRefresh');await x.rank(peer);await x.rank('approve');
    assert.match(await x.page.locator('#rankBody').innerText(),/登録済み/);
    await y.rank('back');
    const before=y.rankCalls(),seq=await y.page.evaluate(()=>SAVE.social.seq);
    for(let i=0;i<4;i++){
      await y.rank('#rankBody nav button[data-value="'+i+'"]');
      assert.equal(await y.page.locator('#rankBody nav [aria-pressed=true]').getAttribute('data-value'),String(i));
      if(i!==3)assert.equal(await y.page.locator(peer+' .rank-honor').innerText(),selected);
    }
    await y.tap('.rank-guide summary');await y.snap('rank-rules');
    const infinite='.rank-infinite';
    await y.rank(infinite);
    assert.deepEqual(await y.page.locator('#rankBody nav span').allTextContents(),['1位','1位','1位','―']);
    assert.deepEqual(await y.page.locator('.rank-line strong').allTextContents(),['W12','W1']);
    assert.equal(await y.page.locator(peer+' .rank-honor').innerText(),selected);
    await y.snap('paths320');await y.rank(peer);await y.snap('path-profile');
    assert.match(await y.page.locator('.rank-person').innerText(),/召喚士 ・ 冥王/);
    assert.match(await y.page.locator('.rank-path-result').innerText(),/戦士 ・ 天剣/);
    assert.match(await y.page.locator('.rank-path-result').innerText(),/2位.*W1/s);
    await y.rank('back');await y.rank('.rank-paths [data-value="hakai"]');
    assert.deepEqual(await y.page.locator('.rank-line strong').allTextContents(),['W2','W1']);
    await y.rank(infinite);assert.equal(await y.page.locator('.rank-jobs').count(),0);
    await y.rank(infinite);await y.rank('.rank-jobs [data-value="summoner"]');
    assert.equal(await y.page.locator('.rank-self').count(),0);
    await y.snap('noRecord320');
    assert.equal(y.rankCalls(),before);
    assert.equal(await y.page.evaluate(()=>SAVE.social.seq),seq);
    await y.tap('#rankClose');await y.rank('#openRanking');
    assert.equal(y.rankCalls(),before);
    await y.rank('#rankRefresh');assert.equal(y.rankCalls(),before+1);
    assert.equal(await y.page.evaluate(()=>SAVE.social.seq),seq);
    await y.page.evaluate(()=>{const now=Date.now;Date.now=()=>now()+31000;});
    await y.rank('#rankBody nav button[data-value="1"]');
    assert.equal(y.rankCalls(),before+2);
    await y.page.evaluate(()=>{SAVE.journeys.warrior.reached=122;writeSave()});
    await y.rank('#rankBody nav button[data-value="0"]');
    assert.equal(y.rankCalls(),before+3);
    assert.equal(await y.page.locator('.rank-self strong').innerText(),'無限W122');
    await x.rank('back');await x.rank(infinite);await x.snap('paths390');
    const jobs=await x.page.evaluate(()=>CLASSES.map(c=>[c.id,EVOS[c.id].map(e=>e.id)]));
    let wave=1;
    for(const [job,forms] of jobs){
      await x.rank('.rank-jobs [data-value="'+job+'"]');
      for(const form of forms){
        await x.rank('.rank-paths [data-value="'+form+'"]');
        assert.equal(await x.page.locator('.rank-self strong').innerText(),'W'+wave++);
        assert.equal(await x.page.locator('.rank-self .rank-avatar').getAttribute('aria-label'),'冥王');
        assert.equal(await x.page.locator('.rank-self .rank-honor').innerText(),selected);
      }
    }
    assert.equal(wave,25);
    await y.rank('#rankBody nav button[data-value="2"]');
    assert.equal(await y.page.locator('.rank-self strong').innerText(),'800 G');
    assert.equal(await y.page.locator('.rank-jobs').count(),0);
    // 長い桁の表示。1時間の持込上限内の値を使い、上限超過はサーバー単体で検証する。
    await y.page.evaluate(()=>{SAVE.gold=98765432;writeSave();});
    await y.rank('#rankRefresh');
    assert.equal(await y.page.locator('.rank-self strong').innerText(),'98,765,432 G');
    assert(await y.page.locator('.rank-self .rank-honor').evaluate(e=>e.scrollWidth<=e.clientWidth));
    await y.snap('list-gold320');
    const filter=(u,group)=>u.page.selectOption('#honorFilter',group);
    const ownership=(u,mode)=>u.rank('.honor-states [data-value="'+mode+'"]');
    const marks=(u,where='.look-honors')=>u.page.locator(where+' .honor-mark').allTextContents();
    const bonuses=()=>x.page.evaluate(()=>SAVE.social.honors.ranks);
    const original=await bonuses();
    await x.rank('.rank-mine');await x.rank('equip');
    assert.equal(await x.page.locator('.look-honors button:disabled').count(),0);
    assert.equal(await x.page.locator('[data-value="3"][data-field="honor"] .honor-mark').innerText(),'装着中');
    await x.snap('titles390');
    await x.page.locator('.honor-plate').first().evaluate(async el=>{
      const img=new Image();img.src=getComputedStyle(el,'::before').backgroundImage.split('"')[1];await img.decode();
    });
    // 小型端末の2列表示。9文字までの魔物討伐称号が装飾にかからないこと。
    const overlap=await x.page.evaluate(()=>{
      const sample=document.createElement('div');
      sample.style.cssText='position:fixed;visibility:hidden;width:124px';
      sample.innerHTML=HuntTitles.all.map(honorFrame).join('');
      document.body.append(sample);
      const names=[...sample.children].filter(el=>el.querySelector('i').getBoundingClientRect().width>
        el.clientWidth*[.81,.76,.66,.64,.65][el.dataset.rarity]+1).map(el=>el.textContent);
      sample.remove();
      return names;
    });
    assert.deepEqual(overlap,[]);
    const names=[];
    for(const [group,count] of [['旅立ち',6],['冒険',6],['秘宝',6],['街の復興',6],['無限編',4],['職業',8],['熟練度',17],['最終進化',24]]){
      await filter(x,group);
      const cards=x.page.locator('.look-honors button');
      assert.equal(await cards.count(),count);
      names.push(...await cards.locator('b').allTextContents());
      assert(await cards.evaluateAll(buttons=>buttons.every(b=>{
        const plate=b.querySelector('.honor-plate'),n=plate.dataset.rarity;
        const art=getComputedStyle(plate,'::before');
        return art.backgroundImage.includes('honor-plates.webp')&&parseFloat(art.backgroundPositionY)===n*25&&
          plate.querySelector('i').offsetWidth<=plate.clientWidth*.8&&b.querySelector('em').textContent===RARITY[n].name;
      })));
      if(group==='冒険'){
        await choose(x,'honor',115);
        assert.equal(await frameOf(x,'#lookPreview'),'4');
        assert.deepEqual(await cards.locator('em').allTextContents(),['コモン','アンコモン','アンコモン','レア','エピック','レジェンド']);
        await x.snap('honor-frames');
      }
      if(group==='無限編'||group==='冒険')assert.equal(await x.page.locator('.look-honors button:disabled').count(),0);
      if(group==='秘宝'){
        assert.equal(await cards.locator('[data-state=locked]').count(),5);
        assert.equal(await x.page.locator('.look-honors button:disabled').count(),5);
        await x.snap('honor-states');
        await ownership(x,'locked');
        assert.deepEqual(await marks(x),Array(5).fill('未獲得'));
        assert.equal(await x.page.locator('.look-honors button:enabled').count(),0);
        await ownership(x,'owned');
        assert.deepEqual(await marks(x),['獲得済み']);
        await ownership(x,'all');
        assert.equal(await cards.count(),6);
        assert.equal(await frameOf(x,'#lookPreview'),'4');
      }
    }
    assert.equal(new Set(names).size,77);
    const hunts=await x.page.evaluate(()=>({
      ids:[...Object.keys(ENEMIES),...BOSSES.map(b=>b.id)],
      all:HuntTitles.all
    }));
    assert.equal(hunts.ids.length,44);
    assert.equal(new Set([...names,...hunts.all.map(t=>t.name)]).size,209);
    assert.deepEqual(hunts.all.map(t=>t.id),Array.from({length:132},(_,i)=>200+i));
    for(const key of hunts.ids){
      const needs=hunts.all.filter(t=>t.key===key).map(t=>t.need);
      const i=hunts.ids.indexOf(key);
      assert.deepEqual(hunts.all.filter(t=>t.key===key).map(t=>t.rarity),i<13?[1,2,3]:[2,3,4]);
      assert.deepEqual(needs,i<10?[100,1000,10000]:i<13?[5,25,100]:i<41?[1,10,50]:[1,3,10]);
    }
    await filter(x,'魔物討伐');
    assert.equal(await x.page.locator('#huntFilter option').count(),5);
    assert.equal(await x.page.locator('.look-honors button:disabled').count(),1);
    await x.page.selectOption('#huntFilter','tidewyrm');
    assert.equal(await x.page.locator('.look-honors button:disabled').count(),3);
    await ownership(x,'owned');
    assert.match(await x.page.locator('#lookOptions').innerText(),/まだ獲得していません/);
    await filter(x,'全種類');await ownership(x,'locked');
    assert.equal(await x.page.locator('.look-honors button:enabled').count(),0);
    assert.match(await x.page.locator('#lookOptions').innerText(),/未遭遇の魔物の称号 117種/);
    assert.doesNotMatch(await x.page.locator('#lookOptions').innerText(),/砕星王|不死鳥狩り/);
    await filter(x,'最終進化');
    await choose(x,'honor',164);await x.snap('titles-evolution');
    await x.rank('saveLook');
    assert.equal(await x.page.locator('.rank-identity b').innerText(),'冥府の統率者');
    await x.rank('back');await x.rank('#rankRefresh');
    assert.deepEqual(await bonuses(),original);
    assert.equal(await x.page.locator('.rank-self .rank-honor').innerText(),'冥府の統率者');
    await y.rank('#rankRefresh');
    assert.equal(await y.page.locator(peer+' .rank-honor').innerText(),'冥府の統率者');
    assert.equal(await frameOf(y,peer),'2');
    await x.rank('#rankClose');await x.tap('#openBook');await x.tap('[data-monster="slime"]');
    assert.equal(await x.page.locator('.hunt-panel .earned').count(),2);
    assert.deepEqual(await marks(x,'.hunt-panel'),['獲得済み','獲得済み','未獲得']);
    assert.match(await x.page.locator('.hunt-panel').innerText(),/あと9,000体/);
    assert.deepEqual(await x.page.locator('.hunt-panel .honor-plate').evaluateAll(nodes=>nodes.map(b=>b.dataset.rarity)),['1','2','3']);
    await x.page.waitForFunction(()=>$('largeBeast').getContext('2d').getImageData(0,0,300,300).data.some(v=>v));
    await x.snap('hunt-book');
    await x.tap('[data-monster="starregent"]');
    assert.equal(await x.page.locator('.hunt-panel').count(),0);
    await x.tap('[data-monster="slime"]');await x.rank('#wearHunt');
    assert.equal(await x.page.inputValue('#huntFilter'),'slime');
    assert.deepEqual(await marks(x),['獲得済み','獲得済み','未獲得']);
    await choose(x,'honor',201);
    assert.deepEqual(await marks(x),['獲得済み','選択中','未獲得']);
    await x.snap('hunt-choices');await x.rank('saveLook');
    assert.equal(await x.page.locator('.rank-identity b').innerText(),'翠玉の採り手');
    await y.rank('#rankRefresh');
    assert.equal(await y.page.locator(peer+' .rank-honor').innerText(),'翠玉の採り手');
    assert.deepEqual(await bonuses(),original);
    await x.rank('#rankClose');await x.tap('#closeBook');await x.rank('#openRanking');
    await x.rank('.rank-mine');await x.rank('equip');
    assert.equal(await x.page.locator('[data-value="201"] .honor-mark').innerText(),'装着中');
    await filter(x,'魔物討伐');await x.snap('hunt-equipped');
    await filter(x,'最終進化');await choose(x,'honor',164);
    await x.rank('saveLook');await x.rank('back');
    await y.rank('.rank-mine');await y.rank('equip');await filter(y,'最終進化');
    assert.equal(await y.page.locator('.look-honors button:disabled').count(),21);
    await y.snap('titles320');await filter(y,'魔物討伐');
    assert.equal(await y.page.locator('.look-honors button:disabled').count(),2);
    await ownership(y,'locked');
    assert.deepEqual(await marks(y),['未獲得','未獲得']);
    await ownership(y,'all');
    console.log('Earned, locked, equipped and draft marks, category counts and mobile filters OK');
    await choose(y,'honor',200);await y.snap('hunt320');
    await filter(y,'旅立ち');await choose(y,'honor',101);
    await y.rank('#rankClose');await y.rank('back');
    await y.rank('leave');assert.equal(await y.page.evaluate(()=>SAVE.social.enrolled),false);
    await x.rank('#rankRefresh');
    await x.rank(infinite);
    await x.rank('.rank-jobs [data-value="warrior"]');await x.rank('.rank-paths [data-value="kensei"]');
    assert.equal(await x.page.locator('.rank-line').count(),1);
    await y.rank('.rank-mine');await y.rank('edit');await choose(y,'tab',2);
    await y.fill('lookLine','まだ非公開です');await choose(y,'tab',3);await choose(y,'honor',100);
    await y.rank('saveLook');
    assert.equal(await y.page.locator('.rank-identity b').innerText(),'灯火の旅人');
    assert.equal(await y.page.locator('.rank-motto').textContent(),'まだ非公開です');
    assert.equal(await y.page.evaluate(()=>SAVE.social.enrolled),false);
    await x.rank('.rank-mine');await x.rank('edit');await choose(x,'tab',3);
    assert.equal(await x.page.locator('#lookOptions [data-field="honor"][aria-pressed="true"]').getAttribute('data-value'),'164');
    await choose(x,'honor',5);await x.rank('saveLook');await x.rank('back');
    assert.equal(await x.page.locator('.rank-self .rank-honor').count(),0);
    await x.rank('.rank-mine');await x.rank('edit');await x.rank('resetLook');await x.rank('saveLook');
    assert.equal(await x.page.locator('.rank-motto').textContent(),'');
    await x.rank('equip');await filter(x,'熟練度');
    assert.equal(await x.page.locator('.look-honors button:disabled').count(),17);
    await x.rank('#rankClose');
    await x.page.evaluate(()=>{
      for(const c of CLASSES)SAVE.mastery[c.id]=1298750;
      writeSave();
    });
    await x.rank('equip');await filter(x,'熟練度');
    assert.equal(await x.page.locator('.look-honors button:enabled').count(),17);
    for(const [id,name] of [[184,'岩盤を砕く者'],[192,'大地を割る覇王'],[158,'八職の極致']]){
      await choose(x,'honor',id);await x.rank('saveLook');
      assert.equal(await x.page.locator('.rank-identity b').innerText(),name);
      if(id!==158){await x.rank('equip');await filter(x,'熟練度');}
    }
    await x.snap('full-mastery');await x.rank('back');await x.rank('#rankRefresh');
    assert.equal(await x.page.locator('.rank-self .rank-honor').innerText(),'八職の極致');
    await x.rank('.rank-mine');
    assert.match(await x.page.locator('#rankBody').innerText(),/熟練 Lv\.100/);
    console.log('77 unique titles, thresholds, equipped cosmetic, private saves, peers, ranking effects, previews and reset OK');
    await x.rank('#rankClose');
    const run=await x.page.evaluate(()=>{
      startGame('warrior');
      P.need=1e8;
      const e=spawnEnemy('bat',{elite:true});
      kill(e,'slash');kill(e,'slash');
      const saved=JSON.parse(localStorage.getItem(SAVE_KEY)).bestiary;
      kill(spawnEnemy('bat'),'slash');
      const result=[saved.bat,saved.slime,S.huntAwards.map(a=>a.id),$('toasts').innerText];
      onDeath(true);return result;
    });
    assert.deepEqual(run.slice(0,3),[100,1000,[203]]);
    assert.match(run[3],/蝙蝠狩り/);
    await x.page.waitForSelector('.hunt-result');
    assert.equal(await frameOf(x,'.hunt-result'),'1');
    assert.match(await x.page.locator('.hunt-result').innerText(),/コウモリ 100体/);
    await x.snap('hunt-result');
    console.log('44 species, 132 titles, existing records, hidden species, peer display, elite kill, one notification and results OK');
    assert(await y.page.evaluate(()=>{
      // 前期の入賞データがあるので、比較用の能力値だけは称号なしで取得する。
      delete SAVE.social.honors;
      const base=Training.bonuses('warrior');
      SAVE.social.honors={until:Date.now()+90000,ranks:[1,2,3,10]};
      newRun('warrior');
      const ok=P.up.atk===base.atk+.03&&P.up.plate===base.plate+.01&&P.up.xp===base.xp+.04&&Journey.payout(100,0)===161;
      P.up.honor.until=Date.now()-1;updatePlayer(1/60);
      return ok&&!P.up.honor&&Journey.payout(100,0)===155&&Math.abs(P.up.atk-base.atk)<1e-6;
    }));
    assert.deepEqual(errors,[]);
    console.log('Ranking opt-in, four boards + 24 paths, profiles, blocked requests, approval, withdrawal, four buffs, expiry OK');
    return;
  }
  const s=await start(390,844,{gold:25}),d2=await start(320,568,{gold:500});
  await s.tap('#friendsClose');await s.tap('#btnDungeon');await s.tap('#btnGo');
  await s.page.waitForFunction(()=>S.mode==='play');
  await s.page.evaluate(()=>{
    P.need=1e8;beginWave(5);spawnBoss();kill(S.boss,'slash');S.chest.tier=2;S.pending=0;
  });
  await s.page.waitForSelector('#packChest',{state:'visible'});
  await s.page.waitForTimeout(550);
  await s.snap('pack');
  await s.tap('#packChest');
  await s.page.waitForFunction(()=>S.floor===6);
  await s.tap('#btnPause');await s.tap('#btnGiveUp');await s.tap('#returnConfirm');
  await s.page.waitForSelector('#overStats .packed-count');
  await s.tap('.packed-count');await s.snap('result-vault');await s.tap('#friendsClose');
  const held=p=>p.page.evaluate(()=>Treasure.entries());
  assert.deepEqual(await held(s),[['5:2',1]]);
  await s.page.reload();await s.tap('#btnStart:enabled');await s.tap('#openMarket');
  await s.market('vault');await s.snap('vault');await s.market('sell');
  await s.fill('marketName','星灯');await s.market('join');
  const initial=(await s.data()).gold;
  const sell=async()=>{
    await s.fill('boxPrice','0');await s.market('quote');assert.match(await s.info(),/整数/);
    await s.fill('boxPrice','1009');
    assert.match(await s.page.locator('#marketQuote').innerText(),/100 G[\s\S]*909 G/);
    await s.fill('boxPrice','370');
    await s.snap('fee-input');await s.market('quote');
    assert.match(await s.page.locator('.market-payout').innerText(),/10%[\s\S]*37 G[\s\S]*333 G/);
    await s.snap('sell');await s.market('yes');
    assert.equal((await s.data()).gold,initial);
    assert.match(await s.info(),/出品しました/);
    assert.deepEqual(await held(s),[]);
  };
  await sell();await s.market('take');await s.market('yes');
  assert.equal((await s.data()).gold,initial);
  assert.deepEqual(await held(s),[['5:2',1]]);
  await s.market('sell');await sell();
  await d2.tap('#friendsClose');await d2.tap('#openMarket');
  await d2.page.waitForSelector('.q-no-trades');
  assert.equal(await d2.page.inputValue('.q-asset select'),'5:2');
  assert.match(await d2.page.innerText('.q-prices'),/370 G/);
  await d2.market('offers');
  await d2.fill('marketName','霧');await d2.market('join');
  await d2.snap('market');await d2.market('buy');await d2.snap('buy');
  dropMarket=true;await d2.market('yes');assert((await d2.data()).pending);
  assert.deepEqual(await held(d2),[]);
  await d2.page.reload();await d2.tap('#btnStart:enabled');await d2.tap('#openMarket');await d2.market('sales');
  assert.equal((await d2.data()).gold,130);assert.deepEqual(await held(d2),[['5:2',1]]);
  await s.market('refresh');assert.equal((await s.data()).gold,initial+333);
  assert.match(await s.page.locator('.market-history').innerText(),/333 G[\s\S]*370 G[\s\S]*37 G/);
  await s.snap('sold');
  await s.tap('#marketTabs [data-market="chart"]');
  await s.page.waitForSelector('.q-readout');
  assert.equal(await s.page.inputValue('.q-asset select'),'5:2');
  assert.match(await s.page.innerText('.q-stats'),/370 G[\s\S]*1件/);
  assert.equal(await s.page.locator('.q-tools button').count(),3);
  assert.equal(await s.page.locator('.q-dots circle').count(),1);
  assert.equal(await s.page.locator('.q-plot polyline').count(),0);
  await s.tap('[data-q="1"]');await s.page.waitForSelector('.q-readout');
  assert.match(await s.page.innerText('.q-readout'),/1 \/ 1件[\s\S]*370 G/);
  await s.market('sales');
  await d2.market('open');await d2.market('yes');await d2.page.waitForTimeout(720);await d2.snap('opened');
  assert((await d2.data()).gold>130);assert.deepEqual(await held(d2),[]);
  await d2.market('sales');await d2.market('vault');assert.deepEqual(await held(d2),[]);
  await d2.tap('#friendsClose');await d2.tap('#openFriends');await d2.act('reload');await d2.snap('buyer-friends');
  assert.deepEqual(await held(d2),[]);assert.equal(await d2.page.locator('#friendHeading').innerText(),'フレンド');
  await s.page.context().close();await d2.page.context().close();
  console.log('Chest market OK: carry, retreat, reload, listing, cancellation, anonymous sale, lost response, unpack');
  const seller=await start(390,844,{gold:50,relics:{0:{wave:5,n:2},15:{wave:10,n:1},35:{wave:90,n:2}}});
  const buyer=await start(320,568,{gold:800});
  for(const p of [seller,buyer]){
    await p.tap('#friendsClose');await p.tap('#openMarket');await p.market('vault');await p.market('relic');
    assert.equal(await p.page.locator('#friendHeading').innerText(),'市場');
  }
  assert.equal(await seller.page.locator('[data-market="sell"]').count(),2);
  assert.equal(await seller.page.locator('[data-key="r:15"]').count(),0);
  await seller.snap('relic-stock');
  const list=async(id,price)=>{
    await seller.tap('[data-market="sell"][data-key="r:'+id+'"]');
    if(!(await seller.data()).id){
      await seller.fill('marketName','白夜');await seller.market('join');
    }
    await seller.fill('boxPrice',String(price));await seller.market('quote');
    await seller.market('back');assert.equal(await seller.page.inputValue('#boxPrice'),String(price));
    assert.equal(await seller.page.locator('#marketQuote strong b').innerText(),price-Math.floor(price/10)+' G');
    await seller.market('quote');await seller.market('yes');
    assert.match(await seller.info(),/出品しました/);
    assert.equal((await seller.data()).r[id].owned,1);
  };
  await list(0,130);await seller.market('take');await seller.market('yes');
  assert.deepEqual((await seller.data()).r[0],{wave:5,n:2,owned:2});
  await list(0,130);await seller.market('vault');await list(35,490);
  await buyer.market('browse');await buyer.fill('marketName','旅猫');await buyer.market('join');
  await buyer.market('box');assert.equal(await buyer.page.locator('[data-market="buy"]').count(),0);
  await buyer.market('relic');await buyer.snap('relic-market');
  assert.equal(await buyer.page.locator('.market-relic .sealed-art').count(),2);
  assert.match(await buyer.page.locator('.market-relic b').first().innerText(),/深淵の星門/);
  await buyer.market('buy');await buyer.snap('relic-review');
  assert.match(await buyer.page.locator('.box-review').innerText(),/復活/);
  dropMarket=true;await buyer.market('yes');assert((await buyer.data()).pending);
  await buyer.page.reload();await buyer.tap('#btnStart:enabled');await buyer.tap('#openMarket');await buyer.market('sales');
  await buyer.snap('relic-purchased');
  const mystic={wave:0,n:1,owned:1,market:true};
  assert.deepEqual((await buyer.data()).r[35],mystic);assert.equal((await buyer.data()).gold,310);
  assert.equal(await buyer.page.locator('.market-relic .relic-art').count(),1);
  await buyer.market('browse');await buyer.market('buy');await buyer.market('yes');
  await buyer.market('sales');await buyer.snap('relic-history');
  assert.deepEqual((await buyer.data()).r[0],mystic);
  assert.equal((await buyer.data()).gold,180);
  await buyer.market('vault');assert.equal(await buyer.page.locator('[data-market="sell"]').count(),0);
  await seller.market('refresh');assert.equal((await seller.data()).gold,608);
  await seller.snap('relic-sales');
  assert.match(await seller.page.locator('.market-history').first().innerText(),/117 G[\s\S]*130 G[\s\S]*13 G/);
  assert.match(await seller.page.locator('.market-history').last().innerText(),/441 G[\s\S]*490 G[\s\S]*49 G/);
  assert.deepEqual((await seller.data()).r[35],{wave:90,n:2,owned:1});
  await buyer.page.reload();await buyer.tap('#btnStart:enabled');await buyer.open();await buyer.act('reload');
  assert.deepEqual((await buyer.data()).r[35],mystic);
  assert.equal(await buyer.page.evaluate(()=>Relics.count()),1);
  await seller.page.context().close();await buyer.page.context().close();
  console.log('Relic market OK: normal + mystic, unowned art, sale, refund, retry, duplicate limit and persistence');
  const a=await start(390,844,{gold:400,relics:{0:{wave:2,n:3},35:{wave:7,n:2}}});
  const d=await start(320,568,{gold:500,relics:{3:{wave:13,n:2}}});
  await a.snap('welcome');await d.snap('small');
  const id=await a.reg('蒼の騎士'),id2=await d.reg('紅の旅人');
  assert.notEqual(id,id2);
  await a.fill('friendID',id);await a.act('request');assert((await a.info()).includes('12'));
  await a.fill('friendID',id2);await a.act('request');assert((await a.info()).includes('送り'),await a.info());
  await d.act('reload');await d.snap('request');await d.act('approve');
  await a.act('reload');await a.snap('roster');
  if(process.env.TEST_SAFETY){
    a.page.on('dialog',dialog=>dialog.accept());
    for(const op of ['report','block','unblock']){
      if(op!=='unblock')await a.tap('.moderation summary');
      await a.tap('[data-safe="'+op+'"]');
      await a.page.waitForFunction(()=>$('friends').getAttribute('aria-busy')!=='true');
      assert.match(await a.info(),{report:/通報を受け付け/,block:/ブロックしました/,unblock:/ブロックを解除/}[op]);
    }
    await a.tap('#friendsClose');await a.tap('#openSettings');await a.tap('#eraseSection summary');
    await a.tap('#eraseAccount');assert.match(await a.page.innerText('#eraseStatus'),/確認欄/);
    await a.fill('eraseConfirm','削除');
    await Promise.all([a.page.waitForEvent('domcontentloaded'),a.tap('#eraseAccount')]);
    await a.page.waitForSelector('#btnStart:enabled');
    assert(await a.page.evaluate(()=>!SAVE.social&&!localStorage.getItem(SAVE_KEY+'-recovery')?.includes('"token":')));
    assert.deepEqual(errors,[]);console.log('Report, block, unblock, deletion and local clearance OK');return;
  }
  // Both players start private. Restore the square, save the design and visit from a second device.
  await a.tap('#friendsClose');await a.tap('#openTown');await a.tap('#townSpace');
  assert(await a.page.isVisible('#townSheet'));assert(await a.page.isHidden('#courtyard'));
  await a.tap('#townCancel');await a.tap('#townDress');
  assert.equal(await a.page.locator('#cityName').count(),0);
  await a.tap('#townCancel');
  await a.page.evaluate(()=>{
    Object.assign(SAVE.town,{inn:1,stars:1,clock:1,smith:1,market:1});
    SAVE.best.ranger={floor:123};
    writeSave();Town.refresh();
  });
  await a.tap('#townDress');
  assert(await a.page.isDisabled('[data-part="weather"][data-choice="1"]'));
  await a.fill('cityName','<bad>');assert(await a.page.isDisabled('#townPay'));
  await a.fill('cityName','蒼月の都');await a.tap('[data-part="mark"][data-choice="1"]');
  await a.tap('[data-part="hue"][data-choice="3"]');await a.tap('#townPay');
  assert.equal(await a.page.locator('#townDecor strong').textContent(),'蒼月の都');
  await a.tap('#townSpace');
  assert(await a.page.isDisabled('[data-kind="4"]'));
  await a.snap('yardWelcome');
  await a.tap('#yardNext');
  assert.equal(await a.page.locator('.yard-piece[aria-pressed="true"]').getAttribute('aria-label'),'赤屋根の家');
  await a.tap('[data-group="1"]');
  for(let j=0;j<5;j++)await a.tap('[data-kind="13"]');
  assert.equal(await a.page.locator('#yardBoard .yard-piece').count(),12);
  await a.tap('#yardRemove');
  assert.equal(await a.page.locator('#yardBoard .yard-piece').count(),11);
  for(let j=0;j<5;j++)await a.tap('#yardUndo');
  assert.equal(await a.page.locator('#yardBoard .yard-piece').count(),8);
  await a.tap('[data-group="0"]');
  await a.tap('#yardClear');await a.tap('#yardUndo');await a.tap('[data-piece="0"]');
  await a.tap('#yardReplace');await a.tap('[data-kind="2"]');
  await a.tap('#yardSize');await a.tap('#yardFlip');await a.snap('yardPicked');
  const board=await a.page.locator('#yardBoard').boundingBox();
  const home=await a.page.locator('[data-piece="0"]').boundingBox();
  await a.page.mouse.move(home.x+home.width/2,home.y+home.height/2);
  await a.page.mouse.down();
  await a.page.mouse.move(home.x+home.width/2+board.width*.05,home.y+home.height/2+board.height*.08,{steps:6});
  await a.page.mouse.up();
  await a.tap('#yardPreview');await a.snap('yardLook');
  await a.page.evaluate(()=>{window.realWriteSave=writeSave;window.writeSave=()=>false;});
  await a.tap('#yardSave');
  assert.match(await a.page.locator('#yardNotice').textContent(),/保存できません/);
  assert(await a.page.evaluate(()=>!SAVE.cityStyle.garden));
  await a.page.evaluate(()=>{window.writeSave=realWriteSave;});
  await a.tap('#yardSave');
  assert.deepEqual(await a.page.evaluate(()=>SAVE.cityStyle.garden[0]),[2,25,56,2,1]);
  await a.tap('#townSpace');await a.tap('#yardClear');await a.tap('#yardClose');
  assert(await a.page.isVisible('#courtyard'));await a.tap('#yardClose');
  assert.equal(await a.page.evaluate(()=>SAVE.cityStyle.garden.length),8);
  await a.page.evaluate(()=>{
    Object.assign(SAVE.town,{inn:5,stars:5,clock:5,smith:5,market:5,beacon:3});
    writeSave();Town.refresh();
  });
  await a.tap('#townDress');await a.tap('[data-part="weather"][data-choice="1"]');await a.snap('editor');
  await a.tap('#townPay');await a.snap('city');await a.tap('#closeTown');
  await a.page.reload();await a.tap('#btnStart');await a.open();
  assert.equal(await a.page.evaluate(()=>SAVE.cityStyle.weather),1);
  assert.equal(await d.page.locator('.friend-entry [data-do="record"]').count(),0);
  await a.page.evaluate(()=>{SAVE.mastery.ranger=1298750;SAVE.masteryPaid.ranger=100;writeSave();});
  await a.act('share');await a.snap('consent');await a.act('confirm');
  await d.act('reload');await d.snap('shared');
  await d.tap('.friend-entry [data-do="record"]');await d.snap('visit');
  assert.match(await d.page.locator('.friend-record').innerText(),/無限W23/);
  assert.match(await d.page.locator('.friend-record').innerText(),/レンジャー\s+熟練 Lv\.100/);
  assert.equal(await d.page.locator('.friend-record .city-ribbon').textContent(),'蒼月の都');
  await d.act('garden');await d.snap('yardVisit');
  assert(await d.page.isHidden('#yardSave'));assert(await d.page.isHidden('#yardTools'));
  assert.equal(await d.page.locator('#yardBoard .yard-piece').count(),8);
  assert.equal(await d.page.locator('#yardBoard .yard-piece').first().getAttribute('aria-label'),'森の隠れ家');
  assert.equal(await d.page.locator('#yardBoard .yard-piece').first().evaluate(el=>el.style.left),'25%');
  assert.equal(await d.page.locator('#yardBoard .yard-piece').first().evaluate(el=>el.style.getPropertyValue('--flip')),'-1');
  await d.tap('#yardClose');
  await d.act('visit');await d.snap('square');await d.act('roster');
  await a.page.evaluate(()=>{SAVE.journeys.ranger.reached=55;writeSave();});
  await a.act('reload');await d.act('reload');
  assert.match(await d.page.locator('.friend-entry').innerText(),/無限W55/);
  await a.act('share');await d.act('reload');
  assert.equal(await d.page.locator('.friend-entry [data-do="record"]').count(),0);
  await a.make(-36,120);
  assert.equal((await a.data()).r[35].owned,1);
  await a.tab('trade');assert.equal(await a.page.locator('#tradeGive option[value="-36"]').count(),0);
  await d.act('reload');await d.act('inbox');await d.snap('offer');
  assert.equal(await d.page.locator('.friend-pair .sealed-art').count(),1);
  await d.act('accept');lose=true;await d.act('confirm');
  assert((await d.data()).pending,await d.info());
  assert.equal((await d.data()).gold,380);
  await d.page.reload();await d.tap('#btnStart');await d.open();
  let y=await d.data();
  assert.equal(y.gold,380);assert.deepEqual(y.r[35],{n:1,wave:0,owned:1});
  assert(!y.pending,await d.info());
  await a.act('reload');assert.equal((await a.data()).gold,520);
  await d.make(-4,-1);await a.act('reload');await a.tab('history');await a.act('accept');await a.act('confirm');
  await d.act('reload');assert.equal((await d.data()).r[0].owned,1);
  assert.equal((await a.data()).r[3].owned,1);
  assert.equal((await a.data()).r[0].owned,2);
  await d.make(100,-1);await d.act('cancel');await d.act('confirm');
  assert.equal((await d.data()).gold,380);
  await a.make(-1,50);await d.act('reload');await d.tab('history');await d.act('decline');await d.act('confirm');
  await a.act('reload');await a.snap('history');
  assert.deepEqual((await a.data()).r[0],{wave:2,n:3,owned:2});
  await a.tap('#friendsClose');await a.tap('[data-relic-book]');await a.tap('[data-relic="0"]');await a.snap('detail');
  assert((await a.page.locator('#relicDetail').textContent()).includes('所持 2 個'));
  await a.tap('#relicClose');await a.tap('#closeBook');await a.open();
  await a.act('remove');await a.act('confirm');await d.act('reload');
  assert.equal(await d.page.locator('[data-do="pick"]').count(),0);
  // 冒険で再入手・育成で消費したあとも累計と現在庫が混同されない。
  await d.page.evaluate(()=>{Relics.acquire(SAVE,35,22);SAVE.gold-=30;writeSave()});
  await d.act('reload');await d.act('reload');
  const after=await d.data();
  assert.equal(after.gold,350);
  assert.deepEqual(after.r[35],{wave:0,n:2,owned:2});
  assert(!after.pending);
  await d.page.evaluate(()=>{
    const old=savedCopy,other=JSON.stringify({...SAVE,gold:SAVE.gold+5});
    localStorage.setItem(SAVE_KEY,other);
    dispatchEvent(new StorageEvent('storage',{key:SAVE_KEY,oldValue:old,newValue:other}));
  });
  assert(await d.page.evaluate(()=>$('staleSave').open&&!writeSave()&&JSON.parse(localStorage.getItem(SAVE_KEY)).gold===355));
  assert.deepEqual(errors,[]);
  console.log('Friendship, mythic for gold, normal swap, interrupted approval, recovery, duplicate protection, cancel, decline, ledger, removal OK');
 }finally{await b.close()}
}
module.exports=run;
if(require.main===module)(async()=>{
 const home=process.env.ABYSS_SERVER||path.resolve(root,'../abyss-exchange');
 const {execute}=await import(require('node:url').pathToFileURL(path.join(home,'worker/exchange.mjs')));
 const {DatabaseSync}=require('node:sqlite');
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec(fs.readFileSync(path.join(home,'drizzle/0000_legal_calypso.sql'),'utf8'));
 sqlite.exec(fs.readFileSync(path.join(home,'drizzle/0001_burly_luminals.sql'),'utf8'));
 sqlite.exec(fs.readFileSync(path.join(home,'drizzle/0002_cold_edwin_jarvis.sql'),'utf8'));
 const db={
   batch(ops){
     sqlite.exec('BEGIN');
     try{const results=ops.map(q=>q.run());sqlite.exec('COMMIT');return results;}
     catch(error){sqlite.exec('ROLLBACK');throw error;}
   },
   prepare(sql){
     const q=sqlite.prepare(sql);
     const bind=(...args)=>({all:()=>({results:q.all(...args)}),run:()=>({meta:q.run(...args)})});
     return {bind,...bind()};
   }
 };
 await run(async r=>{
   const m=r.postDataJSON(),json=await execute(db,m);
   // テスト用の一時DBにのみ前期の戦績を設定し、実際の集計で2つの称号を得る。
   if(process.env.TEST_RANK&&m.op==='participate'&&m.enabled){
     const p=json.state,key=Object.keys(p.scores).find(k=>p.scores[k]),prev='p'+(Number(key.slice(1))-1);
     const previous={wave:p.name==='星降る城'?205:125,gold:p.wallet[0],town:0,relic:0};
     sqlite.prepare('UPDATE players SET ledger=json_set(ledger,?,json(?)) WHERE id=?')
       .run('$.scores.'+prev,JSON.stringify(previous),p.id);
   }
   return {json,headers:{'Access-Control-Allow-Origin':new URL(url).origin}};
 });
})().catch(e=>{console.error(e);process.exitCode=1});
