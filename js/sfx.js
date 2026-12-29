'use strict';
// 音の素材と加工は tools/render_dungeon.py。宝箱には戦闘用ピアノを重ねる。
const SoundEffects = (() => {
  const climates = ['water','wind','ember','iceAir','echo','water','wind','ember','water','echo',
    'wind','echo','iceAir','water','ember','iceAir','echo','wind','wind','echo'];
  const deaths = {slime:'gel', skeleton:'bone', golem:'stone', bat:'wing', ghost:'shade', wisp:'shade'};
  // 1行は音量、最短の再生間隔（秒）、動作から聞こえるまでのずれ（秒）。
  const mix = {
    attack:[.24,.132], hit:[.19,.104,.035], critical:[.37,.235,.035], kill:[.17,.235,.083],
    hurt:[.39,.28], skill:[.38,.55], warning:[.43,.85], ambient:[.077,8],
    boss:[.53,1], rage:[.49,1], defeatBoss:[.48,1], dead:[.39,1],
    lock:[.26,.4], treasure:[.23,.6], unseal:[.27,.5],
    wave:[.19,.65], clear:[.21,.6], lvl:[.26,.65], evolve:[.36,1.1], seal:[.28,.4],
    rare:[.29,.62,.13], item:[.18,.19], equip:[.25,.12], salvage:[.15,.25], heal:[.17,.4]
  };
  let bank, loading, bus, waiting, retryAt = 0, seed = 0x5ac172;
  function random() {
    seed = Math.imul(seed,1664525)+1013904223 >>> 0;
    return seed / 4294967296; // 戦闘・ドロップと独立した乱数
  }
  async function read(file) {
    const url='audio/dungeon.'+file+(file==='bin'?'':'?v=hall2');
    const res=await fetch(url);
    if(!res.ok)throw new Error(String(res.status));
    return file==='json'?res.json():res.arrayBuffer();
  }
  function samples(cues,rate,data,shift) {
    for(const [start,ms,count] of Object.values(cues)) {
      const end=start+(ms+80)*count-80;
      if(start<100 || ms<=0 || count<1 || Math.round(end*rate/1000)+shift>data.length)throw new Error('length');
    }
    return {cues,rate,data,shift,clips:new Map()};
  }
  async function loadBank(ctx) {
    const packed=globalThis.BUNDLED_SE;
    // 同梱版はビルド時に同期済み。WebViewのMP3デコーダーを経由しない。
    if(packed) {
      try {
        const pcm=new Int16Array(await read('bin'));
        if(pcm.length!==packed.samples)throw new Error('incomplete PCM');
        return samples(packed.cues,packed.rate,pcm,0);
      }catch(_){ /* 同梱ファイルが欠けた場合は従来のMP3を使用 */ }
    }
    const [cues,buffer]=await Promise.all([packed?.cues||read('json'),read('mp3').then(data=>ctx.decodeAudioData(data))]);
    // デコーダーが先頭の短い同期信号を除去した場合にも、全SEを破棄しない。
    const data=buffer.getChannelData(0), rate=buffer.sampleRate;
    let marker=0;
    for(let i=1;i<rate*.115;i++)if(Math.abs(data[i])>Math.abs(data[marker]))marker=i;
    const delta=marker-Math.round(rate*.031);
    const shift=Math.abs(data[marker])>=.05 && Math.abs(delta)<=rate*.065?delta:0;
    return {...samples(cues,rate,data,shift),buffer};
  }
  // 長い音源を毎回シークせず、各テイクを最初の再生時にだけ切り出す。
  function clip(ctx,start,ms) {
    const {data,rate,shift,clips}=bank;
    if(!clips.has(start)){
      const offset=Math.round(start*rate/1000)+shift, length=Math.round(ms*rate/1000);
      const buffer=ctx.createBuffer(1,length,rate), dest=buffer.getChannelData(0);
      if(data instanceof Int16Array){
        for(let i=0;i<length;i++)dest[i]=data[offset+i]/32768;
      }else dest.set(data.subarray(offset,offset+length));
      if(clips.size>=32)clips.delete(clips.keys().next().value);
      clips.set(start,buffer);
    }
    return clips.get(start);
  }
  function prepare(ctx,retry=false) {
    if(bank)return true;
    if(!ctx || !SAVE.sound || document.hidden || (!retry&&Date.now()<retryAt))return false;
    if (!loading) {
      loading = loadBank(ctx)
        .then(loaded => {
          bank = loaded;
          const pending = waiting;
          waiting = null;
          if (pending && ctx === SND.ctx && performance.now() < pending.until) {
            play(pending.name, pending.variant);
          }
          return true;
        }).catch(() => {
          waiting = null;
          retryAt = Date.now()+10000;
          return false;
        }).finally(() => { loading = null; });
    }
    return loading;
  }
  function connect(ctx) {
    const input=ctx.createGain(), comp=ctx.createDynamicsCompressor(), out=ctx.createGain();
    comp.threshold.value=-18; comp.knee.value=8; comp.ratio.value=5;
    comp.attack.value=.003; comp.release.value=.15;
    input.connect(comp); comp.connect(out); out.connect(typeof AudioMix==='undefined'?ctx.destination:AudioMix.output('sound'));
    // 左右で到達時刻の違う短い反射音。低域と直接音は中央に残す。
    const bed=ctx.createGain(), room=ctx.createGain(), damp=ctx.createBiquadFilter();
    bed.connect(input);
    damp.type='lowpass'; damp.frequency.value=3600;
    room.connect(damp);
    if (ctx.createStereoPanner) {
      for (const [delay,pan,level] of [[.043,-.72,.13],[.076,.62,.092]]) {
        const tap=ctx.createDelay(.1), side=ctx.createStereoPanner(), gain=ctx.createGain();
        tap.delayTime.value=delay; side.pan.value=pan; gain.gain.value=level;
        damp.connect(tap); tap.connect(gain); gain.connect(side); side.connect(input);
      }
    }
    return {ctx,input,bed,room,out,last:{},prev:{},focusUntil:0};
  }
  function silence() {
    waiting=null;
    if (!bus) return;
    const {ctx,out}=bus;
    bus=null;
    out.gain.setTargetAtTime(0,ctx.currentTime,.006);
    setTimeout(()=>out.disconnect(),60);
  }
  function keyFor(name,variant) {
    if (name==='lock') return 'equip';
    if (name==='treasure') return 'item';
    if (name==='unseal') return 'seal';
    if (name==='attack'||name==='hit'||name==='skill') return variant;
    if (name==='kill') return deaths[variant] || 'fall';
    if (name==='rare' && variant>=4) return 'legend';
    if (name==='ambient') return climates[variant];
    return name;
  }
  // 錠の音から開封の上昇音型へ。大当たりは低音と和音を加え、封印解放で転調。
  function flourish(name,tier,start) {
    const {ctx,input,room}=bus;
    const channel=ctx.createGain();
    channel.gain.value=.76;
    channel.connect(input);channel.connect(room);
    const piano=(at,key,accent,len)=>BossPiano.strike(ctx,channel,start+at,key,len,accent);
    if (name==='lock') {
      if (tier) piano(.04,45,.88,.37);
      if (tier===2) {piano(.23,52,.7,.4);piano(.39,57,.6,.36);}
      return;
    }
    const secret=name==='unseal';
    const notes=secret ? (tier?[48,55,64,71,74,79,83,84]:[60,67,74,79,76]) :
      [[62,69,74],[50,57,65,69,76,81],[38,45,57,62,65,69,76,81,86]][tier];
    notes.forEach((key,i)=>piano(.025+i*.078,key,i===0?1.2:.85,.66));
    if (tier===2 || secret && tier) {
      const chord=secret?[48,67,76]:[50,69,77];
      chord.forEach(key=>piano(.71,key,.8,.94));
      if (typeof AudioMix!=='undefined') AudioMix.duck(.75,.56);
    }
  }
  function play(name,variant,point) {
    const ctx=SND.ctx;
    if (!SAVE.sound || !ctx || document.hidden || !mix[name]) return;
    if (!bank) {
      // 初回読み込み中の連打を後からまとめて再生しない。
      if (prepare(ctx) && !point && name!=='hit' && name!=='kill') {
        waiting={name,variant,until:performance.now()+(name==='ambient'?1600:260)};
      }
      return;
    }
    const key=keyFor(name,variant), cue=bank.cues[key];
    if (!cue) return;
    if (bus?.ctx!==ctx) bus=connect(ctx);
    const {last,prev,input,bed,room}=bus, now=ctx.currentTime;
    const [base,gap,delay=0]=mix[name];
    if (now-last[name] < gap) return;
    if (name==='hit' && now-last.critical<.145) return;
    if (name==='kill' && now-last.defeatBoss<.6) return;
    last[name]=now;
    if (name==='lock'||name==='treasure'||name==='unseal') flourish(name,variant,now);
    if (['skill','hurt','warning','boss','rage','defeatBoss','evolve','dead'].includes(name)) {
      // 発動と同時に命中した音や、すでに鳴っている環境音も滑らかに下げる。
      bus.focusUntil=Math.max(bus.focusUntil,now+(name==='hurt' ? .26 : .64));
      bed.gain.cancelScheduledValues(now);
      bed.gain.setTargetAtTime(.47,now,.012);
      bed.gain.setTargetAtTime(1,bus.focusUntil,.105);
    }

    // 抽選時はひとつ前の録音を除く。多数の敵を巻き込んだ際も耳に残る反復を防ぐ。
    const [first,ms,count]=cue;
    const take=prev[key]==null ? Math.floor(random()*count) : (prev[key]+1+Math.floor(random()*(count-1)))%count;
    prev[key]=take;
    const source=ctx.createBufferSource(), gain=ctx.createGain();
    source.buffer=clip(ctx,first+take*(ms+80),ms);
    const speed=count>1 ? .962+.076*random() : 1;
    source.playbackRate.value=speed;
    const incidental=['attack','hit','kill','ambient','item','heal','salvage'].includes(name);
    let level=base*(count>1 ? .9+.1*random() : 1);
    const target=incidental ? bed : input;
    if (name==='skill' && SAVE.voice) level*=.82;
    if (name==='kill' && point?.elite) level*=1.28;
    let pan=0;
    if (point && typeof P!=='undefined' && P) {
      const dx=point.x-P.x, distance=Math.hypot(dx,point.y-P.y);
      pan=Math.max(-.55,Math.min(.55,dx/445));
      level*=1/(1+Math.max(0,distance-125)*.0021);
    } else if (name==='ambient') pan=(random()-.5)*.82;
    source.connect(gain);
    gain.gain.value=level;
    if (pan && ctx.createStereoPanner) {
      const side=ctx.createStereoPanner();
      side.pan.value=pan; gain.connect(side); side.connect(target);
    } else gain.connect(target);
    if (name!=='hit' && name!=='kill') gain.connect(room);
    source.start(now+delay);
    source.stop(now+delay+ms/1000/speed);
    if(typeof AudioMix!=='undefined'){
      if(name==='defeatBoss')AudioMix.duck(.7);
      else if(name==='evolve'||name==='boss'||name==='rare'&&variant>=4)AudioMix.duck(.5,.58);
    }
    return true;
  }
  return {prepare,play,silence};
})();
