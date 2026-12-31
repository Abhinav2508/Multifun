const fs=require('node:fs')
const root=__dirname+'/../'
let html=fs.readFileSync(root+'site/index.html','utf8')
const inline=name=>fs.readFileSync(root+'bluff/'+name,'utf8').split('module.exports=')[0]
html=html.replace('<link rel="stylesheet" href="/bluff.css">',()=>'<style>'+inline('bluff.css')+'</style>')
 .replace('<script src="/bluff-ui.js"></script>','')
 .replace('const el=id',()=>inline('bluff-ui.js')+'\nconst el=id')
const game=fs.readFileSync(root+'server.js','utf8').split('const rooms=new Map()')[1].split('setInterval(')[0]
 .replace("const bluff=require('./bluff/bluff')",()=>inline('questions.js')+'\nconst bluff=(()=>{'+inline('bluff.js').split("const defaults=")[1].replace(/^/,'const defaults=')+'\nreturn {start,advance,action,view,leave,reset}})()')
const offline=`
const offlineGame=(()=>{
 const rooms=new Map()
 const randomUUID=()=>crypto.randomUUID()
 const randomInt=n=>Math.floor(Math.random()*n)
 ${game}
 return request=>{
  try{return play(request)}catch(e){return {error:e.message}}
 }
})()
`
html=html.replace('<script src="/drawing.js"></script>', '').replace("if(mode!=='sketch')disconnect()", "").replace('<script src="/sketch-ui.js"></script>', '')
.replace(' setupGamePage()', '')
.replace('<link rel="stylesheet" href="/site.css">','')
.replace(/<header class="mast">.*?<\/header>/,'<header>Multifun<div id="tools"></div></header>')
.replace('<script src="/game-route.js"></script>','')
.replace('let game=gameRoute.read()', 'let mode="bluff",queue=[],activeStroke=null,cursor=0,epoch="";let game=null')
.replace('gameRoute.clear();','')
.replace('if(!gameRoute.save(x))return','')

.replace("mode=g.mode;theme(mode==='sketch')", 'mode=g.mode')
.replace('<script>','<script>'+offline)
.replace(/const response=await fetch.*\r?\n const x=await response.json\(\)/,'const x=offlineGame({action,value,token,rev,code})')
.replace(/<button onclick="send.*?(?=<button id="practice")/,'')
.replace("el('code').value=location.hash.slice(1,7)","")
.replace('Trivia &amp; deception &nbsp; / &nbsp; 3-12 players','Offline practice / 1 player')
.replace('3-12 players','1 player')
.replace(/3.12 players/,'1 player')
new Function(html.split('<script>')[1].split('</script>')[0])
if(html.includes("el('code')")||!html.includes('Practice with 2 bots'))throw Error('Offline build failed')
fs.writeFileSync(root+'Practice.html',html.replace(/[ \t]+$/gm,''))
