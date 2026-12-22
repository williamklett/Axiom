// Find the bijection preserving the most ordered pairs, fixing silence.
// Break ties by keeping the fundamental, then favoring a brighter double pulse.
const shore = (a,b) => (a+b)%4
const tower = (a,b) => a^b
const states = [0,1,2,3]
const candidates = []
for (const a of [1,2,3]) for (const b of [3,2,1]) {
  if (a===b) continue
  const map = [0,a,b,6-a-b]
  let score = 0
  for (const x of states) for (const y of states)
    if (map[shore(x,y)]===tower(map[x],map[y])) score++
  candidates.push({map,score})
}
const {map,score} = candidates.sort((a,b)=>b.score-a.score)[0]
const el = id => document.getElementById(id)
const track=new Audio('undertow.wav')
track.loop=true
track.volume=.46
let room = 0, note = 0, audio, enabled = false
function sound(on) {
  if (!window.AudioContext) return
  if (!audio) {
    audio = new AudioContext()
    // Filtered wash with a slowly rising and falling tide.
    const buffer = audio.createBuffer(2,audio.sampleRate*8,audio.sampleRate)
    for (let c=0;c<2;c++) {
      const data = buffer.getChannelData(c)
      for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1
    }
    const noise=audio.createBufferSource(), filter=audio.createBiquadFilter()
    noise.buffer=buffer
    noise.loop=true
    filter.frequency.value=540
    const wave=audio.createOscillator(), depth=audio.createGain(), volume=audio.createGain()
    wave.frequency.value=.117
    depth.gain.value=320
    volume.gain.value=.16
    wave.connect(depth).connect(filter.frequency)
    noise.connect(filter).connect(volume).connect(audio.destination)
    wave.start()
    noise.start()
  }
  enabled=on
  if(on) { audio.resume(); track.play() }
  else { audio.suspend(); track.pause() }
  el('sound').textContent=on?'Sound on':'Sound off'
}
function ring(n,delay=0) {
  if(!enabled) return
  const start=audio.currentTime+delay
  const osc=audio.createOscillator(), gain=audio.createGain()
  osc.frequency.value=[110,220,330,440][n]
  gain.gain.setValueAtTime(0,start)
  gain.gain.linearRampToValueAtTime(.13,start+.025)
  gain.gain.exponentialRampToValueAtTime(.0001,start+2.2)
  osc.connect(gain).connect(audio.destination)
  osc.start(start)
  osc.stop(start+2.25)
}
function render(line) {
  document.querySelectorAll('img').forEach((img,i)=>img.classList.toggle('active',i===room))
  el('place').textContent=['01   /   The strand','02   /   The threshold','03   /   The lantern','04   /   Contact'][room]
  el('line').textContent=line
  el('signal').textContent=room===3?'The sounding   /   Complete':room===2?'Signal  3':
    'Signal  '+note+(room?'    ·    Lock  3':'    ·    '+(note?'Across the veil  '+map[note]:'Silent'))
  el('pulse').hidden=room>=2
  el('back').hidden=room!==1
  const action=['Approach tower','Open door','Touch lens','Play again'][room]
  el('go').innerHTML='<kbd>W</kbd> '+action
  el('target').setAttribute('aria-label',action)
  el('target').hidden=room===3
}
function act(key) {
  if(key==='m') return sound(!enabled)
  if(!audio) sound(true)
  if(key==='f' && room<2) {
    const old=note
    note=(room?tower:shore)(note,1)
    ring(note)
    render(room ? (note===3?'The latch clicks.':note===0?'The two pulses cancel.':'The door hums back.') :
      (old===3?'Four pulses bring silence.':'The signal builds in the salt air.'))
  } else if(key==='s' && room===1) {
    note=map.indexOf(note)
    room=0
    ring(note)
    render('Here, identical pulses add together.')
  } else if(key==='w') {
    if(room===0) {
      const before=note
      note=map[note]
      room=1
      ring(before)
      ring(note,.45)
      render(note===3?'The veil shifts your signal from 2 to 3.': 'The lock is listening for signal 3.')
    } else if(room===1) {
      if(note!==3) {
        ring(0)
        return render('Locked. Try building a signal on the beach.')
      }
      room=2
      ;[1,2,3].forEach((n,i)=>ring(n,i*.37))
      render('A pulse comes from inside the glass.')
    } else if(room===2) {
      room=3
      ring(0)
      render('Something taps back.')
    } else {
      room=note=0
      render('Reach the lighthouse.')
    }
  }
}
for (const [id,key] of Object.entries({sound:'m',target:'w',go:'w',back:'s',pulse:'f'}))
  el(id).onclick=()=>act(key)
window.onkeydown=e=>{
  if(!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && /^[wfsm]$/i.test(e.key)) act(e.key.toLowerCase())
}
render('Reach the lighthouse.')
