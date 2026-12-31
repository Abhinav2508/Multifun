// Audio follows server snapshots. It never emits game actions.
export function cue(s,time){
 const {phase,pos,leader,amount}=s.progress
 const bidder=s.teams.find(t=>t.id===leader)?.number
 const price=[Math.floor(amount/100)?Math.floor(amount/100)+' crore':'',amount%100?amount%100+' lakh':''].join(' ').trim()
 const key=pos+'-'+phase
 if(s.status!=='RUNNING')return {key:s.status}
 if(phase==='SOLD')return {key,text:'Sold! Bidder '+bidder+', '+price+'.'}
 if(phase==='UNSOLD')return {key,text:'Unsold.'}
 if(phase==='MYSTERY')return {key,text:'Mystery player.'}
 if(phase==='INTERMISSION')return {key,text:'Set complete.'}
 if(phase!=='OPEN'||time<=0)return {key:key+'-closed'}
 const bid=key+'-'+leader+'-'+amount
 if(time<=3)return {key:bid+'-twice',text:'Going twice!'}
 if(time<=6)return {key:bid+'-once',text:'Going once!'}
 if(leader)return {key:bid,text:price+', bidder '+bidder+'.'}
 return {key:bid,text:s.player?.name+'. Bidding open!'}
}

// Schedule a short lookahead on the audio clock, independent of frame rate.
function score(ctx){
 const out=ctx.createGain()
 out.gain.value=0
 out.connect(ctx.destination)
 let next=0,step=0,playing=false
 function tone(at,midi,length,level,type){
  const osc=ctx.createOscillator(),env=ctx.createGain()
  osc.type=type
  osc.frequency.value=440*2**((midi-69)/12)
  env.gain.setValueAtTime(0,at)
  env.gain.linearRampToValueAtTime(level,at+Math.min(.055,length/5))
  env.gain.exponentialRampToValueAtTime(.0001,at+length)
  osc.connect(env).connect(out)
  osc.start(at);osc.stop(at+length)
 }
 return (on,urgent,volume)=>{
  if(!on&&!playing)return
  const now=ctx.currentTime
  out.gain.setTargetAtTime(on?volume:0,now,.045)
  if(!playing){step=0;next=now+.02}
  playing=on
  if(!on)return
  next=Math.max(next,now+.005)
  while(next<now+.22){
   const root=[38,34,41,33][Math.floor(step/16)%4]
   const beat=urgent ? .16 : .26
   if(step%4===0){
    tone(next,root,.63,.32,'sine')
    tone(next,root+19,beat*5,.065,'triangle')
   }
   if(step%2===0||urgent)tone(next,root+12,.15,.17,'triangle')
   const note=[62,69,65,64,62,70,69,64][Math.floor(step/4)%8]
   if(step%4===2)tone(next,note,.48,.07,'sine')
   tone(next,step%4?91:98,.04,.025,'triangle')
   next+=beat;step++
  }
 }
}

export function auctionAudio(note){
 const music=document.getElementById('music'),voice=document.getElementById('voice')
 const choice=document.getElementById('voiceChoice')
 const delivery=document.getElementById('delivery'),preview=document.getElementById('sampleVoice')
 const styles={classic:[1.08,1],calm:[.93,.86],fast:[1.17,1.12]}
 const level=document.getElementById('musicLevel'),speech=window.speechSynthesis
 const storageKey='auctionAudio.v1'
 let prefs
 try{prefs=JSON.parse(window.localStorage.getItem(storageKey))}catch{}
 if(delivery){
  delivery.value=Object.hasOwn(styles,prefs?.delivery)?prefs.delivery:'classic'
  delivery.onchange=save
 }
 let musicOn=prefs?.music!==false,voiceOn=prefs?.voice!==false
 if(Number.isFinite(prefs?.volume))level.value=String(Math.max(0,Math.min(100,prefs.volume)))
 function save(){
  try{
   window.localStorage.setItem(storageKey,JSON.stringify({delivery:delivery?.value,music:musicOn,voice:voiceOn,volume:Number(level.value)}))
  }catch{} // Storage may be unavailable in private browsing.
 }
 let ctx,play,last,current,active=false,urgent=false,unlocked=false
 label(music,'Music',musicOn)
 label(voice,'Auctioneer',voiceOn)
 function label(button,name,on){
  button.textContent=name+(on?': On':': Off')
  button.setAttribute('aria-pressed',String(on))
 }
 function mix(){
  play?.(musicOn&&active,urgent,Number(level.value)/100*(current ? .28 : 1))
 }
 function stopVoice(){
  if(current){current=null;speech.cancel()}
 }
 function speak(text){
  try{announce(text)}catch{
   current=null;voiceOn=false;label(voice,'Auctioneer',false)
   note('Auctioneer unavailable in this browser.')
  }
 }
 function announce(text){
  stopVoice()
  if(!unlocked||!voiceOn||!text)return
  const line=new SpeechSynthesisUtterance(text)
  line.lang='en-IN'
  const voices=speech.getVoices().filter(v=>v.lang.startsWith('en'))
  const preferred=voices.find(v=>v.voiceURI===choice?.value)||voices.find(v=>v.lang==='en-IN')||voices[0]
  if(preferred)line.voice=preferred
  const [rate,pitch]=styles[delivery?.value]||styles.classic
  line.rate=rate;line.pitch=pitch
  line.onend=line.onerror=e=>{
   if(current!==line)return
   current=null
   if(e.error){
    voiceOn=false;label(voice,'Auctioneer',false)
    note('Speech unavailable. Check your English voice settings.')
   }
  }
  current=line
  speech.speak(line)
 }
 async function startMusic(){
  if(!musicOn||music.disabled)return
  try{
   ctx??=new window.AudioContext()
   play??=score(ctx)
   await ctx.resume()
   mix()
  }catch{
   music.disabled=true;music.textContent='Music unavailable';music.setAttribute('aria-pressed','false')
   note('Music unavailable in this browser.')
  }
 }
 // A real gesture on the join screen or in a restored room unlocks playback.
 function unlock(event){
  if(event.type==='keydown'&&(event.repeat||event.ctrlKey||event.altKey||event.metaKey))return
  if(unlocked)return
  unlocked=true
  startMusic()
 }
 document.addEventListener('click',unlock)
 document.addEventListener('keydown',unlock)
 music.onclick=()=>{
  unlocked=true
  musicOn=!musicOn
  label(music,'Music',musicOn)
  save()
  if(musicOn)return startMusic()
  mix()
 }
 level.oninput=()=>{save();mix()}
 if(!speech||!window.SpeechSynthesisUtterance){
  voice.disabled=true;voice.textContent='Voice unavailable';voice.setAttribute('aria-pressed','false')
 }
 if(preview){
  preview.disabled=voice.disabled
  preview.onclick=()=>{
   if(!voiceOn)return note('Turn on the auctioneer to hear a preview.')
   unlock({type:'click'})
   speak('Welcome to Auction Arena. Bidding is open!')
  }
 }
 voice.onclick=()=>{
  unlock({type:'click'})
  voiceOn=!voiceOn
  label(voice,'Auctioneer',voiceOn)
  save()
  speak('Auctioneer ready.')
 }
 function silence(){
  active=false;last=undefined
  stopVoice();mix()
 }
 document.addEventListener('visibilitychange',silence)
 window.addEventListener('pagehide',silence)
 function update(s,time){
  if(document.hidden)return
  const running=s.status==='RUNNING'
  if(!running&&active)stopVoice()
  active=running
  urgent=s.progress.phase==='OPEN'&&time<=10
  const next=cue(s,time)
  // First snapshot after reconnect is a baseline, never replay its announcements.
  if(running&&last!==undefined&&last!==next.key){
   if(last==='PAUSED')speak('Auction resumed.')
   else speak(next.text)
  }
  last=next.key
  mix()
 }
 return {update,silence}
}
