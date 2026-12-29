import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as Three from 'three'

// Exercise real Three.js transforms without a GPU or a browser.
let scene,camera,frame
class TestRenderer {
 shadowMap={}
 setPixelRatio(){}
 setSize(){}
 render(world,view){
  scene=world;camera=view
  scene.updateMatrixWorld();camera.updateMatrixWorld()
 }
}
globalThis.testThree={...Three,WebGLRenderer:TestRenderer}
const source=readFileSync(new URL('./hall.js',import.meta.url),'utf8')
 .replace("import * as T from './three.module.js'","const T=globalThis.testThree")
const {hall,seating}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
const quality={value:'medium'}
globalThis.document={
 getElementById:id=>id==='quality'?quality:id==='camera'?{querySelectorAll:()=>[]}:null,
 createElement:()=>({getContext:()=>({scale(){},fillRect(){},fillText(){}})})
}
globalThis.devicePixelRatio=1
globalThis.matchMedia=q=>({matches:q.includes('reduced-motion')})
globalThis.requestAnimationFrame=f=>{frame=f;return 1}
globalThis.ResizeObserver=class{observe(){}}
const draw=()=>frame(performance.now())
function visible(point){
 const p=point.clone().project(camera)
 assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=1,JSON.stringify(p))
}
for(let count=2;count<=10;count++){
 const layout=seating(count)
 assert.equal(layout.length,count)
 for(const [i,p] of layout.entries()){
  assert.ok(Math.abs(p.x+p.radius*Math.sin(p.yaw))<1e-6)
  assert.ok(Math.abs(p.z+p.radius*Math.cos(p.yaw)-2)<1e-6)
  // Even the inner desk edges must fit inside their own angular sectors.
  if(i)assert.ok((p.radius-1.95)*Math.tan((p.yaw-layout[i-1].yaw)/2)>2.47)
 }
 for(const [clientWidth,clientHeight] of [[720,320],[320,300],[300,450]]){
  const update=hall({clientWidth,clientHeight,addEventListener(){}})
  const teams=layout.map((p,i)=>({id:String(i),number:i+1,color:'#66aaff',name:'Test',purse:1000,online:true,squad:{slots:25}}))
  const s={teams,me:'0',status:'RUNNING',settings:{budget:1000,step:50},player:{base:100,name:'Player'},progress:{pos:0,phase:'OPEN'},bids:[],now:1234}
  const refresh=()=>{update(s,30,String);draw()}
  refresh()
  const wide=camera.position.clone()
  const desks=scene.children.filter(g=>g.isGroup&&g.position.y===.07)
  assert.equal(desks.length,count)
  for(const g of desks){
   assert.equal(g.children.filter(child=>child.isGroup&&child.position.y===0&&child.position.z>=0).length,3)
   for(const x of [-2.47,2.47])for(const y of [0,3.9])for(const z of [-.91,2]){
    visible(g.localToWorld(new Three.Vector3(x,y,z)))
   }
  }
  const bid=(i,amount)=>{
   const bidder=teams[i].id
   Object.assign(s.progress,{leader:bidder,amount})
   s.bids.unshift({bidder,amount,at_ms:s.now})
   refresh()
  }
  bid(0,100)
  const mine=camera.position.clone()
  assert.ok(wide.distanceTo(mine)>1)
  refresh()
  assert.ok(mine.distanceTo(camera.position)<.01)
  bid(count-1,150)
  const focus=desks.at(-1).localToWorld(new Three.Vector3(0,1.68,.55)).project(camera)
  assert.ok(Math.hypot(focus.x,focus.y)<.001)
  assert.ok(mine.distanceTo(camera.position)>.01)
  update.focus('wide');draw()
  assert.ok(wide.distanceTo(camera.position)<.01)
  update.focus('free');draw();bid(0,200)
  assert.ok(wide.distanceTo(camera.position)<.01)
  for(const mode of ['mine','podium','stage','top','bidder']){
   update.focus(mode);draw()
   assert.ok(Number.isFinite(camera.position.length()))
   if(mode==='mine'||mode==='bidder')assert.ok(mine.distanceTo(camera.position)<.01)
   if(mode==='top')for(const g of desks)visible(g.position)
  }
  update.focus('wide');draw()
  if(count===2){
   s.status='PAUSED'
   for(let size=3;size<=10;size++){
    teams.push({...teams[0],id:String(size-1),number:size})
    refresh()
    const live=scene.children.filter(g=>g.isGroup&&g.position.y===.07)
    assert.equal(live.length,size)
    seating(size).forEach(({x,z},i)=>{
     assert.equal(live[i].position.x,x)
     assert.equal(live[i].position.z,z)
     visible(live[i].position)
    })
   }
  }
 }
}
console.log('PASS 2-10 team desk spacing, seated delegates, framing, confirmed bids and camera modes')
