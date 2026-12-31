import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as Three from 'three'

// Exercise real Three.js transforms without a GPU or a browser.
let scene,camera,frame,drawCount=0
class TestRenderer {
 shadowMap={}
 setPixelRatio(){}
 setSize(){}
 render(world,view){
  drawCount++
  scene=world;camera=view
  scene.updateMatrixWorld();camera.updateMatrixWorld()
 }
}
globalThis.testThree={...Three,WebGLRenderer:TestRenderer}
const source=readFileSync(new URL('../client/hall.js',import.meta.url),'utf8')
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

// Run the production rendering path against the shipped meshes. Only the GPU,
// image decoding and canvas APIs are stubbed. Preserve real transforms and skinning.
const {RoundedBoxGeometry}=await import('three/addons/geometries/RoundedBoxGeometry.js')
globalThis.RoundedBoxGeometry=RoundedBoxGeometry
const lines=[]
const ctx=new Proxy({
 fillText:text=>lines.push(String(text)),
 createRadialGradient:()=>({addColorStop(){}})
},{get:(o,k)=>o[k]??(()=>{})})
document.createElement=()=>({getContext:()=>ctx})
globalThis.fetch=async url=>new Response(readFileSync(url))
Three.TextureLoader.prototype.loadAsync=async url=>{
 assert.ok(readFileSync(new URL(url)).length>100)
 return new Three.Texture()
}
async function moduleFrom(name){
 const url=new URL('../prototype/'+name,import.meta.url)
 const src=readFileSync(url,'utf8')
  .replace("import * as T from 'three'","const T=globalThis.testThree")
  .replace("import {RoundedBoxGeometry} from './rounded.js'","const {RoundedBoxGeometry}=globalThis")
  .replace("import {delegate} from './delegate.js'","const {delegate}=globalThis")
  .replaceAll("import.meta.url",JSON.stringify(url.href))
 return import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'))
}
globalThis.delegate=(await moduleFrom('delegate.js')).delegate
const {venue,roster}=await moduleFrom('venue.js')
for(const count of [2,4,6,10]){
 const tables=[]
 const update=hall({clientWidth:832,clientHeight:348,addEventListener(){}},null,env=>{
  const v=venue(env)
  return {...v,table(...args){
   const result=v.table(...args)
   tables.push(result)
   return result
  }}
 })
 const teams=seating(count).map((_,i)=>({id:String(i),number:i+1,color:'#954ba5',name:'Club '+i,
  logo:'shield:C',purse:10000,online:i!==1,squad:{total:0,slots:25,foreignSlots:8,foreign:0,indian:0}}))
 const s={teams,me:'0',status:'RUNNING',settings:{budget:10000,ipl:true,step:50},
  player:{base:200,name:'Player',country:'India'},progress:{pos:1,phase:'OPEN'},bids:[],now:1000}
 const refresh=()=>{lines.length=0;update(s,25,String);draw()}
 refresh()
 assert.ok(lines.includes('ACTIVE   10000')&&lines.includes('INACTIVE   10000'))
 await Promise.all(tables.map(t=>t.ready))
 draw()
 const desks=scene.children.filter(g=>g.isGroup&&g.position.y===.07)
 assert.equal(desks.length,count)
 const people=[]
 for(const desk of desks)desk.traverse(o=>{
  if(o.userData.appearance)people.push(o)
 })
 assert.equal(people.length,count*3)
 assert.equal(new Set(people.map(o=>o.name)).size,Math.min(10,count*3))
 if(count===10){
  assert.equal(roster.length,10)
  for(const name of roster){
   const group=people.filter(o=>o.name===name)
   assert.equal(group.length,3)
   assert.equal(new Set(group.map(o=>o.userData.appearance.hair)).size,3)
   const jackets=group.map(o=>o.children.find(c=>c.isSkinnedMesh))
   assert.equal(new Set(jackets.map(j=>j.material.color.getHex())).size,3)
   assert.equal(new Set(jackets.map(j=>j.geometry)).size,1)
   for(const rig of group){
    if(!rig.userData.appearance.beard)continue
    const skin=rig.children.find(c=>c.geometry?.attributes.color)
    assert.ok(skin.geometry.attributes.color.array.some(c=>c<160))
   }
  }
 }
 for(const g of desks){
  const rigs=new Set()
  g.traverse(o=>{if(o.isSkinnedMesh)rigs.add(o.skeleton)})
  assert.equal(rigs.size,3)
  const board=g.children[0].children.find(o=>o.position.y===.77)
  assert.ok(board?.visible)
  assert.equal(board.children[0].material.depthTest,false)
  for(const x of [-1.12,1.12])for(const y of [-.35,.35])visible(board.localToWorld(new Three.Vector3(x,y,0)))
  for(const rig of rigs)assert.ok(rig.bones.every(b=>b.matrixWorld.elements.every(Number.isFinite)))
  visible(g.position)
 }
 Object.assign(s.progress,{leader:'0',amount:200,passed:['1']})
 s.bids=[{bidder:'0',amount:200,at_ms:1000}]
 refresh()
 assert.ok(lines.includes('PASS   10000')&&lines.includes('BIDDING   10000'))
 tables[0].animate(performance.now(),1,0,0)
 s.progress.phase='SOLD'
 teams[0].purse=9800
 Object.assign(teams[0].squad,{total:1,slots:24,foreign:1,foreignSlots:7})
 refresh()
 assert.ok(lines.includes('WON   9800')&&lines.includes('1/25    24 LEFT    1/8 OS'))
 s.progress={pos:2,phase:'OPEN'}
 teams[1].online=true
 s.bids=[]
 refresh()
 assert.ok(lines.includes('ACTIVE   10000')&&!lines.includes('PASS   10000'))
 update.focus('wide');draw()
}
console.log('PASS real rigs, 2/4/6/10 teams, desk statuses, sale, remaining funds, slots, overseas and pass reset')


// Drive the existing renderer with synthetic animation intervals, excluding idle redraws.
{
 let reset,now=performance.now()+4000
 const adaptive={checked:true,addEventListener:(_,fn)=>{reset=fn}}
 const status={}
 const original=document.getElementById
 document.getElementById=id=>id==='adaptive'?adaptive:id==='qualityStatus'?status:original(id)
 globalThis.matchMedia=()=>({matches:false})
 const update=hall({clientWidth:900,clientHeight:420,addEventListener(){}})
 const teams=seating(2).map((_,i)=>({id:String(i),number:i+1,color:'#9977ff',name:'Test',purse:5000,online:true,squad:{slots:25}}))
 const s={teams,me:'0',status:'RUNNING',settings:{budget:5000,step:50},player:{base:100,name:'Test'},progress:{pos:0,phase:'OPEN'},bids:[],now}
 update(s,25,String)
 function drive(count,delta){
  for(let i=0;i<count;i++){
   if(i%8===0)update.focus(i%16?'stage':'wide')
   frame(now+=delta)
  }
 }
 drive(45,55)
 assert.match(status.textContent,/low/)
 assert.equal(quality.value,'medium')
 drive(1050,16)
 assert.match(status.textContent,/medium/)
 adaptive.checked=false
 reset()
 drive(50,60)
 assert.match(status.textContent,/medium.*Fixed/)
 console.log('PASS adaptive drop, recovery, fixed preference and quality ceiling')
}


// Compare identical inputs at the same time. Extra animation must disappear on downgrade.
{
 const seat=new Three.Group()
 const move=await delegate('director',seat,0,1)
 const skeleton=seat.children[0].children.find(o=>o.isSkinnedMesh).skeleton
 function pose(high,far=false){
  move(1.4,.5,.7,0,far,high)
  return skeleton.bones.flatMap(b=>b.quaternion.toArray())
 }
 const base=pose(false)
 assert.notDeepEqual(pose(true),base)
 assert.deepEqual(pose(false),base)
 assert.deepEqual(pose(true,true),base)
}
console.log('PASS ten delegate models, thirty outfits and hair combinations, shared meshes and extra gesture reset')


// Broadcast direction, opt-out and pacing on a controlled 60 Hz animation clock.
{
 const cinema={checked:true}
 const get=document.getElementById
 document.getElementById=id=>id==='cinematic'?cinema:get(id)
 const canvas={clientWidth:960,clientHeight:480,addEventListener(){}}
 const teams=seating(2).map((_,i)=>({id:String(i),number:i+1,color:'#7841b9',name:'Club '+i,purse:5000,online:true,squad:{slots:25}}))
 const s={teams,me:'0',status:'RUNNING',settings:{budget:5000,step:50},player:{base:100,name:'Player'},progress:{pos:0,phase:'OPEN'},bids:[],now:20000}
 const update=hall(canvas)
 let now=performance.now()+4000
 function drive(n){
  for(let i=0;i<n;i++)frame(now+=1000/60)
  return camera.position.clone()
 }
 update(s,20,String)
 const wide=drive(90)
 Object.assign(s.progress,{leader:'0',amount:100})
 s.bids=[{bidder:'0',amount:100,at_ms:18000}]
 update(s,15,String)
 const bid=drive(100)
 assert.ok(wide.distanceTo(bid)>1)
 update(s,3,String)
 const close=drive(100)
 assert.ok(close.distanceTo(new Three.Vector3(2.1,3.05,-3.8+2.9))<.05)
 Object.assign(s.progress,{leader:'1',amount:150})
 s.bids.unshift({bidder:'1',amount:150,at_ms:s.now})
 update(s,2,String)
 const late=drive(100)
 assert.ok(late.distanceTo(close)>1&&late.distanceTo(bid)>1)
 s.progress.phase='SOLD'
 update(s,4,String)
 assert.ok(drive(100).distanceTo(late)>.4)
 assert.ok(lines.includes('SOLD   /   Club 1'))
 cinema.checked=false
 update.focus('reset')
 update(s,4,String)
 assert.ok(drive(100).distanceTo(wide)<.05)
 canvas.hidden=true
 const before=drawCount
 drive(10)
 assert.equal(before,drawCount)
 canvas.hidden=false
 for(const [level,fps] of [['low',30],['medium',45],['high',60]]){
  quality.value=level
  const render=hall(canvas)
  render(s,4,String)
  const count=drawCount
  for(let i=0;i<120;i++){
   if(i%10===0)render.focus(i%20?'wide':'stage')
   drive(1)
  }
  assert.ok(Math.abs(drawCount-count-fps*2)<=2,level+' '+(drawCount-count))
 }
 console.log('PASS broadcast, late bid priority, sold cut, camera opt-out, hidden canvas and 30/45/60 pacing')
}
