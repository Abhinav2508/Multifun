import * as T from './three.module.js'

// Shared low-poly geometry. Render on updates and during paddle motion only.
export function hall(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,2,.1,100)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const mobile=matchMedia('(max-width: 800px)').matches
 const wide=new T.Vector3(0,9,18),center=new T.Vector3(0,2.3,0)
 const eye=wide.clone(),aim=center.clone(),target=center.clone()
 camera.position.copy(wide);camera.lookAt(center)
 renderer.shadowMap.enabled=!mobile
 renderer.shadowMap.type=T.PCFShadowMap
 scene.background=new T.Color(0x11132c)
 const sun=new T.DirectionalLight(0xffede1,2.2)
 sun.position.set(4,12,7)
 sun.castShadow=true
 sun.shadow.mapSize.set(1024,1024)
 Object.assign(sun.shadow.camera,{left:-13,right:13,top:11,bottom:-11})
 sun.shadow.normalBias=.025
 scene.add(sun,new T.HemisphereLight(0xddefff,0x8273be,1.9))
 const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(.5,14,10),disc=new T.CylinderGeometry(.5,.5,1,24)
 const materials=new Map()
 function mesh(parent,geo,color,x,y,z,w,h,d){
  if(typeof color==='string'){
   if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.72}))
   color=materials.get(color)
  }
  const m=new T.Mesh(geo,color)
  m.castShadow=m.receiveShadow=!color.isMeshBasicMaterial
  m.scale.set(w,h,d);m.position.set(x,y,z);parent.add(m)
  return m
 }
 function group(parent,x,y,z){
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g
 }
 function display(parent,x,y,z,w,h){
  const c=document.createElement('canvas')
  c.width=w>6?1024:256;c.height=Math.round(c.width*h/w)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshBasicMaterial({map:tex})
  mesh(parent,new T.PlaneGeometry(),mat,x,y,z,w,h,1)
  const ctx=c.getContext('2d')
  ctx.scale(c.width/1024,c.width/1024)
  let old=''
  return (bg,lines)=>{
   const key=bg+JSON.stringify(lines)
   if(key===old)return
   old=key
   ctx.fillStyle=bg;ctx.fillRect(0,0,1024,1024*h/w)
   ctx.textAlign='center';ctx.textBaseline='middle'
   for(const [s,size,y,color] of lines){
    ctx.font='900 '+size+'px system-ui';ctx.fillStyle=color
    ctx.fillText(s,512,1024*h/w*y,956)
   }
   tex.needsUpdate=true
  }
 }
 const mint='#8cf1d1',gold='#ffbd52',navy='#17182e'
 const light=color=>new T.MeshBasicMaterial({color})
 const trim=light('#67f9ff'),brass=light(gold)
 mesh(scene,cube,'#25233e',0,-.24,0,36,.45,26)
 mesh(scene,cube,'#161836',0,4,-6,29,13,.5)
 // Three curved risers and illuminated apron.
 for(let i=0;i<3;i++){
  mesh(scene,disc,'#302a61',0,.12+i*.25,-4.4,18-i*1.2,.25,10-i*.85)
  mesh(scene,disc,i===2?brass:trim,0,.23+i*.25,-4.4,18.02-i*1.2,.035,10.02-i*.85)
 }
 for(const sign of [-1,1]){
  const wing=group(scene,sign*9,0,-3.3)
  wing.rotation.y=-sign*.56
  mesh(wing,cube,navy,0,4,0,6.8,11,.5)
  for(let i=-3;i<=3;i++){
   mesh(wing,cube,'#393467',i,4,.32,.78,9,.26)
   mesh(wing,cube,i%2?brass:trim,i,3.7,.47,.05,7.6,.05)
  }
  const flag=display(wing,0,4.5,.55,3,4)
  flag('#271f58',[['★',420,.3,gold],['AUCTION',174,.59,'white'],['ARENA',214,.73,mint]])
  const beam=new T.MeshBasicMaterial({color:0x6fb9ff,transparent:true,opacity:.10,depthWrite:false})
  for(let i=0;i<3;i++){
   const x=sign*(5.5+i*1.7)
   mesh(scene,disc,trim,x,7.3,-3,.56,.25,.56)
   const cone=mesh(scene,new T.CylinderGeometry(.13,1.25,7.3,12,1,true),beam,x-sign*1.1,3.86,-2.9,1,1,1)
   cone.rotation.z=-sign*.32
  }
 }
 mesh(scene,cube,navy,0,4.48,-5.42,11.5,4.9,.5)
 for(const y of [2.09,6.87])mesh(scene,cube,brass,0,y,-5.14,11.45,.06,.1)
 const led=display(scene,0,4.48,-5.12,11.2,4.5)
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
 const auctioneer=group(scene,0,.75,-1.95)
 const hammer=person(auctioneer,'#9173df',2)
 mesh(hammer,cube,gold,0,.91,0,.08,.54,.08)
 mesh(hammer,cube,'#ae5831',0,1.18,0,.45,.22,.24)
 mesh(auctioneer,cube,navy,0,.52,.51,1.75,1.04,.6)
 mesh(auctioneer,cube,gold,0,1.06,.51,1.95,.1,.7)
 display(auctioneer,0,.55,.82,1.49,.5)(navy,[['ARENA',190,.5,mint]])
 const seats=[]

 function addSeat(t,i,count){
  const back=count<=6?count:count<=8?4:6
  const front=i>=back,n=front?count-back:back,k=front?i-back:i
  const side=k%2?1:-1
  // Leave an aisle through to the podium. Seat opposite pairs symmetrically across the two tiers.
  const row=Math.floor(k/2)
  const x=side*(1.65+row*2.95)
  const z=front?5.65:count>6 ? .8:1.55
  const g=group(scene,x,front?0:count>6 ? .68:.48,z-.019*x*x)
  g.rotation.y=-x*.043
  if(!front)mesh(g,cube,'#332c56',0,-.25,0,2.88,.5,2.2)
  mesh(g,cube,navy,0,.94,-.42,1.25,1.72,.55)
  mesh(g,cube,t.color,0,1.45,-.1,1.16,.12,.08)
  const personRoot=group(g,0,.32,0)
  const arm=person(personRoot,t.color,i)
  mesh(arm,cube,gold,0,.93,0,.08,.54,.07)
  mesh(arm,ball,t.color,0,1.35,0,.91,.91,.14)
  display(arm,0,1.35,.081,.6,.57)(navy,[[String(t.number),720,.5,'#ffffff']])
  mesh(g,cube,navy,0,.51,.7,2.5,1,.93)
  mesh(g,cube,t.color,0,1.01,.7,2.6,.13,1.02)
  const band=mesh(g,cube,trim,0,.09,1.185,2.52,.09,.05)
  const label=display(g,0,.54,1.18,2.42,.78)
  const desk=mesh(g,cube,'#beb8da',-.7,1.1,.65,.51,.03,.42)
  desk.rotation.y=.17
  seats.push({arm,g,personRoot,label,band,id:t.id,began:-5000})
 }
 let raf,leader=-1,lastLot=-1,lastAmount=0,zoom=1,view='wide',baseFov=40
 function focus(mode){
  if(mode==='in'||mode==='out')zoom=T.MathUtils.clamp(zoom*(mode==='in'?1.18:.84),.76,2.2)
  else{
   zoom=1;view=mode;eye.copy(wide);target.copy(center)
   if(view==='stage'){
    eye.set(0,5.6,8.5);target.set(0,3.66,-4)
   }else if(view==='bidder'&&leader>=0){
    target.copy(seats[leader].g.position);target.y+=1.35
    eye.copy(target).add(new T.Vector3(-target.x*.22,2.7,6.4))
   }
  }
  schedule()
 }
 function schedule(){
  if(!raf)raf=requestAnimationFrame(render)
 }
 function render(now){
  raf=null
  const k=reduced?1:.145
  camera.position.lerp(eye,k);aim.lerp(target,k);camera.lookAt(aim)
  camera.fov+=(baseFov/zoom-camera.fov)*k;camera.updateProjectionMatrix()
  let moving=camera.position.distanceTo(eye)+aim.distanceTo(target)+Math.abs(camera.fov-baseFov/zoom)>.005
  let reaction=0
  seats.forEach(({arm,personRoot,began},i)=>{
   const age=Math.max(0,now-began)
   const f=Math.min(1,age/1300)
   const lift=reduced?0:Math.min(1,f*7,(1-f)*5)
   if(f<1&&!reduced)moving=true
   arm.rotation.z=-2.13+lift*1.9
   arm.children.at(-1).rotation.z=-arm.rotation.z
   personRoot.rotation.x=-lift*.14
   if(i===leader)reaction=lift*(1+.55*Math.sin(f*12))
  })
  hammer.rotation.z=-1.9+reaction
  renderer.render(scene,camera)
  if(moving)schedule()
 }
 function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  renderer.setSize(w,h,false);camera.aspect=w/h
  baseFov=Math.max(39,2*Math.atan(.595/camera.aspect)*180/Math.PI)
  camera.fov=baseFov/zoom
  schedule()
 }
 new ResizeObserver(resize).observe(canvas)
 resize()
 function update(s,time,price){
  const g=s.progress
  leader=s.teams.findIndex(t=>t.id===g.leader)
  const changed=g.pos!==lastLot
  if(changed){
   lastLot=g.pos;lastAmount=0
   seats.forEach(seat=>seat.began=-5000)
   if(view==='bidder')focus('wide')
  }
  s.teams.forEach((t,i)=>{
   if(!seats[i])addSeat(t,i,s.teams.length)
   const seat=seats[i],passed=g.passed?.includes(t.id)
   seat.band.material=i===leader?brass:trim
   seat.label(i===leader?'#67410e':passed?'#423a51':navy,[
    ['#'+t.number+' '+t.name,132,.29,'white'],
    [passed?'PASS':(i===leader?'HIGH  ':'')+price(t.purse),122,.72,passed?'#ffbeb9':i===leader?gold:mint]])
  })
  // Replay all recent, confirmed bids since our last snapshot, including fast counters.
  if((g.amount||0)>lastAmount){
   for(const bid of s.bids){
    if(bid.amount<=lastAmount)break
    const seat=seats.find(t=>t.id===bid.bidder)
    if(seat&&s.now-Number(bid.at_ms)<2200)seat.began=performance.now()
   }
   lastAmount=g.amount
   if(view==='bidder')focus('bidder')
  }
  const pause=g.phase==='INTERMISSION'
  led('#111839',[[s.status==='RUNNING'?g.phase+'    /    '+time+'s':s.status,55,.16,mint],
   [pause?'Up next':s.player?.name||'Mystery player',90,.43,'white'],
   [pause?s.settings.sets[s.currentSet+1]?.label:price(g.amount||s.player?.base||0)+'   '+(s.teams[leader]?.name||'Base price'),61,.70,gold],
   ['M U L T I F U N    /    A U C T I O N   A R E N A',21,.9,'#aaaee4']])
  schedule()
 }
 update.focus=focus
 return update
}
