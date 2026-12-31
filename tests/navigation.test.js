const assert=require('node:assert/strict')
const server=require('../server')
server.listen(0,'127.0.0.1',async()=>{
 const base='http://127.0.0.1:'+server.address().port
 async function get(path){
  const response=await fetch(base+path)
  assert.equal(response.status,200)
  return response.text()
 }
 async function act({code,token,rev},action,value,mode){
  const response=await fetch(base,{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({action,value,mode,code,token,rev})})
  const x=await response.json()
  assert.ok(!x.error,x.error)
  return x
 }
 try{
  // A missing named export stops scout.js and all auction setup handlers.
  // Import the served module to check more than HTTP status and MIME type.
  const source=await get('/auction/form.mjs')
  const {form,position}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
  assert.ok(form['ipl27-1'])
  assert.equal(position['ipl27-1'],1.6)
  const hub=await get('/')
  assert.equal((hub.match(/class="cover /g)||[]).length,3)
  for(const path of ['/sketch','/bluff','/auction']){
   assert.ok(hub.includes('href="'+path+'"'))
   const page=await get(path)
   assert.match(page,/class="home-link" href="\/"/)
   assert.doesNotMatch(page,/switchGame\(/)
   for(const [,asset] of page.matchAll(/(?:href|src)="(\/[^"]+\.(?:css|js))"/g)){
    assert.doesNotMatch(await get(asset),/<!doctype html>/i)
   }
  }
  assert.match(await get('/auction/ABCDEF123456ABCDEF'),/id="access"/)
  // Browser paths must remain stable when files move between folders.
  for(const file of ['ui.js','desk.js','scout.js','hall.js','audio.mjs','social.mjs',
   'rules.mjs','form.mjs','profiles.mjs','directory.mjs','records.mjs','awards.mjs',
   'capture.mjs','chat.js','prototype/venue.js','prototype/delegate.js']){
   const response=await fetch(base+'/auction/'+file)
   assert.equal(response.status,200,file)
   assert.match(response.headers.get('content-type'),/javascript/,file)
   await response.arrayBuffer()
  }
  assert.equal(JSON.parse(await get('/auction/players.json')).length,338)
  for(const file of ['db/schema.sql','db/seed-338.sql','server/store.js','tests/season.test.js']){
   assert.equal((await fetch(base+'/auction/'+file)).status,404,file)
  }
  const host=await act({},'create','Captain','sketch')
  async function checkInvite(mode){
   const response=await fetch(base+'/room/'+host.code.toLowerCase(),{redirect:'manual'})
   assert.equal(response.status,302)
   assert.equal(response.headers.get('location'),'/'+mode+'#'+host.code)
  }
  await checkInvite('sketch')
  const next=await act(host,'mode')
  await checkInvite('bluff')
  assert.equal((await act({code:host.code},'join','Friend')).mode,'bluff')
  await act(next,'leave')
  console.log('PASS hub, three game routes, Home links, assets, invitations and lobby handoff')
 }finally{server.close()}
})
