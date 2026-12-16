const assert=require('node:assert/strict')
const m=require('../sheet-planner.js'),d=require('../showroom.js')
const stock=d.stockAt().pieces
const jobs=d.service
const run=(s=stock,items=jobs,opt={})=>m.optimize(s,items,opt)
const best=run(),few=run(stock,jobs,{compact:true}),buy=run([])
assert.deepEqual([best.buy,best.loss,best.charge,best.roots.length],[0,3600,2043.6,3])
assert.deepEqual([few.buy,few.loss,few.charge,few.roots.length],[0,5691,2045.69,2])
assert.equal(buy.buy,2)
assert.throws(()=>m.events(buy,1))
assert.ok(few.steps.some(s=>s.id==='R04-A'&&s.job==='WO-05'))
const local=m.events(few,1)
assert.throws(()=>d.replay(local.concat(local)))
assert.throws(()=>d.replay([{action:'reserve',job:'WO-05',id:'R04',at:1},...local]))
const locked=d.replay([{action:'reserve',job:'WO-03',id:'R05',at:1}])
assert.ok(!run(locked.pieces,jobs.slice(1)).roots.some(r=>r.id==='R05'))
function check(p){
 assert.equal(p.opened,p.used+p.returned+p.loss)
 for(const root of p.roots){
   const parts=[...p.steps,...p.kept].filter(item=>item.root===root.id)
   for(const [i,a] of parts.entries()){
     assert.ok(a.x>=0&&a.y>=0&&a.x+a.length<=root.length&&a.y+a.width<=root.width)
     for(const b of parts.slice(i+1))assert.ok(a.x+a.length<=b.x||b.x+b.length<=a.x||a.y+a.width<=b.y||b.y+b.width<=a.y)
   }
 }
}
for(const compact of [true,false])for(const kerf of [0,1,3,6,10])for(const min of [1,50,100,500]){
 const plan=run(stock,jobs,{compact,kerf,min})
 check(plan)
 const log=m.events(plan,1)
 d.loadJournal(log)
 const s=d.stockAt()
 assert.equal(s.issued.length,3)
 assert.equal(s.charged,plan.charge)
 assert.equal(Math.round(s.scrap*1e6),plan.loss)
 assert.equal(Math.round((s.stockValue+s.charged)*100),600000)
 assert.equal(d.costing(d.first,d.asOf).actual,409000+plan.charge)
 assert.equal(d.costing(d.first,'2026-12-14').actual,409000)
 assert.equal(d.finance(d.first,d.asOf).liquid.value,214000)
}
const list=Array.from({length:12},(_,i)=>({id:'X'+i,length:500,width:300}))
for(let i=1;i<=12;i++)check(run(stock,list.slice(0,i),{rotate:i%2===0}))
const one=[{id:'X',length:1200,width:2500}]
assert.throws(()=>run([],one))
assert.equal(run([],one,{rotate:true}).loss,0)
const rounded=[{id:'ROUND',length:555,width:777}]
check(run(stock,rounded,{kerf:0,min:1}))
for(const piece of stock){
 const c=d.cutPlan(piece,rounded[0],{kerf:0})
 assert.equal(c.scrap,0)
 assert.equal(c.wasteCost,0)
 assert.equal(c.usedCost,c.charged)
 assert.equal(Math.round((c.charged+c.returned)*100),Math.round(piece.value*100))
}
assert.throws(()=>run([],list.concat(jobs)))
assert.throws(()=>run(stock,[],{}))
assert.throws(()=>run(stock,jobs,{kerf:-1}))
assert.throws(()=>run(stock,jobs,{min:0}))
console.log('40 live plans and 12 custom lists: stock, costs, dates, bounds, non-overlap and rotation passed')
