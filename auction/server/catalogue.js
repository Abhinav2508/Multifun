// Catalogue metadata is frozen when the room is created. Never reorder saved lots.
const roles={BA:'Batters',AL:'All-rounders',WK:'Wicketkeepers',FA:'Fast bowlers',SP:'Spinners'}
const groups=Object.keys(roles)
function classify(p){
 const prefix=p.set?.replace(/\d+$/,'').replace(/^U/,'')
 if(!roles[prefix]||!['Capped','Uncapped'].includes(p.status))return {rank:11,label:'Other players'}
 return {rank:1+groups.indexOf(prefix)+(p.status==='Uncapped'?5:0),label:p.status+' '+roles[prefix].toLowerCase()}
}
function arrange(players,format){
 const grouped=format==='grouped'
 const featured=new Set(grouped?players.filter(p=>p.status==='Capped')
  .sort((a,b)=>b.base-a.base||a.seq-b.seq).slice(0,10):[])
 const list=players.map(p=>{
  const group=classify(p)
  if(!grouped)return {p,label:p.set?p.set+' · '+group.label:'Original order'}
  if(featured.has(p))return {p,rank:0,label:'Marquee players'}
  return {p,...group}
 })
 if(grouped)list.sort((a,b)=>a.rank-b.rank||(a.rank?0:b.p.base-a.p.base)||a.p.seq-b.p.seq)
 const sets=[]
 list.forEach(({label},start)=>{
  if(sets.at(-1)?.label!==label)sets.push({start,label,size:0})
  sets.at(-1).size++
 })
 return {sets,ids:list.map(x=>x.p.id)}
}
function index(sets,pos){return sets.findIndex(set=>pos>=set.start&&pos<set.start+set.size)}
async function appendUnsold({q,r,cfg,g}){
 if(!cfg.secondChance||g.replay)return
 const rows=await q(`INSERT INTO aa_lots(room,pos,player,round_no)
 SELECT room,$2::integer+(row_number() OVER (ORDER BY pos))::int-1,player,2
 FROM aa_lots WHERE room=$1 AND round_no=1 AND result='UNSOLD' RETURNING pos`,r.id,g.total)
 if(!rows.length)return
 cfg.sets.push({label:'Second chance',start:g.total,size:rows.length})
 g.replay=g.total
 g.total+=rows.length
 await q('UPDATE aa_rooms SET settings=$2 WHERE id=$1',r.id,cfg)
}
module.exports={arrange,index,appendUnsold}
