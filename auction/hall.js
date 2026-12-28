import * as T from './three.module.js'

// Shared low-poly geometry. Render on updates and during paddle motion only.
export function hall(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,2,.1,100)
 camera.position.set(0,6,14);camera.lookAt(0,2,0)
 scene.background=new T.Color(0x11132c)
 const sun=new T.DirectionalLight(0xffede1,2.2)
 sun.position.set(3,7,5)
 scene.add(sun,new T.HemisphereLight(0xddefff,0x8273be,1.9))
 const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(.5,14,10),disc=new T.CylinderGeometry(.5,.5,1,24)
 const materials=new Map()
 function mesh(parent,geo,color,x,y,z,w,h,d){
  if(typeof color==='string'){
   if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.72}))
   color=materials.get(color)
  }
  const m=new T.Mesh(geo,color)
  m.scale.set(w,h,d);m.position.set(x,y,z);parent.add(m)
  return m
 }
 function group(parent,x,y,z){
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g
 }
 function display(parent,x,y,z,w,h){
  const c=document.createElement('canvas')
  c.width=1024;c.height=Math.round(1024*h/w)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshBasicMaterial({map:tex})
  mesh(parent,new T.PlaneGeometry(),mat,x,y,z,w,h,1)
  const ctx=c.getContext('2d')
  return (bg,lines)=>{
   ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height)
   ctx.textAlign='center';ctx.textBaseline='middle'
   for(const [s,size,y,color] of lines){
    ctx.font='900 '+size+'px system-ui';ctx.fillStyle=color
    ctx.fillText(s,512,c.height*y,956)
   }
   tex.needsUpdate=true
  }
 }
 const mint='#8cf1d1',gold='#ffbd52',navy='#17182e'
 mesh(scene,cube,'#282649',0,-.24,0,34,.4,22)
 mesh(scene,cube,'#29234e',0,3,-5,30,10,.4)
 for(let i=-10;i<=10;i++){
  mesh(scene,cube,'#453679',i,3,-4.65,.51,7,.25)
  mesh(scene,cube,i%2?mint:'#ae87ff',i,3,-4.5,.065,6,.1)
 }
 mesh(scene,cube,'#6048a7',0,.28,-3,16,.6,4.8)
 mesh(scene,cube,mint,0,.5,-.56,16,.06,.08)
 mesh(scene,cube,navy,0,3.72,-4,10.7,3.9,.5)
 const led=display(scene,0,3.72,-3.73,10.3,3.54)
 const skin=['#ab603f','#ffbc89','#d78152','#804635']
 function person(parent,color,n){
  mesh(parent,ball,color,0,.82,0,.81,1.18,.65)
  mesh(parent,ball,skin[n%4],0,1.54,0,.66,.78,.68)
  mesh(parent,ball,navy,0,1.78,-.045,.7,.43,.7)
  for(const x of [-.13,.13])mesh(parent,ball,navy,x,1.56,.313,.052,.066,.045)
  mesh(parent,ball,color,-.4,.9,.08,.26,.72,.33).rotation.z=-.28
  const arm=group(parent,.35,1.12,.04)
  mesh(arm,disc,color,0,.33,0,.23,.65,.23)
  mesh(arm,ball,skin[n%4],0,.7,0,.26,.29,.27)
  return arm
 }
 const auctioneer=group(scene,0,.6,-1.32)
 const hammer=person(auctioneer,'#9173df',2)
 mesh(hammer,cube,gold,0,.91,0,.08,.54,.08)
 mesh(hammer,cube,'#ae5831',0,1.18,0,.45,.22,.24)
 mesh(auctioneer,cube,navy,0,.52,.51,1.75,1.04,.6)
 mesh(auctioneer,cube,gold,0,1.06,.51,1.95,.1,.7)
 display(auctioneer,0,.55,.82,1.49,.5)(navy,[['ARENA',190,.5,mint]])
 const seats=[]
 function addSeat(t,i){
  const side=i%2?1:-1
  const g=group(scene,side*(1.95+1.92*(Math.floor(i/2)%3)),0,i<6?.85:3.2)
  g.rotation.y=-side*.32
  mesh(g,cube,navy,0,.68,-.4,1.18,1.36,.5)
  const arm=person(g,t.color,i)
  mesh(arm,cube,gold,0,.95,0,.08,.55,.07)
  mesh(arm,ball,t.color,0,1.33,0,.86,.86,.14)
  const num=display(arm,0,1.33,.08,.58,.55)
  num(navy,[[String(t.number),730,.5,'#ffffff']])
  mesh(g,cube,t.color,0,.43,.55,1.33,.85,.65)
  const label=display(g,0,.45,.89,1.25,.62)
  seats.push({arm,g,label})
 }
 let raf,last='',start=-5000,leader=-1
 function render(now){
  const f=Math.min(1,(now-start)/1350),lift=Math.min(1,f*6,(1-f)*5)
  seats.forEach(({arm,g},i)=>{
   arm.rotation.z=-2.04+(leader===i?1.84*lift:0)
   arm.children.at(-1).rotation.z=-arm.rotation.z
   g.rotation.x=leader===i?-.12*lift:0
  })
  hammer.rotation.z=-1.9+lift*(1+.55*Math.sin(f*12))
  renderer.render(scene,camera)
  if(f<1)raf=requestAnimationFrame(render)
 }
 const resize=()=>{
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  renderer.setSize(w,h,false);camera.aspect=w/h
  camera.fov=Math.max(34,2*Math.atan(.56/camera.aspect)*180/Math.PI)
  camera.updateProjectionMatrix();renderer.render(scene,camera)
 }
 new ResizeObserver(resize).observe(canvas)
 resize()
 return (s,time,price)=>{
  const g=s.progress,id=s.id+'-'+g.pos+'-'+g.amount
  s.teams.forEach((t,i)=>{
   if(!seats[i])addSeat(t,i)
   seats[i].label(navy,[[t.number+' '+t.name,170,.28,t.id===g.leader?gold:'#ffffff'],[price(t.purse),164,.72,mint]])
  })
  if(id!==last){
   last=id;leader=s.teams.findIndex(t=>t.id===g.leader)
   if(leader>=0&&!matchMedia('(prefers-reduced-motion: reduce)').matches)start=performance.now()
  }
  led(navy,[[s.status==='RUNNING'?g.phase+'    /    '+time+'s':s.status,60,.17,mint],
   [s.player?.name||'Mystery player',92,.48,'white'],
   [price(g.amount||s.player?.base||0)+'   '+(s.teams[leader]?.name||''),66,.8,gold]])
  cancelAnimationFrame(raf);raf=requestAnimationFrame(render)
 }
}
