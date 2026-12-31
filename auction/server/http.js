const fs=require('node:fs')
const path=require('node:path')
const db=process.env.DATABASE_URL?require('./store')(process.env.DATABASE_URL):null
const streams=new Map(),rates=new Map()
const shared=['awards.mjs','social.mjs','rules.mjs','form.mjs','profiles.mjs','records.mjs','directory.mjs','players.json']
const clients=[...shared,'capture.mjs','index.html','arena.css','ui.js','audio.mjs','hall.js','desk.js','scout.js','chat.js','three.module.js','three.core.js']
const venueFiles=[
 'advisor-styles.gz','advisor.gz','advisor.webp','afro01.webp','analyst-styles.gz',
 'analyst.gz','analyst.webp','bob02.webp','braid01.webp','coach-styles.gz',
 'coach.gz','coach.webp','delegate.js','director-styles.gz','director.gz',
 'director.webp','expert-styles.gz','expert.gz','expert.webp','eyebrow002.webp',
 'eyebrow005.webp','female_casualsuit01.webp','female_casualsuit02.webp','female_elegantsuit01.webp','low-poly.webp',
 'male_casualsuit01.webp','male_casualsuit02.webp','male_casualsuit03.webp','male_casualsuit04.webp','male_casualsuit05.webp',
 'male_casualsuit06.webp','male_elegantsuit01.webp','manager-styles.gz','manager.gz','manager.webp',
 'owner-styles.gz','owner.gz','owner.webp','partner-styles.gz','partner.gz',
 'partner.webp','ponytail01.webp','scout-styles.gz','scout.gz','scout.webp',
 'selector-styles.gz','selector.gz','selector.webp','shoes04.webp','short01.webp',
 'short02.webp','short03.webp','short04.webp','venue.js','rounded.js'
]
const actions=['addBot','listen','talk','observe','scout','logo','inviteSeat','requestSeat','seatStatus','approveSeat','cancelSeat','create','join','ready','state','watch','start','bid','pass','xi','targets','replay','bookmark','chat','pause','resume','end','cancel','market','transfer']
function limited(key,max,ms){
 const now=Date.now()
 let b=rates.get(key)
 if(!b||now>=b.end){b={count:0,end:now+ms};rates.set(key,b)}
 return ++b.count>max
}
function notify(code,result){
 if(result.event||result.newMessage)for(const res of streams.get(code)||[]){
  if(!res.writableNeedDrain)res.write(JSON.stringify({version:result.version,chatId:result.chat?.at(-1)?.id})+'\n')
 }
}
let ticking=false
async function tick(){
 if(!db||ticking)return
 ticking=true
 try{
  const {rows}=await db.pool.query(`SELECT code FROM aa_rooms r JOIN aa_members m ON m.room=r.id AND m.id=r.host
   WHERE status='RUNNING' AND least(due,(progress->>'botAt')::bigint,case when (settings->>'autopause')::boolean then seen+30000 else due end)
    <=extract(epoch from clock_timestamp())*1000`)
  for(const {code} of rows)notify(code,await db.run(code,null,'tick'))
 }catch(e){console.error('Auction scheduler',e.code)}
 finally{ticking=false}
}
if(db)setInterval(tick,500).unref()
setInterval(()=>{for(const [k,b] of rates)if(b.end<Date.now())rates.delete(k)},60000).unref()
module.exports=async function handle(req,res){
 const send=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(body))}
 try{
  const url=req.url.split('?')[0]
  if(req.method==='GET'){
   const name=/^\/auction(?:\/[A-F0-9]{18})?\/?$/i.test(url)?'index.html':url.slice('/auction/'.length)
   if(/^portraits\/ipl27-[1-9][0-9]{0,2}\.(webp|jpg)$/.test(name)){
    const image=await fs.promises.readFile(path.join(__dirname,'..',name)).catch(e=>{
     if(e.code!=='ENOENT')throw e
    })
    if(!image)return send(404,{error:'Unknown portrait'})
    res.writeHead(200,{'Content-Type':name.endsWith('.jpg')?'image/jpeg':'image/webp','Cache-Control':'public, max-age=86400'})
    return res.end(image)
   }
   if(name.startsWith('prototype/')&&venueFiles.includes(name.slice(10))){
    const asset=name.slice(10)
    const file=asset==='rounded.js'?path.resolve(path.dirname(require.resolve('three')),'../examples/jsm/geometries/RoundedBoxGeometry.js'):path.join(__dirname,'..',name)
    const data=await fs.promises.readFile(file)
    const type=asset.endsWith('.js')?'text/javascript':asset.endsWith('.webp')?'image/webp':'application/gzip'
    res.writeHead(200,{'Content-Type':type,'Cache-Control':asset.endsWith('.js')?'no-cache':'public, max-age=3600'})
    return res.end(data)
   }
   if(!clients.includes(name))return send(404,{error:'Unknown page'})
   // Older saved rooms still reference the original public catalogue in PostgreSQL.
   if(req.url==='/auction/players.json?catalogue=ipl26'&&db){
    const {rows}=await db.pool.query("SELECT profile FROM aa_players WHERE id ~ '^ipl26-[0-9]+$' ORDER BY (profile->>'seq')::int")
    return send(200,rows.map(row=>row.profile))
   }
   if(name.startsWith('three.'))res.setHeader('Cache-Control','private, max-age=3600')
   const dir=name.startsWith('three.')?path.dirname(require.resolve('three')):
    path.join(__dirname,'..',shared.includes(name)?'shared':'client')
   const file=await fs.promises.readFile(path.join(dir,name))
   res.setHeader('Content-Type',({'html':'text/html','css':'text/css','js':'text/javascript','json':'application/json'})[name.split('.').pop().replace('mjs','js')]+'; charset=utf-8')
   return res.end(file)
  }
  if(url!=='/auction/api'||req.method!=='POST'||req.headers['content-type']!=='application/json')return send(400,{error:'Invalid request'})
  if(!db)return send(503,{error:'Auction Arena needs a configured PostgreSQL database.'})
  let raw=''
  req.setEncoding('utf8')
  for await(const chunk of req){raw+=chunk;if(raw.length>16000)return send(413,{error:'Request too large'})}
  const {code='',action,value={},token=''}=JSON.parse(raw)||{}
  if(!actions.includes(action)||typeof code!=='string'||typeof token!=='string'||!value||typeof value!=='object')return send(400,{error:'Invalid action'})
  const ip=req.socket.remoteAddress
  if(limited(ip,300,1000)||(['create','requestSeat'].includes(action)&&limited(ip+'create',30,60000))||
   (action==='chat'&&limited('chat:'+token,5,5000))||
   (['bid','pass','bookmark'].includes(action)&&limited(token,6,1000)))return send(429,{error:'Slow down and retry'})
  if(action==='observe')return await require('./social').observe(db,code,send)
  if(['listen','talk'].includes(action)){
   if(limited('voice:'+token,10,1000))return send(429,{error:'Voice rate limit'})
   return await require('./social').voice(db,code,token,action,value,res,send)
  }
  const result=await db.run(code,token,action==='watch'?'state':action,value)
  notify(code,result)
  if(action!=='watch')return send(200,result)
  if(streams.get(code)?.size>=40)return send(429,{error:'Too many live streams'})
  if(!streams.has(code))streams.set(code,new Set())
  const listeners=streams.get(code)
  listeners.add(res)
  res.writeHead(200,{'Content-Type':'application/x-ndjson','X-Accel-Buffering':'no'})
  res.write(JSON.stringify({version:result.version})+'\n')
  const timer=setInterval(()=>res.write('{}\n'),12000)
  res.on('close',()=>{clearInterval(timer);listeners.delete(res);if(!listeners.size)streams.delete(code)})
 }catch(e){
  if(!e.public)console.error('Auction API',e.code||e.name)
  send(e.public?409:500,{error:e.public?e.message:'Auction unavailable. Check database or retry.'})
 }
}
