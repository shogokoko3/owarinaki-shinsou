'use strict';
// 各点は正方形の街の絵に対する足元の位置（%）。北の階段→広場を一周→南の商店街→橋。
// 橋や階段は片側に寄せすぎず、噴水の縁・花壇・船着き場の外を通る。
const Townsfolk = (() => {
  const roads = [
    [0,1,2,3,4,5,6,7,8,9,2], [6,10,11,12,13,14,15], [11,16,17,18,19],
    [12,20,21,16], [20,22,21], [22,23]
  ];
  const maps = {
    square: {
      points: [
        [51,35],[52,41],[49,47],[42,52],[39,57],[44,61],[50,63],[56,61],[61,57],[58,52],
        [51,69],[50,75],[43,79],[36,81],[29,81],[22,80],[57,79],[64,81],[71,81],[78,80],
        [46,83],[54,83],[50,88],[49,95],
        [34,53],[26,51],[19,50],[66,52],[74,50],[82,47]
      ],
      lanes: [[3,24,25,26],[9,27,28,29]],
      starts: [24,13,17,27,1,4,22,15,8,19], locals: [0,1,2,3,4,6]
    },
    harbor: {
      // 海を挟んだ灯台からは両岸の石橋を通り、鍛冶屋の前で合流する。
      points: [
        [50,27],[40,26.5],[32,27],[24,30],[18,34],[16,39],[20,46],[20,51],[26,55],[35,59],[43,61],
        [50,59],[57,61],[65,59],[74,55],[79,51],[79,46],[83,39],[80,34],[75,30],[67,27],[59,26],
        [50,87],[50,94],[50,64],[50,70],[50,76],[43,76],[36,76],[30,77],[24,76],
        [57,76],[64,77],[72,78],[81,78],[44,80],[56,80],[50,82],[50,55]
      ],
      roads: [[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,0],
        [38,11,24,25,26],[10,24,12],[30,29,28,27,26,31,32,33,34],[27,35,37,36,31],[35,36],[37,22,23]],
      starts: [1,29,33,11,6,16,22,25,19], locals: [5,2,6,0]
    },
    fortress: {
      points: [
        [50,36],[49,42],[51,47],[44,48],[39,54],[43,59],[50,61],[57,59],[61,54],[57,48],
        [49,67],[51,73],[44,74],[37,75],[31,74],[24,73],[58,74],[65,75],[72,76],[79,75],
        [46,80],[54,80],[50,85],[51,92]
      ], locals: [7,8,1,10]
    },
    palace: {
      points: [
        [50,34],[51,40],[49,46],[42,47],[36,53],[42,59],[50,61],[58,59],[64,53],[57,47],
        [49,67],[51,74],[44,78],[37,80],[30,81],[23,81],[58,78],[65,80],[72,81],[79,81],
        [46,84],[54,84],[50,89],[49,95]
      ], locals: [9,10,3,6]
    },
    legend: {
      points: [
        [50,35],[49,42],[51,49],[46,54],[41,60],[44,65],[50,67],[56,65],[59,60],[56,54],
        [51,72.5],[49,78],[42,77],[36,77],[29,77],[22,75],[56,77],[63,77],[70,75],[77,72],
        [45,82],[54,82],[50,87],[51,93]
      ], starts: [1,13,17,4,8,22,15,10,19], locals: [11,5,10,3,8]
    }
  };
  const sheets=['town-market','town-quay','town-lane'];
  const height=y=>5.25+y*.034;
  const lanterns=[2,5,11]; // 夜回り、港の案内人、旅人
  const cloakEdges=[0,256,490,740,990,1272,1536];
  class Street {
    constructor(key,random=Math.random) {
      const map=maps[key];
      this.random=random;
      this.points=map.points;
      this.starts=map.starts||[1,12,16,4,8,22,15,10,19];
      this.links=this.points.map(()=>[]);
      for(const way of (map.roads||roads).concat(map.lanes||[])){
        for(let i=1;i<way.length;i++){
          const a=way[i-1],b=way[i];
          this.links[a].push(b);
          this.links[b].push(a);
        }
      }
      // 店の入口や橋の先は、同じ路地に何人も入って詰まらないようにする。
      this.alleys=[];
      this.links.forEach((exits,end)=>{
        if(exits.length!==1)return;
        const lane=[end];
        let node=exits[0];
        while(this.links[node].length===2){
          const next=this.links[node].find(n=>n!==lane[lane.length-1]);
          lane.push(node);
          node=next;
        }
        this.alleys.push(lane);
      });
      // 普段着は12種類から重複なし。後半の通行人のうち2人だけを地区の職人などにする。
      this.common=Array.from({length:12},(_,i)=>i);
      this.locals=map.locals.slice();
      this.people=[];
    }
    take(pool) {
      return pool.splice(Math.floor(this.random()*pool.length),1)[0];
    }
    // 先を歩く人が区間の8割ほど進むと、後続が出発できる。
    free(node) {
      return this.people.every(p=>p.to!==node && (p.at!==node || (p.to!==null && p.t>.78)));
    }
    populate(levels,max) {
      const open=levels.filter(n=>n>0).length;
      const improvements=levels.reduce((sum,n)=>sum+n,0)-open;
      const extra=Math.floor(improvements*(this.starts.length-levels.length)/(levels.length*(max-1)));
      // 改修時は新しい人だけが合流する。出発点に先客がいれば近くの空いた道から入る。
      this.starts.forEach((start,i)=>{
        if(i<levels.length ? !levels[i] : i>=levels.length+extra)return;
        if(this.people.some(p=>p.slot===i))return;
        const [sx,sy]=this.points[start];
        const dist=n=>Math.hypot(this.points[n][0]-sx,this.points[n][1]-sy);
        const at=this.free(start)?start:this.points.map((_,n)=>n).filter(n=>this.free(n)).sort((a,b)=>dist(a)-dist(b))[0];
        const [x,y]=this.points[at];
        const local=i===this.starts.length-3||i===this.starts.length-1;
        // 最初の3人には必ず1人、夜道を照らす人を含める。
        let id;
        if(this.people.length===2 && lanterns.every(n=>this.common.includes(n))){
          id=lanterns[Math.floor(this.random()*lanterns.length)];
          this.common.splice(this.common.indexOf(id),1);
        }else id=this.take(local?this.locals:this.common);
        this.people.push({slot:i,local,id,at,x,y,to:null,prev:null,left:x>50,back:false,
          wait:this.random()*1.35,pace:3.5+this.random()*1.9,stride:this.random(),age:0});
      });
    }
    depart(p) {
      // 交差点では進路を予約。進路が空くのを待ち、必要な時だけ引き返す。
      const exits=this.links[p.at].filter(n=>this.free(n) && this.alleys.every(lane=>
        !lane.includes(n)||lane.includes(p.at)||lane.every(k=>this.free(k))));
      let choices=exits.filter(n=>n!==p.prev);
      if(!choices.length){
        if(!exits.length || (this.links[p.at].length>1 && !p.yielded)){
          p.wait=.38+this.random()*.75;
          p.yielded=true;
          return;
        }
        choices=[p.prev];
      }
      p.yielded=false;
      const [x,y]=this.points[p.at];
      // 横向きの絵だけの職人たちは、分岐では店沿いの道を優先する。
      if(p.local){
        const along=choices.filter(n=>Math.abs(this.points[n][0]-x)>Math.abs(this.points[n][1]-y));
        if(along.length)choices=along;
      }
      p.to=choices[Math.floor(this.random()*choices.length)];
      const [tx,ty]=this.points[p.to];
      p.dx=tx-x;p.dy=ty-y;
      p.length=Math.hypot(p.dx,p.dy);
      p.bend=(this.random()-.5)*1.1;
      p.t=0;
      if(Math.abs(p.dx)>2)p.left=p.dx<0;
      p.back=p.dy<-Math.abs(p.dx)*.7;
    }
    step(dt) {
      const ease=1-Math.exp(-dt*9);
      for(const p of this.people){
        p.age+=dt;
        if(p.to===null){
          p.wait-=dt;
          if(p.wait<=0)this.depart(p);
          if(p.to===null){
            // 止まり際は足元を目的地に寄せる。店に着いたら陳列棚の方を見る。
            const [x,y]=this.points[p.at];
            p.x+=(x-p.x)*ease;
            p.y+=(y-p.y)*ease;
            if(this.links[p.at].length===1 && p.at!==23 && p.prev!==null && p.wait<1.2)p.back=true;
            continue;
          }
        }
        const [x,y]=this.points[p.at];
        const speed=p.pace*height(p.y)/7;
        p.t=Math.min(1,p.t+speed*dt/p.length);
        const bend=p.bend*Math.sin(Math.PI*p.t)/p.length;
        // 目標をわずかに遅れて追うことで、発進・停止と角を曲がる動きを滑らかにする。
        const dx=(x+p.dx*p.t-p.dy*bend-p.x)*ease;
        const dy=(y+p.dy*p.t+p.dx*bend-p.y)*ease;
        p.x+=dx;p.y+=dy;
        p.stride=(p.stride+Math.hypot(dx,dy)/(height(p.y)*.68))%1;
        if(p.t<1)continue;
        p.prev=p.at;p.at=p.to;p.to=null;
        if(this.links[p.at].length===1)p.wait=1.35+this.random()*2.0;
        else if(this.links[p.at].length===2 && this.random()<.13)p.wait=.7+this.random()*1.5;
        else this.depart(p);
      }
    }
  }

  let street,elapsed=0,settled=false;
  function populate(levels,max) {
    if(!street)return;
    street.populate(levels,max);
    settled=false;
    paint(Art.reduced.matches);
  }
  function visit(key) {
    street=new Street(key);
    elapsed=0;
  }
  function paint(calm) {
    const canvas=$('townWalkers'),ctx=canvas.getContext('2d');
    if(!ctx)return;
    const unit=canvas.width/100;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    settled=calm;
    // 足元の奥行き順に描画。歩幅でコマを進め、止まった時の足踏みを防ぐ。
    for(const p of street.people.slice().sort((a,b)=>a.y-b.y)){
      const img=Art.sheet(p.local?'town-walkers':sheets[Math.floor(p.id/4)]);
      if(!img){settled=false;continue;}
      const walk=!calm&&p.to!==null;
      const phase=walk?Math.floor(p.stride*4):0;
      const row=p.local?Math.floor(p.id/3):p.id%4;
      const col=p.local?p.id%3*2+(phase>>1):(p.back?3:0)+[0,1,0,2][phase];
      const w=img.naturalWidth/6,h=img.naturalHeight/4,size=height(p.y)*unit;
      ctx.save();
      ctx.globalAlpha=calm?1:Math.min(1,p.age*2.5);
      ctx.translate(p.x*unit,p.y*unit);
      if(p.local?p.id===4:lanterns.includes(p.id)){
        // 提灯を持つ人の足元だけに淡い光が落ちる。
        ctx.save();
        ctx.scale(1,.44);
        const spill=ctx.createRadialGradient(0,0,0,0,0,size*.76);
        spill.addColorStop(0,'rgba(255,191,89,.52)');
        spill.addColorStop(1,'rgba(255,145,44,0)');
        ctx.fillStyle=spill;
        ctx.fillRect(-size,-size,2*size,2*size);
        ctx.restore();
      }
      ctx.fillStyle='rgba(9,6,20,.49)';
      ctx.beginPath();ctx.ellipse(0,0,size*.29,size*.08,0,0,Math.PI*2);ctx.fill();
      if(p.left)ctx.scale(-1,1);
      const lift=walk ? .026*Math.sin(p.stride*2*Math.PI)**2 : 0;
      const center=p.local ? .50 : p.back ? .48 : .55;
      // 職人の最下段は騎士のマントが左へなびく。隣の人物を拾わない余白で区切る。
      const edges=p.local && row===3 ? cloakEdges : null;
      const start=edges?edges[col]:col*w;
      const width=edges?edges[col+1]-start:w;
      ctx.drawImage(img,start,row*h,width,h,-size*center*width/w,-size*(.96+lift),size*width/w,size);
      ctx.restore();
    }
  }
  function tick(dt) {
    if(!street||!street.people.length)return;
    const calm=Art.reduced.matches;
    if(calm&&settled)return;
    elapsed+=dt;
    if(elapsed<1/30)return;
    if(!calm)street.step(elapsed);
    elapsed=0;
    paint(calm);
  }
  return {visit,populate,tick,Street};
})();
