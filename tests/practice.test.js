const assert=require('node:assert/strict')
const server=require('../server')
server.listen(0,'127.0.0.1',async()=>{
 try{
  let game={}
  async function send(action,value){
   const {rev,code,token}=game
   const response=await fetch('http://127.0.0.1:'+server.address().port,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,value,rev,code,token})})
   game=await response.json()
   assert.ok(!game.error,game.error)
  }
  await send('practice','Pixel')
  assert.equal(game.people.filter(p=>p.bot).length,2)
  assert.equal(new Set(game.people.map(p=>p.name)).size,3)
  for(let round=1;round<=5;round++){
   assert.equal(game.n,round)
   await send('answer','Test bluff')
   assert.equal(game.options.length,4)
   await send('vote',game.options.find(a=>a!==game.answer))
   assert.equal(game.state,'reveal')
   assert.equal(game.results.flatMap(o=>o.voters).length,3)
   await send('next')
  }
  assert.equal(game.state,'finish')
  await send('start')
  assert.equal(game.n,1)
  await send('leave')
  assert.deepEqual(game,{})
  console.log('PASS: solo practice, five rounds, rematch and exit')
 }finally{server.close()}
})
