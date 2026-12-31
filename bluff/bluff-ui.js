// Only render the personalized server view. Hints and card removal are server actions.
const BluffUI=(()=>{
 let muted=localStorage.bluffMute==='yes',audio,lastSound='',draft='',roundId=''
 function enable(){
  if(muted||!window.AudioContext)return
  audio??=new AudioContext()
  if(audio.state==='suspended')audio.resume().catch(()=>{})
 }
 document.addEventListener('click',()=>{if(mode==='bluff')enable()})
 function sound(win=false){
  if(!audio||muted)return
  const osc=audio.createOscillator(),volume=audio.createGain(),t=audio.currentTime
  osc.frequency.setValueAtTime(win?330:210,t)
  osc.frequency.exponentialRampToValueAtTime(win?1250:640,t+.16)
  volume.gain.setValueAtTime(.045,t)
  volume.gain.exponentialRampToValueAtTime(.0001,t+.34)
  osc.connect(volume).connect(audio.destination);osc.start(t);osc.stop(t+.35)
 }
 function mute(){
  muted=!muted
  localStorage.bluffMute=muted?'yes':'no'
  el('sound').textContent=muted?'Unmute':'Mute'
  if(!muted){enable();sound()}
 }
 function settings(){
  const categories=[...document.querySelectorAll('#topics :checked')].map(x=>x.value)
  if(!categories.length){el('notice').textContent='Pick at least one topic.';document.querySelectorAll('#topics input').forEach(x=>x.checked=game.settings.categories.includes(x.value));return}
  send('settings',{categories,level:el('level').value,powers:el('powers').checked})
 }
 const button=(action,label,style='')=>`<button class="${style}" onclick="send('${action}')">${label}</button>`
 function lobby(g){
  const {categories,level,powers}=g.settings
  const controls=g.host?`<div class="line"><b>Topics</b><button class="mini alt" onclick="BluffUI.all()">Select all</button></div><fieldset id="topics"><legend>Choose one or more</legend>
   ${g.categories.map(c=>`<label><input type="checkbox" value="${c}" ${categories.includes(c)?'checked':''}>${c}</label>`).join('')}
   </fieldset><div class="line setup"><label>Difficulty <select id="level">${['Easy','Medium','Hard'].map(l=>`<option ${level===l?'selected':''}>${l}</option>`).join('')}</select></label>
   <label><input id="powers" type="checkbox" ${powers?'checked':''}> Power-ups</label></div>`:
   `<p>${categories.join(' · ')}</p><b>${level} · Powers ${powers?'on':'off'}</b>`
  return `<small>Bluff Battle / Room code</small><h1 class="code">${g.code}</h1>
   <p>Share this code with friends. Everyone plays five rounds.</p>
   <div onchange="BluffUI.settings()">${controls}</div>
   ${g.host?(g.people.length>=3?button('start','Start match →'):'<p>Waiting for '+(3-g.people.length)+' more to start.</p>')+button('mode','Switch to Sketch Sprint','alt'):'<p>Waiting for the host…</p>'}`
 }
 function power(g,id,label,disabled=false){
  if(!g.powers)return ''
  return `<button class="mini alt" ${!g.powers[id]||disabled?'disabled':''} onclick="send('power','${id}')">${label} · ${g.powers[id]}</button>`
 }
 function write(g){
  if(g.watching)return ''
  if(g.answer)return '<b>Bluff locked in</b><article>'+esc(g.answer)+'</article><p>Waiting for the other players…</p>'
  return `<form onsubmit="event.preventDefault();send('answer',el('fake').value)">
   <label for="fake">Write a believable fake answer</label>
   <input required maxlength="70" id="fake" autocomplete="off" placeholder="Make it sound convincing…">
   <button>Lock in bluff →</button></form>
   ${g.powers?`<div class="boost">${power(g,'double','Double Trouble')}<span>${g.armed?'Armed until a bluff succeeds.':'Double your next successful bluff, including its bonus.'}</span></div>`:''}`
 }
 function vote(g){
  const locked=g.watching||g.voted
  return `<b>${g.watching?'Spectating':g.voted?'Vote locked in':'Which one is true?'}</b>
   ${!locked&&g.powers?`<div class="boost">${power(g,'hint','Hint')}${power(g,'eliminate','Eliminate',g.options.length<=(g.answer?2:1))}</div>`:''}
   ${g.hint?'<p>'+esc(g.hint)+'</p>':''}
   <div class="ballots">${g.options.map((a,i)=>`<button class="alt" ${locked||a===g.answer?'disabled':''} onclick="send('vote',game.options[${i}])">
    <small>${String.fromCharCode(65+i)}${a===g.answer?' · Your bluff':''}</small>${esc(a)}</button>`).join('')}</div>`
 }
 function best(players,metric){
  const high=Math.max(...players.map(metric))
  return high?players.filter(p=>metric(p)===high).map(p=>esc(p.name)).join(', '):'None yet'
 }
 function reveal(g){
  const truth=g.results.find(o=>o.trueAnswer)
  const fakes=g.results.filter(o=>!o.trueAnswer).sort((a,b)=>b.voters.length-a.voters.length)
  const voters=o=>`<div>${o.voters.length} vote${o.voters.length===1?'':'s'} · ${esc(o.voters.join(', ')||'Nobody')}</div>`
  const winners=fakes.filter(o=>o.voters.length&&o.voters.length===fakes[0].voters.length)
  return `<article class="truth"><small>The truth</small><h2>${esc(truth.a)}</h2>${voters(truth)}</article>
   <p>Correct guesses · <b>${esc(truth.voters.join(', ')||'Nobody')}</b><br>
   Top bluffer · <b>${winners.map(o=>esc(o.by)).join(', ')||'Nobody'}</b></p>
   ${fakes.map((o,i)=>`<article class="flip" style="animation-delay:${100+i*60}ms"><small>Bluff by ${esc(o.by)}</small><h3>${esc(o.a)}</h3>${voters(o)}</article>`).join('')}
   ${g.host?button('next',g.n===5?'See podium →':'Next round →'):''}`
 }
 function finish(g,ranked){
  return `<small>Final standings / 5 rounds</small><h2>🏆 ${ranked.filter(p=>p.score===ranked[0].score).map(p=>esc(p.name)).join(' & ')}</h2>
   <div class="podium">${ranked.slice(0,3).map(p=>`<article><small>#${1+ranked.findIndex(x=>x.score===p.score)}</small><strong>${esc(p.name)}</strong>${p.score} pts</article>`).join('')}</div>
   <p>Best liar · <b>${best(ranked,p=>p.fooled)}</b><br>Best guesser · <b>${best(ranked,p=>p.correct)}</b></p>
   ${g.host?button('start','Play again')+(g.practice?button('leave','Home','alt'):button('back','Return to lobby','alt')):'Waiting for host…'}`
 }
 function ranks(g,ranked){
  const stage=g.state==='vote'?'voted':g.state==='write'?'locked in':''
  const count=ranked.filter(p=>p.ready).length
  const status=stage?`${count}/${ranked.length} ${stage}`:''
  if(el('progress'))el('progress').textContent=status
  el('side').innerHTML=`<small>${g.state==='lobby'?'Players · '+g.people.length+'/12':'Leaderboard'}</small>
   ${ranked.map(p=>{
    const x=p.breakdown
    return `<div class="player"><div class="line"><strong>${p===g.people[0]?'♛ ':''}${esc(p.name)}${p.bot?' · bot':p.name===g.me?' · you':''}</strong>
    <span>${p.away?'Away ':stage?(p.ready?'✓ ':'… '):''}${x?'<b>+'+p.gain+'</b> ':''}${p.score}</span></div>
    ${g.state==='lobby'?'':`<div>${p.correct} correct · ${p.bluffs} successful bluffs · ${p.fooled} fooled</div>`}
    ${x&&p.gain?`<div class="math">${[x.correct?'500 correct':'',x.hits?x.hits+' × 250':'',x.bonus?'250 bonus':'',x.extra?x.extra+' double':''].filter(Boolean).join(' + ')}</div>`:''}</div>`
   }).join('')}
   ${g.people.filter(p=>p.watching).map(p=>'<p>Watching · '+esc(p.name)+'</p>').join('')}
   ${g.powers?`<p>Left · Double ${g.powers.double} · Hint ${g.powers.hint} · Eliminate ${g.powers.eliminate}</p>`:''}
   <p>+500 correct · +250 per player fooled · +250 bonus for fooling 3 or more.</p>`
 }
 function render(g){
  const {state,host,rev}=g
  const ranked=g.people.filter(p=>!p.watching).sort((a,b)=>b.score-a.score)
  const key=JSON.stringify([rev,host,state==='lobby'?g.people.length:0,g.answer,g.voted,g.powers,g.watching])
  if(key!==last){
   if(roundId===rev&&el('fake'))draft=el('fake').value
   else draft=''
   roundId=rev
   el('tools').innerHTML=`<small>${g.practice?'Practice':g.code}</small><button class="mini alt" id="sound" onclick="BluffUI.mute()">${muted?'Unmute':'Mute'}</button><button class="mini alt" onclick="send('leave')">Leave</button>`
   let html=''
   if(state==='lobby')html=lobby(g)
   else if(state==='finish')html=finish(g,ranked)
   else{
    html=`<div class="line"><small>Round ${g.n}/5 · ${g.question[0]} · ${g.settings.level}</small><strong id="clock"></strong></div>
     <div id="progress"></div><h2>${esc(g.question[1])}</h2>${g.watching?'<p>You’re watching. Join the next match to play.</p>':''}`
    if(g.reactions)html+=`<div class="react">${['😂','🤯','🔥','🤥','👀'].map(e=>`<button class="mini alt" onclick="send('react','${e}')">${e}</button>`).join('')}</div><div id="bursts" aria-live="polite"></div>`
    html+=state==='write'?write(g):state==='vote'?vote(g):reveal(g)
   }
   el('board').innerHTML=html
   if(el('fake'))el('fake').value=draft
   if((state==='reveal'||state==='finish')&&lastSound!==rev){lastSound=rev;sound(state==='finish')}
   last=key
  }
  ranks(g,ranked)
  if(el('clock'))el('clock').textContent=g.time==null?'':Math.max(0,g.time)+'s'
  if(el('bursts'))el('bursts').textContent=g.reactions.slice(-4).map(r=>r.name+' '+r.emoji).join(' · ')
 }
 function all(){
  document.querySelectorAll('#topics input').forEach(x=>x.checked=true)
  settings()
 }
 return {render,mute,settings,all}
})()
