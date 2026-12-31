const assert=require('node:assert/strict')
const sketch=require('../sketch/sketch')
const {more,strokes}=require('../sketch/bot')
const norm=s=>s.toLowerCase().replace(/ /g,'')
const original=Date.now
let now=100000
Date.now=()=>now
function room(count,difficulty){
 const people=[{name:'Host'},...Array.from({length:count},(_,i)=>({name:'Bot '+i,bot:true}))]
 const r={people,difficulty}
 sketch.start(r)
 return r
}
try{
 const times=[]
 for(const difficulty of ['easy','normal','hard']){
  const r=room(1,difficulty)
  r.choices=['triangle','flag','circle']
  sketch.action(r,r.artist,'pick','triangle',norm)
  times.push(r.bots[0].nextGuess-now)
  now+=10000
  sketch.tick(r,norm)
  assert.equal(r.log.length,0,'No bot guesses on blank canvas')
  sketch.action(r,r.artist,'ink',strokes(more.square),norm)
  sketch.tick(r,norm)
  assert.equal(r.log[0].text,'square','Bot responds to visible drawing instead of secret word')
  assert.equal(r.artist.score,0)
 }
 assert.ok(times[0]>times[1]&&times[1]>times[2])
 const r=room(5,'normal')
 const [host,...bots]=r.people
 const order=[...r.people,...r.people]
 assert.equal(r.total,12)
 r.choices=['square','star','heart']
 sketch.action(r,host,'pick','square',norm)
 sketch.action(r,host,'ink',[[100,100,'#a084fd',9,1,'solidRect',400,400]],norm)
 assert.equal(new Set(bots.map(b=>b.nextGuess)).size,5)
 for(const [i,b] of bots.entries()){
  now=b.nextGuess
  sketch.tick(r,norm)
  assert.equal(r.log.length,i+1)
  assert.equal(r.log.at(-1).who,b.name)
  assert.equal(b.solved,true)
  assert.equal(b.gain,100+Math.ceil((75000-(now-r.started))/750))
  assert.equal(b.score,b.gain)
  assert.equal(host.score,(i+1)*50)
 }
 assert.equal(r.state,'show')
 const styles=new Set()
 for(let i=1;i<order.length;i++){
  sketch.action(r,host,'next',null,norm)
  assert.equal(r.artist,order[i])
  assert.equal(r.n,i+1)
  assert.equal(r.log.length,0)
  assert.ok(r.people.every(p=>!p.solved&&p.gain===0))
  if(r.artist.bot){
   assert.equal(r.state,'draw')
   assert.equal(r.artist.nextGuess,Infinity)
   const times=bots.filter(b=>b!==r.artist).map(b=>b.nextGuess)
   assert.equal(new Set(times).size,4)
   const before=r.artist.score
   assert.ok(r.ink.length>0)
   assert.throws(()=>sketch.action(r,host,'ink',[[1,2,0,4,1]],norm))
   assert.throws(()=>sketch.action(r,r.artist,'guess',r.word,norm))
   styles.add(r.artist.style.pace)
   now+=18000
   sketch.tick(r,norm)
   assert.equal(r.state,'draw','Bots cannot end the turn while the human is guessing')
   assert.ok(r.log.length&&r.log.every(m=>m.who!==r.artist.name))
   assert.ok(r.ink.every(pt=>pt[2]===r.artist.style.color&&pt[3]===r.artist.style.width))
   const successes=r.log.filter(m=>m.solved).length
   sketch.action(r,host,'guess',r.word,norm)
   assert.equal(r.artist.score,before+50*(successes+1))
  }else{
   assert.equal(r.ink.length,0)
   sketch.advance(r)
   assert.equal(Math.min(...bots.map(b=>b.nextGuess)),bots[1].nextGuess,'Rotate first guess on the second human turn')
   sketch.advance(r)
  }
  assert.equal(r.state,'show')
 }
 assert.equal(styles.size,5)
 sketch.advance(r)
 assert.equal(r.state,'finish')
 sketch.start(r)
 assert.equal(r.artist,host)
 assert.equal(r.n,1)
 assert.equal(r.total,12)
 assert.ok(r.people.every(p=>p.score===0))
 console.log('PASS: difficulty, staggered guesses, five artists, scoring, twelve turns, finish and rematch')
}finally{Date.now=original}
