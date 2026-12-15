"""Render No Dawn Beneath the Gate piano themes. Python 3.12, numpy, av, imageio-ffmpeg.
Usage: python tools/render_piano.py /path/to/UprightPianoKW-SFZ+FLAC-20220221 [FGHIJ | battle | explore]
Samples: FreePats Upright Piano KW, CC0, Gonzalo and Roberto, 2022-02-21.
https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html#UprightKW
The finished tracks and both sample banks need no external sample library at run time.
"""
from functools import lru_cache
from pathlib import Path
import math
import re
import subprocess
import sys

import av
import imageio_ffmpeg
import numpy as np

RATE = 44100
ROOT = Path(__file__).resolve().parent.parent
KEYS = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def note(s):
    return 12 * (int(s[-1]) + 1) + KEYS[s[0]] + s.count('#') - s.count('b')


def samples(folder):
    for f in folder.glob('samples/*.flac'):
        name, layer = f.stem.split('v')
        yield (note(name), layer), f


@lru_cache(None)
def voice(key, layer):
    # Play the nearest recorded note. Keep the two original stereo channels.
    root = min((n for n, v in BANK if v == layer), key=lambda n: (abs(n-key), n))
    with av.open(str(BANK[root, layer])) as f:
        audio = av.AudioResampler(format='fltp', layout='stereo', rate=RATE)
        x = np.concatenate([a.to_ndarray() for z in f.decode(audio=0) for a in audio.resample(z)], 1)
    pitch = 2 ** ((key-root)/12)
    t = np.arange(0, min(x.shape[1]-1, 6*RATE), pitch)
    y = np.array([np.interp(t, np.arange(len(ch)), ch) for ch in x], 'f')
    y *= np.clip(0.23/np.std(y[:, :RATE//4]), .69, 1.44)
    y[:, -500:] *= np.linspace(1, 0, 500)
    return y


def space(x, rng, wet, tail, warmth):
    # Stereo, decorrelated early reflections and a diffuse tail. Wrap at the loop point.
    out = np.empty_like(x)
    for i in range(2):
        size = len(x[i])
        t = np.arange(int(tail*RATE))/RATE
        ir = rng.normal(size=len(t)) * np.exp(-6.5*t/tail) * np.clip((t-.032)*25, 0, 1)
        ir *= wet/np.linalg.norm(ir)
        for j, delay in enumerate([.014, .023, .031, .046, .071, .098]):
            ir[round((delay + i*.0023*(-1)**j)*RATE)] += wet*(.41-.044*j)*(-1)**j
        freq = np.fft.rfftfreq(size, 1/RATE)
        room = np.fft.rfft(ir, n=size) / (1 + (freq/3400)**2)
        sig = np.fft.rfft(x[i]) + np.fft.rfft(x[1-i]*.68+x[i]*.32)*room
        sig *= (1-np.exp(-(freq/48)**3))*(1-warmth*freq**2/(freq**2+1900**2))
        out[i] = np.fft.irfft(sig, n=size)
    return out


def render(track, title, bpm, beats, chords, melody, backing, level, wet, tail, warmth, rubato, harmony=None):
    # Pulse units are eighth notes. Digits on their own pick a chord tone for the left hand.
    # Stacked pitches use +, '-' holds the preceding attack, '.' leaves space.
    bars = chords.split()
    lead = [s.split() for s in melody.split('|')]
    counter = [s.split() for s in harmony.split('|')] if harmony else []
    assert len(bars) == len(lead) == len(level)*4, (track, len(bars), len(lead))
    assert not counter or len(counter) == len(bars)
    rng = np.random.default_rng(ord(track))
    total = len(bars)*beats
    tick = np.arange(total)/beats
    stretch = (1 + rubato*(.22*np.cos(2*np.pi*tick/4) + 1.06*(tick%8>7.3)
                           + .9*(tick>len(bars)-1.3) + .3*(tick%1<.1)))
    times = np.r_[0, np.cumsum(stretch)]*30/bpm
    span = math.ceil(times[-1]*RATE/1152)*1152
    times *= span/(RATE*times[-1])
    recording = np.zeros((2, span), 'f')
    events = []

    def at(t):
        return np.interp(t, np.arange(total+1), times)

    for i, (symbol, tune) in enumerate(zip(bars, lead)):
        chord = VOICINGS[symbol].split()
        accompaniment = backing(i, symbol).split()
        assert len(tune) == beats, (track, i, tune)
        pedal = at((i+1)*beats)
        for part, tokens in enumerate([accompaniment, tune, counter[i] if counter else ['.']]):
            pace = beats/len(tokens)
            for j, token in enumerate(tokens):
                if token in ('-', '.'):
                    continue
                n = 1
                while j+n < len(tokens) and tokens[j+n] == '-':
                    n += 1
                dry = token.endswith('!')
                roll = token.startswith('~')
                keys = [note(chord[int(k)] if k.isdigit() else k) for k in token.strip('!~').split('+')]
                beat = i*beats + j*pace
                start = at(beat) + rng.normal(0,.006) + (.011 if part else 0)
                hold = at(beat+n*pace)-at(beat)
                if dry:
                    hold *= .49
                else:
                    held = min(pedal-start, hold+(.86 if track!='H' else .32))
                    hold = max(hold*.94, held)
                for p, key in enumerate(keys):
                    velocity = [level[i//4]-.195, level[i//4], level[i//4]-.245][part]
                    velocity += .045 * math.sin(math.pi*(i%4+j/len(tokens))/4)
                    velocity += (.048 if j==0 else -.025 if (j*pace)%2 else 0)
                    velocity += rng.normal(0,.022)
                    if len(keys)>1 and p<len(keys)-1:
                        velocity -= .095
                    onset = start + p*(.028 if roll else .007)
                    events.append((onset, key, hold, float(np.clip(velocity,.21,.97)), dry))
    # Damp repeated notes before re-striking, even when notes overlap between hands.
    next_hit = {}
    for start, key, length, velocity, dry in sorted(events, reverse=True):
        if key in next_hit:
            length = min(length, max(.035,next_hit[key]-start-.015))
        next_hit[key] = start
        release = .19 if dry else (.52 if key<54 else .38)
        smp = voice(key, 'H' if velocity>.72 else 'L')
        count = min(smp.shape[1],round((length+release)*RATE))
        tone = smp[:, :count].copy()
        r = count-round(length*RATE)
        if r>0:
            tone[:, -r:] *= np.exp(-6.3*np.arange(r)/(RATE*release))
        pan = .17*np.clip((key-62)/28,-1,1)
        tone[0] *= 1-pan
        tone[1] *= 1+pan
        tone *= velocity**1.77 * (.86 if key<45 else 1)
        index = round((start+.055)*RATE)%span
        cut = min(count,span-index)
        recording[:,index:index+cut] += tone[:,:cut]
        if cut<count:
            recording[:, :count-cut] += tone[:, cut:]
    result = space(recording, rng, wet, tail, warmth)
    # Match loudness between auditions. No fade-out: final pedal and room decay feed bar one.
    result = np.tanh(result*.78)
    result *= .87/np.max(np.abs(result))
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    args = [ff,'-hide_banner','-loglevel','info','-f','f32le','-ar',str(RATE),'-ac','2','-i','pipe:0']
    data = result.T.astype('<f').tobytes()
    stats = subprocess.run(args+['-af','ebur128','-f','null','-'],input=data,check=True,capture_output=True)
    loud = float(re.findall(r'I:\s*(-?[\d.]+) LUFS',stats.stderr.decode(errors='ignore'))[-1])
    gain = min(5,-19-loud)
    out = ROOT/'audio'/'piano'/f'{track}.mp3'
    out.parent.mkdir(exist_ok=True, parents=True)
    subprocess.run(args+['-loglevel','error','-af',f'volume={gain:.2f}dB,alimiter=limit=0.87:level=0:latency=1',
                         '-c:a','libmp3lame','-b:a','192k','-metadata','title='+title,
                         '-metadata','album=No Dawn Beneath the Gate','-y',str(out)],input=data,check=True)
    print(track, title, len(events), 'notes',round(span/RATE,2),'s',round(loud+gain,1),'LUFS',flush=True)



# Bass, open fifth, third, fifth, root and colour tones. Inversions are written out.
VOICINGS = {
    'Dm': 'D2 A2 F3 A3 D4 E4', 'Bb': 'Bb1 F2 D3 F3 Bb3 C4',
    'F/A': 'A1 F2 C3 F3 A3 C4', 'C': 'C2 G2 E3 G3 C4 D4',
    'Gm': 'G1 D2 Bb2 D3 G3 Bb3', 'A7': 'A1 E2 G3 A3 C#4 E4',
    'F': 'F2 C3 A3 C4 F4 G4', 'Db': 'Db2 Ab2 F3 Ab3 Db4 Eb4',
    'Eb': 'Eb2 Bb2 G3 Bb3 Eb4 F4', 'Bb/D': 'D2 Bb2 F3 Bb3 D4 F4',
    'Cm': 'C2 G2 Eb3 G3 C4 D4', 'Gm/Bb': 'Bb1 G2 D3 G3 Bb3 D4',
    'Ab': 'Ab1 Eb2 C3 Eb3 Ab3 C4', 'Eb/G': 'G1 Eb2 Bb2 Eb3 G3 Bb3',
    'Fm': 'F2 C3 Ab3 C4 F4 G4', 'Bbs': 'Bb1 F2 Eb3 F3 Ab3 Bb3',
    'Am': 'A1 E2 A2 C3 E3 A3', 'Em': 'E2 B2 E3 G3 B3 E4',
    'Fmaj': 'F2 C3 F3 A3 C4 E4', 'Dm/F': 'F2 A2 D3 F3 A3 D4',
    'E7': 'E2 B2 E3 G#3 B3 D4', 'G': 'G1 D2 G2 B2 D3 G3',
    'Bm': 'B1 F#2 B2 D3 F#3 B3', 'F#7': 'F#2 C#3 E3 A#3 C#4 F#4',
    'D': 'D2 A2 F#3 A3 D4 F#4', 'A': 'A1 E2 C#3 E3 A3 C#4',
    'C#dim': 'C#2 G2 E3 G3 Bb3 C#4', 'B7': 'B1 F#2 A2 D#3 F#3 B3',
    'C#m': 'C#2 G#2 E3 G#3 C#4 D#4', 'E': 'E2 B2 G#3 B3 E4 F#4',
    'E/G#': 'G#1 E2 B2 E3 G#3 B3', 'B': 'B1 F#2 D#3 F#3 B3 C#4',
    'F#m': 'F#1 C#2 A2 C#3 F#3 A3', 'G#7': 'G#1 D#2 F#3 G#3 C4 D#4',
}


def nocturne():
    def bass(i, chord):
        if i in (7, 15, 23):
            return '0 1 ~2+4 - - . . .'
        if i in (0, 1, 20, 21, 22):
            return '0 - 1 2 - - 3 .'
        if 12 <= i < 20:
            return '0 1 2 3 4 3 2 1'
        return '0 1 2 - 3 - 2 1'
    render('F', '門の下に朝は来ない', 68, 8,
           'Dm Bb F/A C Gm Dm Bb A7 Bb C F F/A Gm Bb A7 A7 Dm Bb F/A C Gm Dm Bb A7',
           """A4 - - D5 E5 - F5 - | E5 - D5 - - - . A4 | C5 - - A4 G4 - A4 - | E4 - - - . . F4 G4 |
              Bb4 - A4 G4 D5 - - C5 | A4 - - F4 E4 - F4 - | D4 - F4 A4 C5 - Bb4 - | A4 - G4 - C#4 - . . |
              F4 - - A4 Bb4 - C5 - | G4 - - C5 D5 - E5 - | A4+F5 - - E5 C5 - - A4 | F4+C5 - D5 E5 F5 - G5 - |
              Bb4+A5 - - G5 D5 - F5 - | Bb4+E5 - D5 - C5 - A4 - | G4+D5 - - C#5 E5 - G5 - | E5 - C#5 - - . . E5 |
              F5+A5 - - D6 E6 - F6 - | A5+E6 - D6 - - A5 F5 - | C5 - A4 C5 F5 - E5 - | G4+D5 - - C5 E5 - G4 - |
              Bb4 - A4 G4 D5 - - C5 | A4 - - F4 E4 - F4 - | D4 - - A4 F4 - E4 - | C#4 - - - . . . .""",
           bass, [.54, .56, .63, .70, .73, .48], .40, 3.6, .35, .095)


def lantern():
    def bass(i, chord):
        if i in (7, 15, 31):
            return '0 1 2 ~3+4 - -'
        if 16 <= i < 20:
            return '0 - 2 1 3 4'
        return '0 1 2 3 2 1' if i%2 else '0 1 2 3 4 2'
    render('G', '灯りを継ぐ者', 92, 6,
           """Eb Bb/D Cm Gm/Bb Ab Eb/G Fm Bbs
              Eb Bb/D Cm Bb Ab Eb/G Fm Bb
              Cm Gm/Bb Ab Eb/G Fm Cm Db Bbs
              Eb Bb/D Cm Gm/Bb Ab Bb Eb Bbs""",
           """G4 Bb4 Eb5 D5 - Bb4 | F5 - - D5 - Bb4 | Eb5 - C5 G4 - Ab4 | Bb4 - - - . G4 |
              Ab4 C5 Eb5 G5 - Eb5 | D5 - Bb4 G4 - Bb4 | C5 - Ab4 G4 F4 G4 | Ab4 - - F4 - D4 |
              G4 Bb4 Eb5 D5 - Bb4 | F5 - Bb5 A5 Bb5 F5 | G5 - Eb5 C5 - Eb5 | D5 - F5 Bb4 - - |
              Eb5 - G5 Ab5 - G5 | Eb5 - D5 Bb4 - G4 | Ab4 - C5 F5 - G5 | D5 - - . Bb4 D5 |
              G4+Eb5 - D5 C5 - - | G4+Bb4 - D5 F5 - - | Ab4+Eb5 - C5 Ab4 - Bb4 | G4 - - - . G4 |
              Ab4 C5 F5 G5 - Ab5 | G5 - Eb5 C5 - Eb5 | F5 - Ab5 Db6 - C6 | Bb5 - Ab5 F5 - D5 |
              G5 Bb5 Eb6 D6 - Bb5 | F6 - - D6 - Bb5 | Eb6 - C6 G5 - Ab5 | Bb5 - G5 D5 - Bb4 |
              C5 - Eb5 G5 - Eb5 | D5 - C5 Bb4 - Ab4 | G4 - - Eb4 - - | F4 - - . D4 F4""",
           bass, [.60, .55, .64, .68, .54, .68, .75, .53], .31, 2.8, .25, .048)


def pursuit():
    def bass(i, chord):
        if i in (7, 15, 23, 31):
            return '0! 1! 2! ~3+4! . 1! 2! .'
        if 16 <= i < 20:
            return '0 - - 1 - - 2 -'
        if 20 <= i < 28:
            return '0! 1! 2! 3! 1! 2! 4! 3!'
        return '0! 2! 1! 0! 2! 1! 0! 1!' if i%2==0 else '0! 1! 2! 3! 2! 1! 2! 1!'
    render('H', '影の足音', 126, 8,
           """Am Am Fmaj E7 Am G Dm/F E7
              Am C Fmaj G Am Em Dm/F E7
              Fmaj G Am Em Fmaj G Dm/F E7
              Am G Fmaj E7 Dm/F Am E7 E7""",
           """E5! . . E5! . D5 C5! . | B4 C5 - A4! . . . . | E5! . . E5! . F5 E5! . | B4 - - G#4! . . A4 B4 |
              C5+E5! . . E5! . D5 C5! . | B4 D5 - G4! . . A4 B4 | D5 - C5 A4! . F4 A4! . | G#4 - B4 E5! . . . . |
              A4+E5 - - A5 G5 E5 C5! . | G4+E5 - - D5 C5 B4 G4! . | A4+C5 - - F5 E5 C5 A4! . | B4 - G5 D5! . B4 D5! . |
              C5+E5 - - A5 G5 E5 A5! . | B4+G5 - - F#5 E5 D5 B4! . | D5+F5! . D5 A4! . D5 F5! . | E5 - D5 B4 G#4 - . . |
              A4+C5 - - - E5 - F5 - | B4+D5 - - - G4 - B4 - | C5 - - E5 - - B4 C5 | G4+B4 - - - - . . E4 |
              A4 - C5 E5 - F5 E5 - | G4 - B4 D5 - E5 G5 - | F5 - D5 A4 - D5 F5 - | B4+E5 - - G#5! . E5! F5! G#5! |
              A4+A5! . . A5! . G5 E5! . | G4+G5! . . D5! . C5 B4! . | F4+F5! . . F5! . G5 A5! . | E4+E5 - - B4! . . G#4 B4 |
              D5 - C5 A4 - D5 F5! . | E5 - - C5 - B4 A4! . | G#4! . . B4! . . D5! . | B4 - - G#4! . . . .""",
           bass, [.58, .65, .70, .75, .52, .67, .79, .62], .22, 1.9, .28, .022)


def masque():
    def bass(i, chord):
        if i % 8 == 7:
            return '0 - ~2+3+4 - . .'
        if 16 <= i < 24:
            return '0 1 2 3 4 3'
        return '0 2+3+4! 3+4!' if i%2 == 0 else '1 2+3! 2+4!'
    render('I', '仮面たちの夜会', 104, 6,
           """Bm F#7 Bm B7 Em Bm C#dim F#7
              Bm F#7 Bm D G Em F#7 Bm
              D A Bm F#m G D Em F#7
              Bm F#7 Bm B7 Em Bm F#7 Bm""",
           """F#5 - D5! . B4 A#4 | C#5 - - A#4! . F#4 | B4 C#5 D5 E5 F#5 G5 | F#5 - D#5 - B4! . |
              E5 - C5! . B4 A4 | D5 - - B4! . F#4 | G4 Bb4 C#5 E5 G5 E5 | C#5 - - . A#4 C#5 |
              F#5 - D5! . B4 A#4 | C#5 - - A#4! . F#4 | B4 C#5 D5 E5 F#5 A5 | D6 - C#6 - A5! . |
              B5 - G5! . F#5 E5 | G5 - - E5! . B4 | A#4 C#5 E5 C#5 B4 A#4 | B4 - - - . A4 |
              F#4+D5 - - - E5 F#5 | A4+E5 - C#5 - A4 - | B4+D5 - - - C#5 B4 | A4+C#5 - - . A4 C#5 |
              B4+G5 - - - F#5 E5 | A4+F#5 - D5 - A4 - | B4+E5 - - D5 C#5 B4 | A#4+C#5 - - . . F#5 |
              F#5+F#6 - D6! . B5 A#5 | C#6 - - A#5! . F#5 | B5 A5 F#5 E5 D5 C#5 | D#5 - F#5 - B4! . |
              E5 - G5! . F#5 E5 | D5 - - B4! . F#4 | A#4 C#5 F#5 E5 C#5 A#4 | B4 - - . . .""",
           bass, [.59, .61, .65, .69, .58, .63, .72, .56], .29, 2.25, .30, .080)


def stars():
    def bass(i, chord):
        if i in (7, 15, 23):
            return '0 1 ~2+3+4 - - - . .'
        if 8 <= i < 16:
            return '0 1 2 3 4 3 2 1'
        if 16 <= i < 20:
            return '0+1 - 2 3 4 5 4 3' if chord!='A' else '0+1 - 2 3 4 3 2 1'
        if i >= 20:
            return '0 - 1 - 2 - 3 -'
        return '0 - 1 2 ~3+4 - 1 -'
    render('J', '深淵に星を灯す', 79, 8,
           """C#m A E B C#m A F#m G#7
              A B E/G# C#m F#m E/G# A B
              C#m A E B F#m E/G# A G#7""",
           """~E4+G#4+C#5 - - - . G#4 B4 C#5 | E4+E5 - - - C#5 - B4 - | ~E4+G#4+B4 - - - . G#4 F#4 E4 | D#4+F#4 - - - - . E4 F#4 |
              G#4+C#5 - - - B4 G#4 B4 C#5 | A4+E5 - - C#5 F#5 - E5 - | A4+C#5 - - A4 G#4 - F#4 - | D#4+G#4 - - - . . G#4 B4 |
              C#5+E5 - - C#5 E5 - F#5 - | D#5+F#5 - - D#5 F#5 - G#5 - | E5+B5 - - G#5 F#5 - E5 - | G#4+C#5 - - - . C#5 D#5 E5 |
              A4+F#5 - - E5 C#5 - A4 - | B4+G#5 - - F#5 E5 - B4 - | C#5+A5 - - G#5 F#5 - E5 - | B4+F#5 - - - . G#4 B4 D#5 |
              ~C#5+G#5+C#6 - - - . G#5 B5 C#6 | ~E5+A5+E6 - - - C#6 - B5 - | ~B4+G#5+B5 - - - . G#5 F#5 E5 | D#5+F#5 - - D#5 B4 - F#4 - |
              A4+C#5 - - - B4 - A4 - | E4+B4 - - G#4 F#4 - E4 - | C#4+E4 - - - B3 - A3 - | D#4 - - - . . . .""",
           bass, [.64, .62, .69, .74, .82, .52], .37, 3.25, .28, .068,
           """. | . | . | . | . | . | . | . |
              . A4 - . | . B4 - . | . G#4 - . | E4 - G#4 - |
              . A4 - . | . G#4 - . | . A4 - . | . |
              E4 - G#4 - | C#4 - E4 - | G#4 - . . | . |
              . | . | . | .""")


def piano_bank(explore=False):
    """Minor thirds, F#2–A5 piano (2s) or F#1–C7 forte (1.2s)."""
    keys = range(42, 82, 3) if explore else range(30, 97, 3)
    size = round(RATE * (2 if explore else 1.2))
    notes = []
    for key in keys:
        x = voice(key, 'L' if explore else 'H').mean(axis=0)[:size]
        if len(x) < size:
            x = np.pad(x, (0, size - len(x)))
        x *= np.clip(.21/x[:RATE//5].std(), .72, 1.2)
        x[:48] *= np.linspace(0, 1, 48)
        x[-4410:] *= np.linspace(1, 0, 4410)
        notes.append(np.tanh(x*1.06).astype('<f'))
    path = ROOT/'audio'/'piano'/('explore.wav' if explore else 'battle.wav')
    path.parent.mkdir(exist_ok=True, parents=True)
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-loglevel', 'error',
                    '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', 'pipe:0',
                    '-ar', '24000', '-c:a', 'pcm_s16le', '-y', str(path)],
                   input=np.concatenate(notes).tobytes(), check=True)


if __name__ == '__main__':
    BANK = dict(samples(Path(sys.argv[1])))
    if sys.argv[2:] in (['battle'], ['explore']):
        piano_bank(sys.argv[2] == 'explore')
        sys.exit(0)
    for track in (sys.argv[2] if len(sys.argv) > 2 else 'FGHIJ'):
        {'F': nocturne, 'G': lantern, 'H': pursuit, 'I': masque, 'J': stars}[track]()
