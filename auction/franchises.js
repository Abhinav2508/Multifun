const {randomUUID,randomInt}=require('node:crypto')
const engine=require('./engine')
const squad=require('./squad')
const names=['Comets','Titans','Royals','Falcons','Knights','Mavericks','Strikers','Tigers','Blazers']
const colors=['#c13264','#276eaf','#974cca','#27765b','#b85920','#32768a','#a43848','#7946b6','#99581b']
function bots(count){
 return Array.from({length:count},(_,i)=>({name:'CPU '+names[i],color:colors[i]}))
}
// Snake draft by role. Every team retains 11 Indians, including one keeper.
function draft(pool,n){
 const picks=[]
 for(const [role,count] of [['WICKETKEEPER',1],['BATTER',3],['ALL-ROUNDER',2],['BOWLER',5]]){
  const candidates=pool.filter(p=>p.role===role&&p.country==='India').sort((a,b)=>b.base-a.base||a.seq-b.seq)
  if(candidates.length<count*n)return []
  picks.push(...candidates.slice(0,count*n))
 }
 return picks.map((p,i)=>({p,index:Math.floor(i/n)%2?n-1-i%n:i%n}))
}
async function retain(ctx){
 const {q,r,g,teams,cfg,guard}=ctx
 for(let i=0;i<cfg.retained;i++){
  const t=teams[Math.floor(i/teams.length)%2?teams.length-1-i%teams.length:i%teams.length]
  const [{profile}]=await q('SELECT profile FROM aa_lots JOIN aa_players ON id=player WHERE room=$1 AND pos=$2',r.id,i)
  guard(t.purse>=profile.base,'Insufficient retention budget')
  await q("UPDATE aa_lots SET result='SOLD' WHERE room=$1 AND pos=$2 AND result IS NULL",r.id,i)
  await q('INSERT INTO aa_purchases VALUES($1,$2,$3,$4)',r.id,i,t.id,profile.base)
  t.purse-=profile.base
  t.players.push(profile)
 }
 for(const t of teams){
  t.squad=squad.summary(t.players)
  await q('UPDATE aa_teams SET purse=$3 WHERE room=$1 AND id=$2',r.id,t.id,t.purse)
 }
 g.pos=cfg.retained
}
const waiting=({r,g,teams,cfg})=>r.status==='RUNNING'&&g.phase==='OPEN'&&teams.filter(t=>cfg.bots?.includes(t.id)&&t.id!==g.leader&&!g.passed?.includes(t.id))
function schedule(ctx){
 const list=waiting(ctx)
 if(!list.length){delete ctx.g.botAt;return}
 if(!ctx.g.botAt)ctx.g.botAt=ctx.ms+randomInt(700,1550)
}
async function step(ctx){
 const {cfg,g,r,q,ms}=ctx
 delete g.botAt
 const list=waiting(ctx)
 if(!list.length)return
 const me=list[randomInt(list.length)]
 const [{profile:p}]=await q('SELECT profile FROM aa_lots JOIN aa_players ON id=player WHERE room=$1 AND pos=$2',r.id,g.pos)
 const {ability}=await import('./rules.mjs')
 const style=cfg.bots.indexOf(me.id)%6
 const rating=ability(p)
 const multiplier=[p.base>=150?1.65:.87,.76,p.status==='Uncapped'?1.65:.78,p.role==='BOWLER'?1.4:.75,1,rating.recent*1.65][style]
 const need=(me.squad.roles[p.role]||0)<({BATTER:4,BOWLER:5,WICKETKEEPER:2,'ALL-ROUNDER':3}[p.role]||0)
 const ceiling=Math.round(Math.max(p.base,rating.value)*multiplier*(need?1.2:.75)*(cfg.budget/10000))
 const price=g.amount?g.amount+(g.step||cfg.step):p.base
 const cap=(await engine.limits(q,r,g,cfg,[me],p))[me.id]??me.purse
 const reserve=Math.max(0,(cfg.minimum??18)-me.players.length-1)*30
 const actor={...ctx,me,ms}
 if(squad.blocked(me,p)||price>Math.min(cap,me.purse-reserve,ceiling)){
  await engine.pass(actor,{pos:g.pos})
  return 'bot-pass'
 }
 await engine.bid(actor,{pos:g.pos,version:r.version,amount:price,request:randomUUID()})
 await engine.settleIfDone(actor)
 return 'bot-bid'
}
module.exports={bots,step,schedule,draft,retain}
