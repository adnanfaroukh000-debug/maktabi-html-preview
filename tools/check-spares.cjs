const assert=require('node:assert/strict'),m=require('../maintenance'),d=require('../showroom')
const events=[{action:'create',machine:'CNC-01',type:'other',project:true,note:'Test',start:480,end:600}]
const ref='MT-001'
const e=(op,qty,extra={})=>({action:'spare',op,qty,ref,sku:'SP-01',...extra})
const run=(...xs)=>m.replay(events.concat(xs))
const add=x=>{const state=run(x);events.push(x);return state}
const count=()=>{const {spares:s}=run();return s.balance(s.items[0])}
assert.throws(()=>run(e('reserve',1,{sku:'SP-02'})))
for(const n of [0,-2,1.2,4])assert.throws(()=>run(e('reserve',n)))
add(e('reserve',2))
assert.equal(count().stock,3)
assert.equal(count().available,1)
assert.equal(count().suggest,5)
const close={action:'finish',ref,end:590,service:20,parts:0}
assert.throws(()=>run(close),/reserved/)
add(e('request',5))
const pr={ref:'PR-002'}
assert.throws(()=>run(e('request',1)))
assert.throws(()=>run(e('receive',1,pr)))
add(e('order',5,{...pr,price:20000,vendor:'Supplier'}))
assert.equal(count().transit,5)
add(e('receive',2,pr))
assert.equal(count().transit,3)
assert.throws(()=>run(e('receive',4,pr)))
add(e('reserve',2))
assert.equal(add(e('issue',4)).orders[0].spareCents,65000)
assert.throws(()=>run(e('return',5)))
assert.equal(add(e('return',1)).orders[0].spareCents,45000)
assert.equal(count().value,40000)
assert.equal(count().stock,2)
assert.throws(()=>run(close),/parts/)
add(e('receive',3,pr))
assert.equal(count().low,false)
assert.throws(()=>run(e('receive',1,pr)))
assert.equal(d.costing(d.first,d.asOf).maintenanceTotal,0)
d.loadJournal([],[],add({...close,parts:450}))
assert.throws(()=>run(e('return',1)))
assert.equal(d.costing(d.first,d.asOf).profit,120530)
assert.equal(run().orders[0].total,470)
assert.equal(run().spares.history.at(-1).ref,'PO-003')
console.log('Reserve, partial purchase receipt, FIFO, return at issue price, historical cost, duplicate and closed order checks passed')

const laterReceiptLog=events.slice(0,7).map(x=>x.op==='receive'?{...x,date:'2026-12-16'}:x)
const guardedClose={...close,parts:650,checkSpareDates:true}
assert.throws(()=>m.replay([...laterReceiptLog,guardedClose]),/spareDate/)
assert.equal(m.replay(laterReceiptLog).orders[0].status,'active')
const closedOnReceipt=m.replay([...laterReceiptLog,{...guardedClose,end:guardedClose.end+1440}])
assert.equal(closedOnReceipt.orders[0].date,'2026-12-16')
d.loadJournal([],[],closedOnReceipt)
assert.equal(d.costing(d.first,'2026-12-15').maintenanceTotal,0)
assert.equal(d.costing(d.first,'2026-12-16').maintenanceTotal,670)
const returnedLaterLot=m.replay([...laterReceiptLog,e('return',1),{...guardedClose,parts:450}])
assert.equal(returnedLaterLot.orders[0].date,'2026-12-15')
assert.equal(returnedLaterLot.spares.history.at(-1).amount,-20000)
assert.equal(m.replay([...laterReceiptLog,{...guardedClose,checkSpareDates:undefined}]).orders[0].date,'2026-12-15')
console.log('Receipt-date validation, reporting cutoff, returned lots and legacy replay passed')

const today=d.asOf,tomorrow=d.shift(today,1)
const split=[...events.slice(0,4),e('receive',1,{...pr,date:tomorrow}),e('receive',1,{...pr,date:today}),e('reserve',3)]
const dated=(qty,date=today)=>e('issue',qty,{date})
const sources=move=>m.replay([...split,move]).spares.history.at(-1).sources
assert.deepEqual(sources(dated(4)),['OPEN','GR-005'])
assert.deepEqual(sources(dated(5,tomorrow)),['OPEN','GR-005','GR-004'])
assert.deepEqual(sources(e('issue',4)),['OPEN','GR-004'])
assert.throws(()=>sources(dated(5)),/issueDate/)
assert.throws(()=>sources(dated(1,'invalid')),/issueDate/)
assert.throws(()=>m.replay([...split,dated(4,tomorrow),e('release',1),{...close,parts:650}]),/spareDate/)
assert.equal(m.replay([...split,dated(4),e('release',1),guardedClose]).orders[0].total,670)

const big=[events[0],e('reserve',3),dated(3)]
for(const id of ['PR-003','PR-008']){
 const request={ref:id}
 big.push(e('request',6),e('order',6,{...request,price:100000000,vendor:'Vendor'}),
  e('receive',6,request),e('reserve',6),dated(6))
}
assert.equal(m.replay([...big,{...guardedClose,parts:12000450}]).orders[0].total,12000470)
assert.throws(()=>m.replay([...big,{...guardedClose,parts:12000449}]),/parts/)
assert.throws(()=>m.replay([events[0],{...close,parts:12000450}]),/cost/)
assert.throws(()=>m.replay([...big,{...guardedClose,parts:12000450,service:10000001}]),/cost/)

const {normalizeId}=require('../spare-store')
assert.equal(normalizeId('  INV  ١۲3 '),'inv 123')
const bill=(id,code)=>({action:'spare',op:'invoice',at:123,date:tomorrow,due:tomorrow,amount:20000,receipts:[id],code})
const posted=[...split,bill('GR-004','INV-1')]
for(const code of ['inv-١','INV-۱','INV-1'])assert.throws(()=>m.replay([...posted,bill('GR-005',code)]),/duplicate/)
const old=[...posted,bill('GR-005','INV-۱')]
const storage=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
try{
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>key===m.key?JSON.stringify(old):null}})
 assert.equal(m.read([]).spares.accounts.bills.length,2)
 assert.throws(()=>m.replay([...old,e('receive',1,pr),bill('GR-007','INV-۱')]),/duplicate/)
}finally{
 if(storage)Object.defineProperty(globalThis,'localStorage',storage)
 else delete globalThis.localStorage
}
console.log('Dated FIFO, issue cutoff, large stock costs, mixed digits and saved invoice replay passed')
