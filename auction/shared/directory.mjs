export const flags={
 India:'🇮🇳',Australia:'🇦🇺',England:'🏴\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f}',
 'New Zealand':'🇳🇿','South Africa':'🇿🇦','West Indies':'🌴 WI',
 'Sri Lanka':'🇱🇰',Afghanistan:'🇦🇫',Bangladesh:'🇧🇩',Zimbabwe:'🇿🇼',Ireland:'🇮🇪'
}
export const origin=p=>p.country==='India'?'Indian':p.country?'Overseas':'Unavailable'
export const roles=['WICKETKEEPER','BATTER','ALL-ROUNDER','BOWLER']
const codes={BA:'batters',WK:'wicketkeepers',AL:'all-rounders',FA:'fast bowlers',SP:'spinners'}
export function directory(players,s){
 const sets=s.settings.sets
 const rows=players.map(p=>{
  const role=codes[p.set?.replace(/^U/,'').replace(/\d+$/,'')]
  const category=role&&p.status?p.status+' '+role:'Unavailable'
  return {p,category,label:category,state:'Not yet auctioned',pos:null}
 })
 const byId=new Map(rows.map(row=>[row.p.id,row]))
 const lots=s.queue.map((id,pos)=>{
  const row=byId.get(id),label=sets.find(x=>x.start<=pos&&pos<x.start+x.size)?.label
  const sale=s.history[pos]
  const state=sale?(sale.team?'Sold':'Unsold'):s.status==='COMPLETED'||s.status==='CANCELLED'?'Not yet auctioned':
   pos===s.progress.pos&&s.status!=='LOBBY'?'Current':'Upcoming'
  if(row){
   Object.assign(row,{pos,label,state,sale})
   if(label==='Marquee players')row.category=label
  }
  return {p:row?.p,label,state,pos,sale}
 })
 return {rows,byId,lots}
}
export function matches({p,category,label,state},f){
 const q=(f.search||'').toLowerCase().trim()
 return (!f.region||f.region===origin(p))&&(!f.country||p.country===f.country)&&
  (!f.role||p.role===f.role)&&(!f.cap||p.status===f.cap)&&(!f.state||state===f.state)&&
  (!f.set||category===f.set||label===f.set)&&
  [p.name,p.country,p.role,p.set,category,label].join(' ').toLowerCase().includes(q)
}
export function stats(rows){
 const counts={Total:rows.length,Indian:0,Overseas:0,Capped:0,Uncapped:0,Sold:0,Unsold:0,Upcoming:0,Current:0,'Not yet auctioned':0}
 for(const {p,state} of rows)for(const key of [origin(p),p.status,state])if(key in counts)counts[key]++
 return counts
}
export function suggestion(players){
 const score=p=>p.tests+p.odi+p.t20+p.ipl
 const ranked=[...players].sort((a,b)=>score(b)-score(a))
 const keeper=ranked.find(p=>p.role==='WICKETKEEPER')
 if(!keeper)return null
 const list=[keeper]
 for(const p of ranked){
  if(p===keeper||p.country!=='India'&&list.filter(x=>x.country!=='India').length>=4)continue
  list.push(p)
  if(list.length===11)return {ids:list.map(x=>x.id),keeper:keeper.id,captain:ranked.find(x=>list.includes(x)).id}
 }
 return null
}