const os=require('node:os')
const ip=Object.values(os.networkInterfaces()).flat().find(x=>x.family==='IPv4'&&!x.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(x.address))?.address
function invite(code){
 const publicUrl=process.env.RENDER_EXTERNAL_URL
 if(publicUrl)return new URL('/#'+code,publicUrl).href
 if(process.env.RENDER||!ip)return null
 return 'http://'+ip+':'+(Number(process.env.PORT)||4176)+'/#'+code
}
function watch(r,token,res){
 res.writeHead(200,{'Content-Type':'application/x-ndjson','Cache-Control':'no-store, no-transform','X-Content-Type-Options':'nosniff'})
 res.socket.setNoDelay(true)
 r.streams??=new Map()
 const entry={token,res}
 r.streams.set(res,entry)
 res.write('{"connected":true}\n')
 const timer=setInterval(()=>{
  if(!r.people.some(p=>p.token===token)||Date.now()-r.last>3600000)return res.end()
  if(!res.writableNeedDrain)res.write('{}\n')
 },12000)
 timer.unref()
 res.on('close',()=>{clearInterval(timer);r.streams.delete(res)})
}
function broadcast(r,req={}){
 if(!r.streams?.size)return
 const event=req.action==='ink'?{rev:r.rev,epoch:r.epoch,offset:r.ink.length-req.value.length,ink:req.value}:{sync:true}
 const packet=JSON.stringify(event)+'\n'
 for(const {token,res} of r.streams.values()){
  if(!r.people.some(p=>p.token===token)){res.end();continue}
  if(!res.writableNeedDrain&&token!==req.token)res.write(packet)
 }
}
module.exports={invite,watch,broadcast}
