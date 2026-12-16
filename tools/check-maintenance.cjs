const assert=require('node:assert/strict'),d=require('../showroom'),m=require('../maintenance'),p=require('../production-plan')
const create={action:'create',type:'preventive',project:true,machine:'CNC-01',start:540,end:780,note:'oil'}
const start={action:'start',ref:'MT-001'},finish={action:'finish',ref:'MT-001',end:720,parts:250.25,service:100}
const active=[create,start],done=[...active,finish]
const slot=events=>{
 d.loadJournal([],[],m.replay(events))
 return p.schedule(p.defaults(),d.stockAt())
}
const task=s=>s.rows.find(x=>x.id==='WO-03')
assert.equal(task(slot([])).late,0)
const plan=slot([create])
assert.equal(plan.blockedHours,4)
assert.deepEqual(task(plan).slots,[0,5,6,7,8,9])
assert.equal(task(plan).late,1)
assert.equal(slot([create,{...start,action:'cancel'}]).blockedHours,0)
assert.equal(slot(active).capacity['CNC-01'][0],4)
assert.equal(d.costing(d.first,d.asOf).maintenanceTotal,0)
assert.equal(slot(done).blockedHours,3)
const c=d.costing(d.first,d.asOf)
assert.equal(c.maintenanceTotal,350.25)
assert.equal(c.profit,120649.75)
assert.equal(c.drivers.maintenance,-350.25)
assert.equal(d.finance(d.first,d.asOf).profit.rows.filter(r=>r[1]==='MT-001').length,1)
assert.equal(d.costing(d.first,'2026-12-14').maintenanceTotal,0)
slot([{...create,type:'electrical',project:false},finish])
assert.equal(d.costing(d.first,d.asOf).profit,121000)
for(const a of [[create,create],[...done,finish],[...active,{...finish,service:-1}],[create,finish],[{...create,end:480}],[{...create,end:1440*3+780}]] )assert.throws(()=>m.replay(a))
const run={machine:create.machine,start:480,end:960,reason:'run',duration:480}
assert.throws(()=>m.replay(done,[run]),/running/)
assert.equal(m.replay([],[run]).meters[0].due,true)
assert.equal(m.replay([{...create,start:1980,end:2220},start,{...finish,end:2160}],[run]).meters[0].minutes,0)
const combined=m.replay(done,[{...run,start:555,end:585,reason:'breakdown'}])
assert.equal(p.schedule(p.defaults(),{pieces:[],outages:combined.outages}).blockedHours,3)
for(let from=480;from<960;from+=15)for(let to=from+15;to<=960;to+=15){
 const result=slot([{...create,start:from,end:to}])
 assert.ok(task(result).slots.every(i=>480+i*60>=to||540+i*60<=from))
}
console.log('528 maintenance windows, conflicts, meter, rescheduling, cancellation, dates, attribution and duplicate checks passed')

slot([{...create,start:1920,end:2100},start,{...finish,end:2080}])
assert.equal(d.latest(),'2026-12-16')
assert.equal(d.costing(d.first,d.asOf).maintenanceTotal,0)
assert.equal(d.costing(d.latest(),d.latest()).profit,-350.25)
