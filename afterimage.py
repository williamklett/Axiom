"""Afterimage. A cyclic 48-bar stereo cue. Requires NumPy and SciPy."""
import argparse
import numpy as np
from scipy import signal
from scipy.io.wavfile import write
parser=argparse.ArgumentParser()
scores=parser.add_mutually_exclusive_group()
scores.add_argument('--halation', action='store_true', help='Render the luminous synth score')
scores.add_argument('--underpass', action='store_true', help='Render the alternate industrial score')
options=parser.parse_args()
dark=options.underpass
bloom=options.halation
sr=44100
beat=60/122
length=round(192*beat*sr)
rng=np.random.default_rng(104)
sin,pi,exp=np.sin,np.pi,np.exp
air=np.zeros((length,2),dtype=np.float32)
close=np.zeros_like(air)

def time(beats):
    return np.arange(round(beats*beat*sr))/sr

def layer(at,x,level,pan=0,dry=False):
    bus=close if dry else air
    i=round(at*beat*sr)%length
    data=x[:,None]*level*np.sqrt([1-pan,1+pan])
    n=min(len(x),length-i)
    bus[i:i+n]+=data[:n]
    if len(x)>n:bus[:len(x)-n]+=data[n:]

def phase(note,t,bend=0):
    f=440*2**((note-69+bend)/12)
    return 2*pi*np.cumsum(f+0*t)/sr

def low(x,hz):
    return signal.sosfilt(signal.butter(2,hz,fs=sr,output='sos'),x)

def shape(t,a,r):
    return (1-exp(-a*t))*(1-exp(-r*(t[-1]-t)))

# Pivot on C# and G# through changing inversions.
chords=[[38,57,61,64,68],[33,56,59,61,64],[30,52,57,61,68],[28,52,56,59,66]]
motif=[(0,73,2.7),(3,76,1.9),(5.5,68,2.3),(8.5,71,2),(11,68,1),(12,64,3.6)]
if dark:
    # Suspended F, with a semitone descent and a second bass voice below the pulse.
    chords=[[29,48,53,56,60],[29,46,53,55,61],[25,44,51,53,60],[30,48,53,56,61]]
    motif=[(.35,72,2.3),(3.5,73,.87),(5,72,1.5),(7,68,3.2),(11.75,65,2.25),(15,67,.5)]
    # Street noise, passing trains and pitch-drifting electrical resonance.
    for k in range(6):
        t=time(28)
        envelope=sin(pi*t/t[-1])**2
        metallic=phase(85+(-1)**k,t,.58*np.tanh(4-t)+.1*sin(6*t))
        brake=sin(metallic+.85*sin(metallic*1.006))
        rumble=low(rng.standard_normal(len(t)),325)
        layer(k*32-5,rumble*envelope,.29,(-1)**k*.45)
        layer(k*32-3,brake*envelope,.009,(-1)**k*.61)
    t=time(192)
    layer(0,(sin(100*pi*t)+.29*sin(300*pi*t))*shape(t,2,2),.024,0,True)
if bloom:
    # The E floats above shifting harmony. The last B-flat under it never resolves.
    chords=[[29,53,57,60,64],[33,52,55,60,64],[26,53,57,60,64],[34,53,57,62,64]]
    motif=[(0,76,3.6),(4,79,1.55),(6,81,2.8),(9,84,2.3),(12,83,1.5),(14,76,1.8)]
for block in range(12):
    at=16*block
    root,*tones=chords[block%4]
    energy=[.25,.38,.46,.64,.74,.79,.43,.16,.86,1,.72,.29][block]
    if dark:
        energy=[.54,.57,.82,.9,.45,.30,.78,.87,.99,.93,.61,.40][block]
        for j in range(16):
            t=time(.94)
            p=phase(root+12,t,.19*sin(9*t)-.65*exp(-17*t))
            reese=np.tanh(1.9*(sin(p)+.44*sin(1.012*p)+.18*sin(2*p)))
            layer(at+j+.19,low(reese,240)*shape(t,13,23),energy*.094,0,True)
    if bloom:
        energy=[.31,.42,.56,.68,.82,.93,.71,.24,1,.98,.75,.43][block]
        # Slow glass harmonics with a detuned, octave-wide cloud underneath.
        t=time(21)
        for side in [-1,1]:
            for i,n in enumerate(tones):
                p=phase(n+12,t,side*.109+.065*sin(t*2.8+i)+.012*sin(19*t))
                halo=sin(p+.34*sin(p*2))+.22*sin(2*p)+.1*sin(3*p)
                layer(at-2+i*.17,halo*shape(t,.81,.96),.017*energy+.006,side*.86)
        for j in range(16):
            t=time(3.6)
            n=tones[[0,2,3,1,2,3,2,1][j%8]]+(24 if j%4==3 else 12)
            p=phase(n,t,.055*sin(12*t)+.16*exp(-12*t))
            bell=sin(p+.74*exp(-6*t)*sin(2.003*p))
            layer(at+j+.5,bell*exp(-3.4*t)*shape(t,54,7),.068*energy,.81*sin(j*1.92))
        # A high, aching answer to the choir. Bend up into each held note.
        if block in [1,3,4,5,8,9,10]:
            for start,n,d in [(0,72,5),(4.5,76,2.5),(7,79,1.5),(8.5,81,6.9)]:
                t=time(d+1.6)
                p=phase(n,t,-1.46*exp(-7*t)+.118*sin(29*t))
                lead=sin(p+.45*sin(p*2))+.18*sin(2*p)
                layer(at+start,lead*shape(t,4,1.48),.082*energy,.11)
        t=time(16)
        layer(at,low(rng.standard_normal(len(t)),2800)*sin(pi*t/t[-1])**6,.028*energy,-.45)
    t=time(19)
    for j,n in enumerate(tones):
        for side in (-1,1):
            p=phase(n,t,side*.079+.042*sin(t*2.45+j)+.016*sin(21*t))
            saw=signal.sawtooth(p,.18)
            chord=low(np.tanh(saw*1.65),750+energy*(2450 if bloom else 1550))
            layer(at-1.25,chord*shape(t,1.4,1.5),.054,side*.83)
    t=time(16.5)
    p=phase(root,t,.04*sin(t*3))
    layer(at,np.tanh(1.25*sin(p)+.17*sin(2*p))*shape(t,3,4),.105+energy*.11,0,True)
    # A choir of synthetic vowels with formant emphasis and wandering pitch.
    for offset,n,d in motif:
        if bloom and block%4==3:n={83:81,79:77}.get(n,n)
        if not dark and not bloom and block in [2,6,10]:n={76:73,71:69,64:61}.get(n,n)
        if block%4==3 and offset<8:continue
        if not dark and not bloom and block in [4,5,9]:n+=12 if offset in [5.5,12] else 0
        t=time(d+1)
        p=phase(n-12,t,-.65*exp(-11*t)+.13*sin(29*t)+.075*sin(t*4))
        vocal=sum(sin(p*k+.24*sin(t*5))*w for k,w in enumerate([0,1,.47,.66,.19,.12,.11,.06]))
        voice=np.tanh(1.3*vocal)*shape(t,4,1.9)
        if dark:
            # Irregular gating, reversed pickups and a dim octave ghost.
            voice*=.76+.24*np.tanh(3*sin(2*pi*t/beat*2))
            layer(at+offset+.03,low(sin(p*.5)*shape(t,5,1.5),720),.042,.45)
        layer(at+offset,voice,.068+.035*energy,.28*sin(offset))
        layer(at+offset-.5,voice[::-1],.031,-.65)
    for k in range(32):
        t=time(1.75)
        n=tones[[1,2,0,3,1,0,2,3][k%8]]+(0 if dark else 12)
        p=phase(n,t,.055*sin(22*t))
        pulse=sin(p+.63*sin(2*p))+(.09 if bloom else .24)*signal.square(p,.32)
        layer(at+k*.5,low(pulse,790 if dark else 1500)*shape(t,80,15)*exp(-6*t),.053*energy,.72*sin(k*1.65))
    for k in range(16):
        t=time(1)
        p=2*pi*((43 if dark else 49)*t+1.4*(1-exp(-48*t)))
        if bloom and block==7:continue
        if k%2==0 or energy>.55 or (dark and block!=5):
            layer(at+k,sin(p)*exp(-9*t)*shape(t,460,50),.43*energy,0,True)
        if k%4==2 and energy>.37:
            noise=rng.standard_normal(len(t))
            snare=(low(noise,4100)-low(noise,690))*exp(-12*t)+.24*sin(1120*t)*exp(-22*t)
            layer(at+k+.017,snare*shape(t,500,25),.19*energy)
        noise=rng.standard_normal(len(t))
        layer(at+k+.5,(noise-low(noise,4700))*exp(-25*t)*shape(t,320,18),.037*energy,.36,True)
# Wrap tails through the loop seam so the first bar already has a room.
room=air.copy()
for n in range(1,6):
    room+=np.roll(air[:,::(-1)**n],round(.75*beat*sr*n),axis=0)*.46**n
for ch in range(2):
    t=time(14)
    ir=low(rng.standard_normal(len(t)),4600)*exp(-1.12*t)*shape(t,12,2)
    rev=signal.oaconvolve(room[:,ch],ir/np.linalg.norm(ir))
    room[:,ch]+=(.81 if bloom else .63)*rev[:length]
    room[:len(ir)-1,ch]+=(.81 if bloom else .63)*rev[length:]
cycle=(np.arange(length)*192/length)%1
pump=(1-.42*exp(-cycle*5)-.42*exp(-(1-cycle)*68))[:,None]
if bloom:
    pump=1-.64*exp(-cycle*5.6)[:,None]-.64*exp(-(1-cycle)*76)[:,None]
out=np.tanh((1.41 if bloom else 1.55 if dark else 1.85)*(room*pump+close))*.94
print('RMS',np.mean(out**2)**.5,'Peak',abs(out).max(),'Loop delta',abs(out[-1]-out[0]))
write('halation.wav' if bloom else 'underpass.wav' if dark else 'afterimage.wav',sr,(32767*out).astype('int16'))
