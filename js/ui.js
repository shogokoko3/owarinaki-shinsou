'use strict';
/* =========================================================
   終わりなき深淵 — 画面・入力・メインループ・セーブ・効果音
   ========================================================= */

const $ = id => document.getElementById(id);
const NORMAL_SAVE_KEY = 'owarinaki-shinsou-v1';
const SAVE_KEY = GoldWallet.unlimited ? NORMAL_SAVE_KEY+'-dev-gold' : NORMAL_SAVE_KEY;
const INPUT = { x: 0, y: 0 };
const KEYS = new Set();
const JOY = { on: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
let savedCopy=null, saveReadProblem='';
let SAVE = AudioMix.settings(Training.load(loadSave()));
if (typeof Adventure!=='undefined') Adventure.loaded(SAVE);
let selCls = CLS[SAVE.last] ? SAVE.last : 'warrior';

// ---------- セーブ（この端末のブラウザだけに残る）----------
function loadSave() {
  // evos: { 職業: { 道のid: 到達した段階 } } / autoSalv: 自動分解する品質（-1 はしない）/ keepUp: 強そうな品は分解しない
  const def = { mastery: {}, best: {}, evos: {}, bestiary: {}, sound: true, music: true, voice: true, chestHaptics: true, last: 'warrior', autoSalv: -1, keepUp: true };
  try {
    savedCopy=localStorage.getItem(SAVE_KEY);
    const source=savedCopy;
    if (source === null) return def;
    const s = JSON.parse(source);
    if (s && typeof s === 'object' && !Array.isArray(s)) {
      if (GoldWallet.unlimited) delete s.social;
      const o = Object.assign({}, def, s);
      for (const key of ['evos','best','bestiary']) {
        if (!o[key] || typeof o[key]!=='object' || Array.isArray(o[key])) {
          saveReadProblem='保存データの一部を読み取れません。';
          return def;
        }
      }
      // 旧セーブで効果音を消していた端末は、初回のボイスもオフにする。
      if (typeof s.voice !== 'boolean') o.voice = !!o.sound;
      // 以前の形（到達した道の id の配列）を、1段階目に到達した扱いで読み替える
      for (const k in o.evos) if (Array.isArray(o.evos[k])) o.evos[k] = Object.fromEntries(o.evos[k].map(id => [id, 1]));
      if (typeof Adventure!=='undefined') Adventure.read(o);
      return o;
    }
    saveReadProblem='保存データの形式が不正です。';
  } catch (e) {
    saveReadProblem=e instanceof SyntaxError ? '保存データを読み取れません。' : 'この環境では保存データを開けません。';
  }
  return def;
}
const evoGot = (clsId, pathId) => ((SAVE.evos[clsId] || {})[pathId]) || 0;
function recordMonster(id, defeated = false) {
  const prev = SAVE.bestiary[id];
  if (prev !== undefined && !defeated) return;
  const count=SAVE.bestiary[id]=(prev || 0) + Number(defeated);
  const earned=defeated&&HuntTitles.species.get(id)?.titles.find(t=>t.need===count);
  // 初遭遇・初撃破・称号獲得だけ即時保存。過去の記録は図鑑から直接判定する。
  if (!prev || earned) writeSave();
  if(earned){
    (S.huntAwards??=[]).push(earned);
    const notice=toast('称号獲得','#ffda8e');
    notice.classList.add('honor-toast');
    notice.insertAdjacentHTML('beforeend',honorFrame(earned));
  }
}
addEventListener('pagehide', () => { Voices.stop(); if (P) writeSave(); });
function writeSave(next=SAVE, checkCurrent=false) {
  if(typeof Guild!=='undefined'&&Guild.training())return true;
  // 読み込みに失敗した記録は、初期値やゲストプレイで上書きしない。
  const runs=typeof Adventure!=='undefined' && Adventure;
  if(typeof saveReadProblem!=='undefined' && saveReadProblem){
    if(runs)runs.result(false);
    return false;
  }
  if (runs && next===SAVE && !checkCurrent && runs.defer()) return true;
  let ok=false;
  try {
    // 別のタブで成立した取引を古い所持数で上書きしない。
    const current=localStorage.getItem(SAVE_KEY);
    if(current!==savedCopy)return false;
    const json=runs?runs.serialize(next):JSON.stringify(next);
    if(runs)runs.store(json);else localStorage.setItem(SAVE_KEY,json);
    savedCopy=json;
    ok=true;
    if(typeof CloudSave!=='undefined')CloudSave.schedule();
    return true;
  } catch (e) { return ok; }
  finally { if(runs)runs.result(ok); }
}

// ---------- BGM・効果音・ボイスの設定 ----------
// 効果音だけ取得できなかった場合も、BGM・戦闘・操作はそのまま利用できる。
const SND = {ctx:null, effects:typeof SoundEffects === 'undefined' ? null : SoundEffects};
function sfx(name,variant,point) {
  try {
    if(!AudioMix.enabled('sound'))return;
    SND.effects?.play(name,variant,point);
  } catch (_) { /* Web Audio が使えなくても戦闘を継続 */ }
}
function unlockAudio() { AudioMix.unlock(); }
// 試聴ページの会話（1）と戦闘（2）を共用。選んだ職業だけを必要になった時に読み込む。
const Voices = (() => {
  const cache = new Map();
  let current = null, serial = 0, lastCast = -Infinity;

  function load(ctx, id, line) {
    const url = 'voices/' + id + '-' + line + '.wav';
    if (!cache.has(url)) {
      const request = fetch(url).then(r => {
        if (!r.ok) throw new Error(String(r.status));
        return r.arrayBuffer();
      }).then(data => ctx.decodeAudioData(data)).catch(() => {
        cache.delete(url); // 回線復帰後、次の操作で再試行する
        return null;
      });
      cache.set(url, request);
    }
    return cache.get(url);
  }
  function prepare(id) {
    lastCast = -Infinity;
    if (AudioMix.enabled('voice') && SND.ctx && typeof fetch === 'function') load(SND.ctx, id, 2);
  }
  function stop() {
    serial++; // 読み込み待ちの台詞も取り消す
    if (!current) return;
    const {source, gain} = current;
    current = null;
    const now = source.context.currentTime;
    gain.gain.setTargetAtTime(0, now, .005);
    source.stop(now + .03);
  }
  async function play(id, battle = false) {
    if (!AudioMix.enabled('voice') || (battle && S.t - lastCast < 12)) return;
    stop();
    const ctx = SND.ctx, ticket = serial, requestedAt = performance.now();
    if (!ctx) return;
    try {
      const buffer = await load(ctx, id, battle ? 2 : 1);
      if (!buffer || ticket !== serial || !AudioMix.enabled('voice') || ctx !== SND.ctx) return;
      // 遅れて届いた戦闘ボイスを別の攻撃やリザルトに重ねない。
      if (battle && (S.mode !== 'play' || P.cls.id !== id || performance.now() - requestedAt > 700)) return;
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer;
      gain.gain.value = battle ? .5 : .43;
      source.connect(gain);
      gain.connect(AudioMix.output('voice'));
      source.onended = () => {
        gain.disconnect();
        if (current?.source === source) current = null;
      };
      source.start();
      AudioMix.duck(Math.min(3,buffer.duration||1.3),.45);
      current = {source, gain};
      if (battle) lastCast = S.t;
    } catch (_) { /* 音声を再生できない環境でもゲームは継続する */ }
  }
  return {prepare, play, stop};
})();
function activateSkill() {
  unlockAudio();
  const triggered=typeof Adventure==='undefined'?useSkill():Adventure.transaction(useSkill);
  if (triggered) { Voices.play(P.cls.id, true); if(typeof Voyage!=='undefined')Voyage.teach('skill'); }
}
function audioChanged() {
  $('soundResult').hidden=true;
  writeSave();
  AudioMix.refresh();
  if(!AudioMix.enabled('music'))GameMusic.pause();
  if(!AudioMix.enabled('sound'))SND.effects?.silence();
  if(!AudioMix.enabled('voice'))Voices.stop();
  unlockAudio();
  syncSoundSettings();
}
async function testSound(){
  const button=$('testSound'),note=$('soundResult');
  const show=message=>{note.textContent=message;note.hidden=false;};
  if(AudioMix.muted())return show('「すべて消音」を解除してください。');
  if(!AudioMix.enabled('sound'))return show('効果音をオンにして音量を上げてください。');
  if(!SND.effects)return show('効果音を読み込めません。ゲームを開き直してください。');
  unlockAudio();
  button.disabled=true;
  show('効果音を準備中…');
  try{
    if(!await SND.effects.prepare(SND.ctx,true))throw Error('load');
    if(!$('settings').open || !AudioMix.enabled('sound'))return;
    if(SND.ctx.state!=='running')return show('再生が停止中です。もう一度お試しください。');
    if(!SND.effects.play('equip'))return show('少し待ってもう一度お試しください。');
    AudioMix.duck(.55,.25);
    show('装備を着ける音を再生しました。');
  }catch(_){
    show('効果音を読み込めませんでした。もう一度押すと再試行します。');
  }finally{button.disabled=false;}
}
function syncSoundSettings() {
  $('muteAll').setAttribute('aria-checked',String(AudioMix.muted()));
  $('muteHint').hidden=!AudioMix.muted();
  $('pauseSettings').textContent=AudioMix.muted()?'設定・消音中':'設定';
  for(const key of ['music','sound','voice']){
    $(key+'Volume').value=SAVE.levels[key];
    $(key+'Value').textContent=SAVE.levels[key]+'%';
  }
  $('titleMusic').setAttribute('aria-checked', String(SAVE.music));
  $('titleSound').setAttribute('aria-checked', String(SAVE.sound));
  $('titleVoice').setAttribute('aria-checked', String(SAVE.voice));
  $('btnVoice').textContent = 'ボイス：' + (SAVE.voice ? 'オン' : 'オフ');
  $('btnMusic').textContent = 'BGM：' + (SAVE.music ? 'オン' : 'オフ');
  $('btnSound').textContent = '効果音：' + (SAVE.sound ? 'オン' : 'オフ');
}

// ---------- 共通の小物 ----------
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const badge = k => `<i class="dt" style="--c:${DT[k].c}">${DT[k].k}</i>`;
const dtLabel = k => (DT[k].name.length === 1 ? DT[k].name + '属性' : DT[k].name);
const badgeName = k => `<span class="dtn" style="--c:${DT[k].c}"><i>${DT[k].k}</i>${dtLabel(k)}</span>`;
// 属性ごとの「得意な職業」と「弱点・耐性の敵」
function renderTypeChart() {
  const foes = (k, key) => Object.values(ENEMIES).filter(e => (e.escort==null||SAVE.bestiary[e.id]!=null)&&e[key].includes(k)).map(e => e.name)
    .concat(BOSSES.filter(b => (b.guardian==null||SAVE.bestiary[b.id]!=null)&&b[key].includes(k)).map(b => b.name));
  $('typeChart').innerHTML = `<h3>属性と相性</h3>
    <p class="small">得意属性で攻撃するとダメージが増える。敵の弱点を突くと1.5倍、耐性があると半分。</p>
    <p class="small">同じ得意属性を${AFF_HITS}回当てると得意技が自動で発動します。再使用は属性ごとに${AFF_WAIT}秒です。</p>
    <div class="tc">${DT_KEYS.map(k => `<div class="tcr">${badgeName(k)}
      <span class="tcc">得意：${CLASSES.filter(c => c.aff.includes(k)).map(c => c.name).join('・')}</span>
      <span class="tcw">弱点：${foes(k, 'weak').join('・') || 'なし'}</span>
      <span class="tcs">耐性：${foes(k, 'resist').join('・') || 'なし'}</span>
      <span class="tc-skill"><b>${AFF_SKILLS[k].name}</b>　${AFF_SKILLS[k].desc}</span></div>`).join('')}</div>`;
}
function fmtMod(m) {
  const d = MODS[m.s];
  const v = d.pct ? Math.round(m.v * 100) + '%' : d.dec ? m.v.toFixed(1) : m.v;
  return `${d.name} +${v}`;
}
function showScreen(name) {
  Voices.stop();
  if (name==='title') Adventure.title();
  $('relicNotice').hidden = true;
  $('title').hidden = name !== 'title';
  $('home').hidden = name !== 'home';
  if (name === 'home') {
    Voyage.home();
    creditPastMastery();
    Abyss.home();
    $('homeJob').textContent = CLS[selCls].name;
    Guild.home();
    $('homeMastery').textContent = saveReadProblem ? '保存不可' : '熟練 Lv.' + masteryLevel(selCls).lv;
    Training.balance();
    paintHero($('homeHero'), selCls);
  }
  $('select').hidden = name !== 'select';
  if (name === 'select') {
    $('selectScroll').scrollTop = 0;
    delete $('selBack').dataset.quest;
    $('selBack').textContent='‹ ホーム';
  }
  $('over').hidden = name !== 'over';
  $('hud').hidden = name !== 'game';
  for (const m of ['levelup', 'bag', 'pause', 'evolve']) $(m).hidden = true;
}
let banT = 0;
function banner(title, sub, big) {
  const el = $('banner');
  el.innerHTML = `<b>${title}</b><span>${sub || ''}</span>`;
  el.classList.remove('show', 'big');
  void el.offsetWidth;
  el.classList.add('show');
  if (big) el.classList.add('big');
}
// 同じ種類が続く通知（分解・宝箱の回収）は1件にまとめ、件数と合計だけを更新する。
// group: { key, rank, label, mixed, sum, text(n, sum, label) }
const groupedNotes = new WeakMap();
// 一時停止から見返せるよう、短く表示した通知も元の文で保持する。冒険ごとに破棄。
function recordLoot(message, entry) {
  const recent = S.recentLoot ??= [];
  if (entry) {
    const old = recent.indexOf(entry);
    if (old >= 0) recent.splice(old, 1);
  }
  const line = { wave:S.floor, time:fmtTime(S.t), message };
  recent.unshift(line);
  recent.length = Math.min(10, recent.length);
  return line;
}
function toast(msg, c = '#f1ebe1', item, group, {brief, swap} = {}) {
  const box = $('toasts');
  // 回収と分解が交互でも、表示中の同じ種類の通知を更新する。低い画面では最新1件のみ。
  const last = box.lastElementChild;
  let note = group && groupedNotes.get(last);
  if (group && note?.key !== group.key && !matchMedia('(max-height:520px)').matches)
    note = groupedNotes.get(last?.previousElementSibling);
  if (group && note?.key === group.key && note.entry.wave === S.floor) {
    const el = note.el;
    note.n++;
    for (const k in group.sum) note.sum[k] += group.sum[k];
    if (note.label !== group.label) note.label = group.mixed;
    if (group.rank >= note.rank) { note.rank = group.rank; el.style.setProperty('--c', c); }
    const full = group.text(note.n, note.sum, note.label);
    note.entry = recordLoot(full, note.entry);
    el.lastChild.textContent = !SAVE.detailHud && group.brief ? group.brief(note.n, note.sum, note.label) : full;
    // 表示時間だけ延ばす。位置は変えず、新しい通知を隠さない。
    clearTimeout(note.timer);
    for (const fade of el.getAnimations?.() || []) fade.currentTime = 300; // 出現の動きは繰り返さない
    note.timer = setTimeout(() => el.remove(), 2900);
    return el;
  }
  const el = document.createElement('div');
  const entry = item || group ? recordLoot(msg) : null;
  el.className = 'toast'; el.style.setProperty('--c', c);
  el.textContent = brief && !SAVE.detailHud ? brief : msg;
  if (!SAVE.detailHud && item) {
    // 同時に拾った品の自動分解で、入れ替えの通知まで消さない。
    box.querySelector('.loot-toast:not(.swap-toast)')?.remove();
    if (swap) {
      box.querySelector('.swap-toast')?.remove();
      el.classList.add('swap-toast');
    }
  }
  if (item) {
    el.classList.add('loot-toast');
    el.insertAdjacentHTML('afterbegin', bagIcon(item));
  }
  box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();
  const timer = setTimeout(() => el.remove(), 3200);
  if (group) groupedNotes.set(el, { el, timer, entry, n: 1, key: group.key, rank: group.rank, label: group.label, sum: { ...group.sum } });
  return el;
}

// ---------- 職業選び ----------
function renderSelect(reset=true) {
  $('classGrid').innerHTML = CLASSES.map(c => {
    const m = masteryLevel(c.id), on = c.id === selCls;
    return `<button class="ccard${on ? ' on' : ''}" data-id="${c.id}" style="--tint:${Art.accent(c.id)}" aria-pressed="${on}">
      <canvas width="200" height="200" data-hero="${c.id}"></canvas>
      <b>${c.name}</b><small>熟練 Lv.${m.lv}</small></button>`;
  }).join('');
  for (const c of $('classGrid').querySelectorAll('canvas')) paintHero(c, c.dataset.hero);
  Journey.sync(selCls,reset);
  renderDetail(reset);
  renderTypeChart();
}
// 旧版はLv.10到達後もポイントを保存していた。全職業分を一度の書き込みで精算。
function creditPastMastery(){
  const next={...SAVE,mastery:{...SAVE.mastery},masteryPaid:{...SAVE.masteryPaid}};
  let gold=0;
  for(const c of CLASSES)if(next.mastery[c.id])gold+=grantMastery(next,c.id,0).gold;
  if(!gold)return;
  const saved=writeSave(next,true);
  if(saved)SAVE=next;
  const notice=toast(saved?'これまでの熟練度報酬　＋'+gold.toLocaleString('ja-JP')+' G':'熟練度報酬を保存できません。再読み込みで再試行します。','#ffda8e');
  notice.classList.add('mastery-credit');
  notice.setAttribute('role','status');
  $('home').appendChild(notice);
}
function masteryBar(m) {
  const value=m.need?Math.floor(m.pts/m.need*100):100;
  return `<div class="xp-caption"><b>熟練 Lv.${m.lv} / ${MASTERY_MAX}</b><span>${m.need?`${m.pts.toLocaleString('ja-JP')} / ${m.need.toLocaleString('ja-JP')}`:'最大レベル'}</span></div>
    <div class="mbar" role="progressbar" aria-label="熟練度" aria-valuenow="${value}"><i style="width:${value}%"></i></div>`;
}
function masteryRewards(c,m){
  const perks=masteryPerks(c.id);
  const next=perks.find(p=>p.lv>m.lv), target=Math.max(15,5*(Math.floor(m.lv/5)+1));
  const stat=masteryGrowth(m.lv);
  const fmt=n=>n.toLocaleString('ja-JP');
  const milestone=next?'<div class="mastery-next"><small>次の特典　Lv.'+next.lv+'</small><strong>'+next.text+'</strong>'+
    '<span>Lv.'+target+' の報酬　＋'+fmt(masteryGold(target))+' G</span></div>':'';
  const sections=[[2,10],[11,50],[51,100]].map(([from,to])=>{
    const rows=[];
    for(let lv=from;lv<=to;lv++){
      const p=perks.find(item=>item.lv===lv), gold=masteryGold(lv);
      if(!p&&!gold)continue;
      const status=m.lv>=lv?'取得済み':next?.lv===lv?'次の特典':'未取得';
      rows.push('<li class="'+(m.lv>=lv?'got':next?.lv===lv?'upcoming':'')+'"><div><b>Lv.'+lv+'</b><small>'+status+'</small></div><div>'+
        (p?p.text:'')+(p?.title?honorFrame(p.title):'')+(gold?'<em>＋'+fmt(gold)+' G</em>':'')+'</div></li>');
    }
    return '<details class="fold mastery-track"'+(Math.min(m.lv+1,100)>=from&&Math.min(m.lv+1,100)<=to?' open':'')+'><summary>Lv.'+from+' 〜 '+to+
      (to===10?'　基本特典':'　'+(to===50?'スキル強化 Ⅰ':'スキル強化 Ⅱ'))+'</summary><ul>'+rows.join('')+'</ul></details>';
  }).join('');
  const tier=masteryTier(m.lv);
  return '<div class="mastery-stats"><span>攻撃力 <b>＋'+fmt(stat*100+(m.lv>=10?10:0))+'%</b></span><span>最大HP <b>＋'+fmt(stat*100)+'%</b></span></div>'+
    (tier?'<div class="mastery-earned">'+honorFrame({name:MASTERY_JOBS[c.id].titles[tier-1],rarity:2+tier})+'<span>'+MASTERY_JOBS[c.id].effect(tier)+'</span></div>':'')+
    milestone+'<p class="evo-help">ウェーブの進行とボス撃破で獲得し、次の冒険から反映されます。'+MASTERY_EACH+'</p>'+
    '<div class="mastery-path">'+sections+'</div><div class="mastery-earned">'+honorFrame({name:MASTERY_ALL_TITLE,rarity:4})+
    '<span>熟練Lv.100の職業　'+masteredJobs()+' / '+CLASSES.length+'</span></div>';
}
function classSkillText(c,lv){
  const tier=masteryTier(lv);
  if(!tier)return c.skill.desc;
  if(c.id==='summoner')return c.skill.desc.replace('10秒',10+tier+'秒');
  if(c.id==='ranger')return c.skill.desc.replace('20本',20+2*tier+'本');
  if(c.id==='mage')return c.skill.desc.replace('7体',7+tier+'体');
  return c.skill.desc+'。'+MASTERY_JOBS[c.id].effect(tier);
}
function allyIcon(role, evolved = role.evolved) {
  return `<i class="ally-pic${evolved ? ' evolved' : ''}" aria-hidden="true" style="background-position:${role.tile%6*20}% ${Math.floor(role.tile/6)*20}%"></i>`;
}
function allyStars(role) {
  return role.rank ? `<small class="ally-stars" aria-label="強さ${role.rank}">${'★'.repeat(role.rank)}</small>` : '';
}
function allyBio(role, slot) {
  const u = slot?.unit;
  const level = role.evolved ? Allies.evolveAt : Allies.unlock;
  const status = !slot ? `Lv.${level}　HP ${Allies.maxHp(role, level, Training.bonuses(selCls).bond)}`
    : u ? `HP ${Math.ceil(u.hp)} / ${u.maxHp}` : `交代まで ${Allies.remaining(slot)}秒`;
  const skill = role.skill ? `<strong>${role.skill}</strong>　` : '';
  return `<div class="ally-bio">${allyIcon(role)}<b>${badge(role.ty)} ${role.name} ${allyStars(role)}</b><em>${status}</em><span>${skill}${role.desc}</span></div>`;
}
function allyInfo(cls, inRun = false, level = Allies.unlock, selected = 0) {
  const list = Allies.roles[cls.id].map(role => Allies.form(role, level)), pool = Allies.pools[cls.id];
  const title = inRun ? `仲間　Lv.${P.lv}` : '仲間';
  const tabs = inRun ? '' : `<div class="ally-tabs" role="group" aria-label="仲間の進化を見る">
    <button type="button" data-ally-level="${Allies.unlock}" aria-pressed="${level===Allies.unlock}">Lv.30 参戦</button>
    <button type="button" data-ally-level="${Allies.evolveAt}" aria-pressed="${level===Allies.evolveAt}">Lv.50 進化</button></div>`;
  const rule = pool ? '退場した枠だけ再抽選します。' : '同じ種類の仲間が参戦します。';
  let members;
  if (inRun) members = S.allies.map(slot => allyBio(slot.role, slot)).join('');
  else if (!pool) members = list.map(role => allyBio(role)).join('');
  else {
    const strength = cls.id === 'assassin' ? '5属性とも同じ強さです。'
      : cls.id === 'summoner' ? '★3は固有効果付き。霊杖の威力も攻撃に加算されます。'
      : '★3は固有技付き。技の威力を1.2倍にし、弓の威力の20%を加算します。';
    members = `<div>${pool}${list.length}種からランダムで2体。重複なし。<br>${strength}</div>
      <div id="allyPreview" aria-live="polite">${allyBio(list[selected])}</div>
      <div class="ally-roster" aria-label="タップで仲間の能力を確認">${list.map((role, i) =>
        `<button type="button" data-ally="${i}" aria-pressed="${i===selected}">${allyIcon(role)}${role.name}${allyStars(role)}</button>`
      ).join('')}</div>`;
  }
  const ninjas = cls.id === 'assassin';
  const shadows = ninjas ? `<p><strong>影分身${inRun ? '　' + S.shadows.length + ' / ' + Allies.shadowLimit + '体' : ''}</strong>　忍びは自ら巡回して敵を引きつけます。分身も同じ強さで、各自${Allies.splitSeconds}秒ごとに分身します。分身は最大${Allies.shadowLimit}体です。</p>` : '';
  return `<div class="ally-info"><div class="ally-heading"><strong>${title}</strong>${tabs}</div>${members}${shadows}
    <p>レベルはあなたと共通です。${ninjas ? '本体の' : ''}HPが尽きると${Allies.cooldown}秒間退場し、${rule}</p></div>`;
}
function renderDetail(reset) {
  const c=CLS[selCls], m=masteryLevel(c.id), b=SAVE.best[c.id], s=Guild.outfit(c,Forge.outfit(c));
  const aff=Number(((m.lv>=3?AFF_DMG_M:AFF_DMG)+Training.bonuses(c.id).affdmg).toFixed(2));
  const stats=[['体力',c.base.hp,180],['防御',c.base.armor,7],['速さ',c.base.spd,175],['会心率',Math.round(c.base.crit*100),16]];
  $('classDetail').innerHTML=`
    ${Gallery.panel(c)}
    <div class="profile-page" data-pages="overview">
      <div class="aff-bonus"><span>得意属性</span><b>ダメージ ×${aff}</b>${m.lv>=8?'<b>得意技の威力 +5%</b>':''}</div>
      <div class="move"><div><span>自動攻撃</span><strong>${c.attack.name}</strong></div><p>${c.attack.desc}</p></div>
      <div class="move"><div><span>スキル</span><strong>${c.skill.name}</strong> ${badge(c.skill.dtype)}<small>再使用 ${c.skill.cd}秒</small></div><p>${classSkillText(c,m.lv)}</p></div>
      <div id="allyDetails">${allyInfo(c)}</div>
    </div>
    <div class="profile-page" data-pages="loadout" hidden>
      <h4>${c.name}の基本能力</h4>
      <div class="stat-bars">${stats.map(([n,v,mx])=>`<div class="stat"><span>${n}</span><i><b style="width:${Math.min(100,v/mx*100)}%"></b></i><em>${v}${n==='会心率'?'%':''}</em></div>`).join('')}</div>
      ${Training.summary(c.id)}
      <h4>初期装備</h4>
      ${s.weapon.forged||s.armor.forged?'<p class="small gold">鍛冶装備は出発時に選べます。戦闘不能で失います。</p>':''}
      <ul class="gear">
        <li>${bagIcon(s.weapon)}<div><span class="slot">武器</span><b>${s.weapon.name}</b> ${badge(s.weapon.dtype)}<small>威力 ${s.weapon.dmg}・攻撃間隔 ${s.weapon.cd}秒</small></div></li>
        <li>${bagIcon(s.armor)}<div><span class="slot">防具</span><b>${s.armor.name}</b><small>最大HP +${s.armor.hp}・防御 +${s.armor.arm}</small></div></li>
        <li>${bagIcon(s.acc)}<div><span class="slot">装飾品</span><b>${s.acc.name}</b><small>${s.acc.mods.map(fmtMod).join('・')}</small></div></li>
      </ul>
      ${m.lv>=5?'<p class="small gold">熟練Lv.5の特典で初期装備はレア以上になり、鍛冶装備にも追加効果が2つ付きます。</p>':''}
      <details class="fold"><summary>属性と相性</summary><aside id="typeChart" class="typechart"></aside></details>
    </div>
    <div class="profile-page" data-pages="mastery" hidden>
      <h4>${c.name}の熟練度</h4>${masteryBar(m)}
      ${masteryRewards(c,m)}
      <h4>通常編の最高到達</h4><p class="best">${b?b.legacy?'W100 踏破':`W${b.floor}・${fmtTime(b.time)}・Lv.${b.lv}・${b.kills}体撃破`:'まだ記録がありません'}</p>
      ${SAVE.journeys[c.id].record?'<h4>無限編の最高突破</h4><p class="best">W'+SAVE.journeys[c.id].record+'</p>':''}
    </div>`;
  const details = $('allyDetails');
  let level = Allies.unlock, selected = 0;
  details.onclick = e => {
    const tab = e.target.closest('[data-ally-level]');
    if (tab) {
      level = +tab.dataset.allyLevel;
      details.innerHTML = allyInfo(c, false, level, selected);
      details.querySelector('[data-ally-level][aria-pressed=true]').focus({preventScroll:true});
      return;
    }
    const button = e.target.closest('[data-ally]');
    if (!button) return;
    selected = +button.dataset.ally;
    for (const b of button.parentElement.children) b.setAttribute('aria-pressed', b === button);
    $('allyPreview').innerHTML = allyBio(Allies.form(Allies.roles[c.id][selected], level));
  };
  Gallery.select(reset);
}
const UP_NAME = Object.fromEntries(UPGRADES.map(u => [u.id, u.name]));
const subChip = id => { const k = SUBS[id].dtype; return `<span class="dtn" style="--c:${DT[k].c}"><i>${DT[k].k}</i>${SUBS[id].name}</span>`; };
// 5段階の名前の並び（reached: 到達した段階まで色をつける / now: いまの段階を強調）
function chainHtml(ev, reached, now) {
  return `<p class="evchain" style="--c:${ev.look.aura}">${ev.names.map((n, k) =>
    `<span class="evs${k + 1 === now ? ' now' : k + 1 <= reached ? ' got' : ''}"><small>${EVO_ROMAN[k + 1]}</small>${n}</span>`).join('<i>›</i>')}</p>`;
}
function evoCardHtml(c, ev, i) {
  const got = evoGot(c.id, ev.id), g = UP_GROUPS[ev.grp];
  return `<div class="evocard" style="--c:${ev.look.aura}">
    <div class="evobody">
      <p class="evname"><b>${evoPathName(ev)}</b>${badge(ev.dt)}${got ? `<em class="evgot">${EVO_ROMAN[got]}まで到達</em>` : ''}</p>
      ${chainHtml(ev, got, 0)}
      <p class="evdesc">${ev.desc}</p>
      <p class="evdesc"><b>通常攻撃　${PATH_MOVES[ev.id][0]}</b><br>Ⅰ　${PATH_MOVES[ev.id][1]}<br>Ⅲ　${PATH_MOVES[ev.id][2]}</p>
      <p class="evkeys"><span class="tagl">この道につながる</span>${ev.subs.map(subChip).join('')}<span class="evgrp">${g.name}（${g.ups.map(u => UP_NAME[u]).join('・')}）</span></p>
      <ul class="evfx">${ev.gain ? `<li class="gainaff">Ⅰで${dtLabel(ev.dt)}が新たな得意属性に加わる</li>` : ''}
        <li>Ⅰで${evoStText(ev.st)}（Ⅱからは1段階ごとにこの半分ずつ上乗せ）</li>
        <li>Ⅰの特性：${evoTrText(trAt(ev.tr, 1))}（Ⅱ・Ⅳ・Ⅴで強くなる）</li>
        <li>Ⅲの第2特性：${evoTrText(trAt(ev.tr2, 1))}（Ⅳ・Ⅴで強くなる）</li>
        <li>Ⅴの極み：全ダメージ +${Math.round(EVO_PEAK.atk * 100)}%・最大HP +${Math.round(EVO_PEAK.hp * 100)}%</li></ul>
    </div>
  </div>`;
}
// 進化の行き先の目盛り（一時停止画面）
function evoMeterHtml() {
  if (P.evo) {
    const ev = P.evo, s = P.evoS;
    const head = s >= EVO_MAX ? `進化 ${EVO_ROMAN[s]}：<b style="color:${ev.look.aura}">${evoName(ev, s)}</b>（最終段階）`
      : `次の進化 Lv${EVO_LVS[s]}：<b style="color:${ev.look.aura}">${evoName(ev, s + 1)}</b>`;
    return `<div class="evometer"><p class="evohead">${head}</p>${chainHtml(ev, s, s)}</div>`;
  }
  const L = EVOS[P.cls.id], sc = evoScores(), lead = evoLead(), mx = Math.max(1, ...sc);
  if(S.endless)return '<div class="evometer"><p class="evohead">無限編　Lv.10で'+L[lead].names[0]+'へ進化</p>'+chainHtml(L[lead],0,0)+'</div>';
  const any = sc.some(v => v > 0);
  return `<div class="evometer"><p class="evohead">Lv${EVO_LVS[0]}で進化　いまの行き先：${any ? `<b style="color:${L[lead].look.aura}">${L[lead].names[0]}</b>` : '<b>まだ決まっていない</b>'}</p>
    <p class="small">強化候補は抽選で、同じ道に偏ることもあります。同点なら直近の選択を優先し、該当しない場合は一番上の同点候補に進みます。</p>
    ${L.map((ev, i) => `<div class="evorow${any && i === lead ? ' lead' : ''}" style="--c:${ev.look.aura}"><span>${ev.names[0]}</span><i><b style="width:${sc[i] / mx * 100}%"></b></i><em>${sc[i]}</em></div>`).join('')}</div>`;
}

// ---------- 冒険の開始 ----------
function openEndless(id,preferred) {
  if(Journey.highest(id)<=Descent.end)return;
  const cls=CLS[id],forms=EVOS[id],list=$('endlessForms'),go=$('startEndless');
  const allowed=ev=>Journey.endlessForm(id,ev.id);
  const legacy=SAVE.journeys[id].legacy;
  const choices=forms.filter(allowed);
  $('endlessTitle').textContent=cls.name+' ・ 無限編';
  $('endlessRule').textContent=legacy.length?'旧記録から、当時W100を踏破した進化先を1つだけ登録できます。確定後は変更できません。':
    choices.length?'W100を踏破した進化先を選んでください。':'この職業のW100踏破記録には進化先が残っていません。';
  Art.prepare(id);
  list.innerHTML=forms.map(ev=>{
    const unlocked=allowed(ev),candidate=legacy.includes(ev.id);
    const image=unlocked || evoGot(id,ev.id)>=EVO_MAX
      ? '<canvas width="192" height="192" aria-hidden="true"></canvas>'
      : '<svg viewBox="0 0 100 100" aria-hidden="true"><use href="#sealedMark"/></svg>';
    return `<button type="button" data-ev="${ev.id}" aria-pressed="false" ${unlocked||candidate?'':'disabled'}>
      ${image}<b>${evoName(ev,EVO_MAX)}</b><small>${unlocked?'踏破済み':candidate?'登録候補':'未踏破'}</small></button>`;
  }).join('');
  function select(ev){
    for(const b of list.children)b.setAttribute('aria-pressed',String(b.dataset.ev===ev?.id));
    go.disabled=!ev;
    if(!ev){
      $('endlessBuild').textContent=legacy.length?'当時の進化先を選ぶと、出発時の装備を確認できます。':'通常編で最終進化を遂げ、W100のボスを倒すと、その進化先で無限編に挑めます。';
      go.textContent=legacy.length?'登録する進化先を選択':'進化先が未解放です';
      return;
    }
    const kit=Guild.outfit(cls,Forge.outfit(cls)),gear=[kit.weapon,kit.armor,kit.acc],record=SAVE.journeys[id].records[ev.id];
    $('endlessBuild').innerHTML=`<h3>W1　Lv.1　${cls.name} <span>${record?'最高突破 W'+record:'記録なし'}</span></h3>
      <p>初期装備で出発し、選んだ系統に進化します。</p>
      <div class="issued-gear">${gear.map(it=>`<div>${bagIcon(it)}<span>${it.name}</span></div>`).join('')}</div>
      <p>Lv.10　<b>${ev.names[0]}</b>　→　Lv.50　<b>${evoName(ev,EVO_MAX)}</b></p>
      <small>Lv.30で仲間が参戦。W100を越えても探索が続きます。</small>`;
    const register=legacy.includes(ev.id);
    go.textContent=register?'登録して無限編 W1へ':'無限編 W1から出発';
    go.onclick=()=>{
      if(!$('endlessDialog').open)return;
      if(register && !Journey.claimLegacy(id,ev.id)){
        $('endlessRule').textContent='登録を保存できませんでした。再読み込みしてお試しください。';
        return;
      }
      if(!allowed(ev))return;
      $('endlessDialog').close();
      startGame(id,{endless:ev.id});
    };
  }
  for(let i=0;i<forms.length;i++)list.children[i].onclick=()=>select(forms[i]);
  select(choices.find(ev=>ev.id===preferred)||choices[0]);
  $('endlessDialog').showModal();
  $('endlessBody').scrollTop=0;
}
function drawEndless(time){
  for(const canvas of $('endlessForms').querySelectorAll('canvas')){
    const ev=EVOS[selCls].find(e=>e.id===canvas.parentNode.dataset.ev);
    if(ev)paintHero(canvas,selCls,time,ev,EVO_MAX);
  }
}
function startGame(id,trial=null,carried=null) {
  if((trial?.festival||trial?.practice)&&!Guild.enabled)return;
  if(Adventure.waiting())return;
  if(!carried && ForgeView.prepare(id,trial))return;
  prepareRun(id);
  SAVE.last=id;
  Adventure.transaction(()=>{
    newRun(id,trial,carried);
    writeSave();
  });
  presentRun();
}
function prepareRun(id) {
  Art.prepare(id);
  Art.sheet('companions');
  Art.sheet('companions-strike');
  unlockAudio();
  selCls = id;
  showScreen('game');
  $('hud').inert = false;
  hudCache = {};
  $('moveHint').hidden = movedByTouch;
  $('toasts').replaceChildren();
}
function presentRun() {
  const training=!!S.practice&&!S.practice.war;
  $('hud').classList.toggle('training',training);
  $('xpLabel').textContent=training?'残り時間':'EXP';
  Voyage.start();
  Voices.prepare(P.cls.id);
  $('skillName').textContent = P.cls.skill.name;
  $('btnSkill').classList.toggle('long-name', P.cls.skill.name.length > 4);
  renderSubIcons(); markBag();
  KEYS.clear(); JOY.on = false;
}

// ---------- HUD ----------
let hudCache = {}, movedByTouch = false;
function setTxt(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }
function setW(id, f) {
  const v = Math.round(clamp(f, 0, 1) * 1000) / 10 + '%';
  if (hudCache[id] !== v) { hudCache[id] = v; $(id).style.width = v; }
}
function updateAllyHUD() {
  if (hudCache.party !== S.allies.length) {
    hudCache.party = S.allies.length;
    const el = $('allyHUD');
    el.hidden = !hudCache.party;
    el.innerHTML = !hudCache.party ? '' : `<span id="allyLevel" class="${P.cls.id === 'assassin' ? 'shadow-count' : ''}"></span>` + S.allies.map(({ i, color }) =>
      `<div id="ally${i}" style="--tone:${color}"><b id="allyName${i}"></b><i><span id="allyBar${i}"></span></i><span id="allyHP${i}"></span></div>`
    ).join('');
  }
  if (!S.allies.length) return;
  if (!hudCache.allyArt && P.lv >= Allies.unlock) {
    hudCache.allyArt = true;
    Art.sheet('ascended');
    Art.sheet('ascended-strike');
  }
  const ninjas = P.cls.id === 'assassin';
  setTxt('allyLevel', ninjas ? `分身 ${S.shadows.length}/${Allies.shadowLimit}` : `仲間 Lv.${P.lv}`);
  for (const slot of S.allies) {
    const { i, unit:u } = slot;
    const state = !u ? 'waiting' : u.hp < u.maxHp * .3 ? 'low' : 'active';
    if (hudCache['ally' + i] !== state) {
      hudCache['ally' + i] = state;
      $('ally' + i).className = state;
    }
    setTxt('allyName' + i, slot.role.name);
    setW('allyBar' + i, u ? u.hp / u.maxHp : 0);
    setTxt('allyHP' + i, u ? Math.ceil(u.hp) : `復帰 ${Allies.remaining(slot)}秒`);
  }
}
function updateHUD() {
  if (!hudCache.moveEnded && (S.floor>1 || S.t>=10)) {
    hudCache.moveEnded=true;
    $('moveHint').hidden=true;
  }
  Voyage.hud();
  updateAllyHUD();
  updateAffinityHUD();
  if(!hudCache.clueAtlas&&Abyss.isClueWave(S.floor+1)){
    Abyss.prepare();hudCache.clueAtlas=true;
  }
  // 小さい画面でもボスと攻撃予告を隠さないよう、手がかり欄に回避のヒントを出す。
  const hint=S.boss?.hintUntil>S.t, rage=!!(S.clue&&S.boss?.rage);
  const rally=S.boss?.rallyUntil>S.t;
  if(hudCache.clue!==(S.clue||null)||hudCache.hint!==hint||hudCache.rage!==rage||hudCache.rally!==rally){
    hudCache.clue=S.clue||null;
    hudCache.hint=hint;hudCache.rage=rage;hudCache.rally=rally;
    Abyss.hud(hint,rage,rally);
  }
  const hp = P.hp / P.st.maxHp;
  setW('hpFill', hp); setTxt('hpTxt', `${Math.max(0, Math.ceil(P.hp))} / ${P.st.maxHp}`);
  if (hudCache.low !== (hp < .3)) {
    hudCache.low = hp < .3;
    $('hud').classList.toggle('critical', hudCache.low);
  }
  setTxt('lvTxt', `Lv.${P.lv}`);
  if(S.practice&&!S.practice.war){
    setTxt('floorTxt','訓練');
    setW('xpFill',1-S.t/60);
    if(hudCache.sample!==Math.floor(S.t*5)){
      hudCache.sample=Math.floor(S.t*5);
      const {left,dps}=Guild.measure();
      setTxt('xpTxt',left+'秒');
      setTxt('killTxt','毎秒 '+dps.toLocaleString('ja-JP')+' ダメージ');
    }
  }else if(!S.practice){
    setW('xpFill', P.xp / P.need); setTxt('xpTxt', `${Math.floor(P.xp)} / ${P.need}`);
    setTxt('floorTxt', S.festival?'W'+S.floor+'/'+(S.festival.end||5):(S.endless?'∞ W':S.rank?'試'+S.rank+' W':'WAVE ')+S.floor); setTxt('timeTxt', fmtTime(S.t)); setTxt('killTxt', `${S.kills}体`);
  }
  const b = S.boss;
  if (hudCache.boss !== !!b) {
    hudCache.boss = !!b;
    $('bossBar').hidden = !b;
    $('waveGoal').hidden = !!b;
  }
  if(S.practice?.war)GuildWar.hud();
  else if (b) {
    setTxt('bossName', b.def.name); setW('bossFill', b.hp / b.maxHp);
  } else if (S.practice) {
    setTxt('progTxt','訓練人形');
  } else if (chestWaiting()) {
    setTxt('progTxt', S.chest.opened?'報酬を確認':'宝箱を選択'); setW('progFill', 1);
  } else if (S.breakT > 0) {
    setTxt('progTxt', `次まで ${Math.ceil(S.breakT)}秒`); setW('progFill', 1 - S.breakT / S.breakMax);
  } else {
    setTxt('progTxt', Descent.goal());
    setW('progFill', Descent.progress()/S.quota);
  }
  const cd = P.skillT > 0 ? Math.min(1, P.skillT / skillCd()) : 0;
  const remaining = Math.ceil(P.skillT);
  setTxt('skillTime', remaining ? `${remaining}秒` : '');
  if (hudCache.cd !== cd) {
    hudCache.cd = cd;
    $('btnSkill').style.setProperty('--cd', cd.toFixed(3));
  }
  if (hudCache.ready !== !remaining) {
    hudCache.ready = !remaining;
    $('btnSkill').classList.toggle('ready', !remaining);
    $('btnSkill').setAttribute('aria-disabled', String(!!remaining));
  }
}
// 得意技の印は通常のゲージと同じゲーム内時刻で更新。画面を開いたままでも点滅させない。
function updateAffinityHUD(){
  const icons=hudCache.affIcons;
  if(!icons)return;
  let active='',tone='',detail='';
  for(const icon of icons){
    const ty=icon.dataset.aff, stat=S.affinity[ty];
    const wait=stat?Math.max(0,stat.ready-S.t):0;
    const progress=wait?1-wait/AFF_WAIT:(stat?.charge||0)/AFF_HITS;
    const pct=Math.floor(progress*30);
    if(icon.fill!==pct){
      icon.fill=pct;
      icon.style.setProperty('--fill',(pct/30*100)+'%');
    }
    icon.classList.toggle('cooling',!!wait);
    icon.classList.toggle('lit',!!stat&&S.t-stat.hitAt<.25);
    if(wait>AFF_WAIT-1.4){
      detail=active?'':stat.detail;
      active+=(active?'・':'')+AFF_SKILLS[ty].name;
      tone=DT[ty].c;
    }
  }
  if(detail)active+=' '+detail;
  if(hudCache.affName!==active){
    hudCache.affName=active;
    const title=$('affCast');
    title.hidden=!active;
    title.textContent=active;
    title.style.setProperty('--tone',tone);
    $('affRates').hidden=!!active;
  }
  if(hudCache.affPower!==P.st.affMult){
    hudCache.affPower=P.st.affMult;
    $('affRates').textContent='威力 ×'+Number(P.st.affMult.toFixed(2));
  }
}
function renderSubIcons() {
  let evo = '';
  if (P.evo) evo = `<span class="evohud" style="--c:${P.evo.look.aura}">${evoName(P.evo, P.evoS)}<small>${EVO_ROMAN[P.evoS]}</small></span>`;
  else if (S.endless||evoScores().some(v => v > 0)) { const ev = EVOS[P.cls.id][evoLead()]; evo = `<span class="evohud pre" style="--c:${ev.look.aura}">進化→${ev.names[0]}</span>`; }
  const aff = '<span class="affhud">得意'+P.aff.map(ty=>
    '<i data-aff="'+ty+'" style="--c:'+DT[ty].c+'" aria-label="'+DT[ty].name+'・'+AFF_SKILLS[ty].name+'">'+DT[ty].k+'</i>'
  ).join('')+'<span id="affRates"></span><strong id="affCast" hidden></strong></span>';
  $('subIcons').innerHTML = aff + evo + P.subs.map(s => {
    const k = SUBS[s.id].dtype;
    return `<span class="si${isAff(k) ? ' aff' : ''}" style="--c:${DT[k].c}" title="${SUBS[s.id].name}">${DT[k].k}<small>${s.lv}</small></span>`;
  }).join('');
  hudCache.affIcons=$('subIcons').querySelectorAll('[data-aff]');
  hudCache.affName=hudCache.affPower=null;
  updateAffinityHUD();
}
function markBag() { if (P) $('bagDot').hidden = !P.bag.some(it => it.isNew); }

// ---------- レベルアップ ----------
let luChoices = [], luReady = false;
function rollChoices() {
  const opts = [];
  for (const u of UPGRADES) {
    if ((P.upN[u.id] || 0) >= u.max) continue;
    if ((u.id === 'focus' && P.st.cdr >= CDR_CAP) || (u.id==='keen' && P.st.crit>=.75)) continue;
    opts.push({ type: 'up', u, w: u.aff ? 1.3 : 1 });
  }
  for (const s of P.subs) if (s.lv < SUB_LV_MAX) opts.push({ type: 'sub', id: s.id, w: 2.4 });
  if (P.subs.length < SUB_MAX) {
    for (const id in SUBS) if (!P.subs.some(s => s.id === id)) opts.push({ type: 'sub', id, w: isAff(SUBS[id].dtype) ? 1.5 : 0.7 });
  }
  const n = P.mastery >= 4 ? 4 : 3, out = [];
  while (out.length < n && opts.length) { const o = wpick(opts); out.push(o); opts.splice(opts.indexOf(o), 1); }
  if (!out.length) out.push({ type: 'heal' });
  return out;
}
// 選択後の合計を、装備・熟練度・上限を含めて本体と同じ処理で試算する。
function upgradePreview(u){
  const preview={up:{...P.up}};
  u.f(preview);
  const after=calcStats(preview.up);
  const [stat,label,unit,note]={
    might:['atk','攻撃力'],haste:['aspd','攻撃速度'],vital:['maxHp','最大HP','', '増加分を回復'],
    swift:['spd','移動速度',''],reach:['area','攻撃範囲'],keen:['crit','会心率','%','会心は威力2倍'],
    focus:['cdr','スキル短縮'],power:['skill','スキル威力'],
    leech:['leech','与ダメ吸収','%','毎秒の上限は最大HPの4%'],wisdom:['xp','獲得経験値'],
    guard:['armor','防御',''],regen:['regen','HP再生','/秒'],
    affin:['affMult',P.aff.map(k=>DT[k].name).join('・')+'の威力','倍']
  }[u.id];
  const fmt=value=>unit==='倍'?'×'+value.toFixed(2):stat==='spd'?String(Math.round(value)):
    unit===undefined||unit==='%'?Math.round(value*1000)/10+'%':Math.round(value*10)/10+unit;
  const capped=stat==='cdr'&&after.cdr===CDR_CAP||stat==='crit'&&after.crit===.75;
  return label+' '+fmt(P.st[stat])+' → '+fmt(after[stat])+(capped?'（上限）':'')+
    (note?'<small>'+note+'</small>':'');
}
function choiceHtml(o, i) {
  let name, glyph, type, desc, color = '#ffc977', affinity = false;
  if (o.type === 'up') {
    const u = o.u, n = P.upN[u.id] || 0;
    name = u.name; glyph = u.icon; type = `能力 ${n + 1}/${u.max}`;
    affinity = u.aff;
    desc = upgradePreview(u);
  } else if (o.type === 'sub') {
    const d = SUBS[o.id], lv = P.subs.find(x => x.id === o.id)?.lv || 0, dt = DT[d.dtype];
    name = d.name; glyph = dt.k; color = dt.c; affinity = isAff(d.dtype);
    type = lv ? `サブ Lv${lv} → ${lv + 1}` : '新規サブ武器';
    desc = d.lvText[lv];
  } else {
    name = '休息'; glyph = '癒'; type = '回復'; desc = S.allies.length ? '自分と参戦中の仲間のHPを全回復する' : 'HPを全回復する';
  }
  const ev = !P.evo && !S.endless && EVOS[P.cls.id][evoPathOf(o)];
  return `<button type="button" class="card" data-i="${i}" aria-pressed="false" style="--tone:${color}">
    <span class="rune">${glyph}</span>
    <span class="choice-info">
      <span class="choice-title"><b>${name}</b>${affinity ? '<em>得意</em>' : ''}</span>
      <span class="choice-desc">${desc}</span>
      <span class="choice-type">${type}${ev ? `<span style="color:${ev.look.aura}">${ev.names[0]} +1</span>` : ''}</span>
    </span>
    <kbd aria-hidden="true">${i + 1}</kbd>
  </button>`;
}

// 選択中の1点を仮に加算。確定するまでは能力・進化の状態を変えない。
function levelForecast(choice) {
  if (P.evo) {
    const next = P.evoS < EVO_MAX;
    return `<p>${next ? `次の進化　Lv.${EVO_LVS[P.evoS]}` : '最終進化'}<b style="color:${P.evo.look.aura}">${evoName(P.evo, P.evoS + (next ? 1 : 0))}</b></p>`;
  }
  if(S.endless)return '<p>Lv.10で進化（選択済み）<b>'+EVOS[P.cls.id][evoLead()].names[0]+'</b></p>';
  const paths = EVOS[P.cls.id], scores = evoScores(), path = evoPathOf(choice);
  if (path >= 0) scores[path]++;
  const lead = scores.some(Boolean) ? evoLead(scores, path >= 0 ? path : P.evoLast) : -1;
  const name = lead < 0 ? '未定' : paths[lead].names[0];
  const tie=lead>=0&&scores.filter(v=>v===scores[lead]).length>1;
  return `<p>Lv.${EVO_LVS[0]} の進化予想<b>${name}</b></p>
    ${tie?'<small class="tie-note">同点は直近の選択を優先。該当なしは左から。</small>':''}
    <div class="path-scores">${paths.map((ev, i) =>
      `<span class="${lead === i ? 'leading' : ''}" style="--tone:${ev.look.aura}">${ev.names[0]} <b>${scores[i]}</b></span>`).join('')}</div>`;
}
let luLvNow = 1, luSelected = -1, luTimer;
function selectChoice(i) {
  if (S.mode !== 'levelup' || !luChoices[i]) return;
  luSelected = i;
  const cards = $('luCards').children;
  for (let k = 0; k < cards.length; k++) cards[k].setAttribute('aria-pressed', k === i);
  $('luEvo').innerHTML = levelForecast(luChoices[i]);
  $('luConfirm').textContent = cards[i].querySelector('b').textContent + 'に決定';
  $('luConfirm').disabled = !luReady;
}
function openLevelUp(restored) {
  S.mode = 'levelup';
  if(!restored) S.pending--;
  KEYS.clear(); JOY.on = false;
  luChoices = restored || rollChoices();
  luLvNow = Math.min(P.lv,90) - S.pending;
  luSelected = -1; luReady = false;
  $('luLv').textContent = `Lv.${luLvNow - 1} → ${luLvNow}`;
  $('luHint').textContent = S.pending ? `このあとも ${S.pending} 回強化できます` : '強化を1つ選びましょう';
  if(Voyage.teach('level'))$('luHint').textContent='カードを1枚選び、下のボタンで決定';
  $('luKeys').textContent = luChoices.length > 1 ? `1〜${luChoices.length}` : '1';
  $('luEvo').innerHTML = levelForecast();
  $('luCards').innerHTML = luChoices.map(choiceHtml).join('');
  $('luConfirm').textContent = '強化を選んでください';
  $('luConfirm').disabled = true;
  $('hud').inert = true;
  $('levelup').hidden = false;
  $('luCards').scrollTop = 0;
  $('levelup').focus({preventScroll:true});
  clearTimeout(luTimer);
  luTimer = setTimeout(() => {
    luReady = true;
    $('luConfirm').disabled = luSelected === -1;
  }, 280);
}
function choose(i) {
  if (!luReady || S.mode !== 'levelup') return;
  const o = luChoices[i];
  if (!o) return;
  luReady = false;
  $('hud').inert = false;
  applyChoice(o);
  $('levelup').hidden = true;
  renderSubIcons();
  if (canEvolve(luLvNow)) openEvolve(evolve());
  else if (S.pending > 0) openLevelUp(); else S.mode = 'play';
  writeSave();
}

// ---------- 進化 ----------
function openEvolve(ev) {
  S.mode = 'evolve'; KEYS.clear(); JOY.on = false;
  const L = EVOS[P.cls.id], sc = evoScores(), s = P.evoS;
  $('evoKick').textContent = `Lv${EVO_LVS[s - 1]}　進化 ${EVO_ROMAN[s]}${s === EVO_MAX ? '・最終段階' : ''}`;
  $('evoTitle').textContent = evoName(ev, s);
  $('evoTitle').style.color = ev.look.aura;
  if (EVO_LVS[s - 1] === Allies.unlock) {
    const joined = P.cls.id === 'assassin' ? `忍びが参戦！ ${Allies.splitSeconds}秒ごとに分身` : '仲間が参戦！';
    $('evoDesc').innerHTML = `<span class="ally-join"><strong>${joined}</strong>${S.allies.map(({role}) =>
      `<b>${allyIcon(role, false)}<span>${role.before || role.name}${allyStars(role)}</span></b>`).join('')}</span>`;
  } else if (EVO_LVS[s - 1] === Allies.evolveAt) {
    const active = S.allies.filter(slot => slot.unit);
    const waiting = active.length < S.allies.length ? '<small>退場中の枠には進化した仲間が参戦します</small>' : '';
    $('evoDesc').innerHTML = `<span class="ally-ascent"><strong>${active.length ? '仲間も進化！' : '仲間の進化を解放！'}</strong>${active.map(({role}) =>
      `<span>${allyIcon(role, false)}<i>›</i>${allyIcon(role)}<span><b>${role.name}　${role.skill}</b>${role.desc}</span></span>`
    ).join('')}${waiting}</span>`;
  } else {
    $('evoDesc').textContent = s === 1 ? `${P.cls.name}が${evoPathName(ev)}を歩み始めた。${ev.desc}`
      : `${evoName(ev, s - 1)}が、さらなる力に目覚めた。`;
  }
  $('evoGain').innerHTML = evoStageLines(ev, s).map(([t, x]) =>
    `<li${t === '得意' || t === '極み' ? ' class="gainaff"' : ''}><span class="tagl">${t}</span><span>${x}</span></li>`).join('')
    + `<li><span class="tagl">回復</span><span>${EVO_LVS[s - 1] >= Allies.unlock ? '自分と参戦中の仲間の' : ''}HPが全回復した</span></li>`;
  $('evoChain').innerHTML = chainHtml(ev, s, s);
  $('evoPaths').innerHTML = s > 1 || S.endless ? '' : `<span class="tagl">選んだ道の点数</span>` + L.map((e, i) =>
    `<span class="evp${e === ev ? ' on' : ''}" style="--c:${e.look.aura}">${e.names[0]} <b>${sc[i]}</b></span>`).join('');
  paintHero($('evoFrom'), P.cls.id, 0, s > 1 ? ev : null, s - 1);
  paintHero($('evoTo'), P.cls.id, 0, ev, s);
  $('evolve').style.setProperty('--aura', ev.look.aura);
  $('evolve').hidden = false;
  $('evoBody').scrollTop=0;
  $('evoMore').hidden=true;
  syncEvoScroll();
  const rec = SAVE.evos[P.cls.id] = SAVE.evos[P.cls.id] || {};
  if ((rec[ev.id] || 0) < s) { rec[ev.id] = s; writeSave(); }
  sfx('evolve');
  $('btnEvoOk').disabled = true;
  setTimeout(() => { $('btnEvoOk').disabled = false; }, 600);
}
function syncEvoScroll(){
  const body=$('evoBody');
  if(!body.clientHeight)return;
  const more=$('evoMore');
  const left=body.scrollHeight-body.scrollTop-body.clientHeight;
  more.hidden=body.scrollHeight<=body.clientHeight+1;
  more.disabled=left<=2;
  more.textContent=more.disabled?'ここまでが今回の進化です':'進化の続き ↓';
}
function closeEvolve() {
  if ($('btnEvoOk').disabled || S.mode !== 'evolve') return;
  $('evolve').hidden = true;
  renderSubIcons();
  const s = P.evoS;
  banner(`進化 ${EVO_ROMAN[s]}`, `${s > 1 ? evoName(P.evo, s - 1) : P.cls.name} → ${evoName(P.evo, s)}`, true);
  if (S.pending > 0) openLevelUp(); else S.mode = 'play';
  writeSave();
}

function affinityReport(open=false){
  const total=P.aff.reduce((n,ty)=>n+(S.affinity[ty]?.casts||0),0);
  return '<details class="aff-report"'+(open?' open':'')+'><summary>得意属性の効果 <b>得意技 '+total.toLocaleString('ja-JP')+'回</b></summary>'+
    '<p>得意属性のダメージ ×'+Number(P.st.affMult.toFixed(2))+(P.mastery>=8?'　得意技の威力 +5%':'')+'<br>同じ得意属性で'+AFF_HITS+'回命中すると自動発動。再使用は属性ごとに'+AFF_WAIT+'秒。継続ダメージと得意技の追撃は回数に含みません。</p>'+
    P.aff.map(ty=>{
      const stat=S.affinity[ty], skill=AFF_SKILLS[ty];
      return '<div>'+badge(ty)+'<strong>'+skill.name+'</strong><small>発動 '+(stat?.casts||0)+'回</small><p>'+skill.desc+'</p></div>';
    }).join('')+'</details>';
}
// ---------- 一時停止 ----------
// ボス報酬と一時停止で共通の確認。確定前は箱を開けず、セーブも変更しない。
function confirmReturn(fromChest=false) {
  if(S.practice){Guild.finish(S.practice.war?'挑戦終了':'訓練終了');return;}
  if($('returnDialog').open)return;
  if(fromChest){
    if(S.mode!=='play'||!S.isBoss||S.cleared!==S.floor||!chestWaiting())return;
    openPause();
  }
  if(S.mode!=='paused')return;
  const dialog=$('returnDialog'), plan=returnPlan();
  const money=n=>n.toLocaleString('ja-JP')+' G';
  const row=(k,v)=>'<div><span>'+k+'</span><b>'+v+'</b></div>';
  const carried=Object.entries(S.carried||{}).map(([slot,n])=>Forge.equipment(P.cls,slot,n).name);
  const count=salvageable().length;
  const sort=$('returnSort');
  sort.hidden=!count;
  sort.textContent='装備を整理　かばんの'+count+'点を確認';
  sort.onclick=()=>{
    if(!dialog.open||S.mode!=='paused')return;
    dialog.onclose=null;
    dialog.close();
    openBag(fromChest?'returnChest':'returnPause');
    bagPage('salvage');
    reviewSalvage(salvageable(),false);
  };
  $('returnTitle').textContent='W'+S.floor+'　ここで帰還しますか？';
  $('returnContents').innerHTML=row('今回の獲得合計','+'+money(plan.total))+
    row('突破・初回報酬',money(S.bounty))+row('宝箱のゴールド',money(S.chestGold))+
    (plan.mastery?row('熟練度報酬',money(plan.mastery)):'')+(plan.bonus?row('踏破ボーナス',money(plan.bonus)):'')+
    row('通常装備 '+plan.count+'点を換金',money(plan.sale))+row('未開封で保管',plan.boxes+'箱')+
    (S.smithLoot?row('分解素材',Forge.earned(S.smithLoot)):'')+
    (S.relicDrops.length?row('獲得した秘宝',S.relicDrops.length+'個'):'')+
    (carried.length?'<p>持ち帰る鍛冶装備　'+carried.join('・')+'</p>':'')+
    (S.newEndless?'<p>'+evoName(P.evo,EVO_MAX)+'の無限編を解放しました。</p>':'')+
    (S.lastFind?'<p>確保済み　'+Abyss.key(S.lastFind.id)+'</p>':'')+
    (S.clue?'<p class="loss">未確保の「'+Abyss.key(S.clue.id)+'」を失います。</p>':'')+
    '<p>通常装備はロック中も換金します。'+(count?'分解すると換金の代わりに経験値や素材を獲得します。':'')+'</p>'+
    (!S.cleared&&!plan.success?'<p class="loss">W1突破前の途中帰還では初期装備は換金されません。</p>':'');
  $('returnBack').textContent=fromChest?'宝箱に戻る':'戻る';
  dialog.onclose=()=>{if(!dialog.open&&fromChest&&S.mode==='paused')resume();};
  $('returnConfirm').onclick=()=>{
    if(!dialog.open||S.mode!=='paused')return;
    dialog.close();
    if(plan.success)Journey.returnAtGate();else onDeath(true);
  };
  dialog.showModal();
  $('returnContents').scrollTop=0;
}
function openPause() {
  if (!S || S.mode !== 'play') return;
  TreasureView.stopHaptics();
  Voices.stop();
  S.mode = 'paused'; KEYS.clear(); JOY.on = false;
  const rate = S.kills ? Math.round(S.affKills / S.kills * 100) : 0;
  const unopened=S.chestQueue.length+Number(S.chest?.opened===false);
  const role=P.evo ? evoName(P.evo, P.evoS)+' '+EVO_ROMAN[P.evoS] : P.cls.name;
  const training=S.practice&&!S.practice.war?Guild.measure():null;
  const summary=training?
    [['残り時間',training.left+'秒'],['累計ダメージ',training.total.toLocaleString('ja-JP')],['毎秒ダメージ',training.dps.toLocaleString('ja-JP')]]:
    [[S.endless?'無限編':'ウェーブ',S.floor],['生存時間',fmtTime(S.t)],['撃破',S.kills],['開封待ち',unopened+'個']];
  $('pauseSummary').classList.toggle('training',!!training);
  $('pauseSummary').innerHTML=`<p><strong>${role}　Lv.${P.lv}</strong><span>${Descent.subtitle()}</span></p>`+
    summary.map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join('');
  const risks=[];
  if(S.clue) risks.push('「'+Abyss.key(S.clue.id)+'」は未確保です。W'+S.clue.target+'のボスを倒す前に冒険を終えると失います。');
  if(Object.keys(S.carried||{}).length) risks.push('鍛冶装備は帰還で保持、戦闘不能で失います。');
  $('pauseRisk').textContent=risks.join(' ');
  $('pauseRisk').hidden=!risks.length;
  const entries=S.recentLoot||[];
  $('lootHistory').hidden=!entries.length;
  $('lootHistory').querySelector('summary span').textContent='直近の'+entries.length+'件';
  $('lootEntries').replaceChildren(...entries.map(({wave,time,message})=>{
    const li=document.createElement('li'), tag=document.createElement('small');
    tag.textContent='W'+wave+'　'+time;
    li.append(tag, message);
    return li;
  }));
  $('pauseBody').querySelectorAll('details[open]').forEach(d=>{d.open=false;});
  $('pauseStats').innerHTML = [
    ['職業',P.cls.name],['今回の突破報酬',S.bounty.toLocaleString('ja-JP')+' G'],
    ['宝箱のゴールド',S.chestGold.toLocaleString('ja-JP')+' G'],
    ['得意属性でのとどめ', rate + '%'], ['この冒険の熟練度', '+' + S.gain],
    ['サブ武器', P.subs.map(s => `${SUBS[s.id].name} Lv${s.lv}`).join('、') || 'なし'],
  ].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
  $('pauseEvo').innerHTML = affinityReport()+TreasureView.history() + (S.allies.length ? allyInfo(P.cls, true) : '') + (S.practice?'':evoMeterHtml()) + (P.trs.length
    ? `<div class="evometer pausetr"><p class="evohead">進化の特性</p>${P.trs.map(t => `<p class="small">・${evoTrText(t)}</p>`).join('')}</div>` : '');
  $('btnGiveUp').textContent=S.practice?'訓練終了':Journey.atGate()?'帰還':'途中帰還';
  $('btnSuspend').parentElement.hidden=!!S.practice;
  if(S.practice)$('pauseRisk').textContent='訓練中 ・ 所持品や冒険の進行には影響しません。';
  if(S.practice)$('pauseRisk').hidden=false;
  if(S.practice?.war){
    $('btnGiveUp').textContent='挑戦終了';
    $('pauseRisk').textContent=S.practice.war.id?'ここまでの戦績を送信します。挑戦から30分で送信期限が切れます。':'練習中です。戦績や挑戦回数には影響しません。';
  }
  Relics.link($('pauseRelics'));
  $('pause').hidden = false;
  $('pauseBody').scrollTop = 0;
  writeSave();
}
function resume() { $('pause').hidden = true; S.mode = 'play'; }

// ---------- 力尽きたとき ----------
function onDeath(gaveUp) {
  if(S?.practice){Guild.finish('戦闘不能');return;}
  if (!S || S.mode === 'dead') return;
  Voices.stop();
  S.mode = 'dead'; S.gaveUp=gaveUp;
  S.lostClue=S.clue; S.clue=null;
  for (const m of ['levelup', 'bag', 'pause', 'evolve']) $(m).hidden = true;
  JOY.on = false;
  const partial=partialMastery();
  S.gain += partial;
  const id = P.cls.id;
  const {before,after,gold:masteryBonus}=grantMastery(SAVE,id,S.gain);
  const b = SAVE.best[id];
  const rec = S.endless?S.endlessBest:!S.realm && !S.festival && (!b || S.floor > b.floor || (S.floor === b.floor && (b.legacy||S.t > b.time)));
  if(S.endless)SAVE.journeys[id].reached=Math.max(SAVE.journeys[id].reached,S.floor);
  else if (rec) SAVE.best[id] = { floor: Math.min(S.floor,Descent.end), time: Math.round(S.t), lv: P.lv, kills: S.kills };
  // 戦闘不能が確定した時点で一度だけ換金。結果の再表示では加算しない。
  Forge.settle(gaveUp || !!S.victory);
  const sale=Training.settle(gaveUp);
  Treasure.retainDrops();
  Adventure.record(sale.total+S.bounty+S.chestGold+masteryBonus);
  const saved=writeSave();
  burst(P.x, P.y, P.cls.look.body, 30);
  if(!S.victory&&!gaveUp)sfx('dead');
  setTimeout(() => showOver({ before, after, masteryBonus, partial, gaveUp, rec, sale, saved }), gaveUp ? 150 : 1100);
}
function showOver(o) {
  const rate=S.kills?Math.round(S.affKills/S.kills*100):0;
  const c=P.cls, m=o.after, up=m.lv>o.before.lv;
  const perks=masteryPerks(c.id).filter(p=>p.lv>o.before.lv && p.lv<=m.lv);
  const name=P.evo?evoName(P.evo,P.evoS):c.name;
  $('recordMark').hidden=!o.rec;
  $('overTitle').textContent=S.victory?(S.rank?'試練達成':S.realm||S.finds?'深淵から帰還':'深淵踏破'):o.gaveUp?'冒険を終了':'冒険の結果';
  if(S.festival&&S.victory)$('overTitle').textContent=S.festival.name+' 踏破';
  $('overSub').innerHTML=`<small><span id="resultArea"></span> ・ ${o.gaveUp||S.victory?'帰還':'力尽きた'}</small>
    <h3>${name} <span>Lv.${P.lv}</span></h3>
    <p>${P.evo?c.name+' ・ 進化 '+EVO_ROMAN[P.evoS]:'Lv.'+EVO_LVS[0]+'で初進化'}</p>`;
  $('resultArea').textContent=S.festival?.name||S.theme.name;
  $('overStats').innerHTML=`
    ${S.packed?'<div class="packed-record">今回の持ち帰り <b>'+S.packed+'個</b></div><button type="button" class="packed-count btn"></button>':''}
    <div class="run-metrics">
    <div><span>${S.endless?'無限編 到達':'ウェーブ'}</span><strong>${S.floor}</strong></div>
    <div><span>生存時間</span><strong>${fmtTime(S.t)}</strong></div>
    <div><span>撃破数</span><strong>${S.kills}</strong></div>
    </div><div class="run-extra"><span>ボス撃破 <b>${S.bossKills}体</b></span><span>得意属性で撃破 <b>${rate}%</b></span></div>
    ${affinityReport()}
    ${Forge.result()}
    ${Guild.enabled&&S.seasonAward?'<p class="scene-earned">月間目標を達成！ ギルドの「遠征」から限定背景を飾れます。</p>':''}
    ${Guild.enabled&&S.guildMedals?'<p class="scene-earned">遠征報酬　ギルド徽章 ＋'+Number(S.guildMedals)+'枚</p>':''}
    ${S.huntAwards?.length?'<details class="fold hunt-result" open><summary>討伐称号を獲得　'+S.huntAwards.length+'種</summary>'+
      S.huntAwards.map(t=>'<p>'+honorFrame(t)+'<span>'+t.monster+' '+t.need.toLocaleString('ja-JP')+'体</span></p>').join('')+'</details>':''}
    ${TreasureView.history()}`;
  if(S.packed){
    const button=$('overStats').querySelector('.packed-count');
    const refreshCount=()=>{
      const count=Treasure.entries().reduce((n,[,qty])=>n+qty,0);
      button.textContent='保管庫を開く　現在 '+count.toLocaleString('ja-JP')+'個';
    };
    refreshCount();
    button.onclick=()=>{
      $('friends').addEventListener('close',refreshCount,{once:true});
      $('openMarket').click();
    };
  }
  Adventure.report($('runAnalysis'),true);
  Abyss.result();
  $('overMastery').innerHTML=`<div class="reward-title"><h3>${c.name}の熟練度</h3><b>+${S.gain}</b></div>
    ${masteryBar(m)}
    ${up?`<p class="rank-up">レベルアップ　Lv.${o.before.lv} → Lv.${m.lv}</p>
      ${o.masteryBonus?'<p class="mastery-bonus">熟練度報酬　＋'+o.masteryBonus.toLocaleString('ja-JP')+' G</p>':''}
      <ul class="perks">${perks.map(p=>`<li class="got"><span>Lv.${p.lv}</span><div>${p.text}${p.title?honorFrame(p.title):''}</div></li>`).join('')}</ul>
      ${m.lv===MASTERY_MAX&&masteredJobs()===CLASSES.length?honorFrame({name:MASTERY_ALL_TITLE,rarity:4}):''}`:''}
    <details class="fold"><summary>熟練度の内訳</summary>
      <div class="gain-list"><span>ウェーブ突破 <b>+${S.gainFloors}</b></span><span>ボス撃破 <b>+${S.gainBoss}</b></span><span>最後のウェーブの進行 <b>+${o.partial}</b></span></div>
    </details>`;
  Relics.link($('overRelics'));
  Training.result(o.sale,o.gaveUp,o.masteryBonus);
  if (!o.saved) {
    const retry=document.createElement('button');
    retry.className='btn';retry.id='retrySave';
    retry.textContent='結果を保存できませんでした。再試行';
    retry.onclick=()=>{
      if(!writeSave(SAVE,true))return;
      retry.textContent='この端末に保存しました';
      retry.disabled=true;
    };
    $('saleTotal').append(retry);
  }
  $('btnRetry').textContent=S.festival?(Guild.enabled?'季節の遠征へ':'ホームへ戻る'):S.realm?Abyss.label(S.realm)+'に再挑戦':S.trial?'W1から試練に再挑戦':'W1から再挑戦';
  $('retryEndless').hidden=!S.endless&&!!(S.realm || S.trial || S.cleared<Descent.end || !Journey.endlessForm(c.id,P.evo?.id));
  if(!$('retryEndless').hidden)$('btnRetry').textContent='通常編 W1から';
  showScreen('over');
  $('resultBody').scrollTop=0;
  paintHero($('resultHero'),c.id,0,P.evo,P.evoS);
}

// ---------- 入力 ----------
function readInput() {
  let x = 0, y = 0;
  if (KEYS.has('KeyA') || KEYS.has('ArrowLeft')) x -= 1;
  if (KEYS.has('KeyD') || KEYS.has('ArrowRight')) x += 1;
  if (KEYS.has('KeyW') || KEYS.has('ArrowUp')) y -= 1;
  if (KEYS.has('KeyS') || KEYS.has('ArrowDown')) y += 1;
  if (x || y) { const m = Math.hypot(x, y); x /= m; y /= m; }
  if (JOY.on) {
    const dx = JOY.x - JOY.ox, dy = JOY.y - JOY.oy, m = Math.hypot(dx, dy);
    if (m > 8) { const k = Math.min(1, m / 55); x = dx / m * k; y = dy / m * k; }
  }
  INPUT.x = x; INPUT.y = y;
}
// 横向きの端末では案内だけを表示。戦闘の再開はプレイヤーに任せる。
const landscapePhone = matchMedia([
  '(orientation: landscape) and (any-pointer: coarse)',
  '(orientation: landscape) and (hover: none)',
  '(orientation: landscape) and (max-width: 960px) and (max-height: 540px)'
].join(', '));
function syncOrientation() {
  const notice = $('turnPhone');
  if (landscapePhone.matches) {
    if (notice.open) return;
    Voices.stop();
    KEYS.clear();
    JOY.on = false;
    INPUT.x = INPUT.y = 0;
    if (S?.mode === 'play') openPause();
    $('turnInfo').textContent = S?.mode === 'paused'
      ? '戦闘を一時停止しました。縦に戻してから再開できます。'
      : 'このゲームは縦画面専用です。';
    notice.showModal();
    return;
  }
  if (notice.open) notice.close();
  resize();
}

addEventListener('keydown', e => {
  if ($('turnPhone').open) { e.preventDefault(); return; }
  if ($('cloudPanel').open || $('returnDialog').open || $('modeDialog').open || $('abyssDoors').open || $('endlessDialog').open || $('leaderboard').open || S?.mode==='clue') return;
  if (!S || $('forgeTrip').open || $('town').open || $('townSheet').open || $('staleSave')?.open || $('friends').open || $('routeMap').open || $('soundRoom').open || $('gateDialog').open || $('salvageDialog').open || $('book').open || $('training').open || $('settings').open) return;
  if (S.mode==='bag' && e.target.closest?.('select') && !['KeyE','KeyI'].includes(e.code)) return;
  const k = e.key;
  if (S.mode === 'title') {
    if (k === 'Escape' && !e.repeat) {
      if (!$('select').hidden) $('selBack').click();
      else if (!$('home').hidden) $('homeBack').click();
    }
    if ((k === 'Enter' || k === ' ') && $('select').hidden && !e.target.closest?.('button')) {
      e.preventDefault();
      if (!e.repeat) $($('title').hidden ? 'btnDungeon' : 'btnStart').click();
    }
    return;
  }
  if (S.mode === 'levelup') { if (!e.repeat && /^[1-4]$/.test(k)) choose(+k - 1); return; }
  if (S.mode === 'evolve') { if (k === 'Enter' || k === ' ') { e.preventDefault(); closeEvolve(); } return; }
  if (S.mode==='play' && chestWaiting() && (k==='Tab' || (k===' ' && e.target.closest?.('#treasure')))) return;
  if (S.mode === 'play' && (k === ' ' || e.code === 'KeyK' || e.code === 'KeyJ')) { e.preventDefault(); activateSkill(); return; }
  if (k === 'Escape' || e.code === 'KeyP') {
    if (S.mode === 'play') openPause(); else if (S.mode === 'paused') resume(); else if (S.mode === 'bag') closeBag();
    return;
  }
  if (e.code === 'KeyE' || e.code === 'KeyI' || (k === 'Tab' && S.mode === 'play')) {
    if (S.mode === 'play') { e.preventDefault(); openBag('play'); } else if (S.mode === 'bag') { e.preventDefault(); closeBag(); }
    return;
  }
  KEYS.add(e.code);
  if (S.mode === 'play' && e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => KEYS.delete(e.code));
function pauseOnLeave() {
  KEYS.clear(); JOY.on = false;
  if (S && S.mode === 'play') openPause();
  else if (Adventure.active()) writeSave();
}
addEventListener('blur', pauseOnLeave);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseOnLeave(); });
cv.addEventListener('pointerdown', e => {
  if ($('turnPhone').open || !S || S.mode !== 'play' || chestWaiting() || JOY.on) return;
  JOY.on = true; JOY.id = e.pointerId; JOY.ox = JOY.x = e.clientX - canvasLeft; JOY.oy = JOY.y = e.clientY;
  try { cv.setPointerCapture(e.pointerId); } catch (_) { /* 無視 */ }
});
cv.addEventListener('pointermove', e => {
  if (!JOY.on || e.pointerId !== JOY.id) return;
  JOY.x = e.clientX - canvasLeft; JOY.y = e.clientY;
  const dx = JOY.x - JOY.ox, dy = JOY.y - JOY.oy, m = Math.hypot(dx, dy);
  if (m > 8 && !movedByTouch) { movedByTouch = true; $('moveHint').hidden = true; }
  if (m > 70) { JOY.ox = JOY.x - dx / m * 70; JOY.oy = JOY.y - dy / m * 70; }
});
const joyEnd = e => { if (e.pointerId === JOY.id) JOY.on = false; };
cv.addEventListener('pointerup', joyEnd);
cv.addEventListener('pointercancel', joyEnd);
cv.addEventListener('lostpointercapture', joyEnd);

// ---------- メインループ ----------
let last = performance.now(), lastPaintAt=last;
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if(document.hidden){requestAnimationFrame(frame);return;}
  if (S && !$('turnPhone').open) {
    if (S.mode === 'play') {
      readInput();
      Adventure.transaction(()=>{
        AutoSkill.tick();
        update(dt);
        if(S.practice&&!S.practice.war&&S.t>=60)Guild.finish('60秒の訓練終了');
        if (S.mode === 'play' && S.pending > 0 && (!S.chest || S.breakT < .15)) openLevelUp();
      });
    } else if (S.mode === 'dead') updateFx(dt);
    if (S.mode === 'clue') Abyss.explain();
    if (!Voyage.frame(now)) { requestAnimationFrame(frame); return; }
    const paintDt=Math.min(.09,(now-lastPaintAt)/1000);lastPaintAt=now;
    if (S.mode !== 'title' && !$('hud').hidden) draw();
    if (P && S.mode !== 'title' && !$('hud').hidden) updateHUD();
    TreasureView.frame();
    if ($('town').open && !$('townSheet').open && !$('courtyard').open && typeof Townsfolk !== 'undefined') Townsfolk.tick(paintDt);
    if ($('endlessDialog').open) drawEndless(now/1000);
    else if ($('training').open) paintHero($('trainHero'),selCls,now/1000);
    else if (S.mode === 'title' || $('book').open) Gallery.draw(now / 1000);
    if (!$('over').hidden) paintHero($('resultHero'),P.cls.id,now/1000,P.evo,P.evoS);
    if (S.mode === 'evolve' && P && P.evo) paintHero($('evoTo'), P.cls.id, now / 1000, P.evo, P.evoS);
  }
  // 音声デバイスや音源の問題でゲームループを止めない。
  GameMusic.tick();
  requestAnimationFrame(frame);
}

// ---------- ボタン ----------
function init() {
  if (saveReadProblem) {
    $('saveWarning').textContent=saveReadProblem+' 元の記録は上書きしません。今回は保存できません。';
    $('saveWarning').hidden=false;
    Adventure.offerRecovery();
  }
  if ('ResizeObserver' in window) observeHUD();
  addEventListener('resize', syncOrientation);
  landscapePhone.addEventListener('change', syncOrientation);
  $('turnPhone').addEventListener('cancel', e => e.preventDefault());
  initDemo();
  Relics.init();
  TreasureView.initHaptics();
  AutoSkill.init();
  const unlimited=GoldWallet.unlimited;
  $('homeTitle').textContent=unlimited?'開発版':'ホーム';
  Voyage.init();
  Guild.init();
  if(typeof CloudSave!=='undefined')CloudSave.init();
  Market.init();
  if(typeof Friends!=='undefined')Friends.init();
  else $('openFriends').hidden=true;
  Gallery.init();
  showScreen('title');
  syncOrientation();

  $('btnStart').onclick = $('selBack').onclick = ev => {
    // 自動再生が制限された端末では通常のゲーム開始操作で音声を有効にする。
    // 自動再生でBGMが始まっていても、最初の戦闘の前に効果音を準備する。
    unlockAudio();
    if(typeof CloudSave!=='undefined'&&CloudSave.blocked())return;
    if(Adventure.restore())return;
    showScreen('home');
    const key=ev?.currentTarget?.dataset.quest;
    if(key&&Guild.enabled){
      $('openMode').click();Guild.tab(1);
      const quest=[...$('guildContent').querySelectorAll('.g-hunt')].find(el=>el.dataset.quest===key);
      if(quest){
        quest.open=true;
        quest.querySelector('summary').focus({preventScroll:true});
      }
      return;
    }
    $('btnDungeon').focus({preventScroll:true});
  };
  $('homeBack').onclick = () => { showScreen('title'); $('btnStart').focus({preventScroll:true}); };
  $('btnDungeon').onclick = () => { renderSelect(); showScreen('select'); };
  function syncDisplay() {
    $('hud').classList.toggle('compact', !SAVE.detailHud);
    for (const id of ['detailHud','softEffects']) $(id).setAttribute('aria-checked', String(!!SAVE[id]));
  }
  syncDisplay();
  for (const id of ['detailHud','softEffects']) $(id).onclick=()=>{
    SAVE[id]=!SAVE[id];
    syncDisplay();
    $('displaySaveError').hidden=writeSave();
  };
  for (const link of document.querySelectorAll('#settings [data-jump]')) link.onclick=()=>{
    const field=$(link.dataset.jump);
    field.focus({preventScroll:true});
    field.scrollIntoView({block:'start'});
  };
  $('openSettings').onclick = $('pauseSettings').onclick = () => {
    $('soundResult').hidden=true;
    const account=typeof CloudSave!=='undefined'&&!!window.crypto?.subtle&&(!$('home').hidden||!!SAVE.social?.id);
    $('openCloud').hidden=!account;
    document.querySelector('[data-jump="openCloud"]').hidden=!account;
    Voyage.options();
    Adventure.report($('runHistory'));
    $('eraseSection').hidden=!account||$('home').hidden||!SAVE.social?.id||typeof Friends==='undefined';
    $('eraseSection').open=false;$('eraseConfirm').value='';$('eraseStatus').textContent='';
    AutoSkill.refresh();
    $('settings').showModal();
    $('settings').scrollTop=0;
  };
  $('muteAll').onclick=()=>{ AudioMix.toggleMute(); audioChanged(); };
  $('testSound').onclick=testSound;
  for(const key of ['music','sound','voice']){
    const slider=$(key+'Volume');
    slider.oninput=()=>{
      SAVE.levels[key]=slider.valueAsNumber;
      SAVE[key]=slider.valueAsNumber>0;
      AudioMix.refresh();unlockAudio();syncSoundSettings();
    };
    slider.onchange=()=>{
      audioChanged();
      if(key==='sound')sfx('item');
    };
  }
  $('closeSettings').onclick = () => $('settings').close();
  $('classGrid').onclick = e => {
    const b = e.target.closest('.ccard');
    if (!b) return;
    selCls = b.dataset.id;
    unlockAudio();
    Voices.play(selCls);
    renderSelect(false);
    $('classGrid').querySelector('.on').focus({preventScroll:true});
  };
  $('btnGo').onclick = Journey.launch;
  $('openEndless').onclick=()=>openEndless(selCls);
  $('retryEndless').onclick=()=>openEndless(P.cls.id,S.endless||P.evo?.id);
  $('closeEndless').onclick=()=>$('endlessDialog').close();
  $('btnPause').onclick = () => openPause();
  $('btnBag').onclick = () => openBag('play');
  $('btnSkill').addEventListener('pointerdown', e => { e.preventDefault(); activateSkill(); });
  $('btnSkill').onclick = e => { if (e.detail === 0) activateSkill(); };
  $('btnResume').onclick = resume;
  $('btnSuspend').onclick = () => Adventure.suspend();
  $('btnOpenBag').onclick = () => openBag('paused');
  syncSoundSettings();
  $('titleSound').onclick = $('btnSound').onclick = () => {
    SAVE.sound = !SAVE.sound;
    if(SAVE.sound && !SAVE.levels.sound)SAVE.levels.sound=75;
    audioChanged();
    if (SAVE.sound) sfx('item');
  };
  $('titleVoice').onclick = $('btnVoice').onclick = () => {
    SAVE.voice = !SAVE.voice;
    if(SAVE.voice && !SAVE.levels.voice)SAVE.levels.voice=75;
    audioChanged();
    if (P && SAVE.voice)Voices.prepare(P.cls.id);
  };
  $('titleMusic').onclick = $('btnMusic').onclick = () => {
    SAVE.music = !SAVE.music;
    if(SAVE.music && !SAVE.levels.music)SAVE.levels.music=65;
    audioChanged();
  };
  $('btnGiveUp').onclick=()=>confirmReturn();
  $('returnBack').onclick=()=>$('returnDialog').close();
  $('evoMore').onclick=()=>$('evoBody').scrollBy(0,Math.max(100,$('evoBody').clientHeight-36));
  $('evoBody').onscroll=syncEvoScroll;
  if('ResizeObserver' in window)new ResizeObserver(syncEvoScroll).observe($('evoBody'));
  $('luCards').onclick = e => { const b = e.target.closest('.card'); if (b) selectChoice(+b.dataset.i); };
  $('luConfirm').onclick = () => choose(luSelected);
  $('btnEvoOk').onclick = closeEvolve;
  initInventory();
  Town.init();
  Training.init();
  Journey.init();
  Abyss.init();
  SoundRoom.init();
  // 試聴用URLで起動したときはホーム曲を自動再生しない。
  AudioMix.arm();
  $('btnRetry').onclick = () => {
    if(S.festival){initDemo();showScreen('home');if(Guild.enabled)$('openMode').click();return;}
    startGame(P.cls.id,S.realm||S.trial);
  };
  $('btnResultHome').onclick=()=>{
    initDemo();showScreen('home');$('btnDungeon').focus({preventScroll:true});
  };
  $('btnToSelect').onclick = () => { initDemo(); renderSelect(); showScreen('select'); unlockAudio(); };
  requestAnimationFrame(frame);
}
init();
