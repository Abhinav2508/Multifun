const assert=require('node:assert/strict')
const server=require('../server')
const {deck,categories,levels}=require('../bluff/questions')
const bluff=require('../bluff/bluff')
const realNow=Date.now
let offset=0
Date.now=()=>realNow()+offset
server.listen(0,'127.0.0.1',async()=>{
 const url='http://127.0.0.1:'+server.address().port
 async function request({code,token,rev},action='poll',value){
  return (await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({code,token,rev,action,value,score:999999})})).json()
 }
 async function send(...args){
  const x=await request(...args)
  assert.ok(!x.error,x.error)
  return x
 }
 const denied=async(...args)=>assert.ok((await request(...args)).error,args[1])
 try{
  assert.equal(new Set(deck.map(q=>q.text)).size,120)
  for(const category of categories)for(const level of levels){
   const r={people:[{},{bot:true},{bot:true}],practice:true,settings:{categories:[category],level,powers:true}}
   const phase=(r,state)=>r.state=state
   bluff.start(r,phase)
   const seen=new Set()
   for(let i=0;i<5;i++){
    assert.equal(r.q.category,category)
    assert.equal(r.q.level,level)
    seen.add(r.q.text)
    for(const alias of [r.q.answer,...r.q.aliases])assert.throws(()=>bluff.action(r,r.people[0],true,'answer',alias,phase))
    bluff.action(r,r.people[0],true,'answer','My bluff',phase)
    assert.equal(new Set(r.options).size,4)
    bluff.advance(r,phase);bluff.advance(r,phase)
   }
   assert.equal(seen.size,5)
  }
  for(const path of ['/','/questions.js','/bluff.js','/Practice.html','/bluff-ui.js']){
   const html=await (await fetch(url+path)).text()
   assert.ok(!html.includes('Tungsten')&&!html.includes('Wolfram'))
  }
  const room={people:[{},{},{}],settings:{categories,level:'Easy',powers:false}}
  const phase=(r,state)=>r.state=state
  bluff.start(room,phase)
  assert.throws(()=>bluff.action(room,room.people[0],true,'power','double',phase))
  const previous=[room.q,...room.deck]
  previous.forEach(q=>room.used.add(q))
  bluff.start(room,phase)
  assert.ok([room.q,...room.deck].every(q=>!previous.includes(q)))
  let a=await send({},'create','Alice')
  const join=name=>send({code:a.code},'join',name)
  let b=await join('Ben'),c=await join('Chen'),d=await join('Dev')
  const config={categories:['Science'],level:'Hard',powers:true}
  await denied(b,'settings',config)
  await denied(a,'settings',{...config,categories:[]})
  a=await send(a,'settings',config)
  a=await send(a,'start')
  ;[b,c,d]=await Promise.all([b,c,d].map(x=>send(x)))
  for(const x of [a,b,c,d]){
   assert.deepEqual(x.question,a.question)
   assert.equal(x.question.length,2)
   assert.equal(x.options,undefined)
   assert.equal(x.question[0],'Science')
  }
  await denied(a,'power','hint')
  await denied(a,'power','shield')
  a=await send(a,'power','double')
  await denied(a,'power','double')
  await send(a,'answer','Fake A')
  await denied(a,'answer','Second')
  await denied(b,'answer','fake-a')
  assert.equal((await send(b)).answer,'')
  await Promise.all([b,c,d].map(x=>send(x,'answer','Fake '+x.me[0])))
  ;[a,b,c,d]=await Promise.all([a,b,c,d].map(x=>send(x)))
  for(const x of [a,b,c,d]){
   assert.equal(x.state,'vote')
   assert.deepEqual([...x.options].sort(),[...a.options].sort())
   assert.deepEqual((await send(x)).options,x.options)
   assert.ok(!x.results&&!x.vote&&!x.people.some(p=>p.vote||p.answer||p.token))
  }
  assert.notDeepEqual(a.options,b.options)
  const truth=a.options.find(x=>!x.startsWith('Fake'))
  await denied(a,'vote','Fake A')
  await denied(a,'vote','unknown')
  a=await send(a,'power','hint')
  assert.ok(a.hint&&!(await send(b)).hint)
  await denied(a,'power','hint')
  a=await send(a,'power','eliminate')
  assert.equal(a.options.length,4)
  assert.ok(a.options.includes(truth)&&a.options.includes('Fake A'))
  await denied(a,'vote',b.options.find(v=>!a.options.includes(v)))
  await denied(a,'power','eliminate')
  await send(b,'react','🔥')
  assert.equal((await send(a)).reactions[0].emoji,'🔥')
  await denied(b,'react','😂')
  await denied(a,'react','test')
  const spectator=await join('Fan')
  assert.ok(spectator.watching)
  await denied(spectator,'vote',truth)
  await denied(spectator,'power','hint')
  await send(a,'vote',truth)
  await denied(a,'vote',truth)
  const progress=await send(b)
  assert.ok(progress.people[0].ready&&!progress.results)
  assert.equal(progress.people[0].score,0)
  const votes=await Promise.all([b,c,d,d].map(x=>request(x,'vote','Fake A')))
  assert.equal(votes.filter(x=>x.error).length,1)
  a=await send(a)
  assert.equal(a.state,'reveal')
  assert.equal(a.people[0].score,2500)
  assert.deepEqual(a.people[0].breakdown,{correct:true,hits:3,bonus:250,extra:1000})
  assert.equal(a.people[0].bluffs,1)
  assert.equal(a.people[0].fooled,3)
  assert.equal(a.people[0].correct,1)
  assert.equal(a.results.find(x=>x.by==='Alice').voters.length,3)
  assert.deepEqual((await send(b)).results,a.results)
  await denied(d,'vote',truth)
  await send(a,'react','👀')
  a=await send(a,'next')
  await denied(a,'power','double')
  await send(a,'answer','Ghost')
  await send(a,'leave')
  b=await send(b)
  assert.ok(b.host)
  offset+=46000
  b=await send(b)
  assert.equal(b.state,'vote')
  assert.ok(b.options.includes('Ghost'))
  await Promise.all([c,d,spectator].map(x=>send(x)))
  offset+=26000
  b=await send(b)
  assert.equal(b.state,'reveal')
  assert.equal(b.results.find(o=>o.a==='Ghost').by,'Alice')
  assert.equal((await send(b)).people[0].score,0)
  // Keep the host connected while the others time out.
  offset+=35000
  await send(b)
  await new Promise(done=>setTimeout(done,650))
  assert.equal((await send(b)).state,'lobby')
  await denied(c,'poll')
  console.log('PASS: 120 prompts, aliases, private ballots, power limits, reactions, concurrent scoring, spectators, timeout and host transfer')
 }finally{Date.now=realNow;server.close()}
})
