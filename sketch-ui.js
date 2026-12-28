let mode='sketch',queue=[],epoch='',cursor=0,activeStroke=null,brush=0,size=9
const palette=['#202037','#8650ef','#306bf2','#00b5c0','#13a665','#a5d631','#ffd23f','#ff862f','#ef404d','#f14a9a','#905837','#ffffff']
const colors=['Ink','Violet','Blue','Teal','Green','Lime','Yellow','Orange','Red','Pink','Brown','Eraser']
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
 const sketch=mode==='sketch'
 theme(sketch)
 epoch='';cursor=0;queue=[];activeStroke=null
 document.body.classList.remove('playing')
 el('notice').textContent=''
 el('tools').innerHTML=`<nav aria-label="Select game"><button class="mini" aria-pressed="${sketch}" onclick="switchGame('sketch')">Sketch Sprint</button><button class="mini" aria-pressed="${!sketch}" onclick="switchGame('bluff')">Bluff Battle</button></nav>`
 if(!sketch)return
 el('board').querySelector('small').textContent='Draw & guess   /   2–12 players'
 el('board').querySelector('h1').innerHTML=`Sketch<br><em>Sprint.</em><svg viewBox="0 0 160 152" aria-hidden="true"><g transform="rotate(10 80 76)" stroke="#171725" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><rect x="13" y="26" width="122" height="108" rx="15" fill="#c2f75c"/><rect x="8" y="18" width="122" height="108" rx="15" fill="#fffdf7"/><path d="M30 82L37 42 57 54 78 42 83 81 Q58 110 30 82Z" fill="#ffb446"/><path d="M45 66v3M67 66v3M51 79q5 7 11 0M36 75l-12 -4M36 81l-12 3M77 75l12-4M77 81l12 3" fill="none" stroke-width="3"/><path d="M39 109q14-9 26-2t26-3" stroke="#9164ea" fill="none"/><path d="M93 104l3-28 31-65 21 10-31 65z" fill="#ffc53d"/><path d="M96 76l21 10-24 18z" fill="#fff0bd"/><path d="M101 92l-8 12 2-15z"/><path d="M122 22l6-13q2-4 7-2l13 6q4 2 2 7l-7 13z" fill="#ff7298"/></g></svg>`
 el('board').querySelector('p').textContent='Pick a secret word and draw it. Your friends race to guess before the clock runs out.'
 el('practice').textContent='Play with a bot'
 el('practice').onclick=()=>send('solo',el('name').value.trim()||'Player')
 el('board').querySelector('p').textContent='One player draws live. Everyone else guesses as each stroke appears. Playing solo? Add a bot to take turns with you.'
 el('side').innerHTML='<small>How to play</small><h2>01 &nbsp; Pick</h2><p>Choose one of three words. Only the artist sees the choices.</p><h2>02 &nbsp; Sketch</h2><p>Draw with your mouse or finger. No letters or numbers. Each correct guess earns you 50 points.</p><h2>03 &nbsp; Guess</h2><p>Type your guesses as the picture appears. A correct answer earns up to 200 points. Everyone draws twice.</p>'
}
function paint(ctx,pt,prev){
 const [x,y,c,w,start]=pt
 ctx.fillStyle=ctx.strokeStyle=palette[c];ctx.lineWidth=w;ctx.lineCap='round'
 ctx.beginPath()
 if(start||!prev){ctx.arc(x,y,w/2,0,2*Math.PI);ctx.fill()}
 else{ctx.moveTo(prev[0],prev[1]);ctx.lineTo(x,y);ctx.stroke()}
}
function setupPad(canvas){
 let pointer=null
 function mark(e,first){
  const box=canvas.getBoundingClientRect()
  const x=Math.max(0,Math.min(960,Math.round((e.clientX-box.left)*960/box.width)))
  const y=Math.max(0,Math.min(600,Math.round((e.clientY-box.top)*600/box.height)))
  if(!first&&activeStroke&&activeStroke[0]===x&&activeStroke[1]===y)return
  const pt=[x,y,brush,size,first?1:0]
  paint(canvas.getContext('2d'),pt,activeStroke);activeStroke=pt
  queue.push(pt)
 }
 canvas.onpointerdown=e=>{
  if(pointer!==null||e.button!==0)return
  pointer=e.pointerId;canvas.setPointerCapture(pointer);mark(e,true)
 }
 canvas.onpointermove=e=>{if(pointer===e.pointerId)mark(e,false)}
 canvas.onlostpointercapture=()=>{pointer=null;activeStroke=null}
 el('brushes').innerHTML=palette.map((color,i)=>`<button title="${colors[i]}" aria-label="${colors[i]}" style="background:${color}" onclick="brush=${i};updateBrush()"></button>`).join('')
 el('sizes').innerHTML=[4,9,18,32].map(w=>`<button class="alt mini" title="${w}px" aria-label="${w}px" onclick="size=${w};updateBrush()"><i style="width:${w*.7+2}px"></i></button>`).join('')
 updateBrush()
}
function updateBrush(){
 for(const [i,b] of [...el('brushes').children].entries())b.setAttribute('aria-pressed',i===brush)
 for(const [i,b] of [...el('sizes').children].entries())b.setAttribute('aria-pressed',[4,9,18,32][i]===size)
}
function sketchCommand(action){
 if(busy||queue.length){setTimeout(()=>{if(game?.state==='draw')sketchCommand(action)},40);return}
 send(action)
}
let previous=null
function renderSketch(g){
 subscribe(g)
 const {state,artist,me,people,host,practice}=g
 const mine=artist===me,canDraw=mine&&state==='draw',show=state==='show'
 const ranked=[...people].sort((a,b)=>b.score-a.score)
 const key=JSON.stringify([g.rev,host,g.solved,state==='lobby'?people.map(x=>x.name):0])
 const changed=key!==last
 const saved=changed&&el('pad')
 if(changed){
  last=key
  document.body.classList.toggle('playing',state==='draw'||show)
  el('tools').innerHTML=`<small>${practice?'Practice':g.code}</small><button class="mini alt" onclick="send('leave')">Leave</button>`
  const next=(a,t)=>`<button onclick="send('${a}')">${t}</button>`
  let html=`<div class="line"><small>Sketch Sprint · Turn ${g.n} / ${g.total}</small><strong id="clock"></strong></div>`
  if(state==='lobby'){
   const bot=people.find(p=>p.bot)
   html=`<small>Live room · Share this code</small><h1 class="code">${g.code}</h1>
    <p>Share the room code or link with friends. Local games require the same Wi-Fi.</p>
    ${g.invite?`<div class="invite"><input id="invite" aria-label="Room link" readonly value="${esc(g.invite)}" onclick="this.select()"><button id="copyInvite" class="mini alt" onclick="copyInvite()">Copy link</button></div>`:'<p>Use the same server address and enter the room code.</p>'}
    ${host?`<div class="botbox"><div><strong>${bot?esc(bot.name)+' is playing':'Playing alone?'}</strong><p>${bot?'The bot guesses from your strokes. Simple outlines work best.':'Add a bot to draw and guess with you.'}</p></div>
     <button class="mini alt" ${!bot&&people.length>=12?'disabled':''} onclick="send('${bot?'removeBot':'addBot'}')">${bot?'Remove bot':'+ Add bot'}</button></div>
     <button onclick="send('start')" ${people.length<2?'disabled':''}>${people.length<2?'Waiting for a friend or bot':'Start live game →'}</button>
     <button class="alt" onclick="send('mode')">Switch to Bluff Battle</button>`:'<p>Waiting for the host to start…</p>'}`
  }else if(state==='choose'){
   html+=mine?'<h2>Pick your secret word</h2><p>Only you can see these choices. The first word is selected when time runs out.</p>'+g.choices.map((s,i)=>`<button onclick="send('pick',game.choices[${i}])">${esc(s)}</button>`).join(''):`<h2>${esc(artist)} is picking a word…</h2><p>Get ready to guess.</p>`
  }else if(state==='finish'){
   html='<small>Final standings · '+ranked[0].score+' points</small><h2>'+esc(ranked.filter(x=>x.score===ranked[0].score).map(x=>x.name).join(' & '))+' 🏆</h2>'+(host?next('start','Play again')+next(practice?'leave':'back',practice?'Home':'Return to lobby'):'Waiting for host…')
  }else{
   html+='<h2 id="clue"></h2><canvas id="pad" width="960" height="600" aria-label="Shared drawing canvas"></canvas>'
   if(canDraw)html+=`<div id="brushes"></div><div class="line"><div id="sizes"></div><div><button class="mini alt" onclick="sketchCommand('undo')">Undo</button> <button class="mini alt" onclick="sketchCommand('clear')">Clear</button></div></div><p>${practice?'Practice your sketch here. The bot draws next and you guess.':'Keep drawing while the others guess. No letters or numbers.'}</p><button class="alt" onclick="sketchCommand('skip')">${practice?'Finish sketch':'End turn'}</button>`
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
 el('ranks').innerHTML='<small>'+(practice?'Practice · 1 bot':'Squad · '+people.length+'/12')+'</small>'+ranked.map(p=>`<div class="line player"><strong>${p.name===artist?'✎ ':p.solved?'✓ ':''}${esc(p.name)}${p.bot?' (bot)':p.name===me?' (you)':''}</strong><span>${show&&p.gain?'<b>+'+p.gain+'</b> ':''}${p.score}</span></div>`).join('')
 if(el('clock'))el('clock').textContent=g.time==null?'':g.time+'s'
 if(!el('pad'))return
 el('clue').textContent=show?'The word was '+g.word:mine?'Draw '+g.word:artist+' is drawing  '+g.hint
 const ctx=el('pad').getContext('2d')
 if(saved&&g.offset)ctx.drawImage(saved,0,0)
 if(!g.offset||epoch!==g.epoch){
  ctx.clearRect(0,0,960,600);previous=null
 }
 if(!canDraw||!g.offset||epoch!==g.epoch){
  for(const pt of g.ink){paint(ctx,pt,previous);previous=pt}
  if(canDraw)for(const pt of queue){paint(ctx,pt,previous);previous=pt}
 }
 epoch=g.epoch;cursor=g.offset+g.ink.length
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
    const ctx=el('pad').getContext('2d')
    for(const pt of e.ink){paint(ctx,pt,previous);previous=pt}
    cursor+=e.ink.length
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
