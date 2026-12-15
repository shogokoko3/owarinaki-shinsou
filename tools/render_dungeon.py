"""Build the dungeon sound bank with Python 3.12, numpy, av and imageio-ffmpeg.
See README.md for CC0 sources. Run: python tools/render_dungeon.py SOURCE_DIR
The source directory contains tinysized.zip, fire0.zip, rock0.flac and magic0..6.ogg.
"""
import io
import json
import subprocess
import sys
import zipfile
from functools import lru_cache
from pathlib import Path

import av
import imageio_ffmpeg
import numpy as np

RATE = 32000
root = Path(__file__).resolve().parents[1]
src = Path(sys.argv[1])
foley = zipfile.ZipFile(src / 'tinysized.zip')
fire = zipfile.ZipFile(src / 'fire0.zip')
rng = np.random.default_rng(91824)


def samples(seconds):
    return round(seconds * RATE)


@lru_cache(None)
def read(name):
    if name.startswith('fire'):
        path = next(p for p in fire.namelist() if p.endswith(' ' + name[4:] + '-Audio.wav'))
        stream = io.BytesIO(fire.read(path))
    elif name.startswith('magic') or name == 'rock0':
        stream = str(src / (name + ('.ogg' if name.startswith('magic') else '.flac')))
    else:
        stream = io.BytesIO(foley.read('sfx-cc0/' + name + '.wav'))
    with av.open(stream) as f:
        resample = av.AudioResampler(format='fltp', layout='mono', rate=RATE)
        return np.concatenate([a.to_ndarray()[0] for z in f.decode(audio=0) for a in resample.resample(z)])


def fade(x, attack, release):
    for wave, seconds in ((x, attack), (x[::-1], release)):
        n = min(len(x), samples(seconds))
        wave[:n] *= np.sin(np.linspace(0, np.pi/2, n)) ** 2
    return x


def band(x, lo, hi):
    n = len(x) + 4096
    freq = np.maximum(1, np.fft.rfftfreq(n, 1/RATE))
    shape = 1/np.sqrt((1+(lo/freq)**6)*(1+(freq/hi)**6))
    return np.fft.irfft(np.fft.rfft(x, n)*shape, n)[:len(x)]


def peak_rms(x):
    # A sliding 40 ms window keeps the attack comparable across long and short tails.
    p = np.cumsum(np.r_[0., x*x])
    n = min(samples(.04), len(x))
    return np.sqrt(np.max(p[n:] - p[:-n]) / n)


def norm(x):
    p = peak_rms(x)
    if p < 1e-7:
        raise ValueError('Empty sample')
    return x/p


class Cue:
    def __init__(self, seconds):
        self.audio = np.zeros(samples(seconds))

    def add(self, at, wave, gain):
        start = samples(at)
        target = self.audio[start:start+len(wave)]
        target += norm(wave)[:len(target)] * gain

    def layer(self, name, gain=1, speed=1, start=0, at=0, lo=65, hi=10500,
              attack=.002, release=.065, length=None, reverse=False):
        dur = len(self.audio)/RATE-at if length is None else length
        raw = read(name)[samples(start):samples(start+dur*speed)]
        if reverse:
            raw = raw[::-1]
        y = np.interp(np.arange(0, len(raw), speed), np.arange(len(raw)), raw)
        self.add(at, fade(band(y, lo, hi), attack, release), gain)

    def body(self, at=0, power=.55, pitch=106, decay=.055):
        # A damped membrane behind the contact. Include the second mode for phone speakers.
        t = np.arange(samples(decay*7))/RATE
        phase = 2*np.pi*pitch*(t+.011*(1-np.exp(-t/.009)))
        x = np.sin(phase) + .54*np.sin(1.67*phase+.33) + .21*np.sin(2.44*phase)
        self.add(at, fade(x*np.exp(-t/decay), .003, .01), power)

    def resonate(self, at, freq, duration, volume, ratios=(1, 2.69, 4.12, 6.44)):
        # Struck glass / metal modes, each with its own slightly detuned partner.
        t = np.arange(samples(duration))/RATE
        x = np.zeros(len(t))
        for i, k in enumerate(ratios):
            if k*freq > 11500:
                continue
            phase = 2*np.pi*freq*k*t
            x += (np.sin(phase)+.49*np.sin(phase*1.004))*np.exp(-t*(5+1.6*i)/duration)/(1+i*.84)
        self.add(at, fade(x, .004, .02), volume)

    def finish(self, wet):
        # Irregular early reflections followed by a dark diffusion tail.
        n = len(self.audio)
        ir = rng.normal(size=min(n,samples(.85)))
        t = np.arange(len(ir))/RATE
        ir *= np.exp(-t/.136)*np.clip((t-.025)*54,0,1)
        ir = band(ir, 160, 4100)
        ir /= np.linalg.norm(ir)
        for delay, value in [(.017,.46),(.034,-.42),(.061,.33),(.105,-.25)]:
            ir[samples(delay)] += value
        size = n+len(ir)
        tail = np.fft.irfft(np.fft.rfft(ir,size)*np.fft.rfft(self.audio,size),size)[:n]
        x = fade(band(self.audio+tail*wet, 58, 11600), .0015, min(.18,n/RATE*.28))
        # Round only the very highest peaks, leaving comfortable encoding headroom.
        x = .77*np.tanh(norm(x)*.217)
        return fade(x*(.16/peak_rms(x)), .001, .008)


def cloth(c, i, weight=.4):
    c.layer('cloth-pouch-shake-0'+str(1+i%2), weight, 1.3, (.09,.015)[i%2], hi=4900)


def swing(c, i, speed=1):
    raw = ['tube-plastic-whoosh-01','tin-whistle-whoosh-01','tube-plastic-whoosh-02'][i]
    c.layer(raw, .91, speed, [0,.086,.009][i], lo=135, hi=6800, length=.26)
    c.layer('fire'+str([7,6,8][i]), .69, speed*1.15, hi=2400, length=.29)


def crack(c, i, at=.0, gain=.62):
    c.layer('wood-twigs-break-0'+str(i%2+1), gain, .49, [.055,.42][i%2], at, hi=6200, length=.29)


def strike(c, i, at=0, gain=.82, speed=1, *, muted=False):
    # Short contact for combos: stop the ring before the next hit or crit arrives.
    c.layer('sword-clash-0'+str([1,2,5][i]), gain, speed*.55, .016, at,
            hi=3200 if muted else 7400, length=.132 if muted else None)


def attack(c, key, i):
    speed = [1,.91,1.09][i]
    if key == 'cleave':
        swing(c,i,.91)
        cloth(c,i,.53)
        c.layer('seax-unsheathe-01',.38,1.2,.07,.021,lo=250)
        strike(c,i,.067,.25,.84)
    elif key == 'spirits':
        c.layer('fire'+str(6+i),.74,1.43,lo=280)
        c.layer('magic1',.49,.59*speed,.135,lo=305,hi=3300,attack=.04,release=.27)
        c.layer('water-drop-0'+str(1+i),.28,1.21,at=.068)
    elif key == 'arrow':
        c.layer('arrow-grab-from-quiver-01',.69,1.64,.057,lo=410)
        c.layer('arrow-feathers-01',.37,1.47,.008,.051,hi=7500)
        c.layer('wood-bowl-spoon-0'+str(1+i),.59,.71,[.017,.13,.061][i],hi=4900)
        c.resonate(.009,197*speed,.235,.85,(1,2.01,3.02,4.07,5.14,6.26,7.36))
    elif key == 'fireball':
        c.layer('fire'+str([1,13,17][i]),1,1.38,attack=.006,release=.25)
        c.layer('match-light-01',.38,speed,.03,hi=6400)
        c.layer('fire24',.22,speed,3+i,.042,lo=870,attack=.014)
    elif key == 'smash':
        swing(c,i,1.3)
        c.body(.046,.84,95*speed)
        c.layer('metal-hammer-hit-02',.56,.83*speed,0,.044,hi=2750,length=.17)
        c.layer('rock0',.6,1.34,.35,.056)
    elif key == 'stab':
        swing(c,i,1.57)
        c.layer('seax-unsheathe-02',.73,1.41,.09,.046,lo=240)
        c.layer('arrow-feathers-01',.58,1.46,.073,.075)
        strike(c,i,.096,.24,1.14,muted=True)
    elif key == 'iai':
        c.layer('seax-unsheathe-01',.72,1,.088,hi=4100,length=.2)
        swing(c,i,1.31)
        strike(c,i,.024,.38,muted=True)
        c.body(.031,.48,148*speed,.043)
        c.resonate(.034,830*speed,.18,.1,(1,1.51,2.02))
    elif key == 'flask':
        cloth(c,i,.61)
        c.layer('water-vial-fill-01',.63,1.51,.18+i*.3,.012,lo=240)
        c.layer('vial-glass-open-01',.71,speed,.02,.021)
        c.resonate(.044,1290*speed,.28,.38)

def impact(c, key, i):
    speed = [1,.88,1.12][i]
    c.layer('boots-leather-step-01',.52,speed,.019,hi=1200)
    if key == 'slash':
        c.layer('apple-cut-0'+str(i+1),1,.89,[.027,.196,.173][i])
        strike(c,i,0,.39)
    elif key == 'pierce':
        crack(c,i)
        c.layer('apple-cut-0'+str(i+1),.84,1.17,[.035,.213,.195][i],.019)
    elif key == 'blunt':
        c.layer('drawer-close-01',.86,speed,.102)
        c.layer('wood-bowl-spoon-04',.41,.55,at=.014)
        c.body(.018,.78,113*speed)
    elif key == 'fire':
        c.layer('fire'+str(7+i),1,1.24,hi=4600)
        c.layer('fire24',.45,1.6,2+i*.33,.015,lo=730)
    elif key == 'ice':
        crack(c,i,.007,1)
        strike(c,i,.018,.43,1.27)
        c.resonate(.032,1829*speed,.19,.26)
    elif key == 'thunder':
        c.layer('paralyzer-discharge-01',.82,.45,.03+i*.18,hi=6300,length=.16)
        c.layer('fire11',.74,speed,.061)
    elif key == 'holy':
        c.layer('metal-hammer-hit-01',.49,speed*.52,lo=380)
        c.layer('magic3',.4,.8,.23+i*.04,.029,release=.2)
    elif key == 'dark':
        c.layer('fire13',1,.83*speed,.022,hi=2100)
        c.layer('magic5',.5,.45,.3+i*.1,lo=120,hi=2700,reverse=True)
    elif key == 'critical':
        strike(c,i,0,.43,muted=True)
        crack(c,i,.012,.64)
        c.layer('rock0',.69,1.5,.42,.015)
        c.body(.006,1.1,108)


def vanish(c, key, i):
    speed = (1,.84)[i]
    if key == 'gel':
        c.layer('mud-steps-0'+str(3+i),.9,.75,[.26,.18][i],hi=5200)
        c.layer('water-vial-fill-01',.94,speed,.03+.19*i,.014,lo=180)
        c.layer('water-drop-02',.48,.68,at=.11)
    elif key == 'bone':
        crack(c,i,.0,.98)
        for n in range(3):
            c.layer('wood-bowl-spoon-04',.61-.17*n,.44+.17*n,0,.045+.065*n)
    elif key == 'stone':
        c.layer('rock0',1,speed,.28+.12*i)
        c.layer('drawer-close-01',.68,.63,.09,.06)
        c.body(.02,.48,82,.092)
    elif key == 'shade':
        c.layer('fire12',1,.82,.03,hi=3600)
        c.layer('magic0',.56,.49*speed,.14,reverse=True,attack=.06,release=.29)
    elif key == 'wing':
        c.layer('arrow-feathers-01',.81,speed)
        c.layer('cover-paper-tear-01',.57,1.5,.04,.02,hi=4000)
        c.layer('fire7',.73,1.2,.02)
    else:
        cloth(c,i,.71)
        c.layer('boots-leather-jump-01',.87,.79*speed,.048,.03)
        c.layer('soil-steps-01',.76,.95,.14+.65*i,.063)


def skill(c,key):
    if key == 'quake':
        c.layer('fire17',.72,1.32)
        c.layer('rock0',1.08,1.1,.235,.064)
        c.body(.092,.98,94,.142)
        c.layer('rock0',.54,.77,.28,.23,lo=180)
        crack(c,0,.1)
        crack(c,1,.32,.26)
    elif key == 'archon':
        c.layer('fire12',.8,1,hi=2600)
        c.layer('magic3',.42,.62,.11,.056,hi=1100,attack=.053,release=.42)
        c.layer('magic1',.43,.46,.23,.29,attack=.16)
        c.resonate(.26,392,1.35,.28)
        c.resonate(.45,589,1.16,.21)
    elif key == 'frostrain':
        c.layer('fire11',.91,.76,.025)
        for i in range(3):
            c.layer('arrow-feathers-01',.61-.095*i,1.38,.0,.04+i*.113)
            impact_at=.16+i*.17
            crack(c,i,impact_at,.61-.12*i)
            c.resonate(impact_at,[1240,1846,1570][i],.45,.23)
        c.layer('magic4',.31,.69,.19,.2,attack=.09)
    elif key == 'chain':
        c.layer('paralyzer-discharge-02',.65,.58,.39,hi=4100,length=.22)
        for i in range(3):
            c.layer('fire11',.8-.11*i,1.44-.19*i,.065,[.014,.11,.254][i])
        c.body(.088,1,103,.12)
        c.layer('fire16',.93,.86,.25,.107)
        c.layer('rock0',.48,.57,.4,.25,hi=1200)
    elif key == 'sanctuary':
        c.layer('metal-hammer-hit-02',.38,.59,hi=2000,length=.21)
        c.layer('fire10',.96,.82,.47,.01,hi=1800)
        c.layer('magic3',.24,.51,.1,.1,hi=950,attack=.06,release=.45)
        for i,hz in enumerate([294,440,588]):
            c.resonate(.042+.08*i,hz,.97,.32-.055*i,(1,2.01,3.02))
    elif key == 'shadow':
        swing(c,1,1.46)
        c.layer('magic5',.5,.56,.09,hi=1550,reverse=True,attack=.024,length=.61)
        c.layer('fire19',1,.82,.022,.04,hi=2100)
        c.layer('fire7',.71,.8,.019,.184)
        c.layer('seax-sheathe-01',.48,.79,.12,.2)
    elif key == 'raiko':
        swing(c,2,1.28)
        c.layer('paralyzer-discharge-02',.36,.44,.18,hi=3700,length=.17)
        strike(c,1,.038,.33,muted=True)
        c.layer('fire17',.94,1.11,.05,.074)
        c.body(.067,.73,106,.088)
        c.layer('rock0',.48,.93,.32,.12,hi=1400,length=.52,release=.24)
        c.layer('seax-sheathe-02',.68,1.1,.56,.48)
    elif key == 'frostfog':
        c.layer('vial-glass-uncork-01',.7,.84)
        c.layer('fire24',.69,speed=.73,start=4.44,at=.08,lo=380,attack=.08)
        c.layer('water-pour-01',.65,.51,.088,.068,lo=480,hi=5700)
        c.layer('magic6',.39,.38,.64,.12,attack=.06,release=.45)
        for i,f in enumerate([1433,1862,2077,1341]):
            c.resonate(.15+i*.133,f,.37,.23-i*.027)


def event(c,key,i):
    if key == 'hurt':
        c.layer('boots-leather-jump-01',.83,.84,.042)
        c.layer('drawer-close-01',1,.88+i*.14,.113)
        c.layer('quiver-leather-squeeze-01',.53,.86,.19,.04)
        strike(c,i,.02,.55,.76)
        c.body(.021,.73,121)
    elif key in ('boss','rage','defeatBoss'):
        falling = key=='defeatBoss'
        c.layer('rock0',.85,.68 if falling else .47,.37,.023)
        c.layer('fire16',1,.76,.31,.05)
        c.body(.052,.95,83,.166)
        if falling:
            c.layer('rock0',.78,.92,.26,.38,hi=1750,length=1.16,release=.38)
            c.layer('soil-steps-01',.38,.49,.13,.49,hi=2150)
            c.layer('metal-hammer-hit-02',.18,.77,at=.392,hi=1900,length=.19)
        elif key=='rage':
            c.layer('fire19',.95,.67,.0,.13)
            c.layer('rock0',.47,.68,.23,.086,hi=900,length=.43,reverse=True,attack=.12)
            c.body(.297,.91,128,.135)
        else:
            c.layer('metal-hammer-hit-02',.44,.51,at=.077,hi=1750,length=.25)
            c.resonate(.086,123,1.1,.58,(1,1.46,2.06,3.61))
    elif key=='warning':
        # Two rising drum strokes carry the warning on both headphones and phone speakers.
        c.layer('fire8',.68,.88,.026,.02,hi=2800,length=.57,release=.24)
        for at, pitch, gain in [(0,179,.82),(.132,269,1)]:
            c.body(at,gain,pitch,.047)
            c.layer('wood-bowl-spoon-04',gain*.38,pitch/370,at=at,hi=1520,length=.115)
            c.resonate(at+.008,pitch*3,.24,gain*.34,(1,1.5,2.02))
    elif key=='wave':
        c.layer('quiver-leather-squeeze-02',.73,1,.54)
        c.layer('boots-leather-jump-01',.84,.74,.037,.035)
        c.layer('handcuffs-metal-lock-02',.42,.62,0,.084,hi=5400)
    elif key=='dead':
        c.layer('rock0',.68,.49,.34)
        c.layer('seax-sheathe-02',.83,.67,.53,.07)
        c.layer('metal-hammer-hit-02',.57,.53,at=.16)
        c.body(.062,.73,86,.206)
        c.resonate(.23,147,1.62,.39)
    elif key=='equip':
        c.layer('quiver-leather-squeeze-01',.81,1.18,.14)
        c.layer('handcuffs-metal-lock-01',1,.59,.05,.05)
        c.layer('seax-sheathe-01',1.1,.87,.12,.052)
        c.layer('metal-hammer-hit-01',.27,1.08,at=.118)
    elif key=='salvage':
        crack(c,1)
        c.layer('metal-hammer-hit-02',.68,1.2)
        c.layer('coins-shake-01',.82,.55,.75,.07,hi=6800)
    elif key=='item':
        cloth(c,i,.8)
        c.layer('handcuffs-metal-open-01',.55,.74,.21,.02,hi=7200)
        c.layer('coinflip-01',.42,.63+.12*i,at=.044)
    elif key=='heal':
        c.layer('vial-glass-uncork-01',.77,1.13)
        c.layer('water-vial-fill-01',.56,1.54,.23,.033,lo=180)
        c.layer('magic1',.29,.82,0,.05,attack=.12,release=.19)
    elif key in ('rare','legend','lvl','evolve','seal','clear'):
        # Tactile transients, different contours, resonances mixed under the recordings.
        notes = {'rare':[658,987], 'legend':[493,739,987,1318], 'lvl':[392,587,784],
                 'evolve':[294,440,587,880,1175], 'seal':[523,784], 'clear':[440,660]}[key]
        if key in ('rare','legend'):
            c.layer('coinflip-01',.71,.77)
            c.layer('coins-shake-01',.51,.5,.72,.076)
        else:
            c.layer('fire13',.84,1.34 if key=='clear' else .86,hi=3000)
            c.layer('metal-hammer-hit-01',.32,.48,at=.032)
        c.layer('magic3',.35,.49,0,.037,attack=.098,release=.33)
        for j,n in enumerate(notes):
            c.resonate(.045+j*.084,n,.94,.43-.038*j)
        if key=='evolve':
            c.layer('fire10',.68,1.1,.36,.094)
            c.layer('magic1',.39,.78,at=.36,attack=.18)

def ambient(c, key, i):
    # Long, soft textures, in contrast to the short, dry contact sounds.
    c.layer('fire23',.52,.64,1.5+i*6,lo=88,hi=620,attack=.6,release=.82)
    if key == 'water':
        c.layer('water-pour-01',.33,.36,.14,lo=125,hi=2900,attack=.28,release=.6)
        for j in range(3):
            c.layer('water-drop-0'+str(j+1),.78-.135*j,.69+i*.24,0,.26+.77*j+i*.19*j)
    elif key == 'wind':
        c.layer('fire25',.67,.74,2.1+i*5.4,lo=206,hi=1680,attack=.65,release=.75,reverse=True)
        c.layer('floor-creak-01',.21,.37,.02,.42+i*.45,hi=1190,attack=.12)
    elif key == 'ember':
        c.layer('fire24',.76,.9,2.35+i*5,attack=.33,release=.7)
        for j in range(4):
            c.layer('match-light-01',.37,.67+j*.11,.038,.13+j*.78+i*.088,hi=4700)
    elif key == 'iceAir':
        c.layer('chimes-wood-rattle',.48,1.15,44.4+i*.63,lo=690,hi=4500,attack=.32,release=.72)
        c.layer('magic6',.24,.42,0,.12,attack=.65,release=.71)
    elif key == 'echo':
        c.layer('magic5',.31,.28,.012,.08,lo=175,hi=1400,attack=.62,release=.67,reverse=True)
        c.layer('metal-hammer-hit-02',.4,.25,.003,.39+i*.81,lo=161,hi=1250,attack=.064,release=.59)


# Each group has a fixed stride in milliseconds. Guard silence isolates neighbouring takes.
manifest = {}
pieces = [np.zeros(samples(.15))]
offset = 150


def write(func, key, duration, count, wet):
    global offset
    assert key not in manifest
    manifest[key] = [offset, duration, count]
    for i in range(count):
        c = Cue(duration/1000)
        if func is skill:
            func(c,key)
        else:
            func(c,key,i)
        pieces.extend([c.finish(wet), np.zeros(samples(.08))])
        offset += duration+80


for key in 'cleave arrow spirits fireball smash stab iai flask'.split():
    write(attack,key,515 if key in ('spirits','iai','fireball') else 385,3,.12)
for key in 'slash pierce blunt ice fire holy dark thunder critical'.split():
    write(impact,key,420 if key=='critical' else 295,3,.1)
for key in 'gel bone stone shade wing fall'.split():
    write(vanish,key,640 if key in ('shade','stone') else 440,2,.21)
for key in 'quake archon frostrain chain sanctuary shadow raiko frostfog'.split():
    write(skill,key,1610 if key in ('archon','sanctuary','frostfog') else 1280,1,.26)
for key in 'hurt boss rage defeatBoss warning wave clear dead equip salvage item heal rare legend lvl evolve seal'.split():
    ms = 1800 if key in ('boss','rage','defeatBoss','dead','evolve') else 1100
    if key in ('hurt','equip','salvage','item'):
        ms = 525
    write(event,key,ms,2 if key in ('hurt','item') else 1,.16 if ms<600 else .3)
for key in 'water ember wind iceAir echo'.split():
    write(ambient,key,3680,2,.45)

out = root/'audio'
# Short sync pulse outside every playable range. Some decoders retain MP3 priming frames.
pieces[0][samples(.03):samples(.032)] = .4*np.hanning(samples(.002))
pcm = np.concatenate(pieces).astype('<f')
assert np.isfinite(pcm).all() and abs(pcm).max() < 1
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-loglevel','error','-f','f32le',
                '-ar',str(RATE),'-ac','1','-i','pipe:0','-c:a','libmp3lame','-b:a','128k',
                '-y',str(out/'dungeon.mp3')], input=pcm.tobytes(), check=True)
(out/'dungeon.json').write_text('{\n'+',\n'.join('  '+json.dumps(k)+': '+json.dumps(v) for k,v in manifest.items())+'\n}'+'\n',encoding='utf8')
print(len(manifest),'cues,',sum(row[2] for row in manifest.values()),'takes,',len(pcm)/RATE,'seconds')
