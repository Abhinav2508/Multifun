const limits={min:18,max:25,overseas:8,xi:4}
const overseas=p=>p.country!=='India'
function summary(players){
 const total=players.length,foreign=players.filter(overseas).length
 const roles={}
 for(const p of players){
  roles[p.role]=(roles[p.role]||0)+1
  if(p.role==='BOWLER'){
   const type=p.set?.replace(/^U/,'').replace(/\d+$/,'')
   if(type)roles[type]=(roles[type]||0)+1
  }
 }
 return {total,indian:total-foreign,foreign,roles,needed:Math.max(0,limits.min-total),
  slots:Math.max(0,limits.max-total),foreignSlots:Math.max(0,limits.overseas-foreign),
  valid:total>=limits.min&&total<=limits.max&&foreign<=limits.overseas}
}
function blocked(t,p){
 if(!t.squad.slots)return 'Squad full'
 if(overseas(p)&&!t.squad.foreignSlots)return 'Overseas limit'
}
async function load(ctx){
 const rows=await ctx.q('SELECT team,profile FROM aa_purchases JOIN aa_lots USING(room,pos) JOIN aa_players ON player=id WHERE room=$1 ORDER BY pos',ctx.r.id)
 for(const t of ctx.teams){
  t.players=rows.filter(x=>x.team===t.id).map(x=>x.profile)
  t.squad=summary(t.players)
 }
}
function validate(players,v,guard){
 guard(Array.isArray(v.ids)&&v.ids.length===11&&new Set(v.ids).size===11,'Select 11 distinct players')
 const xi=players.filter(p=>v.ids.includes(p.id))
 guard(xi.length===11,'Select only your players')
 guard(xi.filter(overseas).length<=limits.xi,'At most four overseas starters')
 guard(v.ids.includes(v.captain),'Choose a starting captain')
 guard(xi.some(p=>p.id===v.keeper&&p.role==='WICKETKEEPER'),'Choose a starting wicketkeeper')
 const xiPlan={ids:v.ids,captain:v.captain,keeper:v.keeper}
 if(v.vice){
  guard(v.ids.includes(v.vice)&&v.vice!==v.captain,'Choose a different starting vice-captain')
  xiPlan.vice=v.vice
 }
 if(v.impact){
  guard(players.some(p=>p.id===v.impact)&&!v.ids.includes(v.impact),'Choose a bench impact player')
  xiPlan.impact=v.impact
 }
 return xiPlan
}
module.exports={summary,blocked,load,validate,limits}
