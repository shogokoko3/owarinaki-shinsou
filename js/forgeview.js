'use strict';
// 性能表・展示・出発画面は戦闘用と同じ装備データを使う。
const ForgeView=(()=>{
  const {slots,level,cap,equipment,stock,recipe}=Forge;
  const materialCost=r=>r.iron?'鍛鉄 '+r.iron+'個':r.stone?'強化石 '+r.stone+'個':'素材消費なし';
  const grade=it=>'<b style="color:'+Forge.grade(it.plus).c+'">'+Forge.grade(it.plus).name+'</b>';
  const divineWeapon='威力は同じ職業・ウェーブで拾えるレジェンド武器の最高値より'+Forge.weaponEdge+'％以上高くなります。';
  const mods=it=>it.mods.map(m=>'<span class="smith-stat">'+fmtMod(m)+'</span>').join(' ');
  const traits=it=>(it.seal?'<small>'+Forge.sealText(it.slot,it.plus,it.seal-1)+'</small>':'')+
    (it.plus>=6?'<small>深度同調 ・ ウェーブごとに成長</small>':'');
  const failure='保存できません。再読み込みしてください。';
  const stats=it=>it.slot==='weapon'?'威力 '+it.dmg:'HP +'+it.hp+'　防御 +'+it.arm;
  const badge=it=>'<span class="smith-art">'+bagIcon(it)+'</span>';
  function prepare(id,trial){
    const dlg=$('forgeTrip'),cls=CLS[id],owned=Forge.ready(id);
    const list=slots.filter(k=>owned[k]!=null);
    if(!list.length)return false;
    $('tripList').innerHTML=list.map(k=>{
      const it=equipment(cls,k,owned[k]);
      return '<label><input type="checkbox" checked value="'+k+'">'+badge(it)+
        '<span>'+it.name+'<small>'+grade(it)+' ・ '+stats(it)+'</small><small>'+mods(it)+'</small>'+traits(it)+'</span></label>';
    }).join('');
    $('tripError').textContent='';
    $('tripGo').onclick=()=>{
      if(!dlg.open)return;
      const chosen=Array.from(dlg.querySelectorAll('input:checked'),e=>e.value);
      const carried=Forge.depart(id,chosen);
      if(!carried){$('tripError').textContent='保存できません。装備は街に残っています。再読み込みしてください。';return;}
      dlg.close();
      startGame(id,trial,carried);
    };
    $('tripCancel').onclick=()=>dlg.close();
    dlg.showModal();
    return true;
  }


  function engravings(it){
    if(!it.seal)return '';
    return '<details class="smith-seal"><summary>'+Forge.sealText(it.slot,it.plus,it.seal-1)+'</summary>'+
      '<p>刻印は無料で変更できます。</p>'+Forge.seals[it.slot].map((_,i)=>
        '<button type="button" data-seal="'+i+'" data-slot="'+it.slot+'" aria-pressed="'+(i+1===it.seal)+'">'+
        Forge.sealText(it.slot,it.plus,i)+'</button>').join('')+'</details>';
  }
  function piece(cls,slot,glow){
    const id=cls.id,current=stock(id)[slot]??-1,r=recipe(id,slot);
    const it=equipment(cls,slot,Math.max(0,current)),next=r?equipment(cls,slot,current+1):null;
    const before=current<0?{...cls.start[slot],slot}:it;
    const need=r?Math.max(0,r.iron-SAVE.smithy.iron,r.stone-SAVE.smithy.stone):0;
    const limit=level()===5?'最大まで強化済み':'鍛冶屋 Lv.'+(level()+1)+' で＋'+(current+1)+'を解放';
    const state=current<0?'未作成':Forge.onDisplay(id,slot)?'展示中':'保有中';
    return '<article class="smith-piece'+(slot===glow?' temper':'')+'" style="--rare:'+Forge.grade(it.plus).c+'">'+
      '<header>'+badge(it)+'<div><small>'+SLOT_NAME[slot]+'　'+grade(it)+'　'+state+'</small><h3>'+it.name+'</h3></div></header>'+
      '<p>'+stats(before)+(next?' → <b>'+stats(next)+'</b>':'')+'</p>'+
      '<p class="smith-mods">'+mods(it)+'</p>'+engravings(it)+
      (it.plus>=6?'<p class="smith-sync">深度同調　W100で'+stats(equipment(cls,slot,current,100))+
        (slot==='weapon'&&current===8?'<br>'+divineWeapon:'')+'</p>':'')+
      (r?'<button type="button" class="btn primary" data-work="'+slot+'" '+(need>0?'disabled':'')+'>'+
        (current<0?'作成':'強化 ＋'+(current+1)+' ・ '+r.chance+'%')+'　'+materialCost(r)+(need>0?'（あと'+need+'）':'')+'</button>':
        '<p class="smith-limit">'+limit+'</p>')+'</article>';
  }
  function confirm(button,cls){
    const slot=button.dataset.work,r=recipe(cls.id,slot);
    if(!r)return;
    const box=$('smithConfirm'),next=equipment(cls,slot,r.n+1);
    $('smithNotice').textContent='';
    $('smithOrder').textContent=next.name+'を'+(r.n<0?'作成':'強化')+'しますか？';
    $('smithCost').innerHTML=materialCost(r)+' ・ 成功率 <b>'+r.chance+'%</b>'+
      '<br>'+grade(next)+' ・ '+stats(next)+'<br>'+mods(next)+traits(next)+
      (r.stone?'<br><strong>失敗時も強化石を消費します。装備と強化値は残ります。</strong>':'');
    button.after(box);box.hidden=false;button.hidden=true;
    for(const other of $('smithItems').querySelectorAll('button[data-work]'))if(other!==button)other.hidden=false;
    $('smithBack').onclick=()=>{box.hidden=true;button.hidden=false;};
    $('smithMake').onclick=()=>{
      if(box.hidden||!$('smithDialog').open)return;
      box.hidden=true;
      const err=Forge.craft(cls.id,slot,r.n);
      if(!err)sfx('equip');
      draw(err||next.name+'を'+(r.n<0?'作成':'強化')+'しました。',err?'':slot);
      $('smithNotice').scrollIntoView({block:'nearest'});
    };
    box.scrollIntoView({block:'nearest'});
  }
  function draw(message='',glow=''){
    const id=$('smithJob').value,cls=CLS[id];
    $('smithMaterials').textContent=Forge.total(SAVE.smithy);
    $('smithNotice').textContent=message;
    $('smithNotice').classList.toggle('smith-miss',!!message&&!glow);
    $('smithConfirm').hidden=true;
    $('smithWork').append($('smithConfirm'));
    $('smithItems').innerHTML=slots.map(slot=>piece(cls,slot,glow)).join('');
    for(const button of $('smithItems').querySelectorAll('[data-work]'))button.onclick=()=>confirm(button,cls);
    for(const button of $('smithItems').querySelectorAll('[data-seal]'))button.onclick=()=>{
      const {slot,seal}=button.dataset;
      const ok=Forge.engrave(id,slot,Number(seal));
      draw(ok?'「'+Forge.seals[slot][seal].name+'」を刻みました。':failure,ok?slot:'');
      $('smithNotice').scrollIntoView({block:'nearest'});
    };
  }
  function guide(wave=1){
    $('smithGuide').innerHTML='<div class="smith-select"><label for="smithWave">性能の比較</label>'+
      '<select id="smithWave">'+[1,20,50,100].map(w=>'<option value="'+w+'" '+(w===wave?'selected':'')+'>W'+w+'</option>').join('')+
      '</select></div><p class="smith-help"><b>神鋳の武器</b>　'+divineWeapon+'<br>'+
      '<b>神鋳の防具</b>　HPと防御は控えめ。専用刻印で受けるダメージを軽減します。</p>'+
      '<p class="smith-help">武器は威力、防具はHP / 防御。熟練度の追加効果は含みません。</p>'+
      '<div class="smith-columns"><b>装備</b><b>作成時</b><b>最大＋8</b></div>'+
      CLASSES.map(c=>{
        const lines=slots.map(slot=>{
          const start=equipment(c,slot,0),max=equipment(c,slot,8,wave);
          const value=it=>slot==='weapon'?it.dmg:it.hp+' / '+it.arm;
          return '<div class="smith-columns"><span>'+bagIcon(start)+start.name+'</span><span>'+value(start)+'</span><b>'+value(max)+'</b></div>';
        });
        return '<article><h4>'+c.name+'<small>'+fmtMod(equipment(c,'weapon',8).mods[2])+'</small></h4>'+lines.join('')+
          '<small>レジェンド武器の最高威力　'+legendWeaponMax(c,wave)+'</small></article>';
      }).join('')+
      '<p class="smith-help">＋2で武器に各職業の効果、防具にスキル短縮が付きます。＋4で選べる刻印、＋6で深度同調、＋8で最高品質「神鋳」を獲得します。</p>'+
      slots.map(slot=>'<p class="smith-help"><b>'+SLOT_NAME[slot]+'共通</b><br>'+mods(equipment(CLS.warrior,slot,0))+'<br>→ '+
        equipment(CLS.warrior,slot,8).mods.slice(0,slot==='weapon'?2:3).map(fmtMod).join(' ・ ')+'</p>').join('')+
      '<p class="smith-help">深度同調はウェーブに合わせて基本性能が上がります。帰還後はW1の性能で出発します。</p>'+
      '<h4>強化成功率'+(GoldWallet.unlimited?'・通常時の必要数':'')+'</h4><div class="smith-odds">'+Forge.odds.slice(1).map((chance,i)=>
        '<span>＋'+(i+1)+'<b>'+chance+'%</b>石 '+Forge.stones(i)+'</span>').join('')+'</div>'+
      '<p class="smith-help">各段階で毎回独立して抽選します。失敗しても次の成功率は変わりません。</p>';
    $('smithWave').onchange=e=>guide(Number(e.target.value));
  }

  function hall(message=''){
    const all=new Map(),positions=SAVE.smithy.exhibits;
    for(const cls of CLASSES)for(const slot of slots){
      const n=stock(cls.id)[slot];
      if(n!=null)all.set(Forge.key(cls.id,slot),{cls,it:equipment(cls,slot,n)});
    }
    const hall=$('smithHall');
    hall.innerHTML='<div class="hall-title"><h3>月凪の展示室</h3><small>'+positions.filter(Boolean).length+' / '+positions.length+' 展示中</small></div>'+
      '<div class="smith-cases">'+positions.map((k,pos)=>{
        const item=all.get(k),it=item?.it;
        return '<button type="button" class="smith-case" data-pos="'+pos+'" style="--rare:'+(it?Forge.grade(it.plus).c:'#b99d6c')+'">'+
          '<span class="hall-light">'+(it?bagIcon(it):'<i>＋</i>')+'</span>'+
          '<span class="hall-label"><b>'+(it?it.name:'装備を飾る')+'</b><small>'+(it?item.cls.name+'<span>'+Forge.grade(it.plus).name+'</span>':'展示台 '+(pos+1))+'</small></span></button>';
      }).join('')+'</div><p role="status" class="hall-note">'+message+'</p>'+
      '<p class="smith-help">'+(all.size?'展示台を選んで装備を変更できます。展示品は街に残り、戦闘不能でも失いません。持ち出すには展示を外してください。':'「作成・強化」で装備を作ると、ここに飾れます。')+'</p>';
    for(const b of hall.querySelectorAll('[data-pos]'))b.onclick=()=>chooseStand(Number(b.dataset.pos),all);
  }
  function chooseStand(pos,all){
    const root=$('smithHall'),positions=SAVE.smithy.exhibits,current=all.get(positions[pos]);
    const choose=k=>{
      const ok=Forge.display(pos,k);
      hall(ok?(k?all.get(k).it.name+'を飾りました。':'展示を外しました。装備は街にあります。'):failure);
      $('smithBody').scrollTop=0;
    };
    root.innerHTML='<div class="hall-title"><h3>展示台 '+(pos+1)+'</h3><button id="caseBack" type="button" class="btn">戻る</button></div>'+
      (current?'<article class="smith-piece"><header>'+badge(current.it)+'<div>'+grade(current.it)+' ・ '+current.cls.name+'<h3>'+current.it.name+'</h3></div></header>'+
        '<p>'+stats(current.it)+'</p><p>'+mods(current.it)+'</p>'+traits(current.it)+'<button type="button" class="btn" id="unmount">展示を外す</button></article>':'')+
      '<p class="smith-help">'+(all.size?'飾る装備を選んでください。展示中の品を選ぶと、場所が入れ替わります。':'まだ装備がありません。')+'</p>'+
      Array.from(all,([k,{cls,it}])=>{
        const at=positions.indexOf(k);
        return '<button type="button" class="case-choice" data-piece="'+k+'" '+(pos===at?'disabled':'')+'>'+badge(it)+
          '<span><b>'+it.name+'</b><small>'+cls.name+' ・ '+grade(it)+'</small></span><small>'+(at>=0?'展示台 '+(at+1):'飾る')+'</small></button>';
      }).join('');
    $('smithBody').scrollTop=0;
    $('caseBack').onclick=()=>hall();
    if(current)$('unmount').onclick=()=>choose(null);
    for(const b of root.querySelectorAll('[data-piece]'))b.onclick=()=>choose(b.dataset.piece);
  }
  function tab(page){
    for(const b of $('smithTabs').children)b.setAttribute('aria-pressed',String(b.dataset.forgeTab===page));
    $('smithWork').hidden=page!=='work';
    $('smithGuide').hidden=page!=='guide';
    $('smithHall').hidden=page!=='hall';
    if(page==='guide')guide();
    else if(page==='hall')hall();
    else draw();
    $('smithBody').scrollTop=0;
  }
  function open(page='work',job=SAVE.last){
    if(!level())return;
    if(GoldWallet.unlimited)$('smithHelp').textContent='開発用では鍛鉄と強化石を消費しません。作成は必ず成功し、強化は表示された成功率で抽選します。';
    $('smithLevel').textContent='Lv.'+level()+'　'+(cap(level())?'強化上限 ＋'+cap(level()):'Lv.2で強化解放');
    $('smithJob').innerHTML=CLASSES.map(c=>'<option value="'+c.id+'">'+c.name+'</option>').join('');
    $('smithJob').value=CLS[job]?job:'warrior';
    $('smithJob').onchange=()=>draw();
    $('smithClose').onclick=()=>$('smithDialog').close();
    for(const b of $('smithTabs').children)b.onclick=()=>tab(b.dataset.forgeTab);
    tab(page);
    $('smithDialog').showModal();
    $('smithBody').scrollTop=0;
  }
  return {open,prepare};
})();
