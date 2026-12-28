'use strict';
// 同一条件の無限編W25。実際の戦闘処理で全24進化先を同じ装備・育成率にそろえる。
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..');
const src=['data','abyss','descent','relics','core','pathattacks','treasure','town','forge','training','allies'].map(f=>fs.readFileSync(path.join(root,'js',f+'.js'),'utf8')).join('\n');
const test=fs.readFileSync(__filename,'utf8').replaceAll('\r','').split('// SIM\n').pop();
vm.runInNewContext(src+'\n'+test,{console,Math:Object.create(Math),repeat:+process.argv[2]||4,survival:process.argv.includes('--survival')});
return;
// SIM
let seed=7;
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const idle=()=>{},banner=idle,toast=idle,sfx=idle,markBag=idle,recordMonster=idle,writeSave=()=>true;
const INPUT={x:0,y:0},JOY={},KEYS=new Set(),SND={ctx:null},$=()=>({}),onDeath=()=>{S.mode='dead';};
let SAVE;
const Guild={enabled:true,equip(){},finish(){},meet(){},defeated(){}};
const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
const pairs={},all=[];
for(const c of CLASSES)for(const ev of EVOS[c.id]){
  const results=[],shares=[];
  for(let n=0;n<3*repeat;n++){
    seed=231+n;
    SAVE=Training.load({mastery:{},autoSalv:-1,keepUp:true,bestiary:{},evos:{},best:{}});
    for(const key of ['all','forge',c.id])for(const u of Training.options(key))SAVE.training[key][u.key]=Math.round(Training.cap(key,u)*.5);
    const pool=Allies.roles[c.id],team=[n%pool.length,(n+1)%pool.length];
    newRun(c.id,{practice:{team}});
    P.lv=50;P.evo=ev;P.evoI=EVOS[c.id].indexOf(ev);P.evoS=5;
    if(ev.gain&&!P.aff.includes(ev.dt))P.aff.push(ev.dt);
    buildTraits();P.weapon=makeItem('weapon',25,3,P.cls,P.cls.aff[0]);P.armor=makeItem('armor',25,3,P.cls);
    Object.assign(P.up,{atk:.55,aspd:.4,crit:.18,hp:.45,area:.25,armor:8});
    recalc();P.hp=P.st.maxHp;Allies.levelUp();
    S.endless=ev.id;S.clue={id:n%3,target:25};beginWave(25);S.enemies=[];spawnBoss();
    S.boss.x=P.x+85;S.boss.y=P.y;
    // 火力測定では死亡による打ち切りを避ける。生存確認では無敵を付与しない。
    if(!survival)P.inv=100;
    // 門の追跡者に接近しながら自動でスキルを使う。増援も通常と同じ判定。
    while(S.t<90&&S.mode==='play'&&S.boss&&!S.boss.dead){
      let dx=S.boss.x-P.x,dy=S.boss.y-P.y,r=Math.hypot(dx,dy)||1;
      INPUT.x=r>46?dx/r:0;INPUT.y=r>46?dy/r:0;
      if(P.skillT<=0)useSkill();
      update(1/30);
    }
    const sources=Object.entries(S.bySource||{}),total=sources.reduce((s,[,v])=>s+v,0);
    const allies=sources.filter(([k])=>k.startsWith('ally:')).reduce((s,[,v])=>s+v,0);
    shares.push(100*allies/total);
    if(S.boss?.dead)results.push(S.t);
    if(!Number.isFinite(shares.at(-1)))throw Error(ev.id);
    for(const slot of S.allies)pairs[slot.role.name]=1;
  }
  all.push(...results);
  console.log(c.name,ev.id,results.length+'/'+3*repeat,(median(results)||0).toFixed(2),median(shares).toFixed(1)+'%');
}
console.log('Forms',Object.keys(pairs).length,'Clears',all.length,'median',median(all));
