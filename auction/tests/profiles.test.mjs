import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {records} from '../shared/records.mjs'
import {career,record,photoURL,portrait} from '../shared/profiles.mjs'
const read=name=>readFileSync(new URL('../'+name,import.meta.url))
const players=JSON.parse(read('shared/players.json'))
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
  if(p.id==='ipl27-49'||r.photo.format==='jpg')assert.equal(img.readUInt16BE(0),0xffd8)
  else assert.equal(img.toString('ascii',8,12),'WEBP')
  assert.ok(r.photo.author&&r.photo.file&&r.photo.license)
  assert.match(r.photo.url,/^https:\/\//)
  assert.match(portrait(p),/loading="lazy"/)
 }else assert.equal(photoURL(p),'')
}
assert.equal(ids.size,246)
assert.equal(photos,113)
assert.equal(international,14)
for(const i of [50,65,109,132,134,146,150,157,233]){
 const p=players[i-1]
 assert.equal(photoURL(p),'/auction/portraits/'+p.id+'.webp')
 assert.match(career(p),/Wikimedia Commons/)
}
const warner=players.find(p=>p.name==='David Warner')
assert.match(career(warner),/https:\/\/www\.flickr\.com\/photos\/28990363@N05\/6319536369/)
assert.match(career(warner),/NAPARAZZI/)
assert.match(career(warner),/CC BY-SA 2.0/)
assert.doesNotMatch(career(warner),/Wikimedia Commons/)
assert.equal(photoURL(null),'')
for(const p of players.slice(256)){
 const photo=record(p)?.photo
 if(!photo)continue
 assert.ok(photo.cropped)
 assert.match(career(p),/Cropped and resized/)
 assert.ok(read(photoURL(p).slice('/auction/'.length)).length<60000)
 assert.equal(photoURL({...p,country:'Other'}),'')
}
assert.equal(record({...players[0],name:'Other'}),null)
assert.equal(photoURL({...players[0],id:'ipl26-1'}),'')
assert.equal(records['ipl27-4'].stats.runs,9336)
assert.match(career(players[0]),/4\/6/)
assert.match(career(players[75]),/original catalogue lists 102/)
console.log('PASS player profiles, 246 IPL records, 14 T20I records, 113 credited local photos, mystery and legacy fallback')
