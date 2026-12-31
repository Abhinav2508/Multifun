const server=require('../server'),assert=require('node:assert/strict')
const {more,strokes,classifier}=require('../sketch/bot')
const rank=classifier(more)
for(const [word,example] of Object.entries(more)){
 const sample=strokes(example).map(([x,y,...rest])=>[Math.round(x*.65+35),Math.round(y*.6+51),...rest])
 assert.equal(rank(sample)[0].word,word)
}
assert.equal(rank([]).length,0)
server.listen(0,'127.0.0.1',async()=>{
 const url='http://127.0.0.1:'+server.address().port
 const control=new AbortController()
 try{
  const post=q=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(q),signal:control.signal})
  async function call(p,action='poll',value){
   const {token,rev,code}=p
   const x=await (await post({token,rev,code,action,value,mode:'sketch'})).json()
   assert.ok(!x.error,x.error)
   Object.assign(p,{token:x.token,rev:x.rev,code:x.code})
   return x
  }
  const a={},b={}
  await call(a,'create','Arun')
  b.code=a.code
  await call(b,'join','Kim')
  await call(a,'addBot')
  assert.equal((await call(b)).people.length,3)
  await call(a,'removeBot')
  const turn=await call(a,'start')
  const word=turn.choices[0]
  await call(a,'pick',word)
  const guess=await call(b)
  assert.equal(guess.word,undefined)
  const resp=await post({...b,action:'watch'})
  const reader=resp.body.pipeThrough(new TextDecoderStream()).getReader()
  assert.equal(JSON.parse((await reader.read()).value).connected,true)
  const part=[[90,30,1,9,1],[100,30,1,9,0]]
  const t=Date.now()
  await call(a,'ink',part)
  const received=JSON.parse((await reader.read()).value)
  assert.deepEqual(received.ink,part)
  console.log('PASS: unpolled live delivery, first partial stroke received in',Date.now()-t,'ms on localhost')
  const {Surface,shapes}=require('../sketch/drawing')
  const canvas=new Surface().replay(part)
  let cursor=part.length
  const strokesAndShapes=[
   [[101,31,'#1a2b3c',4,0],[140,70,'#1a2b3c',4,0]],
   [[100,100,8,4,1,'rect',300,300],[150,150,'#12bc56',4,1,'fill']],
   ...shapes.map((tool,i)=>[[150,150,i,9,1,tool,245,235]]),
   [[130,130,11,32,1],[224,224,11,32,0]]
  ]
  for(const batch of strokesAndShapes){
   const ack=await call(a,'ink',batch)
   const packet=JSON.parse((await reader.read()).value)
   assert.equal(packet.epoch,guess.epoch)
   assert.equal(packet.offset,cursor)
   assert.equal(packet.rev,guess.rev)
   assert.deepEqual(packet.ink,batch)
   cursor+=packet.ink.length
   canvas.replay(packet.ink)
   assert.deepEqual(canvas.pixels,new Surface().replay(ack.ink).pixels)
  }
  const snapshot=await call(b,'poll')
  assert.equal(snapshot.offset,0)
  assert.deepEqual(new Surface().replay(snapshot.ink).pixels,canvas.pixels)
  console.log('PASS: ordered live drawing events and pixel-identical replay')
  const g=await call(b,'guess','wrong')
  assert.equal(g.state,'draw')
  const sketch=await call(a,'ink',[[104,48,1,9,0]])
  assert.equal(sketch.log[0].text,'wrong')
  await new Promise(done=>setTimeout(done,270))
  assert.equal((await call(b,'guess',word)).state,'show')
  await call(b,'leave')
  const solo={}
  const room=await call(solo,'solo','Player')
  assert.equal(room.people[1].bot,true)
  const {choices}=await call(solo,'start')
  const target=choices.find(w=>more[w])
  await call(solo,'pick',target||choices[0])
  await call(solo,'ink',strokes(more[target||'triangle']))
  await new Promise(done=>setTimeout(done,3950))
  const x=await call(solo)
  assert.equal(x.log[0].who,'Pixel')
  if(target)assert.equal(x.state,'show')
  else assert.equal(x.log[0].text,'triangle')
  console.log('PASS: live guesses while drawing, bot controls, shape ranking and timed bot response',x.log)
 }finally{control.abort();server.closeAllConnections();server.close()}
})
