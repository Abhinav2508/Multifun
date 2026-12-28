import * as T from './three.module.js'

// Shared low-poly geometry. Render on updates and during paddle motion only.
export function hall(canvas,onTeam){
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
 const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(.5,mobile?9:14,mobile?7:10),disc=new T.CylinderGeometry(.5,.5,1,24)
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
  c.width=w>6?1024:w>4?512:256;c.height=Math.round(c.width*h/w)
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
 // Hit testing only. Reuse the rendered camera and seat groups.
 canvas.addEventListener('click',event=>{
  if(dragged)return
  const box=canvas.getBoundingClientRect(),ray=new T.Raycaster()
  ray.setFromCamera({x:2*(event.clientX-box.left)/box.width-1,y:1-2*(event.clientY-box.top)/box.height},camera)
  let hit=ray.intersectObjects(seats.map(seat=>seat.g),true)[0]?.object
  while(hit){
   const seat=seats.find(s=>s.g===hit)
   if(seat){onTeam?.(seat.id);return}
   hit=hit.parent
  }
 })

 function layout(count){
  const tiers=count>4
  const rear=tiers?(count<=8?4:6):count
  const distance=rear===6?26:tiers?23:count<=2?18:20
  wide.set(0,tiers?14:10,distance)
  center.set(0,tiers?2.25:2.45,tiers?2.5:.6)
  if(view==='wide'||view==='bidder'){eye.copy(wide);target.copy(center)}
  return rear
 }
 function delegate(g,t,i,column){
  const x=column*1.52,z=column ? .18 : 0
  const chair=group(g,x,0,z)
  chair.rotation.y=-column*.18
  mesh(chair,cube,navy,0,1.21,-.49,1.12,1.62,.23)
  mesh(chair,cube,t.color,0,1.95,-.35,1.08,.09,.07)
  mesh(chair,cube,navy,0,.67,0,1.08,.22,.92)
  mesh(chair,disc,navy,0,.32,0,.42,.62,.42)
  const root=group(chair,0,.65,0)
  const jacket=column<0?'#42476b':column>0?'#e2e8fa':t.color
  root.scale.setScalar(column<0?1.04:column>0 ? .94 : 1)
  const arm=person(root,jacket,i+column+4)
  if(column){
   arm.rotation.z=-2.75
   mesh(root,cube,t.color,0,1.03,.32,.12,.5,.04)
   if(column<0)mesh(root,ball,'#9697ac',0,1.8,-.04,.73,.44,.73)
   else if(!mobile)for(const dx of [-.15,.15])mesh(root,cube,navy,dx,1.56,.326,.24,.115,.04)
  }
  return {arm,personRoot:root}
 }
 function addSeat(t,i,count){
  const front=i>=rear,k=front?i-rear:i,n=front?count-rear:rear
  const x=(k-(n-1)/2)*5.22
  const z=front?7.6:count>4?1.48:2.6
  const g=group(scene,x,front?0:count>4?1.12:.35,z)
  g.rotation.y=-x*.009
  if(!front)mesh(g,cube,'#332c56',0,-g.position.y/2,.5,4.94,g.position.y,2.92)
  delegate(g,t,i,-1)
  const {arm,personRoot}=delegate(g,t,i,0)
  delegate(g,t,i,1)
  mesh(arm,cube,gold,0,.93,0,.08,.54,.07)
  mesh(arm,ball,t.color,0,1.35,0,.91,.91,.16)
  display(arm,0,1.35,.09,.6,.57)(navy,[[String(t.number),720,.5,'#fff']])
  mesh(g,cube,navy,0,.68,1.23,4.68,1.36,1.18)
  mesh(g,cube,t.color,0,1.39,1.23,4.78,.13,1.28)
  const band=mesh(g,cube,trim,0,.08,1.84,4.68,.09,.05)
  const label=display(g,0,.74,1.838,4.58,1.19)
  if(!mobile){
   mesh(g,cube,'#bac3db',-1.5,1.47,1.16,.86,.035,.58).rotation.y=.15
   mesh(g,cube,navy,1.52,1.66,1.24,.85,.45,.06).rotation.x=-.22
   mesh(g,cube,t.color,1.52,1.66,1.28,.22,.08,.04)
  }
  seats.push({arm,g,personRoot,label,band,id:t.id,began:-5000,won:-5000})
 }
 function board(t,i,s,price){
  const seat=seats[i],g=s.progress,a=t.squad
  const next=g.amount?g.amount+(g.step||s.settings.step):s.player?.base
  const inactive=!t.online||s.status!=='RUNNING'||g.phase!=='OPEN'||t.purse<next||
   (s.settings.ipl&&(!a.slots||(!a.foreignSlots&&s.player?.country!=='India')))
  const state=i===leader&&g.phase==='SOLD'?'WON':g.passed?.includes(t.id)?'PASS':
   i===leader&&g.phase==='OPEN'?'BIDDING':inactive?'INACTIVE':'ACTIVE'
  const hot=state==='BIDDING'||state==='WON'
  if(state==='WON'&&seat.state!=='WON')seat.won=performance.now()
  seat.state=state
  seat.band.material=hot?brass:state==='ACTIVE'?trim:quiet
  const title='#'+String(t.number).padStart(2,'0')+' '+t.name
  const cash=price(t.purse),spent=price(s.settings.budget-t.purse)
  const detail=a.total+'/25 · '+a.indian+' IND · '+a.foreign+' OS · '+a.slots+' slots'
  seat.label(hot?'#55320c':state==='PASS'?'#4a2439':navy,[
   [title,88,.18,'white'],[state+'   '+cash,82,.5,hot?gold:state==='PASS'?'#ffc6cc':mint],
   [detail+' · Spent '+spent,55,.84,'white']])
  seat.readout=title+' · '+state+' · '+detail+' · Purse '+cash+' · Spent '+spent
 }
 const quiet=light('#858595')
 let rear,inspected=-1
 const strip=document.getElementById('deskReadout')
 function readout(){
  const index=inspected<0?Math.max(0,leader):inspected
  if(!strip||!seats[index])return
  const out=strip.querySelector('output')
  if(out.textContent!==seats[index].readout)out.textContent=seats[index].readout
 }
 strip?.addEventListener('click',e=>{
  const step=e.target.dataset.step
  if(!step)return
  const i=inspected<0?Math.max(0,leader):inspected
  inspected=(i+Number(step)+seats.length)%seats.length
  readout()
 })
 let raf,leader=-1,lastLot=-1,lastAmount=0,zoom=1,view='bidder',baseFov=40
 let hold,drag,dragged=false,frameAt=0
 const controls=document.getElementById('camera')
 function mode(name){
  clearTimeout(hold)
  view=name
  for(const button of controls.querySelectorAll('[data-mode]')){
   button.setAttribute('aria-pressed',String(button.dataset.view===view))
  }
 }
 function panorama(){
  eye.copy(wide);target.copy(center);zoom=1;schedule()
 }
 function follow(){
  clearTimeout(hold)
  if(leader<0)return panorama()
  target.copy(seats[leader].g.position);target.y+=1.76;target.z+=.64
  eye.copy(target).add(new T.Vector3(-target.x*.055,3.25,6.05))
  zoom=1
  hold=setTimeout(panorama,2850)
  schedule()
 }
 function manual(){
  if(view==='free')return
  mode('free')
  eye.copy(camera.position);target.copy(aim)
  zoom=baseFov/camera.fov
 }
 function focus(action){
  if(action==='in'||action==='out'){
   manual()
   zoom=T.MathUtils.clamp(zoom*(action==='in'?1.18:1/1.18),.76,2.7)
  }else if(action==='free')manual()
  else{
   mode(action==='reset'?'bidder':action)
   panorama()
   if(action==='stage'){
    eye.set(0,6.3,9);target.set(0,3.66,-4)
   }else if(action==='bidder'&&leader>=0)follow()
  }
  schedule()
 }
 function pan(dx,dy){
  manual()
  const scale=eye.distanceTo(target)/Math.max(1,canvas.clientHeight)/zoom
  const x=T.MathUtils.clamp(target.x+dx*scale,-16,16)
  const y=T.MathUtils.clamp(target.y+dy*scale,.2,7)
  eye.x+=x-target.x
  eye.y=Math.max(4.8,eye.y+y-target.y)
  target.x=x;target.y=y;schedule()
 }
 canvas.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return
  dragged=false;drag={x:e.clientX,y:e.clientY,id:e.pointerId}
  canvas.setPointerCapture(e.pointerId)
 })
 canvas.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return
  const dx=drag.x-e.clientX,dy=e.clientY-drag.y
  if(!dragged&&Math.hypot(dx,dy)<5)return
  dragged=true;drag.x=e.clientX;drag.y=e.clientY
  pan(dx,dy)
 })
 canvas.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId)drag=null})
 canvas.addEventListener('keydown',e=>{
  const move={ArrowLeft:[-35,0],ArrowRight:[35,0],ArrowUp:[0,35],ArrowDown:[0,-35]}[e.key]
  if(move){e.preventDefault();pan(...move)}
 })
 mode('bidder')
 function schedule(){
  if(!raf)raf=requestAnimationFrame(render)
 }
 function render(now){
  raf=null
  const elapsed=frameAt?Math.min(90,now-frameAt):16
  const k=reduced?1:1-Math.exp(-elapsed/170)
  frameAt=now
  camera.position.lerp(eye,k);aim.lerp(target,k);camera.lookAt(aim)
  camera.fov+=(baseFov/zoom-camera.fov)*k;camera.updateProjectionMatrix()
  let moving=camera.position.distanceTo(eye)+aim.distanceTo(target)+Math.abs(camera.fov-baseFov/zoom)>.005
  let reaction=0
  seats.forEach(({arm,personRoot,began,band,won},i)=>{
   const age=Math.max(0,now-began)
   const f=Math.min(1,age/2300)
   const lift=reduced?0:Math.min(1,f*7,(1-f)*5)
   if(f<1&&!reduced)moving=true
   const win=reduced?1:Math.min(1,Math.max(0,(now-won)/950))
   band.scale.y=.09+.17*Math.sin(win*Math.PI)
   if(win<1)moving=true
   arm.rotation.x=1.51*(1-lift)
   arm.rotation.z=-.1-lift*.15
   arm.children.at(-1).rotation.x=0
   arm.children.at(-1).rotation.z=-arm.rotation.z
   personRoot.rotation.x=-lift*.14
   if(i===leader)reaction=lift*(1+.55*Math.sin(f*12))
  })
  hammer.rotation.z=-1.9+reaction
  renderer.render(scene,camera)
  if(moving)schedule()
  else frameAt=0
 }
 function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  renderer.setSize(w,h,false);camera.aspect=w/h
  baseFov=Math.max(39,2*Math.atan((rear===6 ? .68 : .60)/camera.aspect)*180/Math.PI)
  camera.fov=baseFov/zoom
  schedule()
 }
 new ResizeObserver(resize).observe(canvas)
 resize()
 function update(s,time,price){
  const g=s.progress
  leader=s.teams.findIndex(t=>t.id===g.leader)
  if(!rear){
   rear=layout(s.teams.length)
   camera.position.copy(wide);aim.copy(center);resize()
  }
  const changed=g.pos!==lastLot
  if(changed){
   lastLot=g.pos;lastAmount=0;inspected=-1
   seats.forEach(seat=>seat.began=-5000)
   if(view==='bidder'){clearTimeout(hold);panorama()}
  }
  s.teams.forEach((t,i)=>{
   if(!seats[i])addSeat(t,i,s.teams.length)
   board(t,i,s,price)
  })
  readout()
  // Replay all recent, confirmed bids since our last snapshot, including fast counters.
  if((g.amount||0)>lastAmount){
   for(const bid of s.bids){
    if(bid.amount<=lastAmount)break
    const seat=seats.find(t=>t.id===bid.bidder)
    if(seat&&s.now-Number(bid.at_ms)<2200)seat.began=performance.now()
   }
   lastAmount=g.amount
   const confirmed=s.bids[0]
   if(confirmed&&confirmed.bidder===g.leader&&confirmed.amount===g.amount&&s.now-Number(confirmed.at_ms)<2200){
    inspected=-1;readout()
    if(view==='bidder')follow()
   }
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
