// 200 ms mono PCM packets at 16 kHz, silence on the output to avoid feedback.
class TalkProcessor extends AudioWorkletProcessor {
 constructor(){
  super()
  this.buffer=new Uint8Array(3200)
  this.port.onmessage=e=>{this.live=e.data;this.n=0}
 }
 process(inputs){
  if(this.live&&inputs[0]?.[0])for(const v of inputs[0][0]){
   this.buffer[this.n++]=Math.round(128+127*Math.max(-1,Math.min(1,v)))
   if(this.n===3200){this.port.postMessage(this.buffer);this.n=0}
  }
  return true
 }
}
registerProcessor('arena-talk',TalkProcessor)
