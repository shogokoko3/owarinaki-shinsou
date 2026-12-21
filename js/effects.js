'use strict';
// 属性エフェクト。地面に広がる術と、敵の手前に出る短いヒットを別々に描く。
// 進行にはゲーム内の時刻のみを使う。一時停止中の火の粉や雷の枝も静止する。
const effectLights = new Map();
function createElementFx(g) {
  const { sin, cos, PI, sqrt, abs, min, max } = Math;
  const sat = x => clamp(x, 0, 1);
  const out = x => 1 - (1 - sat(x)) ** 3;
  const phase = n => n - Math.floor(n);
  const noise = i => phase(sin(i * 72.713 + 1.9) * 4375.3);
  const colors = { fire:'#ff540e', holy:'#ffcb64', thunder:'#ffad17', ice:'#299cff', dark:'#812afa' };
  const has = ty => !!colors[ty];
  const calm = () => Art.reduced.matches;

  // グラデーションを小さなテクスチャにして再利用。発光の範囲は各攻撃の周囲に限定。
  function bloom(x, y, rx, ry, color, a) {
    if (a <= 0 || rx < .1 || ry < .1) return;
    let stamp = effectLights.get(color);
    if (!stamp) {
      stamp = document.createElement('canvas');
      stamp.width = stamp.height = 128;
      const c = stamp.getContext('2d'), gr = c.createRadialGradient(64,64,0,64,64,64);
      for (const [r,alpha] of [[0,1],[.16,.77],[.4,.4],[.7,.1],[1,0]]) gr.addColorStop(r,hexA(color,alpha));
      c.fillStyle = gr; c.fillRect(0,0,128,128);
      effectLights.set(color, stamp);
    }
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha *= sat(a);
    g.drawImage(stamp,x-rx,y-ry,rx*2,ry*2);
    g.restore();
  }
  function facet(color, ax,ay,bx,by,cx,cy) {
    g.fillStyle = color; g.beginPath(); g.moveTo(ax,ay); g.lineTo(bx,by); g.lineTo(cx,cy); g.fill();
  }
  function gleam(x,y,w,h,c) {
    g.fillStyle=c; g.beginPath(); g.moveTo(x-w,y);
    g.quadraticCurveTo(x,y,x,y-h); g.quadraticCurveTo(x,y,x+w,y);
    g.quadraticCurveTo(x,y,x,y+h); g.quadraticCurveTo(x,y,x-w,y); g.fill();
  }
  function arc(r,start,end,w,col) {
    g.lineWidth=w; g.strokeStyle=col;
    g.beginPath(); g.arc(0,0,r,start,end); g.stroke();
  }

  // 火の舌。上端と根元の揺れをずらし、空気を巻き込む外炎と白熱する内炎を重ねる。
  function flame(x,y,w,h,bend,heat) {
    bend=clamp(bend,-w*.75,w*.75);
    g.beginPath(); g.moveTo(x,y);
    g.bezierCurveTo(x-w*.82,y+h*.03, x-w*1.4,y-h*.2, x-w*.79,y-h*.49);
    g.quadraticCurveTo(x-w*.91,y-h*.28, x-w*.48,y-h*.29);
    g.bezierCurveTo(x-w*.24,y-h*.51, x-w-bend,y-h*.55, x-w*.4-bend,y-h*.74);
    g.quadraticCurveTo(x-w*.1+bend*.36,y-h*.88, x+bend,y-h);
    g.bezierCurveTo(x+bend*.22,y-h*.7, x-bend*.51,y-h*.76, x+w*.36,y-h*.48);
    g.quadraticCurveTo(x+w*.76,y-h*.34, x+w*.69,y-h*.62);
    g.bezierCurveTo(x+w*1.51,y-h*.19, x+w*.76,y+h*.04, x,y);
    g.fillStyle=heat; g.fill();
  }
  function plume(x,y,w,h,bend) {
    flame(x,y,w,h,bend,'#fa3211ca');
    flame(x,y,w*.76,h*.82,bend*.63,'#ff8a0b');
    flame(x,y,w*.48,h*.53,bend*.48,'#ffed70');
  }
  function inferno(r,p,seed,pillar) {
    const rise=out(p*4), cool=sat((1-p)*1.54), h=r*(pillar?2.32:1.26)*(.2+.8*rise);
    const base=r*(.16-.34*p*p), spread=.33+.67*out(p*3);
    bloom(0,base,r*1.48,r*.78,colors.fire,cool);
    bloom(0,base-h*.38,r*1.13,h*1.11,'#ff3b08',.88*cool);
    g.save(); g.globalAlpha*=cool;
    const heat=g.createLinearGradient(0,base-h,0,base);
    heat.addColorStop(0,'#ff3b06ab'); heat.addColorStop(.36,'#ff5711');
    heat.addColorStop(.8,'#ffbd1a'); heat.addColorStop(1,'#fff598');
    // 先に外炎の輪郭をまとめ、内側を連続するグラデーションでつなぐ。
    for (let layer=0; layer<2; layer++) {
      for (let i=-4; i<=4; i++) {
        const u=i/4, n=noise(seed+i), wave=sin(10*p+8*n);
        const top=h*(1-.68*abs(u))*(.83+.39*n)*cool*(1+.17*wave);
        const x=u*r*.68*spread+wave*r*.05;
        const y=base+r*(n*.14-.12*u*u)-h*p*p*.15;
        const w=r*(.165+n*.13)*cool, bend=r*(wave*.18-u*.11);
        if (!layer) flame(x,y,w,top,bend,'#fc3009c9');
        else flame(x,y,w*.81,top*.84,bend*.79,heat);
      }
    }
    flame(0,base,r*.46*cool,h*.52*cool,r*.13*sin(14*p+seed),'#fff89e');
    bloom(0,base*.7,r*1.18,r*.53,'#ffbc12',1);
    gleam(0,base*.75,r*spread,r*.21*cool,'#fffde4');
    g.restore();
    for (let i=0; i<23; i++) {
      const n=noise(i+seed), a=i*2.4+seed, u=sat((p-n*.17)*1.2);
      const x=cos(a)*r*(.14+out(u*1.8)*(.56+n*.45))+6*sin(u*7+a);
      const y=base+sin(a)*r*.2-h*(.45+noise(i)*.82)*u+r*.26*u*u;
      const k=sin(PI*sqrt(u))*(.52+n);
      if (i%4===1) flame(x,y,3.1*k,11*k,3*k,'#ff6a13');
      else gleam(x,y,2.2*k,(2+6*n)*k,i%3?'#ffb02e':'#fffabd');
    }
  }

  // 多面体。青い影、屈折面、細い逆光を一つずつの結晶に持たせる。
  function crystal(x,y,a,h,w) {
    g.save(); g.translate(x,y); g.rotate(a);
    const tip=-h, shoulder=-h*.58, ridge=-w*.24;
    facet('#3486ed',0,0,-w,shoulder,w,shoulder);
    facet('#92f6ff',0,tip,-w,shoulder,w,shoulder);
    facet('#67dcff',0,0,ridge,shoulder,-w,shoulder);
    facet('#efffff',0,tip,ridge,shoulder,-w,shoulder);
    facet('#2580cf',0,0,ridge,shoulder,w*.36,shoulder);
    facet('#e1ffff',0,tip,w,shoulder,w*.63,shoulder);
    facet('#c3ffff',0,0,w,shoulder,w*.84,shoulder);
    g.restore();
  }
  function freeze(r,p,seed) {
    const crack=out((p-.34)*1.65), base=r*.24;
    bloom(0,0,r*1.26,r,colors.ice,.88);
    for (let i=0; i<9; i++) {
      const n=noise(seed+i), s=(i-4)/4, grow=out((p-n*.13)*4.1);
      const h=r*(.47+n*.49)*(1-.42*abs(s))*grow;
      const x=s*r*(.37+.25*crack), y=base+r*(.21*cos(i*2.4)-crack*.22);
      const a=s*(1.02+crack*.53)+.21*(n-.5);
      g.save(); g.globalAlpha*=1-crack;
      crystal(x,y,a,h*(1-crack*.7),h*(.16+.05*n));
      const k=sat(1-abs(p-.26-n*.14)*7);
      gleam(x+sin(a)*h,y-cos(a)*h,7*k,11*k,'#ffffff');
      g.restore();
    }
    bloom(0,base,r,r*.34,'#81f7ff',.72);
    for (let i=0; i<16; i++) {
      const n=noise(seed+i), a=i*2.4+seed, u=sat((p-.2*n)*1.26);
      const d=r*(.36+.61*sqrt(u))*(.65+n*.48);
      const x=cos(a)*d, y=sin(a)*d*.8+r*(u*u-.8*u);
      const k=sin(PI*u);
      if (i%3) crystal(x,y,a+u*5,(6+n*9)*k,(1.9+n*2)*k);
      else gleam(x,y,4*k,7*k,'#efffff');
    }
  }

  // 三日月状の縁を残しながら中心に収束する影。
  function vortex(r,p,seed,small=false) {
    const fall=1-out((p-.34)*1.48), spin=seed+p*(1.8+2*p);
    const d=r*(.67+.33*out(p*6))*(.24+.76*fall);
    bloom(0,0,d*1.55,d*1.34,colors.dark,.95);
    g.save(); g.rotate(-.32); g.scale(1,small ? .83:.67);
    g.fillStyle='#1705289c'; circ(g,0,0,d*.87);
    for (let i=0; i<(small?3:7); i++) {
      const k=d*(.68+noise(i+seed)*.47);
      g.save(); g.rotate(spin*(1+i*.09)+i*2.4);
      g.beginPath(); g.moveTo(k,0);
      g.bezierCurveTo(k*.6,k*1.34,-k*1.21,k*.66,-k*.26,-k*.15);
      g.bezierCurveTo(-k*.5,k*.34,k*.59,k*.8,k,0);
      g.fillStyle=i%2?'#3a0b70':'#120624'; g.fill();
      g.beginPath(); g.moveTo(k,0);
      g.bezierCurveTo(k*.6,k*1.34,-k*1.21,k*.66,-k*.26,-k*.15);
      g.bezierCurveTo(-k*.94,k*.59,k*.57,k*1.18,k,0);
      g.fillStyle=i%2?'#a475ff':'#f88cff'; g.fill();
      if (!small) arc(k*.97,-.8,.5+i*.14,1.3,'#af6bffac');
      g.restore();
    }
    g.restore();
    g.save(); g.rotate(-.32);
    bloom(0,0,d*1.25,d*.2,'#ea52ff',1);
    const core=d*.34;
    bloom(0,0,core*2,core*2,'#df4aff',1);
    g.fillStyle='#0b0322'; circ(g,0,0,core);
    arc(core,spin,spin+4.6,small?1.4:2.3,'#efb4ff');
    arc(core*1.2,spin+3,spin+5.5,1,'#a06aff');
    g.restore();
    if (!small) for (let i=0; i<15; i++) {
      const u=phase(noise(i+seed)+p), a=i*2.4+u*2.9;
      const dist=d*(1.18-.92*u), k=sin(u*PI);
      gleam(cos(a)*dist,sin(a)*dist*.82,2.7*k,5*k,i%3?'#b778ff':'#ffcdff');
    }
    if (p>.57) gleam(0,0,r*sat((p-.57)*3.7),r*.1,'#f5cfff');
  }

  // 金の光輪。二重の弧の間に菱形を刻み、中央には余白を取る。
  function aureole(r,angle,full) {
    g.save(); g.rotate(angle);
    for (let i=0; i<8; i++) {
      g.rotate(PI/4);
      arc(r,.062,PI/4-.062,1.65,'#ffe8a1');
      arc(r*.927,.118,PI/4-.118,.9,'#f5ac46');
      const w=min(r*.078,8);
      facet('#fffedd',r-w,0,r,w*.46,r,-w*.46);
      facet('#eaa04e',r+w,0,r,w*.46,r,-w*.46);
      if (!full) continue;
      g.strokeStyle='#ffcf72ac'; g.lineWidth=1;
      g.beginPath(); g.moveTo(r*.93,0);
      g.quadraticCurveTo(r*.73,r*.31,r*.66,r*.66); g.stroke();
      gleam(r*.818,r*.339,w*.46,w*.46,'#fff7b6');
    }
    g.restore();
  }
  function radiance(r,p,seed) {
    const open=out(p*5), w=r*(.35+.65*open)*(1-p*p), h=r*2.24;
    bloom(0,0,r*1.38,r*.92,colors.holy,.76);
    g.save(); g.scale(1,.48); aureole(r*(.48+.52*out(p*2.8)),p*.58,true); g.restore();
    g.save(); g.globalCompositeOperation='lighter';
    const shaft=g.createLinearGradient(0,-h,0,0);
    shaft.addColorStop(0,'#ffdb7300'); shaft.addColorStop(.72,'#ffe87c62'); shaft.addColorStop(1,'#fff8bacc');
    for (let i=-3; i<=3; i++) {
      const n=noise(seed+i), x=w*i*.166, d=w*(i===0 ? .21:.026+n*.045);
      const y=r*.12*sin(i*2.5), tx=x*1.46+r*.19;
      g.fillStyle=shaft; g.beginPath(); g.moveTo(x-d,y); g.lineTo(tx-d*.61,-h);
      g.lineTo(tx+d*.61,-h); g.lineTo(x+d,y); g.fill();
    }
    g.restore();
    bloom(0,-r*.35,w*.49,h*.88,'#ffe690',.88);
    gleam(0,0,r*1.08,w*.32,'#fff8a2');
    gleam(0,0,w*.42,r*.41,'#ffffff');
    gleam(r*.024,-r*.33,w*.18,r*.63,'#fffdf4');
    for (let i=0; i<14; i++) {
      const n=noise(i+seed), u=sat((p-n*.18)*1.25), k=sin(u*PI)*(n*4+2);
      gleam(r*sin(i*2.4)*(.48+n*.42),r*(.29*cos(i*2.4)-u*(1+n*.6)),k,k*1.52,'#fffcdc');
    }
  }

  // 乱数やフレーム速度に依存せず、敵の座標を通る主放電と枝を描く。
  function discharge(x,y,tx,ty,seed,p,thin=false) {
    const dx=tx-x, dy=ty-y, len=Math.hypot(dx,dy);
    if (len<1) return;
    const quiet=calm(), echo=!quiet && p>.38;
    const power=quiet ? .64*(1-p):max(1-p*2.15,.89*sat(1-abs(p-.48)*3.5),.35*(1-p));
    const count=quiet?3:max(5,Math.ceil(len/12)), w=thin ? .7:1;
    g.save(); g.translate(x,y); g.rotate(Math.atan2(dy,dx));
    g.lineJoin='round'; g.lineCap='round';
    const offset=i=>{
      if (!i||i===count) return 0;
      const n=noise(i+seed+(echo?17:0));
      return ((n-.5)*1.8+.36*sin(i*1.36+seed))*min(len*.24,quiet?5:17)*w;
    };
    if (!quiet && !thin) {
      g.beginPath();
      for (let i=2; i<count; i+=4) {
        const x0=len*i/count, y0=offset(i), s=i%8===2?-1:1;
        const d=s*min(len*.36,24+noise(i+seed)*33), v=d*(noise(seed-i)-.24);
        g.moveTo(x0,y0); g.lineTo(x0+v*.44,y0+d*.42); g.lineTo(x0+v*.18,y0+d*.51);
        g.lineTo(x0+v*.69,y0+d*.71); g.lineTo(x0+v,y0+d);
        g.moveTo(x0+v*.69,y0+d*.71); g.lineTo(x0+v*.69+9,y0+d*.65); g.lineTo(x0+v+16,y0+d*.81);
      }
      g.strokeStyle=hexA('#8795ff',power*.52); g.lineWidth=4; g.stroke();
      g.strokeStyle=hexA('#fff5a1',power); g.lineWidth=1.3; g.stroke();
    }
    g.beginPath(); g.moveTo(0,0);
    for (let i=1; i<=count; i++) {
      const a=len*i/count, b=offset(i);
      if (i%3===2 && i<count && !quiet) g.lineTo(a+3,b*.32);
      g.lineTo(a,b);
    }
    g.strokeStyle=hexA('#786aff',power*.32); g.lineWidth=w*14; g.stroke();
    g.strokeStyle=hexA('#ffb309',power*.54); g.lineWidth=w*7; g.stroke();
    g.strokeStyle=hexA('#ffec48',power); g.lineWidth=w*4; g.stroke();
    g.strokeStyle=hexA('#ffffff',sat(power*1.65)); g.lineWidth=w*2.36; g.stroke();
    g.restore();
  }
  function bolt(f,p) {
    const pts=f.pts;
    for (let i=1; i<pts.length; i++) {
      const [x,y]=pts[i-1], [tx,ty]=pts[i];
      const u=(p-(i-1)*.027)/(1-(i-1)*.027);
      if (u<0) break;
      discharge(x,y,tx,ty,x+y*.17,u);
      const k=1-u;
      bloom(tx,ty,40,32,colors.thunder,.87*k);
      if (!calm()) gleam(tx,ty,25*k,13*k,hexA('#fffbd1',k));
    }
  }
  function burst(f,p) {
    const r=f.R, seed=phase(f.x*.71+f.y*.19)*TAU;
    g.save(); g.translate(f.x,f.y);
    if (calm()) {
      g.globalAlpha*=.52*(1-p);
      bloom(0,0,r*1.3,r,colors[f.ty],1);
      gleam(0,0,r*.5,r*.24,DT[f.ty].c);
    } else {
      g.globalAlpha*=min(1,(1-p)*1.62);
      switch (f.ty) {
        case 'fire': inferno(r,p,seed,f.k==='pillar'); break;
        case 'ice': freeze(r,p,seed); break;
        case 'holy': radiance(r,p,seed); break;
        case 'dark': vortex(r,p,seed); break;
        case 'thunder':
          bloom(0,0,r*1.2,r,colors.thunder,.72);
          gleam(0,0,r*.49*(1-p),r*.27*(1-p),'#fffad1');
          for (let i=0; i<7; i++) {
            const a=i*TAU/7+seed+.47*noise(i), d=r*(.53+.47*noise(i+seed))*(.5+.5*out(p*5));
            discharge(0,0,d*cos(a),d*sin(a),seed+i,p,true);
          }
          break;
      }
    }
    g.restore();
  }

  // 設置中の術は中心を薄く保ち、縁で効果範囲と属性を伝える。
  function field(ty,x,y,r,t,alpha,full=false) {
    if (r<1 || alpha<=0) return;
    const still=calm();
    if (still) t=0;
    g.save(); g.translate(x,y); g.globalAlpha*=alpha;
    g.fillStyle=hexA(DT[ty].c,full ? .084:.044); circ(g,0,0,r);
    if (ty==='holy') {
      aureole(r,t*.21,full);
      if (full) bloom(0,0,r*1.12,r*1.12,colors.holy,.17);
    } else {
      const n=ty==='ice'?6:5;
      for (let i=0; i<n; i++) {
        const a=i*TAU/n+t*.24;
        arc(r,a+.084,a+TAU/n-.084,1.5,hexA(DT[ty].c,.8));
        if (ty==='ice') {
          const size=full?13:9;
          crystal(cos(a)*(r-size*.5),sin(a)*(r-size*.5),a+PI/2,size,3.7);
          if (full) {
            const b=t*.68+i*2.4+x;
            bloom(cos(b)*r*.56,sin(b)*r*.54,r*.68,r*.54,'#6eeaff',.17);
          }
        } else if (ty==='dark') {
          arc(r*.91,a+.19,a+.87,2,'#ae5aff91');
        } else if (ty==='fire') {
          const b=a+.54;
          plume(cos(b)*r*.8,sin(b)*r*.8,6,16+sin(5*t+i)*4,sin(9*t+i)*3);
        } else if (ty==='thunder') {
          discharge(cos(a)*r,sin(a)*r,cos(a+.7)*r,sin(a+.7)*r,i,phase(.75*t+i*.62),true);
        }
      }
    }
    if (!still) for (let i=0; i<(full?17:8); i++) {
      const u=phase(t*(ty==='fire' ? .92:.45)+noise(i)), a=i*2.4+t*(ty==='dark'?1.15:.37);
      const d=r*(ty==='dark'?1-u:.36+.5*noise(i+7));
      const x0=cos(a)*d, y0=sin(a)*d+(ty==='ice'?u-.5:ty==='dark'?0:-u)*r*.32;
      const k=sin(PI*u)*(1+noise(i)*2);
      gleam(x0,y0,k,k*(ty==='fire'?2.3:1.55),i%2?DT[ty].c:'#fffef0');
    }
    g.restore();
  }
  function zone(z,t) {
    const age=z.t||0, still=calm();
    if (z.k==='area') {
      const fade=min(1,age/.18,(z.life-age)/.42);
      const atlas=z.lotus&&Art.sheet('arcana');
      if(atlas)return firebed(atlas,z,age,fade);
      field(z.ty,z.x,z.y,z.r,t,fade*(z.fog ? .69:.8),z.follow||z.fog);
      return;
    }
    const warning=z.k==='delay', u=sat(age/(warning?z.delay:z.life));
    const r=z.r;
    if (r<1) return;
    g.save(); g.translate(z.x,z.y);
    g.globalAlpha*=warning ? .42+.58*u:1-u*u;
    const n=warning?7:14;
    for (let i=0; i<n; i++) {
      const a=i*TAU/n+(still?0:u*.36);
      arc(r,a+.053,a+TAU/n-.053,warning?1.7:3.2,DT[z.ty].c);
      const d=warning?r*(1-u*.89):r, x=d*cos(a), y=d*sin(a);
      if (still) continue;
      if (z.ty==='fire') plume(x,y,warning?3:7,(warning?12:26)*(.78+noise(i)*.5),5*sin(i+6*u));
      else if (z.ty==='ice') crystal(x,y,a+PI/2,16,4);
      else gleam(x,y,5,9,'#fffce4');
    }
    if (warning) bloom(0,0,r,r*.61,colors[z.ty],u);
    g.restore();
  }

  function status(e,t) {
    const r=e.r, a=calm()?0:t*8+e.ph;
    if (e.slow>0) {
      g.save(); g.translate(0,r*.84); g.globalAlpha*=min(.9,e.slow*4);
      g.strokeStyle='#a2edff'; g.lineWidth=1.2;
      g.beginPath(); g.ellipse(0,0,r,.33*r,0,0,TAU); g.stroke();
      for (const side of [-1,1]) crystal(side*r*.8,1,side*.39,min(r,13),3);
      if(e.frozenUntil>S.t){
        g.globalAlpha*=sat((e.frozenUntil-S.t)*5);
        bloom(0,-r,r*1.9,r*1.8,colors.ice,.68);
        const atlas=Art.sheet('arcana');
        for(const side of [-1,1]){
          if(atlas)stamp(atlas,'spire',side*r,-r*.88,r,2.6*r,side*.24,.92,false);
          else crystal(side*r*.96,0,side*.2,r*2.2,5);
        }
      }
      g.restore();
    }
    if (e.burn>0) {
      g.save(); g.globalAlpha*=min(.97,e.burn*4);
      bloom(0,-r*.4,r*1.88,r*1.62,colors.fire,.54);
      for (let i=-1; i<=1; i++) {
        const k=sin(a+i*2.54);
        plume(i*r*.92,-r*.06,5.1,14+min(r,21)*(.58+.29*k),4*k);
      }
      g.restore();
    }
  }

  // 破甲中は敵の横に割れた盾を残す。退場・時間切れと同時に消える。
  function broken(e){
    g.save();
    g.translate(e.r*.95,-e.r*.76);
    const s=e.boss?1.48:1;
    g.scale(s,s);
    g.globalAlpha*=sat((e.brokenUntil-S.t)*4);
    g.lineJoin='round';
    // 破甲の瞬間に盾が二つに割れ、効果中は欠けたまま残る。
    const split=calm()?1.25:1.25+sqFade((S.t-e.brokenUntil+AFF_SKILLS.blunt.breakTime)*4)*3;
    for(const side of [-1,1]){
      g.save();g.translate(side*split,side*.8);g.rotate(side*.1);
      g.beginPath();g.moveTo(0,-9);g.lineTo(8*side,-6);
      g.quadraticCurveTo(9*side,3,0,10);
      g.lineTo(1.6,1);g.lineTo(-1.6,-1);g.closePath();
      g.strokeStyle='#1a1014';g.lineWidth=4;g.stroke();
      g.fillStyle=side<0?'#814123':'#40232a';g.fill();
      g.strokeStyle=side<0?'#ffe8a1':'#e49940';g.lineWidth=1.55;g.stroke();
      facet('#d17c31',side*3,-5,side*6,-4,side*5,2);
      facet('#fff5ce',0,-9,side*8,-6,side*4,-6);
      g.restore();
    }
    g.restore();
  }
  // WebP の各領域は tools/render-physical.cjs で生成。発光と不透明な岩片を別々に重ねる。
  const tiles={
    lotus:[0,0,512,512],rime:[512,0,512,512],nebula:[1024,0,512,512],
    seal:[0,512,512,512],wing:[512,512,384,384],feather:[512,896,384,128],
    sunbeam:[896,512,192,512],flame:[1088,512,192,512],spire:[1280,512,256,512],
    eclipse:[0,1024,512,512],boltA:[512,1024,1024,256],boltB:[512,1280,1024,256],
    blade:[0,0,768,768],floor:[768,0,768,768],point:[0,768,1024,256],
    silk:[0,1024,1024,256],flare:[0,1280,1024,256],wave:[1024,768,512,512],
    dust:[1024,1280,256,256],
  };
  for(let i=0;i<4;i++)tiles[i]=[1280+i%2*128,1280+Math.floor(i/2)*128,128,128];
  function stamp(atlas,id,x,y,w,h,angle,alpha,lit=true){
    if(alpha<.012||!w||!h)return;
    const [left,top,width,height]=tiles[id];
    g.save();g.translate(x,y);g.rotate(angle);
    if(lit)g.globalCompositeOperation='lighter';
    g.globalAlpha*=sat(alpha);
    g.drawImage(atlas,left,top,width,height,-w*.5,-h*.5,w,h);
    g.restore();
  }
  // 描画専用の乱数で長さ・速度・寿命を分散。停止時は火花も同じ位置で止まる。
  function sparks(seed,n,t,r,color,spread=TAU){
    const opacity=g.globalAlpha;
    g.save();g.globalCompositeOperation='lighter';
    for(let i=0;i<n;i++){
      const j=i*11+seed,p=t/(.55+noise(j)*.56);
      if(p<=0||p>=1)continue;
      const turn=(noise(j+1)-.5)*spread,d=r*(.25+noise(j+2)*.87);
      const x=cos(turn),y=sin(turn),len=d*(1-(1-p)*(1-p));
      const tail=(1-p)*(.04+.19*noise(j+3))*d;
      g.globalAlpha=opacity*(1-p*p)*(.6+.4*noise(j+5));
      g.strokeStyle=i%4?color:'#fff9dd';g.lineWidth=.7+noise(j+4)*1.5;
      g.beginPath();g.moveTo(x*len,y*len);g.lineTo(x*(len-tail),y*(len-tail));g.stroke();
      if(i%6===0)gleam(x*len,y*len,2,5*(1-p),'#fffdd5');
    }
    g.restore();
  }
  function moonBlade(atlas,f,p){
    const r=f.R, a=f.a+.64, sweep=out(p*2.45),tail=sat((.86-p)*2.5);
    const width=r*(1.82+.74*sweep+.18*p);
    // 初太刀が走り切る前に、傾きと速度の違う返しの刃が追いつく。
    const turn=a-2.8+3.9*sweep+.68*p;
    stamp(atlas,'blade',0,0,width,width*.88,turn,tail);
    stamp(atlas,'blade',0,0,width*.95,width*.81,turn-.23,.54*tail);
    const q=sat((p-.115)*1.4);
    if(q>0){
      const back=r*(1.24+1.18*out(q*2.9));
      stamp(atlas,'blade',0,0,back,back*.73,a+4.7-2.4*out(q*2.8)-q*.91,.85*sat((1-q)*1.8)*sat(q*7));
    }
    // 刃の抜け際に斬線と細かな銀片を残す。倍撃だけ二筋の金色の光が交差する。
    if(f.finisher){
      for(let i=0;i<2;i++){
        const u=(p-.025-i*.10)*2;
        if(u>0&&u<1)stamp(atlas,'flare',0,0,r*(1+2.2*out(u*2.5)),r*(1-u),a+i*1.34,sin(u*PI));
      }
    }
    bloom(0,0,r*.93,r*.8,'#4689fb',.68*sqFade(p*2));
    for(let i=0;i<25;i++){
      const j=13*i+5,t=(p-noise(j)*.29)*1.38;
      if(t<=0||t>=1)continue;
      const angle=a+noise(j+1)*TAU+.54*t,d=r*(.56+.29*noise(j+2)+t*.45);
      const x=d*cos(angle),y=.88*d*sin(angle);
      g.save();g.translate(x,y);g.rotate(angle+t*1.35);
      g.globalAlpha*=sin(t*PI);
      const h=(3+noise(j+3)*9)*(1-t);
      facet(i%5||!f.finisher?'#91dfff':'#ffdc84',-1,0,1,h*.35,0,-h);
      if(i%6===0){bloom(0,0,12,12,'#76c8ff',.86);gleam(0,0,3,7,'#f4ffff');}
      g.restore();
    }
  }
  function sqFade(p){const x=1-sat(p);return x*x;}
  function starLance(atlas,f,p){
    const r=f.R,head=24+p*1360,reach=min(f.len,head),fade=sat((.94-p)*2.4);
    // 突き抜けた位置から先には残光を置かない。
    const wake=sat((p-.57)*2.55)**2*reach, span=reach-wake;
    stamp(atlas,'silk',wake+span*.5,0,span,r*(5.6+1.22*sin(10*p))*(1.24-.6*p),0,.98*fade);
    stamp(atlas,'silk',wake+span*.46,0,span*.92,r*(2.6+1.36*sin(12*p)),0,.88*fade);
    if(head<f.len+130){
      const size=min(300,head*1.32);
      stamp(atlas,'point',head-size*.42,0,size,r*3.8,0,1);
      bloom(head,0,68,34,'#8dffce',.95);
      stamp(atlas,'flare',head,0,120,24,PI*.45,.94);
    }
    // 隣り合う敵では衝撃波だけを間引き、命中自体は全員に描画。
    let last=-100;
    for(const d of f.hits){
      const u=(head-d)/790;
      if(u<0||u>=1||d-last<38)continue;
      last=d;
      const width=r*(.8+2.6*out(u)),k=(1-u)*fade;
      stamp(atlas,'blade',d,0,width*.39,width,PI,.95*k);
      stamp(atlas,'flare',d,0,width*1.4,width*.33,PI/2+.16,.93*k);
      g.save();g.translate(d,0);
      sparks(d,10,u,95,'#afff98',1.95);
      g.restore();
    }
    for(let i=0;i<22;i++){
      const j=3*i,x=reach*noise(j+7)+p*89,w=noise(j+1);
      if(x>reach)continue;
      const y=(i%2?1:-1)*r*(.3+w*1.14)*sin(p*PI);
      facet(hexA('#cbffac',fade*w),x,y,x-10,y+1.5,x-30-w*41,y*1.16);
    }
  }
  function rupture(atlas,f,p){
    const r=f.R,angle=f.x*.37+f.y*.19,wave=r*out(p*3.35);
    // 裂け目は地面に固定し、衝撃波と土煙だけが外側へ進む。
    const rock=r*2.54;
    g.save();g.scale(1,.86);
    if(p<.2){
      g.beginPath();g.arc(0,0,rock*.53*out(p*5),0,TAU);g.clip();
    }
    stamp(atlas,'floor',0,0,rock,rock,angle,sat(10*p)*sat((1-p)*1.9),false);
    stamp(atlas,'wave',0,0,wave*2.58,wave*2.58,angle,sat((.58-p)*3.9));
    g.restore();
    bloom(0,0,r*1.23,r*.97,'#ff8122',sqFade(p*3.4));
    stamp(atlas,'flare',0,0,2.1*r,r*.7,-.13,sqFade(p*3.7));
    for(let i=0;i<12;i++){
      const j=4*i+angle,a=i*TAU/12+noise(j)*.29,t=sat((p-.045-noise(j+1)*.13)*1.28);
      const d=r*(.56+.49*out(t*2.2)),w=(.28+noise(j+2)*.44)*r*sqrt(t);
      stamp(atlas,'dust',d*cos(a),d*.79*sin(a)-20*t,w*1.34,w,a+t,.72*sin(t*PI),false);
    }
    for(let i=0;i<22;i++){
      const j=angle+7*i,t=(p-noise(j)*.095)*(.99+.74*noise(j+1));
      if(t<=0||t>=1)continue;
      const a=j*2.4,d=(.18+noise(j+2)*.92)*r*(.33+.73*out(t));
      const x=d*cos(a),y=d*sin(a)*.84,h=(.14+.57*noise(j+3))*r*4*t*(1-t);
      const w=(6+noise(j+4)*17)*(1-t*.35), alpha=sat((1-t)*5);
      g.save();g.globalAlpha*=alpha*.48;g.fillStyle='#170e0c';
      g.beginPath();g.ellipse(x,y,w*.52,w*.2,0,0,TAU);g.fill();g.restore();
      stamp(atlas,i%4,x,y-h,w,w*(.63+.37*noise(j+5)),a+t*(i%2?6:-6),alpha,false);
    }
    sparks(angle,38,p*1.26,r*1.21,'#ffb84a');
  }
  function physical(f,p){
    const atlas=Art.sheet('impact-forge'),r=f.R,ray=f.ty==='pierce';
    g.save();g.translate(ray?f.x0:f.x,ray?f.y0:f.y);
    if(ray)g.rotate(f.a);
    if(calm()||!atlas){
      g.globalAlpha*=sqFade(p);
      if(ray){
        const len=f.len;
        if(atlas)stamp(atlas,'silk',len/2,0,len,62,0,.8);
        else {g.strokeStyle=DT.pierce.c;g.lineWidth=4;g.beginPath();g.moveTo(0,0);g.lineTo(len,0);g.stroke();}
      }else if(atlas){
        const blunt=f.ty==='blunt';
        stamp(atlas,blunt?'floor':'blade',0,0,2.4*r,2*r,blunt?0:f.a,.86,!blunt);
      }else{bloom(0,0,r,r,DT[f.ty].c,.68);arc(r,0,TAU,2,DT[f.ty].c);}
    }else if(ray)starLance(atlas,f,p);
    else if(f.ty==='slash')moonBlade(atlas,f,p);
    else rupture(atlas,f,p);
    g.restore();
  }
  // 直撃の火花だけを敵の前に置く。攻撃予告を隠す大きな発光は床側に限定する。
  function physicalHit(f,p,busy){
    const atlas=Art.sheet('impact-forge');
    if(calm()||!atlas)return;
    const flash=f.ty==='blunt'?'#ff932b':f.ty==='pierce'?'#83ffc1':'#80cbff';
    g.save();g.translate(f.x,f.y);g.rotate(f.a);
    bloom(0,0,33,25,flash,.78*sqFade(p));
    if(!busy)sparks(f.x+f.y,9,p,42,flash,3.6);
    stamp(atlas,'flare',0,0,78,21,.43,sqFade(p));
    g.restore();
  }
  // 火床は攻撃判定を持つ領域そのものから描く。2秒間、花弁が炭火に変わる。
  function firebed(atlas,z,age,fade){
    const r=z.r,t=calm()?0:age;
    g.save();g.translate(z.x,z.y);g.globalAlpha*=fade;
    stamp(atlas,'lotus',0,0,r*2.36,r*2.12,.17,.72+.12*sin(t*8),false);
    if(!calm())for(let i=0;i<12;i++){
      const a=i*TAU/12+.2,u=phase(noise(i+7)+t*(1.3+noise(i))),d=r*(.36+.42*noise(50+i));
      stamp(atlas,'flame',d*cos(a),d*sin(a)-u*25,23+10*sin(PI*u),31+28*u,.28*sin(i+t*4),.83*sin(PI*u));
    }
    g.restore();
  }
  function lotus(atlas,r,p){
    const k=out(p*3.9),fade=sat((.84-p)*2.1);
    const w=r*(.65+1.97*k+.21*p);
    stamp(atlas,'lotus',0,0,w,w*.89,-.6+.73*k,fade*.86);
    // 外側の炎が地面を走ってから、中心の花芯が天へ抜ける。
    for(let i=0;i<16;i++){
      const a=i*TAU/16+.12,pair=i%2,t=(p-.1*pair-.052*noise(i))*1.4;
      if(t<=0||t>=1)continue;
      const n=noise(13*i),d=r*(.59+.37*pair)*out(t*2.6);
      const h=r*(1.14+.65*n-.25*pair)*out(t*4)*(1-t*.51);
      const x=d*cos(a)*.61,y=d*sin(a)*.53;
      stamp(atlas,'flame',x+h*.39*cos(a),y+h*.29*sin(a)-h*.16,h*.46,h,
        Math.atan2(cos(a),.69-sin(a))+.15*sin(a+6*p),sat(t*7)*sat((1-t)*2.2)*.73);
    }
    stamp(atlas,'flame',0,-r*(.48+p),r,2.36*r,.06,fade*.81);
    bloom(0,0,r,r*.69,'#ff961c',sqFade(p*1.9));
    for(let i=0;i<36;i++){
      const t=(p-.17*noise(i))*(.96+noise(i+8)*.44);
      if(t<=0||t>=1)continue;
      const a=TAU*noise(31*i),d=r*(.4+.91*noise(i+51))*out(2*t);
      const x=d*cos(a)+11*sin(t*6+i),y=d*sin(a)*.61-r*(t*.86+t*t*.64);
      const s=sin(PI*t)*(.8+2.6*noise(i));
      bloom(x,y,4*s,4*s,'#ff4806',.74);
      facet('#ffda65',x,y-s*2,x+s,y+s,x-s,y+2*s);
    }
  }
  function icePrison(atlas,r,p){
    const k=out(p*4.2),fade=sat((1-p)*3.4);
    const w=r*(.59+1.76*k);
    stamp(atlas,'rime',0,0,w,w*.91,.36,fade*.94);
    bloom(0,0,r,r*.8,'#77dbff',sqFade(p*2));
    // 手前の柱を後に描き、根元を固定したまま結晶を伸ばす。
    for(let i=0;i<14;i++){
      const a=-PI/2+(i%2?-1:1)*Math.ceil(i/2)*PI/7,n=noise(i*7);
      const t=sat((p-.035-.092*n)*1.17),h=r*(.53+.64*noise(i+4))*out(t*6);
      if(!t||t===1)continue;
      const x=r*.64*cos(a),y=r*.55*sin(a);
      const split=out((t-.69)*3.4),angle=cos(a)*(.55+.24*n+.45*split);
      g.save();g.translate(x,y);g.rotate(angle);
      stamp(atlas,'spire',0,-h*(.41+.25*split),h*(.31+.19*n)*(1-split*.66),h,0,sat((1-t)*4.1),false);
      if(i%2===0){
        const size=sin(PI*sat(t*1.9))*9;
        bloom(0,-h*.9,18,18,'#7cefff',size*.08);
        gleam(0,-h*.9,size,size*1.62,'#eeffff');
      }
      g.restore();
    }
    for(let i=0;i<26;i++){
      const n=noise(4*i+12),t=sat((p-(i%2?.52:.09)-n*.14)*2.2),a=i*2.4;
      const d=r*(.53+(.4+n*.41)*out(t)),h=r*(.09+.23*n);
      stamp(atlas,'spire',d*cos(a),d*.78*sin(a)-45*sin(t*PI),h*.39,h,a+6*t,sin(PI*t));
    }
  }
  function chain(atlas,f,p,quiet){
    const {pts,x,y}=f;
    // 着弾点から一斉に分岐。密集時も全員に放電し、光量と火花の数だけ抑える。
    const top=y-239,lead=x+39*cos(f.a);
    const intensity=sqrt(min(1,8/max(1,pts.length)));
    function arcTo(x0,y0,x1,y1,index){
      const dx=x1-x0,dy=y1-y0,d=Math.hypot(dx,dy);
      if(d<1)return;
      const t=quiet||!index?p:p-.04-.18*sat(d/f.R);
      if(t<0)return;
      const k=quiet?1:out(t*11),fade=sat((.9-t)*1.94)*sat((1-p)*4);
      const width=index===0?121:min(82,28+d*.39);
      const du=quiet?0:sin(PI*sat(t*2.1));
      g.save();g.translate(x0,y0);g.rotate(Math.atan2(dy,dx));
      if(index)g.globalAlpha*=intensity;
      if(index%2)g.scale(1,-1);
      if(k<1){g.beginPath();g.rect(0,-width,d*k,2*width);g.clip();}
      stamp(atlas,index%2?'boltB':'boltA',d/2,0,d,width*(.62+.38*du),0,fade);
      if(!quiet){
        if(!index||pts.length<=12)stamp(atlas,index%2?'boltA':'boltB',d/2,0,d,width*.81,0,fade*du*.81);
        bloom(d*k,0,45,27,'#ffc126',fade);
      }
      g.restore();
      if(quiet||t<.036)return;
      g.save();g.translate(x1,y1);
      if(index)g.globalAlpha*=intensity;
      const s=fade*(index?11:26);
      bloom(0,0,s*3,s*3,'#ffa212',fade*.7);
      gleam(0,0,s*1.6,s,'#fffcc0');
      sparks(23+index,index?Math.round(10*intensity):23,t*1.52,index?47:94,'#ffdb43');
      g.restore();
    }
    arcTo(lead,top,x,y,0);
    for(let i=0;i<pts.length;i++)arcTo(x,y,...pts[i],i+1);
  }
  function radiantSeal(atlas,r,p){
    const open=out(p*4.2),fade=sat((.85-p)*2.64),size=r*(.28+.84*open);
    g.save();g.scale(1,.58);
    stamp(atlas,'seal',0,0,size*2.3,size*2.3,.43*p,fade);
    g.restore();
    const h=r*2.72;
    stamp(atlas,'sunbeam',0,-h*.46,r*(1.25-.92*p),h,.03,fade);
    for(const sign of [-1,1]){
      g.save();g.scale(sign,1);g.translate(0,-r*.14);
      g.rotate(-.76+.9*open-.27*p);
      stamp(atlas,'wing',size*.53,-size*.32,size*1.21,size*1.23,0,fade,false);
      g.restore();
    }
    bloom(0,-r*.09,r*.65,r*.92,'#ffea84',fade);
    const star=fade*r*.32;
    gleam(0,0,star,star*1.86,'#fffee6');
    for(let i=0;i<21;i++){
      const t=sat((p-noise(i*7)*.22)*1.26),k=sin(t*PI);
      if(t===0||t===1)continue;
      const side=i%2?-1:1,n=noise(i+23);
      const x=side*r*(.42+n*.82)*out(3*t)+8*sin(t*PI*2+i);
      const y=-r*(.15+noise(i+42)*.9)*out(t*3)+t*t*r;
      if(i%3===0)stamp(atlas,'feather',x,y,28*k,12*k,side*(2.9*t+n),.91*k);
      else gleam(x,y,3*k,7*k,'#fff3af');
    }
  }
  // 光の柱が消えた後も、護封が有効な間はプレイヤーの周囲に金の縁を残す。
  function ward(left){
    const atlas=Art.sheet('arcana');
    if(!atlas)return false;
    const a=calm()?0:(4-left)*.52;
    stamp(atlas,'seal',0,0,85,85,a,.96);
    bloom(0,22,43,14,'#ffad2c',.62);
    if(!calm())for(let i=0;i<4;i++){
      const t=a+i*PI*.5,x=34*cos(t),y=34*sin(t);
      gleam(x,y,3.2,5.6,'#ffface');
    }
    return true;
  }
  function singularity(atlas,r,p){
    // 外周の渦と、奥から手前へ回り込む細い円盤。中心だけは加算合成しない。
    const pull=p*p*p,open=out(5*p),k=(.32+.68*open)*(1-.93*pull),scale=k*r;
    const fade=sat((1-p)*6),spin=1.5*p+3*pull;
    g.save();g.rotate(-.37);g.scale(1,.72);
    stamp(atlas,'nebula',0,0,scale*2.66,scale*2.66,spin,fade,false);
    stamp(atlas,'nebula',0,0,scale*2.22,scale*2.22,spin*1.34+1,.58*fade);
    g.restore();
    stamp(atlas,'eclipse',0,0,scale*1.76,scale*1.76,-spin*.76,fade,false);
    g.save();g.rotate(-.37);g.scale(1,.26);
    stamp(atlas,'nebula',0,.21*scale,2.51*scale,scale*2.12,spin*1.84,.82*fade);
    g.restore();
    for(let i=0;i<36;i++){
      const t=phase(p*1.4+noise(i*7)),a=i*2.4+2*t+3*t*t;
      const d=scale*(1.33-.96*t),x=cos(a)*d,y=sin(a)*d*.75-x*.21;
      const s=sin(t*PI)*fade*(.84+noise(i+9)*2.3);
      if(i%4===0){
        bloom(x,y,s*6,s*6,'#ce70ff',.74);
        gleam(x,y,s,s*1.72,'#fff1ff');
      }else{
        g.save();g.translate(x,y);g.rotate(a+.26);
        facet('#cf9dff',s,0,-s,0,s*1.5,-s*4);g.restore();
      }
    }
    if(p>.72){
      const k=sin((p-.72)*PI/.28);
      bloom(0,0,k*r,k*17,'#dd59ff',.85);
      gleam(0,0,k*r*.77,k*6,'#ffe7ff');
    }
  }
  // 床とキャラクターの間で描き、敵の予告範囲は常にこの上に重ねる。
  function affinity(f,p){
    if(!has(f.ty))return physical(f,p);
    const {ty,x,y,R}=f,atlas=Art.sheet('arcana'),quiet=calm();
    g.save();
    if(!atlas){
      // 読み込み中も実際の射程と命中先は残す。
      g.globalAlpha*=sat((1-p)*2);
      if(ty==='thunder'){
        discharge(x,y-180,x,y,f.a,p);
        for(const [tx,tyPos] of f.pts)discharge(x,y,tx,tyPos,tx+tyPos,p,true);
      }
      else{g.translate(x,y);bloom(0,0,R,R,colors[ty],.63);arc(R,0,TAU,1.5,DT[ty].c);}
    }else if(ty==='thunder')chain(atlas,f,p,quiet);
    else{
      g.translate(x,y);
      if(quiet){
        const tile={fire:'lotus',ice:'rime',holy:'seal',dark:'nebula'}[ty];
        stamp(atlas,tile,0,0,2.2*R,1.78*R,0,sqFade(p),ty!=='dark');
      }else if(ty==='fire')lotus(atlas,R,p);
      else if(ty==='ice')icePrison(atlas,R,p);
      else if(ty==='holy')radiantSeal(atlas,R,p);
      else singularity(atlas,R,p);
    }
    g.restore();
  }
  // 短い命中演出。範囲攻撃で多数に当たったときは小さな火花だけ残す。
  function hit(f,p,busy) {
    const fade=1-p, k=f.crit?1.36:1, d=out(p)*k;
    g.save(); g.translate(f.x,f.y); g.globalAlpha*=fade;
    if (busy) {
      gleam(0,0,11*k,16*k,DT[f.ty].c);
    } else {
      if (f.ty!=='dark') bloom(0,0,26*k,25*k,colors[f.ty],.94);
      if (f.ty==='dark') vortex(24*k,p,f.a,true);
      else if (f.ty==='holy') {
        gleam(0,0,20*k,30*k,'#fffbd0');
        gleam(-9*d,-13*d,4*k,7*k,'#ffe799');
      } else if (f.ty==='ice') {
        for (let i=0; i<5; i++) {
          const a=f.a+i*2.4, dist=(11+i*3)*d;
          crystal(cos(a)*dist,sin(a)*dist,a+1.3+p*2,14*k*fade+4,3.7*k);
        }
      } else if (f.ty==='fire') {
        for (let i=-1; i<=1; i++) plume(i*11*d,5-12*d,6*k*fade,(19+5*cos(i*3))*k,7*sin(i+p*5));
      } else {
        for (let i=0; i<3; i++) {
          const a=f.a+i*2.1;
          discharge(0,0,cos(a)*28*k,sin(a)*28*k,f.x+i,p,true);
        }
      }
      if (f.ty!=='dark'||f.crit) gleam(0,0,14*k*fade,10*k*fade,'#ffffff');
    }
    g.restore();
  }

  function projectile(s,t) {
    const ty=s.ty, still=calm(), wave=still?0:sin(t*19+s.vx);
    g.save(); g.translate(s.x,s.y); g.rotate(Math.atan2(s.vy,s.vx));
    bloom(-4,0,30,21,colors[ty],.86);
    if (ty==='fire') {
      g.rotate(-PI/2);
      plume(0,7,10,still?21:49,6*wave);
      if (!still) {
        flame(-4,0,6,31+wave*5,-4,'#ffcb32');
        gleam(4,-28+wave*5,2.1,6,'#ffca42');
        gleam(-7,-34-wave*5,1.8,4,'#ff8922');
      }
      g.fillStyle='#fffcc0'; circ(g,0,1,5.4);
    } else if (ty==='ice') {
      if (!still) {
        facet('#7feaff80',0,-3,-41-wave*6,0,0,3);
        gleam(-21,wave*4,5,2.1,'#d2ffff');
      }
      crystal(-12,0,PI/2,23,5);
      if (s.k==='arrow') {
        facet('#dcffff',1,0,-11,-7,-7,-1);
        facet('#7beeff',1,0,-11,7,-7,1);
      }
    } else if (ty==='dark') {
      if (!still) for (const side of [-1,1]) {
        g.beginPath(); g.moveTo(0,6*side);
        g.bezierCurveTo(-18,12*side,-26,-10*side+wave*4,-48,wave*6);
        g.quadraticCurveTo(-25,3*side+wave*6,-2,0);
        g.fillStyle=side===1?'#ce78ff':'#7544ef'; g.fill();
      }
      g.fillStyle='#13032b'; circ(g,0,0,7);
      const a=still?0:t*7;
      arc(7,a,a+4.8,2.3,'#f5afff');
      arc(9,a+2,a+5,1.4,'#ab6cff');
      gleam(1,-1,2.4,4,'#ffcaff');
    } else if (ty==='holy') {
      gleam(0,0,13,8,'#fffffa');
      facet('#fff2a3b0',0,3,-34,0,0,-3);
    } else {
      discharge(-34,0,0,0,s.vx,still?0:phase(t*5)*.5,true);
      gleam(0,0,10,6,'#ffffdb');
    }
    g.restore();
  }
  function dash(f,p) {
    const len=Math.hypot(f.x2-f.x,f.y2-f.y), a=1-p, dark=f.ty==='dark';
    if (len<1) return;
    g.save(); g.translate(f.x,f.y); g.rotate(Math.atan2(f.y2-f.y,f.x2-f.x));
    g.globalAlpha*=a;
    bloom(len*.5,0,len*.7,26,colors[f.ty],.64);
    if (dark) {
      for (const side of [-1,1]) {
        g.save(); g.scale(1,side);
        g.beginPath(); g.moveTo(0,0);
        g.bezierCurveTo(len*.28,52*a,len*.68,-42*a,len,0);
        g.bezierCurveTo(len*.68,-8*a,len*.28,14*a,0,0);
        g.fillStyle='#210742'; g.fill();
        g.bezierCurveTo(len*.28,46*a,len*.68,-33*a,len,0);
        g.fillStyle=side===1?'#de96ff':'#9451ff'; g.fill('evenodd');
        g.restore();
      }
      if (!calm()) for (let i=1; i<=10; i++) {
        const x=len*i/11, y=(13+17*p)*sin(i*4.6);
        facet(i%2?'#f1c3ff':'#9653ff',x,y-3,x-14,y+5,x-4,y-4);
      }
    } else {
      discharge(0,0,len,0,f.x,p);
      gleam(len,0,16,26,'#fff7bb');
    }
    g.restore();
  }
  return { has, burst, bolt, field, zone, hit, projectile, dash, status, plume, affinity, ward, broken, physicalHit };
}

const ElementFx = createElementFx(g);
