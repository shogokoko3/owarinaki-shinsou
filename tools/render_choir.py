"""Original K and L home themes. Run with the sample directory described in README.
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
            key = note(k) + (-.085 if part == 'KSHarp' else 12)
            if part == 'susvib' and key > 57:
                continue
        with av.open(str(f)) as src:
            res = av.AudioResampler(format='fltp', layout='stereo', rate=R)
            x = np.concatenate([a.to_ndarray() for b in src.decode(audio=0) for a in res.resample(b)], 1)
        # Remove leading room tone while retaining the bow or hammer attack.
        start = np.argmax(abs(x).max(0) > .042*np.max(abs(x)))
        x = x[:, max(0, start-1200):]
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
                vol *= .79 if self.code=='K' else .90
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

    def render(self):
        master=np.zeros((2,self.size),'f')
        spacious=self.code=='K'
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
        subprocess.run(cmd+['-loglevel','error','-af',f'volume={gain:.2f}dB,alimiter=limit=0.85:level=0:latency=1',
            '-c:a','libmp3lame','-b:a','192k','-metadata','album=No Dawn Beneath the Gate',
            '-metadata','title='+self.title,'-metadata',
            'comment=Vowels from Ernesta Choir v1.0.0 by FUNtasia Audio (https://github.com/funtasiaaudio/Ernesta-Choir), '
            'based on VocalSet v1.1 by Julia Wilkins, Prem Seetharaman, Alison Wahl and Bryan Pardo '
            '(https://doi.org/10.5281/zenodo.1203819). CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ '
            'Edited, transposed, layered and reverberated in this recording.',
            '-y',str(out)],input=data,check=True)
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


if __name__=='__main__':
    source=Path(sys.argv[1])
    piano.BANK=dict(piano.samples(source/'UprightPianoKW-SFZ+FLAC-20220221'))
    for code in sys.argv[2] if len(sys.argv)>2 else 'KL':
        {'K':sanctuary,'L':threshold}[code]()
