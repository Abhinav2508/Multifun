// Original invitations used /#CODE. Ask the server for the room's current game.
function followInvite(){
 if(/^#[a-z0-9]{6}$/i.test(location.hash))location.replace('/room/'+location.hash.slice(1).toUpperCase())
}
followInvite()
addEventListener('hashchange',followInvite)
for(const button of document.querySelectorAll('[data-dialog]')){
 button.addEventListener('click',()=>document.getElementById(button.dataset.dialog).showModal())
}
document.getElementById('roomForm').addEventListener('submit',e=>{
 e.preventDefault()
 const input=document.getElementById('room')
 const value=input.value.trim().replace(/\/$/,'').split(/[\/#]/).pop().toUpperCase()
 if(/^[A-Z0-9]{6}$/.test(value))location.assign('/room/'+value)
 else if(/^[A-F0-9]{18}$/.test(value))location.assign('/auction/'+value)
 else{
  document.getElementById('error').textContent='Use a six-character room code, an 18-character auction code or your invite link.'
  input.focus()
 }
})
