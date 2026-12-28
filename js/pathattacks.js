'use strict';
// 進化の通常攻撃。発動後の効果は戦闘時間で進み、ウェーブをまたがない。
const PathAttacks = (() => {
  const state = () => S.path ||= { effects:[], timers:[], seals:[], links:[], nextLink:0 };
  const power = () => W().dmg * (P.evoS>=5 ? 1.1 : P.evoS>=2 ? 1.05 : 1);
  const reach = () => P.evoS>=4 ? 1.12 : 1;
  const size = () => areaM()*reach();
  const advanced = () => P.evoS>=3;
  // W105の守護者3体で検証した、最終進化時の対ボス倍率。序盤は段階に応じて緩やかに適用。
  const bossRates = {
    kensei:1, hakai:1.20, maken:.86, seirei:1.09, shiryou:.90, raiyrei:.91,
    sogeki:.78, hyouka:1.36, arashi:1.08, entei:1, raitei:.83, hyoushou:1.52,
    seija:.97, jousai:1, kurokishi:1.10, shokei:1.15, yoru:1, shinobi:.91,
    kengou:.86, raijin:.64, shura:1.31, bakuha:.78, touki:1.29, ougon:.84,
  };
  // 無限編W25・仲間進化後の守護者戦にだけ適用。通常のボスや道中には影響しない。
  const guardianRates = {
    kensei:.91,hakai:1.09,maken:1,seirei:.90,shiryou:.97,raiyrei:.79,
    sogeki:.94,hyouka:1.09,arashi:.92,entei:1.06,raitei:.88,hyoushou:1.06,
    seija:1.22,jousai:1.6,kurokishi:1.22,shokei:.68,yoru:.91,shinobi:1,
    kengou:.95,raijin:.93,shura:1.12,bakuha:1.17,touki:1.07,ougon:1.18,
  };
  const bossFactor = (id,stage,guardian) => {
    const rate=(bossRates[id]??1)*(guardian?(guardianRates[id]??1):1);
    return 1+(rate-1)*stage/EVO_MAX*(guardian?1:.55);
  };
  function effect(kind,x,y,dur,props={}) {
    const a=state().effects;
    if (a.length<72) a.push({kind,x,y,t:0,dur,peak:P.evoS===EVO_MAX,...props});
  }
  // 追撃は種類と引数で予約。中断しても発生時刻、標的、命中済み集合を維持する。
  function later(delay,kind,...args) { state().timers.push({at:S.t+delay,kind,args}); }
  const delayed={
    crescent(x,y,dx,dy,R,d,distance,width,hit,i) {
      const end=distance*i/8, start=end-distance/8;
      for(const e of S.enemies) {
        if(e.dead || hit.has(e)) continue;
        const u=(e.x-x)*dx+(e.y-y)*dy, v=Math.abs((e.x-x)*dy-(e.y-y)*dx);
        if(v>width+e.r || u<start-e.r || u>end+e.r)continue;
        hit.add(e);strike(e,d*(advanced() && u>R ? .62 : .32),'slash');
      }
    },
    stone(x,y,dx,dy,R,d,a,i) {
      const X=x+dx*R*.48*i,Y=y+dy*R*.48*i, large=i===4 && advanced();
      const r=R*(large ? .74 : .42);
      effect('stone',X,Y,.45,{r,a});
      around(X,Y,r,e=>strike(e,d*(large ? .62 : .36),'blunt'));
    },
    embers(x,y,R,d,a,half,i) {
      around(x,y,R+12,e=>{
        if (angDiff(Math.atan2(e.y-y,e.x-x),a)<half && Math.hypot(e.x-x,e.y-y)>=R*.55-e.r)
          strike(e,d*(advanced() && i===4 ? .33 : .11),'fire');
      });
    },
    hand(t,d) {
      strike(t,d*.54,'dark');
    },
    sun(x,y,r,d,ty) {
      explodeAt(x,y,r*1.32,d,ty,{kb:30,visual:'fire'});
      explodeAt(x,y,r*(advanced()? .66:.38),d*(advanced()? .48:.25),'fire',{kb:0});
    },
    chains(x,y,r,d,ty) {
      explodeAt(x,y,r,d,ty,{kb:220,fx:'slam'});
      explodeAt(x,y,r*.87,d*.55,'dark',{kb:0});
    },
    cross(x,y,r,d) {
      explodeAt(x,y,r*.58,d*.33,'holy',{kb:0});
    },
    block(x,y,X,Y,r,a,d) {
      const q=state();
      let count=0;
      S.eshots=S.eshots.filter(b=>{
        if(!b.ordinary || d2(X,Y,b.x,b.y)>(r*1.75)**2 || angDiff(a,Math.atan2(b.y-Y,b.x-X))>1.12)return true;
        count++;effect('shieldHit',b.x,b.y,.2,{a});return false;
      });
      if(count && advanced() && !q.returned){
        q.returned=true;
        S.zones.push({k:'ring',x,y,r:0,R:r*1.7,life:.25,dmg:d*.45,ty:'blunt',hit:new Set()});
      }
    },
    follow(R,hit,a,n) {
      if(!n)n=advanced()?2:1;
      const e=weakest(R*1.45,hit);
      if(!e)return;
      hit.add(e);
      effect('execution',e.x,e.y,.2,{a});
      knifeStrike(e,.84);
      if(e.dead && n>1)later(.075,'follow',R,hit,a,n-1);
    },
    shadow(t,x,y,R,d) {
      const victim=t.dead?nearest(x,y,R):t;
      if(!victim || d2(victim.x,victim.y,x,y)>(R+victim.r)**2)return;
      strike(victim,d*.72,'dark');
      if(advanced()){
        const other=nearest(x,y,R,new Set([victim]));
        if(other)strike(other,d*.5,'dark');
      }
    },
    fuse(e,R,d) {
      e.fuse=false;
      explodeAt(e.x,e.y,R*.63,d*.42,'fire',{kb:0});
      if(advanced()){
        const other=nearest(e.x,e.y,R*1.35,new Set([e]));
        if(other){
          effect('cinder',e.x,e.y,.2,{X:other.x,Y:other.y});
          strike(other,d*.24,'fire');
        }
      }
    },
    cut(struck,d) {
      for(const e of struck)strike(e,d*(advanced()? .56:.36),'slash');
    },
    wire(x,y,X,Y,w,hit,d) {
      along(x,y,X,Y,w,e=>{if(!hit.has(e)){hit.add(e);strike(e,d*.65,'thunder');}});
    },
    bomb(X,Y,r,d) {
      explodeAt(X,Y,r*.55,d*.23,'fire',{kb:20});
    }
  };
  function around(x,y,r,fn) {
    for(const e of S.enemies) if(!e.dead && d2(x,y,e.x,e.y)<(r+e.r)**2) fn(e);
  }
  function along(x,y,X,Y,r,fn) {
    for(const e of S.enemies) if(!e.dead && segDist(x,y,X,Y,e.x,e.y)<r+e.r) fn(e);
  }
  function strike(e,d,ty) {
    if (!e.dead) hitEnemy(e,d,ty,{kb:0});
  }
  function pull(e,x,y) {
    if(e.boss) return;
    const dx=x-e.x,dy=y-e.y,dist=Math.hypot(dx,dy)||1;
    const speed=Math.min(850,dist*10)*e.kbRes;
    e.kx=dx/dist*speed; e.ky=dy/dist*speed;
  }
  function tick(dt) {
    const q=state();
    if (P.evo.id==='raiyrei' && !S.breakT) links(q);
    if (!q.timers.length && !q.effects.length) return;
    // 新しい予約が発生しても同じフレームで再帰的に実行しない。
    if(q.timers.length){
      const pending=q.timers; q.timers=[];
      for (const task of pending) {
        if (S.breakT>0 || S.mode!=='play') break;
        if(task.at<=S.t) delayed[task.kind](...task.args); else q.timers.push(task);
      }
    }
    for(const f of q.effects) f.t+=dt;
    q.effects=q.effects.filter(f=>f.t<f.dur);
  }
  function cleave(a,R,half) {
    const {x,y}=P,d=power(),dx=Math.cos(a),dy=Math.sin(a);
    if(P.evo.id==='kensei'){
      const distance=R*2.4, width=R*.48;
      effect('crescent',x,y,.36,{a,distance,width});
      const hit=new Set();
      for(let i=1;i<=8;i++) later(i*.04,'crescent',x,y,dx,dy,R,d,distance,width,hit,i);
    } else if(P.evo.id==='hakai'){
      for(let i=1;i<=4;i++) later(i*.085,'stone',x,y,dx,dy,R,d,a,i);
    } else {
      effect('embers',x,y,1.25,{a,R,half});
      for(let i=1;i<=4;i++) later(i*.3,'embers',x,y,R,d,a,half,i);
    }
  }
  function spiritTarget(m,r) {
    const mark=S.path?.mark;
    if(m.temp && mark && !mark.dead && mark.markUntil>S.t && d2(mark.x,mark.y,P.x,P.y)<440**2)return mark;
    return nearest(m.x,m.y,r*(m.temp || m.big ? 1 : reach()));
  }
  function spirit(m,t) {
    const q=state(),d=power(),x=t.x,y=t.y;
    if(P.evo.id==='seirei'){
      const a=Math.atan2(P.y-y,P.x-x);
      for(const off of advanced()?[-.46,0,.46]:[0]){
        const angle=a+off;
        shoot({k:'feather',x,y,vx:Math.cos(angle)*440,vy:Math.sin(angle)*440,
          ty:'holy',dmg:d*(off===0? .38:.2),r:6,life:.58*reach(),hit:new Set([t]),pierce:1});
      }
      effect('wings',x,y,.34);
    } else if(P.evo.id==='shiryou'){
      if(t.dead)return;
      if (!q.mark || q.mark.dead || q.mark.markUntil<=S.t || t.boss || t.elite && !q.mark.boss) q.mark=t;
      if(q.mark!==t)return;
      t.markUntil=S.t+1.7;
      if((t.handAt||0)>S.t)return;
      t.handAt=S.t+.48;
      effect('hand',x,y,.44,{target:t});
      if(advanced())later(.19,'hand',t,d);
    } else if(advanced()){
      const other=S.minions.find(u=>u!==m && !u.temp && !u.big && !u.dead);
      if(other){
        effect('spark',other.x,other.y,.18,{X:x,Y:y});
        strike(t,d*.18,'thunder');
      }
    }
  }
  function links(q) {
    if(S.t<q.nextLink)return;
    q.nextLink=S.t+.24;q.links=[];
    const units=S.minions.filter(m=>!m.big&&!m.temp&&!m.dead),hit=new Set();
    for(let i=0;i<(units.length===2?1:units.length);i++){
      const a=units[i],b=units[(i+1)%units.length];
      if(a===b || d2(a.x,a.y,b.x,b.y)>420**2)continue;
      q.links.push([a,b]);
      along(a.x,a.y,b.x,b.y,7*reach(),e=>{
        if(!hit.has(e)){hit.add(e);strike(e,power()*.28,'thunder');}
      });
    }
  }
  function arrow(s,e) {
    if(s.storm && s.hit.size===1){
      effect('spark',s.x,s.y,.18,{X:e.x,Y:e.y});
      around(e.x,e.y,53*size(),u=>{ if(u!==e)strike(u,s.dmg*.35,'thunder'); });
    }
    if(s.chain){
      effect('frost',e.x,e.y,.36,{r:58*size()});
      around(e.x,e.y,58*size(),u=>{if(!u.boss)u.slow=Math.max(u.slow,1.2);});
    }
  }
  function spell(s,t) {
    const {x,y,dmg:d,boom:r}=s;
    if(s.path==='entei'){
      effect('sun',x,y,.32,{r});
      around(x,y,r*2,e=>pull(e,x,y));
      later(.26,'sun',x,y,r,d,s.ty);
      return;
    }
    explodeAt(x,y,r,d,s.ty,{visual:s.path==='raitei'?'thunder':'ice'});
    if(s.path==='raitei'){
      if(t.dead)return;
      t.charge=(t.charge||0)+1;
      if(t.charge>=3){
        t.charge=0;lightningAt(t.x,t.y);
        strike(t,d*1.15,'thunder');
        if(advanced())around(t.x,t.y,r*1.45,e=>{if(e!==t)strike(e,d*.42,'thunder');});
      }
    }else{
      const a=Math.atan2(s.vy,s.vx);
      // 冷気は槍の直撃と破片で別々に判定。破片の集中による多重ヒットを防ぐ。
      strike(t,d*.78,'ice');
      const shared=new Set([t]);
      for(let i=-2;i<=2;i++){
        const angle=a+i*.48;
        shoot({k:'splinter',x,y,vx:Math.cos(angle)*475,vy:Math.sin(angle)*475,
          dmg:d*.59,ty:'ice',r:7,life:.48*reach(),hit:shared,pierce:1});
      }
    }
  }
  function iceBloom(s,e){
    if(!advanced())return;
    effect('frost',e.x,e.y,.35,{r:40});
    around(e.x,e.y,40,u=>{if(u!==e)strike(u,s.dmg*.28,'ice');});
  }
  function hammer(a) {
    const q=state(),d=power(),r=72*size(),ty=W().dtype;
    const x=P.x+Math.cos(a)*42,y=P.y+Math.sin(a)*42;
    const slam=()=>explodeAt(x,y,r,d,ty,{kb:220,fx:'slam'});
    if(P.evo.id==='kurokishi'){
      const chains=[];
      around(x,y,r*1.9,e=>{
        pull(e,x,y);
        if(chains.length<8)chains.push(e);
        if(advanced())strike(e,d*.28,'dark');
      });
      effect('chains',x,y,.29,{chains,r});
      later(.19,'chains',x,y,r,d,ty);
    }else if(P.evo.id==='seija'){
      slam();
      const L=r*2.25,w=r*.24;
      effect('cross',x,y,.38,{L,w});
      around(x,y,L,e=>{
        if(Math.min(Math.abs(e.x-x),Math.abs(e.y-y))<w+e.r)strike(e,d*.39,'holy');
      });
      if(advanced())later(.2,'cross',x,y,r,d);
    }else{
      q.shield=!q.shield;
      if(!q.shield){slam();return;}
      const X=P.x,Y=P.y;
      effect('shield',x,y,.34,{a,r});
      explodeAt(x,y,r*1.14,d,'blunt',{kb:290,fx:'slam'});
      q.returned=false;
      delayed.block(x,y,X,Y,r,a,d);
      for(const delay of [.08,.16])later(delay,'block',x,y,X,Y,r,a,d);
    }
  }
  function weakest(r,skip) {
    let best=null,hp=Infinity;
    around(P.x,P.y,r,e=>{
      const ratio=e.hp/e.maxHp;
      if(!skip?.has(e) && (ratio<hp || ratio===hp && best && d2(P.x,P.y,e.x,e.y)<d2(P.x,P.y,best.x,best.y))){
        best=e;hp=ratio;
      }
    });
    return best;
  }
  function stab(t,hit,R) {
    const d=power(),a=P.aim;
    if(P.evo.id==='shokei'){
      effect('aim',t.x,t.y,.24,{target:t});
      if(![...hit].some(e=>e.dead))return;
      later(.06,'follow',R,hit,a);
    }else if(P.evo.id==='yoru'){
      const x=t.x+Math.cos(a)*44,y=t.y+Math.sin(a)*44;
      effect('shadow',x,y,.27,{a,target:t});
      later(.1,'shadow',t,x,y,R,d);
    }else{
      for(const e of hit){
        if(e.fuse)continue;
        e.fuse=true;
        effect('tag',e.x,e.y,.52,{target:e});
        later(.5,'fuse',e,R,d);
      }
    }
  }
  function iai(a,L,w,struck) {
    const {x,y}=P,d=power(),X=x+Math.cos(a)*L,Y=y+Math.sin(a)*L;
    if(P.evo.id==='kengou'){
      for(const e of struck)if(!e.dead)effect('cut',e.x,e.y,.31,{a,target:e,double:advanced()});
      later(.22,'cut',struck,d);
    }else if(P.evo.id==='raijin'){
      const life=advanced()?1.3:.86;
      effect('wire',x,y,life,{X,Y});
      const hit=new Set(struck);
      for(let i=1;i<=Math.floor(life/.1);i++)later(i*.1,'wire',x,y,X,Y,w,hit,d);
    }else{
      const rage=1-P.hp/P.st.maxHp, len=L*(.82+(advanced()? .4*rage:0));
      effect('oni',x,y,.34,{a,len,rage});
      const hit=new Set();
      for(const side of [-1,1]){
        const b=a+side*.56;
        along(x,y,x+len*Math.cos(b),y+len*Math.sin(b),w*1.3,e=>{
          if(!hit.has(e)){hit.add(e);strike(e,d*.78,'dark');}
        });
      }
    }
  }
  // 三点が重なった場合も辺の幅だけが有効。無限に広がる判定を作らない。
  function triangle(points,e,width) {
    let pos=false,neg=false;
    for(let i=0;i<3;i++){
      const a=points[i],b=points[(i+1)%3];
      if(segDist(a.x,a.y,b.x,b.y,e.x,e.y)<=e.r+width)return true;
      const side=(b.x-a.x)*(e.y-a.y)-(b.y-a.y)*(e.x-a.x);
      if(side>0)pos=true;else if(side<0)neg=true;
    }
    return pos!==neg;
  }
  function flask(s) {
    const q=state(),{gx:x,gy:y,dmg:d,boom:r}=s;
    if(s.path==='bakuha'){
      const count=advanced()?4:3;
      for(let i=0;i<count;i++){
        const a=i*TAU/count+S.t, X=x+Math.cos(a)*r,Y=y+Math.sin(a)*r,delay=.21+.045*i;
        effect('bomb',x,y,delay,{X,Y});
        later(delay,'bomb',X,Y,r,d);
      }
    }else if(s.path==='touki'){
      const pool=S.zones.find(z=>z.icePool && !z.dead && d2(x,y,z.x,z.y)<(z.r+r*.8)**2);
      if(pool){
        const X=(x+pool.x)/2,Y=(y+pool.y)/2;
        effect('column',X,Y,.56,{r});
        explodeAt(X,Y,r,d*1.24,'ice',{kb:25});
        if(advanced()){
          effect('frost',X,Y,.48,{r:r*1.55});
          around(X,Y,r*1.55,e=>strike(e,d*.27,'ice'));
        }
      }
    }else{
      q.seals.push({x,y});if(q.seals.length>3)q.seals.shift();
      if(q.seals.length===3){
        const pts=q.seals.slice(),width=advanced()?22:3;
        effect('triangle',x,y,.36,{pts,width});
        for(const e of S.enemies)if(!e.dead && triangle(pts,e,width))strike(e,d*.38,'holy');
      }
    }
  }
  const validTimers=tasks=>Array.isArray(tasks)&&tasks.every(t=>
    Number.isFinite(t.at)&&Object.hasOwn(delayed,t.kind)&&Array.isArray(t.args));
  return {power,reach,bossFactor,tick,cleave,spiritTarget,spirit,arrow,spell,iceBloom,hammer,weakest,stab,iai,flask,validTimers};
})();
