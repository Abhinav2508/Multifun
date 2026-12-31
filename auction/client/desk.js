import {portrait} from './profiles.mjs'
import {flags} from './directory.mjs'
export function crest(t){
 const [shape,mark]=(t.logo||'shield:').split(':')
 const initials=t.name.trim().split(/ +/).slice(0,2).map(w=>Array.from(w)[0]).join('').toUpperCase()
 const text=(mark||initials||'AA').replaceAll('&','&amp;').replaceAll('<','&lt;')
 return '<span class="crest '+shape+(text.length===3?' triple':'')+'" style="--club:'+t.color+'">'+text+(t.number?'<sup>'+t.number+'</sup>':'')+'</span>'
}
const $=id=>document.getElementById(id)
const dash=x=>x??'—'
const stats=[['tests','Tests'],['odi','ODIs'],['t20','T20s'],['ipl','IPL']]
export function card(p,price){
 if(!p)return '<h2>Mystery player</h2><p>The player will be revealed before bids open.</p>'
 return `<div class="identity">${portrait(p,true)}
 <div><small>${p.set||'—'} · ${p.role} · ${dash(p.status)}</small>
 <h2>${p.name}</h2></div></div>
 <div class="bio">${flags[p.country]||''} ${dash(p.country)} · Age ${dash(p.age)} · ${dash(p.bat)} · ${dash(p.bowl)}</div>
 <div class="figures">${stats.map(([k,title])=>`<span>${title} <b>${dash(p[k])}</b></span>`).join('')}<span class="basePrice">Base price <b>${price(p.base)}</b></span></div>`
}
export function status(t,s,next){
 const g=s.progress
 if(t.id===g.leader)return g.phase==='OPEN'?'Leading':'Winner'
 if(g.passed?.includes(t.id))return 'PASS'
 if(g.phase!=='OPEN'||s.status==='COMPLETED')return 'Waiting'
 if(s.settings.ipl&&!t.squad.slots)return 'Squad full'
 if(s.settings.ipl&&s.player?.country!=='India'&&!t.squad.foreignSlots)return 'Overseas limit'
 if(t.limit!=null&&next>t.limit)return 'Squad reserve'
 return t.purse<next?'Low purse':'Eligible'
}
function summary(set,s){
 const lots=s.history.slice(set.start,set.start+set.size)
 const sold=lots.filter(h=>h.team).length
 return `<div class="row"><strong>${set.label}</strong><span>${lots.length}/${set.size} completed</span></div>
 <progress aria-label="${set.label}" max="${set.size}" value="${lots.length}"></progress>
 <div class="hint">${sold} sold · ${lots.length-sold} unsold · ${set.size-lots.length} remaining</div>`
}
function needs(items){
 return [['BATTER','batter'],['WICKETKEEPER','keeper'],['ALL-ROUNDER','all-rounder'],['FA','pace'],['SP','spin']]
  .filter(([code])=>!items.some(({profile:p})=>p.role===code||p.set?.replace(/^U/,'').startsWith(code))).map(x=>x[1]).join(', ')
}
export function requirements(items){
 return needs(items)?'Missing · '+needs(items):'All five roles covered'
}
export function report(s,price,name,owned){
 const sets=s.settings.sets
 $('setLog').innerHTML=sets.map(set=>'<article>'+summary(set,s)+'</article>').join('')
 const set=sets[s.currentSet],upcoming=sets[s.currentSet+1]
 $('setBar').innerHTML=summary(set,s)+(upcoming?'<span>Next · '+upcoming.label+'</span>':'')
 const sales=s.history.filter(h=>h.team).sort((a,b)=>b.amount-a.amount)
 const purchase=h=>h?h.profile.name+' · '+price(h.amount)+' · '+name(h.team):'—'
 function best(value,format){
  const n=Math.max(...s.teams.map(value))
  return n?s.teams.filter(t=>value(t)===n).map(t=>name(t.id)).join(', ')+' · '+format(n):'—'
 }
 const rows=[['Highest purchase',purchase(sales[0])],['Lowest purchase',purchase(sales.at(-1))],
  ['Most active bidder',best(t=>t.bidCount,n=>n+(n===1?' bid':' bids'))],['Highest spend',best(t=>(t.budget??s.settings.budget)-t.purse,price)],
  ['Largest purse',best(t=>t.purse,price)]]
 $('analytics').innerHTML='<h3>Market report</h3><div class="metrics">'+rows.map(([title,v])=>'<div><small>'+title+'</small><br>'+v+'</div>').join('')+'</div>'
 if(s.status==='COMPLETED'){
  const soldIds=new Set(sales.map(h=>h.profile.id))
  const unsold=[...new Set(s.history.filter(h=>!h.team&&!soldIds.has(h.profile.id)).map(h=>h.profile.name))]
  $('results').insertAdjacentHTML('beforeend',`<details><summary>Sold · ${sales.length}</summary>${sales.map(purchase).join('<br>')}</details>
   <details><summary>Still unsold · ${unsold.length}</summary>${unsold.join(', ')}</details>
   <details><summary>Squad requirements</summary>${s.teams.map(t=>'<p>'+name(t.id)+' · '+requirements(owned(t))+'</p>').join('')}</details>`)
 }
}
export async function roomPlayers(state){
 const legacy=state.queue[0]?.startsWith('ipl26-')
 const data=await (await fetch('/auction/players.json'+(legacy?'?catalogue=ipl26':''))).json()
 // Rooms created before catalogue sizing used the original 256 or legacy 350.
 const size=legacy?350:state.settings.catalogueSize??256
 const list=data.slice(0,size)
 if(list.length!==size||new Set(list.map(p=>p.id)).size!==list.length)throw Error('Incomplete catalogue')
 return list
}
export function strategy(getState,price,act){
 let library=[]
 const watched=id=>getState().watchlist.includes(id)
 const button=id=>`<button class="alt" data-bookmark="${id}" aria-pressed="${watched(id)}">${watched(id)?'★ Watching':'☆ Watch'}</button>`
 function update(){
  if(!library.length)return
  $('compare').innerHTML=['leftPlayer','rightPlayer'].map(key=>{
   const p=library.find(x=>x.id===$(key).value)
   return '<article>'+card(p,price)+button(p.id)+'</article>'
  }).join('')
  $('savedPlayers').innerHTML=library.filter(p=>watched(p.id)).map(p=>`<div class="row">${p.name} ${button(p.id)}</div>`).join('')||'No players saved yet.'
 }
 $('strategy').ontoggle=async()=>{
  if(!$('strategy').open||library.length)return
  try{
   const data=await roomPlayers(getState())
   library=data.sort((a,b)=>a.name.localeCompare(b.name))
   const options=library.map(p=>'<option value="'+p.id+'">'+p.name+'</option>').join('')
   $('leftPlayer').innerHTML=$('rightPlayer').innerHTML=options
   $('rightPlayer').selectedIndex=1
   if(getState().player)$('leftPlayer').value=getState().player.id
   if($('leftPlayer').value===$('rightPlayer').value)$('rightPlayer').selectedIndex=0
   update()
  }catch{$('compare').textContent='Catalogue unavailable. Close and reopen to retry.';library=[]}
 }
 $('strategy').onchange=update
 $('room').addEventListener('click',e=>{
  const id=e.target.dataset.bookmark
  if(id)act('bookmark',{player:id,add:!watched(id)})
 })
 return ()=>{
  const p=getState().player
  if($('watchCurrent')&&p)$('watchCurrent').innerHTML=button(p.id)
  update()
 }
}
