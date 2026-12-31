const {createHash}=require('node:crypto')
const channels=new Map()

// One read-only query. Explicit fields keep secrets, strategies and chat out of the public feed.
async function observe(db,code,send){
 const {rows:[board]}=await db.pool.query(`SELECT r.title,r.status,r.version,r.progress->>'phase' phase,
 r.progress->>'pos' position,r.progress->>'total' total,r.progress->>'amount' amount,
 r.progress->>'leader' leader,r.progress->'scores' scores,r.due,clock_timestamp() AS now,
 CASE WHEN r.status='LOBBY' OR r.progress->>'phase'='MYSTERY' THEN NULL ELSE p.profile END AS player,
 (SELECT json_agg(json_build_object('name',t.name,'id',t.id,'purse',t.purse,'color',t.color,'number',t.number,
 'total',(SELECT count(*) FROM aa_purchases x WHERE x.team=t.id AND x.room=r.id)) ORDER BY t.number)
 FROM aa_teams t WHERE t.room=r.id) teams
 FROM aa_rooms r LEFT JOIN aa_lots l ON l.room=r.id AND l.pos=(r.progress->>'pos')::int
 LEFT JOIN aa_players p ON l.player=p.id WHERE r.code=$1 AND r.settings->>'spectators'='true'`,[code])
 return board?send(200,board):send(403,{error:'Spectating unavailable for this room.'})
}

// Ephemeral push-to-talk. Authentication does not acquire the auction write lock.
async function voice(db,code,token,action,value,res,send){
 const secret=createHash('sha256').update(token).digest('hex')
 const {rows:[member]}=await db.pool.query("SELECT m.id FROM aa_members m JOIN aa_rooms r ON r.id=m.room WHERE r.code=$1 AND m.secret=$2 AND r.status!='CANCELLED'",[code,secret])
 if(!member)return send(403,{error:'Team access required'})
 const group=channels.get(code)||new Map()
 if(action==='talk'){
  if(![...group.values()].includes(member.id))return send(403,{error:'Join voice first'})
  if(typeof value.audio!=='string'||!/^[A-Za-z0-9+/]{4267}=$/.test(value.audio))return send(400,{error:'Invalid voice packet'})
  const frame=JSON.stringify({speaker:member.id,audio:value.audio})+'\n'
  for(const [stream,id] of group)if(id!==member.id&&!stream.writableNeedDrain)stream.write(frame)
  return send(200,{ok:true})
 }
 if(group.size>=20)return send(429,{error:'Voice channel full'})
 channels.set(code,group)
 group.set(res,member.id)
 res.writeHead(200,{'Content-Type':'application/x-ndjson','Cache-Control':'no-store','X-Accel-Buffering':'no','X-Content-Type-Options':'nosniff'})
 res.write('{}\n')
 const keep=setInterval(()=>{if(!res.writableNeedDrain)res.write('{}\n')},12000)
 res.on('close',()=>{clearInterval(keep);group.delete(res);if(!group.size)channels.delete(code)})
}
module.exports={observe,voice}
