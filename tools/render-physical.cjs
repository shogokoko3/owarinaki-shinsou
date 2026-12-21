'use strict';
// node tools/render-physical.cjs (playwright-core + Chrome)
// 戦闘時のピクセル単位の計算を避けるため、発光、岩肌、粉塵の素材を一枚に焼く。
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright-core');

function paint(){
  const {sin,cos,PI,abs,min,max,pow,exp,sqrt,hypot,atan2,floor}=Math,TAU=2*PI;
  const size=1536, sheet=document.createElement('canvas');
  sheet.width=sheet.height=size;
  const ctx=sheet.getContext('2d'),image=ctx.createImageData(size,size),pixels=image.data;
  let seed=7129163;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const grid=Float32Array.from({length:65536},rand),sat=x=>min(1,max(0,x)),sq=x=>x*x;
  const mix=(a,b,t)=>a+(b-a)*t,curve=x=>x*x*(3-2*x),step=(a,b,x)=>curve(sat((x-a)/(b-a)));
  function noise(x,y){
    const i=floor(x),j=floor(y),u=curve(x-i),v=curve(y-j);
    const a=(j&255)<<8,b=((j+1)&255)<<8,l=i&255,r=(i+1)&255;
    return mix(mix(grid[a+l],grid[a+r],u),mix(grid[b+l],grid[b+r],u),v);
  }
  const fb=(x,y)=>.5*noise(x,y)+.27*noise(2.1*x+14,2*y)+.14*noise(4.2*x,4*y+35)+.06*noise(8.1*x,8.4*y)+.03*noise(17*x,17*y);
  function tile(left,top,w,h,fn){
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const rgba=fn((i+.5)/w,(j+.5)/h);
      if(!rgba)continue;
      const k=((j+top)*size+left+i)*4;
      const [r,g,b,a=1]=rgba;
      pixels[k]=r;pixels[k+1]=g;pixels[k+2]=b;pixels[k+3]=255*a;
    }
  }
  // 光量に応じて陰色→中間色→白熱部へ。加算合成用に透明度を分離する。
  function light(x,hue){
    x=max(x,0);
    const [r,g,b]=hue.map(c=>1-exp(-x*(c+.085*x)));
    const a=max(r,g,b);
    if(a<.004)return;
    return [255*r/a,255*g/a,255*b/a,a];
  }
  const silver=[.112,.5,1.36],jade=[.085,1,.59],sun=[1.22,.47,.06];
  // 弧の接線方向へ繊維を伸ばし、内側の残光を乱流でちぎる。
  tile(0,0,768,768,(u,v)=>{
    const x=u*2-1,y=v*2-1,a=atan2(y,x),r=hypot(x,y);
    const s=(a+2.77)/5.26;
    if(s<=0||s>=1||r>1)return;
    const taper=pow(sin(s*PI),.72),head=exp(-sq((s-.73)*6));
    const d=.766+.055*sin(a-.48)+.015*sin(3*a)-r;
    const w=.205*taper*(.46+.96*s),q=d/w;
    const warp=fb(7*s,7*q+3),strand=fb(13*s+4,23*q+warp*2.6+sin(s*14)*.75);
    const inner=step(-.06,.06,q)*step(1.27,.08,q+.5*(warp-.5));
    const edge=exp(-abs(d)*165)*(2.2+head*2.1);
    const body=pow(strand*1.65,3)*inner*(.47+head*.83);
    const fire=exp(-abs(d)*17)*(.38+head*.6)*(.3+warp);
    let whisk=0;
    for(let i=0;i<7;i++){
      const z=d-(.011+i*.020)*sin(3*s+i*.6)+.015*sin(10*s+i*3);
      whisk+=exp(-abs(z)*460)*sq(noise(16*s,i+5))*(i<3?2:.74);
    }
    const alpha=taper*step(1,.89,r)*step(0,.08,s)*step(1,.97,s);
    return light((edge+body+fire+whisk)*alpha,silver);
  });

  // 破砕された床。歪めたボロノイ境界から谷を掘り、段差を法線で照らす。
  const sites=[[0,0]];
  for(let j=0;j<5;j++){
    const count=[7,13,20,27,32][j];
    for(let i=0;i<count;i++){
      const a=(i+rand()*.66)*TAU/count,r=(j+1)*.197+(rand()-.5)*.126;
      sites.push([r*cos(a),r*sin(a)]);
    }
  }
  const heights=new Float32Array(768*768),veins=new Float32Array(768*768),shade=new Float32Array(768*768);
  for(let i=0;i<heights.length;i++){
    const u=(i%768+.5)/384-1,v=(floor(i/768)+.5)/384-1;
    const x=u+.125*(fb(u*9,v*9)-.5)+.019*(noise(84*u,84*v)-.5);
    const y=v+.125*(fb(u*9+20,v*9)-.5)+.019*(noise(84*u,84*v+23)-.5);
    let l=10,r=10,cell=0;
    for(let j=0;j<sites.length;j++){
      const d=sq(x-sites[j][0])+sq(y-sites[j][1]);
      if(d<l){r=l;l=d;cell=j;}else if(d<r)r=d;
    }
    const gap=sqrt(r)-sqrt(l),d=hypot(x,y),grain=fb(x*36,y*36);
    const fault=step(.004,.055,gap);
    const rock=.10*noise(cell,80)+.08*grain+.035*noise(x*117,y*117);
    heights[i]=rock*.34+fault*(.06+.55*rock)+.08*step(.19,.48,d);
    veins[i]=gap*(.69+grain);
    shade[i]=grain;
  }
  tile(768,0,768,768,(u,v)=>{
    const x=2*u-1,y=2*v-1,r=hypot(x,y),k=floor(u*768)+floor(v*768)*768;
    if(r>.98)return;
    const g=shade[k],m=fb(8*x+9,8*y);
    const a=step(.91,.31,r+.36*(m-.52));
    const rim=step(0,.1,veins[k]);
    const normal=(heights[k]-heights[k-1])*.7+heights[k]-heights[k-768];
    const value=11+rim*(10+35*g)+normal*550;
    const heat=(.85+1.1*m)*step(.92,.16,r+(.48-g)*.3);
    const lava=(exp(-veins[k]*138)*3+exp(-veins[k]*29)*.92)*heat+1.8*exp(-sq(r*4));
    return [value*1.09+lava*309,value*.95+pow(lava,1.6)*90,value*.98+pow(lava,2)*16,min(.97,a*.9+lava*.9)*step(.98,.83,r)];
  });

  // 星穿ちの先端と、空気を巻き込む螺旋状の尾。
  tile(0,768,1024,256,(x,v)=>{
    const y=v*2-1,d=.92-x;
    const z=abs(y),tip=exp(-sq(d*22)-sq(z*6));
    const cut=abs(z-d*1.64),ridge=step(-.003,.019,d)*step(.244,.04,d);
    const edge=exp(-cut*55)*ridge, face=step(.024,0,cut-.095)*ridge;
    const core=exp(-z*13)*step(-.01,.013,d)*step(.9,0,d);
    const tails=fb(x*6,(y+sin(x*8)*.054)*21);
    return light((edge*5+face*(1+noise(x*8,z*5)*1.5)+core*5+tip*1.8+tails*core*2)*step(0,.13,x),[.19,1.1,.52]);
  });
  tile(0,1024,1024,256,(x,v)=>{
    const y=v*2-1,w=sin(x*PI),amp=.56*pow(w,.7);
    let lightness=0;
    for(let i=0;i<6;i++){
      const arc=amp*sin(x*13.5+i*2.87+x*x*4.3)*(.95-.076*i);
      lightness+=exp(-abs(y-arc)*(i<2?49:15))*(i<2?1.1:.37)*(.2+noise(x*10,i));
    }
    const fibers=fb(x*11+16,57*y+sin(x*16)*2.1);
    const z=abs(y);
    lightness+=exp(-z*52)*3.4+exp(-z*6.6)*(.18+pow(fibers,3)*5);
    return light(lightness*step(0,.08,x)*step(1,.84,x)*step(.96,.61,z),jade);
  });
  // 交差する斬撃と、一瞬だけ長く走る金の残光。
  tile(0,1280,1024,256,(x,v)=>{
    const y=abs(2*v-1),d=abs(2*x-1),f=fb(4*x,36*y);
    const beam=exp(-y*63)*4+exp(-y*10)*(.3+pow(f,3)*4);
    return light((beam*pow(1-d,1.32)+2.6*exp(-d*14-y*4))*step(1,.72,y),sun);
  });
  tile(1024,768,512,512,(u,v)=>{
    const x=u*2-1,y=v*2-1,r=hypot(x,y),a=atan2(y,x);
    const k=fb(x*8,y*8),d=.765-r+.155*(k-.52);
    const mist=fb(19*cos(a),19*sin(a)+d*42);
    const rim=exp(-abs(d)*70)*1.83+exp(-abs(d)*13)*.64;
    const ash=step(-.05,.03,d)*step(.3,.01,d)*pow(mist,2.5)*4;
    return light((rim+ash)*(.08+pow(k,3)*4.3)*step(.99,.88,r),sun);
  });
  tile(1024,1280,256,256,(u,v)=>{
    const x=2*u-1,y=2*v-1,r=hypot(x,y);
    const f=fb(x*4+38,y*4),q=fb(x*9+f*3,y*9+2);
    const edge=step(.93,.1,r+(f-.5)*.57);
    const value=35+168*q+56*y+28*(noise(x*57,y*57)-.5);
    return [value*1.04,value*.83,value*.64,step(0,.48,(q-.25)*edge)*step(1,.83,r)];
  });
  for(let i=0;i<4;i++){
    const normals=Array.from({length:7},(_,j)=>{
      const angle=(j+rand()*.54)*TAU/7;
      return [cos(angle),sin(angle),.5+rand()*.37];
    });
    tile(1280+i%2*128,1280+floor(i/2)*128,128,128,(u,v)=>{
      const x=2*u-1,y=2*v-1,k=fb(x*9+i,y*9);
      let wall=8,relief=0;
      for(const [a,b,r] of normals){
        const d=r-x*a-y*b+.07*(k-.5);
        if(d<wall){wall=d;relief=max(0,.6*a-.8*b);}
      }
      if(wall<0)return;
      const rough=noise(x*37,y*37),t=step(.18,.15,wall);
      const value=19+42*k+15*(rough-.5)+t*(relief*98-24);
      const lava=exp(-wall*25)*(1-relief)*(.46+k);
      return [value+278*lava,value*.89+118*lava,value*.92+29*lava,step(0,.012,wall)];
    });
  }
  ctx.putImageData(image,0,0);
  return sheet.toDataURL('image/webp',.94);
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    const page=await browser.newPage();
    const url=await page.evaluate(paint);
    if(!url.startsWith('data:image/webp;base64,'))throw new Error('WebP unavailable');
    const bytes=Buffer.from(url.split(',')[1],'base64');
    fs.writeFileSync(path.join(__dirname,'../art/impact-forge.webp'),bytes);
    console.log('impact-forge.webp',bytes.length);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
