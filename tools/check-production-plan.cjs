const assert=require('node:assert/strict'),p=require('../production-plan'),d=require('../showroom')
const stock=d.stockAt()
const run=(c=p.defaults(),s=stock)=>p.schedule(c,s)
const plan=run()
assert.equal(plan.rows.length,3)
assert.ok(plan.rows.every(r=>!r.late&&r.waiting))
const c=p.defaults()
c.caps['CNC-01']=[0,8]
assert.equal(run(c).rows.find(r=>r.id==='WO-03').late,1)
c.caps['CNC-01']=[0,0]
assert.equal(run(c).excluded[0].id,'WO-03')
c.jobs[0].worker='T2'
assert.throws(()=>run(c),/skill/)
c.jobs[0].worker=''
c.jobs[0].hours=0
assert.throws(()=>run(c),/job/)
c.caps.T1=[9,8]
assert.throws(()=>run(c),/capacity/)
for(const stage of ['repair','working','passed','inspection','closed']){
 const r=run(undefined,{pieces:[{job:'WO-05',stage}]})
 if(['repair','working'].includes(stage))assert.equal(r.rows.find(x=>x.id==='WO-05').slots[0],0)
 else assert.equal(r.excluded[0].active,false)
}
for(let i=0;i<120;i++){
 const cfg=p.defaults()
 p.resources.forEach((id,k)=>cfg.caps[id]=[(i+k)%9,(i*5+k)%9])
 cfg.jobs.forEach((j,k)=>{j.hours=1+(i+3*k)%25;j.due=p.dates[(i+k)%14]})
 const {rows,capacity,excluded}=run(cfg)
 assert.equal(new Set([...rows,...excluded].map(r=>r.id)).size,3)
 const taken=new Set()
 for(const r of rows){
  assert.equal(r.slots.length,r.hours)
  assert.ok(p.crew.find(w=>w.id===r.worker).skills.includes(r.machine))
  for(const s of r.slots)for(const id of [r.worker,r.machine]){
   const day=Math.floor(s/8)
   assert.notEqual(new Date(p.dates[day]).getUTCDay(),5)
   assert.ok(s%8<capacity[id][day])
   const key=id+'-'+s
   assert.ok(!taken.has(key))
   taken.add(key)
  }
 }
}
console.log('120 schedules, downtime, skills, stages, deadlines and no collisions passed')
