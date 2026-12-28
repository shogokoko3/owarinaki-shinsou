'use strict';
// 実課金やネット接続は行わず、ストアからの検証結果を模擬する。
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../js/autoskill.js'),'utf8');
const owned={productId:'owarinaki.auto_skill',verified:true,active:true,revoked:false,type:'non_consumable'};
function game(sale,save={autoSkill:true}){
  const nodes={},listeners={};
  const context={
    window:{addEventListener(name,cb){listeners[name]=cb;},AbyssStore:{getVerifiedPurchase:async()=>owned}},
    document:{hidden:false,addEventListener(){}},
    $(id){return nodes[id]??={setAttribute(k,v){this[k]=v;}};},
    S:{mode:'play'}, P:{x:1,y:1,skill:{},cls:{skill:{id:'quake'}}},SAVE:save,
    INPUT:{x:0,y:1},Voices:{play(){}}, calls:[],areaM:()=>1,writeSave:()=>true,
    nearest:()=>({x:80,y:1}),chestWaiting:()=>false,setTimeout,clearTimeout
  };
  context.useSkill=()=>{context.calls.push({...context.INPUT});context.P.skillT=5;return true;};
  const env=vm.createContext(context);
  const api=vm.runInContext((sale?code.replace('const onSale = false;','const onSale = true;'):code)+'\nAutoSkill',env);
  if(!sale)delete env.window.AbyssStore;
  api.init();
  return {api,nodes,listeners,env};
}
(async()=>{
  const free=game(false,{});
  assert(free.nodes.storePanel.hidden);
  const test=game(true);
  let claimed=false;
  const bridge=test.env.window.AbyssStore;
  bridge.getVerifiedPurchase=async()=>claimed?owned:null;
  bridge.purchase=async()=>owned;
  bridge.restore=async product=>{assert.equal(product,owned.productId);claimed=true;};
  await test.api.refresh();
  await test.nodes.buyAuto.onclick();assert(test.nodes.autoSkill.disabled);
  await test.nodes.restoreAuto.onclick();assert(!test.nodes.autoSkill.disabled);
  claimed=false;await test.api.refresh();assert(test.nodes.autoSkill.disabled);
  await free.api.refresh();
  assert(!free.nodes.autoSkill.disabled);assert.match(free.nodes.autoHint.textContent,/無料開放中/);
  assert.equal(free.nodes.autoSkill['aria-checked'],'false');assert(free.nodes.skillAuto.hidden);
  free.api.tick();assert.equal(free.env.calls.length,0);
  free.env.writeSave=()=>false;free.nodes.autoSkill.onclick();
  assert.equal(free.nodes.autoSkill['aria-checked'],'false');
  free.env.writeSave=()=>true;free.nodes.autoSkill.onclick();
  assert.deepEqual(free.env.SAVE,{autoSkill:true});
  await free.api.refresh();free.api.tick();assert.equal(free.env.calls.length,1);
  const saved={...free.env.SAVE};
  const restored=game(false,{...saved});
  assert(!restored.nodes.skillAuto.hidden);restored.nodes.autoSkill.onclick();
  restored.api.tick();assert.equal(restored.env.calls.length,0);assert(restored.nodes.skillAuto.hidden);
  // 販売開始時、無料期間のオン設定だけでは発動させない。
  const {api,nodes,env,listeners}=game(true,saved);
  assert(nodes.autoSkill.disabled);api.tick();assert.equal(env.calls.length,0);
  const provide=async value=>{env.window.AbyssStore.getVerifiedPurchase=async()=>value;await api.refresh();};
  await provide(null);assert(nodes.autoSkill.disabled);assert(nodes.skillAuto.hidden);
  assert.doesNotMatch(nodes.autoHint.textContent,/無料開放中/);
  nodes.autoSkill.onclick();api.tick();assert.equal(env.calls.length,0);
  for(const patch of [{verified:false},{active:false},{revoked:true},{type:'subscription'},{productId:'other'}]){
    await provide({...owned,...patch});assert(nodes.autoSkill.disabled);api.tick();
  }
  assert.equal(env.calls.length,0);
  let finish;
  env.window.AbyssStore.getVerifiedPurchase=()=>new Promise(resolve=>{finish=resolve;});
  const stale=api.refresh();
  await provide(null);finish(owned);await stale;assert(nodes.autoSkill.disabled);
  await provide(owned);assert(!nodes.autoSkill.disabled);
  nodes.autoSkill.onclick();api.tick();assert(!env.SAVE.autoSkill);nodes.autoSkill.onclick();
  for(const key of ['pending','breakT']){env.S[key]=1;api.tick();env.S[key]=0;}
  env.S.mode='pause';api.tick();env.S.mode='play';
  env.chestWaiting=()=>true;api.tick();env.chestWaiting=()=>false;
  env.nearest=()=>null;api.tick();env.nearest=()=>({x:80,y:1});
  assert.equal(env.calls.length,0);
  for(const id of ['quake','archon','frostrain','chain','sanctuary','shadow','raiko','frostfog']){
    env.P.cls.skill.id=id;env.P.skillT=0;api.tick();api.tick();
    if(id==='raiko'||id==='shadow')assert.deepEqual(env.calls.at(-1),{x:79,y:0});
    assert.deepEqual(env.INPUT,{x:0,y:1});
  }
  assert.equal(env.calls.length,8);
  env.window.AbyssStore.getVerifiedPurchase=async()=>({...owned,revoked:true});
  await listeners['abyss-purchase-changed']();assert(nodes.autoSkill.disabled);
  env.window.AbyssStore.getVerifiedPurchase=async()=>{throw new Error('offline');};
  await api.refresh();assert(nodes.autoSkill.disabled);
  console.log('Auto skill OK: free access, preference, sale transition, purchase, refund, stale replies, all 8 jobs, cooldown, input and pause');
})().catch(e=>{console.error(e);process.exitCode=1;});
