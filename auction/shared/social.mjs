import {portrait} from './profiles.mjs'
const $=id=>document.getElementById(id)
const escapeText=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
// All cues use public lot state except for the local participant's ceiling.
export function biddingWar(s){
 return s.status==='RUNNING'&&s.progress.phase==='OPEN'&&s.bids.length>=5&&
  new Set(s.bids.map(b=>b.bidder)).size>1
}
export function extended(previous,current){
 return current.status==='RUNNING'&&previous?.status==='RUNNING'&&
  current.settings.extension&&!current.settings.reset&&previous.progress.pos===current.progress.pos&&
  current.progress.phase==='OPEN'&&current.progress.amount>(previous.progress.amount||0)&&
  current.due>previous.due&&current.due===Number(current.bids[0]?.at_ms)+5000
}
export function targetWarning(cap,amount,step,price){
 if(!cap)return ''
 if(amount>cap)return 'Above target by '+price(amount-cap)
 if(amount===cap)return 'At target · '+price(cap)
 return amount+step>=cap?'Near target · '+price(cap):''
}
export function spectator(request,price,note){
 $('observe').onclick=async()=>{
  $('observe').disabled=true
  try{
   const b=await request('observe',{},'')
   $('access').hidden=true
   $('publicBoard').hidden=false
   let due=0,phase,status
   function display(x){
    phase=x.phase;status=x.status
    due=Date.now()+Number(x.due)-Date.parse(x.now)
    const leader=x.teams.find(t=>t.id===x.leader)
    $('spectatorView').innerHTML='<small>Live scoreboard · '+x.status+' · '+escapeText(x.title)+'</small><div class="podium">'+
     (x.player?portrait(x.player,true):'')+'<div><h2>'+(x.player?.name||x.phase||'Waiting for teams')+'</h2>'+
     (leader?escapeText(leader.name)+' · '+price(+x.amount):x.player?'Base '+price(x.player.base):'')+
     '</div><strong id="specClock"></strong></div><div class="clubGrid">'+x.teams.map(t=>
      '<div class="clubCard" style="border-left:5px solid '+t.color+'"><h3>#'+t.number+' '+escapeText(t.name)+'</h3>'+t.total+'/25 · '+price(t.purse)+' left'+
      (x.scores?' · '+x.scores[t.id].total+'/100'+(x.scores[t.id].eligible?'':' · Incomplete'):'')+'</div>').join('')+'</div>'
    tick()
   }
   function tick(){
    const left=Math.max(0,Math.ceil((due-Date.now())/1000))
    $('specClock').textContent=status!=='RUNNING'?status:phase!=='OPEN'?phase:
     !left?'Closing':(left<=3?'Going twice · ':left<=6?'Going once · ':'')+left+'s'
   }
   display(b)
   setInterval(tick,500)
   async function poll(){
    try{display(await request('observe',{},''))}
    catch{note('Scoreboard reconnecting')}
    setTimeout(poll,2000)
   }
   setTimeout(poll,2000)
  }catch(e){note(e.message);$('observe').disabled=false}
 }
}
export function intercom(request,note,team){
 const join=$('listen'),talk=$('talk')
 let ctx,reader,mic,worklet,active=false,held=false,session=0,pressId=0,source
 const test=$('testMic'),result=$('micResult')
 let checking=false,checkId=0,testStream,testContext,checkTimer
 function finishCheck(message=''){
  checkId++
  checking=false
  clearInterval(checkTimer)
  testStream?.getTracks().forEach(track=>track.stop())
  testStream=null
  testContext?.close().catch(()=>{})
  testContext=null
  test.textContent='Test mic'
  result.textContent=message
 }
 test.onclick=async()=>{
  if(checking)return finishCheck()
  if(held)return note('Release the talk button first.')
  if(!navigator.mediaDevices?.getUserMedia)return note('Microphone requires HTTPS or localhost.')
  checking=true
  const attempt=++checkId
  test.textContent='Stop test'
  result.textContent='Private check · nothing sent'
  try{
   testContext=new AudioContext()
   await testContext.resume()
   if(attempt!==checkId)return
   const stream=await navigator.mediaDevices.getUserMedia({audio:true})
   if(attempt!==checkId){stream.getTracks().forEach(t=>t.stop());return}
   testStream=stream
   const meter=testContext.createAnalyser()
   testContext.createMediaStreamSource(stream).connect(meter)
   const samples=new Float32Array(meter.fftSize)
   let peak=0,ticks=0
   checkTimer=setInterval(()=>{
    meter.getFloatTimeDomainData(samples)
    let level=0
    for(const sample of samples)level=Math.max(level,Math.abs(sample))
    peak=Math.max(peak,level)
    result.textContent='Private · speak now '+Math.round(level*100)+'%'
    if(++ticks===40)finishCheck(peak>.01?'Mic signal detected':'No clear signal. Check your input.')
   },100)
  }catch{if(attempt===checkId)finishCheck('Check microphone permissions.')}
 }
 const stop=()=>{
  if(checking)finishCheck()
  pressId++
  held=false
  source?.disconnect();source=null
  worklet?.port.postMessage(false)
  mic?.getTracks().forEach(t=>t.stop())
  mic=null
  talk.textContent='Hold to talk'
 }
 function leave(){
  session++;active=false;stop()
  reader?.cancel().catch(()=>{})
  reader=null;worklet=null
  ctx?.close().catch(()=>{});ctx=null
  join.textContent='Join voice';talk.hidden=true
  $('speaking').textContent=''
 }
 async function listen(){
  if(active)return leave()
  active=true
  const id=++session
  join.textContent='Leave voice'
  try{
   ctx=new AudioContext({sampleRate:16000})
   await ctx.resume()
   if(id!==session)return
   const stream=await request('listen')
   if(id!==session){stream.cancel();return}
   reader=stream.pipeThrough(new TextDecoderStream()).getReader()
   talk.hidden=false
   let buf='',clear
   const next=new Map()
   while(active&&session===id){
    const part=await reader.read()
    if(part.done)break
    buf+=part.value
    const lines=buf.split('\n');buf=lines.pop()
    for(const line of lines){
     const {speaker,audio}=JSON.parse(line)
     if(!audio||session!==id)continue
     const raw=atob(audio),clip=ctx.createBuffer(1,raw.length,16000)
     const samples=clip.getChannelData(0)
     for(let i=0;i<samples.length;i++)samples[i]=(raw.charCodeAt(i)-128)/128
     const time=Math.max(ctx.currentTime+.02,next.get(speaker)||0)
     if(time>ctx.currentTime+.65)continue
     const source=ctx.createBufferSource()
     source.buffer=clip;source.connect(ctx.destination);source.start(time)
     next.set(speaker,time+clip.duration)
     $('speaking').textContent=team(speaker)?.name+' speaking'
     clearTimeout(clear);clear=setTimeout(()=>$('speaking').textContent='',800)
    }
   }
  }catch(e){if(session===id)note('Voice unavailable · '+e.message)}
  finally{if(session===id)leave()}
 }
 async function start(){
  if(!active||held||checking)return
  const id=session,press=++pressId
  held=true
  talk.textContent='Connecting mic…'
  try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:true})
   if(!held||session!==id||press!==pressId){stream.getTracks().forEach(t=>t.stop());return}
   mic=stream
   if(!worklet){
    await ctx.audioWorklet.addModule('/auction/capture.mjs')
    if(!held||session!==id||press!==pressId)return
    worklet=new AudioWorkletNode(ctx,'arena-talk')
    worklet.connect(ctx.destination)
    worklet.port.onmessage=e=>{
     if(held&&active&&id===session)request('talk',{audio:btoa(String.fromCharCode(...e.data))}).catch(()=>{stop();note('Voice interrupted')})
    }
   }
   source=ctx.createMediaStreamSource(stream)
   source.connect(worklet)
   worklet.port.postMessage(true)
   talk.textContent='Live · release to stop'
  }catch{if(id===session&&press===pressId){stop();note('Microphone unavailable. Check browser permissions.')}}
 }
 const panel=$('chatPanel')
 new MutationObserver(()=>{if(panel.hidden)stop()}).observe(panel,{attributes:true,attributeFilter:['hidden']})
 join.onclick=listen
 talk.onpointerdown=e=>{talk.setPointerCapture(e.pointerId);start()}
 talk.onlostpointercapture=talk.onpointerup=talk.onpointercancel=talk.onblur=stop
 talk.onkeydown=e=>{if(e.code==='Space'){e.preventDefault();start()}}
 talk.onkeyup=stop
 window.addEventListener('blur',stop)
 window.addEventListener('pagehide',leave)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
}
