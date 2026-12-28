const more={
 triangle:['8,1 13,9 3,9 8,1'],
 square:['4,1 12,1 12,9 4,9 4,1'],
 star:['8,1 9.3,4 13,4 10,6 11.2,9 8,7 4.8,9 6,6 3,4 6.7,4 8,1'],
 heart:['8,9 3,4 3,2 4,1 6,1 8,3 10,1 12,1 13,2 13,4 8,9'],
 flag:['5,9 5,1','5,1 12,3 5,5'],
 envelope:['2,2 14,2 14,8 2,8 2,2','2,2 8,6 14,2'],
 mountain:['1,9 6,1 11,9 1,9','9,6 11,3 15,9 11,9','4,4 5,5 6,4 7,5 8,4'],
 ladder:['6,1 6,9','10,1 10,9','6,2 10,2','6,4 10,4','6,6 10,6','6,8 10,8'],
 tree:['7,6 7,9 9,9 9,6','7,6 5,6 4,5 4,4 5,3 6,3 6,2 7,1 9,1 10,2 10,3 11,3 12,4 12,5 11,6 9,6'],
 umbrella:['2,5 3,3 5,2 8,1 11,2 13,3 14,5 2,5','8,5 8,8 7,9 6,9 5,8'],
 pencil:['3,8 4,6 11,1 13,3 6,8 3,8','4,6 6,8','10,2 12,4'],
 arrow:['2,5 14,5','10,2 14,5 10,8'],
 cross:['4,1 12,9','4,9 12,1'],
 diamond:['3,4 5,1 11,1 13,4 8,9 3,4 13,4','8,1 6,4 8,9 10,4 8,1'],
 lightning:['9,1 4,6 8,6 6,9 12,4 8,4 9,1'],
 tent:['3,8 8,1 13,8 3,8','6,8 8,4 10,8'],
 boat:['1,4 15,4 12,8 4,8 1,4','5,4 5,2 10,2 10,4','7,2 7,1 8,1 8,2'],
 butterfly:['8,3 8,8','8,5 5,1 3,1 2,3 4,6 3,8 4,9 6,9 8,6','8,5 11,1 13,1 14,3 12,6 13,8 12,9 10,9 8,6','8,3 7,1','8,3 9,1'],
 car:['2,7 2,4 4,4 6,2 10,2 12,4 14,4 14,7 2,7','4,4 12,4','8,2 8,4','4,7 4,8 5,9 6,8 6,7','10,7 10,8 11,9 12,8 12,7'],
 glasses:['7,5 6,3 3,3 2,5 3,7 6,7 7,5','7,5 9,5','9,5 10,3 13,3 14,5 13,7 10,7 9,5']
}
function circle(x,y,r){
 return Array.from({length:33},(_,i)=>[x+r*Math.cos(i*Math.PI/16),y+r*Math.sin(i*Math.PI/16)].join(',')).join(' ')
}
more.circle=[circle(8,5,4)]
more.sun=[circle(8,5,2),...Array.from({length:8},(_,i)=>[2.6,4].map(r=>[8+r*Math.cos(i*Math.PI/4),5+r*Math.sin(i*Math.PI/4)].join(',')).join(' '))]
more.clock=[circle(8,5,4),'8,2 8,5 10,5']
more.snowman=[circle(8,3,2),circle(8,7.1,2.1),'7.4,2.5 7.5,2.5','8.5,2.5 8.6,2.5','6,6 3,5','10,6 13,5']
more.bicycle=[circle(4,7,2),circle(12,7,2),'4,7 6,3 8,7 4,7','6,3 11,3 8,7','12,7 11,3 11,2 13,2','5,3 7,3']
more.balloon=[circle(8,3.5,2.6),'8,6 7.5,6.6 8.5,6.6 8,6 8,7 7.5,8 8,9']
function strokes(lines){
 return lines.flatMap(line=>line.split(' ').map((xy,i)=>{
  const [x,y]=xy.split(',').map(Number)
  return [Math.round(x*60),Math.round(y*60),0,9,i?0:1]
 }))
}
// Rasterize visible marks including the eraser, then normalize position and scale.
function features(ink){
 const pixels=new Set()
 let last=null
 for(const p of ink){
  const [x,y,c,w,start]=p
  if(start||!last)last=p
  const n=Math.max(1,Math.ceil(Math.hypot(x-last[0],y-last[1])/4))
  for(let i=1;i<=n;i++){
   const u=Math.round((last[0]+(x-last[0])*i/n)/5)
   const v=Math.round((last[1]+(y-last[1])*i/n)/5)
   if(c!==11)pixels.add(v*256+u)
   else{
    const r=Math.ceil(w/10)
    for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++)pixels.delete((v+a)*256+u+b)
   }
  }
  last=p
 }
 if(pixels.size<12)return []
 const xy=Array.from(pixels,k=>[k%256,k>>8])
 const xs=xy.map(p=>p[0]),ys=xy.map(p=>p[1])
 const l=Math.min(...xs),t=Math.min(...ys),w=Math.max(...xs)-l,h=Math.max(...ys)-t
 if(w<3||h<3)return []
 const scale=Math.max(w,h)
 const grid=new Set()
 for(const [x,y] of xy){
  const a=Math.round(14+26*(x-l-w/2)/(.75*w+.25*scale))
  const b=Math.round(14+26*(y-t-h/2)/(.75*h+.25*scale))
  grid.add(b*32+a)
 }
 return Array.from(grid,k=>[k%32,k>>5])
}
function distance(a,b){
 let sum=0
 for(const [x,y] of a){
  let best=100
  for(const [u,v] of b){
   best=Math.min(best,(x-u)**2+(y-v)**2)
   if(best===0)break
  }
  sum+=Math.sqrt(best)
 }
 return sum/a.length
}
function classifier(library){
 const samples=Object.entries(library).map(([word,lines])=>[word,features(strokes(lines))])
 return function rank(ink){
  const f=features(ink)
  if(!f.length)return []
  return samples.map(([word,sample])=>({word,loss:distance(f,sample)+distance(sample,f)})).sort((a,b)=>a.loss-b.loss)
 }
}
module.exports={more,classifier,strokes}
