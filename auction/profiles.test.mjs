import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {records} from './records.mjs'
import {career,record,photoURL,portrait} from './profiles.mjs'
const read=name=>readFileSync(new URL(name,import.meta.url))
const players=JSON.parse(read('players.json'))
const ids=new Set()
let photos=0,international=0
for(const p of players){
 const r=record(p)
 if(!r)assert.ok(!p.ipl)
 assert.doesNotMatch(career(p),/undefined|NaN|Infinity/)
 if(r?.stats){
  assert.ok(!ids.has(r.cricsheet))
  ids.add(r.cricsheet)
  assert.ok(r.stats.matches>0)
  assert.ok((r.stats.best||0)<=(r.stats.runs||0))
  assert.ok((r.stats.bw||0)<=(r.stats.wickets||0))
 }
 if(r?.t20i){
  international++
  assert.ok(!r.stats&&!ids.has(r.cricsheet))
  assert.equal(r.t20i.matches,p.t20)
  assert.match(career(p),/T20 internationals/)
  assert.doesNotMatch(career(p),/IPL ·|original catalogue lists/)
 }
 if(r?.photo){
  photos++
  const img=read(photoURL(p).slice('/auction/'.length))
  if(p.id==='ipl27-49')assert.equal(img.readUInt16BE(0),0xffd8)
  else assert.equal(img.toString('ascii',8,12),'WEBP')
  assert.ok(r.photo.author&&r.photo.file&&r.photo.license)
  assert.match(r.photo.url,/^https:\/\//)
  assert.match(portrait(p),/loading="lazy"/)
 }else assert.equal(photoURL(p),'')
}
assert.equal(ids.size,208)
assert.equal(photos,93)
assert.equal(international,9)
for(const i of [50,65,109,132,134,146,150,157,233]){
 const p=players[i-1]
 assert.equal(photoURL(p),'/auction/portraits/'+p.id+'.webp')
 assert.match(career(p),/Wikimedia Commons/)
}
assert.equal(photoURL(null),'')
assert.equal(record({...players[0],name:'Other'}),null)
assert.equal(photoURL({...players[0],id:'ipl26-1'}),'')
assert.equal(records['ipl27-4'].stats.runs,9336)
assert.match(career(players[0]),/4\/6/)
assert.match(career(players[75]),/original catalogue lists 102/)
console.log('PASS player profiles, 208 IPL records, 9 T20I records, 93 credited local photos, mystery and legacy fallback')
