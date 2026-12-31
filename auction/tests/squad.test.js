const assert=require('node:assert/strict')
const {summary,blocked,validate}=require('../server/squad')
const players=require('../shared/players.json')
const {arrange}=require('../server/catalogue')
async function test(){
 const {directory,matches,flags,stats,suggestion}=await import('../shared/directory.mjs')
 const {sets,ids}=arrange(players,'grouped')
 const room={queue:ids,settings:{sets},history:[],status:'RUNNING',progress:{pos:0}}
 const {rows,lots,byId}=directory(players,room)
 assert.equal(byId.size,338)
 assert.equal(stats(rows).Upcoming,337)
 assert.deepEqual(lots.slice(1,6).map(x=>x.p.id),ids.slice(1,6))
 for(const p of players){
  assert.ok(flags[p.country])
  const r=byId.get(p.id)
  assert.equal(r.p.role,p.role)
  assert(matches(r,{country:p.country,role:p.role,cap:p.status,search:p.name,set:r.category}))
  assert(!matches(r,{country:'missing'}))
 }
 assert.equal(stats(rows).Indian,players.filter(p=>p.country==='India').length)
 assert.equal(rows.filter(r=>matches(r,{set:'Marquee players'})).length,10)
 room.history=[{team:'winner'},{team:null}]
 room.progress.pos=2
 const updated=directory(players,room)
 assert.equal(stats(updated.rows).Sold,1)
 assert.equal(stats(updated.rows).Unsold,1)
 assert(matches(updated.byId.get(ids[2]),{state:'Current'}))
 for(const [n,f,valid] of [[17,0,false],[18,8,true],[25,8,true],[25,5,true],[25,0,true],[25,9,false],[26,0,false]]){
  const squad=summary(Array.from({length:n},(_,i)=>({country:i<f?'England':'India'})))
  assert.equal(squad.valid,valid)
  assert.equal(!!blocked({squad},{country:'England'}),f>=8||n>=25)
  assert.equal(!!blocked({squad},{country:'India'}),n>=25)
 }
 const xi=suggestion(players)
 validate(players,xi,assert)
 assert.throws(()=>validate(players,{...xi,ids:players.filter(p=>p.country!=='India').slice(0,11).map(p=>p.id)},assert),/overseas/)
 assert.throws(()=>validate(players,{...xi,keeper:'unknown'},assert))
 assert.throws(()=>validate(players,{...xi,captain:'unknown'},assert))
 console.log('PASS 338 players, flags, filters, status, queue, squad limits and XI')
}
test().catch(e=>{console.error(e);process.exitCode=1})
