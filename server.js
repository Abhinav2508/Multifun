const http=require('node:http'), {randomUUID,randomInt}=require('node:crypto')
const fs=require('node:fs')
const sketch=require('./sketch/sketch')
const {levels}=require('./sketch/bot')

const live=require('./shared/live')
const rooms=new Map()
const bluff=require('./bluff/bluff')
function check(ok,msg='That action is no longer available.'){if(!ok)throw Error(msg)}
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]/gu,'')
function phase(r,state,seconds=0){
 r.state=state;r.rev=randomUUID();r.end=seconds?Date.now()+seconds*1000:0
}
function advance(r){
 if(r.mode==='sketch')return sketch.advance(r)
 bluff.advance(r,phase)
}
function remove(r,p){
 r.people=r.people.filter(x=>x!==p)
 if(!promote(r)||r.practice)rooms.delete(r.code)
 else if(r.mode==='sketch')sketch.leave(r,p)
 else bluff.leave(r,phase)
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
  const watching=r.mode==='sketch'?['choose','draw','show'].includes(r.state):['write','vote','reveal'].includes(r.state)
  check(r.state==='lobby'||watching,'Match underway. Join in the next lobby.')
  check(r.people.length<12,'Room full.')
  check(!r.people.some(p=>norm(p.name)===norm(s))&&!(watching&&r.mode==='bluff'&&r.participants.some(p=>norm(p.name)===norm(s))),'Name taken.')
  token=randomUUID();r.people.push({name:s,token,score:0,watching})
  if(action==='solo'){r.mode='sketch';addBot(r)}
  if(action==='practice'){
   r.practice=true
   for(const name of ['Pixel','Nova','Echo'].filter(name=>norm(name)!==norm(s)).slice(0,r.mode==='sketch'?1:2)){
    r.people.push({name,bot:true,token:randomUUID(),score:0})
   }
   if(r.mode==='sketch')sketch.start(r)
   else bluff.start(r,phase)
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
   remove(r,p)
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
   check(host&&r.state==='finish'&&!r.practice);phase(r,'lobby');r.people.forEach(x=>{x.score=0;x.watching=false;if(r.mode==='bluff')bluff.reset(x)})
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
  }else bluff.action(r,p,host,action,value,phase)
 }
 const isSketch=r.mode==='sketch'
 return {
  code,token,me:p.name,host,mode:r.mode,practice:!!r.practice,
  difficulty:isSketch?r.difficulty||'normal':undefined,
  invite:isSketch&&r.state==='lobby'?live.invite(code):undefined,
  ...(isSketch?sketch.view(r,p,cursor,epoch):bluff.view(r,p)),
  rev:r.rev,state:r.state,n:r.n,time:r.end?Math.ceil((r.end-Date.now())/1000):null,
  people:r.people.map(x=>({
   name:x.name,bot:!!x.bot,watching:!!x.watching,score:x.score,gain:x.gain,
   solved:r.state==='draw'&&!!x.solved,ready:!!(r.state==='write'?x.answer:r.state==='vote'?x.vote:false),
   ...(!isSketch?{
    correct:x.correct||0,bluffs:x.bluffs||0,fooled:x.fooled||0,
    breakdown:r.state==='reveal'?x.breakdown:undefined,away:!x.bot&&Date.now()-x.seen>12000
   }:{})
  }))
 }
}
setInterval(()=>{
 for(const [code,r] of rooms){
 const before=r.rev,head=r.people[0],count=r.people.length
 if(Date.now()-r.last>3600000){rooms.delete(code);continue}
 if(!r.practice&&r.mode==='sketch'&&r.state!=='lobby'){
  for(const p of [...r.people])if(!p.bot&&Date.now()-p.seen>60000){r.people=r.people.filter(x=>x!==p);sketch.leave(r,p)}
 }
 if(!r.practice&&r.mode==='bluff'&&r.state!=='lobby'){
  for(const p of [...r.people])if(Date.now()-p.seen>60000)remove(r,p)
 }
 if(r.state==='lobby')r.people=r.people.filter(x=>x.bot||Date.now()-x.seen<90000)
 if(!promote(r)){rooms.delete(code);continue}
 if(Date.now()-r.people[0].seen>20000){
 const i=r.people.findIndex(x=>(r.mode==='sketch'||!x.watching)&&Date.now()-x.seen<5000)
 if(i>0)r.people.unshift(...r.people.splice(i,1))
 }
 if(r.end&&Date.now()>=r.end)advance(r)
 const guessed=r.mode==='sketch'&&sketch.tick(r,norm)
 if(guessed||before!==r.rev||head!==r.people[0]||count!==r.people.length)live.broadcast(r)
 }
},500).unref()
const arena=require('./auction/server/http')
// Keep published URLs stable and expose only the browser files.
const siteFiles=new Map()
for(const [folder,files] of Object.entries({
 site:['site.css','hub.js','game-route.js','mark.svg','sketch.svg','bluff.svg','arena.svg'],
 sketch:['sketch-ui.js','drawing.js'],
 bluff:['bluff-ui.js','bluff.css']
})){
 for(const file of files)siteFiles.set('/'+file,__dirname+'/'+folder+'/'+file)
}
const mime={css:'text/css',js:'text/javascript',svg:'image/svg+xml'}
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 if(/^\/auction(?:[/?]|$)/.test(req.url))return arena(req,res)
 if(req.method==='GET'){
  const path=req.url.split('?')[0]
  const code=path.match(/^\/room\/([a-z0-9]{6})$/i)?.[1].toUpperCase()
  if(code){
   res.writeHead(302,{Location:'/'+(rooms.get(code)?.mode||'sketch')+'#'+code})
   return res.end()
  }
  if(siteFiles.has(path)){
   res.setHeader('Content-Type',mime[path.split('.').pop()]+'; charset=utf-8')
   return res.end(fs.readFileSync(siteFiles.get(path)))
  }
  res.setHeader('Content-Type','text/html; charset=utf-8')
  const game=/^\/(sketch|bluff)\/?$/.test(path)
  return res.end(fs.readFileSync(__dirname+'/site'+(game?'/index.html':'/hub.html')))
 }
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
