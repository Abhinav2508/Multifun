import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {reserve,feasibility,outlook,bestXI,score} from '../shared/rules.mjs'
const require=createRequire(import.meta.url)
const players=require('../shared/players.json'),squad=require('../server/squad')
const cfg={budget:10000,minimum:18,capacity:10}
assert.equal(feasibility(players,cfg),'')
assert.ok(feasibility(players,{...cfg,budget:500}))
assert.ok(feasibility(players.slice(0,40),cfg))
assert.equal(reserve([{country:'UK',base:10},{country:'India',base:30}],1,0),30)
assert.equal(reserve([],1,1),Infinity)
const t={players:players.slice(0,17),purse:2000}
t.squad=squad.summary(t.players)
assert.equal(score(t,cfg).eligible,false)
assert.equal(outlook(t,players[17],[],18).limit,2000)
t.players=players.filter(p=>p.country==='India').slice(0,18)
t.squad=squad.summary(t.players)
assert.ok(score(t,cfg).eligible)
assert.equal(bestXI(players).length,11)
assert.ok(bestXI(players).filter(p=>p.country!=='India').length<=4)
console.log('PASS v2 qualification, reserve, feasibility, squad scoring and XI')

const line=bestXI(players)
const xi={ids:line.map(p=>p.id),keeper:line.find(p=>p.role==='WICKETKEEPER').id,captain:line[0].id,vice:line[1].id,impact:players.find(p=>!line.includes(p)).id}
assert.deepEqual(squad.validate(players,xi,assert),xi)
assert.throws(()=>squad.validate(players,{...xi,vice:xi.captain},assert))
assert.throws(()=>squad.validate(players,{...xi,impact:xi.keeper},assert))
console.log('PASS XI order, vice captain, bench impact')

import {awards,reportCards} from '../shared/awards.mjs'
import {form} from '../shared/form.mjs'
import {records} from '../shared/records.mjs'
for(const [id,years] of Object.entries(form)){
 assert.ok(records[id].stats)
 for(const key of ['matches','runs','wickets']){
  assert.ok(Object.values(years).reduce((n,x)=>n+(x[key]||0),0)<=(records[id].stats[key]||0))
 }
}
const result={me:'a',teams:[{...t,id:'a',name:'Aces'}],history:[{team:'a',profile:players[0],count:4,amount:50}],progress:{scores:{a:score(t,cfg)}}}
assert.ok(awards(result).some(([k])=>k==='Bidding battle'))
assert.match(reportCards(result),/Download squad PNG/)
console.log('PASS recent form reconciles with IPL records, report and awards')

const {biddingWar,targetWarning,extended}=await import('../shared/social.mjs')
const fight={status:'RUNNING',progress:{phase:'OPEN'},bids:['a','b','a','b'].map(bidder=>({bidder}))}
assert.equal(biddingWar(fight),false)
fight.bids.push({bidder:'a'})
assert.equal(biddingWar(fight),true)
fight.progress.phase='SOLD'
assert.equal(biddingWar(fight),false)
assert.equal(targetWarning(0,500,50,String),'')
assert.equal(targetWarning(600,500,50,String),'')
assert.match(targetWarning(550,500,50,String),/Near target/)
assert.match(targetWarning(500,500,50,String),/At target/)
assert.match(targetWarning(500,550,50,String),/Above target by 50/)
assert.equal(extended(fight,{...fight,settings:{extension:true,reset:true}}),false)
console.log('PASS bidding war start and stop, private ceiling thresholds and clock priority')

const {nextBid}=require('../server/engine')
const slabs={increments:'slabs',step:50}
for(const base of [30,75,100,125,150,200])assert.equal(nextBid(slabs,{},base),base)
for(const [amount,next] of [[30,35],[95,100],[100,110],[125,130],[130,140],[190,200],[200,220],[480,500],[500,525],[525,550]]){
 assert.equal(nextBid(slabs,{amount},30),next)
}
assert.equal(nextBid({step:50},{amount:125},125),175)
assert.equal(nextBid({step:50},{amount:125,step:25},125),150)
console.log('PASS slab boundaries, first bid, rounding, legacy step and market crash')

// An aggregate budget can hide an impossible split between teams.
assert.match(feasibility([30,30,30,500].map(base=>({country:'India',base})),{capacity:2,minimum:2,budget:500}),/Purses/)

const {readFileSync}=require('node:fs')
const seed=readFileSync(new URL('../db/seed-338.sql',import.meta.url),'utf8')
assert.deepEqual(JSON.parse(seed.split('$players$')[1]),players.slice(256))
console.log('PASS seed matches all 82 new profiles and individual purse feasibility')
