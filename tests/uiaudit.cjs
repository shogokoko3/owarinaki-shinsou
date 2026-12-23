'use strict';
// AIユーザ（画面の点検役）。3種類の画面幅で主な画面を開き、40px未満の操作部品、11px未満の文字、
// 画面外へのはみ出し、切れた文字を数える。問題がなければ何も表示しない。
// node tests/uiaudit.cjs   NODE_PATH に playwright-core のあるディレクトリを指定。画面写真は AIUSER_OUT に保存。
const {chromium}=require('playwright-core');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const root=path.join(__dirname,'..');
const out=process.env.AIUSER_OUT||fs.mkdtempSync(path.join(os.tmpdir(),'uiaudit-'));
// 実セーブとは別のオリジンで、リポジトリのファイルをそのまま配信する。
async function serve(page) {
  await page.route('**/*', route => {
    const u = new URL(route.request().url()), file = path.resolve(root, decodeURIComponent(u.pathname.slice(1)) || 'index.html');
    if (u.hostname !== 'aiuser.test' || !file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.abort();
    return route.fulfill({path: file});
  });
}

const scan=()=>{
  const vw=innerWidth,vh=innerHeight,res={small:[],tiny:[],overflow:[],clip:[]};
  const top=document.querySelector('dialog[open]:last-of-type')||document.body;
  const seen=el=>{const r=el.getBoundingClientRect();if(r.width<1||r.height<1)return null;const s=getComputedStyle(el);if(s.visibility==='hidden'||s.display==='none'||+s.opacity===0)return null;
    const x=Math.min(vw-1,Math.max(0,r.left+r.width/2)),y=Math.min(vh-1,Math.max(0,r.top+r.height/2));const hit=document.elementFromPoint(x,y);if(!hit||!(el.contains(hit)||hit.contains(el)))return null;return r;};
  const name=el=>(el.id?'#'+el.id:el.className&&typeof el.className==='string'?'.'+el.className.split(' ')[0]:el.tagName.toLowerCase())+' "'+(el.textContent||el.getAttribute('aria-label')||'').trim().slice(0,14)+'"';
  for(const el of document.querySelectorAll('button,a[href],select,input,summary,[role=switch],[role=tab]')){
    const r=seen(el);if(!r||el.disabled)continue;
    if(r.top>vh||r.bottom<0)continue;
    if(Math.min(r.width,r.height)<40)res.small.push(name(el)+' '+Math.round(r.width)+'x'+Math.round(r.height));
    if(r.right>vw+1||r.left<-1)res.overflow.push(name(el));
  }
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);const tiny=new Map();
  for(let n;(n=w.nextNode());){const t=n.textContent.trim();if(t.length<2)continue;const el=n.parentElement;const r=seen(el);if(!r||r.top>vh||r.bottom<0)continue;
    const fs=parseFloat(getComputedStyle(el).fontSize);if(fs<11)tiny.set(name(el),fs);
    if(el.scrollWidth>el.clientWidth+2&&getComputedStyle(el).overflow!=='visible'&&el.children.length===0)res.clip.push(name(el));}
  res.tiny=[...tiny].map(([k,v])=>k+' '+v+'px');
  res.docOverflow=document.documentElement.scrollWidth>vw+1;
  return res;
};
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  const report={};
  for(const [W,H] of [[320,568],[390,844],[1280,800]]){
    const mobile=W<700;
    const ctx=await browser.newContext({viewport:{width:W,height:H},isMobile:mobile,hasTouch:mobile});
    const page=await ctx.newPage();const errs=[];
    page.on('pageerror',e=>errs.push(e.message));
    await serve(page);
    await page.goto('http://aiuser.test/?mute=1&gold=normal');
    await page.waitForFunction(()=>!document.getElementById('btnStart').disabled);
    const rec=async(name)=>{await page.waitForTimeout(350);const r=await page.evaluate(scan);report[W+' '+name]=r;await page.screenshot({path:path.join(out,`audit-${W}-${name}.png`)});};
    const closeAll=()=>page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
    await rec('title');
    await page.click('#btnStart');await rec('home');
    for(const id of ['openTown','openSmith','openBook','openMarket','openSettings']){
      await page.evaluate(i=>document.getElementById(i).click(),id);await rec(id);await closeAll();
    }
    await page.click('#btnDungeon');await rec('select');
    for(const p of ['loadout','evolution','mastery']){await page.evaluate(k=>document.querySelector(`[data-page="${k}"]`).click(),p);await rec('select-'+p);}
    await page.evaluate(()=>document.getElementById('openMap')?.click());await rec('map');await closeAll();
    await page.click('#btnGo');await page.waitForFunction(()=>S.mode==='play');
    // 中盤の混雑した状態を作る（戦闘ロジックは本体のまま）
    await page.evaluate(()=>{P.up.atk=6;P.up.hp=4000;recalc();P.hp=P.st.maxHp;for(let i=0;i<30*400&&S.floor<12;i++){INPUT.x=Math.cos(i/40);INPUT.y=Math.sin(i/40);update(1/30);if(S.chest&&!S.chest.done){if(S.chest.opened===false)Treasure.open(S.chest);if(Treasure.ready(S.chest))Treasure.advance(S.chest);}
      while(S.pending>0){S.pending--;applyChoice(rollChoices()[0]);if(canEvolve(P.lv-S.pending))evolve();}}renderSubIcons();});
    await rec('battle');
    await page.evaluate(()=>{S.pending=1;});await page.waitForFunction(()=>S.mode==='levelup');await rec('levelup');
    await page.evaluate(()=>{document.querySelector('#luCards .card').click();});await page.waitForTimeout(400);await page.click('#luConfirm');
    await page.evaluate(()=>{if(S.mode==='evolve'){document.getElementById('btnEvoOk').disabled=false;closeEvolve();}openPause();});await rec('pause');
    await page.evaluate(()=>{resume();openBag('play');});await rec('bag');
    await page.evaluate(()=>{closeBag();P.inv=0;P.revive=false;P.hp=1;hurtPlayer(99999);});await page.waitForTimeout(1600);await rec('result');
    report[W+' errors']=errs;
    await ctx.close();
  }
  fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify(report,null,1));
  for(const [k,v] of Object.entries(report)){
    if(Array.isArray(v)){if(v.length)console.log(k,v);continue;}
    const line=[];for(const key of ['small','tiny','overflow','clip'])if(v[key].length)line.push(key+'('+v[key].length+'): '+v[key].slice(0,6).join(' | '));
    if(v.docOverflow)line.push('DOC OVERFLOW');
    if(line.length)console.log('['+k+'] '+line.join('  ;;  '));
  }
  console.log('画面写真と audit.json: '+out);
  await browser.close();
})().catch(e=>{console.error('AUDIT FAILED',e);process.exit(1);});
