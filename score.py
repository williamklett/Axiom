"""Render Undertow with numpy and scipy."""
import numpy as np
from scipy import signal
from scipy.io.wavfile import write
rng=np.random.default_rng(17)
sr=44100
beat=60/122
size=round(192*beat*sr)
mix=np.zeros((size,2),np.float32)
wet=np.zeros_like(mix)
sin,exp=np.sin,np.exp
tau=2*np.pi
def clock(length):
    return np.arange(round(length*beat*sr))/sr
def add(at,x,pan=0,fx=False):
    a=round(at*beat*sr)
    b=min(size,a+len(x))
    if a<b:
        (wet if fx else mix)[a:b]+=x[:b-a,None]*np.sqrt([1-pan,1+pan])
def soft(t):
    return (1-exp(-t*200))*np.minimum(1,(t[-1]-t)*90)
def freq(n):
    return 55*2**(n/12)
def phase(hz):
    return tau*np.cumsum(hz)/sr
def hiss(t,f):
    return signal.sosfilt(signal.butter(2,f,'highpass',fs=sr,output='sos'),rng.normal(size=len(t)))
for bar in range(48):
    start=4*bar
    root=[0,-2,-5,-4][bar//2%4]
    intensity=np.interp(bar,[0,8,20,24,31,32,39,40,47],[.15,.45,.74,.28,1,1,.88,.22,0])
    if bar%2==0:
        t=clock(10)
        for j,n in enumerate([[0,7,10,15,19],[-2,5,9,12,17],[-5,2,7,10,14],[-4,3,6,10,15]][bar//2%4]):
            for side in [-1,1]:
                p=tau*freq(12+n)*t*(1+side*.002)+.28*sin(3*t+j)
                add(start,.031*(sin(p)+.24*sin(2*p))*sin(np.pi*t/t[-1])**1.4,side*.78,True)
    if bar%4==3:
        t=clock(4)
        p=tau*freq(root+31)*t
        smear=sum(sin(k*p+.35*sin(23*t))/k for k in range(1,10))
        add(start,(.085*np.tanh(smear*2)*exp(-1.45*t)*soft(t))[::-1],.6,True)
    for i in range(4):
        at=start+i
        if 2<=bar<40 and bar not in [24,25,31]:
            t=clock(.98)
            add(at,.75*np.tanh(1.6*sin(tau*(46*t+1.9*(1-exp(-54*t))+.24*(1-exp(-490*t)))))*exp(-8*t)*soft(t))
            if i%2 and bar>=6:
                t=clock(.46)
                clap=signal.sosfilt(signal.butter(2,[900,4300],fs=sr,btype='bandpass',output='sos'),rng.normal(size=len(t)))
                add(at,.18*clap*(exp(-20*t)+.6*exp(-110*abs(t-.019))))
        if 4<=bar<40:
            for step in ([.29,.5,.79] if intensity>.58 else [.5]):
                t=clock(.42)
                add(at+step,.074*hiss(t,7400)*exp(-t*(19 if step==.5 else 70))*soft(t),rng.uniform(-.7,.7))
        if 2<=bar<40 and bar not in [24,25,31]:
            t=clock(.69)
            n=root+([0,0,7,3] if bar%2 else [0,12,0,7])[i]
            p=phase(freq(n+(3 if i%2 else -2)*exp(-24*t)+.13*sin(25*t)))
            add(at+.33,.35*np.tanh(1.6*sin(p+.52*sin(2*p)*exp(-9*t)))*soft(t)*exp(-4*t))
        if bar>=4 and bar<44:
            for step in ([.28,.78] if intensity>.72 else [.78]):
                t=clock(.35)
                p=phase(160+intensity*1900*exp(-rng.uniform(14,48)*t)+350*sin(17*t)**2)
                add(at+step,(sin(p+.67*sin(2*p))+.18*hiss(t,2000))*soft(t)*exp(-25*t)*.115,rng.uniform(-.85,.85),True)
    if 8<=bar<44 and (bar%2==0 or intensity>.8):
        for offset,n,d in [(0.5,19,1.24),(1.79,22,.64),(2.5,27 if bar%4 else 26,1.49)]:
            t=clock(d)
            p=phase(freq(root+n-5*exp(-14*t)+.22*sin(31*t)))
            add(start+offset,(.055+.07*intensity)*sin(p+(1+intensity)*sin(2*p)*exp(-3*t))*sin(np.pi*t/t[-1])**.72,.35*sin(bar+offset),True)
    if 26<=bar<32:
        t=clock(4)
        add(start,.045*hiss(t,3200)*((bar-26+t/beat/4)/6)**2)
        for at in np.arange(0,4,1 if bar<29 else .5 if bar<31 else .125):
            t=clock(.12)
            add(start+at,.06*hiss(t,1200)*exp(-65*t))
for k in range(1,6):
    delay=round(.75*k*beat*sr)
    mix[delay:]+=wet[:-delay,::(-1)**k]*(.47**k)
mix+=wet
for side in range(2):
    t=clock(6)
    ir=rng.normal(size=len(t))*exp(-2.6*t)
    ir[:1500]=0
    mix[:,side]+=.24*signal.oaconvolve(wet[:,side],ir/np.linalg.norm(ir))[:size]
mix[-4*sr:]*=np.linspace(1,0,4*sr)[:,None]
mix=np.tanh(1.48*mix)*.93
print('peak',abs(mix).max(),'rms',np.sqrt(np.mean(mix**2)))
write('undertow.wav',sr,(32767*mix).astype('int16'))
