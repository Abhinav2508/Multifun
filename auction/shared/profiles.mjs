import {records} from './records.mjs'

// Identity checks keep old room catalogues and hidden lots separate.
export function record(p){
 const r=records[p?.id]
 return r&&r.name===p.name&&r.country===p.country?r:null
}
export function photoURL(p){
 const photo=record(p)?.photo
 return photo?'/auction/portraits/'+p.id+(photo.format==='jpg'?'.jpg':'.webp'):''
}
export function portrait(p,large=false,lazy=!large){
 const src=photoURL(p)
 const initials=p.name.trim().split(/ +/).slice(0,2).map(w=>w[0]).join('')
 if(!src&&!large)return ''
 const image=src?'<img alt="" decoding="async" loading="'+(lazy?'lazy':'eager')+'" src="'+src+'">':''
 return '<span aria-hidden="true" class="'+(large?'avatar':'faceMini')+(src?' photographed':' jersey')+'">'+initials+image+'</span>'
}

const ratio=(n,d)=>d?(n/d).toFixed(2):'—'
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const link=(url,text)=>'<a target="_blank" rel="noopener noreferrer" href="'+escape(url)+'">'+escape(text)+'</a>'
function credit(photo){
 if(!photo)return ''
 const platform=photo.source?'Flickr':'Wikimedia Commons'
 const source=photo.source||'https://commons.wikimedia.org/wiki/'+encodeURIComponent(photo.file.replaceAll(' ','_'))
 return '<p class="dataCredit">Photo · '+link(source,photo.credit||photo.author)+' · '+
  link(photo.url,photo.license)+' · '+platform+' · '+
  (photo.cropped?'Cropped and resized':'Resized')+' for display.</p>'
}
export function career(p){
 const r=record(p),s=r?.stats??r?.t20i
 const international=!!r?.t20i&&!r.stats
 if(!s)return '<p>Detailed match figures unavailable for this player.</p>'+credit(r?.photo)
 const group=(title,items)=>'<section><h4>'+title+'</h4><dl>'+items.map(([key,value])=>
  '<div><dt>'+key+'</dt><dd>'+value+'</dd></div>').join('')+'</dl></section>'
 const bat=s.runs==null?'<section><h4>Batting</h4>No recorded innings</section>':group('Batting',[
  ['Runs',s.runs],['Average',ratio(s.runs,s.out)],['Strike rate',ratio(s.runs*100,s.balls)],
  ['Highest',s.best],['50s',s.fifties],['100s',s.hundreds]])
 const bowl=s.br==null?'<section><h4>Bowling</h4>No recorded deliveries</section>':group('Bowling',[
  ['Wickets',s.wickets],['Average',ratio(s.conceded,s.wickets)],['Economy',ratio(s.conceded*6,s.bowled)],
  ['Best',s.bw+'/'+s.br],['5 wickets',s.five],['Strike rate',ratio(s.bowled,s.wickets)]])
 return '<div class="iplRecord"><h3>'+(international?'T20 internationals':'IPL')+' · '+s.matches+(s.matches===1?' match':' matches')+'</h3>'+bat+bowl+
  '<p class="dataCredit">From '+link('https://cricsheet.org/downloads/','Cricsheet')+' · '+
  link('https://opendatacommons.org/licenses/by/1-0/','ODC Attribution 1.0')+
  ' · Through '+(international?'21 December 2026':'31 May 2026')+'. Super overs excluded. Match counts use available team sheets.'+
  (!international&&p.ipl!=null&&p.ipl!==s.matches?' The original catalogue lists '+p.ipl+' appearances.':'')+'</p>'+credit(r.photo)+'</div>'
}
