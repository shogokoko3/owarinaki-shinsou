'use strict';
// マイスペースの座標は、画面の大きさに依存しない足元の位置（%）で記録する。
const Courtyard=(()=>{
  const names=['赤屋根の家','蒼の古城','森の隠れ家','朱の楼閣','星見の塔','鍛冶工房','白の聖堂','紫晶の塔',
    '泉の噴水','夜桜','灯りの樹','薔薇の東屋','街灯','花のベンチ','銀竜像','浮遊結晶'];
  const ranks=[0,0,0,2,1,0,3,4,0,0,1,3,0,0,5,2];
  const sizes=[31,35,32,32,29,30,33,32,21,28,28,24,14,17,23,19];
  const limit=12;
  const initial=[[0,20,48,1,0],[1,50,42,1,0],[9,81,47,1,0],[8,50,67,1,0],
    [12,30,77,1,0],[12,70,77,1,1],[13,19,89,1,0],[13,81,89,1,1]];
  const copy=g=>g.map(p=>p.slice());
  const valid=(garden,rank)=>Array.isArray(garden)&&garden.length<=limit&&garden.every(p=>{
    if(!Array.isArray(p)||p.length!==5||!p.every(Number.isInteger))return false;
    const [k,x,y,size,flip]=p;
    return ranks[k]<=rank&&x>=6&&x<=94&&y>=28&&y<=96&&size>=0&&size<=2&&flip>=0&&flip<=1;
  });
  const width=([k,,,s])=>sizes[k]*[.78,1,1.2][s];
  function position(piece,x,y){
    const w=width(piece), edge=Math.ceil(w/2);
    piece[1]=Math.max(edge,Math.min(100-edge,Math.round(x)));
    piece[2]=Math.max(30,Math.ceil(w)+1,Math.min(96,Math.round(y)));
  }
  // 画像内の余白を含めた各スプライトの切り出し位置。
  function icon(k){
    const x=[4,316,628,942][k%4],y=[0,308,616,923][Math.floor(k/4)];
    return '<i class="yard-art" aria-hidden="true" style="background-position:'+x*100/946+'% '+y*100/946+'%"></i>';
  }
  let garden,original,rank,group,focus,replace,preview,guest,undo,drag,discard;
  const editing=()=>!guest&&!preview;
  function place(el,p){
    el.style.cssText='left:'+p[1]+'%;top:'+p[2]+'%;width:'+width(p)+'%;z-index:'+p[2]+';--flip:'+(p[4]?-1:1);
  }
  function board(){
    const root=$('yardBoard');
    root.replaceChildren();
    garden.forEach((p,i)=>{
      const el=document.createElement(editing()?'button':'span');
      el.className='yard-piece';
      el.dataset.art=p[0];
      if(editing()){
        el.type='button';
        el.dataset.piece=i;
        el.setAttribute('aria-pressed',String(focus===i));
      }
      el.setAttribute('aria-label',names[p[0]]);
      place(el,p);
      el.innerHTML=icon(p[0]);
      root.append(el);
    });
  }
  function palette(){
    const start=group*8, districts=['','広場','港','砦','王都','伝説の都'];
    for(const btn of $('yardTabs').children)btn.setAttribute('aria-pressed',String(+btn.dataset.group===group));
    $('yardPalette').innerHTML=names.slice(start,start+8).map((name,i)=>{
      const k=i+start, locked=ranks[k]>rank;
      return '<button type="button" data-kind="'+k+'" '+(locked?'disabled':'')+
        ' aria-label="'+name+(locked?'　'+districts[ranks[k]]+'完成で開放':'')+'">'+icon(k)+
        '<b>'+name+'</b>'+(locked?'<small>'+districts[ranks[k]]+'完成</small>':'')+'</button>';
    }).join('');
  }
  function draw(note=''){
    discard=false;
    const picked=garden[focus];
    $('yardClose').textContent='戻る';
    $('yardScene').classList.toggle('editing',editing());
    $('yardTools').hidden=!editing();
    $('yardSave').hidden=!!guest;
    $('yardPreview').hidden=!!guest;
    $('yardPreview').textContent=preview?'編集':'鑑賞';
    $('yardNotice').textContent=guest?guest+' のマイスペース':
      SAVE.social?.share?'保存するとフレンドに配置を共有します。':'進捗の共有はオフです。自分だけに表示されます。';
    $('yardSelection').hidden=!picked;
    $('yardCount').textContent='配置 '+garden.length+' / '+limit;
    $('yardNext').disabled=!garden.length;
    $('yardUndo').disabled=!undo.length;
    $('yardClear').disabled=!garden.length;
    $('yardHint').textContent=note||(replace?'変更後の外観を下から選択してください。':
      picked?names[picked[0]]+'　ドラッグか空き地タップで移動':'下から追加し、ドラッグで移動できます。');
    if(picked){
      $('yardSize').textContent='大きさ '+['小','中','大'][picked[3]];
      $('yardReplace').textContent=replace?'変更中止':'外観変更';
      $('yardReplace').setAttribute('aria-pressed',String(replace));
    }
    board();
    if(editing()){
      palette();
      $('yardTools').scrollTop=0;
    }
  }
  function remember(){
    undo.push({garden:copy(garden),focus});
    if(undo.length>40)undo.shift();
  }
  function freeSpot(k){
    const p=[k,50,64,1,0];
    let score=-Infinity,best;
    for(let y=34;y<=94;y+=5)for(let x=10;x<=90;x+=5){
      position(p,x,y);
      const space=garden.reduce((min,q)=>Math.min(min,
        Math.hypot((p[1]-q[1]),(p[2]-q[2])*1.28)/(width(p)+width(q))),2);
      const value=space-.002*Math.hypot(x-50,y-64);
      if(value>score){best=p.slice();score=value;}
    }
    return best;
  }
  function choose(k){
    if(!editing()||drag||!(ranks[k]<=rank))return;
    if(replace&&garden[focus]){
      remember();
      const p=garden[focus];
      p[0]=k;position(p,p[1],p[2]);
    }else{
      if(garden.length>=limit)return draw('12個まで置けます。選んで「外観変更」か「しまう」を押してください。');
      remember();
      focus=garden.length;
      garden.push(freeSpot(k));
    }
    replace=false;
    draw();
  }
  function start(e){
    if(!editing()||drag||e.button!==0||!e.isPrimary)return;
    const el=e.target.closest('[data-piece]'),root=$('yardBoard');
    if(!el&&!garden[focus])return;
    const i=el?+el.dataset.piece:focus;
    drag={id:e.pointerId,i,el,x:e.clientX,y:e.clientY,area:root.getBoundingClientRect(),p:garden[i].slice()};
    root.setPointerCapture(e.pointerId);
  }
  function move(e){
    if(!drag||drag.id!==e.pointerId||!drag.el)return;
    const {el,area,x,y,p}=drag,dx=e.clientX-x,dy=e.clientY-y;
    if(!drag.moved&&Math.hypot(dx,dy)<4)return;
    drag.moved=true;
    position(p,garden[drag.i][1]+dx*100/area.width,garden[drag.i][2]+dy*100/area.height);
    place(el,p);
    el.classList.add('moving');
  }
  function end(e){
    if(!drag||e.pointerId!==drag.id)return;
    const {i,p,area,el,moved}=drag;
    drag=null;
    if(e.type!=='pointerup'){board();return;}
    replace=false;
    if(!el)position(p,(e.clientX-area.left)*100/area.width,(e.clientY-area.top)*100/area.height);
    if(moved||!el){
      remember();
      garden[i]=p;
    }
    focus=i;
    draw();
  }
  function change(op){
    if(!editing()||drag||!garden[focus])return;
    remember();replace=false;
    const p=garden[focus];
    if(op==='size'){p[3]=(p[3]+1)%3;position(p,p[1],p[2]);}
    if(op==='flip')p[4]=1-p[4];
    if(op==='remove'){garden.splice(focus,1);focus=-1;}
    draw();
  }
  function open(c,visitor=''){
    rank=Town.describe(c).done;
    guest=visitor;
    garden=copy(c.garden||initial);
    original=JSON.stringify(garden);
    group=0;focus=-1;replace=false;preview=false;undo=[];drag=null;
    $('yardSky').innerHTML=Town.decor(c);
    draw();
    $('courtyard').showModal();
    $('yardTools').scrollTop=0;
  }
  function close(){
    if(drag)return;
    if(!guest&&!discard&&JSON.stringify(garden)!==original){
      discard=true;
      $('yardNotice').textContent='保存せずに戻ると今回の変更を破棄します。';
      $('yardClose').textContent='破棄';
      return;
    }
    $('courtyard').close();
  }
  function save(){
    if(guest||drag||!valid(garden,rank))return;
    const next={...SAVE,cityStyle:{...SAVE.cityStyle,garden:copy(garden)}};
    if(!writeSave(next,true)){
      $('yardNotice').textContent='保存できませんでした。別の画面の更新や空き容量をご確認ください。';
      return;
    }
    SAVE=next;
    $('courtyard').close();
    Town.refresh();
    $('townNews').textContent='マイスペースの配置を保存しました。';
  }
  function init(){
    const root=$('yardBoard');
    root.onpointerdown=start;
    root.onpointermove=move;
    root.onpointerup=root.onpointercancel=root.onlostpointercapture=end;
    root.onclick=e=>{
      const el=e.target.closest('[data-piece]');
      if(!el||e.detail!==0||!editing())return;
      focus=+el.dataset.piece;replace=false;draw();
      root.children[focus].focus({preventScroll:true});
    };
    $('yardClose').onclick=close;
    $('courtyard').oncancel=e=>{e.preventDefault();close();};
    $('yardSave').onclick=save;
    $('yardPreview').onclick=()=>{if(!drag){preview=!preview;replace=false;draw();}};
    $('yardTabs').onclick=e=>{
      if(e.target.dataset.group===undefined)return;
      group=+e.target.dataset.group;palette();
    };
    $('yardNext').onclick=()=>{
      if(drag||!garden.length)return;
      focus=(focus+1)%garden.length;
      replace=false;
      draw();
    };
    $('yardPalette').onclick=e=>{
      const btn=e.target.closest('button');
      if(btn&&!btn.disabled)choose(+btn.dataset.kind);
    };
    $('yardSize').onclick=()=>change('size');
    $('yardFlip').onclick=()=>change('flip');
    $('yardRemove').onclick=()=>change('remove');
    $('yardReplace').onclick=()=>{
      if(!garden[focus]||drag)return;
      replace=!replace;group=Number(garden[focus][0]>=8);draw();
    };
    $('yardUndo').onclick=()=>{
      if(!undo.length||drag)return;
      ({garden,focus}=undo.pop());replace=false;draw();
    };
    $('yardClear').onclick=()=>{
      if(!garden.length||drag)return;
      remember();garden=[];focus=-1;replace=false;draw('全てしまいました。「元に戻す」で復元できます。');
    };
  }
  return {open,init,valid};
})();
