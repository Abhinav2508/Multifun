const {randomInt,randomUUID}=require('node:crypto')
const words=`kite,umbrella,teapot,pizza,guitar,rocket,airplane,pencil,sunflower,lighthouse,carrot,banana,mango,watermelon,cactus,snowman,ice cream,rainbow,mermaid,pirate,skateboard,popcorn,castle,backpack,trophy,cricket bat,traffic light,train,fire truck,frying pan,water bottle,smartphone,bicycle,penguin,elephant,snail,jellyfish,octopus,turtle,dinosaur,camel,butterfly,owl,peacock,monkey,fish,mosquito,spider,bee,shark,dragon,toothbrush,toothpaste,tent,hamburger,clock,watch,headphones,camera,bridge,palm tree,moon,volcano,coffee,football,ladder,fan,scissors,magnet,fork,hammer,glasses,beach,sailboat,crown,birthday cake,light bulb,house,robot,shoe,sandwich,diamond,trumpet,train station,helmet,computer,piano,lock,kettle,pumpkin,car,star,alien,cloud,hot air balloon,leaf,whale,mouse,chair,book,apple,cat,dog,ring,window,rain,door,bus,hat,key,ghost,flag,fire,sun,sock,strawberry,flower,horse,waterfall,tree,drum,shampoo,soap,bell,snake,taxi,windmill,lemon`.split(',')
// Practice drawings are hand-authored polylines in a 16 x 10 grid.
const examples={
 house:['3,5 8,1 13,5 3,5','4,5 4,9 12,9 12,5','7,9 7,6 9,6 9,9','10,6 11,6 11,7 10,7 10,6','10,2.6 10,1.5 11,1.5 11,3.4'],
 fish:['4,5 6,3 9,2 11,3 13,5 11,7 9,8 6,7 4,5','4,5 2,3 2,7 4,5','10,2.5 9,5 10,7.5','11,4 11.1,4','7,3 6,1 9,2','12,5.9 11,5.5'],
 sailboat:['2,6 14,6 12,8 4,8 2,6','8,6 8,1 3,5 8,5','9,2 12,5 9,5 9,2','1,9 3,8.5 5,9 7,8.5 9,9 11,8.5 13,9 15,8.5'],
 kite:['6,1 10,4 6,7 2,4 6,1','6,1 6,7','2,4 10,4','6,7 8,8 12,7 14,9','10,7.5 9,7 9,8.5 10,7.5 11,6.5 11,8 10,7.5'],
 crown:['3,3 4,8 12,8 13,3 10,5 8,1 6,5 3,3','4,7 12,7','8,4 7.4,5 8,6 8.6,5 8,4'],
 'ice cream':['5,4 8,9 11,4 5,4','5,4 4.5,3 5,2 6,2 7,1 9,1 10,2 11,2 11.5,3 11,4','6,4 9,7','10,4 7,7','8,4 9.8,5.8','8,4 6.2,5.8'],
 cat:['4,5 4,1 6,3 10,3 12,1 12,5 11,7 9,8 7,8 5,7 4,5','6,4 6,4.4','10,4 10,4.4','7.5,5 8.5,5 8,5.6 7.5,5','8,5.6 7,6.5 6.5,6','8,5.6 9,6.5 9.5,6','6,5 2,4','6,6 2,7','10,5 14,4','10,6 14,7']
}
const {more,classifier,prepareBots,candidate,strokes}=require('./bot')
const Drawing=require('./drawing')
Object.assign(examples,more)
const rank=classifier(examples)
function pick(a){return a.splice(randomInt(a.length),1)[0]}
function check(condition,message='That turn has ended.'){if(!condition)throw Error(message)}
function phase(r,state,seconds){
 r.state=state;r.rev=randomUUID();r.end=seconds?Date.now()+seconds*1000:0
}
function start(r){
 r.people.forEach(p=>{p.score=0;p.solved=false;p.watching=false})
 r.queue=[...r.people,...r.people];r.total=r.queue.length;r.humanTurns=0
 r.bots=r.people.filter(p=>p.bot);r.bag=r.bots.length?Object.keys(examples):words.slice();r.n=0
 turn(r)
}
function turn(r){
 if(!r.queue.length)return phase(r,'finish')
 r.n++;r.artist=r.queue.shift();r.log=[];r.ink=[];r.epoch=randomUUID();r.points=0;r.cost=0
 r.people.forEach(p=>{p.solved=false;p.lastGuess=0;p.gain=0})
 r.word='';r.choices=[]
 if(r.bag.length<3)r.bag=r.bots.length?Object.keys(examples):words.slice()
 if(r.artist.bot)draw(r,pick(r.bag))
 else{r.choices=[pick(r.bag),pick(r.bag),pick(r.bag)];phase(r,'choose',15)}
}
function draw(r,word){
 r.word=word;r.started=Date.now()
 if(r.bots.length&&!r.artist.bot)r.bag.push(...r.choices.filter(w=>w!==word))
 const first=r.artist.bot?r.n-1:r.humanTurns++
 prepareBots(r.bots,r.artist,r.started,r.difficulty,first)
 r.analyzed='';r.ranking=[];r.lastBotAt=0
 phase(r,'draw',75)
 if(r.artist.bot)drawBot(r)
}
function reveal(r){
 phase(r,'show',r.practice?0:9)
}
function advance(r){
 if(r.state==='choose')draw(r,r.choices[0])
 else if(r.state==='draw')reveal(r)
 else if(r.state==='show')turn(r)
}
function cost(point){
 return point[5]==='fill'?240:point[5]?32:1
}
function addInk(r,batch){
 check(Array.isArray(batch)&&batch.length>0&&batch.length<=80,'Invalid brush data.')
 let previous=r.ink.at(-1),total=r.cost
 for(const point of batch){
  check(Drawing.valid(point),'Invalid drawing event.')
  if(!point[4])check(previous&&!previous[5],'Start a new stroke.')
  total+=cost(point)
  previous=point
 }
 check(total<=24000,'Canvas full. Undo or clear to continue.')
 r.ink.push(...batch)
 r.cost=total
}
function complete(r){
 const guessers=r.people.filter(p=>p!==r.artist&&!p.watching)
 const humans=guessers.filter(p=>!p.bot)
 return (humans.length?humans:guessers).every(p=>p.solved)
}
function action(r,p,a,value,norm){
 const artist=p===r.artist
 if(a==='pick'){
  check(r.state==='choose'&&artist&&r.choices.includes(value));draw(r,value)
 }else if(a==='guess'){
  check(r.state==='draw'&&!artist&&!p.solved&&!p.watching)
  check(typeof value==='string'&&value.length<=60&&norm(value),'Enter a guess.')
  check(!p.lastGuess||Date.now()-p.lastGuess>=250,'Wait a moment before guessing again.')
  p.lastGuess=Date.now()
  if(norm(value)===norm(r.word)){
   p.solved=true;p.gain=100+Math.ceil(Math.max(0,r.end-Date.now())/750)
   p.score+=p.gain;r.artist.score+=50;r.artist.gain+=50
   r.log.push({who:p.name,solved:true})
   if(complete(r))reveal(r)
  }else r.log.push({who:p.name,text:value.trim()})
  r.log=r.log.slice(-30)
 }else if(a==='next'){
  check(p===r.people[0]&&r.state==='show');turn(r)
 }else if(a==='skip'){
  check(r.state==='draw'&&(r.practice||artist));reveal(r)
 }else{
  check(r.state==='draw'&&artist)
  if(a==='ink')addInk(r,value)
  else{
   check(a==='undo'||a==='clear')
   const last=r.ink.findLastIndex(pt=>pt[4]===1)
   r.ink.length=a==='clear'?0:Math.max(0,last)
   r.cost=r.ink.reduce((n,pt)=>n+cost(pt),0)
   r.epoch=randomUUID()
  }
 }
}
function drawBot(r){
 const steps=examples[r.word],style=r.artist.style
 const count=r.state==='show'?steps.length:
   Math.min(steps.length,Math.floor((Date.now()-r.started)/style.pace)+1)
 const before=r.points
 while(r.points<count){
  const points=strokes([steps[r.points++]])
  for(const pt of points){
   pt[2]=style.color;pt[3]=style.width
   r.ink.push(pt)
  }
 }
 return r.points!==before
}
function tick(r,norm){
 if(r.state!=='draw'||!r.bots.length)return false
 const changed=r.artist.bot&&drawBot(r)
 const now=Date.now()
 if(!r.ink.length||now-r.lastBotAt<600)return changed
 // Stagger guesses and share one classification per visible revision.
 const ready=r.bots.filter(b=>b!==r.artist&&!b.solved&&now>=b.nextGuess&&b.tried.size<b.profile.tries)
 if(!ready.length)return changed
 const stamp=r.epoch+'-'+r.ink.length
 if(stamp!==r.analyzed){
  r.ranking=rank(r.ink)
  r.analyzed=stamp
 }
 const wrong=new Set(r.log.filter(m=>m.text).map(m=>m.text.toLowerCase()))
 for(const bot of ready.sort((a,b)=>a.nextGuess-b.nextGuess)){
  const word=candidate(bot,r.ranking,wrong,r.difficulty||'normal')
  if(!word){bot.nextGuess=now+900;continue}
  bot.nextGuess=now+bot.profile.interval+bot.index*210
  bot.tried.add(word)
  r.lastBotAt=now
  action(r,bot,'guess',word,norm)
  return true
 }
 return changed
}
function view(r,p,cursor,epoch){
 if(!['draw','show','choose'].includes(r.state))return {}
 const artist=p===r.artist,elapsed=Date.now()-r.started
 if(r.artist.bot&&(r.state==='draw'||r.state==='show'))drawBot(r)
 const offset=epoch===r.epoch&&Number.isInteger(cursor)&&cursor>=0&&cursor<=r.ink.length?cursor:0
 const mask=[...r.word].map((c,i)=>c===' '?'  ':elapsed>=50000&&i===0?c:'_').join(' ')
 return {watching:!!p.watching,artist:r.artist.name,total:r.total,choices:artist&&r.state==='choose'?r.choices:undefined,
 word:artist||r.state==='show'?r.word:undefined,hint:mask,solved:p.solved,log:r.log,
 epoch:r.epoch,offset,ink:r.ink.slice(offset)}
}
function leave(r,p){
 if(r.people.filter(x=>!x.watching).length<2||!r.people.some(x=>!x.bot&&!x.watching)){
  phase(r,'lobby');r.people.forEach(x=>{x.score=0;x.watching=false});return
 }
 if(!['choose','draw','show'].includes(r.state))return
 r.queue=r.queue.filter(x=>x!==p);r.total=r.n+r.queue.length
 if(r.artist===p)turn(r)
 else if(r.state==='draw'&&complete(r))reveal(r)
}
module.exports={start,action,advance,view,leave,tick}
