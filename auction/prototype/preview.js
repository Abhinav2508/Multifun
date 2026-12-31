import * as T from 'three'
import {RoundedBoxGeometry} from './rounded.js'
import {hall} from './hall.js'
import {roster} from './venue.js'
import {delegate} from './delegate.js'

const $=s=>document.querySelector(s)
const canvas=$('canvas')
const {renderer,scene,camera,sun,stage,led,mesh,group,cube,light}=hall(canvas)
const pi=Math.PI
const material=(color,roughness=.75,metalness=0,map=null)=>new T.MeshStandardMaterial({color,roughness,metalness,map})
const gold=material('#d6a652',.34,.58),silver=material('#bbbed0',.32,.56),black=material('#181727')
const round=new RoundedBoxGeometry(1,1,1,4,.12)
const cyl=new T.CylinderGeometry(.5,.5,1,80)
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
const cloth=material('#6426ad',.92,0,weave),chair=material('#482187',.86,0,weave)
const contact=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:paint(128,128,c=>{
 const g=c.createRadialGradient(64,64,0,64,64,64)
 g.addColorStop(0,'#09051aef');g.addColorStop(.53,'#09051a90');g.addColorStop(1,'#09051a00')
 c.fillStyle=g;c.fillRect(0,0,128,128)
})})
function shadow(parent,x,y,z,w,d){
 const m=mesh(parent,plane,contact,x,y,z,w,d,1)
 m.rotation.x=-pi/2;m.castShadow=m.receiveShadow=false
}
stage.position.set(0,0,-4.3);stage.scale.setScalar(.42)
led('#201449',[['MULTIFUN',54,.20,'#e6bc71'],['AUCTION ARENA',104,.50,'white'],])
sun.position.set(-2,5,3);sun.intensity=2.3
Object.assign(sun.shadow.camera,{left:-2.6,right:2.6,top:2.6,bottom:-2.6,near:.2,far:12})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.mapSize.set(2048,2048)
sun.shadow.normalBias=.0018;sun.shadow.bias=-.00008
const rim=new T.DirectionalLight('#ffdfcb',2)
rim.position.set(2,3,-4);scene.add(rim)
for(const m of stage.children){
 if(m.isMesh&&m.geometry.type==='CylinderGeometry'&&m.scale.y<.04){
  const cap=material('#322d4f')
  m.material=[m.material,cap,cap]
 }
}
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
mesh(scene,cube,material('#ddd4e5',.96,0,carpet),0,-.03,0,26,.06,22)
for(const s of [-1,1]){
 for(let i=0;i<9;i++){
  const x=s*(4.6+i*.64)
  mesh(scene,cube,i%2?'#ac8567':'#bba591',x,2,-6,.63,4,.2)
  mesh(scene,cube,gold,x-.31,2,-5.89,.018,4,.02)
 }
}
const desk=group(scene,0,0,0)
shadow(desk,0,.003,0,3.4,2.6)
mesh(desk,cyl,cloth,0,.732,0,2.14,.035,1.58)
// Graduated folds beneath a tensioned top edge.
const skirt=new T.PlaneGeometry(1,1,480,32)
const pos=skirt.attributes.position
for(let i=0;i<pos.count;i++){
 const a=(pos.getX(i)+.5)*2*pi,t=.5-pos.getY(i)
 const pleat=.013*Math.sin(60*a+Math.sin(11*a))+.006*Math.sin(120*a)+.009*Math.cos(34*a)
 const tuck=(Math.cos(a)>.6?0:Math.max(0,Math.cos(4*a)))**2*Math.min(1,t*3) * Math.max(0,1-t*.6)
 const drape=-.27*tuck+t*.035+Math.min(1,t*4)*pleat
 pos.setXYZ(i,Math.sin(a)*(1.07+drape),.742-.69*t,Math.cos(a)*(.79+drape))
}
skirt.computeVertexNormals()
mesh(desk,skirt,cloth,0,0,0,1,1,1)
mesh(desk,cyl,gold,0,.725,0,2.155,.007,1.595)
const emblem=paint(768,512,c=>{
 c.translate(384,0)
 c.fillStyle='#240f48';c.strokeStyle='#ffcf71';c.lineWidth=10
 c.beginPath();c.moveTo(-180,25);c.lineTo(180,25);c.lineTo(170,280);c.quadraticCurveTo(160,390,0,479);c.quadraticCurveTo(-160,390,-170,280);c.closePath();c.fill();c.stroke()
 c.fillStyle='#ffcd69';c.beginPath();c.moveTo(-110,90);c.lineTo(-50,145);c.lineTo(0,68);c.lineTo(50,145);c.lineTo(110,90);c.lineTo(78,189);c.lineTo(-78,189);c.fill()
 c.textAlign='center';c.font='900 42px Arial';c.fillText('DELHI',0,250)
 c.font='italic 900 70px Arial';c.fillStyle='white';c.fillText('ROYALS',0,324)
 c.fillStyle='#ffcd69';c.font='bold 34px Arial';c.fillText('★',0,394)
})
const badge=material('white',.72,0,emblem);badge.alphaTest=.4
mesh(desk,plane,badge,0,.419,.861,.81,.54,1)
function laptop(x,z,yaw){
 const l=group(desk,x,.754,z);l.rotation.y=yaw
 shadow(l,0,0,0,.53,.36)
 mesh(l,round,silver,0,.008,0,.35,.016,.23)
 mesh(l,cube,black,0,.017,-.03,.31,.002,.12)
 for(let i=0;i<6;i++)mesh(l,cube,silver,0,.018,-.085+i*.02,.31,.001,.002)
 const lid=group(l,0,.012,-.11);lid.rotation.x=-.22
 mesh(lid,round,silver,0,.108,0,.35,.217,.009)
 mesh(lid,plane,badge,0,.108,-.005,.21,.14,1).rotation.y=pi
 const chart=paint(512,300,c=>{
  c.fillStyle='#160e2b';c.fillRect(0,0,512,300);c.fillStyle='white';c.font='bold 26px Arial';c.fillText('SQUAD   /   ANALYSIS',24,45)
  for(let i=0;i<13;i++){
   c.fillStyle=i%3?'#915bf6':'#ffbb5e'
   const h=60+(i*83)%135;c.fillRect(24+i*36,260-h,24,h)
  }
 })
 const screen=light('white');screen.map=chart
 mesh(lid,plane,screen,0,.108,.005,.332,.198,1)
}
laptop(-.72,-.045,-1.48);laptop(.275,-.44,pi)
const bottle=new T.LatheGeometry([[0,0],[.031,.002],[.033,.01],[.032,.145],[.03,.158],[.015,.18],[.014,.195]].map(([x,y])=>new T.Vector2(x,y)),24)
const glass=material('#ace4f3',.16,.14);glass.transparent=true;glass.opacity=.72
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
let angle=0,zoom=1,drag=null,mode='Idle',start=0
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e.clientX}
canvas.onpointermove=e=>{
 if(drag==null)return
 angle=T.MathUtils.clamp(angle+(drag-e.clientX)*.005,-1.3,1.3);drag=e.clientX
}
canvas.onlostpointercapture=()=>drag=null
$('#view').onclick=()=>{zoom=1.52}
$('#reset').onclick=()=>{zoom=1;angle=0}
$('#states').onclick=e=>{
 if(e.target.tagName!=='BUTTON')return
 for(const b of document.querySelectorAll('#states button'))b.setAttribute('aria-pressed',b===e.target)
 mode=e.target.textContent;start=performance.now()/1000
}
function resize(){
 renderer.shadowMap.enabled=$('#quality').value==='high'
 renderer.setPixelRatio(renderer.shadowMap.enabled?Math.min(devicePixelRatio,1.6):.85)
 renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight
 camera.fov=2*Math.atan(Math.max(.29,.55/camera.aspect))*180/pi
 camera.updateProjectionMatrix()
}
$('#quality').onchange=window.onresize=resize
resize()
async function run(){
 const table=$('#table')
 for(let i=0;i<10;i++)table.add(new Option('Table '+(i+1),i))
 const index=Math.max(0,Math.min(9,parseInt(location.search.slice(1))||0))
 table.value=index
 table.onchange=()=>location.search=table.value
 const moves=await Promise.all([seat(0,-1.04),seat(-1.31,-.10),seat(1.31,-.13)].map((chair,i)=>{
  const slot=index*3+i
  return delegate(roster[slot%roster.length],chair,i,index,false,null,Math.floor(slot/roster.length))
 }))
 $('#message').textContent=''
 let last=0,yaw=0
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 function draw(now){
  requestAnimationFrame(draw)
  if(now-last<1000/32)return
  const ease=1-Math.exp(-(now-last)*.008)
  last=now
  const t=now/1000,dt=t-start
  const pulse=Math.min(1,dt*3,Math.max(0,(3-dt)*2))
  for(const move of moves)move(reduced?0:t,mode==='Bid'?pulse:0,mode==='Won'?pulse:0,mode==='Outbid'?pulse:0,false,!reduced&&$('#quality').value==='high')
  yaw+=(angle-yaw)*ease
  camera.zoom+=(zoom-camera.zoom)*ease
  camera.position.set(3.65*Math.sin(yaw),1.32,3.65*Math.cos(yaw))
  camera.lookAt(0,.92+(camera.zoom-1)*.42,0)
  camera.updateProjectionMatrix()
  renderer.render(scene,camera)
 }
 requestAnimationFrame(draw)
}
run().catch(e=>{$('#message').textContent=e.message;console.error(e)})
