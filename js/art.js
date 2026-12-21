'use strict';
// One square per pose. Columns in each job atlas are levels 10 → 50,
// rows follow the three paths in EVOS. Extra animation sheets load on demand.
const Art = (() => {
  const cache = new Map();
  const jobs = CLASSES.map(c => c.id);
  const foes = [...Object.keys(ENEMIES).filter(id=>ENEMIES[id].escort==null), 'spirit', 'archon'];
  const bosses = BOSSES.map(b => b.id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tints = ['#ff8562','#bf92ff','#94e995','#76baff','#ffda80','#ff5165','#ff9a59','#54e6dd'];
  const accent = (id, ev) => ev ? ev.look.aura : tints[jobs.indexOf(id)];
  function image(id, ext = 'webp') {
    const img = new Image();
    const src = 'art/' + id + '.' + ext + (id.startsWith('town-') ? '?v=refuge1' : '?v=fix1');
    let retries = 0;
    img.onerror = () => {
      if (window.ART_FILES?.[id] || retries >= 2) return;
      retries++;
      setTimeout(() => {
        if (retries === 2 && window.GAME_MIRROR) {
          img.crossOrigin = 'anonymous';
          img.referrerPolicy = 'no-referrer';
          img.src = window.GAME_MIRROR + src.split('?')[0];
        } else img.src = src + '&retry=' + Date.now();
      }, 300 * retries);
    };
    img.src = window.ART_FILES?.[id] || src;
    return img;
  }
  function sheet(id) {
    if (!cache.has(id)) cache.set(id, image(id,id==='guardians'||id==='escorts'?'png':'webp'));
    const img = cache.get(id);
    return img.complete && img.naturalWidth ? img : null;
  }
  function prepare(id) {
    sheet('impact-forge');
    sheet('arcana');
    sheet(id);
    sheet(id + '-strike');
    sheet(jobs.indexOf(id) < 4 ? 'motionA' : 'motionB');
    sheet('motionF');
    sheet('bosses');
    sheet('bosses-strike');
  }
  function cell(c, atlas, columns, index, size) {
    const im = sheet(atlas);
    if (!im) return false;
    const d = im.naturalWidth / columns;
    if(atlas==='escorts' && index>=4){
      // 下段だけ近衛の槍先が隣のマスに入る。雛の翼と槍先の間で描画範囲を分ける。
      const knight=index===5,scale=size/(knight?570:512);
      const cx=knight?1251:768;
      for(const [y,h,cut] of [[512,268,1024],[780,244,966]]){
        const x=knight?cut:512,w=knight?1536-cut:cut-512;
        c.drawImage(im,x,y,w,h,(x-cx)*scale,(y-768)*scale,w*scale,h*scale);
      }
      return true;
    }
    c.drawImage(im, index % columns * d, Math.floor(index / columns) * d, d, d, -size/2, -size/2, size, size);
    return true;
  }
  function spark(c,x,y,size,col,alpha=1) {
    c.save();
    c.translate(x,y); c.globalAlpha *= Math.max(0,alpha); c.fillStyle=col;
    c.beginPath();
    for(let i=0;i<8;i++) {
      const a = i * Math.PI/4, r = i%2 ? size*.24 : size;
      c.lineTo(Math.cos(a)*r*.72,Math.sin(a)*r);
    }
    c.fill(); c.restore();
  }
  function sigil(c, x, y, radius, t, color, count, strength) {
    c.save(); c.translate(x, y); c.scale(1,.38);
    c.globalAlpha *= strength;
    c.strokeStyle=color; c.lineWidth=1.4;
    c.beginPath(); c.arc(0,0,radius,0,TAU); c.stroke();
    c.rotate(t*.48);
    for (let i=0; i<count; i++) {
      c.rotate(TAU/count);
      c.beginPath(); c.arc(0,0,radius*.83,.12,TAU/count-.12); c.stroke();
      spark(c,radius,0,4,color);
    }
    c.restore();
  }
  // Motifs are anchored to the ground; the figure above may jump or dash.
  function mantle(c,ev,stage,t,size) {
    const color=ev.look.aura;
    const kind=ev.dt, count=stage+2;
    const ice=kind==='ice', flame=kind==='fire', storm=kind==='thunder';
    for(let i=0;i<count;i++){
      const u=(i/count + t*(flame ? .72:.34))%1;
      const phase=i*2.4+t*.84, x=Math.cos(phase)*size*(.45+.07*Math.sin(phase*3));
      const y=(ice?u-.55:.38-u)*size;
      const k=Math.sin(u*Math.PI), s=1.5+stage*.5;
      if(storm && i%2===0){
        c.save(); c.globalAlpha*=k*.85;
        c.strokeStyle=color; c.lineWidth=1.15; c.beginPath();
        c.moveTo(x,y); c.lineTo(x-2,y+5); c.lineTo(x+2,y+3); c.lineTo(x,y+9);
        c.stroke(); c.restore();
      } else if (kind==='dark'||flame) glow(c,x,y,s*2.3,color,k*.65);
      else spark(c,x,y,k*s,color,k);
    }
  }
  function hero(c,id,x,y,size,face,t,ev,stage=0,pose={}) {
    const job=jobs.indexOf(id), s=ev ? stage || 1 : 0, color=accent(id,ev);
    const calm=reduced.matches;
    const moving=pose.moving && !calm, walk=moving ? Math.sin(t*14) : 0;
    const strike=pose.swing>0, power=pose.skill>0, wind=pose.wind && !strike && !power;
    const hit=power || strike;
    const swing=power ? pose.skill : pose.swing;
    const thrust=hit ? Math.sin(Math.min(1,swing/.25)*Math.PI) : 0;
    const floating=id==='summoner' || id==='mage';
    if (calm) t=0;
    c.save(); c.translate(x,y); c.scale(size/60,size/60);
    if (!pose.portrait) {
      c.fillStyle='rgba(3,5,12,.65)'; ell(c,0,17,18,5.5);
      sigil(c,0,16,19+s*.65,t,color,4+s,.94);
      c.strokeStyle='#fff3b3';c.lineWidth=2;
      c.beginPath(); c.ellipse(0,16,20+s*.65,7.7,0,.15,Math.PI-.15);c.stroke();
      c.strokeStyle='#fff7d7'; c.lineWidth=1.5;
      c.beginPath(); c.arc(0,0,14,.28,Math.PI-.28); c.stroke();
    }
    if (face<0) c.scale(-1,1);
    const bob=floating?Math.sin(t*3)*1.75-1.5:Math.sin(t*3+job)*.65;
    const step= Math.abs(walk);
    const push=calm ? 0 : (wind?-2:thrust*(floating?-1.8:3.6));
    c.translate(push,bob-6-step*2.6+(wind?1.8:0));
    glow(c,0,0,35,color,(s ? .3:.16)+thrust*.18);
    if (s) mantle(c,ev,s,t,55);
    c.rotate(calm?0:walk*.042+(wind?-.09:thrust*.07)+(pose.dash ? .22:0));
    const frame=hit ? 3 : wind ? 2 : moving ? (walk>0?0:1) : -1;
    const hasPose=frame>=0 && !calm;
    let drawn=false;
    if (ev) {
      const n=EVOS[id].indexOf(ev)*5+s-1;
      if (hit) drawn=cell(c,id+'-strike',5,n,64);
      if (!drawn) drawn=cell(c,id,5,n,59);
    } else if (hasPose || hit) {
      drawn=cell(c,job<4?'motionA':'motionB',4,job%4*4+frame,hit?64:58);
    }
    if (!drawn) cell(c,'heroes',4,job,58);
    if (!calm && pose.portrait) {
      const p=(t*.38+job*.133)%1;
      spark(c,17,-11,5*Math.max(0,1-Math.abs(p-.4)*10),'#fff9ca');
    }
    c.restore();
  }

  // 死霊は元の輪郭・明暗を保ち、アトラスのコマごとに一度だけ彩色する。
  const shades = new Map();
  function shadeCell(c, atlas, columns, index, size) {
    const key=atlas+':'+index;
    let tile=shades.get(key);
    if (!tile) {
      if (!sheet(atlas)) return false;
      tile=document.createElement('canvas');
      tile.width=tile.height=128;
      const ctx=tile.getContext('2d');
      ctx.translate(64,64);
      cell(ctx,atlas,columns,index,128);
      const wash=ctx.createLinearGradient(0,-58,0,60);
      wash.addColorStop(0,'#c8ffec'); wash.addColorStop(.45,'#37ffbe'); wash.addColorStop(1,'#3375ff');
      ctx.globalCompositeOperation='color';
      ctx.fillStyle=wash; ctx.fillRect(-64,-64,128,128);
      ctx.globalCompositeOperation='screen';
      ctx.fillStyle='#16b49129'; ctx.fillRect(-64,-64,128,128);
      ctx.globalCompositeOperation='destination-in';
      cell(ctx,atlas,columns,index,128);
      shades.set(key,tile);
    }
    c.drawImage(tile,-size/2,-size/2,size,size);
    return true;
  }
  function monster(c, e, t, size, portrait=false) {
    const d=e.def||BOSS_BY_ID[e.id]||ENEMIES[e.id],id=d?.skin||e.id;
    const boss=!!e.boss, i=(boss?bosses:foes).indexOf(id);
    const quiet=reduced.matches;
    const time=quiet?0:t+(e.ph||0);
    const beat=time*(e.rage?1.35:1);
    const flying=d?.escort!=null||d?.guardian!=null||['bat','ghost','wisp','darkmage','thunderbird','fallen','abysseye','frostwyrm'].includes(id);
    const jelly=id==='slime'||id==='slimequeen';
    const heavy=id==='golem'||id==='colossus'||id==='orc';
    const gait= Math.sin(beat*(jelly?6:heavy?5:flying?4:9));
    const air=jelly ? Math.max(0,gait) : 0;
    const attack=boss && (portrait? time%3>2.35 : e.st!=='tele' && (e.st!=='chase' || e.attackUntil>t));
    const striking=attack || (e.flash>0 && !quiet);
    const tell=e.st==='tele'||(e.st==='chase'&&e.patT<.36) || (id==='darkmage'&&e.shootT<.35);
    const hop=(flying ? 3+gait*1.65 : jelly ? air*3 : Math.abs(gait)*(heavy ? .65:1.35));
    c.save();
    c.scale(size/40,size/40);
    c.translate(striking?-1:0, -hop + (tell?1.2:0));
    if (e.flash>0) {
      c.translate(-1.2,0);
      c.rotate(-.085);
    }
    if(d?.skin && !e.shade) {
      const final=d.tier===19, n=final?12:5+d.tier%5;
      const aura=e.rage?'#ff805b':d.c;
      c.save();
      glow(c,0,0,27,aura,.46);
      if(final){
        for(const side of [-1,1])for(let k=0;k<4;k++) {
          c.save();c.scale(side,1);c.rotate(k*.23-.43+.06*Math.sin(beat*2));
          const grad=c.createLinearGradient(6,0,26,-6);
          grad.addColorStop(0,'#4a3397');grad.addColorStop(.56,aura);grad.addColorStop(1,'#fffceb');
          c.fillStyle=grad;c.beginPath();c.moveTo(5,-1);c.quadraticCurveTo(13,-8,27-k,-11);
          c.quadraticCurveTo(18,1,5,2);c.fill();c.restore();
        }
      }
      c.strokeStyle=aura;c.lineWidth=.5;c.rotate(beat*(d.tier%2?.33:-.33));
      for(let j=0;j<n;j++){
        c.rotate(TAU/n);
        c.beginPath();c.arc(0,0,17,.06,TAU/n-.06);c.stroke();
        c.beginPath();c.moveTo(16,0);c.lineTo(19,-1.4);c.lineTo(22,0);c.lineTo(19,1.4);c.closePath();
        c.fillStyle='#201539';c.fill();c.stroke();
        spark(c,19,0,1.65,'#fff9d9');
      }
      c.restore();
      c.scale(.88,.88);
    }
    if(tell || e.rage){
      const col= e.rage ? '#ff4933' : '#ffae4b';
      glow(c,0,-2,25,col,.48);
      for(let i=0;i<5;i++){
        const f=(i*.2+beat*1.32)%1;
        spark(c,(i%2?-1:1)*(13+3*Math.sin(i+time)),9-f*29,2.5,col,Math.sin(f*Math.PI));
      }
    }
    if (!quiet) {
      if(jelly) c.scale(1-.11*gait,1+.105*gait);
      else if(id==='abysseye') c.rotate(.13*gait);
      else c.rotate(e.st==='charge' ? .22:(heavy ? .03:.05)*gait);
    }
    const second=!quiet && (id==='bat'?Math.cos(time*19)>0:jelly?air>.7:
      id==='darkmage'?tell:id==='ghost'||id==='wisp'?gait>.52:gait>.2);
    let drawn=false;
    const frame=e.shade ? shadeCell : cell;
    if(d?.escort!=null){
      const lunge=portrait?time%3>2.35:e.st==='charge'||e.st==='dash'||e.attackUntil>t;
      const index=d.escort+(lunge?3:0);
      if(e.st==='aim'||e.st==='tele')glow(c,0,0,25,d.c,.76);
      drawn=frame(c,'escorts',3,index,lunge?48:44);
      if(!drawn)drawn=frame(c,'foes',4,foes.indexOf(['ghost','wisp','skeleton'][d.escort]),40);
    }else if (boss && d?.guardian!=null) {
      drawn=frame(c,'guardians',3,d.guardian+(attack?3:0),attack?43:40);
      if(!drawn)drawn=frame(c,'bosses',4,bosses.indexOf(['frostwyrm','thunderbird','deathknight'][d.guardian]),40);
    } else if (boss && attack) drawn=frame(c,'bosses-strike',4,i,42);
    if (!boss && i>=0 && i<8 && second) drawn=frame(c,'motionF',4,i,jelly?35:40);
    if (!drawn) frame(c,boss?'bosses':'foes',4,i,40);
    if (e.flash>0) {
      glow(c,0,-2,19,'#fff1c0',.56);
      spark(c,-6,-4,6,'#fff');
    }
    if(d?.skin&&!e.shade){
      sigil(c,0,14,17,beat,d.c,5+d.tier%4,.85);
      spark(c,0,-18+Math.sin(beat*2),d.tier===19?5:3,d.c);
    }
    if(e.elite&&!boss) {
      c.fillStyle=e.shade?'#98ffde':'#f6c253';c.strokeStyle='#301619';c.lineWidth=1;
      c.beginPath();c.moveTo(-5,-22);c.lineTo(-4,-18);c.lineTo(4,-18);c.lineTo(5,-22);
      c.lineTo(2,-20);c.lineTo(0,-24);c.lineTo(-2,-20);c.closePath();c.fill();c.stroke();
    }
    c.restore();
  }
  const previewFx = new WeakMap();
  function portrait(canvas,id,time=0,ev,stage,action=-1) {
    const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    c.clearRect(0,0,w,h);
    const skill=action>0 && action<.36 ? .25-action*.69 : 0;
    // 「動きを見る」では選択中の進化属性、初期の姿では職業スキルを再生。
    const ty=ev?.dt || CLS[id].skill.dtype;
    const active=!reduced.matches && action>0 && action<.78;
    const magic=ElementFx.has(ty);
    // 構えで少し引き、手前に術が展開する余白を作る。
    const space=magic && !reduced.matches ? clamp(Math.min((action+.15)/.29,(.78-action)/.38),0,1) : 0;
    const shift=space*space*(3-2*space);
    hero(c,id,w*(.5-.11*shift),h*(.57-.045*shift),Math.min(w,h)*(ev ? .87:.91)*(1-.15*shift),1,time,ev,stage,
      {portrait:true,skill,wind:action<0 && action>-.15});
    if (active && magic) {
      if (!previewFx.has(c)) previewFx.set(c,createElementFx(c));
      const fx=previewFx.get(c), p=action/.78;
      c.save(); c.scale(w/160,h/160);
      fx.burst({ty,k:ty==='fire'?'pillar':'boom',x:115,y:ty==='dark'?103:117,R:42},p);
      if (ty==='thunder') fx.bolt({pts:[[130,0],[115,117],[47,138]]},p);
      c.restore();
    } else if (active && action<.48) {
      const u=action/.48, color=accent(id,ev);
      sigil(c,w*.5,h*.82,w*(.25+.2*u),u*2,color,6,.95*(1-u));
      for(let i=0;i<6;i++){
        const y=h*(.8-u*(.46+.17*Math.cos(i)));
        spark(c,w*(.5+Math.sin(i*2.4)*.44),y,(1-u)*w*.033,color,1-u);
      }
    }
  }
  function beast(canvas,id,time=0) {
    const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    c.clearRect(0,0,w,h);
    c.save();c.translate(w/2,h*.54);
    const d=BOSS_BY_ID[id]||ENEMIES[id];
    glow(c,0,0,w*.52,d.c,.26);
    monster(c,{id,def:d,boss:!!BOSS_BY_ID[id]},time,w*.88,true);
    c.restore();
  }
  sheet('heroes');sheet('foes');
  return { hero,monster,portrait,beast,cell,accent,prepare,image,sheet,spark,sigil,reduced };
})();
