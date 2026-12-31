// Keep a separate session per game. The server can change a lobby's game
// for all its members, in which case they follow the room to its new page.
const gameRoute=(()=>{
 const current=location.pathname.startsWith('/bluff')?'bluff':'sketch'
 const key=mode=>'matchData:'+mode
 const invite=location.hash.slice(1).toUpperCase()
 function read(){
  const saved=sessionStorage.getItem(key(current))
  const legacy=sessionStorage.getItem('matchData')
  const data=JSON.parse(saved||legacy||'null')
  if(invite&&data?.code!==invite)return null
  if(!saved&&legacy)sessionStorage.removeItem('matchData')
  return data
 }
 function clear(){
  if(!location.hash||JSON.parse(sessionStorage.getItem(key(current))||'null')?.code===invite)
   sessionStorage.removeItem(key(current))
 }
 function save({code,token,mode}){
  sessionStorage.setItem(key(mode),JSON.stringify({code,token}))
  if(current!==mode){
   clear()
   location.replace('/'+mode+'#'+code)
   return false
  }
  if(invite&&code!==invite)history.replaceState(null,'',location.pathname)
  return true
 }
 addEventListener('hashchange',()=>location.reload())
 addEventListener('pageshow',event=>{if(event.persisted)location.reload()})
 return {current,read,clear,save}
})()
