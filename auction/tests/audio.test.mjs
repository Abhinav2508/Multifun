import assert from 'node:assert/strict'
import {auctionAudio,cue} from '../client/audio.mjs'
const buttons={music:{},voice:{},musicLevel:{value:40}}
for(const b of Object.values(buttons))b.setAttribute=()=>{}
const spoken=[],gains=[],notes=[]
const events={},saved=new Map()
globalThis.document={getElementById:id=>buttons[id],addEventListener(type,fn){events[type]=fn}}
globalThis.SpeechSynthesisUtterance=class{constructor(text){this.text=text}}
globalThis.window={localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},addEventListener(){},SpeechSynthesisUtterance,
 speechSynthesis:{speak:u=>spoken.push(u.text),getVoices:()=>[],cancel(){}},
 AudioContext:class{
  currentTime=0
  resume(){}
  createGain(){return {connect(){},gain:{setTargetAtTime:v=>gains.push(v),setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}}}}
  createOscillator(){return {connect:e=>e,frequency:{},start:t=>notes.push(t),stop(){}}}
 }}
const audio=auctionAudio(assert.fail)
const s={status:'RUNNING',progress:{pos:4,phase:'OPEN'},teams:[{id:'a',number:1},{id:'b',number:2}],player:{name:'Example'}}
const tick=(time=20)=>audio.update(s,time)
tick()
assert.equal(notes.length+spoken.length,0)
assert.equal(buttons.music.textContent,'Music: On')
assert.equal(buttons.voice.textContent,'Auctioneer: On')
events.click({type:'click'})
tick()
assert.ok(notes.length&&gains.at(-1)>0)
assert.deepEqual(spoken,[])
buttons.music.onclick()
assert.equal(gains.at(-1),0)
await buttons.music.onclick()
buttons.voice.onclick()
buttons.voice.onclick()
tick()
assert.ok(notes.length&&gains.at(-1)>0)
assert.deepEqual(spoken,['Auctioneer ready.'])
Object.assign(s.progress,{leader:'a',amount:150})
tick();tick()
assert.equal(spoken.length,2)
assert.match(spoken.at(-1),/1 crore 50 lakh, bidder 1/)
Object.assign(s.progress,{leader:'b',amount:200})
tick()
assert.match(spoken.at(-1),/2 crore, bidder 2/)
tick(6);tick(5);tick(3)
assert.deepEqual(spoken.slice(-2),['Going once!','Going twice!'])
s.progress.phase='SOLD'
tick()
assert.match(spoken.at(-1),/Sold! Bidder 2/)
audio.silence()
assert.equal(gains.at(-1),0)
const total=spoken.length
tick()
assert.equal(spoken.length,total)
s.status='PAUSED';tick()
assert.equal(gains.at(-1),0)
s.status='RUNNING';tick()
assert.equal(spoken.at(-1),'Auction resumed.')
s.progress={pos:5,phase:'MYSTERY'}
tick()
assert.doesNotMatch(spoken.at(-1),/Example/)
s.progress.phase='OPEN';tick()
assert.match(spoken.at(-1),/Example/)
s.progress.phase='UNSOLD';tick()
assert.equal(spoken.at(-1),'Unsold.')
buttons.voice.onclick()
s.progress.pos++;s.progress.phase='OPEN';tick()
assert.equal(spoken.at(-1),'Unsold.')
s.status='COMPLETED';tick()
assert.equal(gains.at(-1),0)
console.log('PASS auction music and voice controls, bids, countdown, results, pause and reconnect (mock browser)')

buttons.music.onclick()
buttons.musicLevel.value='17'
buttons.musicLevel.oninput()
buttons.musicLevel.value='40'
const restored=auctionAudio(assert.fail)
assert.equal(buttons.music.textContent,'Music: Off')
assert.equal(buttons.voice.textContent,'Auctioneer: Off')
assert.equal(buttons.musicLevel.value,'17')
const count=notes.length+spoken.length
events.keydown({type:'keydown'})
s.status='RUNNING'
restored.update(s,20)
restored.update(s,3)
assert.equal(notes.length+spoken.length,count)
console.log('PASS default-on audio, gesture unlock and saved mute and volume settings')

buttons.delivery={}
buttons.sampleVoice={}
buttons.voiceChoice={value:'english'}
let sample
window.speechSynthesis.getVoices=()=>[{lang:'en-IN',voiceURI:'english'}]
window.speechSynthesis.speak=u=>{sample=u}
auctionAudio(assert.fail)
buttons.voice.onclick()
buttons.delivery.value='calm'
buttons.delivery.onchange()
buttons.sampleVoice.onclick()
assert.equal(sample.voice.voiceURI,'english')
assert.equal(sample.rate,.93)
assert.match(sample.text,/Welcome/)
buttons.delivery.value='fast'
buttons.delivery.onchange()
buttons.sampleVoice.onclick()
assert.equal(sample.rate,1.17)
auctionAudio(assert.fail)
assert.equal(buttons.delivery.value,'fast')
console.log('PASS voice choice, delivery preview and preference recovery')
