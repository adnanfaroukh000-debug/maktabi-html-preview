// Finite capacity model for the three SH-500 follow-up tickets. Whole-hour slots.
const productionPlan=(()=>{
 if(typeof window!=='undefined'&&!showroom.pilot)return null
 const d=typeof showroom==='undefined'?require('./showroom.js'):showroom
 const key=d.storageKey('maktabi.sh500.schedule.v1')
 const machines=d.machines.map(m=>m.id)
 const crew=[
  {id:'T1',ar:'أحمد',en:'Ahmed',skills:[machines[0]]},
  {id:'T2',ar:'منى',en:'Mona',skills:[machines[1]]},
  {id:'T3',ar:'عمر',en:'Omar',skills:machines}
 ]
 const resources=[...crew.map(w=>w.id),...machines]
 const dates=Array.from({length:14},(_,i)=>d.shift(d.asOf,i))
 const open=date=>new Date(date+'T00:00Z').getUTCDay()!==5
 const defaults=()=>({
  caps:Object.fromEntries(resources.map(id=>[id,[8,8]])),
  jobs:d.service.map((j,i)=>({hours:[6,5,4][i],due:dates[i===2?1:0],worker:'',machine:''}))
 })
 const allowed=i=>i===2?machines:[machines[i]]
 function schedule(config,stock){
  const capacity={}
  for(const id of resources){
   const c=config.caps[id]
   if(!Array.isArray(c)||c.length!==2||!c.every(v=>Number.isInteger(v)&&v>=0&&v<=8))throw Error('capacity')
   capacity[id]=dates.map((date,i)=>open(date)?c[i?1:0]:0)
  }
  // Block every hourly slot touched by maintenance or recorded downtime, once.
  const unavailable=new Set()
  const limits=Object.fromEntries(machines.map(id=>[id,capacity[id].slice()]))
  for(const {machine,start,end} of stock.outages||[]){
   for(let i=0;i<dates.length;i++)for(let h=0;h<limits[machine][i];h++){
    const at=i*1440+480+h*60
    const k=machine+':'+(i*8+h)
    if(at<end&&start<at+60&&!unavailable.has(k)){
     unavailable.add(k)
     capacity[machine][i]--
    }
   }
  }
  const tasks=d.service.map((j,i)=>{
   const spec=config.jobs[i]
   const {hours,due,worker,machine}=spec
   if(!Number.isInteger(hours)||hours<1||hours>96||!dates.includes(due))throw Error('job')
   const pairs=crew.flatMap(w=>w.skills.filter(m=>allowed(i).includes(m)&&(!worker||w.id===worker)&&(!machine||m===machine)).map(m=>[w.id,m]))
   if(!pairs.length)throw Error('skill')
   const p=stock.pieces.find(x=>x.job===j.id)
   const stage=p?.stage||(!p?'missing':p.status==='reserved'?'reserved':!p.cut&&(p.length!==j.length||p.width!==j.width)?'trim':'issued')
   return {...j,...spec,pairs,stage,active:!['closed','passed','inspection'].includes(stage),waiting:['missing','reserved','trim'].includes(stage)}
  })
  const pending=tasks.filter(j=>j.active).sort((a,b)=>a.due.localeCompare(b.due))
  let best
  function search(todo,rows,busy){
   if(!todo.length){
    const ends=rows.map(r=>r.slots.at(-1)??0)
    const score=[pending.length-rows.length,...['working','repair','issued'].map(s=>-rows.filter(r=>r.stage===s).length),
     rows.filter(r=>r.late).length,rows.reduce((a,r)=>a+r.late,0),Math.max(0,...ends),ends.reduce((a,b)=>a+b,0)]
    const i=best?score.findIndex((n,i)=>n!==best.score[i]):-1
    if(!best||(i>=0&&score[i]<best.score[i]))best={rows,score}
    return
   }
   const priority=j=>j.stage==='working'?0:j.stage==='repair'?1:j.waiting?3:2
   const min=Math.min(...todo.map(priority))
   for(const task of todo.filter(j=>priority(j)===min)){
    const rest=todo.filter(j=>j!==task)
    let feasible=false
    for(const [worker,machine] of task.pairs){
     const slots=[]
     for(let i=0;i<dates.length&&slots.length<task.hours;i++){
      const hours=Math.min(capacity[worker][i],limits[machine][i])
      for(let h=0;h<hours&&slots.length<task.hours;h++){
       const slot=i*8+h
       if(!busy.has(worker+':'+slot)&&!busy.has(machine+':'+slot))slots.push(slot)
      }
     }
     if(slots.length!==task.hours)continue
     feasible=true
     const held=new Set(busy)
     for(const slot of slots)for(const id of [worker,machine])held.add(id+':'+slot)
     const late=Math.max(0,Math.floor(slots.at(-1)/8)-dates.indexOf(task.due))
     search(rest,rows.concat({...task,worker,machine,slots,late}),held)
    }
    if(!feasible)search(rest,rows,busy)
   }
  }
  search(pending,[],unavailable)
  const rows=best.rows.sort((a,b)=>a.slots[0]-b.slots[0])
  return {rows,capacity,blockedHours:unavailable.size,excluded:tasks.filter(j=>!rows.some(r=>r.id===j.id))}
 }
 function savedRows(stock){
  try{
   const raw=localStorage.getItem(key)
   if(raw||stock.outages?.length)return schedule(raw?JSON.parse(raw):defaults(),stock).rows
  }catch{}
  return null
 }
 return {key,savedRows,schedule,defaults,crew,machines,resources,dates,allowed}
})()
if(typeof module!=='undefined')module.exports=productionPlan
if(typeof window!=='undefined')window.openProductionPlan=(stock,paired)=>{
 const {key,schedule,crew,resources,dates,defaults,allowed}=productionPlan
 const ar=document.documentElement.lang==='ar',t=(a,b)=>ar?a:b
 const label=id=>crew.find(w=>w.id===id)?.[ar?'ar':'en']||id
 const date=d=>d.slice(8)+'/'+d.slice(5,7)
 const h=t('س','h')
 const names={missing:t('بانتظار الخامة','Material pending'),reserved:t('بانتظار الصرف','Awaiting issue'),trim:t('بانتظار القص','Cut required'),issued:t('جاهز','Ready'),working:t('قيد التنفيذ','In progress'),repair:t('إصلاح','Repair'),inspection:t('قيد الفحص','In inspection'),passed:t('اجتاز الفحص','Passed'),closed:t('مغلق','Closed')}
 let source=null,config=defaults(),warning=''
 try{
  source=localStorage.getItem(key)
  if(source){
   const saved=JSON.parse(source)
   schedule(saved,stock)
   config=saved
  }
 }catch{warning=t('تعذر قراءة الإعدادات. تظهر القيم الافتراضية.','Could not read settings. Showing defaults.')}
 const box=document.createElement('dialog')
 box.className='pp-box'
 box.setAttribute('aria-labelledby','pp-title')
 document.body.append(box)
 const $=sel=>box.querySelector(sel)
 const num=(id,value,max,min=0)=>`<input type="number" required name="${id}" min="${min}" max="${max}" value="${value}">`
 const select=(id,ids,value)=>`<select name="${id}"><option value="">${t('تلقائي','Auto')}</option>${ids.map(v=>`<option value="${v}" ${v===value?'selected':''}>${label(v)}</option>`).join('')}</select>`
 const info=t('محاكاة من 15 إلى 28 ديسمبر 2026. تبدأ الوردية 08:00، والجمعة عطلة. المواعيد بنهاية الوردية. أسماء العمال والمهارات والساعات والمواعيد تجريبية.','Simulation for 15–28 Dec 2026. Shifts start at 08:00, Fridays off. Deadlines are end of shift. Workers, skills, hours and dates are illustrative.')
 function draw(){
  box.innerHTML=`<header><h2 id="pp-title">${t('جدولة الإنتاج','Production schedule')} · SH-500</h2><button type="button" data-exit aria-label="${t('إغلاق','Close')}">×</button></header>
   <p>${info}</p>
   <form><details><summary>${t('تعديل الطاقة والمواعيد والتكليفات','Edit capacity, deadlines and assignments')}</summary>
    <p>${t('أدخل الساعات المتاحة من بداية الوردية لكل مورد. الصفر يعني عدم التوافر.','Enter available hours from shift start for each resource. Zero means unavailable.')}</p>
    ${resources.map(id=>`<div class="pp-cap"><strong>${label(id)}<small>${crew.find(w=>w.id===id)?.skills.join(' · ')||''}</small></strong>
     <label>${t('أول يوم','Day one')}${num(id+'a',config.caps[id][0],8)}</label>
     <label>${t('يوميًا بعده','Later shifts')}${num(id+'b',config.caps[id][1],8)}</label></div>`).join('')}
    ${showroom.service.map((j,i)=>{
     const cfg=config.jobs[i]
     return `<fieldset><legend>${j.id} · ${ar?j.ar:j.en}</legend>
      <label>${t('الساعات المتبقية','Hours left')}${num('hours'+i,cfg.hours,96,1)}</label>
      <label>${t('التسليم','Due')}<select name="due${i}">${dates.map(d=>`<option value="${d}" ${d===cfg.due?'selected':''}>${date(d)}</option>`).join('')}</select></label>
      <label>${t('الفني','Technician')}${select('worker'+i,crew.filter(w=>w.skills.some(m=>allowed(i).includes(m))).map(w=>w.id),cfg.worker)}</label>
      <label>${t('الماكينة','Machine')}${select('machine'+i,allowed(i),cfg.machine)}</label></fieldset>`
    }).join('')}
    <button type="submit">${t('إعادة الجدولة','Recalculate')}</button> <button type="button" data-default>${t('استعادة الافتراضي','Use defaults')}</button>
   </details></form>
   <p role="status"></p><section></section>
   <p>${t('تُحفظ الإعدادات على هذا المتصفح ويُعاد حساب الجدول حسب حالة الأوامر. الجدول لا يبدأ التشغيل ولا يُسجّل تكلفة.','Settings stay in this browser. The plan recalculates from order status without starting work or posting costs.')}
   ${paired?t('المعاينة في وضع الربط فقط.','Shared mode is preview only.'):''}</p>
   ${paired?'':`<button data-save>${t('حفظ إعدادات الجدول','Save schedule settings')}</button>`}`
  $('[data-exit]').onclick=()=>box.close()
  $('[data-default]').onclick=()=>{config=defaults();warning='';draw()}
  const form=$('form'),fields=form.elements
  const status=$('[role=status]')
  status.textContent=warning
  form.oninput=()=>{
   $('section').replaceChildren()
   if(!paired)$('[data-save]').disabled=true
   status.textContent=t('أعد الجدولة لمراجعة التغييرات.','Recalculate to review changes.')
  }
  form.onsubmit=e=>{
   e.preventDefault()
   const next=defaults()
   for(const id of resources)next.caps[id]=['a','b'].map(k=>fields[id+k].valueAsNumber)
   next.jobs.forEach((job,i)=>{for(const k of Object.keys(job))job[k]=k==='hours'?fields[k+i].valueAsNumber:fields[k+i].value})
   try{render(schedule(next,stock))}catch{status.textContent=t('راجع الساعات وتوافق الفني مع الماكينة.','Check hours and technician skills.');return}
   config=next
   $('details').open=false
   if(!paired)$('[data-save]').disabled=false
   status.textContent=t('تم تحديث المعاينة.','Preview updated.')
   box.scrollTop=0
  }
  if(!paired)$('[data-save]').onclick=async()=>{
   const save=()=>{
    if(localStorage.getItem(key)!==source){status.textContent=t('تغيّرت الخطة. أعد فتح الجدول.','Plan changed. Reopen the schedule.');return}
    const raw=JSON.stringify(config)
    localStorage.setItem(key,raw)
    source=raw
    window.dispatchEvent(new Event("production-plan-saved"))
    status.textContent=t('تم الحفظ محليًا.','Saved locally.')
   }
   try{if(navigator.locks)await navigator.locks.request(key,save);else save()}catch{status.textContent=t('تعذر الحفظ المحلي.','Local save failed.')}
   status.scrollIntoView({block:'center'})
  }
  render(schedule(config,stock))
 }

 function render({rows,capacity,excluded,blockedHours}){
  const blocked=excluded.filter(r=>r.active).length
  const clock=n=>String(8+n).padStart(2,'0')+':00'
  const spans=slots=>{
   const ranges=[]
   for(const s of slots){
    if(s%8&&ranges.at(-1)?.end===s)ranges.at(-1).end++
    else ranges.push({start:s,end:s+1})
   }
   return ranges.map(({start,end})=>`<bdi dir="ltr">${date(dates[Math.floor(start/8)])} · ${clock(start%8)}–${clock((end-1)%8+1)}</bdi>`).join(' / ')
  }
  $('section').innerHTML=`<div class="pp-counts">${[[t('مجدول','Scheduled'),rows.length],[t('تأخير متوقع','Late'),rows.filter(r=>r.late).length],[t('طاقة غير كافية','No capacity'),blocked]].map(([k,v])=>`<div><strong>${v}</strong>${k}</div>`).join('')}</div>
   ${blockedHours?'<p data-outage-hours>'+t("ساعات مستبعدة للصيانة والأعطال، بالتقريب لكل ساعة متأثرة","Hours blocked by maintenance and faults, including partial slots")+" · "+blockedHours+"</p>":""}
   <p>${t('الأولوية للجاري ثم الإصلاح ثم الجاهز، مع تقليل التأخير. المواعيد المشروطة تفترض تجهيز الخامة قبل البدء.','In progress, repairs and ready jobs take priority, then lateness is minimized. Conditional slots assume material is ready by start time.')}</p>
   ${rows.map(r=>`<article data-planned="${r.id}" class="${r.late?'pp-late':''}">
    <strong>${r.id} · ${ar?r.ar:r.en}</strong> · ${names[r.stage]} ${r.waiting?t(' (مشروط)',' (conditional)'):''}
    <div>${label(r.worker)} · ${r.machine} · ${r.hours} ${h}</div>
    <div class="pp-slots">${spans(r.slots)}</div>
    ${t('التسليم','Due')} ${date(r.due)} · <b>${r.late?t('تأخير بالأيام','Days late')+' '+r.late:t('في الموعد','On time')}</b>
    ${r.late?`<div>${t('راجع توافر الفني والماكينة أو عدّل التكليف.','Review availability or reassign the job.')}</div>`:''}</article>`).join('')}
   ${excluded.map(r=>`<article class="${r.active?'pp-late':''}">${r.id} · ${names[r.stage]} · ${r.active?t('لا توجد ساعات مشتركة كافية خلال أسبوعين. زِد الطاقة أو غيّر التكليف.','Too few shared hours in two weeks. Increase capacity or reassign.'):t('خارج جدول التشغيل','Outside production queue')}</article>`).join('')}
   <h3>${t('تحميل الموارد حسب اليوم','Resource load by day')}</h3>
   ${dates.map((day,i)=>{
    const used=id=>rows.filter(r=>[r.worker,r.machine].includes(id)).flatMap(r=>r.slots).filter(s=>Math.floor(s/8)===i).length
    if(i&&!resources.some(used))return ''
    return `<div class="pp-day"><b>${date(day)}</b>${resources.map(id=>`<div><span>${label(id)}</span><meter aria-label="${label(id)}" max="${capacity[id][i]||1}" value="${used(id)}"></meter><bdi dir="ltr">${used(id)} / ${capacity[id][i]} ${h}</bdi></div>`).join('')}</div>`
   }).join('')}`
 }
 draw()
 box.onclose=()=>box.remove()
 box.showModal()
}
