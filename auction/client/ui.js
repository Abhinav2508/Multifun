import {score as projected} from './rules.mjs'
import {spectator,intercom,biddingWar,extended,targetWarning} from './social.mjs'
import {reportCards,poster} from './awards.mjs'
import {record,photoURL} from './profiles.mjs'
document.addEventListener('error',event=>{
 if(event.target.matches?.('.photographed img'))event.target.remove()
},true)
import {auctionAudio} from './audio.mjs'
import {scout} from './scout.js'
import {roomChat} from './chat.js'
import {crest,strategy,card,requirements,report,status} from './desk.js'
const $=id=>document.getElementById(id)
const price=n=>'₹'+(n/100).toFixed(2)+' Cr'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const key='arena:'
let code=location.pathname.split('/')[2]?.toUpperCase(),token=code&&localStorage.getItem(key+code)
let s,players=[],offset=0,busy=false,watching=false,syncing=false,dirty=false,connected=false
let scene,flat=localStorage.arenaFlat==='yes',loading=false,lastClock='',message
const team=id=>s.teams.find(t=>t.id===id)
const audio=auctionAudio(note)
const cinema=$('cinematic')
cinema.checked=localStorage.arenaCinema!=='off'&&!matchMedia('(prefers-reduced-motion: reduce)').matches
function cinematicPreference(on){
 cinema.checked=on
 localStorage.arenaCinema=on?'on':'off'
 document.body.classList.toggle('stillArena',!on)
}
cinema.onchange=()=>{
 cinematicPreference(cinema.checked)
 scene?.focus(cinema.checked?'broadcast':'wide')
}
document.body.classList.toggle('stillArena',!cinema.checked)
$('adaptive').checked=localStorage.arenaAdaptive!=='off'
$('adaptive').onchange=()=>localStorage.arenaAdaptive=$('adaptive').checked?'on':'off'
function voices(){
 const list=window.speechSynthesis?.getVoices().filter(v=>v.lang.startsWith('en'))||[]
 $('voiceChoice').replaceChildren(new Option('Device default',''),...list.map(v=>new Option(v.name,v.voiceURI)))
 $('voiceChoice').value=localStorage.arenaVoice||''
}
voices()
window.speechSynthesis?.addEventListener('voiceschanged',voices)
$('voiceChoice').onchange=()=>localStorage.arenaVoice=$('voiceChoice').value
const reactions=['🔥','👏','😂','🤯','👀']
for(const text of reactions){
 const b=document.createElement('button')
 b.className='alt';b.textContent=text;b.type='button'
 b.onclick=async()=>{try{chat.receive((await request('chat',{text})).chat)}catch(e){note(e.message)}}
 $('reactions').append(b)
}
const chat=roomChat(request,team,(message,t)=>{
 if(!reactions.includes(message.text)||$('play').hidden||document.hidden||Date.now()+offset-message.at>4000)return
 const panel=$('cheers')
 if(panel.childElementCount>=3)panel.firstElementChild.remove()
 const chip=document.createElement('span')
 chip.style.setProperty('--club',t.color)
 chip.textContent=message.text+' '+t.name
 panel.append(chip)
 setTimeout(()=>chip.remove(),2200)
})
const name=id=>esc(team(id)?.name||'—')
const g=()=>s.progress
const next=()=>g().amount?g().amount+(g().step||s.settings.step):s.player?.base
const left=()=>Math.ceil((g().left??Math.max(0,s.due-(Date.now()+offset)))/1000)
function note(text){
 $('notice').textContent=text;clearTimeout(message)
 message=setTimeout(()=>$('notice').textContent='',5500)
}
let pendingVersion=0
function network(ok,version){
 if(ok&&navigator.onLine===false)ok=false
 connected=ok
 $('reconnecting').hidden=ok
 if(!ok)audio.silence()
 $('status').classList.toggle('offline',!ok)
 $('status').title=ok?'Connected to the auction server':'Reconnecting'
 $('network').textContent=ok?'● Synced · v'+version:navigator.onLine===false?'Offline':pendingVersion?'Syncing…':'Reconnecting…'
}
async function request(action,value,secret=token){
 const res=await fetch('/auction/api',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({action,value:{...value,from:s?.history.length||0},code,token:secret||''}),signal:['watch','listen'].includes(action)?undefined:AbortSignal.timeout(12000)})
 if(['listen','watch'].includes(action)&&res.ok)return res.body
 const x=await res.json()
 if(x.error)throw Error(x.error)
 return x
}
async function refresh(){
 if(syncing){dirty=true;return}
 syncing=true
 try{
  do{
   dirty=false
   const x=await request('state',{version:s?.version,chatId:chat.id()})
   apply(x)
  }while(dirty)
 }catch(e){network(false);note(e.message)}
 finally{syncing=false}
}
window.addEventListener('offline',()=>{if(s)network(false)})
window.addEventListener('online',()=>{if(s)refresh()})
async function watch(){
 if(watching)return
 watching=true
 try{
  const reader=(await request('watch')).pipeThrough(new TextDecoderStream()).getReader()
  let buf=''
  for(;;){
   const part=await reader.read()
   if(part.done)break
   buf+=part.value
   const lines=buf.split('\n');buf=lines.pop()
   for(const line of lines){
    const update=JSON.parse(line)
    if(update.version>s.version){
     pendingVersion=Math.max(pendingVersion,update.version)
     connected=false
     $('network').textContent='Syncing…'
    }
    if(update.version>s.version||update.chatId>chat.id())refresh()
   }
  }
 }catch{network(false)}
 finally{watching=false;setTimeout(watch,2200)}
}
let extensionTimer
function apply(x){
 if(s&&x.version<s.version)return
 if(x.version<pendingVersion){dirty=true;return}
 pendingVersion=0
 network(true,x.version)
 offset=x.now-Date.now()
 if(x.heartbeat){
  chat.receive(x.chat)
  s.teams.forEach(t=>t.online=x.online.includes(t.id))
  standings()
  s.plan=x.plan;toolsPanel.update(s)
  if(s.watchlist.join()!==x.watchlist.join()){s.watchlist=x.watchlist;updateWatchlist();toolsPanel.update(s)}
  return
 }
 if(extended(s,x)){
  clearTimeout(extensionTimer)
  $('timer').classList.add('extended')
  extensionTimer=setTimeout(()=>$('timer').classList.remove('extended'),1900)
 }else if(s?.progress.pos!==x.progress.pos||x.progress.phase!=='OPEN'||x.status!=='RUNNING'){
  $('timer').classList.remove('extended')
 }
 const initial=!s
 const launching=s?.status==='LOBBY'&&x.status==='RUNNING'
 const previousCount=s?.teams.length
 const previousInvite=s?.invitation
 if(x.offset)x.history=s.history.slice(0,x.offset).concat(x.history)
 s=x
 chat.receive(x.chat,initial)
 if(initial){
  $('home').hidden=$('access').hidden=true;$('room').hidden=false
  watch();setInterval(refresh,6000)
 }
 render()
 if(launching&&cinema.checked)entrance(x.teams)
 else if(cinema.checked&&previousCount&&x.teams.length>previousCount&&x.status==='PAUSED')entrance(x.teams.slice(previousCount))
 if(x.rejected)note(x.rejected)
 else if(previousCount&&x.teams.length>previousCount&&x.status==='PAUSED'){
  showSeatPanel(false)
  note(x.teams.at(-1).name+' joined. Auction remains paused.')
 }else if(x.invitation?.pending&&!previousInvite?.pending){
  showSeatPanel(true)
  note('New team request: '+x.invitation.pending.name)
 }
}
async function act(action,value){
 if(busy)return
 busy=true
 try{
  const x=await request(action,value)
  if(x.privatePlan){
   if(x.privateList){s.watchlist=x.privateList;updateWatchlist()}
   s.plan=x.privatePlan;toolsPanel.update(s);if(!$("play").hidden)present(team(s.me));note("Saved privately");return}
  if(x.privateList){s.watchlist=x.privateList;updateWatchlist();toolsPanel.update(s);return}
  if(x.token){
   code=x.code
   remember(x.token,x.title)
   delete x.token
  }
  apply(x)
  if(action==='logo'&&!x.rejected){$('editLogo').open=false;note('Logo saved for your team')}
  if(action==='start')document.activeElement.blur()
  if(action==='bid'&&!x.rejected)note('Bid accepted · '+price(value.amount))
 }catch(e){note(e.message);if(s)refresh()}
 finally{busy=false}
}
// Keep the room connected during rotation. Inert also blocks physical keyboard focus.
const portrait=matchMedia('(orientation: portrait) and (max-width: 600px), (orientation: portrait) and (pointer: coarse) and (max-width: 767px)')
function orient(){
 $('turnPhone').hidden=!portrait.matches
 $('appShell').inert=portrait.matches
}
portrait.addEventListener('change',orient)
orient()

function designLogo(root,team){
 const marks={'♛':'Crown','★':'Star','♞':'Knight','⚡':'Bolt','◆':'Diamond','☀':'Sun','⚔':'Swords'}
 const [shape,mark]=(team?.logo||'shield:').split(':')
 const editor=document.createElement('fieldset')
 editor.className='designer'
 editor.innerHTML='<legend>Team logo</legend><div class="logoPreview"></div><div class="logoTools">'+
  '<div class="motifs">'+Object.entries(marks).map(([glyph,label])=>'<button type="button" aria-label="'+label+'" title="'+label+'">'+glyph+'</button>').join('')+'</div>'+
  '<div class="logoOptions"><select aria-label="Badge shape"><option value="shield">Shield</option><option value="round">Circle</option><option value="hex">Hexagon</option></select>'+
  '<input aria-label="Custom initials" placeholder="ABC" maxlength="3" autocapitalize="characters" autocomplete="off"><button type="button" class="autoMark">Auto</button></div></div><input type="hidden" name="logo">'
 root.append(editor)
 const find=q=>editor.querySelector(q)
 const initials=find('input'),style=find('select'),hidden=find('[name=logo]')
 const buttons=[...editor.querySelectorAll('.motifs button')]
 style.value=shape
 let symbol=mark in marks?mark:''
 initials.value=symbol?'':mark
 function preview(){
  const name=team?.name??root.querySelector('[name=name]').value
  const color=team?.color??root.querySelector('[name=color]').value
  const text=symbol||initials.value
  const fallback=name.trim().split(/ +/).slice(0,2).map(w=>w[0]).join('').toUpperCase().replace(/[^A-Z0-9]/g,'')||'AA'
  hidden.value=!text&&style.value==='shield'?'':style.value+':'+(text||fallback)
  find('.logoPreview').innerHTML=crest({name,color,logo:hidden.value})
  for(const b of buttons)b.setAttribute('aria-pressed',String(symbol===b.textContent))
 }
 for(const b of buttons)b.onclick=()=>{symbol=b.textContent;initials.value='';preview()}
 find('.autoMark').onclick=()=>{symbol='';initials.value='';style.value='shield';preview()}
 initials.oninput=()=>{symbol='';initials.value=initials.value.toUpperCase().replace(/[^A-Z0-9]/g,'')}
 root.oninput=preview
 style.onchange=preview
 preview()
}
let editingLogo
function updateStudio(me){
 const canEdit=['LOBBY','PAUSED'].includes(s.status)
 $('turnLive').hidden=s.status!=='RUNNING'
 $('logoForm').hidden=!canEdit
 $('logoHint').hidden=canEdit
 if(canEdit&&editingLogo!==me.id+me.logo){
  editingLogo=me.id+me.logo
  $('studio').replaceChildren()
  designLogo($('studio'),me)
 }
}
form('logoForm',v=>act('logo',v))
const identity='<label>Team name<input name="name" required minlength="2" maxlength="32" placeholder="Delhi Falcons"></label><label>Team colour<input type="color" name="color" value="#9972ef" style="height:50px"></label>'
for(const id of ['owner','guest']){
 $(id).innerHTML=identity
 designLogo($(id))
}
$('backSetup').onclick=()=>{$('setup').hidden=true;$('create').focus()}
$('create').onclick=async()=>{
 try{
  players=await (await fetch('/auction/players.json')).json()
  $('setup').hidden=false
  $('list').innerHTML=players.map(p=>`<label><input type="checkbox" value="${p.id}"> #${p.seq} · ${p.name} · ${p.country} · ${p.role} · ${p.set} · ${price(p.base)}</label>`).join('')
  $('setup').scrollIntoView({behavior:'smooth'})
 }catch{note('Could not load the shortlist. Retry.')}
}
$('pool').onchange=()=>$('picker').hidden=$('pool').value==='all'
$('find').oninput=e=>{for(const l of $('list').children)l.hidden=!l.textContent.toLowerCase().includes(e.target.value.toLowerCase())}
$('list').onchange=()=>$('total').textContent=document.querySelectorAll('#list :checked').length+' selected'
function form(id,fn){
 $(id).onsubmit=e=>{e.preventDefault();fn(Object.fromEntries(new FormData(e.target)))}
}
const setup=$('configure').elements
function preset(){
 const mode=setup.mode.value
 const quick=mode==='quick',solo=mode==='solo'
 setup.seconds.value=quick?10:mode==='mini'?15:60
 setup.reset.checked=!quick
 setup.extension.checked=false
 setup.mystery.checked=mode==='mystery'
 setup.bots.max=Number(setup.capacity.value)-1
 setup.bots.value=solo?setup.bots.max:0
 setup.bots.readOnly=solo
 $('modeHelp').textContent={
  quick:'13 lots per team from a full pool · 11 players to qualify · 10s timer',
  mini:'11 Indian players per team retained automatically at base price in a snake draft. Buy at least 7 more.',
  mega:'Build an 18–25 player squad with up to 8 overseas.',
  solo:'Every opponent is a computer franchise. Build a full squad.',
  mystery:'Every fifth player is hidden until the reveal. Minimum 18 players.',
  custom:'Relaxed qualification from 1 purchase. Small pools may leave squads incomplete.'
 }[mode]
}
function syncIncrements(){
 const slabs=setup.increments.value==='slabs'
 $('slabGuide').hidden=!slabs
 $('fixedStep').hidden=setup.step.disabled=slabs
 setup.market.disabled=slabs
 if(slabs)setup.market.checked=false
}
setup.increments.onchange=syncIncrements
syncIncrements()
setup.mode.onchange=preset
// Full reset, late extension and fixed clock are mutually exclusive policies.
setup.reset.onchange=()=>{if(setup.reset.checked)setup.extension.checked=false}
setup.extension.onchange=()=>{if(setup.extension.checked)setup.reset.checked=false}
setup.capacity.oninput=()=>{
 setup.bots.max=Math.max(0,Number(setup.capacity.value)-1)
 setup.bots.value=setup.mode.value==='solo'?setup.bots.max:Math.min(+setup.bots.value,+setup.bots.max)
}
preset()
form('configure',v=>{
 let ids=$('pool').value==='all'?players.map(p=>p.id):[...document.querySelectorAll('#list :checked')].map(x=>x.value)
 if(v.mode==='quick'){
  const pool=players.filter(p=>ids.includes(p.id))
  const short=[]
  for(const [role,n] of [['BATTER',3],['WICKETKEEPER',2],['BOWLER',5],['ALL-ROUNDER',3]]){
   const group=pool.filter(p=>p.role===role)
   short.push(...group.filter(p=>p.country==='India').slice(0,(n-1)*v.capacity),...group.filter(p=>p.country!=='India').slice(0,+v.capacity))
  }
  ids=short.map(p=>p.id)
 }
 if(!ids.length)return note('Choose at least one player')
 act('create',{...v,ids,bots:+v.bots,spectators:!!v.spectators,strict:!!v.strict,succession:!!v.succession,extension:!!v.extension,budget:Math.round(v.budget*100),capacity:+v.capacity,seconds:+v.seconds,step:v.increments==='fixed'?+v.step:undefined,
  reset:!!v.reset,autopause:!!v.autopause,market:!!v.market,secondChance:!!v.secondChance,mystery:!!v.mystery})
})
form('join',v=>{
 const [room,fragment]=v.room.trim().split('#')
 const id=room.replace(/\/$/,'').split('/').pop().toUpperCase()
 if(!/^[A-F0-9]{18}$/.test(id))return note('Check the invitation code')
 location.assign('/auction/'+id+(fragment==='watch'||/^seat=[a-f0-9-]{36}$/.test(fragment)?'#'+fragment:''))
})
const inviteId=new URLSearchParams(location.hash.slice(1)).get('seat')
const pendingKey='auctionPending:'+code
function seatMessage(text){
 $('seatMessage').hidden=false
 $('seatMessage').textContent=text
}
async function checkRequest(){
 const secret=localStorage.getItem(pendingKey)
 if(!secret||s)return
 $('enter').hidden=true
 seatMessage('Waiting for host approval. Keep this browser open or return to the same link.')
 try{
  const x=await request('seatStatus',{},secret)
  if(s||localStorage.getItem(pendingKey)!==secret)return
  if(x.me){
   remember(secret,x.title)
   localStorage.removeItem(pendingKey)
   apply(x)
   note('Team approved. Save your recovery key in Settings.')
   return
  }
  if(x.pending===false){
   localStorage.removeItem(pendingKey)
   $('enter').hidden=false
   seatMessage('Request closed. Ask the host for a new invitation.')
   return
  }
 }catch{seatMessage('Checking approval again when connected...')}
 setTimeout(checkRequest,3000)
}
form('enter',async v=>{
 if(!inviteId)return act('join',v)
 if(busy)return
 busy=true
 try{
  const reply=await request('requestSeat',{...v,invite:inviteId},'')
  localStorage.setItem(pendingKey,reply.token)
  checkRequest()
 }catch(e){note(e.message)}
 finally{busy=false}
})
function remember(secret,title){
 token=secret
 localStorage.setItem(key+code,token)
 localStorage.setItem('arenaTitle:'+code,title)
 history.replaceState(null,'','/auction/'+code)
}

async function recover(secret){
 try{
  const x=await request('state',{},secret)
  remember(secret,x.title)
  apply(x)
 }catch(e){note(e.message)}
}
form('recover',v=>recover(v.key.trim()))
$('shareBoard').onclick=async()=>{
 const link=location.origin+'/auction/'+s.code+'#watch'
 try{await navigator.clipboard.writeText(link);note('Spectator link copied')}
 catch{prompt('Spectator link',link)}
}
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(location.href);note('Invitation copied')}
 catch{prompt('Invitation',location.href)}
}
$('key').onclick=()=>prompt('Private team key. Save securely to reconnect on another device. Never share with other teams.',token)
let entranceTimer
function entrance(teams){
 const panel=$('arrivals')
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 clearTimeout(entranceTimer)
 panel.innerHTML=teams.map((t,i)=>'<div style="--club:'+t.color+';--delay:'+i*90+'ms">'+crest(t)+'<strong>'+t.name+'</strong></div>').join('')
 panel.hidden=false
 entranceTimer=setTimeout(()=>{panel.hidden=true;panel.replaceChildren()},2300+teams.length*90)
}
function showSeatPanel(open){
 $('seatPanel').hidden=!open
 $('addTeam').setAttribute('aria-expanded',String(open))
 if(open)window.scrollTo(0,0)
}
function updateSeatPanel(host){
 const allowed=host&&s.teams.length<10&&['RUNNING','PAUSED'].includes(s.status)
 const invite=s.invitation
 $('resumeTop').hidden=!host||s.status!=='PAUSED'||!!invite
 $('addTeam').hidden=!allowed
 $('addTeam').textContent=invite?.pending?'Review team':invite?'Invitation':'Add team'
 if(!allowed||s.status!=='PAUSED'){showSeatPanel(false);return}
 const remaining=g().total-s.history.length
 $('seatWarning').textContent=remaining+' lots left. '+(remaining<18?'A new team cannot reach 18 players from these lots alone. ':'')+
  'Existing purchases and live bids stay in place.'
 const average=Math.floor(s.teams.reduce((sum,t)=>sum+t.purse,0)/s.teams.length)
 $('purseMode').options[0].textContent='Full purse - '+price(s.settings.budget)
 $('purseMode').options[1].textContent='Average - '+price(average)
 $('purseMode').options[1].disabled=average<1
 $('seatAmount').max=s.settings.budget/100
 $('seatOffer').hidden=!!invite
 $('seatReview').hidden=!invite
 if(!invite)return
 showSeatPanel(true)
 $('seatInfo').textContent=(invite.pending?invite.pending.name+' requests a seat':'Waiting for a friend')+' / Starting purse '+price(invite.purse)
 $('seatInfo').style.borderLeft=invite.pending?'6px solid '+invite.pending.color:''
 $('approveSeat').hidden=!invite.pending
 $('seatLink').hidden=!!invite.pending
 $('cancelSeat').textContent=invite.pending?'Decline request':'Cancel invitation'
}
$('addTeam').onclick=async()=>{
 if(s.status==='RUNNING'){
  if(!confirm('Pause this auction to add a bot or invite a team?'))return
  await act('pause')
 }
 if(s.status==='PAUSED'&&s.host===s.me)showSeatPanel($('seatPanel').hidden)
}
$('closeSeat').onclick=()=>showSeatPanel(false)
$('purseMode').onchange=()=>{
 $('customPurse').hidden=$('seatAmount').disabled=$('purseMode').value!=='custom'
}
$('seatOffer').onsubmit=e=>{
 e.preventDefault()
 const v=Object.fromEntries(new FormData(e.target))
 act(e.submitter?.value==='bot'?'addBot':'inviteSeat',{mode:v.mode,purse:Math.round(Number(v.purse)*100),version:s.version})
}
$('seatLink').onclick=async()=>{
 const link=location.origin+'/auction/'+code+'#seat='+s.invitation.id
 try{await navigator.clipboard.writeText(link);note('Team invitation copied')}
 catch{prompt('Team invitation',link)}
}
for(const action of ['approveSeat','cancelSeat']){
 $(action).onclick=()=>{if(s.invitation)act(action,{invite:s.invitation.id})}
}
function requestId(){
 // LAN invites may be opened over HTTP where randomUUID is unavailable.
 if(crypto.randomUUID)return crypto.randomUUID()
 return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g,()=> (crypto.getRandomValues(new Uint8Array(1))[0]&15).toString(16))
}
function bid(){
 if(s&&connected&&!$('bid').disabled)act('bid',{request:requestId(),version:s.version,pos:g().pos,amount:next()})
}
$('bid').onclick=bid
// Preferences are local to this device. Never send a shortcut as a separate game action.
$('quality').value=localStorage.arenaQuality||'medium'
$('shortcuts').checked=localStorage.arenaKeys==='on'
$('shortcuts').onchange=()=>localStorage.arenaKeys=$('shortcuts').checked?'on':'off'
function settings(show){
 $('preferences').hidden=!show
 $('settingsToggle').setAttribute('aria-expanded',String(show))
 if(show)$('closePreferences').focus()
 else $('settingsToggle').focus({preventScroll:true})
}
$('settingsToggle').onclick=()=>settings($('preferences').hidden)
$('closePreferences').onclick=()=>settings(false)
const full=$('fullscreen')
full.hidden=!document.fullscreenEnabled
full.onclick=async()=>{
 try{
  if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
 }catch{note('Full screen unavailable on this device.')}
}
document.addEventListener('fullscreenchange',()=>full.textContent=document.fullscreenElement?'Exit full screen':'Full screen')
// On narrow phones move secondary actions into Menu, keeping their original listeners.
const narrow=matchMedia('(max-width:620px)')
function arrangeHeader(){
 const compact=narrow.matches&&document.body.classList.contains('liveArena')
 const parent=compact?$('extraTools'):$('title').parentElement
 if(full.parentElement===parent)return
 if(compact)parent.prepend($('addTeam'),full,$('settingsToggle'))
 else{
  $('chatToggle').before($('addTeam'))
  parent.querySelector('a').before(full,$('settingsToggle'))
 }
}
narrow.addEventListener('change',arrangeHeader)
function sheet(id){
 for(const key of ['stats','detailsPanel'])$(key).classList.toggle('sheetOpen',key===id)
 $('detailsPanel').hidden=id!=='detailsPanel'
 if(id){
  $(id).scrollTop=0
  $(id).querySelector('[data-close-sheet]').focus({preventScroll:true})
 }
}
function cameras(show){
 $('camera').classList.toggle('show',show)
 $('cameraToggle').setAttribute('aria-expanded',String(show))
}
$('cameraToggle').onclick=()=>cameras(!$('camera').classList.contains('show'))
function more(show){
 $('room').classList.toggle('more',show)
 $('moreTools').setAttribute('aria-expanded',String(show))
}
$('moreTools').onclick=()=>more(!$('room').classList.contains('more'))
$('room').addEventListener('click',e=>{
 const openSheet=e.target.closest('[data-sheet]')?.dataset.sheet
 if(e.target.closest('[data-close-sheet]')){sheet();$('moreTools').focus();return}
 const page=e.target.closest('[data-page]')?.dataset.page
 const chatButton=e.target.closest('#chatToggle,#liveChat')
 if(!page&&!chatButton&&!e.target.closest('#settingsToggle,#moreTools,[data-team],#hall,#addTeam,#cameraToggle,[data-sheet],#toggle'))return
 if(!e.target.closest('#cameraToggle'))cameras(false)
 if(!$('seatPanel').hidden&&!e.target.closest('#addTeam'))showSeatPanel(false)
 sheet(openSheet)
 if(!e.target.closest('#moreTools'))more(false)
 if(!$('preferences').hidden&&!e.target.closest('#settingsToggle'))settings(false)
 if(!$('chatPanel').hidden&&!chatButton)$('chatClose').click()
 if(!$('scout').hidden&&!page)toolsPanel.open('hall')
 if(page==='hall')window.scrollTo(0,0)
},true)
let muted=[]
document.addEventListener('keydown',e=>{
 if($('appShell').inert||!s||e.repeat||e.altKey||e.metaKey||e.ctrlKey||e.isComposing||e.defaultPrevented)return
 if(e.key==='Escape'){
  cameras(false);sheet()
  if(!$('seatPanel').hidden)showSeatPanel(false)
  if(!$('preferences').hidden)settings(false)
  else if(!$('chatPanel').hidden)$('chatClose').click()
  else if(!$('scout').hidden)toolsPanel.open('hall')
  more(false);return
 }
 if(!$('shortcuts').checked||e.target.isContentEditable||e.target.closest('input,select,textarea,summary,[role="textbox"]'))return
 const key=e.key.toLowerCase()
 const actions={c:'chatToggle',f:'fullscreen'}
 const panels={t:'mine',w:'watch',d:'directory'}
 if(actions[key])$(actions[key]).click()
 else if(panels[key])$('browse').querySelector('[data-page='+panels[key]+']')?.click()
 else if(key==='m'){
  const on=[$('music'),$('voice')].filter(b=>b.getAttribute('aria-pressed')==='true')
  for(const b of on.length?on:muted)b.click()
  muted=on
 }else if(!$('play').hidden&&$('preferences').hidden&&$('chatPanel').hidden&&$('scout').hidden){
  if(key==='b'||(e.code==='Space'&&!e.target.closest('button,a'))){e.preventDefault();$('bid').click()}
  if(key==='p')$('pass').click()
 }
})
function button(action,text){return `<button class="alt" data-action="${action}">${text}</button>`}
$('room').addEventListener('click',e=>{
 const a=e.target.dataset.action
 if(!a)return
 if(['end','cancel','transfer'].includes(a)&&!confirm(a==='end'?'Settle this lot and end the auction?':'Confirm '+a+'?'))return
 if(a==='addBot')return act(a,{version:s.version})
 act(a,{ready:!team(s.me).ready,id:$('transfer')?.value})
})
let lastProfile='',lastBid='',lastAnnouncement='',lastIntro=''
// Keep the drawers above the actual dock height, including larger system text.
new ResizeObserver(([entry])=>{
 if(entry.contentRect.height)document.body.style.setProperty('--dock',entry.target.offsetHeight+'px')
}).observe(document.querySelector('.bidBar'))
const toolsPanel=scout(price,act,note)
const updateWatchlist=strategy(()=>s,price,act)
const pass=$('pass')
const sendPass=()=>{if(connected&&!pass.disabled)act('pass',{pos:g().pos})}
const safe=$('safePass')
safe.checked=localStorage.safePass==='on'
safe.onchange=()=>localStorage.safePass=safe.checked?'on':'off'
let pressed,confirmPos,confirmUntil=0
pass.onpointerdown=e=>{
 if(!safe.checked||e.button!==0)return
 pass.setPointerCapture(e.pointerId)
 pressed={pos:g().pos,start:performance.now()}
 pass.classList.add('holding')
}
pass.onlostpointercapture=()=>{pass.classList.remove('holding');pressed=null}
pass.onpointerup=e=>{
 const box=pass.getBoundingClientRect()
 if(pressed&&pressed.pos===g().pos&&e.clientX>=box.left&&e.clientX<=box.right&&e.clientY>=box.top&&e.clientY<=box.bottom){
  if(performance.now()-pressed.start>=550)sendPass()
  else note('Hold Pass a little longer')
 }
}
pass.onclick=e=>{
 if(!safe.checked)return sendPass()
 if(e.detail)return
 if(confirmPos===g().pos&&performance.now()<confirmUntil){confirmUntil=0;sendPass();return}
 confirmPos=g().pos;confirmUntil=performance.now()+2400;note('Press again to confirm Pass')
}
$('hideIntel').onclick=()=>{
 const hidden=$('play').classList.toggle('noCard')
 $('hideIntel').textContent=hidden?'Show card':'Hide card'
 $('hideIntel').setAttribute('aria-expanded',String(!hidden))
 window.dispatchEvent(new Event('resize'))
}
$('camera').onclick=e=>{
 const mode=e.target.dataset.view
 if(mode){
  if(mode==='broadcast'||mode==='bidder')cinematicPreference(true)
  scene?.focus(mode);if(!['in','out'].includes(mode))cameras(false)}
}
$('teams').onclick=e=>{
 const id=e.target.closest('[data-team]')?.dataset.team
 if(!id)return
 $('squad').value=id;desk();toolsPanel.open('team:'+id)
}
function standings(){
 const lobby=s.status==='LOBBY'
 const rows=s.teams.map(t=>{
  const tag='button'
  const items=owned(t),a=t.squad
  return '<'+tag+' class="item '+(g().leader===t.id?'active':'')+'" data-team="'+t.id+'" style="--color:'+t.color+'">'+
   crest(t)+'<strong>#'+t.number+' '+name(t.id)+'</strong> '+(t.id===s.host?'♛':'')+(t.id===s.me?' · You':'')+
   '<br>'+(!t.online?'Away · ':'')+(lobby?(t.ready?'Ready':'Waiting'):price(t.purse)+' · '+items.length+'/25 · '+a.indian+' IND · '+a.foreign+'/8 overseas · '+a.slots+' slots · '+a.foreignSlots+' overseas left · <b>'+status(t,s,next())+'</b>')+'</'+tag+'>'
 }).join('')
 if(lobby){
  $('seats').innerHTML=rows
  $('seats').onclick=e=>{const id=e.target.closest('[data-team]')?.dataset.team;if(id)toolsPanel.open('team:'+id)}
 }
 else{
  const focus=document.activeElement.dataset.team
  $('teams').innerHTML='<small>Franchises · tap to inspect</small>'+rows
  if(focus)$('teams').querySelector('[data-team="'+focus+'"]')?.focus({preventScroll:true})
 }
}
function announce(time){
 const lot=g(),set=s.settings.sets[s.currentSet]
 let line
 if(s.status==='PAUSED')line='Auction paused'
 else if(lot.phase==='INTERMISSION')line='Set complete · Next up — '+s.settings.sets[s.currentSet+1].label
 else if(lot.phase==='MYSTERY')line='Mystery reveal in '+time
 else if(lot.phase==='SOLD')line='SOLD to '+team(lot.leader).name+' for '+price(lot.amount)
 else if(lot.phase==='UNSOLD')line='UNSOLD · No winning bid'
 else if(!time)line='Closing bids…'
 else if(time<=3)line='Going twice…'
 else if(time<=6)line='Going once…'
 else if(lot.leader)line=(s.bids.length>1?'Higher bid':'Opening bid')+' · '+team(lot.leader).name+' at '+price(lot.amount)
 else line=(set.label==='Marquee players'?'★ Marquee spotlight · ':'Introducing ')+s.player.name+' · Bidding open'
 const call=$('call')
 const bidder=team(lot.leader)
 const sale=s.status==='RUNNING'&&lot.phase==='SOLD'&&bidder
 const key=lot.pos+'|'+line
 if(lastAnnouncement!==key){
  lastAnnouncement=key
  call.className=lot.phase==='INTERMISSION'?'transition':''
  if(sale){
   call.style.setProperty('--win',bidder.color)
   call.innerHTML=crest(bidder)+'<span><small>'+(bidder.id===s.me?'YOU WON':'SOLD')+' · '+esc(bidder.name)+'</small><strong>'+esc(s.player?.name||'Player')+'</strong></span><b>'+price(lot.amount)+'</b>'
   call.classList.add('saleBanner')
   if(bidder.id===s.me)call.classList.add('ourSale')
  }else{
   call.textContent=line
   if(lot.phase==='OPEN'&&!bidder&&time>6&&s.status==='RUNNING'&&lastIntro!==lot.pos){
    lastIntro=lot.pos
    call.innerHTML='<span><small>LOT '+(lot.pos+1)+' · '+esc(set.label)+'</small><strong>'+esc(s.player.name)+'</strong></span><b>'+price(s.player.base)+'</b>'
    call.classList.add('introBanner')
   }
  }
 }
}
function profileButton(p){
 const data=record(p)
 if(!data)return ''
 const figures=data.stats??data.t20i
 const summary=figures?[figures.runs!=null?figures.runs+' runs':'',figures.wickets!=null?figures.wickets+' wkts':''].filter(Boolean).join(' · '):''
 const label=summary?(data.stats?'IPL':'T20I')+' · '+summary:'Player profile'
 return '<button class="alt careerLink" data-page="player:'+p.id+'">'+label+' ›</button>'
}
function present(me){
 const p=s.player,lot=g(),cfg=s.settings,paused=s.status==='PAUSED'
 const set=cfg.sets[s.currentSet],marquee=set.label==='Marquee players'
 const phase=lot.phase,open=phase==='OPEN',passed=lot.passed?.includes(s.me)
 const ready=s.teams.filter(t=>status(t,s,next())==='Eligible').length
 $('play').classList.toggle('marquee',marquee)
 $('status').textContent=(paused?'Paused':'Live')+'  /  Lot '+(lot.pos+1)+' of '+lot.total
 $('counts').textContent=ready+' eligible challengers · '+(lot.passed?.length||0)+' passed'+(open?' · '+(lot.amount?'Step ':'After opening +')+price(lot.step||cfg.step):'')
 const id=lot.pos+'-'+p?.id+'-'+(phase==='INTERMISSION')
 if(lastProfile!==id){
  lastProfile=id
  $('profile').innerHTML=phase==='INTERMISSION'?'<h2>'+set.label+' complete</h2>'+ $('setBar').innerHTML:
   '<article>'+(marquee?'<small class="badge">★ Marquee player</small>':'')+(p?'<div id="watchCurrent"></div>':'')+card(p,price)+(p?profileButton(p):'')+'</article>'
 }
 const settled=['SOLD','UNSOLD'].includes(phase)
 const winner=team(lot.leader)
 const war=biddingWar(s)
 $('leader').classList.toggle('war',war)
 const caption=paused?'Paused':settled?phase:!open?phase:passed?'Passed':lot.leader===s.me?'You lead':winner?'Current bid':'Opening price'
 const leader='<button class="bidInfo" '+(winner?'data-page="funds:'+winner.id+'"':'disabled')+'>'+
  (winner?crest(winner):'')+'<span><small>'+(war?'Bid war · '+s.bids.length:caption)+'</small><strong>'+price(lot.amount||p?.base||0)+'</strong>'+
  (winner?'<em>'+name(winner.id)+'</em>':'')+'</span></button>'
 $('leader').dataset.phase=phase
 if(lastBid!==leader){lastBid=leader;$('leader').innerHTML='<div class="raise">'+leader+'</div>'}
 $('tape').innerHTML=s.bids.map(x=>'<div>'+name(x.bidder)+' · '+price(x.amount)+'</div>').join('')
 $('mine').innerHTML='<small>Your team · #'+me.number+'</small><h2>'+name(s.me)+'</h2><b>'+price(me.purse)+'</b> remaining<p>Private objective · '+objective(me)+'</p>'
 $('bid').textContent=paused?'Paused':!open?phase:passed?'Passed':lot.leader===me.id?'You lead':me.purse<next()?'Not enough funds':'BID '+price(next())+' ↑'
 $('pass').textContent=passed?'Passed':'Pass'
 $('pass').title='Passing locks bids for this player only.'
 if(open&&!paused&&!passed&&lot.leader!==s.me&&status(me,s,next())!=='Eligible')$('bid').textContent=status(me,s,next())
 const breakdown=[['BATTER','BAT'],['BOWLER','BWL'],['ALL-ROUNDER','AR'],['WICKETKEEPER','WK']]
 $('myBudget').dataset.page='funds:'+me.id
 $('myBudget').innerHTML=crest(me)+'<span class="purse"><small>Funds remaining</small><strong>'+price(me.purse)+'</strong></span>'+
  '<span class="squadMini"><small>Squad '+me.squad.total+'/25 · OS '+me.squad.foreign+'/8</small><span>'+breakdown.map(([k,label])=>label+' <b>'+(me.squad.roles[k]||0)+'</b>').join(' ')+'</span></span><span class="expand">+</span>'
 $('myBudget').setAttribute('aria-label','My team: '+price(me.purse)+' left, '+me.squad.total+' of 25 players')
 $('poolButton').textContent=set.label+'  ›'
 $('poolButton').dataset.page='pool:'+s.currentSet
 $('mine').dataset.page='mine'
 $('mine').insertAdjacentHTML('beforeend','<button class="alt" data-page="mine">My squad · '+me.squad.total+'/25</button>')
 const strip=$('nextStrip')
 const upcoming=s.queue.slice(lot.pos+1,lot.pos+6)
 strip.hidden=!upcoming.length
 strip.setAttribute('aria-label','Upcoming players. Open full queue')
 strip.replaceChildren(...upcoming.map(id=>{
  const row=document.createElement('span')
  row.textContent=id==null?'Mystery':toolsPanel.lookup(id)?.name||'Unavailable'
  return row
 }))
 const risk=lot.leader===s.me?lot.amount:next()
 const cap=s.plan.scouting?.[p?.id]?.max
 const advice=toolsPanel.advice(me)
 const alert=targetWarning(cap,risk,(lot.leader!==s.me&&lot.followingStep)||lot.step||cfg.step,price)
 const warning=alert||(advice&&risk>advice.limit?'Squad at risk':me.purse<cfg.budget*.2?'Low purse':risk>=me.purse*.35?'Large bid':'')
 $('warning').textContent=open&&p&&!passed&&risk<=me.purse?[warning,'After '+price(me.purse-risk),advice&&Number.isFinite(advice.limit)?'Max est. '+price(Math.max(0,advice.limit)):''].filter(Boolean).join(' · '):''
 $('warning').classList.toggle('risk',!!warning)
 $('warning').classList.toggle('overTarget',!!cap&&risk>cap)
 $('bid').classList.toggle('overTarget',!!cap&&open&&!passed&&lot.leader!==s.me&&risk>cap)
 $('bid').setAttribute('aria-describedby','warning')
 lastClock='';clock();loadHall()
}
function render(){
 const host=s.me===s.host,me=team(s.me),lobby=s.status==='LOBBY',done=['COMPLETED','CANCELLED'].includes(s.status)
 if(done&&document.body.classList.contains('liveArena'))toolsPanel.open('hall')
 if(done||lobby)$('status').textContent=done?(s.status==='COMPLETED'?'Final':'Cancelled'):''
 toolsPanel.update(s)
 document.body.classList.toggle('liveArena',!lobby&&!done)
 arrangeHeader()
 const holder=lobby||done?$('title').parentElement:$('preferences')
 if($('copy').parentElement!==holder)holder.append($('copy'),$('key'))
 updateSeatPanel(host)
 updateStudio(me)
 $('title').textContent=s.title
 $('lobby').hidden=!lobby;$('play').hidden=lobby||done;$('results').hidden=!done
 $('stats').hidden=lobby||s.status==='CANCELLED'
 const cfg=s.settings
 $('shareBoard').hidden=!cfg.spectators
 $('strengthGuide').hidden=!!cfg.version
 $('newGuide').hidden=!cfg.version
 $('lobby').innerHTML=lobby?`<section><small>Invite code · ${code}</small><h2>${s.teams.length} / ${cfg.capacity} franchises</h2>
 <p>${cfg.mode||"Classic"} · ${cfg.minimum||18} to qualify · ${g().total} lots · ${price(cfg.budget)} each · ${cfg.seconds}s · ${cfg.increments==='slabs'?'IPL-style slabs':price(cfg.step)+' step'} · Clock ${cfg.reset?'full reset':cfg.extension?'late extension (5s)':'fixed'} · Host auto-pause ${cfg.autopause?'on':'off'}</p>
 <div id="seats"></div><p>Save your recovery key privately before leaving this device.</p>
 ${button('ready',me.ready?'Not ready':'Ready up')}</section>`:''
 standings()
 const paused=s.status==='PAUSED'
 let tools=''
 if(host&&!done){
  const playback=s.invitation?'<button disabled>Review invitation before resuming</button>':button(paused?'resume':'pause',paused?'Resume':'Pause')
  tools=lobby?(s.teams.length<cfg.capacity?button('addBot','+ Add CPU bot'):'')+button('start','Start auction')+button('cancel','Cancel room'):playback+
   (cfg.market&&!paused&&!g().step&&g().phase==='OPEN'?button('market','Market crash · halve step this lot'):'')+button('end','End auction')
  if((lobby||paused)&&s.teams.length>1)tools+='<select id="transfer" aria-label="New host">'+options(s.teams.filter(t=>t!==me&&!cfg.bots?.includes(t.id)))+'</select>'+button('transfer','Transfer host')
 }
 if(host&&s.status==='COMPLETED'&&cfg.secondChance&&!g().replay&&s.history.length===g().total&&s.history.some(h=>!h.team))tools=button('replay','Start second chance')
 $('controls').innerHTML=tools
 if(!done&&!lobby){
  $('toolMenu').append($('controls'))
  const pause=$('controls').querySelector('[data-action="pause"]')
  $('pauseTop').hidden=!pause
 }else{
  $('results').before($('controls'))
  $('pauseTop').hidden=true
  sheet();more(false);cameras(false)
 }
 const finished=s.status==='COMPLETED'
 document.body.classList.toggle('finishedArena',finished)
 $('finishTabs').hidden=!finished
 if(!finished||!$('room').dataset.finish)recap('standings')
 if(lobby)return
 if(!done)report(s,price,name,owned)
 if(done){
  const ranked=[...s.teams].sort((a,b)=>Number(eligible(b))-Number(eligible(a))||rating(b)-rating(a)||b.purse-a.purse)
  const win=ranked.filter(t=>eligible(t)&&rating(t)===rating(ranked[0])&&t.purse===ranked[0].purse)
  $('results').innerHTML=s.status==='CANCELLED'?'Room cancelled':finalBoard(ranked,win)
  if(g().scores)$('results').insertAdjacentHTML('beforeend',reportCards(s))
  if(s.status==='COMPLETED')report(s,price,name,owned)
 }else{
  present(me)
 }
 updateWatchlist()
 const old=$('squad').value
 $('squad').innerHTML=options(s.teams);$('squad').value=old||s.me
 const filter=$('team').value
 $('team').innerHTML='<option value="">All buyers</option>'+options(s.teams);$('team').value=filter
 desk()
}
$('results').onclick=e=>{
 if(e.target.dataset.poster)poster(s,e.target.dataset.poster,price)
}
function recap(key){
 $('room').dataset.finish=key
 for(const b of $('finishTabs').children)b.setAttribute('aria-pressed',b.dataset.finish===key)
}
$('finishTabs').onclick=e=>{
 const key=e.target.closest('button')?.dataset.finish
 if(key)recap(key)
}
function finalBoard(ranked,win){
 const sales=s.history.filter(h=>h.team)
 const spent=sales.reduce((sum,h)=>sum+h.amount,0)
 const top=sales.filter(h=>h.count>0).reduce((best,h)=>!best||h.amount>best.amount?h:best,null)
 const trophy='<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"><path d="M17 14H5q0 22 19 22M47 14h12q0 22-19 22M32 42v12m-12 3h24"/><path fill="currentColor" d="M16 8h32q0 34-16 34T16 8Z"/><path stroke="none" fill="#623391" d="m32 14 3 6 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z"/></svg>'
 return `<div class="podium">${trophy}<div><small>Auction complete · ${!win.length?'No eligible team':win.length>1?'Joint winners':'Winner'}</small>
 <h2>${win.map(t=>name(t.id)).join(' & ')||'Squads incomplete'}</h2>${win.length?rating(win[0])+'/100 strength · '+price(win[0].purse)+' remaining':'Minimum '+s.settings.minimum+' players required'}</div>
 <div class="recapNumbers"><span>Sold / lots<b>${sales.length} / ${s.history.length}</b></span><span>Total spent<b>${price(spent)}</b></span>
 <span>Top signing<b>${top?top.profile.name+' · '+price(top.amount):'—'}</b></span></div></div>
 <h3>Final standings</h3>`+ranked.map(t=>{
  const a=t.squad
  const rank=ranked.findIndex(x=>eligible(x)===eligible(t)&&rating(x)===rating(t)&&x.purse===t.purse)+1
  return `<button class="rankLine" data-page="team:${t.id}"><b>${eligible(t)?'#'+rank:'—'}</b>${crest(t)}
   <span><strong>${name(t.id)}</strong>${a.total}/25 · ${s.settings.version?(eligible(t)?'Qualified':'Need '+Math.max(0,s.settings.minimum-a.total)):a.needed?'Need '+a.needed:a.valid?'Valid squad':'Outside IPL limits'}</span>
   <span class="rankSpend">Spent<b>${price((t.budget??s.settings.budget)-t.purse)}</b></span>
   <span>Funds left<b>${price(t.purse)}</b></span><span>Strength<b>${rating(t)}/100</b></span><b>›</b></button>`
 }).join('')
}
function options(teams){return teams.map(t=>'<option value="'+t.id+'">'+name(t.id)+'</option>').join('')}
function owned(t){return s.history.filter(h=>h.team===t.id)}
const targets={'BATTER':4,'BOWLER':4,'ALL-ROUNDER':2,'WICKETKEEPER':1}
function roles(t){return Object.keys(targets).map(k=>[k,owned(t).filter(h=>h.profile.role===k)])}
function eligible(t){return g().scores?.[t.id]?.eligible??true}
function rating(t){
 if(g().scores?.[t.id])return g().scores[t.id].total
 if(s.settings.version)return projected({...t,players:owned(t).map(h=>h.profile),plan:t.id===s.me?s.plan:null},s.settings).total
 return Math.round(roles(t).reduce((sum,[k,items])=>{
  const pts=items.map(({profile:p})=>5+Math.min(5,(p.tests+p.odi+p.t20+p.ipl)/20)).sort((a,b)=>b-a)
  return sum+(pts.length?2.5:0)+pts.slice(0,targets[k]).reduce((x,y)=>x+y,0)*90/110
 },0))
}
function objective(t){
 const list=owned(t)
 return {india:'Indian batters '+list.filter(x=>x.profile.country==='India'&&x.profile.role==='BATTER').length+'/3',
  balance:'Roles covered '+roles(t).filter(r=>r[1].length).length+'/4',allround:'All-rounders '+roles(t)[2][1].length+'/2',
  save:'Keep at least 20% of your purse '+(t.purse>=(t.budget??s.settings.budget)/5?'✓':'✕')}[s.objective]
}
function desk(){
 const t=team($('squad').value),items=owned(t),spent=(t.budget??s.settings.budget)-t.purse,top=items.reduce((m,h)=>!m||h.amount>m.amount?h:m,null)
 $('detail').innerHTML=`<h3>${rating(t)}/100 strength · ${items.length} players</h3>${price(t.purse)} left · Average ${price(spent/(items.length||1))} · Highest ${top?top.profile.name+' '+price(top.amount):'—'}
  <p>${requirements(items)}</p><p>${roles(t).map(([role,x])=>role+' '+x.length).join(' · ')}</p>`+items.map(h=>'<div>'+h.profile.name+' · '+price(h.amount)+'</div>').join('')
 const f=id=>$(id).value
 $('history').innerHTML=s.history.filter(h=>(!f('result')||f('result')===h.result)&&(!f('team')||f('team')===h.team)&&(!f('role')||f('role')===h.profile.role)&&
  (h.amount||0)>=+f('min')&&(!f('max')||(h.amount||0)<=+f('max'))).reverse().map(h=>`<div class="saleRow"><span><strong>${h.profile.name}</strong>Round ${h.round_no} · Base ${price(h.profile.base)} · ${h.count} bid${h.count===1?'':'s'}</span><span>${h.team?name(h.team):''}</span><b>${h.team?'Sold · '+price(h.amount):h.result}</b></div>`).join('')||'No matching results yet.'
}
$('stats').oninput=desk
function clock(){
 if(!s)return
 const time=left()
 if(connected)audio.update(s,time)
 if($('play').hidden)return
 const blocked=!connected||busy||!time||s.status!=='RUNNING'||g().phase!=='OPEN'||s.me===g().leader||g().passed?.includes(s.me)
 $('pass').disabled=!!blocked
 $('bid').disabled=!!blocked||status(team(s.me),s,next())!=='Eligible'
 if(time===lastClock)return
 $('timer').classList.toggle('urgent',time<=6)
 $('bidPlayer').textContent=g().phase==='INTERMISSION'?'Set complete':s.player?.name||'Mystery player'
 lastClock=time;announce(time)
 $('timer').textContent=time+'s'
 $('timer').style.setProperty('--left',Math.min(100,100*time/s.settings.seconds)+'%')
 if(scene&&!flat)scene(s,time,price,photoURL(s.player))
}
setInterval(clock,100)
async function loadHall(){
 $('cameraToggle').hidden=flat
 const parent=flat?$('hall').parentElement:$('detailsPanel')
 if($('teams').parentElement!==parent)parent.append($('teams'))
 $('room').classList.toggle('flat',flat)
 $('camera').hidden=flat;$('hall').hidden=flat;$('toggle').textContent=flat?'Try 3D':'Use 2D'
 if(flat||loading)return
 loading=true
 try{
  scene??=(await import('./hall.js')).hall($('hall'),id=>toolsPanel.open('team:'+id),(await import('./prototype/venue.js')).venue)
  scene(s,left(),price,photoURL(s.player))
 }catch{flat=true;$('hall').parentElement.append($('teams'));$('cameraToggle').hidden=true;$('room').classList.add('flat');$('camera').hidden=true;$('hall').hidden=true;$('toggle').textContent='Try 3D';note('Using simplified view. Bidding is unchanged.')}
 finally{loading=false}
}
$('toggle').onclick=()=>{flat=!flat;localStorage.arenaFlat=flat?'yes':'no';loadHall()}
spectator(request,price,note)
intercom(request,note,team)
if(code){
 $('home').hidden=true;$('access').hidden=false;$('inviteCode').textContent='Room '+code
 if(inviteId){
  $('enter').querySelector(':scope > button').textContent='Request to join'
  seatMessage('Choose your team name and colour. The host must approve your request before you can bid.')
 }
 if(location.hash==='#watch')$('observe').click()
 else if(token)recover(token)
 else if(localStorage.getItem(pendingKey))checkRequest()
}else{
 for(const k of Object.keys(localStorage).filter(k=>k.startsWith(key))){
  const id=k.slice(key.length)
  if(!/^[A-F0-9]{18}$/.test(id))continue
  const a=document.createElement('a');a.href='/auction/'+id;a.textContent='↗ '+(localStorage.getItem('arenaTitle:'+id)||'Room '+id.slice(-6))
  $('saved').append(a)
 }
}
