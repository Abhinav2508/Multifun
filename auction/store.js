const squad=require('./squad')
const {Pool}=require('pg')
const {randomUUID,randomBytes,createHash,randomInt}=require('node:crypto')
const catalogue=require('./catalogue')
const engine=require('./engine')
const fs=require('node:fs')
const hash=s=>createHash('sha256').update(s).digest('hex')
const guard=(ok,msg='Action unavailable')=>{if(!ok)throw Object.assign(Error(msg),{public:true})}
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
// Store only a shape and a short mark. Never accept image URLs or HTML.
function logo(x=''){
 guard(typeof x==='string'&&(x===''||/^(shield|round|hex):([A-Z0-9]{1,3}|[♛★♞⚡◆☀⚔])$/u.test(x)),'Choose a valid logo')
 return x
}
function label(x){
 guard(typeof x==='string'&&/^[\p{L}\p{M}\p{N} ._-]{2,32}$/u.test(x.trim())&&/[\p{L}\p{N}]/u.test(x),'Use 2–32 letters, spaces or numbers')
 return x.trim().replace(/ +/g,' ')
}
function settings(v){
 guard(integer(v.capacity,2,10)&&integer(v.budget,500,50000)&&integer(v.seconds,5,180)&&integer(v.step,1,500),'Check auction settings')
 guard(v.format===undefined||['grouped','official'].includes(v.format),'Unknown catalogue')
 return {ipl:true,format:v.format,secondChance:v.secondChance===true,capacity:v.capacity,budget:v.budget,seconds:v.seconds,step:v.step,reset:v.reset!==false,
  autopause:v.autopause!==false,mystery:v.mystery===true,market:v.market===true}
}
function store(url){
 const pool=new Pool({connectionString:url,max:8,connectionTimeoutMillis:5000,allowExitOnIdle:true})
 pool.on('error',e=>console.error('Auction connection',e.code))
 async function install(players){
  const c=await pool.connect()
  try{
   await c.query(fs.readFileSync(__dirname+'/schema.sql','utf8'))
   await c.query('INSERT INTO aa_players SELECT p->>\'id\',p FROM jsonb_array_elements($1::jsonb) p ON CONFLICT DO NOTHING',[JSON.stringify(players)])
  }finally{c.release()}
 }
 async function transaction(fn){
  const c=await pool.connect()
  try{
   await c.query('BEGIN')
   const q=async(sql,...params)=>(await c.query(sql,params)).rows
   const result=await fn(q)
   await c.query('COMMIT')
   return result
  }catch(e){
   await c.query('ROLLBACK')
   if(e.code==='23505')guard(false,'Duplicate team or request')
   throw e
  }finally{c.release()}
 }
 async function run(code,token,a,v={}){
  return transaction(async q=>{
   const creating=a==='create',joining=creating||a==='join'
   const id=randomUUID()
   if(creating){
    code=randomBytes(9).toString('hex').toUpperCase()
    const cfg=settings(v)
    guard(Array.isArray(v.ids)&&integer(v.ids.length,1,require('./players.json').length)&&new Set(v.ids).size===v.ids.length,'Choose a valid player pool')
    guard(!v.ids.some(id=>String(id).startsWith('ipl26-')),'Refresh to load the current catalogue')
    const players=await q("SELECT profile FROM aa_players WHERE id=ANY($1) ORDER BY (profile->>'seq')::int",v.ids)
    guard(players.length===v.ids.length,'Unknown player')
    const order=catalogue.arrange(players.map(x=>x.profile),cfg.format)
    cfg.sets=order.sets
    const room=randomUUID()
    await q("INSERT INTO aa_rooms(id,code,title,host,status,settings,progress) VALUES($1,$2,$3,$4,'LOBBY',$5,$6)",room,code,label(v.title),id,cfg,{pos:0,total:players.length})
    await q('INSERT INTO aa_lots(room,pos,player) SELECT $1,n-1,x FROM unnest($2::text[]) WITH ORDINALITY AS t(x,n)',room,order.ids)
   }
   // All membership, timer and bid updates share one lock and database clock.
   const [r]=await q('SELECT * FROM aa_rooms WHERE code=$1 FOR UPDATE',code)
   guard(r,'Room not found')
   const [{ms}]=await q('SELECT floor(extract(epoch from clock_timestamp())*1000)::float8 ms')
   const room=r.id,g=r.progress,cfg=r.settings
   const teams=await q('SELECT t.*,m.ready,m.seen,m.watchlist,m.plan,m.secret,m.objective FROM aa_teams t JOIN aa_members m USING(room,id) WHERE room=$1 ORDER BY number',room)
   // New seats and invitations share the room lock with bidding and settlement.
   function identity(value){
    const name=label(value.name)
    guard(typeof value.color==='string'&&/^#[a-fA-F0-9]{6}$/.test(value.color),'Choose a team color')
    guard(!teams.some(t=>t.name.toLowerCase()===name.toLowerCase()),'Duplicate team or request')
    return {name,color:value.color,logo:logo(value.logo)}
   }
   async function seat({name,color,secret,logo:mark},purse,ready){
    const member={room,id,number:teams.length+1,name,color,purse,ready,seen:ms,secret,
     objective:['balance','save','allround','india'][randomInt(4)],players:[],squad:squad.summary([])}
    await q('INSERT INTO aa_members(room,id,secret,seen,objective,ready) VALUES($1,$2,$3,$4,$5,$6)',room,id,secret,ms,member.objective,ready)
    await q('INSERT INTO aa_teams VALUES($1,$2,$3,$4,$5,$6)',room,id,member.number,name,color,purse)
    if(mark)(cfg.logos??={})[id]=mark
    teams.push(member)
   }
   if(joining){
    guard(r.status==='LOBBY'&&teams.length<cfg.capacity,'Lobby closed or full')
    token=randomBytes(32).toString('hex')
    await seat({...identity(v),secret:hash(token)},cfg.budget,false)
   }
   const invite=cfg.invite
   if(a==='requestSeat'){
    guard(r.status==='PAUSED'&&teams.length<10&&invite&&invite.id===v.invite&&!invite.pending,'Invitation closed or already claimed')
    const secret=randomBytes(32).toString('hex')
    invite.pending={...identity(v),secret:hash(secret)}
    r.version++
    await q('UPDATE aa_rooms SET settings=$2,version=$3,saved=clock_timestamp() WHERE id=$1',room,cfg,r.version)
    await q('INSERT INTO aa_events(room,version,kind,details) VALUES($1,$2,$3,$4)',room,r.version,a,{status:r.status})
    return {event:a,version:r.version,pending:true,token:secret}
   }
   const me=teams.find(t=>t.secret===hash(token||''))
   if(a==='seatStatus'){
    if(!me)return {pending:!!invite?.pending&&invite.pending.secret===hash(token)}
    a='state';v={}
   }
   if(a!=='tick')guard(me,'Invalid team recovery key')
   // Chat uses a separate sequence so conversation cannot invalidate an offer.
   if(a==='chat'){
    guard(r.status!=='CANCELLED','Room cancelled')
    guard(typeof v.text==='string'&&v.text.trim()&&v.text.length<=240&&!/[\x00-\x1f\x7f]/.test(v.text),'Enter 1-240 characters on one line')
    const last=r.chat.findLast(m=>m.team===me.id)
    guard(!last||ms-last.at>=700,'Please wait before sending again')
    const message={id:(r.chat.at(-1)?.id||0)+1,team:me.id,text:v.text.trim(),at:ms}
    const chat=[...r.chat.slice(-49),message]
    await q('UPDATE aa_rooms SET chat=$2 WHERE id=$1',room,JSON.stringify(chat))
    return {newMessage:true,chat,version:r.version}
   }
   const host=teams.find(t=>t.id===r.host)
   let event=joining?a:null
   if(r.status==='RUNNING'&&cfg.autopause&&ms-host.seen>=30000&&Number(r.due)>Number(host.seen)+30000){
    g.left=Number(r.due)-Number(host.seen)-30000
    r.status='PAUSED';r.due=null;event='host-away'
   }
   if(me&&ms-me.seen>=3000){
    me.seen=ms
    await q('UPDATE aa_members SET seen=$3 WHERE room=$1 AND id=$2',room,me.id,ms)
   }
   const ctx={q,r,g,teams,me,ms,cfg,guard}
   if(a!=='state'||v.version!==r.version||event||r.status==='RUNNING'&&ms>=Number(r.due))await squad.load(ctx)
   if(!cfg.sets){
    const old=await q('SELECT profile FROM aa_lots JOIN aa_players ON player=id WHERE room=$1 ORDER BY pos',room)
    cfg.sets=catalogue.arrange(old.map(x=>x.profile)).sets
   }
   let rejected
   if(!event&&r.status==='RUNNING'&&ms>=Number(r.due))event=await engine.expire(ctx)
   if(event&&!joining&&!['state','tick'].includes(a))rejected='Auction changed. Check the latest lot.'
   if(!event&&!['state','tick'].includes(a)){
    if(a==='xi'||a==='targets'){
     const plan=me.plan
     if(a==='xi')plan.xi=squad.validate(me.players,v,guard)
     else{
      const keys=['BATTER','BOWLER','WICKETKEEPER','ALL-ROUNDER','FA','SP']
      guard(keys.every(k=>integer(v[k],0,25)),'Targets must be 0 to 25')
      plan.targets=Object.fromEntries(keys.map(k=>[k,v[k]]))
     }
     await q('UPDATE aa_members SET plan=$3 WHERE room=$1 AND id=$2',room,me.id,plan)
     return {privatePlan:plan}
    }else if(a==='bookmark'){
     guard(typeof v.player==='string'&&typeof v.add==='boolean')
     const [lot]=await q('SELECT pos FROM aa_lots WHERE room=$1 AND player=$2 LIMIT 1',room,v.player)
     guard(lot,'Player outside this auction')
     const list=new Set(me.watchlist)
     if(v.add)list.add(v.player)
     else list.delete(v.player)
     me.watchlist=[...list]
     await q('UPDATE aa_members SET watchlist=$3 WHERE room=$1 AND id=$2',room,me.id,me.watchlist)
     // Private changes never invalidate a public bid version or enter the event log.
     return {privateList:me.watchlist}
    }else if(a==='logo'){
     guard(r.status==='LOBBY'||r.status==='PAUSED','Edit your logo in the lobby or while paused')
     const mark=logo(v.logo)
     if(mark)(cfg.logos??={})[me.id]=mark
     else if(cfg.logos)delete cfg.logos[me.id]
    }else if(a==='ready'){
     guard(r.status==='LOBBY'&&typeof v.ready==='boolean')
     me.ready=v.ready
     await q('UPDATE aa_members SET ready=$3 WHERE room=$1 AND id=$2',room,me.id,v.ready)
    }else if(a==='bid'){
     await engine.bid(ctx,v)
     await engine.settleIfDone(ctx)
    }else if(a==='pass'){
     await engine.pass(ctx,v)
    }else{
     guard(host===me,'Host only')
     if(a==='inviteSeat'){
      guard(r.status==='PAUSED'&&teams.length<10&&!invite,'Pause first, or close the existing invite')
      const average=Math.floor(teams.reduce((sum,t)=>sum+t.purse,0)/teams.length)
      const purse=v.mode==='full'?cfg.budget:v.mode==='average'?average:v.mode==='custom'?v.purse:null
      guard(integer(purse,1,cfg.budget),'Choose a positive purse up to the original budget')
      cfg.invite={id:randomUUID(),purse}
     }else if(a==='approveSeat'||a==='cancelSeat'){
      guard(r.status==='PAUSED'&&invite&&invite.id===v.invite,'Invitation changed')
      if(a==='approveSeat'){
       guard(teams.length<10&&invite.pending,'Waiting for a team')
       await seat(invite.pending,invite.purse,true)
       cfg.capacity=teams.length
       cfg.startingBudgets={...cfg.startingBudgets,[id]:invite.purse}
      }
      delete cfg.invite
     }else if(a==='replay'){
      guard(r.status==='COMPLETED'&&cfg.secondChance&&!g.replay&&g.pos+1===g.total&&['SOLD','UNSOLD'].includes(g.phase),'Replay unavailable')
      await catalogue.appendUnsold(ctx)
      guard(g.replay,'No unsold players')
      r.status='RUNNING';delete g.left
      await engine.expire(ctx)
     }else if(a==='transfer'){
      guard(['LOBBY','PAUSED'].includes(r.status)&&teams.some(t=>t.id===v.id&&ms-t.seen<30000))
      r.host=v.id
     }else if(a==='start'){
      guard(r.status==='LOBBY'&&teams.length===cfg.capacity&&teams.every(t=>t.ready&&ms-t.seen<30000),'Waiting for every team to be ready')
      r.status='RUNNING';await engine.open(ctx)
     }else if(a==='pause'){
      guard(r.status==='RUNNING');g.left=Number(r.due)-ms;r.due=null;r.status='PAUSED'
     }else if(a==='resume'){
      guard(!invite,'Approve or cancel the invitation before resuming')
      guard(r.status==='PAUSED');r.due=ms+g.left;delete g.left;r.status='RUNNING'
     }else if(a==='cancel'){
      guard(r.status==='LOBBY');r.status='CANCELLED'
     }else if(a==='end'||a==='market'){
      guard(['RUNNING','PAUSED'].includes(r.status))
      await engine.control(ctx,a)
     }else guard(false)
    }
    event=a
   }
   if(event){
    if(invite&&(r.status!=='PAUSED'||a==='transfer'))delete cfg.invite
    if(invite!==cfg.invite||a==='logo'||(joining&&cfg.logos?.[id]))await q('UPDATE aa_rooms SET settings=$2 WHERE id=$1',room,cfg)
    r.version++
    await q('UPDATE aa_rooms SET version=$2,status=$3,due=$4,host=$5,progress=$6,saved=clock_timestamp() WHERE id=$1',room,r.version,r.status,r.due,r.host,g)
    await q('INSERT INTO aa_events(room,version,kind,actor,details) VALUES($1,$2,$3,$4,$5)',room,r.version,event,me?.id,{...g,host:r.host,status:r.status})
   }
   if(a==='tick')return {event,version:r.version}
   if(a==='state'&&!event&&v.version===r.version)return {heartbeat:true,plan:me.plan,chat:v.chatId===(r.chat.at(-1)?.id||0)?undefined:r.chat,watchlist:me.watchlist,version:r.version,now:ms,online:teams.filter(t=>ms-t.seen<30000).map(t=>t.id)}
   const data=await require('./snapshot')(ctx,joining?0:v.from)
   return {...data,event,rejected,token:joining?token:undefined}
  })
 }
 return {run,install,pool}
}
module.exports=store
