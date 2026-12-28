// Integer lakh amounts only. Calls run under aa_rooms FOR UPDATE.
async function bid({q,r,g,me,ms,cfg,guard},v){
 guard(r.status==='RUNNING'&&g.phase==='OPEN'&&ms<Number(r.due),'Bidding closed')
 guard(v.pos===g.pos&&v.version===r.version,'A newer bid or lot is live')
 guard(me.id!==g.leader,'You already lead')
 guard(typeof v.request==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v.request),'Invalid request ID')
 const [lot]=await q('SELECT profile FROM aa_lots JOIN aa_players ON id=player WHERE room=$1 AND pos=$2 AND result IS NULL',r.id,g.pos)
 const price=g.amount?g.amount+(g.step||cfg.step):lot.profile.base
 guard(v.amount===price,'Incorrect bid increment')
 guard(me.purse>=price,'Insufficient purse')
 await q('INSERT INTO aa_bids VALUES($1,$2,$3,$4,$5,$6)',r.id,g.pos,me.id,price,v.request,ms)
 g.amount=price;g.leader=me.id
 if(cfg.reset)r.due=ms+cfg.seconds*1000
}
async function close({q,r,g,teams,guard,ms}){
 const result=g.leader?'SOLD':'UNSOLD'
 const updated=await q('UPDATE aa_lots SET result=$3 WHERE room=$1 AND pos=$2 AND result IS NULL RETURNING pos',r.id,g.pos,result)
 guard(updated.length===1,'Already closed')
 if(g.leader){
  const [row]=await q('UPDATE aa_teams SET purse=purse-$3 WHERE room=$1 AND id=$2 AND purse>=$3 RETURNING purse',r.id,g.leader,g.amount)
  guard(row,'Insufficient purse')
  await q('INSERT INTO aa_purchases VALUES($1,$2,$3,$4)',r.id,g.pos,g.leader,g.amount)
  teams.find(t=>t.id===g.leader).purse=row.purse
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
  g.phase='OPEN';r.due=ms+cfg.seconds*1000
  return 'reveal'
 }
 if(g.pos+1>=g.total)return complete(r)
 g.pos++;delete g.amount;delete g.leader;delete g.step
 g.phase=cfg.mystery&&g.pos%5===4?'MYSTERY':'OPEN'
 r.due=ms+(g.phase==='MYSTERY'?4000:cfg.seconds*1000)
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
module.exports={bid,expire,control}
