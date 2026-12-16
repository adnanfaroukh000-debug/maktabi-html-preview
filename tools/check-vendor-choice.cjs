const assert=require('node:assert/strict')
const d=require('../showroom'),p=require('../production-plan'),m=require('../maintenance'),v=require('../vendor-choice')
const demo=require('./supply.json')
const [a,b]=demo.quotes.map((x,i)=>({vendor:i?'B':'A',price:x.price*100,advance:0,delivery:x.date,credit:x.credit}))
const base={now:d.asOf,need:demo.need,qty:10,machine:'SAW-02',stock:d.stockAt(),config:p.defaults()}
const run=(offers,settings={},params={})=>v.compare({...base,offers,accounts:{settings:{days:14,...settings},entries:[]},...params})
const sample=run([a,b])
assert.equal(sample.results[0].vendor,'A')
assert.equal(sample.results[0].due,'2027-01-15')
assert.equal(sample.results[0].low,14900000)
assert.equal(sample.results[1].late,2)
assert.equal(sample.results[0].total-sample.cheapest,30000)
assert.equal(run([a,{...b,delivery:a.delivery}]).results[0].vendor,'B')
assert.ok(run([a,{...a,vendor:'C'}]).tie)
const late=run([{...a,delivery:d.asOf},b],{},{need:d.asOf})
assert.ok(late.results[1].impacts.some(x=>x.id==='WO-04'&&x.delay>0))
const early={...b,delivery:a.delivery,advance:100}
const expected=run([early,a],{expected:5000000,promise:'2026-12-20',reserve:15000000})
assert.equal(expected.results[0].vendor,'A')
assert.equal(expected.results[1].risk,'2026-12-19')
assert.equal(expected.results[1].gap,70000)
assert.ok(run([a,b],{reserve:20000000}).results.every(x=>x.gap>0))
for(const advance of [0,10,33,50,99,100])for(const credit of [0,7,30,90]){
 const result=run([{...a,price:50011,advance,credit},b]).results.find(x=>x.vendor==='A')
 assert.equal(result.upfront+result.remaining,result.total)
 assert.ok(result.due<=dBound(result))
}
function dBound(x){return d.shift(x.delivery,90)}
for(const x of [{price:0},{advance:101},{credit:-1},{vendor:' B '},{delivery:'2026-12-14'}])assert.throws(()=>run([{...a,...x},b]))
const req={action:'spare',op:'request',sku:'SP-02',qty:3}
const order={...req,op:'order',ref:'PR-001',price:a.price,vendor:a.vendor,terms:{...a,need:demo.need}}
const state=m.replay([req,order])
assert.equal(state.spares.items[1].requests[0].terms.credit,30)
assert.throws(()=>m.replay([req,order,order]))
assert.throws(()=>m.replay([req,{...order,terms:{...order.terms,credit:91}}]))
assert.equal(state.spares.accounts.entries.length,0)
assert.equal(d.finance(d.first,d.asOf).liquid.value,214000)
console.log('Vendor terms, 24 payment combinations, cash gaps, deadlines, delays, ties, order posting and duplicates passed')
