import * as T from 'three'
import {RoundedBoxGeometry} from './rounded.js'
import {delegate} from './delegate.js'


// Stable order across clients and late joins. Every ten seats start a new wardrobe.
export const roster=['owner','analyst','expert','director','scout','coach','manager','partner','selector','advisor']

export function venue({scene,stage,mesh,group,cube,light,display,sun,schedule,quality,reduced,camera}){
 const pi=Math.PI
 const material=(color,roughness=.75,metalness=0,map=null)=>new T.MeshStandardMaterial({color,roughness,metalness,map})
 const gold=material('#d6a652',.34,.58),silver=material('#bbbed0',.32,.56),black=material('#181727')
 const round=new RoundedBoxGeometry(1,1,1,2,.12)
 const cyl=new T.CylinderGeometry(.5,.5,1,40)
 const plane=new T.PlaneGeometry()
 function paint(w,h,draw){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  draw(c.getContext('2d'))
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
  return t
 }
 const weave=paint(512,512,c=>{
  c.fillStyle='#eee';c.fillRect(0,0,512,512)
  for(let i=0;i<512;i+=2){
   c.fillStyle='#0001';c.fillRect(0,i,512,1);c.fillRect(i,0,1,512)
  }
  for(let i=0;i<35000;i++){
   c.fillStyle=Math.random()<.5?'#fff4':'#0002'
   c.fillRect(Math.random()*512,Math.random()*512,2,2)
  }
 })
 weave.wrapS=weave.wrapT=T.RepeatWrapping
 weave.repeat.set(7,2)
 const contact=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:paint(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'#09051aef');g.addColorStop(.53,'#09051a90');g.addColorStop(1,'#09051a00')
  c.fillStyle=g;c.fillRect(0,0,128,128)
 })})
 function shadow(parent,x,y,z,w,d){
  const m=mesh(parent,plane,contact,x,y,z,w,d,1)
  m.rotation.x=-pi/2;m.castShadow=m.receiveShadow=false
 }
 const skirt=new T.PlaneGeometry(1,1,240,12)
 const pos=skirt.attributes.position
 for(let i=0;i<pos.count;i++){
  const a=(pos.getX(i)+.5)*2*pi,t=.5-pos.getY(i)
  const pleat=.013*Math.sin(60*a+Math.sin(11*a))+.006*Math.sin(120*a)+.009*Math.cos(34*a)
  const tuck=(Math.cos(a)>.6?0:Math.max(0,Math.cos(4*a)))**2*Math.min(1,t*3) * Math.max(0,1-t*.6)
  const drape=-.27*tuck+t*.035+Math.min(1,t*4)*pleat
  pos.setXYZ(i,Math.sin(a)*(1.07+drape),.742-.69*t,Math.cos(a)*(.79+drape))
 }
 skirt.computeVertexNormals()

 const bottle=new T.LatheGeometry([[0,0],[.031,.002],[.033,.01],[.032,.145],[.03,.158],[.015,.18],[.014,.195]].map(([x,y])=>new T.Vector2(x,y)),24)
 const glass=material('#ace4f3',.16,.14);glass.transparent=true;glass.opacity=.72
 const carpet=paint(256,256,c=>{
  c.fillStyle='#746681';c.fillRect(0,0,256,256)
  c.translate(128,128);c.rotate(pi/4)
  for(let r=18;r<195;r+=18){
   c.strokeStyle=r%36?'#80748c':'#695e79';c.lineWidth=3;c.strokeRect(-r,-r,2*r,2*r)
  }
  for(let i=0;i<19000;i++){c.fillStyle=Math.random()<.5?'#fff2':'#0002';c.fillRect(Math.random()*380-190,Math.random()*380-190,2,2)}
 })
 carpet.wrapS=carpet.wrapT=T.RepeatWrapping
 carpet.repeat.set(44,38)

 const chart=paint(256,144,c=>{
  c.fillStyle='#160e2b';c.fillRect(0,0,256,144)
  for(let i=0;i<12;i++){
   c.fillStyle=i%3?'#915bf6':'#ffbb5e'
   const h=30+(i*43)%94;c.fillRect(12+i*20,130-h,13,h)
  }
 })
 const screen=light('white');screen.map=chart
 // A pair of crossed willow bats and a red ball flank the central player screen.
 for(const side of [-1,1]){
  const insignia=group(stage,side*6.3,3.8,-4.2)
  for(const tilt of [-.57,.57]){
   const bat=group(insignia,0,0,0)
   bat.rotation.z=tilt
   mesh(bat,round,gold,0,.38,0,.32,1.58,.11)
   mesh(bat,cyl,silver,0,-.78,0,.105,.83,.105)
  }
  mesh(insignia,new T.SphereGeometry(.22,16,12),'#c32e49',0,.04,.18,1,1,1)
 }
 const presenter=group(stage,0,.75,-1.95)
 presenter.scale.setScalar(1.46)
 const keyLight=new T.SpotLight(0xffe1c3,115,13,.55,.62)
 keyLight.position.set(2.8,7.4,2)
 keyLight.target=presenter
 stage.add(keyLight)
 // Narrow brass and light strips follow the actual lectern.
 const podium=group(stage,2.85,.75,-1.95)
 for(const x of [-1,1]){
  mesh(podium,cube,gold,x, .66,1.03,.043,1.28,.04)
  mesh(podium,cube,light('#ffd598'),x*.93,.66,1.03,.018,1.14,.04)
 }
 mesh(podium,cube,gold,0,.075,1.03,2.05,.08,.05)
 const gavel=group(stage,0,0,0)
 mesh(gavel,cyl,gold,0,.14,0,.045,.38,.045)
 mesh(gavel,cyl,'#794325',0,.35,0,.14,.28,.14).rotation.z=pi/2
 let announce
 delegate('owner',presenter,0,3,true,gavel).then(fn=>{announce=fn;schedule()}).catch(console.warn)
 const room=group(scene,0,0,0)
 const rim=new T.DirectionalLight('#ffe3cc',1.45)
 rim.position.set(4,8,-6);scene.add(rim)
 sun.shadow.normalBias=.008
 sun.shadow.mapSize.set(2048,2048)
 const ceilingRails=group(room,0,0,0)
 const warm=light('#ffdb97'),violet=light('#b5a1ff')
 for(const m of stage.children){
  if(m.isMesh&&m.geometry.type==='CylinderGeometry'&&m.scale.y<.04){
   const cap=material('#342949',.29,.22)
   m.material=[m.material,cap,cap]
  }
 }
 // Bake the sconces and ceiling coffers once. Additional lights would affect every desk shader.
 const sconce=paint(128,384,c=>{
  c.fillStyle='#352335';c.fillRect(0,0,128,384)
  c.save();c.translate(64,170);c.scale(1,2.7)
  const pool=c.createRadialGradient(0,0,1,0,0,66)
  pool.addColorStop(0,'#ffd696');pool.addColorStop(.25,'#df85487d');pool.addColorStop(1,'#ff8d3700')
  c.fillStyle=pool;c.fillRect(-64,-80,128,160);c.restore()
  c.fillStyle='#ffdfa4';c.fillRect(60,146,8,48)
  c.fillStyle='#a77a52';c.fillRect(54,165,20,11)
 })
 const litWall=light('#fff1df');litWall.map=sconce
 const wall=material('#63465e'),panel=material('#382343')
 const panels=paint(256,256,c=>{
  c.fillStyle='#1b162c';c.fillRect(0,0,256,256)
  c.fillStyle='#523f5f';c.fillRect(4,4,248,248)
  c.fillStyle='#29223e';c.fillRect(10,10,236,236)
  c.fillStyle='#453756';c.fillRect(16,16,224,224)
  for(const x of [30,218]){
   c.fillStyle='#c99f7760';c.fillRect(x-5,42,18,172)
   c.fillStyle='#ffe5b6';c.fillRect(x,46,8,164)
  }
 })
 panels.wrapS=panels.wrapT=T.RepeatWrapping
 panels.repeat.set(9,9)
 const ceilingFinish=light('#eee0ff');ceilingFinish.map=panels
 for(const side of [-1,1]){
  for(let i=0;i<15;i++){
   const z=-9+i*2.45
   mesh(room,cube,i%2?litWall:panel,side*18,5.3,z,.4,11,2.44)
   mesh(room,cube,i%3?gold:warm,side*17.74,5.2,z-1.2,.08,10,.06)
  }
  for(let i=0;i<7;i++){
   const x=side*(14+i*.65)
   mesh(room,cube,wall,x,5,-10.05,.62,11,.35)
   mesh(room,cube,warm,x-.3,5,-9.84,.034,10,.04)
  }
  // Elevated lower gallery, recessed wall and ceiling coves.
  for(let i=0;i<10;i++){
   const z=-4+1.52*i
   mesh(room,round,panel,side*16.7,.66,z,1,.32,1.2)
   mesh(room,round,wall,side*17.15,1.28,z,.25,1.6,1.2)
  }
  for(let i=0;i<4;i++){
   const x=side*(3+i*4)
   mesh(ceilingRails,cube,violet,x,10.75,7,.09,.08,35)
  }
 }
 const ceiling=mesh(room,cube,ceilingFinish,0,11,7,36,.36,36)
 const rear=group(room,0,0,0)
 mesh(rear,cube,wall,0,5,25,36,11,.4)
 for(let i=-5;i<=5;i++){
  mesh(rear,cube,panel,i*3.2,5,24.6,2.99,10,.5)
  mesh(rear,cube,warm,i*3.2,7,24.27,2.7,.07,.07)
 }
 // Batch repeated furniture and wall pieces in their existing local coordinates.
 function batch(parent,exclude=[]){
  const groups=new Map()
  parent.updateWorldMatrix(true,true)
  const inv=parent.matrixWorld.clone().invert()
  parent.traverse(m=>{
   if(!m.isMesh||m.isSkinnedMesh||m.material.transparent||exclude.includes(m)||(parent!==ceilingRails&&m.parent===ceilingRails))return
   const id=m.geometry.uuid+m.material.uuid
   if(!groups.has(id))groups.set(id,[])
   groups.get(id).push(m)
  })
  for(const list of groups.values()){
   if(list.length<2)continue
   const first=list[0],batch=new T.InstancedMesh(first.geometry,first.material,list.length)
   batch.castShadow=first.castShadow
   batch.receiveShadow=first.receiveShadow
   list.forEach((m,i)=>{
    batch.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,m.matrixWorld))
    m.removeFromParent()
   })
   parent.add(batch)
  }
 }
 batch(rear)
 batch(room,[ceiling,...rear.children])
 batch(ceilingRails)
 const gallery=[]
 for(const side of [-1,1])for(const i of [0,2,3,6,8]){
  const chair=group(room,side*16.65,0,-4+i*1.52)
  chair.rotation.y=-side*1.85;chair.scale.setScalar(1.7)
  delegate(i%2?'analyst':'expert',chair,i%2?1:2,i).then(move=>{
   move(i,0,0,0,true);gallery.push(chair);schedule()
  }).catch(console.warn)
 }
 function animateRoom(time,bid){
  keyLight.intensity=quality.value==='low'?95:115+Math.max(0,bid||0)*18
  ceilingRails.visible=ceiling.visible=camera.position.y<10.65
  room.visible=Math.abs(camera.position.x)<17.5
  rear.visible=camera.position.z<24
  gallery.forEach(g=>g.visible=quality.value!=='low')
  gavel.visible=!!announce
  gavel.rotation.z=.8-bid*.55
  announce?.(time,bid*.56,0,0,false,quality.value==='high'&&!reduced)
 }

 function table(parent,team,index){
   const scene=group(parent,0,0,0)
   scene.scale.setScalar(1.58)
   const tone=new T.Color(team.color)
   const cloth=material(tone,.92,0,weave),chair=material(tone.clone().multiplyScalar(.63),.86,0,weave)
  const desk=group(scene,0,0,0)
  shadow(desk,0,.003,0,3.4,2.6)
  mesh(desk,cyl,cloth,0,.732,0,2.14,.035,1.58)
  // Graduated folds beneath a tensioned top edge.
  mesh(desk,skirt,cloth,0,0,0,1,1,1)
  const band=mesh(desk,cyl,gold,0,.725,0,2.155,.012,1.595)
  const emblem=paint(512,512,()=>{})
  let last=''
  function brand(t,mark){
   const key=t.logo+t.name+t.color
   if(last===key)return
   last=key
   const c=emblem.image.getContext('2d')
   c.clearRect(0,0,512,512);c.save();c.translate(256,256)
   c.fillStyle='#100f28';c.strokeStyle='#ffda84';c.lineWidth=16;c.beginPath()
   const shape=t.logo?.split(':')[0]
   if(shape==='round')c.arc(0,0,222,0,2*pi)
   else if(shape==='hex')for(let i=0;i<6;i++)c.lineTo(230*Math.sin(i*pi/3),230*Math.cos(i*pi/3))
   else{c.moveTo(-198,-206);c.lineTo(198,-206);c.lineTo(184,58);c.quadraticCurveTo(166,160,0,226);c.quadraticCurveTo(-166,160,-184,58)}
   c.closePath();c.fill();c.stroke()
   c.textAlign='center';c.fillStyle='#ffda84';c.font='bold 64px system-ui';c.fillText('★',0,-88)
   c.fillStyle='white';c.font='900 150px system-ui';c.fillText(mark,0,62,342)
   c.restore();emblem.needsUpdate=true
  }
  const badge=material('white',.72,0,emblem);badge.alphaTest=.4
  mesh(desk,plane,badge,-.78,.41,.65,.36,.36,1).rotation.y=-.64
  mesh(desk,plane,badge,.78,.41,.65,.36,.36,1).rotation.y=.64
  function laptop(x,z,yaw){
   const l=group(desk,x,.754,z);l.rotation.y=yaw
   shadow(l,0,0,0,.53,.36)
   mesh(l,round,silver,0,.008,0,.35,.016,.23)
   mesh(l,cube,black,0,.017,-.03,.31,.002,.12)
   for(let i=0;i<6;i++)mesh(l,cube,silver,0,.018,-.085+i*.02,.31,.001,.002)
   const lid=group(l,0,.012,-.11);lid.rotation.x=-.22
   mesh(lid,round,silver,0,.108,0,.35,.217,.009)
   mesh(lid,plane,badge,0,.108,-.005,.21,.14,1).rotation.y=pi
   mesh(lid,plane,screen,0,.108,.005,.332,.198,1)
  }
  laptop(-.72,-.045,-1.48);laptop(.275,-.44,pi)
  for(const [x,z] of [[-.69,.32],[.54,-.36],[.69,.24]]){
   const b=group(desk,x,.751,z)
   shadow(b,0,.001,0,.14,.1)
   mesh(b,bottle,glass,0,0,0,1,1,1)
   mesh(b,cyl,'#16619c',0,.198,0,.033,.02,.033)
   mesh(b,cyl,'#e5f5ff',0,.086,0,.067,.052,.067)
   mesh(b,cyl,'#368392',0,.068,0,.068,.009,.068)
  }
  mesh(desk,cube,'#fff6de',.67,.01+.744,-.08,.24,.006,.31).rotation.y=.28
  mesh(desk,cyl,black,.61,.766,-.05,.012,.164,.012).rotation.z=1.56
  function seat(x,z){
   const g=group(scene,x,0,z);g.rotation.y=Math.atan2(-x,-z)
   shadow(g,0,.004,0,.98,.95)
   for(const i of [-1,1])for(const j of [-1,1])mesh(g,cyl,silver,.19*i,.205,.18*j,.031,.41,.031)
   mesh(g,round,chair,0,.408,0,.55,.119,.52)
   mesh(g,round,chair,0,.751,-.26,.55,.81,.123).rotation.x=-.11
   mesh(g,round,cloth,0,.795,-.21,.485,.68,.052).rotation.x=-.11
   return g
  }

  const seats=[seat(0,-1.04),seat(-1.31,-.1),seat(1.31,-.13)]
  batch(scene,[band])
  const paddle=group(scene,-.32,1.22,-.57)
  mesh(paddle,cyl,gold,0,.1,0,.022,.27,.022)
  mesh(paddle,cyl,cloth,0,.31,0,.25,.045,.25).rotation.x=pi/2
  display(paddle,0,.31,.026,.17,.15)('#17142e',[[String(team.number),660,.5,'white']])
  paddle.visible=false
  const moves=[]
  const ready=Promise.all(seats.map(async (seat,i)=>{
   const slot=index*seats.length+i
   const role=roster[slot%roster.length]
   const edition=Math.floor(slot/roster.length)
   const move=await delegate(role,seat,i,index,false,i===0?paddle:null,edition)
   move(index,0,0,0,true)
   moves.push(move)
  }))
  const front=group(scene,0,.411,.877)
  const label=display(front,0,0,0,1.32,.41)
  const back=group(scene,0,.52,-1.43)
  back.rotation.y=pi
  const badgeBack=display(back,0,0,0,2.23,.69)
  const localEye=new T.Vector3(),inverse=new T.Quaternion()
  // In the overview, chair backs must never mask the public readout.
  const overview=back.children[0]
  overview.material.depthTest=false
  overview.material.depthWrite=false
  overview.material.transparent=true
  overview.renderOrder=10
  let next=0,wasFar,wasExpressive
  function animate(now,lift,won,lost){
   const distance=camera.position.distanceTo(parent.position)
   // Rotate the outward display toward the overview camera, without covering the front plate.
   localEye.copy(camera.position).sub(parent.position).applyQuaternion(inverse.copy(parent.quaternion).invert())
   back.visible=distance>8&&localEye.y>6
   front.visible=!back.visible
   if(back.visible){
    const angle=Math.atan2(localEye.x,localEye.z)
    back.position.set(Math.sin(angle)*1.33,.77,Math.cos(angle)*1.33)
    back.quaternion.multiplyQuaternions(inverse,camera.quaternion)
   }
   const far=distance>(quality.value==='low'?7:quality.value==='high'?17:11)
   paddle.visible=lift>.08

   paddle.rotation.z=-.16*lift
   const expressive=quality.value==='high'&&!reduced&&!far
   if(expressive===wasExpressive&&far===wasFar&&now<next&&!lift&&!won&&!lost)return
   wasFar=far;wasExpressive=expressive
   next=now+(far?320:48)
   for(const move of moves)move(reduced?0:now*.001,lift,won,lost,far,expressive)
  }
  return {ready,brand,band,label,badge:badgeBack,animate}
 }
 return {table,animateRoom,carpet,presenter}
}
