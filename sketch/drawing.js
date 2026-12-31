// Shared by the browser and bot classifier. A turn is an ordered log of
// [x,y,colour,width,start] points, with optional tool and drag endpoint.
const Drawing = (() => {
  const width=960, height=600
  const palette=['#202037','#8650ef','#306bf2','#00b5c0','#13a665','#a5d631',
    '#ffd23f','#ff862f','#ef404d','#f14a9a','#905837','#ffffff','#808899','#000000']
  const sizes=[4,9,18,32]
  const shapes=['line','rect','circle','triangle','solidRect','solidCircle','solidTriangle']
  const coordinate=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<=width&&y>=0&&y<=height
  const validColor=c=>Number.isInteger(c)?c>=0&&c<palette.length:
    typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)
  function valid(pt){
    if(!Array.isArray(pt))return false
    const [x,y,c,w,start,tool,u,v]=pt
    if(!coordinate(x,y)||!validColor(c)||!sizes.includes(w)||![0,1].includes(start))return false
    if(pt.length===5)return true
    if(!start)return false
    return tool==='fill'?pt.length===6:pt.length===8&&shapes.includes(tool)&&coordinate(u,v)
  }
  // Use RGBA byte order on all platforms, independent of CPU byte order.
  function color(c){
    const hex=typeof c==='string'?c:palette[c]
    const n=parseInt(hex.slice(1),16)
    return new Uint32Array(Uint8Array.of(n>>>16,n>>>8,n,255).buffer)[0]
  }
  const white=color(11)
  function span(pixels,y,left,right,ink){
    if(y<0||y>=height)return
    const x=Math.max(0,Math.ceil(left)),end=Math.min(width,Math.floor(right)+1)
    if(x<end)pixels.fill(ink,y*width+x,y*width+end)
  }
  function disk(pixels,x,y,r,ink,inner=0){
    for(let row=Math.max(0,Math.ceil(y-r));row<=Math.min(height-1,Math.floor(y+r));row++){
      const d=(row-y)**2,dx=Math.sqrt(r*r-d)
      if(inner>0&&d<inner*inner){
        const gap=Math.sqrt(inner*inner-d)
        span(pixels,row,x-dx,x-gap,ink)
        span(pixels,row,x+gap,x+dx,ink)
      }else span(pixels,row,x-dx,x+dx,ink)
    }
  }
  function polygon(pixels,vertices,ink){
    const ys=vertices.map(p=>p[1])
    for(let y=Math.max(0,Math.ceil(Math.min(...ys)));y<=Math.min(height-1,Math.max(...ys));y++){
      let left=Infinity,right=-Infinity
      for(let i=0;i<vertices.length;i++){
        const [a,b]=vertices[i],[c,d]=vertices[(i+1)%vertices.length]
        if(b===d||y<Math.min(b,d)||y>Math.max(b,d))continue
        const x=a+(c-a)*(y-b)/(d-b)
        left=Math.min(left,x);right=Math.max(right,x)
      }
      span(pixels,y,left,right,ink)
    }
  }
  function line(pixels,x,y,u,v,w,ink){
    const length=Math.hypot(u-x,v-y),r=w/2
    disk(pixels,x,y,r,ink)
    if(!length)return
    const dx=(v-y)*r/length,dy=(x-u)*r/length
    polygon(pixels,[[x+dx,y+dy],[x-dx,y-dy],[u-dx,v-dy],[u+dx,v+dy]],ink)
    disk(pixels,u,v,r,ink)
  }
  // Four-connected fill. Keep the search separate from painting so that
  // tapping open white space (or a gap in an outline) does not flood the page.
  function bucket(pixels,x,y,ink){
    const seed=Math.min(height-1,y)*width+Math.min(width-1,x)
    const old=pixels[seed]
    if(old===ink)return false
    const seen=new Uint8Array(pixels.length),todo=new Int32Array(pixels.length)
    let count=0
    function visit(i){
      if(!seen[i]&&pixels[i]===old){seen[i]=1;todo[count++]=i}
    }
    visit(seed)
    for(let j=0;j<count;j++){
      const i=todo[j],col=i%width
      if(old===white&&(col===0||col===width-1||i<width||i>=pixels.length-width))return false
      if(col>0)visit(i-1)
      if(col<width-1)visit(i+1)
      if(i>=width)visit(i-width)
      if(i<pixels.length-width)visit(i+width)
    }
    for(let j=0;j<count;j++)pixels[todo[j]]=ink
    return true
  }
  function paint(pixels,pt,previous){
    const [x,y,c,w,start,tool,u,v]=pt,ink=color(c)
    if(!tool){
      const [a,b]=start||!previous||previous[5]?pt:previous
      line(pixels,a,b,x,y,w,ink)
    }else if(tool==='fill')return bucket(pixels,x,y,ink)
    else if(tool==='line')line(pixels,x,y,u,v,w,ink)
    else{
      const solid=tool.startsWith('solid')
      if(tool==='circle'||tool==='solidCircle'){
        const radius=Math.hypot(u-x,v-y)
        disk(pixels,x,y,solid?radius:radius+w/2,ink,solid?0:radius-w/2)
      }else{
        const corners=tool==='triangle'||tool==='solidTriangle'?
          [[(x+u)/2,y],[u,v],[x,v]]:[[x,y],[u,y],[u,v],[x,v]]
        if(solid)polygon(pixels,corners,ink)
        else corners.forEach((a,i)=>line(pixels,...a,...corners[(i+1)%corners.length],w,ink))
      }
    }
    return true
  }
  class Surface{
    constructor(){
      this.pixels=new Uint32Array(width*height).fill(white)
      this.previous=null
    }
    apply(pt){
      const changed=paint(this.pixels,pt,this.previous)
      this.previous=pt
      return changed
    }
    replay(events){
      for(const pt of events)this.apply(pt)
      return this
    }
    preview(pt,buffer){
      buffer.set(this.pixels)
      paint(buffer,pt,this.previous)
    }
  }
  return {width,height,palette,sizes,shapes,valid,validColor,color,white,Surface}
})()
if(typeof module!=='undefined')module.exports=Drawing
