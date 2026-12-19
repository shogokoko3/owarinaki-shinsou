'use strict';
// 大きな攻撃は地面に、標的を示す印だけを魔物の上に描く。演出に戦闘の乱数を使わない。
const PathArt = (() => {
  const gold='#ffdd86',light='#fffbe1',ice='#88edff',violet='#c59aff';
  const quiet=()=>Art.reduced.matches || S.fx.length>55;
  function stroke(c,w,x,y,X,Y){g.strokeStyle=c;g.lineWidth=w;line(g,x,y,X,Y);}
  function poly(c,...pts){
    g.fillStyle=c;g.beginPath();g.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);
    g.closePath();g.fill();
  }
  function ring(c,w,r,start=0,end=TAU){
    g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.arc(0,0,r,start,end);g.stroke();
  }
  function shard(x,y,a,h,w){
    g.save();g.translate(x,y);g.rotate(a);
    poly('#237abe',-w,0,0,-h,w,0,0,h*.18);
    poly('#aef6ff',-w,0,0,-h,w*.2,-h*.22,0,h*.18);
    poly('#efffff',0,-h,w,0,w*.2,-h*.22);
    stroke(ice,1,-w,0,0,-h);g.restore();
  }
  function branch(x,y,X,Y,t,c=gold){
    const dx=X-x,dy=Y-y,len=Math.hypot(dx,dy)||1, n=Math.max(2,Math.min(12,Math.ceil(len/17)));
    g.beginPath();g.moveTo(x,y);
    for(let i=1;i<n;i++){
      const offset=quiet()?0:Math.sin(i*71+Math.floor(t*14)*2.41)*6;
      g.lineTo(x+dx*i/n+dy/len*offset,y+dy*i/n-dx/len*offset);
    }
    g.lineTo(X,Y);g.strokeStyle=hexA(c,.34);g.lineWidth=5;g.stroke();
    g.strokeStyle=c;g.lineWidth=1.45;g.stroke();
  }
  function feather(x,y,a,s){
    g.save();g.translate(x,y);g.rotate(a);g.scale(s,s);
    g.fillStyle=light;g.beginPath();g.moveTo(-12,0);
    g.quadraticCurveTo(-4,-9,15,0);g.quadraticCurveTo(2,5,-9,2);g.fill();
    stroke(gold,1,-16,1,10,0);
    for(let i=0;i<3;i++)stroke('#d5994d',.9,-8+4*i,-4,-4+4*i,0);
    g.restore();
  }
  function shot(s,t){
    const a=Math.atan2(s.vy,s.vx),peak=P.evoS===EVO_MAX&&!quiet();
    if(s.k==='feather'){
      glow(g,s.x,s.y,16,gold,.55);feather(s.x,s.y,a,1);return true;
    }
    if(s.k==='splinter'){shard(s.x,s.y,a+Math.PI/2,15,4);return true;}
    if(!s.path)return false;
    if(s.k==='lob'){
      const c=DT[P.evo.dt].c;
      glow(g,s.x,s.y-s.h,18,c,.55);
      if(peak)Art.sigil(g,s.gx,s.gy,22+s.t*30,t,c,5,.7);
      return false;
    }
    if(s.path==='hyoushou'){
      g.save();g.translate(s.x,s.y);g.rotate(a);glow(g,0,0,25,ice,.75);
      shard(-20,0,Math.PI/2,42,7);
      if(peak)for(const side of [-1,1])shard(-19,side*6,Math.PI/2+side*.3,22,4);
      g.restore();return true;
    }
    if(s.path==='entei'||s.path==='raitei'){
      ElementFx.projectile({...s,ty:s.path==='entei'?'fire':'thunder'},t);
      g.save();g.translate(s.x,s.y);g.rotate(quiet()?0:t*4);
      if(s.path==='entei'){
        g.fillStyle=gold;circ(g,0,0,9);ring('#fff1ab',2,11);
        if(peak)for(let i=0;i<6;i++){g.rotate(TAU/6);poly('#ffc34b',11,-2,19,2,11,2);}
      }else{
        ring('#abdcff',1.5,12,.1,4.9);
        if(peak)branch(-15,0,16,0,t);
      }
      g.restore();return true;
    }
    return false;
  }
  function ribbon(length,width,c){
    g.strokeStyle=c;g.lineWidth=width;g.beginPath();g.moveTo(-length*.28,-length);
    g.quadraticCurveTo(length*.35,0,-length*.28,length);g.stroke();
  }
  function shield(r){
    g.save();g.scale(r/70,r/70);
    const metal=g.createLinearGradient(-20,0,22,0);
    metal.addColorStop(0,'#243954');metal.addColorStop(.5,'#83a2bc');metal.addColorStop(1,'#304b61');
    poly(metal,-20,-32,4,-42,24,-31,20,12,0,42,-18,14);
    g.strokeStyle=gold;g.lineWidth=3;g.stroke();
    stroke(light,3,0,-30,0,26);stroke(gold,4,-14,-11,15,-11);
    poly('#55dbff',0,-20,7,-11,0,0,-7,-11);g.restore();
  }
  function oni(f,p){
    const span=f.len, a=f.a, reach=Math.min(1,p*4);
    g.globalAlpha*=.53+.47*f.rage;
    g.save();g.translate(-Math.cos(a)*42,-Math.sin(a)*42-16);
    glow(g,0,-32,68,'#d43460',.5);
    // 角、目、面頬と、二本の籠手を別々に動かす。
    poly('#421535',-34,-54,0,-70,34,-54,24,-22,0,-10,-24,-22);
    for(const side of [-1,1]){
      g.save();g.scale(side,1);
      poly('#b52c4b',12,-55,38,-91,29,-48,3,-39);
      poly('#ffbc72',29,-64,38,-91,34,-65);
      poly('#ffed9f',4,-39,24,-47,18,-38,7,-36);
      poly('#bd4875',0,-29,21,-33,8,-16);
      poly('#ffdfa8',7,-25,12,-28,10,-17);
      g.restore();
    }
    g.restore();
    for(const side of [-1,1]){
      g.save();g.rotate(a+side*(.56+.58*(1-reach)));
      const len=span*(.36+.64*reach);
      stroke('#41112f',25,22,0,len*.56,0);
      for(let j=0;j<4;j++){
        const X=len*(.28+j*.074);
        poly(j%2?'#822149':'#b12a4f',X-10,-14,X+10,-11,X+9,12,X-10,15);
        poly('#4a172d',X-10,1,X+9,-4,X+9,10,X-10,13);
        poly(gold,X-5,0,X,-3,X+5,0,X,3);
        stroke('#ef8a75',1.6,X-9,-14,X-9,14);
      }
      glow(g,len*.56,0,24,'#ee2258',.8);
      for(let j=-1;j<=1;j++){
        g.save();g.translate(len*.56,j*8);g.rotate(j*.09);
        const tip=len*(.44-.08*Math.abs(j));
        g.fillStyle='#e63e7899';g.beginPath();g.moveTo(0,-5);
        g.quadraticCurveTo(tip*.65,-9,tip,0);g.lineTo(0,6);g.fill();
        stroke('#ffd2b1',1.6,0,-3,tip,0);g.restore();
      }
      g.restore();
    }
  }
  function draw(f,t,detail) {
    const p=Math.min(1,f.t/f.dur),fade=Math.min(1,(1-p)*3),r=f.r||30;
    const x=f.target?.x??f.x,y=f.target?.y??f.y;
    const dx=f.X-x,dy=f.Y-y;
    g.save();g.translate(x,y);g.globalAlpha*=fade;g.lineCap='round';g.lineJoin='round';
    switch(f.kind){
      case 'crescent': {
        g.rotate(f.a);g.translate(f.distance*Math.min(1,p*1.12),0);
        ribbon(f.width,10,'#99c4ff66');ribbon(f.width,3,'#f8ffff');
        if(f.peak && detail){g.translate(-13,0);ribbon(f.width*.85,1.5,gold);Art.spark(g,6,0,13,light);}
        break;
      }
      case 'stone': {
        const h=r*(.5+Math.sin(p*Math.PI)*.66);
        g.rotate(f.a);stroke('#25150e',9,-r,0,r,0);branch(-r,0,r,0,t,'#ffb452');g.rotate(-f.a);
        for(const side of [-1,1]){
          const X=side*r*.33;
          poly('#6e4131',X-15,8,X-10,-h*.69,X+7,-h,X+17,3);
          poly('#b57949',X-10,-h*.69,X+7,-h,X+5,-h*.57,X-3,4);
          stroke('#ffb24e',2,X-10,-h*.69,X-3,4);
          if(f.peak&&detail)for(let i=1;i<=3;i++){
            const u=side*i*r*.37,v=-h*(.55+i*.22);
            poly('#c88645',u-4,v,u,v-6,u+5,v-2,u+2,v+3);
            stroke('#ffe08c',1,u-3,v,u,v-5);
          }
        }break;
      }
      case 'embers':{
        g.rotate(f.a);
        ring('#e948273f',f.R*.35,f.R*.81,-f.half,f.half);
        ring('#ff9735',2,f.R*.9,-f.half,f.half);
        g.rotate(-f.a);
        if(detail)for(let i=0;i<=18;i++){
          const a=f.a+(i/9-1)*f.half,X=f.R*.85*Math.cos(a),Y=f.R*.85*Math.sin(a);
          const h=22+9*Math.sin(i*8.8+t*15)+(p>.8?14:0);
          ElementFx.plume(X,Y,8,h,6*Math.cos(i+t*13));
          if(i%3===0)Art.spark(g,X+4,Y-h-8,3,gold);
        }break;
      }
      case 'wings':
        for(const side of [-1,1])for(let i=0;i<4;i++)
          feather(side*(15+i*4),-8-i*4-p*14,side>0?-i*.24:Math.PI+i*.24,.86);
        break;
      case 'hand':
        g.translate(0,12-22*Math.sin(p*Math.PI));
        for(let i=-2;i<=2;i++){
          stroke('#3e977d',4,i*4,8,i*6,-16+Math.abs(i)*4);
          stroke('#a3ffd3',2,i*6,-16+Math.abs(i)*4,i*5,-21+Math.abs(i)*4);
        }break;
      case 'spark':case 'wire':
        branch(0,0,dx,dy,t,f.kind==='wire'?'#8cceff':gold);
        if(f.peak&&detail)Art.spark(g,dx*p,dy*p,8,light);
        break;
      case 'sun':
        glow(g,0,0,r*1.45,'#ff6118',.48);
        g.fillStyle='#fff6ab';circ(g,0,0,10+10*p);
        for(let i=0;i<4;i++)ring('#ffc352',2,r*(1.9-p*1.52),i*1.57+p*2,i*1.57+p*2+1.2);
        break;
      case 'cross':
        for(let i=0;i<2;i++){
          g.rotate(Math.PI/2);
          const L=f.L*Math.min(1,p*6);
          for(const [w,c] of [[1.7,'#ffdb5e27'],[.86,'#ffcc6645'],[.44,'#fff7aeaa']])
            stroke(c,f.w*w,-L,0,L,0);
          stroke(light,2,-L,0,L,0);
          if(f.peak&&detail)for(const side of [-1,1])Art.spark(g,side*L,0,13,gold);
        }break;
      case 'shield':
        g.rotate(f.a);ring('#a9ebff',4,r*1.12,-1.08,1.08);
        g.translate(r*.57,0);g.rotate(-f.a);shield(r*.78);break;
      case 'shieldHit':Art.spark(g,0,0,16*(1-p),ice);break;
      case 'chains':
        for(const e of f.chains){
          const X=e.x-x,Y=e.y-y,L=Math.hypot(X,Y);
          g.save();g.rotate(Math.atan2(Y,X));stroke('#3c1239',5,0,0,L,0);
          g.strokeStyle=violet;g.lineWidth=1.5;
          for(let j=4;j<L;j+=10){g.beginPath();g.ellipse(j,0,6,3,0,0,TAU);g.stroke();}
          g.restore();
        }break;
      case 'aim':
        g.rotate(-.4+p*.8);
        for(let i=0;i<4;i++){
          g.rotate(TAU/4);ring('#ff5279',1.8,16,.26,1.2);stroke(light,1.8,14,0,21,0);
        }break;
      case 'execution':case 'cut':{
        const steel=f.kind==='cut',release=!steel||p>.7;
        g.rotate(f.a+.67);
        for(let i=0;i<(steel&&!f.double?1:2);i++){
          const L=release?38:15;
          stroke(steel?'#b6ccff':'#ff2259',release?4:1,-L,0,L,0);
          if(release)stroke('#fff',1.6,-L,0,L,0);
          g.rotate(1.57);
        }
        if(release)Art.spark(g,0,0,13,light);break;
      }
      case 'shadow':
        glow(g,0,0,38,'#6946ff',.86);g.globalAlpha*=.72;
        Art.hero(g,'assassin',0,0,48,-Math.cos(f.a),t,P.evo,P.evoS,{moving:false,swing:.2,dash:null});
        stroke(violet,2,0,0,f.target.x-x,f.target.y-y);
        break;
      case 'tag':
        g.rotate(-.28);g.translate(14,-14);
        g.fillStyle='#ffdf9c';g.fillRect(-5,-10,10,20);g.strokeStyle='#b12918';g.lineWidth=1;
        g.strokeRect(-4,-9,8,18);stroke('#ce3820',2,0,-6,0,6);stroke('#ce3820',2,-3,2,3,-2);
        glow(g,0,9-16*p,14,'#ff7222',.95);Art.spark(g,0,9-16*p,6,gold);break;
      case 'oni':oni(f,p);break;
      case 'bomb':case 'cinder':
        g.translate(dx*p,dy*p-Math.sin(p*Math.PI)*36);
        glow(g,0,0,13,'#ff721c',.9);g.fillStyle='#49263a';circ(g,0,0,5);
        ring(gold,1,5);Art.spark(g,3,-6,5,light);break;
      case 'frost':ElementFx.field('ice',0,0,r,t,.7);break;
      case 'column':
        for(const i of [-1,1,0])shard(i*r*.31,0,i*.3,r*(i ? .72:1.4)*Math.min(1,p*5),r*.2);break;
      case 'triangle':
        g.translate(-x,-y);g.beginPath();
        for(const point of f.pts)g.lineTo(point.x,point.y);
        g.closePath();g.fillStyle='#ffdb6928';g.fill();
        g.strokeStyle='#ffce773f';g.lineWidth=Math.max(3,f.width*2);g.stroke();
        g.strokeStyle=light;g.lineWidth=1.6;g.stroke();break;
    }
    if(f.peak&&detail && !f.target && f.kind!=='triangle' && f.kind!=='wire'){
      const c=DT[P.evo.dt].c;
      for(let i=0;i<4;i++){
        const a=i*TAU/4+.6+p,d=9+Math.min(40,r)*p;
        Art.spark(g,d*Math.cos(a),d*Math.sin(a),3.5*(1-p),c);
      }
    }
    g.restore();
  }
  function ground(t) {
    if(!P?.evo)return;
    const q=S.path,detail=!quiet();
    if(!q)return;
    const clock=detail?t:0;
    if(P.evo.id==='raiyrei'&&!S.breakT)for(const [a,b] of q.links)
      if(!a.dead&&!b.dead)branch(a.x,a.y,b.x,b.y,clock);
    for(const point of q.seals)Art.sigil(g,point.x,point.y,28,clock,gold,6,.9);
    for(const f of q.effects)if(!f.target)draw(f,clock,detail);
    if(detail && P.evoS===EVO_MAX && P.swing>0) {
      const col=P.evo.look.aura;
      Art.sigil(g,P.x,P.y+14,32+(1-P.swing*4)*14,t,col,8,P.swing*2);
    }
  }
  function marks(t) {
    if(!S.path)return;
    const q=S.path;
    if(q.mark&&!q.mark.dead&&q.mark.markUntil>t) {
      const {x,y,r}=q.mark;
      Art.sigil(g,x,y+r*.67,r+8,quiet()?0:t,'#7dffcb',5,.94);
      Art.spark(g,x,y-r-9,9,'#7dffcb');
    }
    if(P.evo?.id==='raitei')for(const e of S.enemies)if(e.charge&&!e.dead)
      for(let i=0;i<e.charge;i++)Art.spark(g,e.x+i*10-4,e.y-e.r-6,5,gold);
    for(const f of q.effects)if(f.target)draw(f,quiet()?0:t,!quiet());
  }
  return {shot,ground,marks};
})();
