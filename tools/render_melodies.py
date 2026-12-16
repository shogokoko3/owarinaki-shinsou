"""Three home themes and a piano-only comparison of their opening phrases.
Run with the same sample directory as render_choir.py. No external downloads.
"""
from pathlib import Path
import subprocess
import sys

import imageio_ffmpeg
import numpy as np

import render_choir as choir
from render_choir import Score, note, piano


def phrase(s, bar, melody, level, instrument='p'):
    """Play one phrase across bar lines, with tied notes and room for breaths."""
    bars=[row.split() for row in melody.split('|')]
    assert all(len(row)==s.beats for row in bars) and bar+len(bars)<=len(s.rows), (s.code,bar,bars)
    line=sum(bars,[])
    last=-1
    for i,k in enumerate(line):
        if k in ('.','-'):
            continue
        n=1
        while i+n<len(line) and line[i+n]=='-':
            n+=1
        at=bar*s.beats+i
        v=level[i//s.beats] if isinstance(level,list) else level
        v*=s.rng.uniform(.96,1.04)
        if instrument=='p':
            v*=1.035 if i%s.beats==0 else .91 if i%2 else 1
            for j,pitch in enumerate(reversed(k.split('+'))):
                s.play('p',pitch,at,n+min(1.35,n*.74),v*(.48 if j else 1),lag=.043-.024*j)
        else:
            s.play(instrument,k,at,n,v,-.14 if instrument=='solo' else .14,
                   lag=.049,swell=.57 if last==i else 1.20)
        last=i+n


def breathe(s, holds):
    # Stretch the approach to each cadence, recovering the pulse on the next bar.
    beats=np.arange(len(s.time)-1)/s.beats
    stretch=np.ones_like(beats)
    for bar,amount in holds.items():
        stretch+=amount*np.exp(-((beats-bar+.34)/.42)**2)
    s.time=np.r_[0,np.cumsum(stretch*np.diff(s.time))]
    s.time*=s.size/(choir.R*s.time[-1])


def figure(s, part, at, line, offsets, level, pan=0):
    for j,(k,t) in enumerate(zip(line,offsets)):
        v=level[j] if isinstance(level,list) else level
        s.play(part,k,at+t,4.4 if part=='KSHarp' else max(1.9,s.beats-t+.45),v,pan,lag=.017)


def reflection():
    # F minor, 3/4. The descent circles back to C. A solo bow takes
    # the phrase over a waltz pulse before the two parts come together.
    s=Score('Q','水鏡の祈り',70,6,"""
F2 C3 Ab3 C4
Db2 Ab2 F3 Ab3
Bb2 F3 Ab3 Db4
C2 G2 C3 E3
F2 C3 Ab3 C4
Eb2 Bb2 G3 C4
Bb1 F2 Ab3 Db4
C2 G2 Bb3 E4
Db2 Ab2 F3 Ab3
Ab1 Eb2 C3 Ab3
Eb2 Bb2 G3 Bb3
F2 C3 Ab3 C4
Bb1 F2 Db3 Ab3
C2 G2 Eb3 Ab3
Db2 Ab2 F3 C4
C2 G2 Bb3 E4
Bb1 F2 Db3 Ab3
Db2 Ab2 F3 C4
Ab1 Eb2 Ab3 C4
G1 Eb2 G3 Bb3
F2 C3 Ab3 C4
Db2 Ab2 F3 Ab3
Bb1 F2 Ab3 Db4
C2 G2 Bb3 E4
F2 C3 Ab3 C4
Db2 Ab2 F3 Ab3
Bb1 F2 Ab3 Db4
C2 G2 Bb3 E4
F2 C3 Ab3 C4
Eb2 Bb2 G3 C4
Db2 Ab2 F3 Ab3
C2 G2 C3 G3
""")
    breathe(s,{4:.115,8:.052,16:.087,23.85:.135,28:.066,32:.121})
    tune='C5 - - Bb4 Ab4 G4 | Ab4 - - C5 - Eb5 | Db5 - C5 - Bb4 - | C5 - - - . .'
    phrase(s,0,tune,[.86,.79,.86,.73])
    phrase(s,4,'C5 - - Bb4 Ab4 G4 | Ab4 - - Eb4 F4 G4 | Ab4 - Bb4 C5 - Ab4 | G4 - - . . .',
           [.77,.72,.79,.69])
    phrase(s,8,tune,[.415,.382,.424,.365],'solo')
    phrase(s,12,'Db5 - - C5 Bb4 Ab4 | Eb5 - - - C5 Bb4 | Ab4 - F4 Ab4 Bb4 C5 | G4 - - . . .',
           [.394,.404,.355,.319],'solo')
    phrase(s,11,'. . Ab4 G4 F4 - | . . . . . . | . . . C5 - Eb5 | F5 - Eb5 C5 - Bb4 | E4+G4 - - . . .',.57)
    phrase(s,16,'F4+Bb4 - C5 Db5 - F5 | Ab4+Eb5 - - Db5 C5 Ab4 | Eb4+C5 - - Eb5 - Ab5 | G5 - Eb5 Bb4 - C5 | Ab4 - - G4 F4 Ab4 | F4+C5 - - Ab4 - Eb5 | Db5 - F5 Eb5 Db5 C5 | G4+Bb4 - G4 - . .',
           [.73,.77,.81,.79,.74,.79,.87,.68])
    phrase(s,16,'Db4 - - F4 - Ab4 | C5 - - - . . | Ab4 - Bb4 C5 - - | Eb5 - - - G4 - | F4 - - C5 - Bb4 | Ab4 - - . . . | F4 - Ab4 Bb4 - Db5 | C5 - - G4 - .',
           [.248,.278,.264,.302,.319,.295,.349,.319],'solo')
    phrase(s,24,'Ab4+C5 - - Bb4 Ab4 G4 | F4+Ab4 - - C5 - Eb5 | Bb4+Db5 - C5 - Bb4 - | G4+C5 - - - . .',
           [.91,.84,.90,.80])
    phrase(s,24,'F4 - - C5 - - | Db5 - C5 Ab4 - - | F4 - Ab4 - Db4 - | E4 - - . . .',
           [.311,.30,.32,.26],'solo')
    phrase(s,28,'C5 - - Bb4 Ab4 G4 | Ab4 - - Eb4 F4 G4 | F4 - - - . . | . . . . . .',
           [.68,.61,.59,.54])
    for i,row in enumerate(s.rows):
        a=i*6
        bass,fifth,mid,top=row
        v=[1,.87,.82,.90,.91,.95,1,.71][i//4]
        if i<4:
            figure(s,'p',a,row,[0,1,2,3.12],[.42,.25,.28,.22])
            continue
        if i==31:
            s.play('p','C3',a,3,.204)
            continue
        if 8<=i<16:
            # Independent waltz pulse underneath the violin.
            figure(s,'p',a,row,[0,1.98,2.04,2.09],[.411,.196,.241,.199])
            if i not in (11,15):
                s.play('p',mid,a+4.04,1.91,.218)
        elif i!=23:
            figure(s,'p',a,row,[0,1,2,3.03],[.404*v,.253*v,.229*v,.198*v])
        if i in (6,9,11,14,17,19,22,25,26,29):
            figure(s,'KSHarp',a,[note(top)+12,top,mid],[3.12,4.12,5.12],.129*v,.30)
        if i in (4,8,12,16,20,24,28):
            s.play('glass','C6' if i not in (12,16) else 'F5',a+.12,5,.117*v,.23)
        if i in (7,15,23):
            figure(s,'KSHarp',a,'C3 G3 Bb3 C4 E4 G4'.split(),[3.4,3.89,4.32,4.74,5.16,5.56],.126,.24)
        if i not in (15,23,30):
            s.play('susvib',note(bass)+12,a,5.96,.167*v,.15,swell=1.2)
            s.play('MOoh',mid,a+.14,5.86,.182*v,-.14,swell=1.31)
        if i in (5,7,9,11,13,15,29) or 16<=i<28:
            s.play('FAh' if 20<=i<=26 else 'FOoh',note(top)+12,a+.20,5.81,.193*v,.21,swell=1.28)
        if 12<=i<28 and i!=23:
            s.play('BKCtbss',bass,a+.04,5.96,.131*v,-.02,swell=1.18)
        if 16<=i<=27 and i!=23:
            s.play('FOoh',note(mid)+12,a+.36,5.56,.144*v,-.29,swell=1.19)
            s.play('VlnEns',top,a+.28,5.75,.118*v,.30,swell=1.35)
    s.render()


def nightbird():
    # 6/8, two rocking pulses per measure. The first ascent begins off
    # the beat. Give the last three notes of each line to the other player.
    s=Score('R','夜を渡る鳥',86,6,"""
G2 D3 B3 D4
D2 A2 F#3 A3
E2 B2 G3 D4
A2 E3 A3 C#4
G2 D3 B3 D4
F#2 A2 D3 A3
E2 B2 G3 B3
D2 A2 F#3 D4
G2 D3 B3 D4
F#2 A2 D3 A3
E2 B2 G3 B3
A2 E3 A3 C#4
G2 D3 B3 D4
D2 A2 F#3 A3
C2 G2 E3 G3
A1 E2 A3 C#4
B1 F#2 B3 D4
A1 E2 F#3 A3
G2 D3 G3 B3
D2 A2 F#3 A3
E2 B2 G3 D4
F#2 A2 D3 A3
G2 D3 B3 D4
A1 E2 A3 C#4
B1 F#2 B3 D4
D2 A2 F#3 A3
C2 G2 E3 G3
A1 E2 G3 C#4
G2 D3 B3 D4
D2 A2 F#3 A3
E2 B2 G3 D4
A1 E2 A3 C#4
G2 D3 G3 B3
F#2 A2 D3 A3
E2 B2 G3 B3
D2 A2 F#3 A3
G2 D3 B3 D4
F#2 A2 D3 A3
E2 B2 G3 D4
A1 E2 A3 C#4
""")
    breathe(s,{4:.071,8:.099,16:.053,24:.132,27.96:.122,36:.093,39.9:.153})
    up='. A4 B4 D5 - E5 | F#5 - - E5 D5 A4 | B4 - - A4 B4 D5 | E5 - - - . .'
    landing='. A4 B4 D5 - E5 | F#5 - D5 A4 - F#4 | G4 - A4 B4 - A4 | D5 - - - . .'
    phrase(s,0,up,[.82,.83,.77,.73])
    phrase(s,4,landing,[.79,.79,.74,.68])
    phrase(s,8,up,[.355,.381,.351,.322],'solo')
    phrase(s,12,'. A4 B4 D5 - E5 | A5 - - F#5 E5 D5 | E5 - D5 B4 - G4 | A4 - - . . .',
           [.351,.369,.354,.286],'solo')
    phrase(s,9,'. . . . F#4 A4 | G4 - - . . . | . . . E4 A4 C#5 | B4 - - . . . | . . . . D4 F#4 | G4 - - . . . | . E4 A4 C#5 - E5',.535)
    phrase(s,16,'F#4+D5 - C#5 B4 - F#4 | A4 - - . F#4 A4 | B4 - A4 G4 - D4 | F#4 - - . . . | G4+B4 - - A4 B4 D5 | A4 - - F#4 A4 D5 | B4 - E5 D5 - B4 | C#5 - - - . .',
           [.72,.73,.76,.70,.74,.79,.83,.726])
    phrase(s,16,'B3 - - D4 - F#4 | E4 - - - . . | D4 - - G4 - A4 | D5 - - A4 F#4 D4 | E4 - - - . . | F#4 - - . . . | G4 - - B4 - D5 | E5 - - . . .',
           [.26,.259,.281,.314,.247,.275,.305,.339],'solo')
    # A harp alone remembers the upbeat. The violin joins a beat later.
    phrase(s,24,'. A4 B4 D5 - E5 | F#5 - - E5 D5 A4 | G4 - - . . . | . . . . . .',.254,'KSHarp')
    phrase(s,25,'. . . A4 - D5 | E5 - - D5 B4 G4 | A4 - - . . .',.329,'solo')
    phrase(s,28,'. A4 B4 G4+D5 - E5 | A4+F#5 - - E5 D5 A4 | G4+B4 - - A4 B4 D5 | A4+E5 - - - . .',
           [.933,.928,.866,.862])
    phrase(s,28,'G4 - - B4 - - | D5 - - A4 - F#4 | E4 - G4 D4 - G4 | A4 - - C#5 - E5',
           [.34,.308,.316,.353],'solo')
    phrase(s,32,landing,[.402,.394,.379,.357],'solo')
    phrase(s,32,'D4 - G4 B4 - - | D4 - - . . . | . E4 F#4 G4 - E4 | F#4+A4 - - . . .',.684)
    phrase(s,36,'. A4 B4 D5 - E5 | F#5 - D5 A4 - F#4 | G4 - A4 B4 - - | A4 - - . . .',
           [.67,.694,.628,.50])
    for i,row in enumerate(s.rows):
        a=i*6
        bass,fifth,mid,top=row
        v=[1,.92,.87,.92,.79,.94,.68,1,.92,.70][i//4]
        if i<4:
            figure(s,'p',a,row,[0,1,2,3.12],[.42,.25,.28,.22])
            continue
        if i==39:
            continue
        if 24<=i<=27:
            if i>24:
                s.play('FOoh',note(top)+12,a+.01,5.97,.147,.25,swell=1.37)
            if i==27:
                figure(s,'KSHarp',a,'A2 E3 G3 A3 C#4 E4 A4 C#5'.split(),
                       [2.64,3.08,3.53,3.93,4.33,4.72,5.10,5.48],.159,.15)
            continue
        if i not in (7,15,23,35):
            figure(s,'p',a,[bass,fifth,mid],[0,1,3],[.457*v,.228*v,.274*v])
        if i in (5,9,11,13,17,19,21,29,31,33,37):
            roll=[fifth,mid,top,note(mid)+12,top,mid]
        else:
            roll=[mid,top,note(mid)+12,note(top)+12,note(mid)+12,top]
        if 7<i<36 and i not in (15,23):
            figure(s,'KSHarp',a,roll,[.06,1,2,3.03,4,5],.143*v,.31 if i%2 else -.24)
        if i in (7,11,15,19,23,31,35):
            for j,k in enumerate([note(top)+24,note(mid)+24,note(top)+12]):
                s.play('glass',k,a+3.10+j,3,.101*v,.27-j*.22)
        if i not in (7,15,23,38):
            s.play('susvib',note(bass)+12,a+.06,5.9,.183*v,.19,swell=1.08)
        if 12<=i<=34 and i not in (15,23):
            s.play('MOoh',mid,a+.15,5.84,.191*v,-.20,swell=1.31)
        if i in (5,7,9,11,13,15,37) or 16<=i<=35:
            s.play('FAh' if 28<=i<=34 else 'FOoh',note(top)+12,a+.17,5.84,.192*v,.22,swell=1.12)
        if 12<=i<16 or 20<=i<23 or 28<=i<35:
            s.play('FOh',note(mid)+12,a+1.53,4.5,.151*v,-.28,swell=1.31)
            s.play('VlnEns',top,a+.11,5.89,.132*v,.29,swell=1.37)
        if 28<=i<35:
            s.play('BKCtbss',bass,a+.06,5.85,.148,.02,swell=1.25)
    s.render()


def sunken_bell():
    # D minor, 4/4. The repeated A becomes a toll under the solo, then a
    # long wordless answer in the tenor register with the piano held back.
    s=Score('S','水底の鐘',70,8,"""
D2 A2 F3 A3
F2 C3 A3 E4
G2 D3 Bb3 D4
D2 A2 D3 A3
Bb1 F2 D3 A3
F2 C3 A3 C4
G2 D3 Bb3 D4
A1 E2 G3 C#4
D2 A2 F3 A3
C2 G2 E3 A3
Bb1 F2 D3 A3
A1 E2 F3 A3
G1 D2 G3 Bb3
F2 C3 A3 D4
Eb2 Bb2 G3 D4
A1 E2 G3 C#4
Bb1 F2 D3 A3
F2 C3 A3 C4
G2 D3 Bb3 D4
D2 A2 F3 A3
Bb1 F2 D3 A3
F2 C3 A3 C4
G1 D2 G3 Bb3
A1 E2 A3 D4
""")
    breathe(s,{4:.093,8:.098,12:.08,15.87:.154,20:.108,23.94:.13})
    bell='A4 - A4 - D5 - - C5 | A4 - - - . . G4 A4 | Bb4 - - A4 G4 - E4 - | F4 - - - . . . .'
    phrase(s,0,bell,[.85,.714,.832,.725])
    phrase(s,4,'A4 - A4 - D5 - - F5 | E5 - C5 - - . A4 C5 | Bb4 - A4 - G4 - F4 G4 | A4 - - - . . . .',
           [.787,.734,.739,.672])
    phrase(s,6,'. . . . D4 - - E4 | F4 - E4 - . . . .',.223,'solo')
    phrase(s,8,bell,[.425,.36,.396,.325],'solo')
    phrase(s,9,'. . . E4 G4 - . . | . . . . . . . . | . . . . A4 - G4 F4',.540)
    phrase(s,12,'D4 - D4 - G4 - - F4 | D4 - - - . . C4 D4 | Eb4 - - D4 Bb3 - G3 - | A3 - - - . . . .',
           [.252,.225,.238,.195],'MOh')
    phrase(s,12,'. . . . Bb4 - A4 G4 | A4 - D5 - F5 - - E5 | D5 - - . Bb4 - G4 - | E4 - - . . . . .',
           [.293,.362,.338,.275],'solo')
    phrase(s,16,'D4+A4 - A4 - F4+D5 - - C5 | F4+A4 - - - . . G4 A4 | D4+Bb4 - - A4 G4 - E4 - | D4+F4 - - - . . . .',
           [.905,.801,.888,.737])
    phrase(s,16,'F4 - - G4 A4 - D5 - | C5 - - A4 G4 F4 - . | G4 - D5 - Bb4 - - A4 | A4 - - G4 F4 - . .',
           [.34,.32,.382,.309],'solo')
    phrase(s,20,'A4 - A4 - D5 - - C5 | A4 - - - . . G4 A4 | G4 - - F4 E4 - D4 - | . . . . . . . .',
           [.699,.612,.638,.51])
    for i,row in enumerate(s.rows):
        a=i*8
        bass,fifth,mid,top=row
        if i<4:
            figure(s,'p',a,row,[0,1.95,3,4],[.45,.25,.28,.22])
            continue
        if i==23:
            s.play('p','A3',a,3,.258)
            continue
        v=[1,.67,.78,.74,.95,.56][i//4]
        if i in (4,8,12,16,20):
            for j in [0,2]:
                s.play('glass','D5' if i==12 else 'A5',a+j+.05,5,.132*v,-.18 if j else .22)
                s.play('KSHarp','D3' if i==12 else 'A3',a+j,4.92,.161*v,.04)
        if i not in (7,12,13,14,15,22):
            figure(s,'p',a,row,[0,1.08,2.05,3.95],[.464*v,.257*v,.283*v,.243*v])
        if i in (5,7,9,11,13,17,19,21):
            figure(s,'KSHarp',a,[note(mid)+12,top,mid],[4.5,5.58,6.59],.178*v,.27)
        if i not in (7,12,15,22):
            s.play('susvib',note(bass)+12,a+.06,7.92,.233*v,.19,swell=1.22)
        if 4<=i<=19 and i not in (12,15):
            s.play('BKCtbss',bass,a+.06,7.93,.172*v,.01,swell=1.18)
        if i<12 or i>=16:
            s.play('MOoh',mid,a+.13,7.83,.257*v,-.17,swell=1.23)
            if i not in (4,7,22):
                s.play('MAh' if 16<=i<20 else 'MOoh',top,a+1.25,6.73,.187*v,.22,swell=1.32)
        if i in (6,7,9,11,13,14,21) or 16<=i<20:
            s.play('FOoh',note(mid)+12,a+.24,7.8,.179*v,.21,swell=1.31)
        if 16<=i<20:
            s.play('FAh',note(top)+12,a+.12,7.91,.184*v,-.28,swell=1.12)
            s.play('VlnEns',top,a+.16,7.88,.163*v,.31,swell=1.45)
            figure(s,'KSHarp',a,[fifth,mid,top,note(mid)+12,top,mid],
                   [1,2,3,4,5,6],.13,.30)
    s.render()


def compare():
    # Use just the first four piano bars. Leave a breath before each change
    # of key and start the new phrases on whole seconds for easy seeking.
    folder=piano.ROOT/'audio'/'piano'
    cmd=[imageio_ffmpeg.get_ffmpeg_exe(),'-loglevel','error']
    cuts=[]
    for i,(code,end,span,db) in enumerate([('Q',10.2,11,0),('R',8.2,9,0),('S',13.4,13.5,1)]):
        cmd+=['-i',str(folder/(code+'.mp3'))]
        cuts.append(f'[{i}:a]atrim=end={end},afade=t=out:st={end-.82}:d=0.82,'
                    f'volume={db}dB,apad=whole_dur={span}[{code}]')
    cuts.append('[Q][R][S]concat=n=3:v=0:a=1[out]')
    subprocess.run(cmd+['-filter_complex',';'.join(cuts),'-map','[out]','-map_metadata','0',
        '-metadata','title=水鏡の祈り ／ 夜を渡る鳥 ／ 水底の鐘',
        '-metadata','album=No Dawn Beneath the Gate','-c:a','libmp3lame','-b:a','192k',
        '-y',str(folder/'QRS-piano.mp3')],check=True)


if __name__=='__main__':
    choir.source=Path(sys.argv[1])
    piano.BANK=dict(piano.samples(choir.source/'UprightPianoKW-SFZ+FLAC-20220221'))
    selected=sys.argv[2] if len(sys.argv)>2 else 'QRS'
    if selected!='compare':
        for code in selected:
            {'Q':reflection,'R':nightbird,'S':sunken_bell}[code]()
    if selected in ('QRS','compare'):
        compare()
