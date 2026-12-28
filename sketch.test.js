const server=require('./server'),assert=require('node:assert/strict')
server.listen(0,'127.0.0.1',async()=>{
 try{
  const url='http://127.0.0.1:'+server.address().port
  const people=[]
  async function api(g,action='poll',value,more={}){
   const {token,code,rev}=g
   const result=await (await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,token,rev,action,value,...more})})).json()
   if(!result.error)Object.assign(g,{...result})
   return result
  }
  async function send(...args){const x=await api(...args);assert.ok(!x.error,x.error);return x}
  let a={},b={},c={}
  await send(a,'create','A',{mode:'sketch'})
  for(const [p,name] of [[b,'B'],[c,'C']])await send(p,'join',name,{code:a.code})
  people.push(a,b,c)
  assert.ok((await api(b,'start')).error)
  await send(a,'start')
  for(let i=0;i<6;i++){
   const artist=people[i%3],one=people[(i+1)%3],two=people[(i+2)%3]
   const {choices}=await send(artist)
   assert.equal(choices.length,3)
   assert.equal((await send(one)).choices,undefined)
   assert.ok((await api(one,'pick',choices[0])).error)
   const word=choices[1]
   await send(artist,'pick',word)
   const hidden=await send(two)
   assert.equal(hidden.word,undefined)
   assert.equal(hidden.choices,undefined)
   assert.ok((await api(two,'ink',[[1,2,0,4,1]])).error)
   assert.ok((await api(artist,'guess',word)).error)
   await send(artist,'ink',[[10,20,1,4,1],[20,40,1,4,0]])
   const shot=await send(one)
   assert.equal(shot.ink.length,2)
   await send(artist,'ink',[[13,34,4,9,1]])
   const diff=await send(one,'poll',null,{epoch:shot.epoch,cursor:2})
   assert.equal(diff.ink.length,1)
   await send(artist,'undo')
   const fixed=await send(one,'poll',null,{epoch:shot.epoch,cursor:3})
   assert.equal(fixed.offset,0);assert.equal(fixed.ink.length,2)
   await send(artist,'clear')
   assert.equal((await send(two)).ink.length,0)
   const guess=await send(one,'guess',word.toUpperCase())
   assert.equal(guess.solved,true)
   assert.equal(guess.state,'draw')
   const unseen=await send(two)
   assert.ok(!JSON.stringify(unseen.log).includes(word))
   assert.equal(unseen.word,undefined)
   const result=await send(two,'guess',word)
   assert.equal(result.state,'show')
   assert.equal(result.word,word)
   assert.equal(result.people.find(p=>p.name===artist.me).gain,100)
   await send(a)
   await send(a,'next')
  }
  assert.equal(a.state,'finish')
  await send(a,'back')
  await send(a,'mode')
  assert.equal((await send(b)).mode,'bluff')
  await send(a,'mode')
  await send(a,'start')
  await send(a,'leave')
  const promoted=await send(b)
  assert.ok(promoted.host);assert.equal(promoted.artist,'B')
  await send(c)
  await send(c,'leave')
  assert.equal((await send(b)).state,'lobby')
  let solo={}
  await send(solo,'practice','Solo',{mode:'sketch'})
  await send(solo,'pick',solo.choices[0])
  await send(solo,'skip')
  const puzzle=await send(solo,'next')
  assert.ok(puzzle.ink.length>0);assert.equal(puzzle.word,undefined)
  await send(solo,'guess','wrong guess')
  assert.equal(solo.log[0].text,'wrong guess')
  await send(solo,'skip')
  assert.ok(solo.word)
  console.log('PASS: six turns, hidden words, live strokes, undo, clear, guesses, score, room switching, departures, practice')
 }finally{server.close()}
})
