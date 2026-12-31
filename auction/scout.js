import {portrait,career} from './profiles.mjs'
import {directory,matches,stats,flags,origin,roles,suggestion} from './directory.mjs'
import {crest,card,roomPlayers} from './desk.js'
const $=id=>document.getElementById(id)
const pages={hall:'Auction hall',queue:'Upcoming players',directory:'Player directory',mine:'My team',all:'All teams',sets:'Auction sets',watch:'Watchlist',results:'Results'}
const targetKeys=[...roles,'FA','SP']
const names={FA:'Fast bowlers',SP:'Spinners',BATTER:'Batters',BOWLER:'Bowlers',WICKETKEEPER:'Wicketkeepers','ALL-ROUNDER':'All-rounders'}
const btn=(key,text)=>'<button class="alt" data-page="'+key+'">'+text+'</button>'
const options=list=>list.map(v=>'<option>'+v+'</option>').join('')
export function scout(price,act,note){
 let s,library,data,page='',previous='',anchor,signature='',draft,targetDraft,editing=false
 let franchise,category
 const panel=$('scout'),body=$('scoutBody'),filters=$('scoutFilters')
 const team=id=>s.teams.find(t=>t.id===id)
 const owned=t=>s.history.filter(h=>h.team===t.id)
 const country=p=>(flags[p.country]||'')+' '+(p.country||'Unavailable')+' · '+origin(p)
 const bookmark=p=>'<button class="alt" data-bookmark="'+p.id+'" aria-pressed="'+s.watchlist.includes(p.id)+'">'+(s.watchlist.includes(p.id)?'★ Watching':'☆ Watch')+'</button>'
 const grid=html=>'<div class="pickGrid">'+html+'</div>'
 const empty=text=>'<p class="emptyState">'+text+'</p>'
 function tile({p,label,state,pos,sale},title=''){
  const seq=pos==null?'Unscheduled':'#'+String(pos+1).padStart(2,'0')
  if(!p)return '<div class="pick mystery">'+title+' '+seq+' · Mystery player</div>'
  const amount=sale?.team?price(sale.amount):price(p.base)
  const buyer=sale?.team?team(sale.team).name:'Base price'
  return `<button class="pick playerPick" data-page="player:${p.id}" data-state="${state}">
   <span class="pickTop"><small>${seq} · ${title||label}</small><span class="lotState">${state}</span></span>
   <span class="pickMain">${portrait(p,true,true)}<span><strong>${p.name}</strong>${country(p)}</span></span>
   <span class="pickRole">${roleName[p.role]||p.role} · ${p.status}${title?' · '+label:''}</span>
   <span class="pickPrice"><span>${buyer}</span><b>${amount}</b></span></button>`
 }
 function queue(){
  const lots=data.lots.filter(l=>['Current','Upcoming'].includes(l.state))
  if(!lots.length)return empty('No players left in this round.')
  const offset=lots[0].state==='Current'?0:1
  return grid(lots.map((l,i)=>tile(l,['On the block','Up next','Following'][i+offset])).join(''))
 }
 function preview(){
  const active=data.lots.filter(l=>['Current','Upcoming'].includes(l.state))
  const live=active[0]?.state==='Current'
  const offset=$('upcoming').scrollLeft
  $('upcoming').innerHTML='<small>Upcoming players</small>'+active.slice(0,live?6:5).map((l,i)=>tile(l,['Current','Up next','Following'][i+(live?0:1)]||'Upcoming')).join('')+btn('queue','Full queue')
  $('upcoming').scrollLeft=offset
 }
 function filterForm(){
  const select=(key,title,values)=>'<select name="'+key+'" aria-label="'+title+'"><option value="">'+title+'</option>'+options(values)+'</select>'
  filters.innerHTML='<form id="directoryForm"><input type="search" name="search" aria-label="Search players" placeholder="Search name, country, role or set">'+
   select('region','All origins',['Indian','Overseas'])+select('country','All countries',[...new Set(library.map(p=>p.country))].sort())+
   select('role','All roles',roles)+select('cap','All caps',['Capped','Uncapped'])+select('state','All statuses',['Current','Upcoming','Sold','Unsold','Not yet auctioned'])+
   select('set','All sets',[...new Set(data.rows.flatMap(r=>[r.category,r.label]))])+'<button type="reset" class="alt">Clear filters</button></form>'
  $('directoryForm').oninput=draw
  $('directoryForm').onreset=()=>queueMicrotask(draw)
  $('directoryForm').onsubmit=e=>e.preventDefault()
 }
 function listing(){
  const f=Object.fromEntries(new FormData($('directoryForm')))
  const rows=data.rows.filter(r=>matches(r,f))
  return '<div class="countStrip">'+Object.entries(stats(data.rows)).map(([k,n])=>'<span>'+k+' <b>'+n+'</b></span>').join('')+
   '</div><h3 aria-live="polite">'+rows.length+' matching player'+(rows.length===1?'':'s')+'</h3>'+(rows.length?grid(rows.map(r=>tile(r)).join('')):empty('No matches. Try a different name or clear the filters.'))
 }
 function sets(){
  return grid(s.settings.sets.map((set,i)=>{
   const lots=data.lots.slice(set.start,set.start+set.size)
   const count=state=>lots.filter(l=>l.state===state).length
   const sold=count('Sold'),unsold=count('Unsold'),done=sold+unsold
   const phase=done===set.size?'Completed':s.status==='COMPLETED'?'Closed':s.status!=='LOBBY'&&i===s.currentSet?'Current':'Upcoming'
   return '<button class="pick" data-page="set:'+i+'">'+'<small>Set '+(i+1)+' · '+phase+'</small><strong>'+set.label+'</strong><progress max="'+set.size+'" value="'+done+'"></progress>'+sold+' sold · '+unsold+' unsold · '+(set.size-done)+' remaining</button>'
  }).join(''))
 }
 function profile(id){
  const row=data.byId.get(id)
  return btn(previous||'directory','← Back')+card(row.p,price)+'<p>'+country(row.p)+' · '+row.state+' · '+row.label+'</p>'+
   (row.pos!=null?bookmark(row.p):'')+career(row.p)
 }
 const roleName={BATTER:'Batter',BOWLER:'Bowler','ALL-ROUNDER':'All-rounder',WICKETKEEPER:'Keeper'}
 function role(p){
  const icon={BATTER:'🏏',BOWLER:'●','ALL-ROUNDER':'◈',WICKETKEEPER:'🧤'}
  return (icon[p.role]||'')+' '+(roleName[p.role]||p.role||'—')
 }
 function tabs(active){
  return '<nav class="boardTabs">'+[['funds','Funds remaining'],['squad','Squad list'],['pool','Current pool']].map(([k,label])=>
   '<button aria-pressed="'+(active===k)+'" data-page="'+k+'">'+label+'</button>').join('')+'</nav>'
 }
 function table(head,rows){
  return '<div class="tableWrap" tabindex="0"><table><thead><tr>'+head.map(h=>'<th scope="col">'+h+'</th>').join('')+
   '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+(v??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
 }
 function sheet(key){
  const t=team(franchise)||team(s.me),a=t.squad,list=owned(t)
  const picker='<div class="clubs">'+s.teams.map(x=>'<button data-page="'+key+':'+x.id+'" aria-pressed="'+(x===t)+'">'+crest(x)+x.name+'</button>').join('')+'</div>'
  const top='<div class="clubInfo">'+crest(t)+'<h3>'+t.name+'</h3><b>'+a.total+'/25 squad</b></div>'
  const rows=Object.keys(roleName).map(k=>{
   const members=list.filter(x=>x.profile.role===k)
   const ind=members.filter(x=>x.profile.country==='India').length
   return [role({role:k}),ind,members.length-ind,members.length]
  })
  const funds='<div class="fundGrid">'+table(['Role','Indian','Overseas','Total'],[...rows,['Total',a.indian,a.foreign+' / 8',a.total]])+
   '<div class="money"><small>Funds remaining</small><strong>'+price(t.purse)+'</strong><small>Amount spent</small><strong>'+price((t.budget??s.settings.budget)-t.purse)+'</strong>'+
   (t.rtm!=null?'<small>RTM left '+t.rtm+'</small>':'')+btn('team:'+t.id,'Full team details')+'</div></div>'
  const squad=list.length?table(['Player','Country','Role','Winning bid'],list.map(({profile:p,amount})=>[
   btn('player:'+p.id,portrait(p)+p.name),(flags[p.country]||'')+' '+p.country,role(p),price(amount)])):'<p>No purchases yet.</p>'
  return tabs(key)+'<div class="clubLayout">'+picker+'<div>'+top+(key==='funds'?funds:squad)+'</div></div>'
 }
 function pool(){
  const sets=s.settings.sets,i=category,set=sets[i]
  if(!set)return 'No pool available.'
  const arrow=(step,label,icon)=>'<button aria-label="'+label+'" data-page="pool:'+(i+step)+'" '+(sets[i+step]?'':'disabled')+'>'+icon+'</button>'
  const rows=data.lots.slice(set.start,set.start+set.size).map(({p,state,sale,pos})=>[
   pos+1,p?btn('player:'+p.id,portrait(p)+p.name):'Mystery player',p?role(p):'—',p?.battingRating,p?.bat,p?.bowlingRating,
   p?price(p.base):'—',sale?.team?team(sale.team)?.name:state,sale?.team?price(sale.amount):'—',
   p?.tests,p?.odi,p?.t20,p?.ipl])
  return tabs('pool')+'<div class="poolHead">'+arrow(-1,'Previous pool','‹')+'<h3>'+set.label+' · '+(i+1)+'/'+sets.length+'</h3>'+arrow(1,'Next pool','›')+'</div>'+
   table(['#','Player','Role','Bat rating','Hand','Bowl rating','Base','Sold to / Status','Sold at','Tests','ODIs','T20s','IPL'],rows)+
   '<p class="hint">— Unavailable in this catalogue. Select a name for player details.</p>'
 }
 function help(){
  const step=price(s.progress.step||s.settings.step)
  return '<div class="guide">'+[
   ['↑ Bid','The first bid is the base price. Each new bid adds '+step+' on this lot. The button shows your next offer. A leading bid is binding.'],
   ['↷ Pass','Pass skips this player only. You cannot rejoin this lot. The leading bidder cannot pass.'],
   ['◷ Countdown','Bidding ends at zero or when no challenger remains. '+(s.settings.reset?'A valid bid resets the clock.':'Bids do not reset this clock.')],
   ['₹ Purse','A winning bid is deducted when the player is sold. Open your funds to check spending and inspect other teams.'],
   ['▤ Squad',s.settings.ipl?'Aim for 18–25 players, up to 8 overseas. Your optional XI can include up to 4 overseas.':'This saved room uses legacy squad rules.'],
   ['‹ › Pools','Open the category beside the player card. Use the arrows to browse sets without changing the auction order.'],
   ['◎ Hall','Select a desk to inspect it. Camera changes only your view. Drag to orbit and select Follow bidder to return.'],
   ['☰ Menu','Find watchlists, reports and host controls here. Settings has audio, graphics, shortcuts and your private recovery key.']
  ].map(([title,text])=>'<article><b>'+title+'</b><p>'+text+'</p></article>').join('')+'</div>'
 }
 function draw(){
  if(!page||!data)return
  const [key,id]=page.split(':')
  const set=s.settings.sets[id]
  $('scoutTitle').textContent=({funds:'Franchise overview',squad:'Franchise squads',pool:'Player pool',help:'Auction guide'})[key]||pages[key]||(key==='set'?set.label:key==='team'?team(id).name:'Player profile')
  const contents={pool,help,funds:()=>sheet(key),squad:()=>sheet(key),
   queue,
   player:()=>profile(id),directory:listing,sets,
   set:()=>btn('sets','← All sets')+grid(data.lots.slice(set.start,set.start+set.size).map(l=>tile(l)).join('')),
   mine:()=>explore(team(s.me)),team:()=>explore(team(id)),all:compare,
   watch:()=>grid(data.rows.filter(r=>s.watchlist.includes(r.p.id)).map(r=>'<div class="watchCard">'+tile(r)+bookmark(r.p)+'</div>').join(''))+(s.watchlist.length?'':empty('Open a player profile and choose Watch to save a target.')),
   results:()=>['Sold','Unsold'].map(state=>{
    const rows=data.rows.filter(r=>r.state===state)
    return '<h3>'+state+' · '+rows.length+'</h3>'+grid(rows.map(r=>tile(r)).join(''))
   }).join('')
  }
  const scroll=body.querySelector('.tableWrap')
  const offset=scroll&&[scroll.scrollLeft,scroll.scrollTop]
  body.innerHTML=contents[key]()
  if(offset)body.querySelector('.tableWrap')?.scrollTo(...offset)
 }
 function open(key){
  if(key==='funds')key='funds:'+(franchise||s.me)
  if(key==='squad')key='squad:'+(franchise||s.me)
  if(key==='pool')key='pool:'+s.currentSet
  const [kind,id]=key.split(':')
  if(kind==='funds'||kind==='squad')franchise=id
  if(kind==='pool')category=Number(id)
  panel.dataset.kind=kind
  const active=({team:'all',set:'sets',player:'directory',squad:'all',funds:'all'})[kind]||kind
  for(const b of $('scoutNav').children)b.setAttribute('aria-current',b.dataset.page===active?'page':'false')
  $('scoutContent').scrollTop=0
  for(const b of document.querySelectorAll('#browse button')){
   if(b.dataset.page===key)b.setAttribute('aria-current','page')
   else b.removeAttribute('aria-current')
  }
  if(!page)anchor=document.activeElement
  if(key==='hall'){
   page='';panel.hidden=true;anchor?.focus({preventScroll:true});return
  }
  if(key.startsWith('player:'))previous=page
  page=key;panel.hidden=false
  if(key==='directory'&&!$('directoryForm')&&data)filterForm()
  filters.hidden=key!=='directory'
  body.innerHTML='Loading shortlist…'
  draw();panel.scrollTop=0;$('closeScout').focus({preventScroll:true})
 }
 $('closeScout').onclick=()=>open('hall')
 panel.onkeydown=e=>{if(e.key==='Escape')open('hall')}
 $('room').addEventListener('click',e=>{
  const key=e.target.closest('[data-page]')?.dataset.page
  if(key)open(key)
 })
 function refresh(){
  if(!library)return
  data=directory(library,s)
  if(page==='directory'&&!$('directoryForm'))filterForm()
  preview();draw()
 }
 async function update(state){
  const old=s
  s=state
  if(old&&old.history.length<s.history.length){
   const h=s.history.at(-1)
   if(h.team)note(h.profile.name+' sold to '+team(h.team).name+' · '+price(h.amount))
  }
  if(draft&&JSON.stringify(draft)===JSON.stringify(s.plan.xi))draft=null
  if(targetDraft&&targetKeys.every(k=>targetDraft[k]===s.plan.targets?.[k])){targetDraft=null;editing=false}
  const sig=[s.status,s.progress.pos,s.progress.phase,s.history.length,s.queue.length,s.teams.length,s.teams.map(t=>t.logo).join(),s.watchlist.join(),JSON.stringify(s.plan)].join('/')
  if(sig===signature)return
  signature=sig
  if(!$('browse').childElementCount){
   $('browse').innerHTML=Object.entries(pages).map(([id,title])=>btn(id,title)).join('')
   $('scoutNav').innerHTML=Object.entries(pages).slice(1).map(([id,title])=>btn(id,title)).join('')
   $('browse').firstElementChild.setAttribute('aria-current','page')
  }
  for(const nav of [$('browse'),$('scoutNav')]){
   nav.querySelector('[data-page=queue]').hidden=s.status==='COMPLETED'
   nav.querySelector('[data-page=results]').textContent=s.status==='COMPLETED'?'Sold & unsold':'Results'
  }
  if(library)return refresh()
  try{
   library=await roomPlayers(s);refresh()
  }catch{signature='';note('Cannot load the full player directory. Refresh to retry.')}
 }
 function metrics(t){
  const a=t.squad,r=a.roles
  const tags=[a.needed?'Need '+a.needed+' players':a.valid?'Valid squad':'Outside IPL limits']
  if(!a.slots)tags.push('Full squad')
  if(!a.foreignSlots)tags.push('Overseas limit')
  if(!r.WICKETKEEPER)tags.push('No keeper')
  if((r.BOWLER||0)<(s.plan.targets?.BOWLER??4))tags.push('Below bowling target')
  const values=[['Funds left',price(t.purse)],['Spent',price((t.budget??s.settings.budget)-t.purse)],['Per slot',a.slots?price(t.purse/a.slots):'—']]
  return `<span class="clubLine">${crest(t)}<span><small>Bidder #${t.number}${t.id===s.me?' · You':''}</small><strong>${t.name}</strong></span></span>
   <span class="clubCash">${values.map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('')}</span>
   <span class="pickTop"><strong>${a.total}/25 players</strong><span>${a.slots} slots left</span></span>
   <progress aria-label="Progress to minimum squad" max="18" value="${Math.min(a.total,18)}"></progress>
   <span>${a.indian} Indian · ${a.foreign}/8 overseas · ${a.foreignSlots} OS left</span>
   <span class="roleStrip">${targetKeys.map(k=>'<span>'+names[k]+' <b>'+(r[k]||0)+'</b></span>').join('')}</span>
   <span class="advice">${Math.min(100,Math.floor(a.total/18*100))}% of minimum · ${tags.join(' · ')}${s.settings.ipl?'':' · Legacy rules'}</span>`
 }
 function compare(){
  return '<div class="clubGrid">'+s.teams.map(t=>'<button class="pick clubCard" data-page="team:'+t.id+'">'+metrics(t)+'</button>').join('')+'</div><p>Role targets are advisory. Select a team to inspect purchases.</p>'
 }
 function explore(t){
  const purchases=owned(t)
  const squad=roles.map(role=>{
   const items=purchases.filter(h=>h.profile.role===role)
   return '<h3>'+names[role]+' · '+items.length+'</h3>'+(items.length?grid(items.map(h=>tile(data.lots[h.pos],'Purchase '+(purchases.indexOf(h)+1))).join('')):'')
  }).join('')
  return '<div class="teamActions">'+btn('funds:'+t.id,'Funds remaining')+btn('squad:'+t.id,'Squad list')+btn('all','Compare teams')+'</div>'+
   '<div class="teamLayout"><div class="clubCard">'+metrics(t)+'</div><div class="teamRoster">'+
   (t.id===s.me?planner(t,purchases):'')+(purchases.length?squad:empty('No purchases yet. Signed players will appear here by role.'))+'</div></div>'
 }
 function planner(t,purchases){
  const goals=targetDraft||s.plan.targets||{BATTER:4,BOWLER:4,WICKETKEEPER:1,'ALL-ROUNDER':2,FA:1,SP:1}
  const missing=targetKeys.map(k=>[k,goals[k]-(t.squad.roles[k]||0)]).filter(([,n])=>n>0)
  const players=purchases.map(h=>h.profile)
  const xi=draft||s.plan.xi||{ids:[]}
  const choices=(key,list)=>'<label>'+key+'<select name="'+key+'" required><option value="">Choose</option>'+list.map(p=>'<option value="'+p.id+'" '+(xi[key]===p.id?'selected':'')+'>'+p.name+'</option>').join('')+'</select></label>'
  return '<div class="planBox"><small>My targets</small><br>'+(missing.map(([k,n])=>names[k]+' +'+n).join(' · ')||'Targets met')+
   '<details '+(editing?'open':'')+'><summary>Edit advisory targets</summary><form id="targets">'+targetKeys.map(k=>'<label>'+names[k]+'<input required type="number" min="0" max="25" name="'+k+'" value="'+goals[k]+'"></label>').join('')+'<button>Save targets</button></form></details>'+
   '</div><details class="planBox" '+(draft?'open':'')+'><summary>Playing XI · private</summary><p>Choose 11 starters with up to four overseas. Suggestions rank by recorded appearances and include a keeper.</p>'+
   '<button id="suggest" class="alt">Suggest XI</button><form id="xi">'+players.map(p=>'<label><input type="checkbox" name="ids" value="'+p.id+'" '+(xi.ids.includes(p.id)?'checked':'')+'> '+p.name+' · '+origin(p)+'</label>').join('')+
   choices('captain',players)+choices('keeper',players.filter(p=>p.role==='WICKETKEEPER'))+'<button>Save XI</button></form></details>'
 }
 body.onclick=e=>{
  if(e.target.id!=='suggest')return
  const choice=suggestion(owned(team(s.me)).map(h=>h.profile))
  if(!choice)return note('Need 11 eligible players including a keeper and at least seven Indians.')
  draft=choice;draw()
 }
 body.oninput=e=>{
  const form=e.target.form
  if(!form)return
  const fields=new FormData(form)
  if(form.id==='xi')draft={ids:fields.getAll('ids'),captain:fields.get('captain'),keeper:fields.get('keeper')}
  else if(form.id==='targets'){
   targetDraft=Object.fromEntries([...fields].map(([k,n])=>[k,+n]))
   editing=true
  }
 }
 body.onsubmit=e=>{
  e.preventDefault()
  const form=new FormData(e.target)
  if(e.target.id==='xi'){
   draft={ids:form.getAll('ids'),captain:form.get('captain'),keeper:form.get('keeper')}
   act('xi',draft)
  }else act('targets',Object.fromEntries([...form].map(([k,n])=>[k,+n])))
 }
 return {open,update}
}