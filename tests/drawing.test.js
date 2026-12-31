const assert=require('node:assert/strict')
const {Surface,valid,color,white,width,palette,shapes,sizes}=require('../sketch/drawing')
const {classifier,more}=require('../sketch/bot')
const pixel=(surface,x,y)=>surface.pixels[y*width+x]
const custom='#4c97a3'
for(const c of [...palette.keys(),custom]){
 const pt=[90,90,c,9,1]
 assert.ok(valid(pt))
 assert.equal(pixel(new Surface().replay([pt]),90,90),color(c))
}
assert.equal(color('#ffffff'),white)
assert.equal(color('#306bf2'),color(2))
for(const c of ['red','#123','#abcdex',99,-1,null,{},'url(x)']){
 assert.equal(valid([2,2,c,9,1]),false)
}
for(const pt of [[961,0,0,9,1],[1,2,0,5,0],[1,2,0,4,0,'fill'],[1,2,0,4,1,'oval',7,9],[1,2,0,4,1,'line',1,601]]){
 assert.equal(valid(pt),false)
}
for(const w of sizes){
 const dot=new Surface().replay([[200,150,0,w,1]])
 assert.equal(pixel(dot,200+Math.floor(w/2),150),color(0))
 assert.equal(pixel(dot,201+Math.floor(w/2),150),white)
}
const rank=classifier(more)
for(const tool of shapes){
 const circle=/circle/i.test(tool),triangle=/triangle/i.test(tool)
 const shape=circle?[300,300,custom,4,1,tool,500,300]:[100,100,custom,4,1,tool,500,500]
 assert.ok(valid(shape))
 const surface=new Surface(),scratch=new Uint32Array(surface.pixels.length)
 surface.preview(shape,scratch)
 assert.ok(surface.pixels.every(p=>p===white),'preview must be non-destructive')
 surface.apply(shape)
 assert.deepEqual(surface.pixels,scratch)
 assert.equal(pixel(surface,30,30),white)
 if(tool==='line'){
  assert.equal(pixel(surface,300,300),color(custom))
  assert.equal(pixel(surface,300,310),white)
  continue
 }
 assert.equal(pixel(surface,300,100),color(custom),tool)
 assert.equal(pixel(surface,300,300),tool.startsWith('solid')?color(custom):white,tool)
 if(circle||triangle)assert.equal(pixel(surface,105,105),white)
 assert.equal(rank([shape])[0].word,circle?'circle':triangle?'triangle':'square',tool)
 assert.ok(surface.apply([300,300,7,9,1,'fill']))
 assert.equal(pixel(surface,300,300),color(7))
 assert.equal(pixel(surface,300,100),tool.startsWith('solid')?color(7):color(custom))
 assert.equal(pixel(surface,550,550),white)
}
const box=[100,100,0,9,1,'rect',500,400]
const line=[300,100,0,4,1,'line',300,400]
const flood=[150,200,custom,4,1,'fill']
const sheet=new Surface().replay([box,line,flood])
assert.equal(pixel(sheet,180,200),color(custom))
assert.equal(pixel(sheet,400,200),white,'fill must not cross an internal divider')
assert.equal(sheet.apply(flood),false)
assert.equal(sheet.apply([10,10,1,4,1,'fill']),false,'protect the open background')
sheet.apply([155,180,11,18,1])
sheet.apply([155,240,11,18,0])
assert.equal(pixel(sheet,155,220),white)
assert.equal(pixel(sheet,170,220),color(custom))
const gap=new Surface().replay([box,[100,210,11,32,1]])
assert.equal(gap.apply(flood),false,'leaking outline must remain unfilled')
assert.equal(pixel(gap,200,200),white)
const freehand=[[50,50,0,4,1],[150,50,0,4,0],[150,150,0,4,0],[50,150,0,4,0],[50,50,0,4,0]]
assert.ok(new Surface().replay(freehand).apply([90,90,2,4,1,'fill']))
console.log('PASS: colors, brush sizes, geometry, previews, solid shapes, bot recognition, enclosed fill and eraser')
