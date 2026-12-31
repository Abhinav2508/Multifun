import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {reserve,feasibility,outlook,bestXI,score} from './rules.mjs'
const require=createRequire(import.meta.url)
const players=require('./players.json'),squad=require('./squad')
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

import {awards,reportCards} from './awards.mjs'
import {form} from './form.mjs'
import {records} from './records.mjs'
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
