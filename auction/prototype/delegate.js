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
async function load(role){
 const response=await fetch(new URL(role+'.gz',import.meta.url))
 if(!response.ok)throw Error('Missing '+role)
 const data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json()
 const parts=await Promise.all(data.parts.map(async part=>{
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
 }))
 return {j:data.j,parts}
}

export async function delegate(role,seat,phase,variant=0,standing=false,prop=null){
 if(!templates.has(role))templates.set(role,load(role))
 const data=await templates.get(role)
 const joints=data.j.map(v=>new T.Vector3(...v))
 const rig=new T.Group()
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
  const skin=part.n==='skin',hair=/short|braid|eyebrow/.test(part.n)
  const color=skin?['#e7b397','#fcd6be','#dab298'][phase]:part.n==='female_casualsuit01'?'#d689ff':'#ffffff'
  const mat=new T.MeshStandardMaterial({map:part.map,color,
   roughness:part.n==='low-poly'?.26:skin?.62:.85,side:T.DoubleSide,alphaTest:hair?.39:.1})
  if(skin)mat.color.multiplyScalar(1-.065*(variant%5))
  if(hair)mat.color.multiplyScalar(1+.4*(variant%3))
  if(part.n.includes('suit'))mat.color.multiply(new T.Color(['#ffffff','#becbf9','#d8c5e9','#becadd'][variant%4]))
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
 return (time,bid,win,loss,distant=false)=>{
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
  if(prop?.visible){
   grip.copy(palm)
   bones[11].localToWorld(grip)
   prop.parent.worldToLocal(grip)
   prop.position.copy(grip)
  }
 }
}
