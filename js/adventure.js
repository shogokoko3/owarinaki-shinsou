'use strict';
// この端末の冒険は永続データと同じ書き込みで更新する。復元時に所持品を再加算しない。
const Adventure = (() => {
  const modes = new Set(['play','paused','bag','levelup','evolve','clue','gate']);
  const active = () => !!P && !S.practice && modes.has(S.mode);
  let parked = null, warning = '', batching = false, dirty = false, nextAt = 0;
  let lastMode = '', lastWave = 0, lastTime = 0, failed = false;

  // 関数そのものは保存しない。定義オブジェクトは読み込み済みの同じ版から参照する。
  const names = new Map(), definitions = new Map();
  function register(name, value) {
    names.set(value, name);
    definitions.set(name, value);
  }
  for (const cls of CLASSES) {
    register('class/'+cls.id, cls);
    for (const ev of EVOS[cls.id]) register('evo/'+cls.id+'/'+ev.id, ev);
    for (const role of Allies.roles[cls.id]) {
      const key='ally/'+cls.id+'/'+role.name;
      register(key, role);
      register(key+'/50', role.evo);
    }
  }
  for (const u of UPGRADES) register('upgrade/'+u.id, u);
  for (const [id,def] of Object.entries(ENEMIES)) register('enemy/'+id, def);
  for (const [id,def] of Object.entries(BOSS_BY_ID)) register('boss/'+id, def);

  // 同じ敵を指すボス・標的・命中済み集合や、開封一覧と現在の箱は同一参照で復元。
  function encode(root) {
    const seen=new Map();
    return JSON.stringify(root,function(key,v) {
      if (v===Infinity) return {$ref:'infinity'};
      if (!v || typeof v!=='object') return v;
      if (names.has(v)) return {$ref:names.get(v)};
      if (seen.has(v)) return {$ref:seen.get(v)};
      seen.set(v,seen.size);
      if (v instanceof Set) return {$set:[...v]};
      if (v instanceof Map) return {$map:[...v].filter(([k])=>!k?.dead)};
      return v;
    });
  }
  function decode(text) {
    const seen=[];
    function visit(node) {
      if (!node || typeof node!=='object') return node;
      if (Object.hasOwn(node,'$ref')) {
        const id=node.$ref;
        if (id==='infinity') return Infinity;
        const ref=Number.isInteger(id)?seen[id]:definitions.get(id);
        if (!ref) throw Error('参照先がありません');
        return ref;
      }
      if (node.$set || node.$map) {
        const collection=node.$set?new Set():new Map();
        seen.push(collection);
        for (const entry of visit(node.$set||node.$map)) {
          if (node.$set) collection.add(entry);
          else collection.set(entry[0],entry[1]);
        }
        return collection;
      }
      seen.push(node);
      for (const k of Object.keys(node)) node[k]=visit(node[k]);
      return node;
    }
    return visit(JSON.parse(text));
  }
  function capture() {
    // 描画専用の粒子や数字は除外。突進と予約済みの追撃は対象とともに維持する。
    const state={...S,fx:[],parts:[],texts:[],flash:0,shake:0,reward:null};
    if (P.dash) state.fx.push(P.dash.trail);
    const choices=S.mode==='levelup'?luChoices:null;
    return {version:1, time:Date.now(), body:encode({state,player:P,uid:UID,choices})};
  }
  function unpack(record) {
    if (record.version!==1 || !Number.isFinite(record.time)) throw Error('未対応の記録');
    const data=decode(record.body);
    const {state:s,player:p,choices,uid}=data;
    if (!modes.has(s.mode) || !Number.isSafeInteger(s.floor) || s.floor<1 ||
        !Number.isFinite(s.t) || !(p.hp>0) || CLS[p.cls.id]!==p.cls || !p.st ||
        !p.weapon || !p.armor || !Array.isArray(p.bag) || !s.phase?.z || !Number.isSafeInteger(uid) ||
        ![s.enemies,s.shots,s.allies,s.shadows,s.zones,s.chestQueue,p.subs].every(Array.isArray) ||
        s.allies.some(a=>typeof a.role?.act!=='function') ||
        (s.path && !PathAttacks.validTimers(s.path.timers)) ||
        (s.mode==='levelup' && (!choices?.length || choices.some(c=>c.type==='up'&&!c.u?.f))) ||
        (p.evo && !EVOS[p.cls.id].includes(p.evo))) throw Error('冒険の記録が不正です');
    return data;
  }
  // プレビューでも実際の再開と同じ検査を行う。端末の冒険には触れない。
  function inspect(save) {
    const record=save.adventure,reserve=save.travel;
    if(!record)return null;
    const {state,player}=unpack(record);
    if ((reserve && (!reserve.gear||!save.smithy?.gear||reserve.id!==player.cls.id)) ||
        JSON.stringify(state.carried||{})!==JSON.stringify(reserve?.gear||{})) throw Error('持込情報の相違');
    return summary(record,state,player);
  }
  function summary(record,state,player) {
    const path=state.endless && EVOS[player.cls.id].find(e=>e.id===state.endless);
    const detail=path?evoName(path,EVO_MAX):player.evo?evoName(player.evo,player.evoS):'';
    return {record,job:player.cls.name,wave:state.floor,lv:player.lv,detail,
      route:state.festival?'季節の遠征':state.endless?'無限編':state.realm?'深淵の門':state.trial?'試練':'通常編',hp:Math.ceil(player.hp)};
  }
  // 持ち出し時から精算まで、倉庫から外した分の控えを残す。
  // 端末移行・出発直後の終了・復元不能時も、鍛冶装備と刻印を保護する。
  function read(save) {
    const record=save.adventure, reserve=save.travel;
    delete save.adventure;
    if (reserve && (!Object.hasOwn(CLS,reserve.id) || !reserve.gear || !save.smithy?.gear)) throw Error('持込情報が不正です');
    if (reserve && Object.hasOwn(CLS,reserve.id) && save.smithy?.gear) {
      const stock=save.smithy.gear[reserve.id]??={};
      for (const slot of Forge.slots) if (reserve.gear?.[slot]!=null) stock[slot]??=reserve.gear[slot];
    }
    if (record) {
      try {
        parked=inspect({...save,adventure:record});
      } catch {
        warning='中断した冒険を読み込めません。最後に保存できた所持品で街に戻ります。';
      }
    }
    if (!parked) delete save.travel;
  }
  // Forge.load が保管品の刻印を検証してから、冒険中の装備だけ再び倉庫から外す。
  function loaded(save) {
    if (parked && save.travel) {
      const {id,gear}=save.travel;
      for (const slot of Forge.slots) if (gear[slot]!=null) delete save.smithy.gear[id]?.[slot];
    }
  }
  function serialize(next) {
    const record=active()?capture():parked?.record;
    return JSON.stringify(record?{...next,adventure:record}:next);
  }
  // 長い無限編で圧縮後も上限を超えた場合、過去の表示用の開封履歴だけを短縮。
  function compact(json) {
    const save=JSON.parse(json);
    if(!save.adventure)return json;
    const data=unpack(save.adventure),s=data.state;
    if(s.chestLog.length<=5)return json;
    s.chestLog=s.chestLog.slice(-5);
    save.adventure.body=encode(data);
    save.adventure.shortLog=true;
    return JSON.stringify(save);
  }
  // 予備は最新の成功分を1件だけ残す。容量不足時は本体を優先する。
  function store(json) {
    const key=SAVE_KEY+'-recovery';
    try { localStorage.setItem(SAVE_KEY,json); }
    catch (err) {
      if (err.name!=='QuotaExceededError'||!localStorage.getItem(key)) throw err;
      localStorage.removeItem(key);
      localStorage.setItem(SAVE_KEY,json);
    }
    try { localStorage.setItem(key,json); }
    catch { try { localStorage.removeItem(key); } catch {} }
  }
  function offerRecovery() {
    // 読めない原本は本人が復旧を選ぶまで残す。新規プレイや正常な記録には戻す操作を出さない。
    try {
      const key=SAVE_KEY+'-recovery',copy=localStorage.getItem(key);
      const backup=JSON.parse(copy);
      if (savedCopy===null || !backup?.best || !backup.bestiary || !backup.evos || !backup.mastery || copy===savedCopy) return;
      const btn=document.createElement('button');
      btn.type='button';btn.className='btn';btn.id='restoreBackup';
      btn.textContent='この端末の予備データから復旧';
      btn.onclick=()=>{
        if (!confirm('読み取れないデータを最後の予備データで置き換えて、ゲームを再読み込みしますか？')) return;
        try {
          if (localStorage.getItem(SAVE_KEY)!==savedCopy||localStorage.getItem(key)!==copy) throw Error();
          localStorage.setItem(SAVE_KEY,copy);
          location.reload();
        } catch { btn.textContent='復旧できません。再読み込みしてください'; }
      };
      $('saveWarning').append(btn);
    } catch {}
  }
  function result(ok) {
    if (!active()) return;
    if (!ok && !failed) toast('冒険を保存できません。空き容量と別の画面をご確認ください。');
    failed=!ok;
    nextAt=S.t+5;lastMode=S.mode;lastWave=S.floor;
    if (ok) lastTime=Date.now();
    if (S.mode==='paused') {
      const el=$('suspendStatus');
      el.textContent=ok?'端末に保存済み\n'+clock(lastTime):'未保存です。空き容量と他の画面を確認して再試行してください。';
      el.classList.toggle('loss',!ok);
    }
  }
  function clock(t) {
    return new Date(t).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  }
  // 敵撃破・突破報酬・一括開封の途中で不完全な状態を書き出さない。
  function defer() {
    if (!batching || S?.mode==='dead') return false;
    dirty=true;
    return true;
  }
  function transaction(fn) {
    if (batching) return fn();
    batching=true;
    try {
      const value=fn();
      batching=false;
      if (active() && (dirty || S.t>=nextAt || S.mode!==lastMode || S.floor!==lastWave)) writeSave();
      return value;
    } finally { batching=false; dirty=false; }
  }
  function title() {
    const note=$('suspendInfo');
    note.hidden=!parked&&!warning;
    note.textContent=parked?parked.route+(parked.detail?' ・ '+parked.detail:'')+'　W'+parked.wave+
      '\n'+parked.job+' Lv.'+parked.lv+'　'+clock(parked.record.time):warning;
    $('btnStart').querySelector('span').textContent=parked?'冒険を再開':'ゲームスタート';
  }
  function suspend() {
    if (S.mode!=='paused'||!writeSave(SAVE,true)) return;
    parked=summary(JSON.parse(savedCopy).adventure,S,P);
    initDemo(); showScreen('title');
    if(typeof CloudSave!=='undefined')CloudSave.flush().catch(()=>{});
    $('btnStart').focus({preventScroll:true});
  }
  function restore() {
    if (!parked) return false;
    try {
      if (localStorage.getItem(SAVE_KEY)!==savedCopy || saveReadProblem) throw Error();
    } catch {
      $('suspendInfo').textContent='記録を確認できません。他の画面を閉じて再読み込みしてください。';
      return true;
    }
    const {state,player,uid,choices}=unpack(parked.record);
    parked=null;title();
    S=state;P=player;UID=Math.max(UID,uid);
    const mode=S.mode;
    prepareRun(P.cls.id);
    presentRun();
    $('moveHint').hidden=true;
    if (mode==='levelup') openLevelUp(choices);
    else if (mode==='evolve') openEvolve(P.evo);
    else if (mode==='gate') Journey.finishArea();
    else if (mode==='clue') Abyss.explain();
    else {
      S.mode='play';
      if (!chestWaiting()) openPause();
    }
    return true;
  }
  function history() {
    return Array.isArray(SAVE.runHistory)?SAVE.runHistory.filter(row=>row&&typeof row==='object').slice(0,10):[];
  }
  function record(gold) {
    const job=P.evo?evoName(P.evo,P.evoS):P.cls.name;
    const route=S.festival?.name||(S.realm?Abyss.label(S.realm):S.trial?'試練':S.endless?'無限編':'通常編');
    const outcome=S.victory?'踏破・帰還':S.gaveUp?'途中帰還':'戦闘不能';
    const row={time:Date.now(),job,route,outcome,wave:S.floor,lv:P.lv,seconds:Math.floor(S.t),
      kills:S.kills,gold,defeat:S.defeat,damage:S.damageByType,bySource:S.bySource,
      cls:P.cls.id,stage:P.evoS,gear:[P.weapon,P.armor,P.acc],bosses:S.bossKills};
    SAVE.runHistory=[row,...history().slice(0,9)];
  }
  function report(container,latest=false) {
    const rows=history();
    container.hidden=!rows.length;
    container.open=false;
    container.replaceChildren();
    if(!rows.length)return;
    function line(parent,tag,text) {
      const el=document.createElement(tag);
      el.textContent=text;parent.append(el);return el;
    }
    const number=n=>Math.max(0,Math.round(Number(n)||0));
    const fmt=n=>number(n).toLocaleString('ja-JP');
    const summary=line(container,'summary',latest?'戦闘の内訳':'冒険履歴　直近'+rows.length+'件');
    if(latest&&rows[0].defeat)summary.textContent+=' ・ 敗因';
    for(const r of latest?rows.slice(0,1):rows) {
      const panel=latest?container:line(container,'details','');
      if(!latest) {
        const date=new Date(number(r.time)).toLocaleString('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
        line(panel,'summary',date+'　'+r.job+'　W'+number(r.wave));
        line(panel,'p',r.route+' ・ '+r.outcome+'　Lv.'+number(r.lv)+'　'+fmtTime(number(r.seconds)));
        line(panel,'p',fmt(r.kills)+'体撃破　＋'+fmt(r.gold)+' G');
      }
      if(r.defeat)line(panel,'p','敗因　'+r.defeat.source+'（−'+fmt(r.defeat.damage)+' HP）').className='fatal';
      if(Array.isArray(r.gear)){
        line(panel,'p','ボス '+fmt(r.bosses)+'体 ・ '+(r.stage?'進化 '+EVO_ROMAN[r.stage]:'初期の姿'));
        const gear=line(panel,'details','');
        line(gear,'summary','最終装備');
        for(const it of r.gear)if(it&&SLOT_NAME[it.slot])line(gear,'p',SLOT_NAME[it.slot]+'　'+it.name);
      }
      Guild.contribution(panel,r.bySource);
      const types=DT_KEYS.filter(k=>number(r.damage?.[k])).sort((a,b)=>r.damage[b]-r.damage[a]);
      const sum=types.reduce((n,k)=>n+number(r.damage[k]),0);
      line(panel,'p','与ダメージ　'+fmt(sum)+'（味方を含む）');
      for(const k of types) {
        const bar=line(panel,'div','');
        line(bar,'span',DT[k].name);
        const fill=line(bar,'i','');
        fill.style.setProperty('--share',100*number(r.damage[k])/sum+'%');
        fill.style.setProperty('--element',DT[k].c);
        line(bar,'b',fmt(r.damage[k]));
      }
    }
  }
  return {read,loaded,serialize,inspect,compact,store,offerRecovery,transaction,defer,result,title,suspend,restore,record,report,
    waiting:()=>!!parked, active};
})();
