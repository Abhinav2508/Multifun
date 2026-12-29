// Room chat has its own sequence. It must never lock the bid button or advance the lot.
export function roomChat(request,team){
 const el=id=>document.getElementById(id)
 const toggles=[el('chatToggle'),el('liveChat'),el('mobileChat')]
 let trigger=toggles[0]
 const panel=el('chatPanel'),log=el('messages'),input=el('chatInput')
 let latest=0,seen=0,sending=false
 function badge(){
  for(const toggle of toggles)toggle.textContent=(toggle.id==='mobileChat'?'Chat':'Room chat')+(latest>seen?' ('+(latest-seen)+')':'')
 }
 function show(open){
  panel.hidden=!open
  for(const toggle of toggles)toggle.setAttribute('aria-expanded',String(open))
  if(open){
   log.scrollTop=log.scrollHeight
   seen=latest;badge();input.focus()
  }else (trigger.offsetWidth?trigger:toggles[0]).focus({preventScroll:true})
 }
 for(const toggle of toggles)toggle.onclick=()=>{trigger=toggle;show(panel.hidden)}
 el('chatClose').onclick=()=>show(false)
 panel.onkeydown=e=>{if(e.key==='Escape')show(false)}
 function receive(list,initial=false){
  if(!list?.length||list.at(-1).id<=latest)return
  const atEnd=log.scrollHeight-log.scrollTop-log.clientHeight<32
  for(const m of list){
   if(m.id<=latest)continue
   const t=team(m.team)
   if(!t)return // A newer membership snapshot is still in flight.
   const row=document.createElement('div'),author=document.createElement('b'),text=document.createElement('div')
   author.textContent='#'+t.number+' '+t.name+' · '+new Date(m.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
   row.style.borderLeftColor=t.color
   text.textContent=m.text
   row.append(author,text);log.append(row)
   latest=m.id
  }
  while(log.childElementCount>50)log.firstElementChild.remove()
  if(initial||!panel.hidden)seen=latest
  if(atEnd)log.scrollTop=log.scrollHeight
  badge()
 }
 el('chatForm').onsubmit=async e=>{
  e.preventDefault()
  if(sending||!input.value.trim())return
  sending=true;el('sendChat').disabled=true;el('chatError').textContent=''
  const text=input.value
  try{
   const x=await request('chat',{text})
   receive(x.chat)
   if(input.value===text)input.value=''
   log.scrollTop=log.scrollHeight
  }catch(err){el('chatError').textContent=err.message}
  finally{sending=false;el('sendChat').disabled=false}
 }
 return {receive,id:()=>latest}
}
