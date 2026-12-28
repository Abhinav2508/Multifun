let mode='sketch',queue=[],epoch='',cursor=0,brush=0,size=9
const palette=Drawing.palette
const colors=['Ink','Violet','Blue','Teal','Green','Lime','Yellow','Orange','Red','Pink','Brown','White','Gray','Black']
const sketchFooter='SKETCH SPRINT &nbsp; / &nbsp; 2–12 players &nbsp; · &nbsp; 2 turns each &nbsp; · &nbsp; 75 seconds per drawing'
let bluffFooter=''
function theme(sketch){
 const footer=document.querySelector('footer')
 if(!bluffFooter)bluffFooter=footer.innerHTML
 footer.innerHTML=sketch?sketchFooter:bluffFooter
 document.title='SquadClash • '+(sketch?'Sketch Sprint':'Bluff Battle')
 document.body.classList.toggle('sketch',sketch)
}
function switchGame(next){
 const name=el('name')?.value,code=el('code')?.value
 mode=next;home()
 if(name)el('name').value=name
 if(code)el('code').value=code
}
function gamePicker(){
 disconnect()
 surface=null;preview=null;drag=null
 const sketch=mode==='sketch'
 theme(sketch)
 epoch='';cursor=0;queue=[]
 document.body.classList.remove('playing')
 el('notice').textContent=''
 el('tools').innerHTML=`<nav aria-label="Select game"><button class="mini" aria-pressed="${sketch}" onclick="switchGame('sketch')">Sketch Sprint</button><button class="mini" aria-pressed="${!sketch}" onclick="switchGame('bluff')">Bluff Battle</button></nav>`
 if(!sketch)return
 el('board').querySelector('small').textContent='Draw & guess   /   2–12 players'
 el('board').querySelector('h1').innerHTML=`Sketch<br><em>Sprint.</em><svg viewBox="0 0 160 152" aria-hidden="true"><g transform="rotate(10 80 76)" stroke="#171725" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><rect x="13" y="26" width="122" height="108" rx="15" fill="#c2f75c"/><rect x="8" y="18" width="122" height="108" rx="15" fill="#fffdf7"/><path d="M30 82L37 42 57 54 78 42 83 81 Q58 110 30 82Z" fill="#ffb446"/><path d="M45 66v3M67 66v3M51 79q5 7 11 0M36 75l-12 -4M36 81l-12 3M77 75l12-4M77 81l12 3" fill="none" stroke-width="3"/><path d="M39 109q14-9 26-2t26-3" stroke="#9164ea" fill="none"/><path d="M93 104l3-28 31-65 21 10-31 65z" fill="#ffc53d"/><path d="M96 76l21 10-24 18z" fill="#fff0bd"/><path d="M101 92l-8 12 2-15z"/><path d="M122 22l6-13q2-4 7-2l13 6q4 2 2 7l-7 13z" fill="#ff7298"/></g></svg>`
 el('practice').textContent='Play with bots'
 el('practice').onclick=()=>send('solo',el('name').value.trim()||'Player')
 el('board').querySelector('p').textContent='One player draws live. Everyone else guesses as each stroke appears. Play solo or add up to five bots to your room.'
 el('side').innerHTML='<small>How to play</small><h2>01 &nbsp; Pick</h2><p>Choose one of three words. Only the artist sees the choices.</p><h2>02 &nbsp; Sketch</h2><p>Draw with your mouse or finger. No letters or numbers. Each correct guess earns you 50 points.</p><h2>03 &nbsp; Guess</h2><p>Type your guesses as the picture appears. A correct answer earns up to 200 points. Everyone draws twice.</p>'
}
let tool='pencil',surface,preview,frame,drag=null,locked=false
const toolLabels={line:'Line',rect:'Rectangle',circle:'Circle',triangle:'Triangle',
 solidRect:'Filled rectangle',solidCircle:'Filled circle',solidTriangle:'Filled triangle'}

function toolbar(){
 const modes=[['pencil','Pencil','M4 16 16 4 20 8 8 20 3 21Z M13 7 17 11'],
  ['erase','Eraser','M3 14 13 4 21 12 13 20 9 20Z M7 10 15 18 M13 20H22'],
  ['fill','Bucket','M3 12 12 3 21 12 12 21Z M3 12H21 M6 2 12 8 M21 16V19']]
 return `<div class="drawing-tools" role="group" aria-label="Drawing tools">
  <div class="tool-row">
   ${modes.map(([id,label,path])=>`<button type="button" data-tool="${id}" title="${label}" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg><span>${label}</span></button>`).join('')}
   <select id="shapes" aria-label="Shape"><option value="">Shapes</option>${Drawing.shapes.map(id=>`<option value="${id}">${toolLabels[id]}</option>`).join('')}</select>
   <select id="weight" aria-label="Brush size">${Drawing.sizes.map(w=>`<option value="${w}">${w} px</option>`).join('')}</select>
   <button type="button" id="undo">Undo</button><button type="button" id="clear">Clear</button>
  </div>
  <div class="color-row"><div class="swatches" role="group" aria-label="Colors">${palette.map((color,i)=>`<button type="button" aria-label="${colors[i]}" title="${colors[i]}" style="background:${color}" data-color="${i}"></button>`).join('')}
   </div><label class="custom-color" title="Custom color"><span>Custom</span><input type="color" id="custom" aria-label="Custom color"></label>
  </div>
  <div id="tip" role="status"></div>
 </div>`
}

function updateBrush(){
 for(const b of document.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',b.dataset.tool===tool)
 for(const b of document.querySelectorAll('[data-color]'))b.setAttribute('aria-pressed',tool!=='erase'&&Number(b.dataset.color)===brush)
 el('custom').value=typeof brush==='string'?brush:palette[brush]
 el('custom').parentElement.classList.toggle('selected',typeof brush==='string'&&tool!=='erase')
 el('weight').value=String(size)
 el('shapes').value=toolLabels[tool]?tool:''
 el('shapes').classList.toggle('selected',!!toolLabels[tool])
 el('tip').textContent=tool==='fill'?'Tap a closed area to fill it.':tool==='circle'||tool==='solidCircle'?
  'Drag from the center to set the radius.':toolLabels[tool]?'Drag to preview. Release to draw.':
  tool==='erase'?'Drag to erase. Choose a color to draw again.':'Draw with your mouse or finger. No letters or numbers.'
}
function chooseColor(value){
 if(!Drawing.validColor(value))return
 brush=value
 if(tool==='erase')tool='pencil'
 updateBrush()
}
function redraw(){
 if(frame)return
 frame=requestAnimationFrame(()=>{
  frame=null
  const canvas=el('pad')
  if(!canvas||!surface)return
  const pixels=surface.pixels
  if(drag?.shape)surface.preview(drag.shape,preview)
  const bytes=new Uint8ClampedArray((drag?.shape?preview:pixels).buffer)
  canvas.getContext('2d').putImageData(new ImageData(bytes,Drawing.width,Drawing.height),0,0)
 })
}
function commitInk(pt){
 if(!surface.apply(pt)){
  el('tip').textContent='No fill applied. Close any gaps or choose a different color.'
  return
 }
 queue.push(pt)
 redraw()
}
function setupPad(canvas){
 drag=null;locked=false
 preview=new Uint32Array(Drawing.width*Drawing.height)
 canvas.classList.add('writable')
 const point=e=>{
  const box=canvas.getBoundingClientRect()
  const axis=(v,length)=>Math.max(0,Math.min(length-1,Math.round(v*length)))
  return [axis((e.clientX-box.left)/box.width,Drawing.width),axis((e.clientY-box.top)/box.height,Drawing.height)]
 }
 function move(e){
  if(!drag||drag.id!==e.pointerId||canvas!==el('pad'))return
  const [x,y]=point(e)
  if(x===drag.x&&y===drag.y)return
  drag.x=x;drag.y=y
  if(drag.freehand)commitInk([x,y,drag.color,drag.size,0])
  else{
   drag.shape=[...drag.origin,drag.color,drag.size,1,drag.tool,x,y]
   redraw()
  }
 }
 canvas.onpointerdown=e=>{
  if(canvas!==el('pad')||drag||locked||e.button!==0||!e.isPrimary)return
  const origin=point(e)
  if(tool==='fill'){
   updateBrush()
   commitInk([...origin,brush,size,1,'fill'])
   return
  }
  canvas.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,origin,x:origin[0],y:origin[1],tool,size,
    color:tool==='erase'?11:brush,freehand:tool==='pencil'||tool==='erase'}
  if(drag.freehand)commitInk([...origin,drag.color,size,1])
 }
 canvas.onpointermove=move
 canvas.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId||canvas!==el('pad'))return
  move(e)
  const done=drag
  drag=null
  if(done.shape)commitInk(done.shape)
 }
 canvas.onlostpointercapture=canvas.onpointercancel=e=>{
  if(canvas===el('pad')&&drag?.id===e.pointerId){drag=null;redraw()}
 }
 for(const b of document.querySelectorAll('[data-tool]'))b.onclick=()=>{tool=b.dataset.tool;updateBrush()}
 for(const b of document.querySelectorAll('[data-color]'))b.onclick=()=>chooseColor(Number(b.dataset.color))
 el('shapes').onchange=e=>{tool=e.target.value||'pencil';updateBrush()}
 el('weight').onchange=e=>{size=Number(e.target.value);updateBrush()}
 el('custom').oninput=e=>chooseColor(e.target.value)
 el('undo').onclick=()=>sketchCommand('undo')
 el('clear').onclick=()=>sketchCommand('clear')
 updateBrush()
}
async function sketchCommand(action){
 if(drag||locked)return
 const rev=game.rev
 locked=true
 try{
  while(game?.rev===rev&&(busy||queue.length))await new Promise(resolve=>setTimeout(resolve,15))
  if(game?.rev===rev)await send(action,undefined,rev)
 }finally{locked=false}
}
// A stream packet and a polling response share the same cursor. Artist
// strokes already painted locally should never be applied a second time.
function receiveInk(g,canDraw,changed){
 const reset=!surface||epoch!==g.epoch||g.offset===0&&cursor!==0
 if(reset){
  surface=new Drawing.Surface().replay(g.ink)
  if(canDraw)surface.replay(queue)
 }else if(!canDraw)surface.replay(g.ink)
 epoch=g.epoch
 cursor=g.offset+g.ink.length
 if(reset||changed||g.ink.length)redraw()
}
function botSettings(people,difficulty){
 const count=people.filter(p=>p.bot).length
 const max=Math.min(5,12-people.length+count)
 const counts=Array.from({length:max+1},(_,i)=>`<option value="${i}" ${i===count?'selected':''}>${i}</option>`)
 const levels=['easy','normal','hard'].map(level=>`<option value="${level}" ${difficulty===level?'selected':''}>${level[0].toUpperCase()+level.slice(1)}</option>`)
 return `<div class="botbox">
  <label>Bots <select aria-label="Number of bots" onchange="send('botCount',Number(this.value))">${counts.join('')}</select></label>
  <label>Difficulty <select aria-label="Bot difficulty" onchange="send('difficulty',this.value)">${levels.join('')}</select></label>
  <p>${count?'Bots guess from visible strokes. Try simple shapes.':'Choose up to five bots to play solo or with friends.'}</p></div>`
}
function renderSketch(g){
 subscribe(g)
 const {state,artist,me,people,host,practice}=g
 const mine=artist===me,canDraw=mine&&state==='draw',show=state==='show'
 const ranked=people.filter(p=>state!=='finish'||!p.watching).sort((a,b)=>b.score-a.score)
 const key=JSON.stringify([g.rev,host,g.solved,state==='lobby'?people.map(x=>x.name):0])
 const changed=key!==last
 if(changed){
  drag=null;preview=null;locked=false
  last=key
  document.body.classList.toggle('playing',state==='draw'||show)
  el('tools').innerHTML=`<small>${practice?'Practice':g.code}</small><button class="mini alt" onclick="send('leave')">Leave</button>`
  const next=(a,t)=>`<button onclick="send('${a}')">${t}</button>`
  let html=`<div class="line"><small>Sketch Sprint · Turn ${g.n} / ${g.total}</small><strong id="clock"></strong></div>`
  if(state==='lobby'){
   html=`<small>Live room · Share this code</small><h1 class="code">${g.code}</h1>
    <p>Share the room code or link with friends. Local games require the same Wi-Fi.</p>
    ${g.invite?`<div class="invite"><input id="invite" aria-label="Room link" readonly value="${esc(g.invite)}" onclick="this.select()"><button id="copyInvite" class="mini alt" onclick="copyInvite()">Copy link</button></div>`:'<p>Use the same server address and enter the room code.</p>'}
    ${host?`${botSettings(people,g.difficulty)}
     <button onclick="send('start')" ${people.length<2?'disabled':''}>${people.length<2?'Waiting for a friend or bot':'Start live game →'}</button>
     <button class="alt" onclick="send('mode')">Switch to Bluff Battle</button>`:'<p>Waiting for the host to start…</p>'}`
  }else if(state==='choose'){
   html+=mine?'<h2>Pick your secret word</h2><p>Only you can see these choices. The first word is selected when time runs out.</p>'+g.choices.map((s,i)=>`<button onclick="send('pick',game.choices[${i}])">${esc(s)}</button>`).join(''):`<h2>${esc(artist)} is picking a word…</h2><p>Get ready to guess.</p>`
  }else if(state==='finish'){
   html='<small>Final standings · '+ranked[0].score+' points</small><h2>'+esc(ranked.filter(x=>x.score===ranked[0].score).map(x=>x.name).join(' & '))+' 🏆</h2>'+(host?next('start','Play again')+next(practice?'leave':'back',practice?'Home':'Return to lobby'):'Waiting for host…')
  }else{
   html+='<h2 id="clue"></h2><canvas id="pad" width="960" height="600" aria-label="Shared drawing canvas"></canvas>'
   if(canDraw)html+=toolbar()+`<button class="alt" onclick="sketchCommand('skip')">${practice?'Finish sketch':'End turn'}</button>`
   else if(g.watching)html+='<p>Watching this match. You can play when the next match starts.</p>'
   else if(show)html+=(host?next('next',g.n===g.total?'See results':'Next turn →'):'<p>Next turn coming up…</p>')
   else if(g.solved)html+='<p><b>You got it!</b> Waiting for the others…</p>'
   else html+=`<form id="guessForm"><input id="guess" placeholder="Type your guess" aria-label="Your guess" autocomplete="off" required maxlength="60"><button>Guess</button></form>${practice?next('skip','Reveal answer'):''}`

  }
  el('board').innerHTML=html
  el('side').innerHTML=(el('pad')?'<div id="liveChat"><small>● Live guesses</small><div id="guesses" aria-live="polite"></div></div>':'')+'<div id="ranks"></div>'
  if(el('guessForm'))el('liveChat').appendChild(el('guessForm'))
  if(el('guessForm')&&matchMedia('(min-width:741px)').matches)el('guess').focus({preventScroll:true})
  if(canDraw)setupPad(el('pad'))
  if(el('guessForm'))el('guessForm').onsubmit=e=>{e.preventDefault();const field=el('guess');send('guess',field.value);field.value='';field.focus()}
 }
 el('ranks').innerHTML='<small>'+(practice?'Practice · 1 bot':'Squad · '+people.length+'/12')+'</small>'+ranked.map(p=>`<div class="line player"><strong>${p.name===artist?'✎ ':p.solved?'✓ ':''}${esc(p.name)}${p.watching?' (watching)':p.bot?' (bot)':p.name===me?' (you)':''}</strong><span>${show&&p.gain?'<b>+'+p.gain+'</b> ':''}${p.score}</span></div>`).join('')
 if(el('clock'))el('clock').textContent=g.time==null?'':g.time+'s'
 if(!el('pad'))return
 el('clue').textContent=show?'The word was '+g.word:mine?'Draw '+g.word:artist+' is drawing  '+g.hint
 receiveInk(g,canDraw,changed)
 const log=el('guesses')
 const messages=g.log.slice(-12).reverse().map(m=>`<div><strong>${esc(m.who)}</strong> ${m.solved?'<b>guessed it!</b>':esc(m.text)}</div>`).join('')
 const text=messages||'<p>'+(mine?'Guesses appear here as you draw.':g.solved?'Correct!':'Guess while the picture takes shape.')+'</p>'
 if(log.innerHTML!==text)log.innerHTML=text
}
let stream=null
function disconnect(){
 stream?.controller.abort()
 stream=null
}
async function subscribe(g){
 if(stream?.token===g.token)return
 disconnect()
 const controller=new AbortController()
 const current={controller,token:g.token}
 stream=current
 try{
  const res=await fetch('/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'watch',token:g.token,code:g.code}),signal:controller.signal})
  if(!res.headers.get('content-type')?.includes('ndjson'))return
  const reader=res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer=''
  while(stream===current){
   const data=await reader.read()
   if(data.done)break
   buffer+=data.value
   const lines=buffer.split('\n')
   buffer=lines.pop()
   for(const line of lines){
    const e=JSON.parse(line)
    if(stream!==current||!game)break
    if(e.connected){current.live=true;nextPoll=0}
    if(e.sync){nextPoll=0;continue}
    if(!e.ink)continue
    if(busy||game.rev!==e.rev||epoch!==e.epoch||e.offset!==cursor||!el('pad')){
     nextPoll=0;continue
    }
    receiveInk(e,false,false)
   }
  }
 }catch(err){if(!controller.signal.aborted)console.warn('Reconnecting to live room')}
 finally{
  if(stream===current){
   current.live=false
   setTimeout(()=>{if(stream===current){stream=null;if(game?.mode==='sketch')subscribe(game)}},2500)
  }
 }
}
async function copyInvite(){
 const link=el('invite')
 try{await navigator.clipboard.writeText(link.value);el('copyInvite').textContent='Copied!'}
 catch{link.select();el('copyInvite').textContent='Select & copy'}
}
