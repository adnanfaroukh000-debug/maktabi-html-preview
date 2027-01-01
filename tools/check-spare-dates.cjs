const assert=require('node:assert/strict')
const m=require('../maintenance')
const day=n=>'2026-12-'+n
const move=(op,qty,n,more={})=>({action:'spare',op,qty,date:day(n),sku:'SP-01',ref:'MT-001',at:100+n,...more})
const start=[
 {action:'create',machine:'CNC-01',type:'other',project:true,note:'Test',start:480,end:600},
 move('reserve',2,15),move('request',5,15),
 move('order',5,15,{ref:'PR-002',price:20000,vendor:'Supplier'})
]
const receive=(qty,n)=>move('receive',qty,n,{ref:'PR-002'})
const withLot=[...start,receive(5,20)]
const run=(...next)=>m.replay([...withLot,...next])
let cases=0
for(let n=15;n<=28;n++){
 const eligible=n<20?1:6
 for(let qty=1;qty<=6;qty++){
  const reserve=move('reserve',qty,n)
  if(qty>eligible)assert.throws(()=>run(reserve),/reserveDate/)
  else{
   const state=run(reserve).spares
   assert.equal(state.balance(state.items[0]).available,6-qty)
   const reversed=run(reserve,move('release',qty,n)).spares
   assert.equal(reversed.balance(reversed.items[0]).available,6)
  }
  cases++
 }
}
assert.throws(()=>run(move('reserve',4,15)),/reserveDate/)
const future=move('reserve',4,20)
assert.throws(()=>run(future,move('issue',3,19)),/issueDate/)
assert.equal(run(future,move('issue',6,20)).orders[0].spareCents,105000)
const prefix=[...start,receive(4,15),move('reserve',2,15)]
const early=move('issue',1,16),late=move('issue',3,18)
assert.throws(()=>m.replay([...prefix,late,early]),/fifoDate/)
assert.throws(()=>m.replay([...prefix,late,receive(1,16)]),/fifoDate/)
const full=m.replay([...prefix,early,late])
assert.deepEqual(full.spares.history.slice(-2).map(h=>h.amount),[15000,50000])
assert.equal(full.orders[0].spareCents,65000)
assert.equal(m.replay([...prefix,early,late,move('return',1,18)]).orders[0].spareCents,45000)
// Stored historical rows are readable, but a new insertion cannot claim this exception.
const old=[...prefix,late,early]
const storage=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
try{
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>key===m.key?JSON.stringify(old):null}})
 assert.deepEqual(m.read([]).spares.history.slice(-2).map(h=>h.amount),[45000,20000])
 assert.throws(()=>m.replay([...old,receive(1,17)]),/fifoDate/)
}finally{
 if(storage)Object.defineProperty(globalThis,'localStorage',storage)
 else delete globalThis.localStorage
}
console.log(cases,'reservation cutoffs, dated FIFO, legacy costs and return passed')
