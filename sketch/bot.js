const Drawing=require('./drawing')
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
 return normalize(pixels)
}
function normalize(pixels){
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
// Sample boundaries instead of treating a solid silhouette as a dense cloud.
// Replaying operations also removes erased parts of a filled shape.
function shapeFeatures(ink){
 const {pixels}=new Drawing.Surface().replay(ink)
 const edges=new Set(),w=Drawing.width
 for(let y=2;y<Drawing.height-2;y+=2){
  for(let x=2;x<w-2;x+=2){
   const i=y*w+x,c=pixels[i]
   if(c!==Drawing.white&&(pixels[i-2]!==c||pixels[i+2]!==c||pixels[i-2*w]!==c||pixels[i+2*w]!==c)){
    edges.add(Math.round(y/5)*256+Math.round(x/5))
   }
  }
 }
 return normalize(edges)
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
  const f=ink.some(p=>p[5]||typeof p[2]==='string')?shapeFeatures(ink):features(ink)
  if(!f.length)return []
  return samples.map(([word,sample])=>({word,loss:distance(f,sample)+distance(sample,f)})).sort((a,b)=>a.loss-b.loss)
 }
}
const levels={
 easy:   {delay:5800,interval:6100,tries:3,threshold:5.6},
 normal: {delay:3200,interval:3600,tries:5,threshold:6.8},
 hard:   {delay:1900,interval:2500,tries:7,threshold:7.5}
}
const styles=[
 {color:0,width:9,pace:1250}, {color:2,width:9,pace:950},
 {color:1,width:4,pace:1450}, {color:4,width:9,pace:1100}, {color:8,width:4,pace:830}
]
function prepareBots(players,artist,start,level,first=0){
 // Rotate the speed bonus independently of the bot's drawing style.
 const guessers=players.filter(bot=>bot!==artist)
 const split=first%(guessers.length||1)
 const order=guessers.slice(split).concat(guessers.slice(0,split))
 const profile=levels[level]||levels.normal
 players.forEach((bot,i)=>{
  bot.style=styles[i]
  bot.nextGuess=bot===artist?Infinity:start+profile.delay+order.indexOf(bot)*760+(artist.bot?2100:0)
  bot.tried=new Set()
  bot.profile=profile
  bot.index=i
 })
}
// Only visible drawing features and public guesses enter the decision.
function candidate(bot,ranking,wrong,level){
 const {profile,tried,index}=bot
 if(tried.size>=profile.tries||!ranking.length)return
 const choices=ranking.filter(o=>o.loss<=profile.threshold&&o.loss<=ranking[0].loss+1.35&&
  !tried.has(o.word)&&!wrong.has(o.word))
 if(!choices.length)return
 const alternate=level==='easy'||(level==='normal'&&index%2===1)
 return choices[alternate&&!tried.size&&choices.length>1?1:0].word
}
module.exports={more,classifier,strokes,levels,prepareBots,candidate}
