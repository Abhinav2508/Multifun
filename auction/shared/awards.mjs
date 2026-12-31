import {ability} from './rules.mjs'
const labels=['Quality','Balance','Form','Bench','Value','Budget']
export function awards(s){
 const sold=s.history.filter(h=>h.team&&h.count>0)
 const name=id=>s.teams.find(t=>t.id===id).name
 const by=(pool,value)=>[...pool].sort((a,b)=>value(b)-value(a))[0]
 const value=h=>ability(h.profile).value-h.amount
 const signing=h=>h&&h.profile.name+' · '+name(h.team)
 const quality=h=>ability(h.profile).quality
 const unit=role=>{
  const teams=s.teams.map(t=>({name:t.name,players:s.history.filter(h=>h.team===t.id&&h.profile.role===role).sort((a,b)=>quality(b)-quality(a)).slice(0,4)}))
  return by(teams.filter(t=>t.players.length),t=>t.players.reduce((sum,p)=>sum+quality(p),0))?.name
 }
 const war=by(sold.filter(h=>h.count>=2),h=>h.count)
 const efficiency=by(s.teams.filter(t=>t.squad.total),t=>s.progress.scores[t.id].parts.Value+s.progress.scores[t.id].parts.Budget)
 return [
  ['Star purchase',signing(by(sold,h=>h.amount))],
  ['Best bargain',signing(by(sold.filter(h=>value(h)>0),value))],
  ['Biggest premium',signing(by(sold.filter(h=>value(h)<0),h=>-value(h)))],
  ['Bidding battle',war&&war.profile.name+' · '+war.count+' bids'],
  ['Uncapped pick',signing(by(sold.filter(h=>h.profile.status==='Uncapped'),quality))],
  ['Best batting unit',unit('BATTER')],['Best bowling unit',unit('BOWLER')],['Smart spending',efficiency?.name]
 ].filter(([,v])=>v)
}
export function reportCards(s){
 const cards=awards(s)
 return '<section class="planBox"><h3>Franchise report cards</h3>'+s.teams.map(t=>{
  const {parts,total}=s.progress.scores[t.id]
  return '<details '+(t.id===s.me?'open':'')+'><summary>'+t.name+' · '+total+'/100</summary>'+
   labels.map((key,i)=>{
    const max=[40,20,15,10,10,5][i]
    return '<div class="grade"><span>'+key+'</span><progress max="'+max+'" value="'+parts[key]+'"></progress><b>'+parts[key]+'/'+max+'</b></div>'
   }).join('')+'<button class="alt" data-poster="'+t.id+'">Download squad PNG</button></details>'
 }).join('')+(cards.length?'<h3>Auction awards</h3><div class="seasonAwards">'+cards.map(([label,v])=>'<div><small>'+label+'</small><strong>'+v+'</strong></div>').join('')+'</div><p>Premium and bargain compare prices with model estimates. Retentions excluded from signing awards.</p>':'')+'</section>'
}
export function poster(s,id,price){
 const t=s.teams.find(t=>t.id===id)
 const sales=s.history.filter(h=>h.team===id)
 const canvas=document.createElement('canvas')
 canvas.width=1080;canvas.height=1350
 const c=canvas.getContext('2d')
 const gradient=c.createLinearGradient(0,0,900,1350)
 gradient.addColorStop(0,t.color);gradient.addColorStop(.38,'#231446');gradient.addColorStop(1,'#100c20')
 c.fillStyle=gradient;c.fillRect(0,0,1080,1350)
 function text(str,x,y,size,color='#ffffff',width=945){
  c.fillStyle=color;c.font='bold '+size+'px sans-serif';c.fillText(str,x,y,width)
 }
 text('MULTIFUN   /   AUCTION ARENA',62,85,27)
 text(t.name,62,184,73)
 text(s.progress.scores[id].total+'/100   ·   '+sales.length+' players   ·   '+price(t.purse)+' left',62,255,36,'#ffe092')
 for(const [i,h] of sales.entries()){
  const x=62+Math.floor(i/13)*490,y=350+i%13*72
  text(h.profile.name,x,y,28,'white',440)
  text(h.profile.role+'  /  '+price(h.amount),x,y+27,19,'#c8b9ed')
 }
 text(s.title,62,1310,25)
 const a=document.createElement('a')
 a.href=canvas.toDataURL();a.download='Squad-'+t.number+'.png';a.click()
}
