'use strict';
// 画面・戦況から曲を選ぶ。曲名は音の設定と試聴室でのみ表示する。
const isHomeTrack=id=>typeof id==='string' && (id===HOME_TRACK ||
  Object.prototype.hasOwnProperty.call(PIANO_TRACKS,id) || HOME_SCORES.some(([track])=>track===id));
const SceneMusic = (() => {
  const menus = {
    book: ['homeA', .72], training: ['homeE', .67], routeMap: ['homeC', .76]
  };
  const endings = {victory:'homeB', retreat:'homeC', defeat:'homeD'};
  function home(save) {
    const id=save.homeMusic;
    if(id==='auto'){
      const wave=Journey.highest(selCls);
      return wave>100?'homeJ':wave>=76?'homeH':wave>=51?'homeI':wave>=26?'homeF':HOME_TRACK;
    }
    return isHomeTrack(id) ? id : HOME_TRACK;
  }
  function select(s, menu, homeId, resultVisible) {
    if (menus[menu]) {
      const [id,volume]=menus[menu];
      return {key:menu,id,volume};
    }
    if (s.mode==='title') return {key:'home',id:homeId,volume:1};
    if (s.mode==='gate' || s.victory) return {key:'victory',id:endings.victory,volume:.85};
    if (s.mode==='dead') {
      if(!resultVisible)return null;
      const key=s.gaveUp?'retreat':'defeat';
      return {key,id:endings[key],volume:.70};
    }
    if(s.bossSpawned && !s.boss)return null;
    const volume=s.mode==='play' ? 1 : s.mode==='evolve' ? .50 : .38;
    return s.boss ? {key:'boss',id:s.boss.id,fury:s.boss.rage,volume}
      : {key:'area',id:s.theme.music,volume};
  }
  function current(){
    if(audition())return SoundRoom.preview();
    const menu=$('book').open?'book':$('training').open?'training':$('routeMap').open?'routeMap':'';
    return select(S,menu,S.mode==='title'?home(SAVE):null,!$('over').hidden);
  }
  return {home,select,current};
})();

// 録音と譜面を同じBGM出力へ。演出中もSE・ボイス側の音量は変えない。
const AudioMix = (() => {
  const defaults={music:65,sound:75,voice:75};
  // プレビューの消音だけはこのページ内に限定し、通常プレイの設定に書き込まない。
  let previewMute=globalThis.location && new URLSearchParams(location.search).get('mute')==='1' ? true : null;
  const muted=()=>previewMute??SAVE.muted;
  function toggleMute(){
    if(previewMute===null)SAVE.muted=!SAVE.muted;
    else previewMute=!previewMute;
  }
  let ctx=null, outputs=null, duckNode=null, away=false, holdUntil=0, duckLevel=1;
  function settings(save){
    const levels={};
    for (const key in defaults) {
      const n=save.levels?.[key];
      levels[key]=Number.isFinite(n)?Math.round(Math.max(0,Math.min(100,n))):defaults[key];
      if(typeof save[key]!=='boolean')save[key]=true;
      if(!levels[key])save[key]=false;
    }
    save.levels=levels;
    save.muted=save.muted===true;
    // 旧版は標準のGも手動で選んだGも同じ値。更新後の選び直しは保持する。
    if(save.homeMusic==='homeG'&&!save.homeMusicChosen)save.homeMusic=HOME_TRACK;
    if(save.homeMusic!=='auto'&&!isHomeTrack(save.homeMusic))save.homeMusic=HOME_TRACK;
    return save;
  }
  const hidden=()=>away||document.hidden;
  const enabled=key=>!hidden()&&!muted()&&SAVE[key]&&SAVE.levels[key]>0;
  function syncMusicPrompt(){
    const button=$('startMusic');
    if(button)button.hidden=!enabled('music')||!SND.ctx||SND.ctx.state==='running';
  }
  function refresh(){
    syncMusicPrompt();
    if(!outputs)return;
    for(const key in outputs){
      const param=outputs[key].gain;
      // 旧版の聴感を初期値に合わせる。音量0・非表示では残響も止める。
      const value=enabled(key)?SAVE.levels[key]/defaults[key]:0;
      if(!value) {
        param.cancelScheduledValues?.(ctx.currentTime);
        param.value=0;
      } else param.setTargetAtTime(value,ctx.currentTime,.015);
    }
  }
  function output(key){
    if(ctx!==SND.ctx) {
      const c=SND.ctx, buses={};
      const duck=c.createGain();
      duck.connect(c.destination);
      for(const k in defaults){
        buses[k]=c.createGain();
        buses[k].gain.value=0;
        buses[k].connect(k==='music'?duck:c.destination);
      }
      ctx=c;outputs=buses;duckNode=duck;holdUntil=0;
      refresh();
    }
    return outputs[key];
  }
  function duck(duration,amount=.35) {
    if(!duckNode || !enabled('music'))return;
    const now=ctx.currentTime, param=duckNode.gain;
    if(now<holdUntil)amount=Math.min(amount,duckLevel);
    duckLevel=amount;
    holdUntil=Math.max(holdUntil,now+duration);
    param.cancelScheduledValues?.(now);
    param.setTargetAtTime(amount,now,.022);
    param.setTargetAtTime(1,holdUntil,.16);
  }
  // iOSの「再生中」にゲーム音を載せないよう、初回出力と画面復帰時に用途を指定する。
  function preferAmbient(){
    try{
      const session=window.navigator?.audioSession;
      if(session && session.type!=='ambient')session.type='ambient';
    }catch(_){ /* 用途を指定できない環境では通常のWeb Audioを使う */ }
  }
  function unlock(prepareEffects=true){
    if(hidden()||!Object.keys(defaults).some(enabled))return;
    preferAmbient();
    try{
      if(!SND.ctx||SND.ctx.state==='closed'){
        SND.ctx=new (window.AudioContext||window.webkitAudioContext)();
        SND.ctx.onstatechange=syncMusicPrompt;
      }
      const c=SND.ctx;
      if(c.state==='suspended'||c.state==='interrupted')c.resume()?.catch(()=>{});
      if(prepareEffects&&enabled('sound'))SND.effects?.prepare?.(c);
    }catch(_){ /* 音声が利用できない場合も戦闘は続く */ }
    syncMusicPrompt();
  }
  function startHome(){
    if(enabled('music')&&!audition()&&!$('title').hidden)unlock(false);
  }
  function pause(){
    away=true;
    refresh();
    Voices.stop();
    SND.effects?.silence();
    GameMusic.pause();
    if(SND.ctx?.state==='running')SND.ctx.suspend()?.catch(()=>{});
    if(S?.mode==='play')openPause();
  }
  function resume(){
    if(document.hidden)return;
    away=false;
    refresh();
    if(SND.ctx)unlock();
    else startHome();
  }
  function arm(){
    // 自動再生や復帰が保留されたら、再生ボタンを含む最初の操作で再試行。
    const gesture=()=>{
      if(!document.hidden && away)resume();
      if(SND.ctx?.state!=='running')unlock();
    };
    for(const type of ['pointerdown','touchend','keydown','click'])
      document.addEventListener(type,gesture,{capture:true,passive:true});
    addEventListener('pagehide',pause);
    addEventListener('pageshow',()=>{if(away)resume();});
    document.addEventListener('visibilitychange',()=>document.hidden?pause():resume());
    startHome();
  }
  return {settings,output,enabled,muted,toggleMute,refresh,duck,unlock,arm};
})();

// 曲の切替、読込みの競合、ゲームと試聴の再生位置を一箇所で扱う。
const GameMusic = (() => {
  const cache=new Map(), positions=new Map();
  let active=null, pending=null, run=null, cue=null, mutedByError=false;
  function position(){
    if(!active)return 0;
    if(active.source)return Math.max(0,active.ctx.currentTime-active.origin)%active.source.buffer.duration;
    return BGM.step;
  }
  function cancel(){
    if(!pending)return;
    pending.controller.abort();
    pending=null;
  }
  function retire(fade=.7,win=false){
    if(!active)return;
    const old=active;
    if(old.run===run && !old.fallback && (old.key!=='preview'||SoundRoom.preview()?.id===old.id)){
      const fury=!!BGM.sg?.fury && BGM.grp?.score===BGM.sg.fury;
      positions.set(old.key+old.id,{pos:position(),fury});
    }
    active=null;
    if(!old.source){bgmStop(fade,win);return;}
    const now=old.ctx.currentTime;
    old.gain.gain.cancelScheduledValues(now);
    old.gain.gain.setTargetAtTime(0,now,Math.max(.004,fade/4));
    old.source.stop(now+fade+.025);
  }
  function pause(){
    cancel();
    retire(.02);
  }
  function stopPreview(id){
    if(pending?.key==='preview')cancel();
    if(active?.key==='preview')retire(.08);
    positions.delete('preview'+id);
  }
  function begin(scene,buffer=null,fallback=false,seek=null) {
    const c=SND.ctx;
    const bookmark=positions.get(scene.key+scene.id);
    const offset=seek??bookmark?.pos??0;
    const fade=scene.key==='preview' ? .12:.7;
    retire(fade);
    if(buffer){
      const gain=c.createGain(),source=c.createBufferSource();
      const now=c.currentTime, pos=offset%buffer.duration;
      gain.gain.value=0; gain.connect(AudioMix.output('music'));
      source.buffer=buffer;source.loop=true;
      source.connect(gain);
      source.onended=()=>{source.disconnect();gain.disconnect();};
      source.start(now,pos);
      gain.gain.setTargetAtTime(.25*scene.volume,now,fade/4);
      active={...scene,source,gain,ctx:c,origin:now-pos,run};
    }else{
      BGM.level=scene.volume;
      const fury=!!scene.fury;
      const step=!fallback && bookmark?.fury===fury ? offset : 0;
      bgmPlay(fallback?'gate':scene.id,step,fury);
      if(BGM.sg)active={...scene,ctx:c,run,fallback};
    }
  }
  function request(scene){
    cancel();
    if(!PIANO_TRACKS[scene.id]){begin(scene);return;}
    const key=scene.id;
    if(cache.has(key)){
      const buffer=cache.get(key);
      cache.delete(key);cache.set(key,buffer);
      begin(scene,buffer);return;
    }
    const c=SND.ctx, controller=new AbortController();
    const task=pending={...scene,controller};
    const wanted=()=>c===SND.ctx && run===S && AudioMix.enabled('music') && matches(scene,SceneMusic.current());
    // 試聴中は別の曲を鳴らし続けない。
    if(scene.key==='preview')retire(.12);
    const timer=setTimeout(()=>controller.abort(),12000);
    fetch(pianoFile(key),{signal:controller.signal}).then(response=>{
      if(!response.ok)throw Error('BGM '+response.status);
      return response.arrayBuffer();
    }).then(data=>pending===task?c.decodeAudioData(data):null).then(buffer=>{
      if(pending!==task)return;
      if(!wanted()){pending=null;return;}
      cache.set(key,buffer);
      if(cache.size>2)cache.delete(cache.keys().next().value);
      if(c.state==='running')begin(scene,buffer);
      pending=null;
    }).catch(()=>{
      if(pending!==task)return;
      pending=null;
      if(!wanted())return;
      if(scene.key==='preview')SoundRoom.failed();
      else begin(scene,null,true);
    }).finally(()=>clearTimeout(timer));
  }
  function matches(a,b){return a&&b&&a.key===b.key&&a.id===b.id;}
  function sync(){
    if(!SND.ctx||!AudioMix.enabled('music')){pause();return;}
    if(run!==S){
      positions.clear();run=S;cancel();cue=null;mutedByError=false;
    }
    if(mutedByError)return;
    const scene=SceneMusic.current();
    if(SND.ctx.state!=='running'){
      // タップ待ちの間にホーム曲だけデコードし、再生許可後に同じバッファを使う。
      if(SND.ctx.state==='suspended'&&scene?.key==='home'&&PIANO_TRACKS[scene.id]
          &&!pending&&!active&&!cache.has(scene.id))request(scene);
      return;
    }
    if(!scene){
      cancel();
      const win=S.bossSpawned&&!S.boss&&S.mode!=='dead'&&active?.key==='boss'&&cue!==S.floor;
      if(win)cue=S.floor;
      retire(win ? .7 : .22,win);
      return;
    }
    if(!matches(pending,scene)){
      cancel();
      if(!matches(active,scene)||active.run!==run||active.ctx!==SND.ctx)request(scene);
    }
    if(active && !active.source) {
      if(matches(active,scene)){
        BGM.level=scene.volume;
        bgmRage(!!scene.fury);
      }
      bgmTick();
    }
    if(audition())SoundRoom.update();
  }
  function tick(){
    try {sync();}
    catch(error){
      mutedByError=true;
      console.warn('BGMを中断しました',error);
      try{pause();}catch(_){}
    }
  }
  function seek(t){
    if(active?.key==='preview' && active.source)begin({key:'preview',id:active.id,volume:1},active.source.buffer,false,t);
  }
  function previewState(){
    if(active?.key!=='preview')return null;
    return {id:active.id,time:position(),duration:active.source?.buffer.duration};
  }
  return {tick,pause,seek,previewState,stopPreview};
})();
