const server=require('../server'),assert=require('node:assert/strict')
server.listen(0,'127.0.0.1',async()=>{
try{
const call=async(g,action,value)=> (await fetch('http://127.0.0.1:'+server.address().port,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...g,action,value})})).json()
let a=await call({},'create','A'),b=await call({code:a.code},'join','B'),c=await call({code:a.code},'join','C')
assert.ok((await call(b,'start')).error)
a=await call(a,'start')
for(let n=1;n<=5;n++){
assert.equal(a.n,n)
for(const p of [a,b,c])await call(await call(p,'poll'),'answer','fake'+p.me)
a=await call(a,'poll')
assert.equal(a.state,'vote')
assert.ok((await call(a,'vote','fakeA')).error)
await call(a,'vote',a.options.find(x=>!x.startsWith('fake')))
for(const p of [b,c])await call(await call(p,'poll'),'vote','fakeA')
a=await call(a,'poll')
assert.equal(a.people[0].score,n*1000)
a=await call(a,'next')
}
assert.equal(a.state,'finish')
assert.equal((await call(a,'start')).people[0].score,0)
console.log('PASS: host permissions, self-vote prevention, 5 rounds, scoring, rematch')
}finally{server.close()}
})
