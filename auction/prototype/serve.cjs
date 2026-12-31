// Loopback-only visual review. Serve the existing hall up to its stage, without live desks.
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const types = {js:'text/javascript',html:'text/html',webp:'image/webp',gz:'application/octet-stream'}
const three = path.dirname(require.resolve('three'))
const libs = {
 'three.module.js':path.join(three,'three.module.js'),
 'three.core.js':path.join(three,'three.core.js'),
 'rounded.js':path.join(three,'../examples/jsm/geometries/RoundedBoxGeometry.js')
}
http.createServer((req,res)=>{
 const name=req.url.split('?')[0].slice(1)||'index.html'
 const ext=name.split('.').pop()
 if(!/^[\w.-]+$/.test(name)||!Object.hasOwn(types,ext))return res.writeHead(404).end()
 res.setHeader('Content-Type',types[ext])
 res.setHeader('Cache-Control','no-store')
 if(name==='hall.js'){
  const src=fs.readFileSync(path.join(__dirname,'../client/hall.js'),'utf8')
  return res.end(src.slice(0,src.indexOf(' const skin=['))+' return {renderer,scene,camera,sun,stage,led,mesh,group,cube,display,light} }')
 }
 fs.readFile(libs[name]||path.join(__dirname,name),(err,data)=>err?res.writeHead(404).end():res.end(data))
}).listen(46932,'127.0.0.1',()=>console.log('http://127.0.0.1:46932/'))
