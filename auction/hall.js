import * as T from './three.module.js'

// Local +Z points from each chair across its desk toward the auction floor.
export function seating(count){
 const span=Math.min(220,88+(count-2)*18)*Math.PI/180
 const gap=span/(count-1)
 const radius=Math.max(7,2.65/Math.tan(gap/2)+1.95)
 return Array.from({length:count},(_,i)=>{
  const angle=i*gap-span/2
  return {x:radius*Math.sin(angle),z:2+radius*Math.cos(angle),yaw:angle+Math.PI,radius}
 })
}

// Shared low-poly geometry. Render on updates and during paddle motion only.
export function hall(canvas,onTeam,createVenue){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})

 const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,2,.1,100)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const mobile=matchMedia('(max-width: 800px)').matches
 const wide=new T.Vector3(0,9,18),center=new T.Vector3(0,2.3,0)
 const eye=wide.clone(),aim=center.clone(),target=center.clone()
 camera.position.copy(wide);camera.lookAt(center)
 let slowFrames=0,shot=''
 const preferred=document.getElementById('quality')
 const adaptive=document.getElementById('adaptive')
 const quality={value:preferred.value}
 const levels=['low','medium','high']
 let fastFrames=0,lastChange=0,sampleAt=0
 function graphics(){
  slowFrames=fastFrames=0
  const status=document.getElementById('qualityStatus')
  if(status)status.textContent='Rendering at '+quality.value+' quality'+(adaptive?.checked?' · Auto':' · Fixed')
  const high=quality.value==='high'
  renderer.shadowMap.enabled=high
  renderer.setPixelRatio(Math.min(devicePixelRatio,high?1.75:quality.value==='low' ? .75:1.15))
  resize()
 }
 function resetQuality(){
  quality.value=preferred.value
  lastChange=performance.now()
  graphics()
 }
 preferred.onchange=()=>{localStorage.arenaQuality=preferred.value;resetQuality()}
 adaptive?.addEventListener('change',resetQuality)
 renderer.shadowMap.type=T.PCFShadowMap
 scene.background=new T.Color(0x11132c)
 const sun=new T.DirectionalLight(0xffede1,2.2)
 sun.position.set(4,12,7)
 sun.castShadow=true
 sun.shadow.mapSize.set(1024,1024)
 Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20})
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
  return (bg,lines,photo)=>{
   const key=bg+JSON.stringify(lines)+(photo?.src||'')
   if(key===old)return
   old=key
   ctx.fillStyle=bg;ctx.fillRect(0,0,1024,1024*h/w)
   if(w>10){
    ctx.fillStyle='#2e1c56';ctx.fillRect(0,0,1024,108)
    ctx.fillStyle='#271a45';ctx.fillRect(0,330,1024,82)
    ctx.fillStyle='#fcc46c';ctx.fillRect(0,105,1024,3)
    for(let i=0;i<10;i++)ctx.fillRect(992-10*i,355,4,25)
   }
   if(photo){
    const scale=Math.max(292/photo.naturalWidth,388/photo.naturalHeight)
    const sw=292/scale,sh=388/scale
    ctx.drawImage(photo,(photo.naturalWidth-sw)/2,(photo.naturalHeight-sh)*.26,sw,sh,10,12,292,388)
   }
   ctx.textAlign='center';ctx.textBaseline='middle'
   for(const [s,size,y,color] of lines){
    ctx.font='900 '+size+'px system-ui';ctx.fillStyle=color
    ctx.fillText(s,photo?658:512,1024*h/w*y,photo?676:956)
   }
   tex.needsUpdate=true
  }
 }
 const mint='#8cf1d1',gold='#ffbd52',navy='#17182e'
 const light=color=>new T.MeshBasicMaterial({color})
 const trim=light('#67f9ff'),brass=light(gold)
 mesh(scene,cube,light('#101329'),0,-.24,0,200,.45,200)
 // Recessed backdrop continues the illuminated stage across wide screens.
 mesh(scene,cube,'#24123e',0,5,-11,100,22,.5)
 for(const sign of [-1,1]){
  for(let i=0;i<10;i++){
   const x=sign*(15+2*i)
   mesh(scene,cube,i%2?'#362155':'#29174a',x,5,-10.5,1.95,16,.48)
   mesh(scene,cube,i%3?trim:brass,x,5,-10.2,.06,10,.05)
  }
 }
 const wings=[]
 const stage=group(scene,0,0,-9)
 mesh(stage,cube,'#161836',0,4,-6,29,13,.5)
 // Three curved risers and illuminated apron.
 for(let i=0;i<3;i++){
  mesh(stage,disc,'#302a61',0,.12+i*.25,-4.4,18-i*1.2,.25,10-i*.85)
  mesh(stage,disc,i===2?brass:trim,0,.23+i*.25,-4.4,18.02-i*1.2,.035,10.02-i*.85)
 }
 for(const sign of [-1,1]){
  const wing=group(stage,sign*9,0,-3.3)
  wing.rotation.y=-sign*.56
  mesh(wing,cube,navy,0,4,0,6.8,11,.5)
  for(let i=-3;i<=3;i++){
   mesh(wing,cube,'#393467',i,4,.32,.78,9,.26)
   mesh(wing,cube,i%2?brass:trim,i,3.7,.47,.05,7.6,.05)
  }
  const flag=display(wing,0,4.5,.55,3,4)
  wings.push(flag)
  flag('#271f58',[['AA',360,.28,gold],['AUCTION',174,.59,'white'],['ARENA',214,.73,mint]])
  const beam=new T.MeshBasicMaterial({color:0x6fb9ff,transparent:true,opacity:.10,depthWrite:false})
  for(let i=0;i<3;i++){
   const x=sign*(5.5+i*1.7)
   mesh(stage,disc,trim,x,7.3,-3,.56,.25,.56)
   const cone=mesh(stage,new T.CylinderGeometry(.13,1.25,7.3,12,1,true),beam,x-sign*1.1,3.86,-2.9,1,1,1)
   cone.rotation.z=-sign*.32
  }
 }
 mesh(stage,cube,navy,0,4.48,-5.42,11.5,4.9,.5)
 for(const y of [2.09,6.87])mesh(stage,cube,brass,0,y,-5.14,11.45,.06,.1)
 const led=display(stage,0,4.48,-5.12,11.2,4.5)
 // An illuminated edge sweeps across the board without re-uploading the player texture.
 const reveal=mesh(stage,cube,trim,0,6.76,-5.04,1,.055,.035)
 reveal.visible=false
 let introduced='',introAt=-Infinity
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
 const auctioneer=group(stage,0,.75,-1.95)
 const hammer=person(auctioneer,'#9173df',2)
 mesh(hammer,cube,gold,0,.91,0,.08,.54,.08)
 mesh(hammer,cube,'#ae5831',0,1.18,0,.45,.22,.24)
 mesh(auctioneer,cube,navy,0,.52,.51,1.75,1.04,.6)
 mesh(auctioneer,cube,gold,0,1.06,.51,1.95,.1,.7)
 display(auctioneer,0,.55,.82,1.49,.5)(navy,[['ARENA',190,.5,mint]])
 const venue=createVenue?.({scene,stage,mesh,group,cube,light,display,sun,schedule,quality,reduced,camera})
 if(venue){
  // Keep the original lectern, switch to the standing rig behind it.
  for(const child of auctioneer.children.slice(0,-3))child.visible=false
  auctioneer.position.x=venue.presenter.position.x=2.85
  auctioneer.scale.setScalar(1.25)
 }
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

 let positions,mySeat=0
 const green=light('#53ffc0'),red=light('#ff5269')
 const halo=new T.Mesh(new T.RingGeometry(2.75,2.88,64),green)
 halo.rotation.x=-Math.PI/2;halo.visible=false;scene.add(halo)
 const spot=new T.SpotLight(0x60ffbb,65,12,.48,.5)
 spot.target=halo;scene.add(spot)
 const carpet=mesh(scene,disc,'#26183e',0,-.09,2,1,.17,1)
 if(venue)carpet.material=new T.MeshStandardMaterial({color:'#ab95b3',map:venue.carpet,roughness:.98})
 const tracks=new T.Group()
 scene.add(tracks)
 function layout(count){
  for(const ring of tracks.children)ring.geometry.dispose()
  tracks.clear()
  positions=seating(count)
  const r=positions[0].radius
  stage.position.z=venue?-5.6:-3.8
  carpet.scale.x=carpet.scale.z=(r+2)*2
  for(let j=0;j<3;j++){
   const arc=new T.Mesh(new T.RingGeometry(r+2.4+j*1.6,r+2.46+j*1.6,96),light('#654895'))
   arc.rotation.x=-Math.PI/2;arc.position.set(0,.005,2);tracks.add(arc)
  }
  wide.set(0,6+r*.73,12+r*1.21)
  center.set(0,1.6,r*.38)
  if(venue){
   wide.set(0,4.2+r*.89,10+r*1.38)
   center.set(0,.5,r*.41)
  }
  for(const [radius,width,color] of [[r+1.4,.09,trim],[r-2.6,.05,brass],[3.7,.09,trim],[3.5,.025,brass]]){
   const ring=new T.Mesh(new T.RingGeometry(radius,radius+width,96),color)
   ring.rotation.x=-Math.PI/2;ring.position.set(0,.01,2);tracks.add(ring)
  }
  if(seats.length)return
  eye.copy(wide);target.copy(center)
  mesh(scene,disc,'#262753',0,.035,2,6.9,.08,6.9)
  // Inlaid centre medallion faces the overhead and wide cameras.
  const floor=group(scene,0,.09,2)
  floor.rotation.x=-Math.PI/2
  display(floor,0,0,0,5,1.7)('#272951',[['MULTIFUN',146,.3,'white'],['A U C T I O N   A R E N A',54,.74,mint]])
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
 function addSeat(t,i){
  const {x,z,yaw}=positions[i]
  const g=group(scene,x,.07,z)
  g.rotation.y=yaw
  if(venue){
   const table=venue.table(g,t,i)
   const seat={...table,g,id:t.id,began:-5000,won:-5000,lost:-5000}
   seats.push(seat)
   table.ready.then(schedule).catch(err=>console.warn('Delegate assets unavailable',err))
   return
  }
  mesh(g,cube,'#332c56',0,-.035,.55,4.94,.07,2.9)
  const back=group(g,0,0,-.72)
  back.rotation.y=Math.PI
  const badge=display(back,0,1.38,0,3.95,.75)
  delegate(g,t,i,-1)
  const {arm,personRoot}=delegate(g,t,i,0)
  delegate(g,t,i,1)
  mesh(arm,cube,gold,0,.93,0,.08,.54,.07)
  mesh(arm,ball,t.color,0,1.35,0,.91,.91,.16)
  display(arm,0,1.35,.09,.6,.57)(navy,[[String(t.number),720,.5,'#fff']])
  mesh(g,cube,navy,0,.68,1.23,4.68,1.36,1.18)
  mesh(g,cube,t.color,0,1.39,1.23,4.78,.13,1.28)
  const plate=group(g,0,1.47,1.23)
  plate.rotation.x=-Math.PI/2
  const logoPlate=display(plate,0,0,0,1.3,.93)
  const band=mesh(g,cube,trim,0,.08,1.84,4.68,.09,.05)
  const label=display(g,0,.74,1.838,4.58,1.19)
  if(!mobile){
   mesh(g,cube,'#bac3db',-1.5,1.47,1.16,.86,.035,.58).rotation.y=.15
   mesh(g,cube,navy,1.52,1.66,1.24,.85,.45,.06).rotation.x=-.22
   mesh(g,cube,t.color,1.52,1.66,1.28,.22,.08,.04)
  }
  seats.push({logoPlate,badge,arm,g,personRoot,label,band,id:t.id,began:-5000,won:-5000})
 }
 function board(t,i,s,price){
  const seat=seats[i],g=s.progress,a=t.squad
  const mark=t.logo?.split(':')[1]||t.name.split(' ').slice(0,2).map(w=>Array.from(w)[0]).join('').toUpperCase()
  seat.brand?.(t,mark)
  seat.logoPlate?.(navy,[[mark,mark.length===3?330:460,.5,'white']])
  const next=g.amount?g.amount+(g.step||s.settings.step):s.player?.base
  const inactive=!t.online||s.status!=='RUNNING'||g.phase!=='OPEN'||t.purse<next||
   (s.settings.ipl&&(!a.slots||(!a.foreignSlots&&s.player?.country!=='India')))
  const state=i===leader&&g.phase==='SOLD'?'WON':g.passed?.includes(t.id)?'PASS':
   i===leader&&g.phase==='OPEN'?'BIDDING':inactive?'INACTIVE':'ACTIVE'
  const hot=state==='BIDDING'||state==='WON'
  if(state==='WON'&&seat.state!=='WON')seat.won=performance.now()
  if(g.phase==='SOLD'&&seat.lastPhase==='OPEN'&&i!==leader)seat.lost=performance.now()
  seat.lastPhase=g.phase
  seat.state=state
  seat.band.material=state==='WON'?brass:hot?green:state==='PASS'?red:state==='ACTIVE'?trim:quiet
  if(hot){
   halo.visible=true;halo.material=seat.band.material
   spot.visible=quality.value!=='low'
   spot.color.copy(halo.material.color)
   spot.position.copy(seat.g.position);spot.position.y=7
   halo.position.set(seat.g.position.x,.04,seat.g.position.z)
  }
  const title=(t.logo?mark+'  ':'')+'#'+String(t.number).padStart(2,'0')+' '+t.name
  const cash=price(t.purse),spent=price((t.budget??s.settings.budget)-t.purse)
  const detail=a.total+'/25 · '+a.indian+' IND · '+a.foreign+'/8 OS · '+a.slots+' left'
  if(venue){
   const bg=state==='PASS'?'#80233d':state==='WON'?'#774318':hot?'#005d51':'#140f28'
   const rows=[[title,86,.18,'white'],[state+'   '+cash,84,.5,hot?gold:state==='PASS'?'#ffe0eb':mint],
    [a.total+'/25    '+a.slots+' LEFT    '+a.foreign+'/8 OS',74,.82,'#f0eaff']]
   seat.badge(bg,rows)
   seat.label(bg,rows)
  }else{
  seat.badge(state==='PASS'?'#862439':state==='WON'?'#804714':hot?'#00614e':navy,[
   [title,85,.29,'white'],[state+'   '+cash,68,.76,state==='WON'?gold:mint]])
  seat.label(hot?'#55320c':state==='PASS'?'#4a2439':navy,[
   [title,88,.18,'white'],[state+'   '+cash,82,.5,hot?gold:state==='PASS'?'#ffc6cc':mint],
   [detail+' · Spent '+spent,55,.84,'white']])
  }
  seat.readout=title+' · '+state+' · '+detail+' · Purse '+cash+' · Spent '+spent
 }
 const quiet=light('#858595')
 let inspected=-1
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
 let raf,leader=-1,lastLot=-1,lastAmount=0,zoom=1,view='broadcast',baseFov=40
 let idleTimer,renderDue=0
 let hold,drag,dragged=false,frameAt=0
 const controls=document.getElementById('camera')
 const cinematic=document.getElementById('cinematic')
 const autoView=()=>cinematic?.checked===false?'wide':'broadcast'
 let bidAt=-Infinity
 function podium(){
  clearTimeout(hold)
  eye.set(2.1,3.05,stage.position.z+2.9)
  target.set(venue?2.85:0,2.59,stage.position.z-1.95)
  zoom=1.23
  schedule()
 }
 function celebration(){
  clearTimeout(hold)
  const g=seats[leader].g
  eye.copy(g.localToWorld(new T.Vector3(.86,2.52,Math.max(4.65,6/camera.aspect))))
  target.copy(g.localToWorld(new T.Vector3(0,1.65,.13)))
  zoom=1.04
  schedule()
 }
 function mode(name){
  clearTimeout(hold)
  view=name;shot=''
  if(name!=='mine'){inspected=-1;readout()}
  for(const button of controls.querySelectorAll('[data-mode]')){
   button.setAttribute('aria-pressed',String(button.dataset.view===view))
  }
 }
 function panorama(){
  eye.copy(wide);target.copy(center);zoom=1;schedule()
 }
 function desk(index){
  const g=seats[index].g
  target.copy(g.localToWorld(new T.Vector3(0,1.68,.55)))
  eye.copy(g.localToWorld(venue?new T.Vector3(0,2.25,Math.max(5.05,6.6/Math.max(1,camera.aspect))):new T.Vector3(0,4.9,8.2)))
  inspected=index;readout();zoom=1
 }
 function follow(){
  clearTimeout(hold)
  if(leader<0)return panorama()
  desk(leader)
  inspected=-1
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
   mode(action==='reset'?autoView():action)
   panorama()
   if(action==='stage'){
    eye.set(0,6.3,stage.position.z+10);target.set(0,3.66,stage.position.z-4)
   }else if(action==='mine')desk(mySeat)
   else if(action==='top'){
    eye.set(0,37,1.5);target.set(0,0,1.4)
   }else if(action==='podium')podium()
   else if((action==='bidder'||action==='broadcast')&&leader>=0)follow()
  }
  schedule()
 }
 function orbitBy(dx,dy){
  manual()
  const orbit=new T.Spherical().setFromVector3(eye.clone().sub(target))
  orbit.theta+=dx*.006
  orbit.phi=T.MathUtils.clamp(orbit.phi+dy*.005,.035,1.22)
  eye.setFromSpherical(orbit).add(target)
  eye.y=Math.max(4.6,eye.y)
  eye.z=Math.max(stage.position.z-.3,eye.z)
  schedule()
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
  orbitBy(dx,dy)
 })
 canvas.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId)drag=null})
 canvas.addEventListener('keydown',e=>{
  const move={ArrowLeft:[-35,0],ArrowRight:[35,0],ArrowUp:[0,35],ArrowDown:[0,-35]}[e.key]
  if(move){e.preventDefault();orbitBy(...move)}
 })
 mode(autoView())
 function schedule(){
  clearTimeout(idleTimer)
  if(!raf)raf=requestAnimationFrame(render)
 }
 function render(now){
  raf=null
  if(canvas.hidden||document.hidden){frameAt=0;return}
  // Ignore low-frequency idle redraws. Only sample consecutive animation frames.
  const tick=now-sampleAt
  sampleAt=now
  if(adaptive?.checked&&frameAt&&tick>0&&tick<500&&!document.hidden){
   slowFrames=tick>40?slowFrames+1:Math.max(0,slowFrames-2)
   fastFrames=tick<25?fastFrames+1:Math.max(0,fastFrames-4)
   const level=levels.indexOf(quality.value)
   const down=slowFrames>=30&&level>0
   const up=fastFrames>=180&&level<levels.indexOf(preferred.value)
   if((down||up)&&now-lastChange>(down?2200:15000)){
    quality.value=levels[level+(down?-1:1)]
    lastChange=now
    graphics()
   }
  }
  // Pace GPU work while moving. Keep sampling the browser's animation ticks
  // independently so a deliberate 30 fps cap never looks like a slow GPU.
  const interval=1000/(quality.value==='low'?30:quality.value==='medium'?45:60)
  if(frameAt&&now+1<renderDue&&!reduced){schedule();return}
  renderDue=frameAt?Math.max(renderDue+interval,now):now+interval
  const elapsed=frameAt?Math.min(90,now-frameAt):16
  const k=reduced?1:1-Math.exp(-elapsed/170)
  frameAt=now
  // Interpolate the orbit, so switching opposite desks never crosses the focus point.
  const from=new T.Spherical().setFromVector3(camera.position.clone().sub(aim))
  const to=new T.Spherical().setFromVector3(eye.clone().sub(target))
  const turn=to.theta-from.theta
  from.theta+=Math.atan2(Math.sin(turn),Math.cos(turn))*k
  from.phi+=(to.phi-from.phi)*k
  from.radius+=(to.radius-from.radius)*k
  aim.lerp(target,k)
  camera.position.setFromSpherical(from).add(aim)
  camera.position.z=Math.max(stage.position.z-.3,camera.position.z)
  if(venue&&camera.position.y<3.5){
   for(const seat of seats){
    const d=Math.hypot(camera.position.x-seat.g.position.x,camera.position.z-seat.g.position.z)
    camera.position.y=Math.max(camera.position.y,3.5-T.MathUtils.smoothstep(d,2.85,4.5)*2)
   }
  }
  camera.lookAt(aim)
  camera.fov+=(baseFov/zoom-camera.fov)*k;camera.updateProjectionMatrix()
  const orbitDelta=Math.abs(from.radius-to.radius)+Math.abs(from.phi-to.phi)+Math.abs(Math.sin((from.theta-to.theta)/2))
  let moving=orbitDelta+aim.distanceTo(target)+Math.abs(camera.fov-baseFov/zoom)>.005
  const sweep=(now-introAt)/850
  reveal.visible=sweep>=0&&sweep<1&&quality.value!=='low'&&cinematic?.checked!==false
  if(reveal.visible){
   reveal.position.x=-5+10*sweep
   moving=true
  }
  let reaction=0
  seats.forEach(({arm,personRoot,began,band,won},i)=>{
   const age=Math.max(0,now-began)
   const f=Math.min(1,age/2300)
   const lift=reduced?0:Math.min(1,f*7,(1-f)*5)
   if(f<1&&!reduced)moving=true
   const win=reduced?1:Math.min(1,Math.max(0,(now-won)/950))
   if(venue){
    const loss=reduced?1:T.MathUtils.clamp((now-seats[i].lost)/1450,0,1)
    seats[i].animate(now,lift,win===1?0:Math.sin(win*Math.PI),loss===1?0:Math.sin(loss*Math.PI))
    if(win<1||loss<1)moving=true
    if(i===leader)reaction=lift
    return
   }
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
  venue?.animateRoom(reduced?0:now*.001,reaction)
  renderer.render(scene,camera)
  if(moving)schedule()
  else{
   frameAt=0
   if(venue&&!reduced&&!canvas.hidden)idleTimer=setTimeout(schedule,quality.value==='low'?220:100)
  }
 }
 function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  renderer.setSize(w,h,false);camera.aspect=w/h
  baseFov=Math.max(50,2*Math.atan(.78/camera.aspect)*180/Math.PI)
  camera.fov=baseFov/zoom
  schedule()
 }
 new ResizeObserver(resize).observe(canvas)
 graphics()
 // Keep a single decoded photo and ignore stale loads after rapid lot changes.
 let requested='',portrait=null,screenRows
 function showLot(src,rows){
  screenRows=rows
  if(requested!==src){
   requested=src
   portrait=null
   if(src){
    const img=new Image()
    img.decoding='async'
    img.onload=()=>{
     if(src!==requested)return
     portrait=img
     led('#111839',screenRows,img)
     schedule()
    }
    img.src=src
   }
  }
  led('#111839',rows,portrait)
 }
 function update(s,time,price,photo=''){
  const g=s.progress
  leader=s.teams.findIndex(t=>t.id===g.leader)
  spot.visible=halo.visible=false
  const resized=positions&&positions.length!==s.teams.length
  if(resized){
   layout(s.teams.length)
   seats.forEach(({g},i)=>{
    const {x,z,yaw}=positions[i]
    g.position.set(x,.07,z);g.rotation.y=yaw
   })
   if(view!=='free')focus(view)
  }
  if(!positions){
   mySeat=Math.max(0,s.teams.findIndex(t=>t.id===s.me))
   layout(s.teams.length)
   camera.position.copy(wide);aim.copy(center);resize()
  }
  const changed=g.pos!==lastLot
  if(changed){
   lastLot=g.pos;lastAmount=0;bidAt=-Infinity;inspected=view==='mine'?mySeat:-1
   seats.forEach(seat=>{seat.began=seat.lost=seat.won=-5000})
   if(view==='bidder'||view==='broadcast'){clearTimeout(hold);panorama()}
  }
  s.teams.forEach((t,i)=>{
   if(!seats[i])addSeat(t,i)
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
    inspected=view==='mine'?mySeat:-1;readout()
    bidAt=Date.now()-Math.max(0,s.now-Number(confirmed.at_ms))
    if(view==='bidder'||view==='broadcast')follow()
   }
  }
  // A late paddle takes precedence over the countdown. Never cut on a provisional bid.
  const closing=g.phase==='OPEN'&&time<=3&&Date.now()-bidAt>=1100
  const nextShot=g.phase==='SOLD'?'winner':closing?'podium':'wide'
  if(view==='broadcast'&&!reduced&&s.status==='RUNNING'&&shot!==g.pos+nextShot){
   shot=g.pos+nextShot
   if(nextShot==='winner'&&leader>=0)celebration()
   else if(nextShot==='podium')podium()
   else if(!g.leader)panorama()
  }
  const pause=g.phase==='INTERMISSION'
  const franchise=s.teams[leader]
  const sold=g.phase==='SOLD'&&franchise
  const mark=franchise?.logo?.split(':')[1]||franchise?.name.split(' ').map(w=>w[0]).join('').slice(0,3).toUpperCase()
  for(const wing of wings){
   if(franchise&&!pause)wing(franchise.color,[[mark,365,.26,'white'],[sold?'SOLD':'LEADING',112,.55,gold],[franchise.name,115,.71,'white']])
   else wing('#271f58',[['AA',360,.28,gold],['AUCTION',174,.59,'white'],['ARENA',214,.73,mint]])
  }
  if(s.player&&g.phase==='OPEN'&&introduced!==g.pos){
   introduced=g.pos
   if(!reduced&&!franchise&&time>3&&quality.value!=='low'&&cinematic?.checked!==false)introAt=performance.now()
  }
  if(g.phase!=='OPEN'||franchise||s.status!=='RUNNING')introAt=-Infinity
  const heading=s.status!=='RUNNING'?s.status:sold?'SOLD   /   '+franchise.name:g.phase==='OPEN'?'LOT '+(g.pos+1)+'    /    '+time+'s':g.phase
  showLot(pause||!s.player?'':photo,[[heading,55,.16,sold?gold:mint],
   [pause?'Up next':s.player?.name||'Mystery player',90,.43,'white'],
   [pause?s.settings.sets[s.currentSet+1]?.label:price(g.amount||s.player?.base||0)+'   '+(s.teams[leader]?.name||'Base price'),61,.70,gold],
   [pause?'AUCTION ARENA':s.settings.sets?.[s.currentSet]?.label||'MULTIFUN    /    AUCTION ARENA',26,.9,'#d6c9fb']])
  schedule()
 }
 update.focus=focus
 return update
}
