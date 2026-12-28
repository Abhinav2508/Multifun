const assert=require('node:assert/strict')
const players=require('./players.json')
assert.equal(players.length,350)
for(const field of ['name','id'])assert.equal(new Set(players.map(p=>p[field])).size,350)
for(const [i,p] of players.entries()){
 assert.equal(p.seq,i+1)
 assert.equal(p.id,'ipl26-'+p.seq)
 assert.ok(p.set&&p.setNo>=1&&p.setNo<=42&&p.country&&p.age>0)
 assert.ok(['BATTER','BOWLER','ALL-ROUNDER','WICKETKEEPER'].includes(p.role))
 assert.ok([30,40,50,75,100,125,150,200].includes(p.base))
 if(p.actualResult)assert.ok(p.actualTeam&&p.actualPrice>=p.base)
}
console.log('PASS 350 unique sequenced profiles and reserve prices')
if(!process.argv.includes('--check')){
 assert(process.env.DATABASE_URL,'Set DATABASE_URL first')
 const db=require('./store')(process.env.DATABASE_URL)
 db.install(players).then(()=>console.log('Auction schema and player pool installed')).finally(()=>db.pool.end())
}
