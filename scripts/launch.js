const server=require('../server')
const {spawn}=require('node:child_process')
const url='http://127.0.0.1:4176/'
function openGame(){
 console.log('Game ready at '+url)
 spawn('cmd.exe',['/d','/c','start','',url],{windowsHide:true})
}
server.on('error',async error=>{
 if(error.code==='EADDRINUSE'){
  try{
   const html=await (await fetch(url,{signal:AbortSignal.timeout(3000)})).text()
   if(html.includes('/hub.js')||html.includes('sketch-ui.js'))return openGame()
  }catch{}
 }
 console.error(error)
 process.exitCode=1
})
server.listen(4176,'0.0.0.0',openGame)
