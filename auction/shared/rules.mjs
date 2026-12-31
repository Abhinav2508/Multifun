import {record} from './profiles.mjs'
import {form} from './form.mjs'

const indian=p=>p.country==='India'
const clamp=x=>Math.max(0,Math.min(1,x))
const sum=xs=>xs.reduce((n,x)=>n+x,0)
const mean=xs=>sum(xs)/(xs.length||1)
const byCost=(a,b)=>a.base-b.base

// Minimum possible cost, assuming no rival bids. Infinity means too few eligible lots.
export function reserve(pool,needed,overseas){
 if(needed<=0)return 0
 let cost=0
 for(const p of [...pool].sort(byCost)){
  if(!indian(p)&&overseas--<=0)continue
  cost+=p.base
  if(--needed===0)return cost
 }
 return Infinity
}
export function feasibility(pool,cfg){
 const size=cfg.minimum*cfg.capacity
 if(pool.length<size)return 'Need at least '+size+' players for '+cfg.capacity+' teams.'
 // An individually unaffordable player cannot count toward the supply,
 // even when other teams have spare cash in the aggregate.
 const eligible=pool.filter(p=>p.base<=cfg.budget)
 const floor=reserve(eligible,size,8*cfg.capacity)
 if(eligible.length<size)return 'Purses cannot cover enough available players.'
 if(!Number.isFinite(floor))return 'Too few Indian players for the overseas limit.'
 if(floor>cfg.capacity*cfg.budget||reserve(eligible,cfg.minimum,8)>cfg.budget)return 'Purses cannot cover the cheapest eligible squads.'
 // At least one squad must take a player at the cutoff price or higher.
 const prices=eligible.map(p=>p.base).sort((a,b)=>a-b)
 if(prices[size-1]+sum(prices.slice(0,cfg.minimum-1))>cfg.budget)return 'Purses cannot cover the last required player and a minimum squad.'
 return ''
}
export function outlook(team,p,pool,minimum){
 const need=minimum-team.squad.total-1
 const floor=reserve(pool,need,team.squad.foreignSlots-(indian(p)?0:1))
 return {floor,limit:team.purse-floor}
}

// Shrink small samples towards a neutral rating. No inferred player stats.
function performance(p,s){
 if(!s)return .5
 const weight=n=>n/(n+120)
 const bat=.5+weight(s.balls||0)*(clamp(.5*(s.runs||0)/Math.max(1,s.balls)/1.65+.5*(s.runs||0)/Math.max(1,s.out||0)/45)-.5)
 const bowl=.5+weight(s.bowled||0)*(clamp(.5*(s.wickets||0)*20/Math.max(1,s.bowled)+.5*(12-6*(s.conceded||0)/Math.max(1,s.bowled))/6)-.5)
 return p.role==='BOWLER'?bowl:p.role==='ALL-ROUNDER'?(bat+bowl)/2:bat
}
export function ability(p){
 const r=record(p)
 const quality=performance(p,r?.stats||r?.t20i)
 const seasons=r?.stats?Object.values(form[p.id]||{}):[]
 const recent=seasons.length?mean(seasons.map(s=>performance(p,s))):.5
 return {quality,recent,value:Math.round(30+1450*clamp((quality*.7+recent*.3-.35)/.55)**2)}
}
export function bestXI(players){
 const ranked=[...players].sort((a,b)=>ability(b).value-ability(a).value)
 const chosen=[]
 function add(p){
  if(!p||chosen.includes(p)||chosen.length>=11)return
  if(!indian(p)&&chosen.filter(x=>!indian(x)).length>=4)return
  chosen.push(p)
 }
 add(ranked.find(p=>p.role==='WICKETKEEPER'))
 for(const [role,n] of [['BOWLER',3],['BATTER',3],['ALL-ROUNDER',1]]){
  for(const p of ranked.filter(p=>p.role===role)){
   if(chosen.filter(x=>x.role===role).length>=n)break
   add(p)
  }
 }
 ranked.forEach(add)
 return chosen
}
export function score(t,cfg){
 const squad=t.players
 const xi=t.plan?.xi?.ids?.map(id=>squad.find(p=>p.id===id))||bestXI(squad)
 const bench=squad.filter(p=>!xi.includes(p))
 const role=k=>xi.filter(p=>p.role===k).length
 const coverage=mean([clamp(role('BATTER')/3),clamp(role('BOWLER')/3),clamp(role('ALL-ROUNDER')/2),clamp(role('WICKETKEEPER'))])
 const total=t.budget??cfg.startingBudgets?.[t.id]??cfg.budget
 const spent=total-t.purse
 const completion=clamp(squad.length/cfg.minimum)
 const parts={
  Quality:40*sum(xi.map(p=>ability(p).quality))/11,
  Balance:20*coverage,
  Form:15*sum(xi.map(p=>ability(p).recent))/11,
  Bench:10*sum(bench.map(p=>ability(p).quality).sort((a,b)=>b-a).slice(0,7))/7,
  Value:10*completion*clamp(sum(squad.map(p=>ability(p).value))/(2*Math.max(1,spent))),
  Budget:5*completion*clamp(t.purse/(total*.1))
 }
 for(const k in parts)parts[k]=Math.round(parts[k]*10)/10
 return {parts,total:Math.round(sum(Object.values(parts))),eligible:squad.length>=cfg.minimum&&t.squad.total<=25&&t.squad.foreign<=8}
}
