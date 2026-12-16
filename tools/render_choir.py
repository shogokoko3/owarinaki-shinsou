"""Original K–P home themes. Run with the sample directory described in README.
Only the finished stereo mixes are used by the game. No network access.
"""
from functools import lru_cache
from pathlib import Path
import re
import subprocess
import sys
import zipfile

import av
import imageio_ffmpeg
import numpy as np
import render_piano as piano

R = 44100
note = piano.note


@lru_cache(None)
def choir(section):
    # Ernesta Choir v1.0.0. The CC BY 4.0 vowel recordings are planar stereo floats.
    with zipfile.ZipFile(source / 'Ernesta_Choir_v1.0.0.zip') as z:
        data = z.read('Ernesta Choir/Instruments/' + section + '.fmsi')
    assert data.startswith(b'FMSINST1')
    bank = {}
    for m in re.finditer(rb'Ernesta_midi(\d+)[^.]+\.wav', data):
        frames = int.from_bytes(data[m.start()-4:m.start()], 'little')
        bank[int(m[1])] = np.frombuffer(data, '<f4', 2*frames, m.end()).reshape(2, frames)
    return bank


@lru_cache(None)
def orchestra(part):
    bank = {}
    for f in sorted((source/'VSCO').glob(part+'*.wav')):
        if part == 'Timpani':
            if 'v3_rr1' not in f.name:
                continue
            key = 41.45 if 'Timpani1' in f.name else 49.5
        else:
            k = re.search('_([A-G]#?[0-9])_', f.name)[1]
            if part == 'LLVln':
                # Solo violin filenames use concert octaves. Tune the sustained
                # centre of each bow, keeping the natural vibrato around it.
                cents = {'A3':2,'C4':20,'E4':4,'G4':-4,'C5':-2,'E5':5,'A5':-4,'C6':-10}
                key = note(k)+cents.get(k,0)/100
            else:
                key = note(k) + (-.085 if part == 'KSHarp' else 12)
            if part == 'susvib' and key > 57:
                continue
        with av.open(str(f)) as src:
            res = av.AudioResampler(format='fltp', layout='stereo', rate=R)
            x = np.concatenate([a.to_ndarray() for b in src.decode(audio=0) for a in res.resample(b)], 1)
        # Remove leading room tone while retaining the bow or hammer attack.
        start = np.argmax(abs(x).max(0) > .042*np.max(abs(x)))
        x = x[:, max(0, start-1200):]
        if part=='LLVln':
            # Narrow the widely spaced pair of mics, and soften the recorded
            # crescendo so that longer bow strokes never leap out of the mix.
            x = .36*x + .64*x.mean(axis=0)
            hop = R//4
            levels = np.array([x[:,i:i+hop].std() for i in range(0,x.shape[1],hop)])
            smooth = np.convolve(np.pad(levels,1,mode='edge'),[.24,.52,.24],mode='valid')
            gain = .10 / (np.maximum(smooth,levels.max()*.19)**.76 * levels.max()**.24)
            x *= np.interp(np.arange(x.shape[1]), (np.arange(len(gain))+.5)*hop, gain)
        else:
            x = x * (.1/x[:, :R].std())
        bank[key] = x
    return bank


def tune(bank, key, length, drift):
    root = min(bank, key=lambda n: abs(key-n))
    x = bank[root]
    step = 2**((key+drift-root)/12)
    at = np.arange(min(round(length*R), int((x.shape[1]-2)/step)), dtype='f') * step
    i = at.astype('i')
    frac = (at-i).astype('f')
    return x[:, i]*(1-frac) + x[:, i+1]*frac


class Score:
    def __init__(self, code, title, bpm, beats, rows):
        self.code, self.title, self.bpm, self.beats = code, title, bpm, beats
        self.rng = np.random.default_rng(ord(code)*1823)
        self.rows = [line.split() for line in rows.strip().splitlines()]
        # A slight breath at the end of each four-bar phrase. Align to MP3 frame boundaries.
        pulse = np.arange(beats*len(self.rows))/beats
        weight = 1 + .013*np.cos(2*np.pi*pulse/4) + .047*(pulse%4>3.32) + .060*(pulse>len(self.rows)-.65)
        self.time = np.r_[0, np.cumsum(weight)*30/bpm]
        self.size = round(self.time[-1]*R/1152)*1152
        self.time *= self.size/(R*self.time[-1])
        self.mix = {p: np.zeros((2,self.size),'f') for p in ['keys','choir','strings']}

    def clock(self, pulse):
        turn, phase = divmod(pulse, len(self.time)-1)
        return turn*self.time[-1]+np.interp(phase, np.arange(len(self.time)), self.time)

    def add(self, family, start, x, vol, pan):
        start = round(start*R) % self.size
        n = min(self.size-start, x.shape[1])
        x = x * (vol*np.array([[1-pan],[1+pan]],'f'))
        self.mix[family][:,start:start+n] += x[:,:n]
        if n<x.shape[1]:
            self.mix[family][:,:x.shape[1]-n] += x[:,n:]

    def play(self, instrument, pitch, at, beats, vol, pan=0, lag=0, swell=.5):
        if pitch=='.' or vol<=0:
            return
        key = note(pitch) if isinstance(pitch, str) else pitch
        start = self.clock(at)
        dur = self.clock(at+beats)-start
        drift = self.rng.uniform(-.026,.026)
        start += lag + self.rng.normal(0,.007)
        if instrument=='p':
            sample = piano.voice(key, 'H' if vol>1.07 else 'L')
            x = sample[:, :round(R*(dur+.65))].copy()
            family, attack, release = 'keys', .001, .58
            vol *= .42 if key>44 else .32
            # Tame the highly percussive D5–E5 sample group in the soft lead.
            if 74<=key<=76:
                vol *= .90 if self.code=='L' else .79
                attack=.007
            pan += np.clip((key-62)/125,-.15,.16)
        elif instrument=='glass':
            # Quiet water-glass overtones, tuned to the top piano note.
            t = np.arange(4*R)/R
            freq = 440*2**((key-69)/12)
            x = np.array([sum(.11*amp*np.sin(2*np.pi*freq*t*(ratio+side*.0014))*np.exp(-decay*t)
                       for ratio,amp,decay in [(1,1,1.33),(2.006,.27,2.1),(2.73,.18,3.7),(4.08,.1,6.3)])
                       for side in [-1,1]],'f')
            family, attack, release = 'keys', .023, .4
        elif instrument=='solo':
            family = 'strings'
            attack, release = min(.29,.30*dur)*swell, min(.37,.32*dur)
            start -= attack*.65
            # Change bows after a rest. Connected notes enter inside the stroke.
            off = int((.08 if swell>1 else .52+self.rng.random()*.6)*R)
            bank = orchestra('LLVln')
            x = tune({k:y[:,off:] for k,y in bank.items()},key,dur+.85*release,drift)
            x *= .83+.22*np.sin(np.linspace(0,np.pi,x.shape[1],dtype='f'))
        elif instrument in ('KSHarp','Timpani'):
            x = tune(orchestra(instrument),key,max(dur,2.4),drift)
            family, attack, release = 'keys', .001, .7
        else:
            vocal = instrument[0] in 'MF'
            if vocal:
                section = ('Female' if instrument[0]=='F' else 'Male')+' Choir '+instrument[1:]
                bank = choir(section)
                family = 'choir'
                attack = min(.65,dur*.37)*swell + .06
                release = min(.69,dur*.32)
            else:
                family = 'strings'
                bank = orchestra(instrument)
                attack, release = min(.63,dur*.34)*swell+.06, min(.52,dur*.34)
            x = tune(bank,key,dur+release*.61,drift)
            start -= min(.12,.42*attack)
            # The ensemble leans into the middle of the note, then makes space for the next breath.
            x *= .79+.23*np.sin(np.linspace(0,np.pi,x.shape[1],dtype='f'))
        na = min(x.shape[1],round(attack*R))
        nr = min(x.shape[1],round(release*R))
        x[:, :na] *= np.sin(np.linspace(0, np.pi/2, na))**2
        x[:, -nr:] *= np.cos(np.linspace(0, np.pi/2, nr))**2
        self.add(family,start,x,vol,pan)

    def melody(self, tune, levels):
        phrases = tune.strip().split('|')
        assert len(self.rows)==len(phrases)
        for i,phrase in enumerate(phrases):
            steps = phrase.split()
            assert len(steps)==self.beats,(i,steps)
            for j,chord in enumerate(steps):
                if chord in ('.','-'):
                    continue
                hold=1
                while j+hold<len(steps) and steps[j+hold]=='-':
                    hold+=1
                pitches = chord.split('+')
                for offset,key in enumerate(reversed(pitches)):
                    vel = levels[i//4]*(1.04 if j==0 else .91 if j%2 else 1)
                    vel *= self.rng.uniform(.93,1.06)*(.54 if offset else 1)
                    self.play('p',key,i*self.beats+j,min(hold+1.45,self.beats-j+.25),vel,lag=.034-.025*offset)

    def violin(self, phrases):
        # Independent solo part. Dashes sustain a bow, dots leave the phrase open.
        last = -1
        for bar, (level, phrase) in sorted(phrases.items()):
            line = phrase.split()
            assert len(line)==self.beats,(self.code,bar,line)
            for j,k in enumerate(line):
                if k in ('.','-'):
                    continue
                n=1
                while j+n<len(line) and line[j+n]=='-':
                    n+=1
                a = bar*self.beats+j
                self.play('solo', k, a, n, level*self.rng.uniform(.97,1.03), -.14,
                          lag=.04, swell=.58 if last==a else 1.15)
                last = a+n

    def render(self, excerpt_bars=0):
        master=np.zeros((2,self.size),'f')
        spacious=self.code!='L'
        for part, wet,tail,warm in [('keys',.50,5.5,.22),('choir',.89,6.8,.38),('strings',.64,5.2,.43)]:
            stem = self.mix.pop(part)
            if not spacious:
                wet *= .89
                tail *= .86
            master += piano.space(stem,self.rng,wet,tail,warm)
        master = np.tanh(master*.85)
        master *= .87/np.max(abs(master))
        cmd = [imageio_ffmpeg.get_ffmpeg_exe(),'-hide_banner','-f','f32le','-ar',str(R),'-ac','2','-i','pipe:0']
        data = master.T.astype('<f').tobytes()
        run = subprocess.run(cmd+['-af','ebur128','-f','null','-'],input=data,capture_output=True,check=True)
        loud=float(re.findall(r'I:\s*(-?[\d.]+) LUFS',run.stderr.decode(errors='ignore'))[-1])
        gain=min(6,-19-loud)
        out=piano.ROOT/'audio'/'piano'/(self.code+'.mp3')
        level=f'volume={gain:.2f}dB,alimiter=limit=0.85:level=0:latency=1'
        mp3=['-c:a','libmp3lame','-b:a','192k','-metadata','album=No Dawn Beneath the Gate','-metadata',
            'comment=Vowels from Ernesta Choir v1.0.0 by FUNtasia Audio (https://github.com/funtasiaaudio/Ernesta-Choir), '
            'based on VocalSet v1.1 by Julia Wilkins, Prem Seetharaman, Alison Wahl and Bryan Pardo '
            '(https://doi.org/10.5281/zenodo.1203819). CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ '
            'Edited, transposed, layered and reverberated in this recording.']
        subprocess.run(cmd+['-loglevel','error','-af',level,*mp3,'-metadata','title='+self.title,
            '-y',str(out)],input=data,check=True)
        if excerpt_bars:
            # Cut the solo opening from the uncompressed master, ending
            # just before the first bow and choir attack in the next bar.
            end=self.clock(self.beats*excerpt_bars)-.18
            subprocess.run(cmd+['-loglevel','error','-af',f'{level},afade=t=out:st={end-.71}:d=0.70',
                *mp3,'-metadata','title='+self.title+' – 七音の主題',
                '-y',str(out.with_name('abyss-motif.mp3'))],input=data[:round(end*R)*8],check=True)
        print(self.title,round(self.time[-1],2),'seconds',round(loud+gain,1),'LUFS',flush=True)


def sanctuary():
    # E minor. The initial upward sixth is answered a bar later, a step lower.
    s=Score('K','水底の聖堂',66,8,"""
E2 B2 G3 B3 F#4
C2 G2 E3 B3 E4
G2 D3 G3 B3 D4
D2 A2 F#3 A3 E4
A2 E3 G3 C4 E4
E2 B2 G3 B3 F#4
C2 G2 E3 G3 D4
B1 F#2 F#3 A3 D#4
E2 B2 G3 B3 E4
D2 A2 F#3 A3 E4
C2 G2 E3 B3 G4
G1 D2 G3 B3 F#4
A1 E2 A3 C4 E4
F2 C3 A3 C4 G4
C2 G2 G3 B3 E4
B1 F#2 A3 B3 D#4
E2 B2 G3 B3 G4
G2 D3 G3 D4 A4
C2 G2 E3 B3 G4
D2 A2 F#3 A3 F#4
A1 E2 G3 C4 E4
E2 B2 G3 B3 D4
C2 G2 E3 B3 D4
B1 F#2 F#3 B3 E4
""")
    s.melody("""
B4 - - G5 - F#5 E5 - | . . B4 E5 - - . . | A4 - - F#5 - E5 D5 - | . . A4 - B4 - - . |
C5 - E5 B4 - - A4 - | G4 - B4 - F#5 - E5 - | D5 - - . . G4 B4 C5 | B4 - - A4 - - . . |
B4 - E5 G5 - F#5 E5 B4 | A4 - D5 F#5 - E5 D5 - | G4+C5 - B4 G4 D5 - E5 - | B4 - - . . . D5 E5 |
A4+C5 - E5 B5 - A5 G5 - | A4+C5 - E5 G5 - - . . | G4+B4 - G5 E5 - D5 C5 - | F#4+A4 - D#5 - F#5 - - . |
B4+G5 - - B5 - A5 G5 F#5 | G4+D5 - - A5 - G5 F#5 D5 | E4+B4 - E5 G5 - D5 E5 - | F#4+A4 - D5 F#5 - - . E5 |
C5 - - E5 - B4 A4 - | G4 - B4 - E5 - D5 - | . . B4 G4 - - . . | F#4 - - . . . . .
""",[.77,.69,.83,.88,1.03,.62])
    for i,(bass,fifth,low,mid,top) in enumerate(s.rows):
        a=i*8
        amp=[.50,.67,.79,.86,1,.60][i//4]
        if i not in (0,2,3,22,23):
            s.play('p',bass,a,6.8,.44*amp)
            s.play('p',fifth,a+1.53,5.5,.28*amp)
        if i in (0,2,4,7,8,10,12,15,16,17,18,20,22):
            s.play('glass',note(top)+24,a+.07,6,.115*amp,.23)
        if i not in (0,3,7,13,21,23):
            for j,k in enumerate([fifth,low,mid,top]):
                s.play('KSHarp',k,a+[.08,1.02,2.05,3.04][j],6-j,.17*amp,-.22)
        if i in (1,3,5,7,9,11,14,16,18,20):
            for j,k in enumerate([mid,top,note(mid)+12]):
                s.play('KSHarp',k,a+5+j*.76,3,.10*amp,.28)
        # Breathing across bars: the alto and treble lines rarely attack together.
        open_vowel=i in (10,12,13,14,16,17,18,19)
        s.play('FAh' if open_vowel else 'FOoh',note(top)+12,a+.14,7.8,.267*amp,.13,swell=1.17)
        if i in (0,2,5,8,11,16,19):
            # A second distant treble sustains a common tone over the change of harmony.
            shared = {0:'B4',2:'D5',5:'G4',8:'E5',11:'G4',16:'G5',19:'A4'}[i]
            s.play('FOoh',shared,a+4.75,6.25,.112*amp,-.32,swell=1.55)
        if i!=23:
            s.play('MOh' if open_vowel else 'MOoh',mid,a+(1.3 if i%2 else .12),6.6,.31*amp,-.11,swell=1.10)
        if 3<i<22:
            s.play('MAh' if open_vowel else 'MOh',low,a+.03,6.9,.235*amp,.17,swell=1.17)
        if i in range(8,21):
            s.play('FOoh',note(mid)+12,a+3.12,4.8,.166*amp,-.27)
        if i<22:
            s.play('susvib',bass,a,7.8,.246*amp,.14,swell=1.36)
        if i in range(4,21):
            s.play('BKCtbss',note(bass)-(12 if note(bass)>=40 else 0),a,7.5,.18*amp,.0)
        if 8<=i<21:
            s.play('VlnEns',top,a+1.6,6.4,.135*amp,-.24,swell=1.5)
    # A single sustained violin takes the descending answer above the piano.
    for i,phrase in [(9,'A4 B4'),(10,'E5 D5'),(11,'B4 .'),(14,'B4 C5'),(15,'D#5 F#5'),
                     (16,'G5 E5'),(17,'D5 B4'),(18,'G4 B4'),(19,'D5 F#5'),(20,'E5 .')]:
        for j,k in enumerate(phrase.split()):
            s.play('VlnEns',k,i*8+4*j,4.2,.118,-.18)
    s.render()


def threshold():
    # D minor, a slow 6/8 procession. Pairs of lower voices call across the gate.
    s=Score('L','門が目覚める刻',84,6,"""
D2 A2 D3 A3 F4
D2 A2 D3 G3 E4
Bb1 F2 D3 A3 D4
A1 E2 E3 A3 C#4
D2 A2 F3 A3 E4
F2 C3 A3 C4 F4
Bb1 F2 D3 A3 D4
C2 G2 E3 G3 E4
G1 D2 G3 Bb3 D4
D2 A2 F3 A3 F4
Eb2 Bb2 G3 Bb3 G4
A1 E2 E3 G3 C#4
Bb1 F2 F3 A3 D4
C2 G2 G3 C4 E4
D2 A2 F3 A3 F4
A1 E2 E3 A3 E4
G1 D2 G3 Bb3 G4
Eb2 Bb2 G3 Bb3 F4
Bb1 F2 F3 D4 F4
A1 E2 G3 C#4 E4
D2 A2 F3 A3 F4
C2 G2 G3 C4 E4
Bb1 F2 F3 A3 D4
F2 C3 A3 C4 A4
G1 D2 G3 Bb3 G4
Eb2 Bb2 G3 D4 G4
A1 E2 G3 D4 E4
A1 E2 E3 C#4 E4
D2 A2 F3 A3 F4
C2 G2 E3 G3 E4
Bb1 F2 D3 A3 D4
A1 E2 E3 A3 C#4
G1 D2 D3 G3 Bb3
D2 A2 F3 A3 D4
Bb1 F2 D3 F3 A3
A1 E2 E3 A3 E4
""")
    s.melody("""
D4 - - . . A4 | D5 - - A4 - G4 | F4 - - . G4 A4 | E4 - - . . . |
A4 D5 - C5 - A4 | F4 A4 C5 F5 - E5 | D5 - - . A4 D5 | E5 - D5 G4 - . |
G4 Bb4 D5 A5 - G5 | F5 - D5 A4 - . | G4+Bb4 - Eb5 G5 - F5 | E5 - C#5 A4 - . |
F4 Bb4 D5 F5 - A5 | G5 - E5 C5 - G4 | A4 D5 F5 E5 - D5 | C#5 - - . A4 C#5 |
D5 G5 - Bb5 - A5 | G5 - F5 Eb5 - D5 | F4+Bb4 D5 F5 Bb5 - A5 | G5 - E5 C#5 - . |
F4+A4 D5 - F5 - A5 | G4+C5 E5 - G5 - E5 | F4+Bb4 D5 - F5 G5 A5 | C5+F5 - - C6 - A5 |
Bb4+G5 F5 D5 Bb4 D5 G5 | G4+Bb4 Eb5 G5 Bb5 - G5 | A4+D5 - E5 A5 - G5 | E4+C#5 - - . . . |
D4+A4 D5 - C5 - A4 | G4 C5 - E5 - G4 | F4 Bb4 D5 F5 - E5 | C#5 - - A4 - . |
D4 - - . . G4 | A4 - - F4 - D4 | . . F4 A4 - - | E4 - - . . .
""",[.66,.80,.83,.91,.87,1.04,1.02,.76,.56])
    for i,(bass,fifth,low,mid,top) in enumerate(s.rows):
        a=i*6
        amp=[.66,.72,.84,.92,.96,1.09,1.12,.75,.47][i//4]
        s.play('BKCtbss',bass,a,5.7,.219*amp,.04,swell=.4)
        s.play('susvib',note(bass)+(12 if note(bass)<36 else 0),a,5.7,.31*amp,.19,swell=.61)
        if i not in (3,11,19,27,31,35):
            s.play('p',bass,a,4.8,.53*amp)
            s.play('p',fifth,a+1,3.6,.42*amp)
            if 3<i<32:
                for j,k in enumerate([low,mid,fifth,low]):
                    s.play('p',k,a+2+j,1.85,amp*(.42 if j==1 else .27),-.04)
        if i in (0,4,8,10,12,16,17,20,22,24,25,26,28,32):
            s.play('Timpani',bass,a+.04,6,(.30 if i in (0,12,20,24) else .22)*amp)
        if i in (4,8,12,14,16,20,21,22,24,25,28):
            s.play('glass',note(top)+24,a+3,4,.125*amp,-.18)
        if i in (11,19,27):
            # The harp picks up into each new section, the last time in reverse.
            sweep = ['A2','E3','A3','C#4','E4','A4','C#5','E5']
            if i==27:
                sweep.reverse()
            for j,k in enumerate(sweep):
                s.play('KSHarp',k,a+3.62+j*.28,3,.144*amp,-.34+j*.076)
        if 7<i<32 and i!=27:
            pattern=[fifth,mid,top,note(low)+24,top,mid]
            for j,k in enumerate(pattern):
                s.play('KSHarp',k,a+j+.06,4.2,.129*amp,-.3)
        # Front and back rows of the choir answer on different pulses.
        if i<34:
            pattern=[(0,5.3)] if i%4 in (1,3) or i>=28 else [(0,2.42),(3,2.56)]
            for j,dur in pattern:
                vowel='Oh' if i<12 or i>=28 else 'Ah'
                s.play('M'+vowel,low,a+j,dur,.34*amp,-.13,swell=.43)
                s.play('MOoh' if i<8 or i>=28 else 'MOh',mid,a+j+.08,dur,.278*amp,.11,swell=.51)
        if i in (1,2,3) or 5<=i<=31:
            vowel='Ooh' if i<10 or i>=28 else 'Oh' if i<19 else 'Ah'
            s.play('F'+vowel,note(mid)+12,a+.48,5.5,.218*amp,.21,swell=.95)
        if 11<i<=27:
            s.play('FAh' if 20<=i<27 else 'FOoh',note(top)+12,a,5.8,.225*amp,-.22,swell=.64)
        if 4<=i<32 and i!=27:
            s.play('VlnEns',top,a,6,.17*amp,-.17,swell=1.06)
    for i,keys in [(6,'A4 F4'),(7,'E4 G4'),(8,'Bb4 A4'),(9,'F4 .'),
                   (12,'F5 D5'),(13,'C5 G4'),(14,'A4 D5'),(15,'C#5 E5'),
                   (16,'Bb4 D5'),(17,'G5 F5'),(18,'F5 D5'),(19,'C#5 .'),
                   (20,'D5 A4'),(21,'C5 E5'),(22,'F5 A5'),(23,'A5 G5'),
                   (24,'G5 D5'),(25,'Eb5 G5'),(26,'D5 E5'),(27,'C#5 .')]:
        for j,k in enumerate(keys.split()):
            s.play('VlnEns',k,i*6+j*3+.05,3.28,.154 if i>=12 else .10,-.28)
    s.render()


def moonlit_corridor():
    # A descending question in B minor. The harp answers the last two piano
    # notes from the other side of the hall. Only the inner voices change
    # underneath the repeated high F sharp in the opening four bars.
    s=Score('M','月影の回廊',64,8,"""
B1 F#2 D3 A3 F#4
G2 D3 B3 D4 F#4
D2 A2 F#3 A3 F#4
A1 E2 A3 C#4 F#4
E2 B2 G3 B3 E4
B1 F#2 F#3 D4 F#4
G2 D3 B3 D4 A4
F#2 C#3 F#3 A#3 E4
B1 F#2 D3 B3 F#4
A1 E2 E3 A3 C#4
G2 D3 G3 B3 D4
D2 A2 F#3 A3 E4
E2 B2 G3 B3 G4
C2 G2 E3 B3 E4
G1 D2 G3 B3 D4
F#2 C#3 E3 A#3 C#4
B1 F#2 F#3 D4 A4
A1 E2 A3 C#4 E4
G2 D3 B3 D4 F#4
D2 A2 F#3 A3 F#4
E2 B2 G3 B3 E4
B1 F#2 F#3 D4 F#4
G1 D2 G3 B3 D4
F#2 C#3 F#3 B3 C#4
""")
    s.melody("""
F#5 - C#5 D5 - - A4 - | B4 - - . . D5 A4 - | F#4 - A4 E5 - D5 - . | C#5 - - - . . . A4 |
B4 - G5 - F#5 E5 - D5 | F#5 - - . . B4 D5 - | E5 - D5 B4 - A4 B4 - | A#4 - - F#4 - - . . |
F#5 - C#5 D5 - A4 B4 D5 | E5 - A4 - C#5 - - . | D5 - B4 G4 - . B4 A4 | F#4+A4 - - - . . . . |
G4+B4 - E5 G5 - F#5 E5 B4 | E4+G4 - C5 B4 - - E5 - | G4+B4 - D5 A5 - G5 F#5 D5 | F#4+A#4 - - C#5 - - . . |
D5+F#5 - C#5 D5 - B5 A5 F#5 | A4+E5 - C#5 E5 - A5 - . | B4+F#5 - D5 B4 - A4 D5 E5 | A4+F#5 - - E5 D5 - A4 - |
G4+B4 - G5 - F#5 E5 - B4 | F#4 - D5 A4 - . . . | . . B4 - A4 - F#4 - | C#4 - - . . . . .
""",[.72,.76,.79,.83,.94,.60])
    echoes={0:'D5 A4',2:'E5 D5',4:'G5 E5',7:'C#5 A#4',
            9:'E5 C#5',11:'A4 F#4',13:'C5 B4',15:'C#5 A#4',
            17:'A5 E5',19:'F#5 D5',21:'D5 A4',23:'F#4 C#4'}
    for i,(bass,fifth,low,mid,top) in enumerate(s.rows):
        a=8*i
        v=[.61,.73,.66,.85,.96,.58][i//4]
        if i in echoes:
            for j,k in enumerate(echoes[i].split()):
                s.play('KSHarp',k,a+5.56+j*1.18,3.8,.215*v,.34)
        if i not in (0,3,7,11,15,22,23):
            s.play('p',bass,a+.025,6.75,.50*v)
            s.play('p',fifth,a+1.03,4.4,.31*v)
        if i in (0,4,6,8,12,16,18,21):
            s.play('glass',note(top)+24,a+.045,5,.120*v,-.18)
        if i in range(4,21) and i not in (7,11,15):
            for j,k in enumerate([fifth,low,mid,top]):
                s.play('KSHarp',k,a+1.93+.68*j,4,.14*v,-.27)
        if i<23:
            s.play('susvib',note(bass)+(12 if note(bass)<36 else 0),a+.10,7.73,.214*v,.16,swell=1.46)
        if 4<=i<=20 and i!=11:
            s.play('BKCtbss',bass,a,7.42,.176*v,.02,swell=1.08)
        if i not in (11,23):
            s.play('MOoh' if i<12 or i>=20 else 'MOh',mid,a+.15,7.4,.298*v,-.11,swell=1.22)
        if i in range(2,22):
            s.play('MOh',note(low)+(12 if note(low)<52 else 0),a+2.46,5.14,.19*v,.22,swell=1.43)
        # The choir moves underneath the piano during the reprise.
        if i!=11:
            high=note(top)+12 if i<16 or i>=20 else note(mid)+12
            s.play('FAh' if i in (12,14,16,17,18) else 'FOoh',high,
                   a+(.12 if i%2==0 else .83),7.02,.268*v,.08,swell=1.18)
        if i in (0,2,4,8,12,16,18,20):
            common={0:'B4',2:'A4',4:'B4',8:'E5',12:'G4',16:'A4',18:'D5',20:'B4'}[i]
            s.play('FOoh',common,a+5.3,5.9,.172*v,-.25,swell=1.58)
    for i,keys in [(5,'B3 D4'),(6,'E4 D4'),(7,'C#4 .'),(10,'B3 D4'),(11,'E4 F#4'),
                   (12,'G4 B4'),(13,'C5 B4'),(14,'A4 G4'),(15,'F#4 E4'),
                   (16,'D5 B4'),(17,'C#5 A4'),(18,'B4 D5'),(19,'A4 F#4'),(20,'E4 .')]:
        for j,k in enumerate(keys.split()):
            s.play('VlnEns',k,8*i+3.96*j,4.28,.146 if i>=12 else .103,-.25,swell=1.18)
    s.violin({
        0:(.234,'. . . . . F#4 - A4'),
        1:(.305,'B4 - - D5 - C#5 B4 -'),
        2:(.275,'A4 - - . . . . .'),
        3:(.280,'. . E5 - - C#5 A4 -'),
        4:(.215,'G4 - - - . . . .'),
        7:(.263,'. . . . C#5 - E5 -'),
        8:(.321,'D5 - - - C#5 - B4 -'),
        9:(.294,'A4 - - E5 - - C#5 -'),
        10:(.301,'D5 - B4 - - A4 F#4 -'),
        11:(.335,'E4 - - F#4 - A4 D5 -'),
        12:(.321,'B4 - - - . . . .'),
        14:(.293,'. . . . D5 - E5 -'),
        15:(.347,'F#5 - - E5 - C#5 - -'),
        16:(.358,'B4 - - F#5 - - E5 D5'),
        17:(.372,'C#5 - - E5 - F#5 A5 -'),
        18:(.355,'G5 - F#5 D5 - - . .'),
        19:(.293,'. . A4 - D5 - F#5 -'),
        20:(.285,'E5 - - D5 B4 - - .'),
        21:(.208,'. . . . F#4 - A4 -'),
        22:(.184,'B4 - - - . . . .')
    })
    s.render()


def falling_stars():
    # Three beats. The first, suspended B flat chord opens into G minor,
    # then the violin sings the refrain in the relative major.
    s=Score('N','星降る礼拝堂',68,6,"""
Bb1 F2 D3 A3 D4
F2 C3 A3 C4 F4
G2 D3 G3 Bb3 D4
Eb2 Bb2 G3 Bb3 F4
Bb1 F2 F3 Bb3 D4
D2 A2 F3 A3 F4
C2 G2 Eb3 Bb3 G4
F2 C3 G3 Bb3 F4
Bb1 F2 D3 A3 F4
D2 A2 F3 C4 E4
G1 D2 G3 Bb3 D4
Eb2 Bb2 G3 Bb3 G4
C2 G2 G3 C4 Eb4
Ab1 Eb2 G3 C4 Eb4
Eb2 Bb2 G3 Bb3 D4
F2 C3 A3 C4 F4
G1 D2 Bb2 Bb3 D4
F2 C3 G3 A3 E4
Eb2 Bb2 G3 D4 F4
Bb1 F2 D3 A3 D4
C2 G2 Eb3 Bb3 G4
D2 A2 F3 A3 E4
Eb2 Bb2 G3 Bb3 F4
F2 C3 A3 C4 F4
Bb1 F2 F3 D4 F4
F2 C3 A3 C4 E4
G1 D2 G3 Bb3 D4
Eb2 Bb2 G3 D4 G4
C2 G2 Eb3 Bb3 G4
Bb1 F2 D3 A3 D4
Eb2 Bb2 G3 Bb3 F4
F2 C3 G3 C4 F4
""")
    s.melody("""
D5 - - F5 C5 - | A4 - - G4 - A4 | Bb4 - F5 - D5 C5 | Bb4 - - . . . |
F4 - D5 - C5 Bb4 | A4 - F4 A4 - . | G4 Bb4 Eb5 G5 - F5 | C5 - - . . . |
D5 - G5 F5 C5 - | A4 - - C5 E5 - | D5 - A4 Bb4 D5 - | F5 - - . . D5 |
Eb5 - D5 C5 G4 - | C5 - Bb4 G4 Ab4 - | G4+Bb4 - G5 - F5 D5 | A4+C5 - - . . . |
G4+Bb4 - - . . . | F4+A4 - . C5 - . | G4 - Bb4 . . . | F4+A4 - - . . . |
Eb4+G4 - . Bb4 - . | F4+A4 - E5 - . . | G4 Bb4 D5 F5 - G5 | A4+C5 - . F5 - C5 |
Bb4+D5 - - F5 C5 - | A4 - C5 A5 - G5 | D5+F5 - Bb5 A5 G5 F5 | G4+Bb4 - G5 F5 D5 - |
C5 - - . . G4 | F4 - D5 - C5 A4 | Bb4 - - . G4 - | F4 - - . . .
""",[.71,.72,.79,.86,.48,.70,.91,.57])
    for i,(bass,fifth,low,mid,top) in enumerate(s.rows):
        a=6*i
        v=[.60,.65,.76,.82,.69,.82,.96,.56][i//4]
        if i not in (3,7,15,23,31):
            s.play('p',bass,a,5.4,.45*v)
            s.play('p',fifth,a+1.93,3.6,.34*v)
        # Stagger the plucks, leaving a different last note ringing each bar.
        if i not in (0,7,15,30,31):
            arpeggio=[fifth,low,mid,top,note(mid)+12,top]
            if i%2:
                arpeggio[2:]=[top,note(mid)+12,top,mid]
            for j,k in enumerate(arpeggio):
                if j in (1,4) and 16<=i<22:
                    continue
                s.play('KSHarp',k,a+j+.07,4.25,.151*v,-.28 if i%2 else .26)
        if i in (0,3,6,8,11,14,18,22,24,27,29):
            s.play('glass',note(top)+24,a+.18,4,.151*v,.25)
        if i in (3,7,15,23):
            for j,k in enumerate([top,mid,low,fifth]):
                s.play('KSHarp',k,a+3.81+.47*j,3.8,.191*v,.3-.18*j)
        if i not in (7,15,31):
            s.play('susvib',note(bass)+(12 if note(bass)<36 else 0),a,5.96,.195*v,.14,swell=1.23)
            s.play('MOoh',mid,a+.67,5.2,.26*v,-.13,swell=1.31)
        if 8<=i<=27 and i not in (15,19):
            s.play('BKCtbss',bass,a,5.45,.156*v,.01,swell=1.25)
        if 16<=i<22:
            # Keep the choir below the solo at the centre of the piece.
            s.play('FOoh',top,a+.11,5.75,.171*v,.25,swell=1.21)
        elif i!=31:
            s.play('FAh' if 23<=i<28 or i in (12,13,14) else 'FOoh',
                   note(top)+12,a+.10,5.97,.235*v,.18,swell=1.35)
        if 4<=i<=14 or 21<=i<=29:
            s.play('FOh' if 23<=i<28 else 'FOoh',note(mid)+12,a+2.17,4.25,.163*v,-.31,swell=1.15)
        if i in (0,2,4,6,10,12,14,18,22,24,26,28):
            common={0:'F4',2:'Bb4',4:'F4',6:'G4',10:'G4',12:'C5',
                    14:'F4',18:'D5',22:'F4',24:'C5',26:'G4',28:'Bb4'}[i]
            s.play('FOoh',common,a+3.28,5.26,.141*v,-.19,swell=1.24)
        if i in range(22,29):
            s.play('VlnEns',top,a+.01,6.07,.142*v,.28,swell=1.5)
    s.violin({
        1:(.225,'. . C5 - - A4'),
        2:(.251,'G4 - - . . .'),
        3:(.303,'G4 - Bb4 D5 - C5'),
        4:(.263,'Bb4 - - . . .'),
        6:(.231,'. . . G4 - Bb4'),
        7:(.301,'C5 - - A4 - C5'),
        8:(.259,'F4 - - . . .'),
        10:(.252,'G4 - - D5 - -'),
        11:(.281,'Eb5 - - D5 Bb4 G4'),
        12:(.253,'C5 - - . . .'),
        14:(.315,'. . Bb4 C5 D5 -'),
        15:(.342,'F5 - - C5 - A4'),
        16:(.394,'Bb4 - - D5 A4 -'),
        17:(.395,'G4 - - A4 C5 -'),
        18:(.413,'Bb4 - F5 - D5 C5'),
        19:(.365,'D5 - - C5 A4 -'),
        20:(.378,'G4 - C5 Eb5 - D5'),
        21:(.402,'F5 - - E5 - C5'),
        22:(.363,'D5 - - Bb4 G4 -'),
        23:(.309,'C5 - - . . .'),
        24:(.307,'F4 - Bb4 D5 - -'),
        25:(.301,'C5 - - F5 - E5'),
        26:(.314,'D5 - - . . .'),
        27:(.296,'Bb4 - G4 - F4 -'),
        28:(.267,'Eb4 - - G4 Bb4 -'),
        29:(.225,'D5 - - . . .'),
        30:(.218,'. . G4 - A4 Bb4'),
        31:(.197,'C5 - - . . .')
    })
    s.render()


def requiem():
    # A low C-minor choir, an unaccompanied violin response and an
    # ascending return. Let the last dominant resolve at the loop seam.
    s=Score('O','名もなき鎮魂歌',60,8,"""
C2 G2 Eb3 G3 D4
Bb1 F2 F3 Bb3 D4
Ab1 Eb2 G3 C4 Eb4
G1 D2 F3 B3 D4
C2 G2 Eb3 Bb3 G4
Eb2 Bb2 G3 Bb3 F4
F2 C3 Ab3 C4 Eb4
G1 D2 G3 C4 D4
Ab1 Eb2 G3 C4 Eb4
Eb2 Bb2 G3 Bb3 D4
Db2 Ab2 F3 Ab3 Eb4
G1 D2 F3 B3 D4
C2 G2 Eb3 G3 D4
G1 D2 G3 Bb3 F4
Ab1 Eb2 G3 C4 Eb4
Eb2 Bb2 G3 Bb3 G4
F2 C3 Ab3 C4 F4
Db2 Ab2 F3 C4 Ab4
Ab1 Eb2 G3 C4 Eb4
G1 D2 F3 B3 D4
C2 G2 Eb3 G3 Eb4
Bb1 F2 F3 Bb3 D4
Ab1 Eb2 Eb3 C4 G4
G1 D2 G3 B3 D4
""")
    s.melody("""
G3+C4 - - . . . G4 - | D4 - - . . . . . | Eb4 - G4 C5 - - Bb4 G4 | D4 - - . . . . . |
G4 - C5 D5 - Eb5 - G4 | F4 - Bb4 - G4 - - . | Ab4 - G4 C5 - - F4 - | G4 - - . . . . . |
Eb4+G4 - C5 G5 - Eb5 D5 - | F4+Bb4 - G4 Bb4 - . . . | F4+Ab4 - Eb5 - Db5 - C5 - | D4+G4 - - . . . . . |
. . . . . . . . | . . . . . . . . | . . . . . Eb4 G4 - | F4 - G4 Bb4 - - G4 - |
Ab4+C5 - F5 - Eb5 C5 Ab4 - | F4+Ab4 - Db5 Ab5 - G5 F5 Eb5 | G4+C5 - G5 - Eb5 D5 C5 - | G4+B4 - D5 G5 - F5 D5 - |
G4+C5 - - D5 Eb5 - G4 - | F4 - Bb4 - . . F4 - | Eb4 - G4 C5 - - G4 - | D4 - - . . . . .
""",[.59,.74,.80,.61,.91,.60])
    for i,(bass,fifth,low,mid,top) in enumerate(s.rows):
        a=i*8
        v=[.65,.70,.78,.60,.99,.60][i//4]
        if i==12:
            continue
        # Solo at bar thirteen. Bass choir and cello re-enter separately.
        if i not in (13,23):
            s.play('MOh' if i<4 or 8<=i<12 else 'MOoh',low,a+.06,7.8,.297*v,.16,swell=1.16)
        if i!=23:
            s.play('MAh' if 16<=i<20 else 'MOoh',mid,a+(.20 if i!=13 else 2.03),
                   7.1 if i!=13 else 5.9,.303*v,-.145,swell=1.1)
        if i not in (0,3,11,13,23):
            s.play('FOh' if 14<=i<21 else 'FOoh',top,a+1.61,6.57,.241*v,.11,swell=1.4)
        if i in (4,5,6,8,9,10,15,16,17,18,19,20):
            s.play('FOoh' if i<16 else 'FAh',note(mid)+12,a+.11,7.47,.211*v,-.24,swell=1.22)
        if 16<=i<20:
            s.play('FOoh',note(top)+12,a+2.94,5.43,.151*v,.30,swell=1.46)
        if i not in (11,13,23):
            s.play('BKCtbss',bass,a-.02,7.78,.198*v,.02,swell=1.41)
        if i not in (0,11,23):
            s.play('susvib',note(bass)+12,a+.5,7.56,.219*v,.21,swell=1.24)
        if 3<i<22 and i not in (7,11,13):
            s.play('p',bass,a+.04,7,.465*v)
            if i not in (14,21):
                for j,k in enumerate([fifth,low,mid]):
                    s.play('p',k,a+1.1+1.05*j,4.5-j,.24*v,-.10)
        if i in (0,3,7,11,15,19,23):
            # The toll recedes by a fifth and dies out before the next phrase.
            s.play('glass','G5',a+.13,6,.12*v,.19)
            s.play('glass','C6' if i in (0,7,15) else 'D6',a+3.91,4,.067*v,-.29)
        if i in (5,6,8,9,10,14,15,16,17,18,20,22):
            for j,k in enumerate([note(mid)+12,top,mid,low]):
                s.play('KSHarp',k,a+4.29+j*.84,4.3,.155*v,.26)
        if 15<=i<=20:
            s.play('VlnEns',top,a+.36,7.41,.147*v,.24,swell=1.56)
    s.violin({
        0:(.260,'. . G4 - - D5 - Eb5'),
        1:(.315,'D5 - - Bb4 - F4 G4 -'),
        2:(.246,'Ab4 - - G4 - . . .'),
        3:(.298,'. . . . F4 - G4 B4'),
        4:(.255,'C5 - - . . . . .'),
        5:(.252,'. . . Bb4 - G4 Eb4 -'),
        6:(.292,'F4 - - Ab4 - G4 F4 -'),
        7:(.318,'D4 - - G4 - Bb4 C5 -'),
        8:(.294,'Eb5 - - D5 C5 - - .'),
        9:(.327,'. . G4 - D5 - Eb5 -'),
        10:(.324,'F5 - - Eb5 Db5 - Ab4 -'),
        11:(.292,'B4 - - . . . . .'),
        12:(.326,'G4 - - D5 - Eb5 C5 -'),
        13:(.357,'Bb4 - - A4 G4 - D4 -'),
        14:(.371,'Eb4 - G4 C5 - Bb4 G4 -'),
        15:(.382,'F4 - G4 Bb4 - D5 Eb5 -'),
        16:(.362,'F5 - - C5 - Ab4 C5 -'),
        17:(.364,'Db5 - F5 Ab5 - - . .'),
        18:(.373,'G5 - - Eb5 - D5 C5 -'),
        19:(.316,'B4 - - D5 - - G4 -'),
        20:(.300,'C5 - - Bb4 G4 - - .'),
        21:(.233,'. . F4 - - D4 Eb4 F4'),
        22:(.218,'G4 - - . . . . .'),
        23:(.179,'. . D4 - - . . .')
    })
    s.render()


# One syllabic group per attack, お・わ・り・な・き｜しん・えん.
# Two short pickups tie the two bars of 6/8 together. Keep the contour
# and pulse identical when changing harmony, register or lead instrument.
ABYSS = (
    ('E4', 0, 1.00), ('B4', 1.5, .77), ('C5', 2, 1.08),
    ('B4', 4.5, .78), ('F#4', 5, .91), ('G4', 7.5, .98), ('E4', 9, .92)
)


def signature(s, bar, part, level, octave=0):
    for i,(k,offset,accent) in enumerate(ABYSS):
        hold = (ABYSS[i+1][1] if i+1<len(ABYSS) else 11.82)-offset
        if part=='p':
            hold += min(.56,hold*.52)
        s.play(part,note(k)+12*octave,s.beats*bar+offset,hold,level*accent,
               pan={'p':0,'solo':-.13,'FOoh':.18}.get(part,0),
               lag=.065 if bar==0 else .028, swell=1.08 if i==0 else .56)


def abyss():
    s=Score('P','終わりなき深淵',70,6,"""
. . . . .
. . . . .
C2 G2 E3 B3 E4
D2 A2 F#3 A3 D4
E2 B2 G3 B3 E4
C2 G2 E3 B3 G4
A1 E2 G3 C4 E4
B1 F#2 A3 B3 D#4
E2 B2 E3 G3 B3
C2 G2 E3 B3 E4
G1 D2 G3 B3 D4
D2 A2 F#3 A3 F#4
A1 E2 G3 C4 E4
C2 G2 E3 G3 D4
F#2 C3 E3 A3 C4
B1 F#2 A3 B3 D#4
C2 G2 E3 B3 G4
B1 G2 D3 G3 B3
D2 A2 F#3 A3 E4
E2 B2 G3 B3 D4
A1 E2 G3 C4 E4
G1 D2 G3 B3 E4
F2 C3 F3 A3 E4
B1 F#2 A3 B3 D#4
E2 B2 G3 B3 E4
A1 E2 G3 C4 E4
F2 C3 A3 C4 E4
B1 F#2 F#3 A3 D#4
C2 G2 E3 B3 G4
D2 A2 F#3 A3 E4
E2 B2 G3 B3 G4
B1 G2 D3 G3 D4
A1 E2 G3 C4 E4
C2 G2 E3 G3 D4
B1 F#2 F#3 A3 D#4
B1 F#2 A3 B3 D#4
E2 B2 E3 G3 B3
C2 G2 E3 G3 B3
A1 E2 G3 C4 E4
B1 F#2 F#3 B3 E4
""")
    # Expose all seven notes before there is any accompaniment. The first
    # answer lands on the dominant. The final answer leaves room for the loop.
    signature(s,0,'p',.86)
    signature(s,4,'p',.89)
    signature(s,8,'solo',.501)
    signature(s,24,'FOoh',.357)
    signature(s,24,'glass',.101,1)
    signature(s,28,'p',.98,1)
    signature(s,28,'solo',.393)
    signature(s,36,'p',.73)
    s.melody("""
. . . . . . | . . . . . . | . . . G4 - A4 | F#4 - - . . . |
. . . . . . | . . . . . . | A4 - B4 E5 - D5 | F#4+B4 - - . . . |
. . . . . . | . . . . . . | . . . . . . | . . . . . . |
. . . . . . | . . . . . . | . . A4 C5 - B4 | A4 - F#4 D#4 - . |
E4+B4 - E5 G5 - F#5 | D4+G4 - B4 D5 - B4 | A4 - D5 F#5 - E5 | B4 - - . G4 F#4 |
E4+A4 - B4 E5 - G5 | G4+D5 - B4 G4 - B4 | A4+C5 - E5 F5 - E5 | F#4+B4 - - - . . |
. . . . . . | . . . . . . | . . . . . . | . . . . . . |
. . . . . . | . . . . . . | G4+B4 - E5 G5 - F#5 | B4+D5 - - B4 - G4 |
E4+C5 - E5 B5 - A5 | B4+G5 - E5 D5 - C5 | F#4+B4 - D#5 F#5 - E5 | A4+D#5 - - . . . |
. . . . . . | . . . . . . | . . E4 B4 - G4 | F#4 - - . . .
""",[.66,.79,0,.57,.78,.81,0,.91,.91,.55])
    s.violin({
        6:(.193,'. . . . G4 -'),
        7:(.227,'F#4 - - . . .'),
        10:(.397,'D4 - A4 B4 - A4'),
        11:(.355,'E4 - - F#4 D4 -'),
        12:(.425,'C5 - B4 A4 - E5'),
        13:(.388,'D5 - - B4 G4 -'),
        14:(.315,'A4 - - . . .'),
        15:(.282,'. . . F#4 - B4'),
        16:(.289,'G4 - - - - .'),
        17:(.291,'. D4 - G4 - A4'),
        18:(.277,'F#4 - - - . .'),
        19:(.374,'G4 - B4 D5 - E5'),
        20:(.305,'C5 - - . . .'),
        21:(.336,'B4 - - D5 - E5'),
        22:(.36,'C5 - - A4 G4 -'),
        23:(.322,'F#4 - - . . .'),
        26:(.328,'A4 - C5 E5 - F5'),
        27:(.335,'D#5 - - . . .'),
        30:(.39,'E5 - - B4 - D5'),
        31:(.362,'G4 - - . D4 G4'),
        32:(.384,'A4 - - C5 - E5'),
        33:(.409,'D5 - - G4 - A4'),
        34:(.382,'B4 - - A4 - F#4'),
        35:(.333,'B4 - - . . .'),
        37:(.169,'. . . B4 - G4'),
        38:(.210,'E4 - - . . .')
    })
    for i,(bass,fifth,low,mid,top) in enumerate(s.rows):
        if i<2:
            continue
        a=i*6
        v=[.50,.64,.72,.80,.83,.90,.60,1,.97,.53][i//4]
        if i in (7,15,23,27,35,39):
            v*=.87
        # Keep the two quick B's clear of the accompaniment. Answer the
        # violin on the other side of the stereo field at the end of a line.
        if i not in (7,23,24,25,26,27,35,39):
            s.play('p',bass,a,5.93,.48*v)
            if i in (2,3,4,5,6,36,37,38):
                s.play('p',fifth,a+1,5,.277*v)
            else:
                for j,k in enumerate([fifth,low,mid,top,mid]):
                    if i in (9,11,13,14,31,33) and j>=3:
                        break
                    s.play('p',k,a+j+1.02,4.3-j*.55,.281*v,-.14)
        if i in (3,7,9,11,13,15,19,21,25,29,31,33,37):
            for j,k in enumerate([note(mid)+12,top,mid]):
                s.play('KSHarp',k,a+3.34+j*.85,4.3,.225*v,.35)
        if i in (15,27):
            for j,k in enumerate('B2 F#3 A3 B3 D#4 F#4 A4 B4'.split()):
                s.play('KSHarp',k,a+3.13+.34*j,3.1,.184,-.3+.073*j)
        if 16<=i<23 or 28<=i<35:
            for j,k in enumerate([low,mid,top,note(low)+12,top,mid]):
                s.play('KSHarp',k,a+.10+j,3.64,.123*v,.29)
        if i in (2,4,6,8,12,16,20,22,28,32,36):
            s.play('glass','E6' if i!=12 else 'A5',a+.087,5,.148*v,.16)
        # The upper voices come into focus at bar 25, before the full
        # octave return. A single sustained E under the entrance anchors it.
        if i in (24,25):
            s.play('MOoh','E3',a,5.98,.158,.06,swell=1.06)
            continue
        if i!=39:
            s.play('susvib',note(bass)+12,a+.07,5.96,.247*v,.12,swell=1.12)
        if 8<=i<35 and i not in (15,23,26):
            s.play('BKCtbss',bass,a+.013,5.99,.178*v,.01,swell=.98)
        if i!=39:
            s.play('MOh' if 27<=i<35 else 'MOoh',mid,a+.11,5.91,.283*v,-.18,swell=1.15)
        if 6<=i<=36 and i not in (15,23,27):
            s.play('MAh' if 28<=i<35 else 'MOoh',low,a+.08,5.68,.253*v,.136,swell=1.18)
        if i in (2,3,5,7,9,11,13) or 15<=i<=34 or i==37:
            bright=20<=i<23 or 28<=i<35
            s.play('FAh' if bright else 'FOoh',note(mid)+12,a+.21,5.76,.23*v,.224,swell=1.21)
        if 16<=i<23 or 28<=i<35:
            s.play('FOh' if i>=28 else 'FOoh',note(top)+12,a+.55,5.58,.158*v,-.26,swell=1.33)
            s.play('VlnEns',top,a,6.03,.155*v,.295,swell=1.29)
    s.render(excerpt_bars=2)


if __name__=='__main__':
    source=Path(sys.argv[1])
    piano.BANK=dict(piano.samples(source/'UprightPianoKW-SFZ+FLAC-20220221'))
    for code in sys.argv[2] if len(sys.argv)>2 else 'KLMNOP':
        {'K':sanctuary,'L':threshold,'M':moonlit_corridor,'N':falling_stars,'O':requiem,'P':abyss}[code]()
