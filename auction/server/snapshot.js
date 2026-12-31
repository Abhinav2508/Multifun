module.exports=async ({q,r,g,me,teams,ms,cfg},from)=>{
 // Settled lots are immutable. Reconnects default to a complete snapshot.
 const offset=Number.isInteger(from)&&from>=0&&from<=g.pos+1?from:0
 const [lot]=await q('SELECT profile FROM aa_lots l JOIN aa_players p ON p.id=l.player WHERE room=$1 AND pos=$2',r.id,g.pos)
 const history=await q(`SELECT pos,round_no,profile,result,team,amount,
 (SELECT count(*)::int FROM aa_bids b WHERE b.room=l.room AND b.pos=l.pos) AS count
 FROM aa_lots l JOIN aa_players p ON p.id=l.player LEFT JOIN aa_purchases USING(room,pos)
 WHERE l.room=$1 AND l.pos >= $2 AND result IS NOT NULL ORDER BY pos`,r.id,offset)
 const bids=await q('SELECT bidder,amount,at_ms FROM aa_bids WHERE room=$1 AND pos=$2 ORDER BY amount DESC',r.id,g.pos)
 const counts=await q('SELECT bidder,count(*)::int AS total FROM aa_bids WHERE room=$1 GROUP BY bidder',r.id)
 const currentSet=require('./catalogue').index(cfg.sets,g.pos)
 const order=await q('SELECT player,pos FROM aa_lots WHERE room=$1 ORDER BY pos',r.id)
 const queue=order.map(({player,pos})=>cfg.mystery&&pos%5===4&&
  (pos>g.pos||pos===g.pos&&(!g.phase||g.phase==='MYSTERY'))?null:player)
 const caps=cfg.strict&&g.phase==='OPEN'?await require('./engine').limits(q,r,g,cfg,teams,lot.profile):{}
 const publicTeams=teams.map(({id,name,number,color,purse,squad,ready,seen})=>({id,name,number,color,limit:caps[id],logo:cfg.logos?.[id]||'',purse,budget:cfg.startingBudgets?.[id]??cfg.budget,squad,ready,bidCount:counts.find(x=>x.bidder===id)?.total||0,online:ms-seen<30000}))
 // Never forward an applicant's credential hash or share the invite with other teams.
 const {invite,logos,...settings}=cfg
 const invitation=invite&&me.id===r.host?{id:invite.id,purse:invite.purse,
  pending:invite.pending&&{name:invite.pending.name,color:invite.pending.color}}:undefined
 // Publish calculated steps only for visible open lots. Never mutate the saved
 // progress step, which is reserved for the fixed-mode market crash.
 let progress=g
 if(cfg.increments==='slabs'&&g.phase==='OPEN'){
  const {increment,nextBid}=require('./engine')
  const next=nextBid(cfg,g,lot.profile.base)
  progress={...g,step:increment(cfg,g,g.amount||lot.profile.base),followingStep:increment(cfg,g,next)}
 }
 return {queue,invitation,plan:me.plan||{},chat:r.chat,offset,currentSet,watchlist:me.watchlist||[],id:r.id,code:r.code,title:r.title,host:r.host,status:r.status,settings,version:r.version,
  progress,now:ms,due:Number(r.due),me:me.id,objective:me.objective,teams:publicTeams,history,bids,player:g.phase==='MYSTERY'?null:lot?.profile}
}
