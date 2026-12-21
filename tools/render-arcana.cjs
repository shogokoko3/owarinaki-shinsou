'use strict';
// node tools/render-arcana.cjs (playwright-core + Chrome)
// 魔法の得意技。炎・霜・星雲の微細な流れ、彫金と雷の枝分かれをオフラインで焼く。
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright-core');
function paint(){
  const {sin,cos,PI,abs,min,max,exp,sqrt,hypot,atan2,floor}=Math,TAU=2*PI;
  const canvas=document.createElement('canvas'),size=canvas.width=canvas.height=1536;
  const c=canvas.getContext('2d');
  let seed=41357;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const grid=Float32Array.from({length:65536},rand),sat=x=>min(1,max(0,x)),sq=x=>x*x;
  const mix=(a,b,t)=>a+(b-a)*t,curve=x=>x*x*(3-2*x),step=(a,b,x)=>curve(sat((x-a)/(b-a)));
  function noise(x,y){
    const i=floor(x),j=floor(y),u=curve(x-i),v=curve(y-j);
    const a=(j&255)<<8,b=((j+1)&255)<<8,l=i&255,r=(i+1)&255;
    return mix(mix(grid[a+l],grid[a+r],u),mix(grid[b+l],grid[b+r],u),v);
  }
  const fb=(x,y)=>.5*noise(x,y)+.26*noise(2.1*x+14,2*y)+.14*noise(4.2*x,4*y+35)+.07*noise(8.1*x,8.4*y)+.03*noise(17*x,17*y);
  function tile(left,top,w,h,fn){
    const img=c.createImageData(w,h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const color=fn(2*(i+.5)/w-1,2*(j+.5)/h-1);
      if(!color)continue;
      const [r,g,b,a=1]=color,k=(j*w+i)*4;
      img.data[k]=r;img.data[k+1]=g;img.data[k+2]=b;img.data[k+3]=255*a;
    }
    c.putImageData(img,left,top);
  }
  function lit(v,r,g,b){
    if(v<.006)return;
    const f=x=>1-exp(-v*(x+v*.036)),a=f(max(r,g,b));
    return [255*f(r)/a,255*f(g)/a,255*f(b)/a,a];
  }
  const ember=v=>lit(v,1.75,.185,.005),frost=v=>lit(v,.07,.65,1.56);
  // うねる二重の花弁。輪郭の細い高温部から外側に火の粉を散らす。
  tile(0,0,512,512,(x,y)=>{
    const r=hypot(x,y),a=atan2(y,x);
    if(r>=1)return;
    const n=fb(6*x,6*y),q=fb(17*x+n*4,17*y+4*n),t=fb(39*x+q*5,39*y-q*6);
    const v=a+.46*r+.13*(n-.5),u=abs(cos(4*v)),s=abs(sin(4*v));
    const petal=(w,k)=>{
      const d=k*(.26+.64*w**2.3)-r+.21*(q-.5)+.075*(t-.5);
      const fine=fb(36*cos(v)*r,36*sin(v)*r);
      return exp(-abs(d)*41)*(1.8+t)+step(-.01,.13,d)*(.24+1.7*q**3)*(.34+w**7)
        +exp(-abs(d+.045)*89)*fine*2+exp(-abs(d)*8)*t;
    };
    return ember(step(.99,.84,r)*(petal(u,1)+.87*petal(s,.74)+1.3*exp(-r*6))*(.38+1.7*t));
  });
  tile(1088,512,192,512,(x,y)=>{
    const h=(1-y)*.5,m=fb(x*2.5,h*6),w=fb(x*4+4*m,h*3),k=fb(11*x+5*w,h*4);
    const u=abs(x+.3*sin(h*10+.7)*h+.68*(m-.52)+.23*(k-.5));
    const d=u-(.54-.59*h+.65*(w-.5)+.21*(k-.5));
    const v=exp(-abs(d)*19)*(1+.8*k)+step(.02,-.21,d)*(1.1+3.2*sq(k))*(1.82-h);
    return ember((v+.39*exp(-u*3))*step(0,.18,h)*step(1,.75,h)*step(1,.76,abs(x)));
  });
  // 凍った床の樹枝状の霜を六方向の結晶軸のまわりに成長させる。
  tile(512,0,512,512,(x,y)=>{
    const r=hypot(x,y);
    if(r>=1)return;
    const a=(atan2(y,x)+TAU+PI/6)%(PI/3)-PI/6,u=r*cos(a),v=abs(r*sin(a));
    const n=fb(13*x,13*y),q=fb(x*52+4*n,y*52-7*n);
    const line=t=>exp(-abs(t+.013*(q-.5))*160)+.4*exp(-abs(t)*27);
    let l=line(v)*2.4;
    for(const d of [.22,.43,.59,.74]){
      const len=d===.43?.31:d===.59?.24:.16;
      const t=v*.58+u-d;
      l+=line(u-d-v*.58)*step(len,0,v)*2.6+line(t)*step(.1,0,v)*.7;
    }
    const rim=exp(-abs(u-.71-.18*(n-.5))*32);
    return frost(step(.98,.72,r)*(.17+.75*sq(n)+l+rim*.91+q**6*7)*(.2+1.2*q));
  });
  // 独立した六角柱。左右で屈折と光源の反射色を変える。
  tile(1280,512,256,512,(x,y)=>{
    const h=(y+.98)/1.96,z=x+.11-.13*h;
    const cap=.28+z*.06-.095*abs(z);
    const s=h<cap?h/cap:1-.26*(h-cap),b=.82*s-abs(z);
    if(b<=0||h<0||h>1)return;
    const u=z/s+.07,ice=fb(x*12,y*10),n=fb(18*x+ice,22*y+ice*3);
    const fac=u<-.36?.96:u<.14?.34:u<.54?.16:.72;
    const k=h<cap?(u<.05?1:.51):fac;
    const cracks=exp(-abs(n-.69)*86)*step(.34,.65,h);
    const line=exp(-b*39)+exp(-abs(cap-h)*81)+exp(-abs(u-.14)*42)+exp(-abs(u+.36)*52);
    const v=k*(.57+.42*ice)+.34*cracks+.6*line+.2*sq(n)+.12*sin(h*21-z*4);
    return [18+245*v**2,67+210*v,155+121*v,step(1,.78,h)*.96];
  });
  // 巻き込まれる星雲と、手前を回る光の帯を別々に動かす。
  tile(1024,0,512,512,(x,y)=>{
    const r=hypot(x,y),a=atan2(y,x);
    if(r>1)return;
    const u=a-5.6*r+1.3*sq(r),dx=cos(u),dy=sin(u),n=fb(dx*3*r,dy*3*r);
    const q=fb(dx*8*r+2*n,dy*8*r+2*n),k=fb(dx*17*r+4*q,dy*17*r+3*n);
    const cloud=(.5+.5*cos(3*u+n*4))**3;
    const brush=fb(6*dx,36*r+n*6+3*k);
    const v=(cloud*(.21+2*q*q)+.6*k**3+1.3*exp(-abs(r-.38-n*.13)*23))*(.3+5*brush**3);
    const band=sin(u*2+q*3);
    return lit(step(.99,.69,r)*step(.07,.28,r)*v,.49+.35*band,.058,1.42);
  });
  tile(0,1024,512,512,(x,y)=>{
    const r=hypot(x,y),a=atan2(y,x);
    if(r>1)return;
    const n=fb(7*x+6*r,7*y-11*r),v=fb(7*cos(a),44*r+.84*n),q=fb(15*sin(a),103*r+1.83*n);
    const d=r-.497,edge=exp(-abs(d)*190)*5.3+exp(-abs(d-.023)*80)*2.2;
    const veil=exp(-abs(d)*9)*(.3+8*v**3+q**3)*(.96+.62*cos(a*2+.7));
    const k=(edge+veil)*step(-.035,0,d)*step(1,.77,r);
    const u=.6+.39*sin(a+1.2);
    return [5+250*(1-exp(-k*u)),1+254*(1-exp(-k*(.095+.08*k))),17+238*(1-exp(-k*1.4)),max(step(.93,.5,r),sat(k))];
  });
  tile(896,512,192,512,(x,y)=>{
    const h=(y+1)*.5,v=x/(1.1-.38*h),u=fb(v*21,y*.82);
    const band=9*exp(-abs(v)*22)+.54*exp(-abs(v)*2.6)+u**4*6+1.25*exp(-abs(abs(v)-.61)*55);
    return lit(band*step(0,.35,h)*step(1,.89,h)*step(1,.69,abs(x))*(.39+.6*h),1.42,.81,.19);
  });
  // 聖堂の薔薇窓を彫り込んだ光輪。外周の小さな菱形は四方の方角を示す。
  c.save();c.translate(256,768);
  c.lineJoin='round';
  function ring(r,width,color){
    c.beginPath();c.arc(0,0,r,0,TAU);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  c.shadowBlur=10;c.shadowColor='#ff9914';
  for(const r of [62,83,177,198,207])ring(r,r===198?5:2,'#ffe29b');
  c.shadowBlur=0;
  for(let i=0;i<12;i++){
    c.rotate(PI/6);
    for(const side of [-1,1]){
      c.beginPath();c.moveTo(52,0);c.bezierCurveTo(86,side*46,134,side*48,178,0);
      c.bezierCurveTo(148,side*12,113,side*20,91,0);
      c.strokeStyle='#fff0b2';c.lineWidth=2.9;c.stroke();
      c.beginPath();c.moveTo(180,0);c.quadraticCurveTo(165,side*43,127,side*34);
      c.strokeStyle='#ffa137';c.lineWidth=3.5;c.stroke();
    }
    for(let j=-3;j<=3;j++){
      c.save();c.rotate(j*.069);c.fillStyle='#ffda7e';c.fillRect(184,-1.3,9,2.6);c.restore();
    }
    c.beginPath();c.moveTo(176,0);c.lineTo(200,-11);c.lineTo(i%3===2?249:224,0);c.lineTo(200,11);c.closePath();
    c.fillStyle='#f9a832';c.fill();c.lineWidth=3;c.strokeStyle='#fffddd';c.stroke();
    c.fillStyle='#ffffef';c.fillRect(196,-4,8,8);
  }
  c.restore();
  // 金とアイボリーの羽根。大雨覆と風切羽を重ねて翼の輪郭を作る。
  function feather(x,y,w,h,angle){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(w,h);
    const fill=c.createLinearGradient(0,-.5,0,.5);
    for(const [v,col] of [[0,'#fff7c9'],[.38,'#fffce2'],[.56,'#ffd677'],[.85,'#b65617'],[1,'#ffed97']])fill.addColorStop(v,col);
    c.beginPath();c.moveTo(0,0);c.bezierCurveTo(.17,-.62,.53,-.03,1,-.47);
    c.bezierCurveTo(.78,.18,.34,.65,0,0);c.fillStyle=fill;c.fill();
    c.strokeStyle='#fff8d6';c.lineWidth=.012;c.stroke();
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(.61,.12,1,-.47);c.lineWidth=.018;c.stroke();
    c.restore();
  }
  c.save();c.translate(512,512);c.beginPath();c.rect(0,0,384,384);c.clip();
  c.shadowColor='#ff9d28';c.shadowBlur=14;
  for(let i=9;i>=0;i--)feather(26+i*1.7,288-i*4,414-25*i,84-i*2,-.565+i*.115);
  for(let i=6;i>=0;i--)feather(14,297,274-17*i,68,-.66+i*.158);
  for(let i=5;i>=0;i--)feather(22,298,169-13*i,48,-.82+i*.19);
  c.restore();feather(525,971,344,108,0);
  // 端点を固定し、中点を細分化して枝分かれする放電路を描く。
  function bolt(top,main){
    c.save();c.translate(512,top);
    c.beginPath();c.rect(0,0,1024,256);c.clip();
    function fork(x,y,u,v,rough,n){
      if(!n){c.lineTo(u,v);return;}
      const a=(x+u)*.5+(rand()-.5)*rough*.43,b=(y+v)*.5+(rand()-.5)*rough;
      fork(x,y,a,b,rough*.61,n-1);fork(a,b,u,v,rough*.61,n-1);
    }
    function plasma(width){
      c.lineJoin='round';c.lineCap='round';
      for(const [s,col] of [[10,'#5c6cff20'],[5,'#9f60ff44'],[2.5,'#ffa921aa'],[1.35,'#ffe882'],[.65,'#ffffff']]){
        c.strokeStyle=col;c.lineWidth=s*width;c.stroke();
      }
    }
    const nodes=[[3,128]];
    for(let i=1;i<12;i++)nodes.push([i*85+14*rand(),128+(rand()-.5)*(main?66:87)]);
    nodes.push([1021,128]);
    for(let i=1;i<nodes.length-1;i++){
      const [x,y]=nodes[i],sign=i%2?1:-1;
      c.beginPath();c.moveTo(x,y);fork(x,y,x+58+rand()*133,128+sign*(60+rand()*55),69,5);plasma(1.4);
      c.beginPath();c.moveTo(x,y);fork(x,y,...nodes[i+1],89,5);plasma(1.25);
    }
    c.beginPath();c.moveTo(...nodes[0]);
    for(let i=1;i<nodes.length;i++)fork(...nodes[i-1],...nodes[i],32,5);
    plasma(main?6:8);
    c.restore();
  }
  bolt(1024,true);bolt(1280,false);
  return canvas.toDataURL('image/webp',.86);
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    const page=await browser.newPage(),url=await page.evaluate(paint);
    if(!url.startsWith('data:image/webp;base64,'))throw Error('WebP unavailable');
    const bytes=Buffer.from(url.split(',')[1],'base64');
    fs.writeFileSync(path.join(__dirname,'../art/arcana.webp'),bytes);
    console.log('arcana.webp',bytes.length);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
