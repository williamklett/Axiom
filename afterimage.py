"""Afterimage. A cyclic 48-bar stereo cue. Requires NumPy and SciPy."""
import numpy as np
from scipy import signal
from scipy.io.wavfile import write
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
for block in range(12):
    at=16*block
    root,*tones=chords[block%4]
    energy=[.25,.38,.46,.64,.74,.79,.43,.16,.86,1,.72,.29][block]
    t=time(19)
    for j,n in enumerate(tones):
        for side in (-1,1):
            p=phase(n,t,side*.079+.042*sin(t*2.45+j)+.016*sin(21*t))
            saw=signal.sawtooth(p,.18)
            chord=low(np.tanh(saw*1.65),750+energy*1550)
            layer(at-1.25,chord*shape(t,1.4,1.5),.054,side*.83)
    t=time(16.5)
    p=phase(root,t,.04*sin(t*3))
    layer(at,np.tanh(1.25*sin(p)+.17*sin(2*p))*shape(t,3,4),.105+energy*.11,0,True)
    # A choir of synthetic vowels with formant emphasis and wandering pitch.
    for offset,n,d in motif:
        if block in [2,6,10]:n={76:73,71:69,64:61}.get(n,n)
        if block%4==3 and offset<8:continue
        if block in [4,5,9]:n+=12 if offset in [5.5,12] else 0
        t=time(d+1)
        p=phase(n-12,t,-.65*exp(-11*t)+.13*sin(29*t)+.075*sin(t*4))
        vocal=sum(sin(p*k+.24*sin(t*5))*w for k,w in enumerate([0,1,.47,.66,.19,.12,.11,.06]))
        voice=np.tanh(1.3*vocal)*shape(t,4,1.9)
        layer(at+offset,voice,.068+.035*energy,.28*sin(offset))
        layer(at+offset-.5,voice[::-1],.031,-.65)
    for k in range(32):
        t=time(1.75)
        n=tones[[1,2,0,3,1,0,2,3][k%8]]+12
        p=phase(n,t,.055*sin(22*t))
        pulse=sin(p+.63*sin(2*p))+.24*signal.square(p,.32)
        layer(at+k*.5,low(pulse,1500)*shape(t,80,15)*exp(-6*t),.053*energy,.72*sin(k*1.65))
    for k in range(16):
        t=time(1)
        p=2*pi*(49*t+1.4*(1-exp(-48*t)))
        if k%2==0 or energy>.55:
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
    room[:,ch]+=.63*rev[:length]
    room[:len(ir)-1,ch]+=.63*rev[length:]
cycle=(np.arange(length)*192/length)%1
pump=(1-.42*exp(-cycle*5)-.42*exp(-(1-cycle)*68))[:,None]
out=np.tanh(1.85*(room*pump+close))*.94
print('RMS',np.mean(out**2)**.5,'Peak',abs(out).max(),'Loop delta',abs(out[-1]-out[0]))
write('afterimage.wav',sr,(32767*out).astype('int16'))
