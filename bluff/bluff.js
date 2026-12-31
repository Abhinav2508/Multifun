const {deck,categories,levels}=require('./questions')
const {randomInt}=require('node:crypto')
const defaults={categories,level:'Medium',powers:true}
const reactions=['😂','🤯','🔥','🤥','👀']
function check(ok,message='That action is no longer available.'){
 if(!ok)throw Error(message)
}
function shuffle(items){
 for(let i=items.length-1;i>0;i--){
  const j=randomInt(i+1)
  ;[items[i],items[j]]=[items[j],items[i]]
 }
 return items
}
const key=s=>s.normalize('NFKD').toLowerCase().replace(/^(the|an|a)\s+/,'').replace(/[^\p{L}\p{N}]/gu,'').replace(/^0+(?=\d)/,'')
const active=r=>r.people.filter(p=>!p.watching)
function configure(r,v){
 check(v&&Array.isArray(v.categories)&&v.categories.length&&v.categories.length<=categories.length&&
  v.categories.every(c=>categories.includes(c))&&new Set(v.categories).size===v.categories.length&&
  levels.includes(v.level)&&typeof v.powers==='boolean','Choose valid categories and difficulty.')
 r.settings={categories:v.categories,level:v.level,powers:v.powers}
}
function reset(p){
 Object.assign(p,{watching:false,score:0,correct:0,bluffs:0,fooled:0,armed:false,
  powers:{double:1,hint:1,eliminate:1},lastReact:0,answer:'',vote:'',gain:0})
}
function start(r,phase){
 r.settings??=defaults
 r.n=0
 r.people.forEach(reset)
 // Prefer unused cards across rematches until a selected pool is exhausted.
 r.used??=new Set()
 const pools=shuffle(r.settings.categories.map(c=>{
  const pool=shuffle(deck.filter(q=>q.category===c&&q.level===r.settings.level))
  if(pool.every(q=>r.used.has(q)))pool.forEach(q=>r.used.delete(q))
  return pool.sort((a,b)=>Number(r.used.has(b))-Number(r.used.has(a)))
 }))
 r.deck=Array.from({length:5},(_,i)=>pools[i%pools.length].pop())
 round(r,phase)
}
function round(r,phase){
 r.n++;r.q=r.deck.pop();r.used.add(r.q);r.options=[];r.reactions=[];r.participants=active(r)
 for(const p of r.participants)Object.assign(p,{answer:'',vote:'',gain:0,order:[],hint:'',breakdown:null})
 if(r.practice){
  const numeric=/^\d+$/.test(r.q.answer)
  const pool=deck.filter(q=>q.category===r.q.category&&numeric===/^\d+$/.test(q.answer))
  const decoys=shuffle([...new Set(pool.map(q=>q.answer))].filter(a=>a!==r.q.answer))
  for(const p of r.participants)if(p.bot)p.answer=decoys.pop()
 }
 phase(r,'write',45)
}
function score(r){
 for(const p of r.participants){
  const hits=p.answer?r.participants.filter(x=>x.vote===p.answer).length:0
  const correct=p.vote===r.q.answer
  const bonus=hits>=3?250:0
  const extra=p.armed&&hits?250*hits+bonus:0
  if(extra)p.armed=false
  p.breakdown={hits,correct,bonus,extra}
  p.gain=(correct?500:0)+250*hits+bonus+extra
  p.score+=p.gain
  p.fooled+=hits
  if(hits)p.bluffs++
  if(correct)p.correct++
 }
}
function advance(r,phase){
 if(r.state==='write'){
  r.options=shuffle([r.q.answer,...r.participants.map(p=>p.answer).filter(Boolean)])
  phase(r,'vote',25)
  const orders=new Set()
  for(const p of active(r)){
   // Sample independently once, then keep cards stable on polls and reconnects.
   for(let attempt=0;attempt<10;attempt++){
    p.order=shuffle([...r.options])
    const id=JSON.stringify(p.order)
    if(!orders.has(id)){orders.add(id);break}
   }
   if(p.bot){
    const choices=p.order.filter(a=>a!==p.answer)
    p.vote=choices[randomInt(choices.length)]
   }
  }
  if(r.options.length===1)advance(r,phase)
 }else if(r.state==='vote'){
  score(r)
  phase(r,'reveal',r.practice?0:18)
 }else if(r.state==='reveal'){
  if(r.n===5)phase(r,'finish')
  else round(r,phase)
 }
}
function progress(r,phase){
 const field=r.state==='write'?'answer':r.state==='vote'?'vote':null
 if(field&&active(r).every(p=>p[field]))advance(r,phase)
}
function leave(r,phase){
 if(r.state==='lobby')return
 if(active(r).length<2){
  r.people.forEach(reset);r.n=0;phase(r,'lobby')
 }else progress(r,phase)
}
function use(r,p,power){
 check(r.settings.powers&&['hint','double','eliminate'].includes(power)&&p.powers[power]===1,'Power unavailable.')
 if(power==='double'){
  check(r.state==='write'&&!p.answer)
  p.armed=true
 }else{
  check(r.state==='vote'&&!p.vote)
  if(power==='hint'){
   const a=r.q.answer
   p.hint=/^\d+$/.test(a)?'The number is '+(+a%2?'odd.':'even.'):
    a.length<=2?'It begins with a '+(/[aeiou]/i.test(a[0])?'vowel.':'consonant.'):'It starts with '+a[0]+'.'
  }else{
   const fakes=p.order.filter(a=>a!==r.q.answer&&a!==p.answer)
   check(fakes.length,'No other bluff to remove.')
   p.order.splice(p.order.indexOf(fakes[randomInt(fakes.length)]),1)
  }
 }
 p.powers[power]--
}
function action(r,p,host,a,v,phase){
 const s=typeof v==='string'?v.trim():''
 if(a==='settings'){
  check(host&&r.state==='lobby')
  configure(r,v);phase(r,'lobby')
 }else if(a==='start'){
  check(host&&['lobby','finish'].includes(r.state)&&r.people.length>=3)
  start(r,phase)
 }else if(a==='next'){
  check(host&&r.state==='reveal');advance(r,phase)
 }else if(a==='react'){
  check(['vote','reveal'].includes(r.state)&&reactions.includes(v))
  check(!p.lastReact||Date.now()-p.lastReact>=1500,'Wait a moment before reacting.')
  p.lastReact=Date.now()
  r.reactions.push({name:p.name,emoji:v,at:p.lastReact})
  r.reactions=r.reactions.slice(-12)
 }else{
  check(!p.watching)
  if(a==='power')return use(r,p,v)
  if(a==='answer'){
   check(r.state==='write'&&!p.answer)
   check(s.length<=70&&key(s),'Use 1–70 characters including a letter or number.')
   const taken=[r.q.answer,...r.q.aliases,...r.participants.map(x=>x.answer)]
   check(!taken.some(a=>key(a)===key(s)),'Already in the mix. Try another bluff.')
   p.answer=s
  }else if(a==='vote'){
   check(r.state==='vote'&&!p.vote&&p.order.includes(s)&&p.answer!==s)
   p.vote=s
  }else check(false)
  progress(r,phase)
 }
}
function view(r,p){
 const lobby=r.state==='lobby',show=r.state==='reveal',vote=r.state==='vote'
 const playing=!p.watching&&!lobby
 return {categories:lobby?categories:undefined,settings:r.settings||defaults,watching:!!p.watching,
  question:!lobby?[r.q.category,r.q.text]:undefined,
  answer:playing?p.answer:undefined,voted:playing&&!!p.vote,
  options:vote?(p.watching?r.options:p.order):undefined,
  powers:playing&&r.settings.powers?p.powers:undefined,armed:playing&&p.armed,hint:vote?p.hint:undefined,
  reactions:vote||show?r.reactions.filter(x=>Date.now()-x.at<4500):undefined,
  results:show?r.options.map(a=>({a,trueAnswer:a===r.q.answer,by:r.participants.find(x=>x.answer===a)?.name,
   voters:r.participants.filter(x=>x.vote===a).map(x=>x.name)})):undefined}
}
module.exports={start,advance,action,view,leave,reset}
