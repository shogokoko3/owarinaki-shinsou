'use strict';
// 風切り音、弦、金属、ガラスの倍音を重ねる。人声は使用しない。
const SoundEffects = (() => {
  // 敵の数に応じて音量が膨らまないよう、同系統の音を間引く。
  const gaps={attack:.13,hit:.112,critical:.21,kill:.21,hurt:.18,rare:.55,item:.14,
    heal:.35,salvage:.23,warning:1.1,ambient:8,lvl:.45};
  let bus, seed=0x5ac172;
  function rand01() {
    seed=Math.imul(seed,1664525)+1013904223>>>0;
    return seed/4294967296; // 戦闘やドロップの乱数とは分ける
  }
  function connect(ctx) {
    const input=ctx.createGain(), comp=ctx.createDynamicsCompressor(), out=ctx.createGain();
    comp.threshold.value=-18; comp.knee.value=8; comp.ratio.value=5;
    comp.attack.value=.003; comp.release.value=.16;
    out.gain.value=.72; // BGMと同時に鳴ってもピークに余裕を残す
    input.connect(comp); comp.connect(out); out.connect(ctx.destination);
    const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
    const data=noise.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=rand01()*2-1;
    return {ctx,input,out,noise,last:{}};
  }
  function silence() {
    if (!bus) return;
    const {ctx,out}=bus;
    bus=null;
    out.gain.setTargetAtTime(0,ctx.currentTime,.006);
    setTimeout(()=>out.disconnect(),60);
  }
  function play(name,variant) {
    const c=SND.ctx;
    if (!SAVE.sound || !c || document.hidden) return;
    if (bus?.ctx!==c) bus=connect(c);
    const {input,last,noise}=bus, now=c.currentTime;
    if (now-last[name] < (gaps[name]||.06)) return;
    if (name==='hit' && now-last.critical<.12) return;
    if (name==='warning' && now-last.rage<.6) return;
    last[name]=now;

    // 連打時に全く同じ響きにならないよう、接触音だけ高さと強さを少し変える。
    const touch=name==='attack'||name==='hit'||name==='kill'||name==='ambient';
    const pitch=touch ? .946+rand01()*.107 : 1;
    const vol=touch ? .86+rand01()*.14 : 1;
    function envelope(source,t,d,v,a) {
      const g=c.createGain();
      g.gain.setValueAtTime(0,t);
      g.gain.linearRampToValueAtTime(v*vol,t+a);
      g.gain.exponentialRampToValueAtTime(.00001,t+d);
      source.connect(g); g.connect(input);
    }
    function note(at,from,to,d,v,type='sine',a=.003) {
      const t=now+at, osc=c.createOscillator();
      osc.type=type;
      osc.frequency.setValueAtTime(from*pitch,t);
      osc.frequency.exponentialRampToValueAtTime(to*pitch,t+d);
      envelope(osc,t,d,v,a);
      osc.start(t); osc.stop(t+d+.005);
    }
    function air(at,from,to,d,v,a=.006,q=.86) {
      const t=now+at, src=c.createBufferSource(), f=c.createBiquadFilter();
      src.buffer=noise; f.type='bandpass'; f.Q.value=q;
      f.frequency.setValueAtTime(from*pitch,t);
      f.frequency.exponentialRampToValueAtTime(to*pitch,t+d);
      src.connect(f); envelope(f,t,d,v,a);
      src.start(t,rand01()*(2-d),d);
    }
    function ring(at,hz,d,v) {
      note(at,hz,hz*.998,d,v);
      note(at,hz*2.73,hz*2.72,d*.36,v*.27);
    }
    function chimes(freqs,gap,d,v,at=0) {
      freqs.forEach((f,i)=>ring(at+i*gap,f,d,v*(1-.06*i)));
    }
    function boom(at,v,d) {
      note(at,154,42,d,v,'triangle');
      note(at,87,37,d*1.25,v*.74);
      air(at,790,80,d*.81,v*1.35);
    }

    switch(name) {
      case 'attack':
        switch(variant) {
          case 'cleave':
            air(0,4200,330,.29,.111,.051);
            note(.035,352,94,.18,.043,'triangle');
            ring(.054,1211,.32,.019);
            break;
          case 'spirits':
            air(0,390,2600,.36,.069,.04);
            note(0,494,659,.34,.03,'sine',.03);
            ring(.064,988,.46,.015);
            break;
          case 'arrow':
            note(0,358,139,.19,.052,'triangle');
            note(.002,733,301,.12,.021);
            air(.014,4650,1050,.23,.075,.017,1.6);
            break;
          case 'fireball':
            air(0,440,2050,.4,.126,.056);
            air(.04,2640,340,.16,.049);
            note(.01,136,70,.32,.038);
            break;
          case 'smash':
            boom(0,.054,.34);
            ring(.024,426,.51,.025);
            break;
          case 'stab':
            air(0,5900,910,.115,.113);
            air(.051,3020,504,.13,.077);
            note(.031,529,129,.088,.033,'triangle');
            break;
          case 'iai':
            air(0,1350,5300,.134,.091,.017);
            ring(.018,1476,.52,.024);
            note(.027,2167,2093,.32,.013);
            break;
          case 'flask':
            ring(0,1129,.167,.034);
            ring(.032,1644,.22,.024);
            air(.05,1050,370,.23,.065,.034);
            note(.066,688,1180,.102,.019);
            break;
        }
        break;
      case 'hit':
        // 属性の質感を短く残し、主攻撃の音のために中域を空ける。
        if (variant==='ice') ring(0,1740,.16,.018);
        else if (variant==='fire') air(0,1550,170,.17,.082);
        else if (variant==='thunder') air(0,5200,800,.079,.067);
        else if (variant==='holy') ring(0,782,.23,.019);
        else if (variant==='dark') note(0,216,55,.22,.036);
        else air(0,variant==='blunt'?840:2820,420,.083,.068);
        note(0,187,78,.115,.033,'triangle');
        break;
      case 'critical':
        air(0,4020,220,.21,.11); ring(.013,1220,.35,.034); boom(.015,.065,.17);
        break;
      case 'kill':
        air(0,1200,122,.185,.058,.012);
        note(.015,310,79,.18,.025);
        break;
      case 'hurt':
        boom(0,.104,.33); air(.006,2420,410,.21,.115);
        note(.025,273,116,.215,.047,'triangle');
        break;
      case 'skill':
        air(0,370,2400,.33,.12,.15);
        switch(variant) {
          case 'ice':
            air(.16,4500,1700,.72,.108,.016,1.8);
            chimes([1175,1760,1397,2349],.045,.55,.035,.15);
            break;
          case 'thunder':
            for(const at of [.13,.172,.238])air(at,6400,410,.148,.153);
            boom(.22,.134,.79);
            break;
          case 'holy':
            chimes([392,587,784,1175],.064,1.2,.049,.07);
            note(.08,392,396,1.18,.032,'sine',.22);
            break;
          case 'dark':
            note(.04,94,366,.33,.082,'triangle',.13);
            air(.18,1820,150,.69,.139,.06);
            note(.18,219,41,.85,.093);
            break;
          default:
            boom(.13,.13,.67); boom(.288,.085,.79);
            air(.175,1690,235,.39,.115);
        }
        break;
      case 'rare':
        chimes(variant>=4?[784,1175,1568,2349]:[784,1175],.062,.66,.031,.068);
        break;
      case 'item':
        air(0,1120,580,.131,.07);
        chimes([659,988],.042,.23,.026);
        break;
      case 'equip':
        air(0,1030,177,.133,.118);
        air(.062,2080,514,.145,.102); ring(.065,783,.34,.031);
        break;
      case 'salvage':
        air(0,2300,407,.29,.087);
        chimes([1568,1047,784],.042,.17,.02);
        break;
      case 'heal':
        note(0,396,758,.46,.035,'sine',.042);
        ring(.098,988,.54,.022);
        break;
      case 'seal':
        chimes([440,660,880],.099,.64,.043);
        break;
      case 'lvl':
        chimes([392,587,784,988,1175],.063,.64,.045);
        break;
      case 'evolve':
        air(0,284,2360,1.39,.122,.42);
        chimes([196,294,392,587,784,1175,1568],.089,1.31,.054,.087);
        break;
      case 'wave':
        note(0,173,127,.49,.049,'triangle');
        ring(.088,392,.54,.026);
        break;
      case 'clear':
        chimes([392,494,587],.08,.45,.036);
        break;
      case 'boss':
        boom(0,.115,1.12); air(.028,360,97,1.55,.18,.095);
        ring(.145,213,1.46,.054); ring(.164,307,1.17,.038);
        break;
      case 'warning':
        air(0,580,2910,.331,.115,.12,1.7);
        ring(.092,517,.296,.042); ring(.183,517,.317,.031);
        break;
      case 'rage':
        air(0,257,2810,.63,.181,.142);
        boom(.13,.12,.55); boom(.289,.113,.78);
        break;
      case 'defeatBoss':
        // BGMの勝利の節に音程がぶつからないよう、崩れる音だけを重ねる。
        boom(0,.118,.59);
        air(.08,1680,106,.97,.149,.047);
        air(.221,3030,710,.86,.055,.042);
        break;
      case 'dead':
        boom(0,.092,.64);
        chimes([392,294,233,147],.21,1.43,.051,.089);
        break;
      case 'ambient': {
        // その区域の水滴・風・火の粉・氷晶・遠い反響。無限モードも風景に合わせる。
        const mood=['water','wind','ember','ice','echo','water','wind','ember','water','echo',
          'wind','echo','ice','water','ember','ice','echo','wind','wind','echo'][variant];
        if (mood==='water') {
          note(0,608,1084,.174,.02); note(.274,571,881,.204,.011);
          air(0,630,427,1.12,.022,.15);
        } else if (mood==='ember') {
          air(0,402,170,1.24,.058,.22);
          for (const t of [.05,.137,.49,.61])air(t,2400,830,.066,.034);
        } else if (mood==='ice') {
          ring(0,1651,1.47,.012); ring(.33,2472,.94,.007);
        } else if (mood==='wind') {
          air(0,311,877,1.82,.042,.42,2.5);
          air(.32,840,210,1.52,.04,.2);
        } else {
          ring(0,235,1.78,.019); ring(.368,352,1.49,.01);
        }
        break;
      }
    }
  }
  return {play,silence};
})();
