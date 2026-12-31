// Accelerate the database clock by moving each deadline into the past.
// Run only against a disposable local database without a separate scheduler.
const assert=require('node:assert/strict')
const players=require('../shared/players.json')
const url=process.env.AUCTION_TEST_URL
assert(url&&['localhost','127.0.0.1'].includes(new URL(url).hostname))
const db=require('../server/store')(url)
async function season(){
 await db.install(players)
 const cfg={capacity:10,ids:players.map(p=>p.id),title:'Season test',name:'Team 1',
  color:'#9977ff',budget:10000,seconds:50,step:50,mystery:true,autopause:false}
 const a=await db.run('',null,'create',cfg)
 const run=(t,action='state',v)=>db.run(a.code,t.token,action,v)
 async function expire(){
  await db.pool.query('UPDATE aa_rooms SET due=1 WHERE id=$1',[a.id])
  await db.run(a.code,null,'tick')
 }
 try{
  const teams=[a]
  for(let i=2;i<=10;i++)teams.push(await db.run(a.code,null,'join',{name:'Team '+i,color:'#99aaff'}))
  await assert.rejects(db.run(a.code,null,'join',{name:'Extra',color:'#22bbbb'}))
  await Promise.all(teams.map(t=>run(t,'ready',{ready:true})))
  const start=await run(a,'start')
  const race=await Promise.allSettled(teams.map(t=>run(t,'bid',{pos:0,version:start.version,request:crypto.randomUUID(),amount:players[0].base})))
  assert.equal(race.filter(r=>r.status==='fulfilled').length,1)
  const views=await Promise.all(teams.map(t=>run(t)))
  for(const state of views)assert.deepEqual(state.bids,views[0].bids)
  for(let pos=0;pos<338;pos++){
   if(pos%5===4){
    const hidden=await run(a,'state',{from:pos})
    assert.equal(hidden.progress.phase,'MYSTERY')
    assert.equal(hidden.player,null)
    await expire()
   }
   await expire()
   const settled=await run(a,'state',{from:pos})
   assert.equal(settled.history.length,1)
   assert.equal(settled.history[0].profile.id,players[pos].id)
   assert.equal(settled.history[0].result,pos?'UNSOLD':'SOLD')
   await expire()
  }
  const final=await run(teams[9])
  assert.equal(final.status,'COMPLETED')
  assert.equal(final.history.length,338)
  assert.equal(final.teams.reduce((sum,t)=>sum+t.purse,0),100000-players[0].base)
  console.log('PASS 10-team race, 338 ordered lots, mystery reveals, incremental history and final recovery')
 }finally{await db.pool.query('DELETE FROM aa_rooms WHERE id=$1',[a.id])}
}
season().finally(()=>db.pool.end()).catch(e=>{console.error(e);process.exitCode=1})
