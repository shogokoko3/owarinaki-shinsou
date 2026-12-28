'use strict';
// 戦闘判定と描画を分離。重い端末では絵の更新だけを減らす。
const Voyage=(()=>{
  let low=false,deadline=0,mode='',frames=0,windowStart=0,slow=0,steady=0;
  const limited=()=>SAVE.frameMode==='eco'||(SAVE.frameMode!=='quality'&&low);
  function frame(now){
    const playing=S?.mode==='play'&&!chestWaiting();
    if(mode!==S?.mode){mode=S?.mode;deadline=now;windowStart=now;frames=0;slow=steady=0;}
    if(playing&&SAVE.frameMode!=='quality'&&SAVE.frameMode!=='eco'){
      frames++;
      const elapsed=now-windowStart;
      if(elapsed>=1500){
        const fps=frames*1000/elapsed;
        slow=fps<43?slow+1:0;
        steady=fps>55?steady+1:0;
        if((!low&&slow>=2)||(low&&steady>=8)){
          low=!low;slow=steady=0;resize();
        }
        windowStart=now;frames=0;
      }
    }
    if(now+.6<deadline)return false;
    const fps=playing?(limited()?30:60):(S?.mode==='paused'||S?.mode==='bag'?6:limited()?18:30);
    const step=1000/fps;
    deadline=now-deadline>step?now+step:deadline+step;
    return true;
  }
  const months=[
    ['白霜の誓い',9],['燈火の城塞',3],['芽吹きの森',8],['桜月の祈り',6],
    ['新緑の門',0],['月凪の灯',2],['星を渡る夜',1],['紅蓮の契り',7],
    ['月読みの書庫',10],['蝕の祭壇',11],['黄昏の王宮',4],['聖樹の夜',5]
  ];
  const goals=[['ウェーブを突破',20],['魔物を撃破',1000],['ボスを討伐',6]];
  const calendar=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,7);
  const month=key=>Number(key.slice(5))-1;
  const valid=k=>typeof k==='string'&&/^\d{4}-(0[1-9]|1[012])$/.test(k);
  const earned=(s=SAVE)=>Array.isArray(s.seasons?.earned)?s.seasons.earned.filter(valid):[];
  function mark(boss){
    if(!Guild.enabled)return;
    const key=calendar();
    const log=SAVE.seasons??={};
    if(log.key!==key){log.key=key;log.counts=[0,0,0];}
    const incoming=[1,Math.max(0,S.kills-(S.seasonKills||0)),Number(boss)];
    S.seasonKills=S.kills;
    log.counts=goals.map(([,n],i)=>Math.min(n,(Number(log.counts?.[i])||0)+incoming[i]));
    if(!earned().includes(key)&&goals.every(([,n],i)=>log.counts[i]>=n)){
      log.earned=[...earned(),key];log.newScene=key;
      S.seasonAward=key;
    }
  }
  // 端が隣の絵と混ざらないように、図鑑と共通の原画を少し内側で切り抜く。
  function scene(key){
    const i=months[month(key)][1];
    if(i<6){
      const asset=['entrance','home','town-harbor','town-fortress','town-palace','town-legend'][i];
      return '<img alt="" src="art/'+asset+'.webp">';
    }
    const tile=i-6;
    return '<svg aria-hidden="true" viewBox="'+(tile%2*768+3)+' '+(Math.round(Math.floor(tile/2)*1024/3)+3)+' 762 334" preserveAspectRatio="xMidYMid slice"><image width="1536" height="1024" href="art/profile-realms.webp"/></svg>';
  }
  function home(){
    const key=SAVE.seasons?.wear,el=$('seasonScene');
    el.hidden=!Guild.enabled||!earned().includes(key);
    el.dataset.sky=el.hidden?'':month(key);
    el.innerHTML=el.hidden?'':scene(key);
    $('openMode').classList.toggle('awarded',Guild.enabled&&!!SAVE.seasons?.newScene);
  }
  function decorate(key){
    if(key&&!earned().includes(key))return;
    const next={...SAVE,seasons:{...SAVE.seasons,wear:key,newScene:null}};
    if(!writeSave(next,true)){$('festivalStatus').textContent='保存できません。別の画面を閉じて再度お試しください。';return;}
    SAVE=next;home();festival();
    $('festivalStatus').textContent=key?'ホームに「'+months[month(key)][0]+'」を飾りました。':'元の背景に戻しました。';
  }
  function festival(){
    const key=calendar(),index=month(key),log=SAVE.seasons,dates=earned();
    const current=log?.key===key?log.counts:[0,0,0];
    $('festivalHero').dataset.sky=index;
    $('festivalHero').innerHTML=scene(key)+'<div><span>'+Number(key.slice(5))+'月 限定</span><strong>'+months[index][0]+'</strong></div>';
    $('festivalPeriod').textContent='日本時間 '+(index+1)+'月末まで　毎月1日更新';
    $('festivalTasks').innerHTML=goals.map(([label,total],i)=>{
      const n=Math.min(total,Math.max(0,Number(current?.[i])||0));
      return '<label><span>'+label+'</span><b>'+(n===total?'達成':n+' / '+total)+'</b><progress max="'+total+'" value="'+n+'"></progress></label>';
    }).join('');
    $('festivalStatus').textContent=dates.includes(key)?'限定ホーム背景を獲得しました。':'突破時に進捗を記録。3つ達成すると、上の風景をホームに飾れます。';
    $('wearScene').hidden=!dates.includes(key);
    $('wearScene').disabled=log?.wear===key;
    $('wearScene').textContent=log?.wear===key?'ホームに設定中':'今月の風景を飾る';
    $('wearScene').onclick=()=>decorate(key);
    const list=$('sceneList');list.replaceChildren();
    for(const stamp of ['',...dates.reverse()]){
      const b=document.createElement('button');b.type='button';b.className='btn';
      b.textContent=stamp?stamp+'　'+months[month(stamp)][0]:'標準の背景';
      b.disabled=(log?.wear||'')===stamp;
      b.onclick=()=>decorate(stamp);list.append(b);
    }
    if(!$('modeDialog').open)$('modeDialog').showModal();
  }
  let coaching=false,prompt='',expires=0,seal=null;
  const guide=()=>SAVE.guide?.on??(!Object.keys(SAVE.best).length&&!Object.values(SAVE.mastery).some(Boolean));
  function teach(k){
    if(!coaching||SAVE.guide?.[k])return false;
    SAVE.guide={...SAVE.guide,on:true,[k]:true};
    return true;
  }
  function start(){
    coaching=guide();
    prompt='';expires=0;seal=null;
    $('bossSeal').hidden=$('guideStep').hidden=true;
    $('treasure').classList.remove('won');
  }
  function hint(key,text){
    if(!teach(key))return false;
    prompt=text;expires=S.t+4.3;
    $('guideStep').textContent=text;
    return true;
  }
  function hud(){
    if(coaching&&S.mode==='play'&&!chestWaiting()&&S.breakT<=0&&S.t>=expires){
      if(S.floor===1&&S.t>1.6&&(P.moving||S.t>5)&&hint('move','攻撃は自動。動きながら敵を狙えます'))$('moveHint').hidden=true;
      else if(S.floor<=2&&S.t>6&&P.skillT<=0&&!SAVE.autoSkill)hint('skill','右下をタップして「'+P.cls.skill.name+'」を発動');
      else if(P.bag.length&&S.floor>=2&&S.floor<5)hint('gear','右上の装備で ▲ の品を確認');
      else if(S.floor===3)hint('growth','強化は同じ系統を選ぶと進化先を狙えます');
      else if(S.floor===4)hint('bossPrep','次はボス戦。装備を整えて挑みましょう');
      else if(S.floor===5&&!S.boss)hint('dodge','赤い予告が出たら範囲の外へ移動');
      else if(S.floor===5&&S.boss&&S.hz.length)hint('bossTell','光る地面から離れて攻撃をかわそう');
    }
    const hide=!prompt||S.t>=expires||S.mode!=='play'||chestWaiting()||S.practice||S.boss&&S.floor!==5||S.breakT>0;
    if($('guideStep').hidden!==hide)$('guideStep').hidden=hide;
    if(!seal)return;
    const age=performance.now()-seal.start;
    if(age>seal.duration||S.mode!=='play'||(seal.win?S.chest?.opened:S.boss?.id!==seal.id)){
      $('bossSeal').hidden=true;$('treasure').classList.remove('won');seal=null;
    }else if(!seal.calm||!seal.painted){
      Art.beast($('bossSeal').querySelector('canvas'),seal.id,seal.calm?0:age/1000);
      seal.painted=true;
    }
  }
  function boss(e,win){
    const el=$('bossSeal'),d=e.def,calm=Art.reduced.matches||SAVE.softEffects;
    seal={start:performance.now(),duration:win?1420:1750,id:e.id,calm,win};
    if(win)$('treasure').append(el);else $('banner').after(el);
    el.className=(win?'victory':'arrival')+(calm?' still':'');
    el.style.setProperty('--sigil',win?'#f7d681':d.c);
    const defender=!win && d.guardian!=null && !!S.clue;
    el.querySelector('strong').textContent=defender?'守護者出現':d.name;
    const location=S.practice?.war?(S.practice.war.gate===1?'王獣の門':'血戦の門'):'W'+S.floor;
    el.querySelector('small').textContent=defender?Abyss.key(d.guardian):location+'　'+(win?'討伐達成':d.guardian!=null?'守護者出現':d.title);
    el.hidden=false;
    $('treasure').classList.toggle('won',win&&!calm);
    if(!win)$('banner').classList.remove('show');
    Art.beast(el.querySelector('canvas'),e.id,0);
  }
  function options(){
    $('frameMode').value=SAVE.frameMode||'auto';
    $('guideEnabled').setAttribute('aria-checked',String(guide()));
  }
  function init(){
    if(Guild.enabled){
      $('openMode').disabled=false;
      $('openMode').setAttribute('aria-haspopup','dialog');
      $('openMode').onclick=()=>{festival();Guild.tab(0);};
    }
    $('modeCancel').onclick=()=>$('modeDialog').close();
    $('frameMode').onchange=()=>{
      SAVE.frameMode=$('frameMode').value;low=false;resize();$('displaySaveError').hidden=writeSave();
    };
    $('guideEnabled').onclick=()=>{
      const on=!guide();
      SAVE.guide={on};if(!on){coaching=false;prompt='';}
      $('displaySaveError').hidden=writeSave();options();
    };
  }
  return {frame,limited,init,options,start,hud,teach,boss,mark,home};
})();
