const assert=require('node:assert/strict')
const {fork}=require('node:child_process')
const {once}=require('node:events')
const {randomUUID}=require('node:crypto')
const url=process.env.AUCTION_TEST_URL
assert(url&&['127.0.0.1','localhost'].includes(new URL(url).hostname),'Provide a separate local AUCTION_TEST_URL')
const db=require('./store')(url)
const fixtures=[1,2,3].map(seq=>({seq,id:'test-'+seq,base:200,role:'BATTER'}))
let child,base
async function boot(){
 child=fork(require.resolve('../server'),[],{silent:true,env:{...process.env,PORT:'46218',DATABASE_URL:url}})
 child.stderr.pipe(process.stderr)
 await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Server exited')})])
 base='http://127.0.0.1:46218/auction/api'
}
async function stop(){
 if(child&&child.exitCode===null&&!child.killed){const done=once(child,'exit');child.kill();await done}
}
async function api({code,token},action='state',value={}){
 const r=await fetch(base,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,code,token,value})})
 const x=await r.json()
 if(x.error||x.rejected)throw Error(x.error||x.rejected)
 return x
}
const opts={ids:fixtures.map(p=>p.id),title:'Test league',name:'Reds',color:'#ee3322',budget:10000,step:50,seconds:45,capacity:2}
const rooms=[]
async function create(){
 const x=await api({},'create',opts)
 rooms.push(x.id)
 return x
}
async function test(){
 await db.install(fixtures)
 await boot()
 const a=await create(),b=await api(a,'join',{name:'Blues',color:'#0055ee'})
 const other=await create()
 await assert.rejects(api({...a,token:b.token+'x'}))
 await assert.rejects(api({...other,token:a.token}))
 await assert.rejects(api(b,'start'))
 await api(a,'ready',{ready:true});await api(b,'ready',{ready:true})
 const start=await api(a,'start')
 assert.ok(start.teams.every(t=>t.purse===10000&&!t.secret&&!t.objective))
 await assert.rejects(api(b,'pause'))
 await stop();await boot()
 const recovered=await api(b)
 assert.equal(recovered.status,'RUNNING')
 assert.equal(recovered.due,start.due)
 assert.deepEqual(recovered.player,start.player)
 assert.equal(recovered.me,b.me)
 const paused=await api(a,'pause')
 await db.pool.query('UPDATE aa_members SET seen=seen-3600000 WHERE room=$1',[a.id])
 await stop();await boot()
 assert.equal((await api(a)).progress.left,paused.progress.left)
 await assert.rejects(api(a,'transfer',{id:b.me}))
 assert.equal((await api(b)).progress.left,paused.progress.left)
 await api(a,'transfer',{id:b.me})
 await assert.rejects(api(a,'resume'))
 const resumed=await api(b,'resume')
 assert.equal(resumed.due-resumed.now,paused.progress.left)
 assert.equal((await api(other)).status,'LOBBY')
 await gameplay(a,b,resumed)
 await limits()
 console.log('PASS persistent identities, isolated rooms, host transfer, running and paused Node restarts')
}
test().finally(async()=>{
 await stop()
 await db.pool.query('DELETE FROM aa_rooms WHERE id=ANY($1)',[rooms])
 await db.pool.query('DELETE FROM aa_players WHERE id=ANY($1)',[opts.ids])
 await db.pool.end()
}).catch(e=>{console.error(e);process.exitCode=1})

async function gameplay(a,b,state){
 const offer=(s,amount)=>({pos:s.progress.pos,version:s.version,amount,request:randomUUID()})
 const expire=async()=>{
  await db.pool.query("UPDATE aa_rooms SET due=1 WHERE id=$1",[a.id])
  return api(b)
 }
 await assert.rejects(api(b,'bid',offer(state,1)))
 const one=offer(state,200),two=offer(state,200)
 const race=await Promise.allSettled([api(a,'bid',one),api(b,'bid',two)])
 assert.equal(race.filter(x=>x.status==='fulfilled').length,1)
 const first=await api(a)
 assert.deepEqual(first.bids,(await api(b)).bids)
 assert.equal(first.bids.length,1)
 const [leader,other]=first.progress.leader===a.me?[a,b]:[b,a]
 await assert.rejects(api(leader,'bid',offer(first,250)))
 const second=offer(first,250)
 await api(other,'bid',second)
 await assert.rejects(api(other,'bid',second))
 const hold=await api(b,'pause')
 await assert.rejects(api(leader,'bid',offer(hold,300)))
 const beforeSale=await api(b,'resume')
 assert.equal(beforeSale.progress.amount,250)
 const sold=await expire()
 assert.equal(sold.history.length,1)
 assert.equal(sold.history[0].team,other.me)
 assert.equal(sold.teams.find(t=>t.id===other.me).purse,9750)
 await assert.rejects(api(leader,'bid',offer(sold,300)))
 const next=await expire()
 const ongoing=await api(a,'bid',offer(next,200))
 await stop();await boot()
 const restored=await api(b)
 for(const k of ['history','bids','teams','due','progress','player'])assert.deepEqual(restored[k],ongoing[k])
 await assert.rejects(api(b,'bid',{...offer(restored,250),request:second.request}))
 await expire();await expire()
 const unsold=await expire()
 assert.equal(unsold.history[2].result,'UNSOLD')
 assert.equal((await expire()).status,'COMPLETED')
 assert.equal((await api(a)).history.length,3)
 console.log('PASS concurrent bids, deadline, binding sales, budgets, active bid and purchase recovery, unsold and completion')
}

async function limits(){
 const a=await api({},'create',{...opts,budget:500,step:500,market:true,reset:false})
 rooms.push(a.id)
 const b=await api(a,'join',{name:'Gold',color:'#cc9900'})
 for(const t of [a,b])await api(t,'ready',{ready:true})
 const start=await api(a,'start')
 const bid=(s,amount)=>({request:randomUUID(),version:s.version,amount,pos:s.progress.pos})
 const lead=await api(b,'bid',bid(start,200))
 assert.equal(lead.due,start.due)
 await assert.rejects(api(a,'bid',bid(lead,700)),/Insufficient/)
 const crash=await api(a,'market')
 assert.equal(crash.progress.step,250)
 await db.pool.query('UPDATE aa_members SET seen=seen-32000 WHERE room=$1 AND id=$2',[a.id,a.me])
 const hold=await api(b)
 assert.equal(hold.status,'PAUSED')
 assert.equal(hold.progress.amount,200)
 const resumed=await api(a,'resume')
 await db.pool.query('UPDATE aa_rooms SET due=1 WHERE id=$1',[a.id])
 await assert.rejects(api(a,'bid',bid(resumed,450)))
 const sold=await api(a)
 assert.equal(sold.history[0].amount,200)
 assert.equal(sold.history[0].team,b.me)
 assert.equal(sold.teams[1].purse,300)
 console.log('PASS overspend, fixed countdown, crash step, host auto-pause and late bid refusal')
}
