'use strict';
// 月凪の港の鍛冶屋。倉庫には職業と部位ごとに強化値だけを保存（未作成と +0 を区別）。
const Forge = (() => {
  const slots=['weapon','armor'];
  const names={
    warrior:['潮断ちの大剣','黒潮の鎧'], summoner:['月珊瑚の霊杖','海霧のローブ'],
    ranger:['潮騒の弓','海燕のマント'], mage:['灯台守の魔杖','星波のローブ'],
    paladin:['錨星の戦槌','白波の大盾'], assassin:['潮影の双短剣','夜凪の外套'],
    samurai:['月汐の打刀','潮鉄の胴丸'], alchemist:['蒼炎の投擲瓶','深海のコート']
  };
  const cap=lv=>Math.max(0,(lv-1)*2);
  const level=()=>SAVE.town.portForge||0;
  const number=n=>Number.isSafeInteger(n)&&n>=0?n:0;
  function load(save){
    const old=save.smithy, gear={};
    for(const {id} of CLASSES)for(const slot of slots){
      const n=old?.gear?.[id]?.[slot];
      if(save.town.portForge && Number.isInteger(n) && n>=0 && n<=cap(save.town.portForge))
        (gear[id]??={})[slot]=n;
    }
    save.smithy={iron:number(old?.iron),stone:number(old?.stone),gear};
  }
  const stock=id=>SAVE.smithy.gear[id]||{};
  const total=({iron,stone})=>'鍛鉄 '+iron+'　強化石 '+stone;
  function yieldFor(items){
    let iron=0,stone=0;
    for(const it of items){
      if(!slots.includes(it.slot)||it.starter||it.issued||it.forged)continue;
      iron+=[1,2,3,5,8][it.rar];
      stone+=[1,1,2,3,5][it.rar];
    }
    return {iron,stone};
  }
  const earned=m=>m?.iron?'鍛鉄 +'+m.iron+'　強化石 +'+m.stone:'';
  // 手動・自動・満杯時とも、実際にかばんから消えた品だけを加算。
  function recover(items){
    const m=yieldFor(items);
    if(!m.iron)return '';
    const log=S.smithLoot??={iron:0,stone:0};
    for(const key of ['iron','stone']){
      SAVE.smithy[key]+=m[key];
      log[key]+=m[key];
    }
    return earned(m);
  }
  function equipment(cls,slot,n){
    const base=cls.start[slot];
    const stats=slot==='weapon'?{dmg:Math.round(base.dmg*(1.3+n*.12))}:
      {hp:base.hp+14+n*5,arm:base.arm+1+Math.floor(n/2)};
    const name=names[cls.id][slots.indexOf(slot)];
    return {...base,...stats,slot,name:n?name+' +'+n:name,forged:true,issued:true};
  }
  function outfit(cls,gear=stock(cls.id)){
    const s={...cls.start};
    for(const slot of slots)if(gear[slot]!=null)s[slot]=equipment(cls,slot,gear[slot]);
    return s;
  }
  function recipe(id,slot){
    if(!level()||!Object.hasOwn(names,id)||!slots.includes(slot))return null;
    const n=stock(id)[slot]??-1;
    if(n>=cap(level()))return null;
    return {n,iron:n<0?(slot==='weapon'?18:14):0,stone:n<0?0:4+2*n};
  }
  function craft(id,slot,expected){
    const r=recipe(id,slot),old=SAVE.smithy;
    if(!r||r.n!==expected)return '装備の状態が変わりました。';
    if(old.iron<r.iron||old.stone<r.stone)return '素材が足りません。';
    const gear={...old.gear,[id]:{...stock(id),[slot]:r.n+1}};
    const next={...SAVE,smithy:{iron:old.iron-r.iron,stone:old.stone-r.stone,gear}};
    if(!writeSave(next,true))return '保存できません。素材は消費していません。再読み込みしてください。';
    SAVE=next;
    return '';
  }
  // 出発前に選んだ分だけを倉庫から移し、戦闘中の保存・再読み込みによる二重所持を防ぐ。
  function depart(id,chosen){
    const keep={...stock(id)}, carried={};
    for(const slot of slots)if(chosen.includes(slot)&&keep[slot]!=null){
      carried[slot]=keep[slot];
      delete keep[slot];
    }
    if(!Object.keys(carried).length)return {};
    const next={...SAVE,smithy:{...SAVE.smithy,gear:{...SAVE.smithy.gear,[id]:keep}}};
    if(!writeSave(next,true))return null;
    SAVE=next;
    return carried;
  }
  function settle(returned){
    if(!S.carried||!Object.keys(S.carried).length)return;
    const id=P.cls.id, gear=S.carried;
    S.carried=null;
    if(returned)SAVE.smithy.gear[id]={...stock(id),...gear};
    S.forgeResult=(returned?'持ち帰った鍛冶装備':'戦闘不能で失った鍛冶装備')+'　'+
      Object.keys(gear).map(slot=>equipment(P.cls,slot,gear[slot]).name).join('・');
  }
  function result(){
    return [S.forgeResult,earned(S.smithLoot)].filter(Boolean).map(t=>'<p class="smith-result">'+t+'</p>').join('');
  }

  const stats=it=>it.slot==='weapon'?'威力 '+it.dmg:'HP +'+it.hp+'　防御 +'+it.arm;
  const badge=it=>'<span class="smith-art">'+bagIcon(it)+'</span>';
  function prepare(id,trial){
    const dlg=$('forgeTrip'),cls=CLS[id],owned=stock(id);
    const list=slots.filter(k=>owned[k]!=null);
    if(!list.length)return false;
    $('tripList').innerHTML=list.map(k=>{
      const it=equipment(cls,k,owned[k]);
      return '<label><input type="checkbox" checked value="'+k+'">'+badge(it)+
        '<span>'+it.name+'<small>'+stats(it)+'</small></span></label>';
    }).join('');
    $('tripError').textContent='';
    $('tripGo').onclick=()=>{
      if(!dlg.open)return;
      const chosen=Array.from(dlg.querySelectorAll('input:checked'),e=>e.value);
      const carried=depart(id,chosen);
      if(!carried){$('tripError').textContent='保存できません。装備は街に残っています。再読み込みしてください。';return;}
      dlg.close();
      startGame(id,trial,carried);
    };
    $('tripCancel').onclick=()=>dlg.close();
    dlg.showModal();
    return true;
  }

  function draw(message='',glow=''){
    const id=$('smithJob').value,cls=CLS[id],lv=level(),max=cap(lv);
    $('smithMaterials').textContent=total(SAVE.smithy);
    $('smithNotice').textContent=message;
    $('smithBody').append($('smithConfirm'));
    $('smithItems').innerHTML=slots.map(slot=>{
      const current=stock(id)[slot]??-1,r=recipe(id,slot);
      const it=equipment(cls,slot,Math.max(0,current));
      const next=r?equipment(cls,slot,current+1):null;
      const before=current<0?{...cls.start[slot],slot}:it;
      const label=current<0?'作成':'強化';
      const key=r?.iron?'iron':'stone';
      const need=r?r[key]-SAVE.smithy[key]:0;
      const price=r?(key==='iron'?'鍛鉄 ':'強化石 ')+r[key]:'';
      const unavailable=lv===5?'最大まで強化済み':'鍛冶屋 Lv.'+(lv+1)+' で＋'+(max+1)+'を解放';
      return '<article class="smith-piece'+(slot===glow?' temper':'')+'"><header>'+badge(it)+
        '<div><small>'+SLOT_NAME[slot]+'　'+(current<0?'未作成':current?'強化済み':'作成済み')+'</small><h3>'+it.name+'</h3></div></header>'+
        '<p>'+stats(before)+(next?' → <b>'+stats(next)+'</b>':'')+'</p>'+
        (r?'<button type="button" class="btn primary" data-work="'+slot+'" '+(need>0?'disabled':'')+'>'+
          label+(current<0?'':' ＋'+(current+1))+'　'+price+(need>0?'（あと'+need+'）':'')+'</button>':
          '<p class="smith-limit">'+unavailable+'</p>')+'</article>';
    }).join('');
    $('smithConfirm').hidden=true;
    for(const button of $('smithItems').querySelectorAll('button'))button.onclick=()=>{
      const slot=button.dataset.work,r=recipe(id,slot);
      if(!r)return;
      const box=$('smithConfirm');
      $('smithOrder').textContent=equipment(cls,slot,r.n+1).name+'を'+(r.n<0?'作成':'強化')+'しますか？';
      $('smithCost').textContent=(r.iron?'鍛鉄 '+r.iron:'強化石 '+r.stone)+' を使います。';
      button.after(box);box.hidden=false;button.hidden=true;
      $('smithItems').querySelectorAll('button[data-work]').forEach(b=>{if(b!==button)b.hidden=false;});
      $('smithBack').onclick=()=>{box.hidden=true;button.hidden=false;};
      $('smithMake').onclick=()=>{
        if(box.hidden||!$('smithDialog').open)return;
        box.hidden=true;
        const err=craft(id,slot,r.n);
        if(!err)sfx('equip');
        draw(err||equipment(cls,slot,r.n+1).name+'を'+(r.n<0?'作成':'強化')+'しました。',err?'':slot);
      };
      box.scrollIntoView({block:'nearest'});
    };
  }
  function open(){
    if(!level())return;
    $('smithLevel').textContent='Lv.'+level()+'　'+(cap(level())?'強化上限 ＋'+cap(level()):'Lv.2で強化解放');
    $('smithJob').innerHTML=CLASSES.map(c=>'<option value="'+c.id+'">'+c.name+'</option>').join('');
    $('smithJob').value=CLS[SAVE.last]?SAVE.last:'warrior';
    $('smithJob').onchange=()=>draw();
    $('smithClose').onclick=()=>$('smithDialog').close();
    draw();
    $('smithDialog').showModal();
    $('smithBody').scrollTop=0;
  }
  return {load,stock,cap,craft,depart,prepare,settle,result,outfit,recover,yieldFor,earned,total,open};
})();
