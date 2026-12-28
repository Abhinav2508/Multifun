const http=require('node:http'), {randomUUID,randomInt}=require('node:crypto')
const fs=require('node:fs')
const sketch=require('./sketch')
const {levels}=require('./bot')

const live=require('./live')
const rooms=new Map()
const deck=[
['Cricket','What nickname did Rahul Dravid earn for his defence?','The Wall'],
['Cinema','In 3 Idiots, what is the nickname of the college director?','Virus'],
['Wildlife','Which animal produces cube-shaped droppings?','Wombat'],
['Food','Which nut grows outside a fruit called an apple?','Cashew'],
['Space','Which planet takes longer to rotate once than to orbit the Sun and spins backwards?','Venus'],
['Words','What is the dot over a lowercase i called?','Tittle'],
['Cricket','Who was the first batter to score a century in the IPL?','Brendon McCullum'],
['Cinema','What is the name of the village in Sholay?','Ramgarh'],
['Wildlife','What colour is octopus blood when oxygenated?','Blue'],
['Tech','What was the original name of Java before it was renamed?','Oak'],
['India','Which Indian state is home to the floating national park Keibul Lamjao?','Manipur'],
['Words','What is the plastic or metal tip of a shoelace called?','Aglet'],
['Food','Which spice comes from the stigmas of a crocus flower?','Saffron'],
['Space','What is the largest moon of Saturn?','Titan'],
['Tech','What was Google’s early search engine prototype called?','BackRub']]
const decoys=[
 ['The Rock','The Anchor','Mr Reliable','The Shield'],
 ['Vector','Professor X','Circuit','Viper'],
 ['Platypus','Capybara','Koala','Pangolin'],
 ['Pistachio','Almond','Macadamia','Walnut'],
 ['Uranus','Mercury','Neptune','Mars'],
 ['Pip','Dottel','Finial','Apex'],
 ['Chris Gayle','Suresh Raina','Adam Gilchrist','Virender Sehwag'],
 ['Rampur','Devgarh','Chandanpur','Shivgarh'],
 ['Purple','Green','Red','Clear'],
 ['Pine','Cedar','Maple','Birch'],
 ['Meghalaya','Assam','Mizoram','Tripura'],
 ['Ferrule','Eyelet','Grommet','Tippet'],
 ['Cardamom','Star anise','Clove','Nutmeg'],
 ['Europa','Ganymede','Rhea','Triton'],
 ['PageFind','WebCrawler','SearchNet','LinkLab']
]
function shuffle(a){for(let i=a.length-1;i;i--){let j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
function check(ok,msg='That action is no longer available.'){if(!ok)throw Error(msg)}
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]/gu,'')
function phase(r,state,seconds=0){
 r.state=state;r.rev=randomUUID();r.end=seconds?Date.now()+seconds*1000:0
}
function round(r){
 r.n++;r.q=r.deck.pop();r.options=[]
 for(const p of r.people)Object.assign(p,{answer:'',vote:'',gain:0})
 if(r.practice){
  const fakes=shuffle([...decoys[deck.indexOf(r.q)]])
  for(const p of r.people)if(p.bot)p.answer=fakes.pop()
 }
 phase(r,'write',45)
}
function advance(r){
 if(r.mode==='sketch')return sketch.advance(r)
 if(r.state==='write'){
  r.options=shuffle([r.q[2],...r.people.map(p=>p.answer).filter(Boolean)])
  phase(r,'vote',25)
  for(const p of r.people)if(p.bot){
   const choices=r.options.filter(a=>a!==p.answer)
   p.vote=choices[randomInt(choices.length)]
  }
  if(r.options.length===1)advance(r)
 }else if(r.state==='vote'){
  for(const p of r.people){
   if(p.vote===r.q[2])p.gain+=200
   if(p.answer)p.gain+=100*r.people.filter(v=>v.vote===p.answer).length
   p.score+=p.gain
  }
  phase(r,'reveal',r.practice?0:12)
 }else if(r.state==='reveal'){
  if(r.n===5)phase(r,'finish')
  else round(r)
 }
}
function addBot(r){
 check(r.people.filter(p=>p.bot).length<5&&r.people.length<12,'Maximum 5 bots and 12 total players.')
 const name=['Pixel','Nova','Echo','Pip','Tango','Milo','Pico','Bean','Zig','Ink','Zippy','Doodle'].find(a=>!r.people.some(p=>norm(p.name)===norm(a)))
 r.people.push({name,bot:true,token:randomUUID(),score:0})
}
function promote(r){
 const i=r.people.findIndex(x=>!x.bot)
 if(i>0)r.people.unshift(...r.people.splice(i,1))
 return i>=0
}
function play({action,code,token,rev,value,mode,cursor,epoch}){
 const s=typeof value==='string'?value.trim():''
 let r=rooms.get(code)
 if(action==='create'||action==='join'||action==='practice'||action==='solo'){
  check(s.length<=20&&norm(s),'Enter a name with letters or numbers.')
  if(action!=='join'){
   do{code=Array.from({length:6},()=> 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)]).join('')}while(rooms.has(code))
   r={code,people:[],n:0,mode:mode==='sketch'?'sketch':'bluff'};phase(r,'lobby');rooms.set(code,r)
  }
  check(r,'Room not found. Check the code.')
  check(!r.practice,'Practice room. Create a private room for multiplayer.')
  const watching=r.mode==='sketch'&&['choose','draw','show'].includes(r.state)
  check(r.state==='lobby'||watching,'Match underway. Join in the next lobby.')
  check(r.people.length<12,'Room full.')
  check(!r.people.some(p=>norm(p.name)===norm(s)),'Name taken.')
  token=randomUUID();r.people.push({name:s,token,score:0,watching})
  if(action==='solo'){r.mode='sketch';addBot(r)}
  if(action==='practice'){
   r.practice=true
   for(const name of ['Pixel','Nova','Echo'].filter(name=>norm(name)!==norm(s)).slice(0,r.mode==='sketch'?1:2)){
    r.people.push({name,bot:true,token:randomUUID(),score:0})
   }
   if(r.mode==='sketch')sketch.start(r)
   else{r.deck=shuffle([...deck]);round(r)}
  }
 }
 const p=r?.people.find(x=>x.token===token)
 check(p,'Session expired.')
 p.seen=r.last=Date.now()
 if(r.end&&r.end<=Date.now())advance(r)
 if(rev!==r.rev){cursor=0;epoch=''}
 let host=r.people[0]===p
 if(!['create','solo','practice','join','poll'].includes(action)){
  check(rev===r.rev)
  if(action==='leave'){
   r.people=r.people.filter(x=>x!==p)
   if(!promote(r)||r.practice)rooms.delete(code)
   else if(r.mode==='sketch')sketch.leave(r,p)
   else if(r.people.length<3)phase(r,'lobby')
   return {}
  }
  if(['addBot','removeBot','botCount','difficulty'].includes(action)){
   check(host&&r.state==='lobby'&&r.mode==='sketch')
   if(action==='difficulty'){
    check(typeof value==='string'&&Object.hasOwn(levels,value),'Unknown difficulty.')
    r.difficulty=value
   }else{
    const bots=r.people.filter(p=>p.bot)
    const count=action==='botCount'?value:bots.length+(action==='addBot'?1:-1)
    check(Number.isInteger(count)&&count>=0&&count<=5&&count+r.people.length-bots.length<=12,'Maximum 5 bots and 12 total players.')
    const remove=new Set(bots.slice(count))
    r.people=r.people.filter(p=>!remove.has(p))
    for(let i=bots.length;i<count;i++)addBot(r)
   }
   phase(r,'lobby')
  }else if(action==='mode'){
   check(r.state==='lobby'&&host&&!r.practice)
   r.people=r.people.filter(x=>!x.bot);r.bots=[]
   r.mode=r.mode==='sketch'?'bluff':'sketch';phase(r,'lobby')
  }else if(action==='back'){
   check(host&&r.state==='finish'&&!r.practice);phase(r,'lobby');r.people.forEach(x=>{x.score=0;x.watching=false})
  }else if(r.mode==='sketch'){
   if(action==='start'){
    check(host&&['lobby','finish'].includes(r.state)&&r.people.length>=2)
    sketch.start(r)
   }else{
    if(['ink','undo','clear'].includes(action)&&epoch!==undefined){
     check(epoch===r.epoch&&cursor===r.ink.length,'Canvas changed. Refreshing drawing.')
    }
    sketch.action(r,p,action,value,norm)
   }
  }else if(action==='start'){
   check(host&&['lobby','finish'].includes(r.state)&&r.people.length>=3)
   r.deck=shuffle([...deck]);r.n=0;r.people.forEach(x=>x.score=0);round(r)
  }else if(action==='answer'){
   check(r.state==='write'&&!p.answer)
   check(norm(s)&&s.length<=70,'Use 1–70 characters including a letter or number.')
   check(![r.q[2],...r.people.map(x=>x.answer)].some(a=>norm(a)===norm(s)),'Already in the mix. Try another bluff.')
   p.answer=s
   if(r.people.every(x=>x.answer))advance(r)
  }else if(action==='vote'){
   check(r.state==='vote'&&!p.vote&&r.options.includes(s)&&p.answer!==s)
   p.vote=s;if(r.people.every(x=>x.vote))advance(r)
  }else if(action==='next'){check(host&&r.state==='reveal');advance(r)}
  else check(false)
 }
 const show=r.state==='reveal'
 return {code,token,host,difficulty:r.mode==='sketch'?r.difficulty||'normal':undefined,invite:r.state==='lobby'&&r.mode==='sketch'?live.invite(code):undefined,mode:r.mode,...(r.mode==='sketch'?sketch.view(r,p,cursor,epoch):{}),practice:!!r.practice,rev:r.rev,state:r.state,n:r.n,time:r.end?Math.ceil((r.end-Date.now())/1000):null,
 question:r.mode==='bluff'?r.q?.slice(0,2):undefined,me:p.name,answer:p.answer,vote:p.vote,
 options:r.state==='vote'?r.options:undefined,
 results:show?r.options.map(a=>({a,trueAnswer:a===r.q[2],by:r.people.find(x=>x.answer===a)?.name,voters:r.people.filter(x=>x.vote===a).map(x=>x.name)})):undefined,
 people:r.people.map(x=>({name:x.name,bot:!!x.bot,watching:!!x.watching,score:x.score,gain:x.gain,solved:r.state==='draw'&&!!x.solved,ready:!!(r.state==='write'?x.answer:r.state==='vote'?x.vote:false)}))}
}
setInterval(()=>{
 for(const [code,r] of rooms){
 const before=r.rev,head=r.people[0],count=r.people.length
 if(Date.now()-r.last>3600000){rooms.delete(code);continue}
 if(!r.practice&&r.mode==='sketch'&&r.state!=='lobby'){
  for(const p of [...r.people])if(!p.bot&&Date.now()-p.seen>60000){r.people=r.people.filter(x=>x!==p);sketch.leave(r,p)}
 }
 if(r.state==='lobby')r.people=r.people.filter(x=>x.bot||Date.now()-x.seen<90000)
 if(!promote(r)){rooms.delete(code);continue}
 if(Date.now()-r.people[0].seen>20000){
 const i=r.people.findIndex(x=>Date.now()-x.seen<5000)
 if(i>0)r.people.unshift(...r.people.splice(i,1))
 }
 if(r.end&&Date.now()>=r.end)advance(r)
 const guessed=r.mode==='sketch'&&sketch.tick(r,norm)
 if(guessed||before!==r.rev||head!==r.people[0]||count!==r.people.length)live.broadcast(r)
 }
},500).unref()
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 if(req.method==='GET'&&['/sketch-ui.js','/drawing.js'].includes(req.url)){res.setHeader('Content-Type','text/javascript; charset=utf-8');return res.end(fs.readFileSync(__dirname+req.url))}
 if(req.method==='GET'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(fs.readFileSync(__dirname+'/index.html'))}
 res.setHeader('Content-Type','application/json')
 try{
 check(req.headers['content-type']==='application/json')
 let body='';req.setEncoding('utf8')
 for await(const chunk of req){body+=chunk;check(body.length<4096)}
 const request=JSON.parse(body)
 const room=rooms.get(request.code)
 if(request.action==='watch'){
  check(room&&room.people.some(p=>p.token===request.token&&!p.bot),'Session expired.')
  return live.watch(room,request.token,res)
 }
 const result=play(request)
 res.end(JSON.stringify(result))
 if(room&&request.action!=='poll')live.broadcast(room,request)
 }catch(e){res.end(JSON.stringify({error:e.message}))}
})
if(require.main===module)server.listen(Number(process.env.PORT)||4176,'0.0.0.0',()=>console.log('SquadClash running on port',server.address().port))
module.exports=server
