import * as T from 'three'

const parents=[-1,0,1,1,3,4,0,6,7,1,9,10,0,12,13]
const maps=new Map()
const loader=new T.TextureLoader()
function texture(name){
 if(!maps.has(name)) maps.set(name,loader.loadAsync(new URL(name,import.meta.url).href).then(t=>{
  t.colorSpace=T.SRGBColorSpace
  t.anisotropy=4
  return t
 }))
 return maps.get(name)
}

// Geometry and material maps are shared across all teams. Only bone transforms are per seat.
const templates=new Map()
const isHair=name=>/^(short|braid|bob|ponytail|afro)/.test(name)
const styles=new Map()
// Bound simultaneous gzip expansion, JSON parsing and texture decoding on phones.
const waiting=[]
let loading=0
function limitedLoad(task){
 return new Promise((resolve,reject)=>{
  function start(){
   loading++
   task().then(resolve,reject).finally(()=>{
    loading--
    waiting.shift()?.()
   })
  }
  if(loading<2)start()
  else waiting.push(start)
 })
}
async function unpack(role){
 const response=await fetch(new URL(role+'.gz',import.meta.url))
 if(!response.ok)throw Error('Missing '+role)
 return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json()
}
async function geometry(part){
  if(!part.b){
   // Alternate hair follows the head rigidly. No duplicate weights in the download.
   part.b=new Uint16Array(part.p.length/3*4)
   part.w=new Float32Array(part.b.length)
   for(let i=0;i<part.b.length;i+=4){part.b[i]=2;part.w[i]=1}
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(part.p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(part.u,2))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(part.b,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(part.w,4))
  g.setIndex(part.i)
  g.computeVertexNormals()

  // Keep the full faces up close. Cluster nearby vertices for the overview.
  const cell=part.n==='skin'?.012:.028
  const cells=new Map(), remap=[]
  for(let i=0;i<part.p.length;i+=3){
   const key=Math.round(part.p[i]/cell)*1e6+Math.round(part.p[i+1]/cell)*1e3+Math.round(part.p[i+2]/cell)
   if(!cells.has(key))cells.set(key,i/3)
   remap.push(cells.get(key))
  }
  const indices=[]
  for(let i=0;i<part.i.length;i+=3){
   const a=remap[part.i[i]],b=remap[part.i[i+1]],c=remap[part.i[i+2]]
   if(a!==b&&b!==c&&c!==a)indices.push(a,b,c)
  }
  const low=new T.BufferGeometry()
  for(const [key,attr] of Object.entries(g.attributes))low.setAttribute(key,attr)
  low.setIndex(indices)
  return {g,low,n:part.n,map:await texture(part.t)}
}
async function load(role){
 const data=await unpack(role)
 return {j:data.j,parts:await Promise.all(data.parts.map(geometry))}
}
function haircuts(role){
 if(!styles.has(role))styles.set(role,limitedLoad(()=>unpack(role+'-styles').then(list=>Promise.all(list.map(geometry)))))
 return styles.get(role)
}

// Tint the jaw and upper lip on the skinned surface. No separate beard draw call.
// Geometry views reuse all source attributes except the small RGB mask.
function facialHair(part,eyes,style){
 if(!style)return part
 const pos=part.g.attributes.position
 const tint=new Uint8Array(pos.count*3).fill(255)
 eyes.g.computeBoundingBox()
 const center=eyes.g.boundingBox.getCenter(new T.Vector3())
 const smooth=T.MathUtils.smoothstep
 for(let i=0;i<pos.count;i++){
  const x=Math.abs(pos.getX(i)),y=center.y-pos.getY(i),z=pos.getZ(i)-center.z
  if(y<.02||y>.144||x>.082||z<-.07)continue
  const side=smooth(x,.025,.066)
  const jaw=smooth(y,.082-side*.055,.094-side*.055)*(1-smooth(y,.116,.144))
  const lip=(1-smooth(Math.abs(y-.059-x*.23),.002,.008))*(1-smooth(x,.021,.033))
  const edge=smooth(z,-.013-.062*side,.005-.055*side)
  const beard=style===2?jaw*(1-smooth(x,.018,.032)):jaw
  const shade=Math.max(beard,lip)*edge*(style===1?.68:.88)
  tint.set([255-218*shade,255-225*shade,255-227*shade],3*i)
 }
 const color=new T.Uint8BufferAttribute(tint,3,true)
 function painted(source){
  const g=new T.BufferGeometry()
  for(const [name,attr] of Object.entries(source.attributes))g.setAttribute(name,attr)
  g.setAttribute('color',color);g.setIndex(source.index)
  return g
 }
 return {...part,g:painted(part.g),low:painted(part.low)}
}

export async function delegate(role,seat,phase,variant=0,standing=false,prop=null,edition=0){
 if(!templates.has(role))templates.set(role,limitedLoad(()=>load(role)))
 const base=await templates.get(role)
 let haircut
 if(edition){
  try{haircut=(await haircuts(role))[edition-1]}
  catch{console.warn('Using original haircut for',role)}
 }
 const female=base.parts.some(p=>p.n.startsWith('female_'))
 const beard=female||standing?0:(edition+(['director','coach','manager'].includes(role)?1:0))%3
 const eyes=base.parts.find(p=>p.n==='low-poly')
 const parts=base.parts.map(p=>{
  if(haircut&&isHair(p.n))return haircut
  if(p.n==='skin')return facialHair(p,eyes,beard)
  return p
 })
 const data={j:base.j,parts}
 const joints=data.j.map(v=>new T.Vector3(...v))
 const rig=new T.Group()
 rig.name=role
 rig.userData.appearance={role,edition,beard,hair:parts.find(p=>isHair(p.n)).n}
 const bones=parents.map(()=>new T.Bone())
 parents.forEach((parent,i)=>{
  if(parent<0)rig.add(bones[i])
  else{
   bones[i].position.subVectors(joints[i],joints[parent])
   bones[parent].add(bones[i])
  }
 })
 rig.updateMatrixWorld(true)
 const skeleton=new T.Skeleton(bones)
 const meshes=data.parts.map(part=>{
  const {g}=part
  const skin=part.n==='skin',hair=isHair(part.n)||part.n.startsWith('eyebrow')
  const color=skin?['#e7b397','#fcd6be','#dab298'][phase]:part.n==='female_casualsuit01'?'#d689ff':'#ffffff'
  const mat=new T.MeshStandardMaterial({map:part.map,color,vertexColors:!!g.attributes.color,
   roughness:part.n==='low-poly'?.26:skin?.62:.85,side:T.DoubleSide,alphaTest:hair?.39:.1})
  if(skin)mat.color.multiplyScalar(1-.065*(variant%5))
  if(hair){
   mat.color.set(['#fff3e4','#df9870','#c1c7cf'][edition]).multiplyScalar([.85,2.4,5][edition])
  }
  if(part.n.includes('suit')){
   const wardrobe=['#ffffff','#ff9962','#62c9ea','#b0caff','#62df96','#f198f5']
   mat.color.multiply(new T.Color(wardrobe[edition+3*(variant%2)]))
  }
  const body=new T.SkinnedMesh(g,mat)
  body.bind(skeleton,new T.Matrix4())
  body.castShadow=body.receiveShadow=true
  // Conservative seated/standing bounds avoid recomputing a skinned sphere each frame.
  body.boundingSphere=new T.Sphere(new T.Vector3(0,.04,.12),1.23)
  rig.add(body)
  return body
 })
 seat.add(rig)
 rig.position.y=phase===1?.53:.56
 rig.scale.x=1+((variant%4)-1)*.045
 rig.scale.y=1+((variant%3)-1)*.019
 if(standing)rig.position.y=.98
 const rest=(i,end)=>joints[end].clone().sub(joints[i]).normalize()
 const direction=new T.Vector3(),rotation=new T.Quaternion()
 const arms=[3,9].map((i,k)=>{
  const side=k?-1:1
  bones[i+3].quaternion.setFromUnitVectors(rest(i+3,i+4),direction.set(side*.15,-.085,1).normalize())
  bones[i+4].quaternion.copy(bones[i+3].quaternion).invert().multiply(
   rotation.setFromUnitVectors(rest(i+4,i+5),direction.set(side*.05,-1,-.09).normalize()))
  bones[i+5].quaternion.multiplyQuaternions(bones[i+3].quaternion,bones[i+4].quaternion).invert()
  if(standing)for(let j=3;j<=5;j++)bones[i+j].quaternion.identity()
  const chain=[rest(i,i+1),rest(i+1,i+2),rest(i+2,15+k)]
  const parent=new T.Quaternion()
  function point(index,x,y,z){
   rotation.setFromUnitVectors(chain[index],direction.set(x,y,z).normalize())
   bones[i+index].quaternion.copy(parent).invert().multiply(rotation)
   parent.copy(rotation)
  }
  return (lift,talk)=>{
   parent.copy(bones[1].quaternion)
   const raise=k?lift:0
   point(0,side*.29,-1+.72*raise,.21+raise*.58)
   point(1,-side*(.43+.16*phase)*(1-raise),.035+talk+raise,1-.84*raise)
   point(2,-side*.6,-.12+talk+raise,1-.82*raise)
  }
 })
 // Convert the grip point from wrist space to the local table frame.
 const grip=new T.Vector3()
 const palm=rest(11,16).multiplyScalar(.074)
 let previous
 return (time,bid,win,loss,distant=false,expressive=false)=>{
  if(previous!==distant){
   previous=distant
   meshes.forEach((body,i)=>{
    const part=data.parts[i]
    body.geometry=distant?part.low:part.g
    body.visible=!distant||!/eyebrow|low-poly|shoes/.test(part.n)
    body.castShadow=!distant
   })
  }
  const t=time+phase*3.9+variant*1.17
  const look=Math.sin(t*.72)
  const talk=Math.max(0,Math.sin(t*1.3))**6
  bones[1].rotation.set(.09+phase*.02+.019*Math.sin(t*1.7)-win*.1+loss*.055,.044*look,.015*look)
  bones[2].rotation.set(.02+.13*look+.15*(phase===1)+loss*.19-win*.09,
   .32*Math.sin(t*.45)+(phase===1?-.05:phase===2?.08:0),.036*Math.cos(t))
  arms.forEach(move=>move(phase===0?bid:0,.08*talk+win*(.2+.09*Math.sin(t*7))+.05*bid))
  // Base pose is rebuilt above, so a quality change cannot leave a raised wrist.
  if(expressive&&!distant){
   const beat=t*.84+edition*2.1
   // One rhythm per table. The side seats turn in as the owner speaks.
   const exchange=time*.47+variant*1.17
   const consult=Math.max(0,Math.sin(exchange-phase*.13))**4*(1-bid)*(1-win)
   const laptop=phase===2?0:Math.max(0,-Math.sin(exchange))**5*(1-bid)*(1-win)
   const nod=Math.sin(beat*5)*consult
   const cheer=win*Math.sin(time*9+phase*.28)
   const glance=phase===1?1:-1
   bones[1].rotation.x+=.07*laptop
   bones[2].rotation.x+=.22*laptop
   bones[2].rotation.y+=glance*(.21*win+.14*bid)
   bones[5].rotation.x+=laptop*.075*Math.sin(time*11)
   bones[1].rotation.x+=.045*consult-.045*bid
   bones[1].rotation.y+=glance*.095*consult
   bones[2].rotation.y+=glance*.19*consult+loss*.09*Math.sin(t*8)
   bones[2].rotation.x+=.07*nod-.06*cheer+.06*bid
   bones[4].rotation.x-=.12*consult+.22*win
   bones[5].rotation.z+=.16*nod+.24*cheer
   if(phase!==0){
    bones[10].rotation.x-=.13*bid+.15*win
    bones[11].rotation.z+=.19*cheer-.06*nod
   }
  }
  if(prop?.visible){
   grip.copy(palm)
   bones[11].localToWorld(grip)
   prop.parent.worldToLocal(grip)
   prop.position.copy(grip)
  }
 }
}
