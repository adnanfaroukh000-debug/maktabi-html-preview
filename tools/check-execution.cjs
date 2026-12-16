const assert=require('node:assert/strict')
const e=require('../execution'),p=require('../production-plan'),d=require('../showroom')
const log=[]
const add=(action,job='WO-03',result)=>log.push({action,job,result,id:job==='WO-03'?'R05':'R03',at:log.length+1})
for(const id of ['WO-03','WO-04']){
 add('reserve',id);add('issue',id)
 const baseline=e.baseline(d.replay(log),id,p.defaults())
 add('start',id);log.at(-1).baseline=baseline
}
const check=(entries=[])=>e.report(log,entries)
const jobs=check().jobs
assert.equal(jobs[0].delta,null)
const run={anchor:jobs[0].anchor,day:0,cycle:1,worker:'T1',machine:'CNC-01',from:480,to:600,reason:'run'}
const time=[run,{...run,from:600,to:630,reason:'breakdown'},{...run,from:630,to:870}]
assert.equal(check(time).jobs[0].delta,30)
assert.equal(check(time).jobs[0].finishGap,null)
for(const [field,value] of Object.entries({day:3,cycle:2,worker:'T2',machine:'SAW-02',reason:'x',from:479,to:961}))assert.throws(()=>check([{...run,[field]:value}]))
const second={...run,anchor:jobs[1].anchor,machine:'SAW-02',worker:'T3'}
assert.throws(()=>check([...time,run]),/overlap/)
assert.throws(()=>check([{...run,worker:'T3'},second]),/overlap/)
assert.equal(check([...time,second]).run,480)
add('submit')
assert.equal(check(time).jobs[0].finishGap,30)
add('reject','WO-03','011')
assert.equal(check(time).jobs[0].finished,false)
const fix={...run,cycle:2,day:1,to:540,worker:'T3'}
assert.throws(()=>check([...time,{...fix,day:0,from:600,to:620}]))
add('resubmit');add('approve','WO-03','111');add('close')
const r=check([...time,fix])
assert.equal(r.jobs[0].late,1)
assert.equal(r.jobs[0].delta,90)
assert.equal(r.jobs[0].repair,60)
assert.equal(r.resources.find(x=>x.id==='CNC-01').time,450)
assert.equal(r.losses[0].minutes,30)
assert.equal(r.resources[0].rate,92)
assert.equal(check(time).jobs[0].late,null)
assert.equal(check([{...run,anchor:'obsolete'}]).time,0)
assert.equal(d.replay(log).charged,d.replay(log.slice(0,6)).charged)
console.log('Execution: frozen plan, missing time, downtime, overlap, skill, repair, deadline, load and cost passed')
