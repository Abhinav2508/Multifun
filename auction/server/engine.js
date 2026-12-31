const squad=require('./squad')
const catalogue=require('./catalogue')
// Integer lakh amounts only. Calls run under aa_rooms FOR UPDATE.
// Slabs apply to the current accepted price. Never round the opening bid.
function increment(cfg,g,amount){
 if(cfg.increments!=='slabs')return g.step||cfg.step
 if(amount<100)return 5
 if(amount<200)return 10-amount%10 // 125 -> 130, then 140
 return amount<500?20:25
}
function nextBid(cfg,g,base){
 return g.amount?g.amount+increment(cfg,g,g.amount):base
}
async function limits(q,r,g,cfg,teams,player){
 if(!cfg.strict)return {}
 const {outlook}=await import('../shared/rules.mjs')
 const pool=(await q('SELECT profile FROM aa_lots JOIN aa_players ON id=player WHERE room=$1 AND pos>$2',r.id,g.pos)).map(x=>x.profile)
 return Object.fromEntries(teams.map(t=>[t.id,Math.max(0,outlook(t,player,pool,cfg.minimum).limit)]))
}
async function bid({q,r,g,me,ms,cfg,guard},v){
 guard(r.status==='RUNNING'&&g.phase==='OPEN'&&ms<Number(r.due),'Bidding closed')
 guard(v.pos===g.pos&&v.version===r.version,'A newer bid or lot is live')
 guard(!g.passed?.includes(me.id),'Already passed on this player')
 guard(me.id!==g.leader,'You already lead')
 guard(typeof v.request==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v.request),'Invalid request ID')
 const [lot]=await q('SELECT profile FROM aa_lots JOIN aa_players ON id=player WHERE room=$1 AND pos=$2 AND result IS NULL',r.id,g.pos)
 if(cfg.ipl)guard(!squad.blocked(me,lot.profile),squad.blocked(me,lot.profile))
 const price=nextBid(cfg,g,lot.profile.base)
 guard(v.amount===price,'Incorrect bid increment')
 guard(me.purse>=price,'Insufficient purse')
 if(cfg.strict)guard(price<=(await limits(q,r,g,cfg,[me],lot.profile))[me.id],'Reserve funds to complete your squad')
 await q('INSERT INTO aa_bids VALUES($1,$2,$3,$4,$5,$6)',r.id,g.pos,me.id,price,v.request,ms)
 g.amount=price;g.leader=me.id
 if(cfg.reset)r.due=ms+cfg.seconds*1000
 else if(cfg.extension)r.due=Math.max(Number(r.due),ms+5000)
}
async function pass(ctx,v){
 const {r,g,me,ms,guard}=ctx
 guard(r.status==='RUNNING'&&g.phase==='OPEN'&&ms<Number(r.due)&&v.pos===g.pos,'Lot closed')
 guard(me.id!==g.leader,'The leading bid is binding')
 g.passed??=[]
 guard(!g.passed.includes(me.id),'Already passed on this player')
 g.passed.push(me.id)
 await settleIfDone(ctx)
}
async function settleIfDone(ctx){
 const {q,r,g,cfg,teams}=ctx
 // A host-enabled market crash can make another bid affordable.
 const minimum=cfg.market&&!g.step?Math.ceil(cfg.step/2):increment(cfg,g,g.amount)
 const player=(await q('SELECT profile FROM aa_lots JOIN aa_players ON id=player WHERE room=$1 AND pos=$2',r.id,g.pos))[0].profile
 const cost=g.leader?g.amount+minimum:player.base
 const caps=await limits(q,r,g,cfg,teams,player)
 if(!teams.some(t=>(caps[t.id]??t.purse)>=cost&&t.id!==g.leader&&!g.passed?.includes(t.id)&&t.purse>=cost&&(!cfg.ipl||!squad.blocked(t,player))))await close(ctx)
}
async function open(ctx){
 const {g,cfg,r,ms}=ctx
 g.phase='OPEN';r.due=ms+cfg.seconds*1000
 await settleIfDone(ctx)
}
async function close({q,r,g,teams,guard,ms,cfg}){
 const result=g.leader?'SOLD':'UNSOLD'
 const updated=await q('UPDATE aa_lots SET result=$3 WHERE room=$1 AND pos=$2 AND result IS NULL RETURNING pos',r.id,g.pos,result)
 guard(updated.length===1,'Already closed')
 if(g.leader){
  const winner=teams.find(t=>t.id===g.leader)
  const [{profile}]=await q('SELECT profile FROM aa_lots JOIN aa_players ON id=player WHERE room=$1 AND pos=$2',r.id,g.pos)
  if(cfg.ipl)guard(!squad.blocked(winner,profile),'Squad limit reached')
  const [row]=await q('UPDATE aa_teams SET purse=purse-$3 WHERE room=$1 AND id=$2 AND purse>=$3 RETURNING purse',r.id,g.leader,g.amount)
  guard(row,'Insufficient purse')
  await q('INSERT INTO aa_purchases VALUES($1,$2,$3,$4)',r.id,g.pos,g.leader,g.amount)
  winner.purse=row.purse
  winner.players.push(profile)
  winner.squad=squad.summary(winner.players)
 }
 g.phase=result;r.due=ms+4000
 return result
}
function complete(r){
 r.status='COMPLETED';r.due=null;delete r.progress.left
 return 'completed'
}
async function expire(ctx){
 const {r,g,cfg,ms}=ctx
 if(g.phase==='OPEN')return close(ctx)
 if(g.phase==='MYSTERY'){
  await open(ctx)
  return 'reveal'
 }

 if(g.pos+1>=g.total)return complete(r)
 if(g.phase!=='INTERMISSION'&&(cfg.format||g.replay===g.pos+1)&&cfg.sets.some(set=>set.start===g.pos+1)){
  g.phase='INTERMISSION';r.due=ms+4500
  return 'set-summary'
 }
 g.pos++;delete g.amount;delete g.leader;delete g.step;delete g.passed
 if(cfg.mystery&&g.pos%5===4){
  g.phase='MYSTERY';r.due=ms+4000
 }else await open(ctx)
 return 'next'
}
async function control(ctx,a){
 const {g,r,cfg,guard}=ctx
 if(a==='market'){
  guard(cfg.market&&g.phase==='OPEN'&&!g.step&&cfg.step>1&&r.status==='RUNNING')
  g.step=Math.ceil(cfg.step/2)
 }else{
  if(g.phase==='OPEN')await close(ctx)
  complete(r)
 }
}
module.exports={increment,nextBid,limits,bid,pass,expire,control,open,settleIfDone}
