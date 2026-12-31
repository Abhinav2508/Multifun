const assert=require('node:assert/strict')
const players=require('../shared/players.json')
assert.equal(players.length,338)
for(const field of ['name','id'])assert.equal(new Set(players.map(p=>p[field])).size,338)
for(const [i,p] of players.entries()){
 assert.equal(p.seq,i+1)
 assert.equal(p.id,'ipl27-'+p.seq)
 assert.ok(p.set&&p.setNo>=1&&p.setNo<=42&&p.country&&(p.age===null||p.age>0))
 assert.ok(['BATTER','BOWLER','ALL-ROUNDER','WICKETKEEPER'].includes(p.role))
 assert.ok([30,40,50,75,100,125,150,200].includes(p.base))
 assert.ok(['Capped','Uncapped'].includes(p.status))
 for(const key of ['actualTeam','actualResult','actualPrice'])assert.equal(p[key],null)
 for(const key of ['ipl','tests','odi','t20'])assert.ok(p[key]===null||(Number.isInteger(p[key])&&p[key]>=0))
}
console.log('PASS 338 unique sequenced profiles and reserve prices')
if(!process.argv.includes('--check')){
 assert(process.env.DATABASE_URL,'Set DATABASE_URL first')
 const db=require('../server/store')(process.env.DATABASE_URL)
 db.install(players).then(()=>console.log('Auction schema and player pool installed')).finally(()=>db.pool.end())
}
