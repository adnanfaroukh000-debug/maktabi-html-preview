// Manual demo shift entries. Baselines live on local start events; time never posts stock or money.
const execution=(()=>{
 if(typeof window!=='undefined'&&!showroom.pilot)return null
 const plan=typeof productionPlan==='undefined'?require('./production-plan.js'):productionPlan
 const d=typeof showroom==='undefined'?require('./showroom.js'):showroom
 const key=d.storageKey('maktabi.sh500.time.v1')
 const {dates,crew,machines}=plan
 const reasons=['run','breakdown','material','setup','quality','staff','other']
 function baseline(stock,job,config){
  const r=plan.schedule(config,stock).rows.find(x=>x.id===job)
  return r?{worker:r.worker,machine:r.machine,minutes:r.hours*60,due:r.due,first:r.slots[0],last:r.slots.at(-1)}:null
 }
 function reference(log){
  const state=d.replay(log)
  return d.service.map((job,index)=>{
   const p=state.issued.find(x=>x.job===job.id)
   const start=log.find(x=>x.action==='start'&&x.job===job.id)
   const cycles=log.filter(x=>x.job===job.id&&['start','reject'].includes(x.action))
   const b=start?.baseline
   const valid=b&&crew.some(w=>w.id===b.worker&&w.skills.includes(b.machine))&&dates.includes(b.due)&&
    [b.first,b.last,b.minutes].every(Number.isInteger)&&b.first>=0&&b.last>=b.first&&b.last<112&&b.minutes>0
   return {id:job.id,index,stage:p?.stage||'pending',base:valid?b:null,cycles:cycles.length,anchor:start?job.id+'/'+start.id+'/'+start.at:null}
  })
 }
 const arNames=['تشغيل','عطل ماكينة','انتظار خامة','ضبط وتجهيز','انتظار الجودة','غياب فني','أخرى']
 const enNames=['Run','Breakdown','Material wait','Setup','Quality wait','Staff absence','Other']
 const moneySum=(xs,k='total')=>xs.reduce((a,r)=>a+Math.round(100*r[k]),0)/100
 function report(log,entries){
  const jobs=reference(log)
  const rows=[]
  for(const item of entries){
   const {anchor,cycle,day,from,to,reason,worker,machine}=item
   const job=jobs.find(x=>x.anchor===anchor)
   if(!job||!anchor)continue
   if(!Number.isInteger(cycle)||cycle<1||cycle>job.cycles||!reasons.includes(reason))throw Error('invalid')
   if(!Number.isInteger(day)||!dates[day]||![from,to].every(Number.isInteger)||from<480||to>960||from>=to||new Date(dates[day]+'T00:00Z').getUTCDay()===5)throw Error('time')
   if(!crew.some(w=>w.id===worker&&w.skills.includes(machine))||!plan.allowed(job.index).includes(machine))throw Error('skill')
   const start=day*1440+from,end=day*1440+to
   for(const r of rows){
    if((job.id===r.job||r.worker===worker||r.machine===machine)&&start<r.end&&r.start<end)throw Error('overlap')
    if(job.id===r.job&&((cycle<r.cycle&&end>r.start)||(cycle>r.cycle&&start<r.end)))throw Error('sequence')
   }
   const duration=to-from
   const repair=cycle>1&&reason==='run'
   const ref='TIME-'+String(rows.length+1).padStart(3,'0')
   const info=' · '+job.id+' · '+worker+' · '+machine+' · '+duration
   const ar=(repair?'إصلاح':arNames[reasons.indexOf(reason)])+info+' د'
   const en=(repair?'Repair':enNames[reasons.indexOf(reason)])+info+' min'
   rows.push({...item,job:job.id,start,end,duration,date:dates[day],ref,ar,en,...d.timeCost(machine,duration,reason)})
  }
  const total=(rs,test)=>rs.reduce((s,r)=>s+(test(r)?r.duration:0),0)
  const stats=rs=>{
   const run=total(rs,r=>r.reason==='run'),stop=total(rs,r=>r.reason!=='run')
   const repair=total(rs,r=>r.reason==='run'&&r.cycle>1)
   return {run,stop,repair,time:run+stop,rate:run+stop?Math.round(100*run/(run+stop)):null}
  }
  for(const job of jobs){
   const rs=rows.filter(r=>r.job===job.id).sort((a,b)=>a.start-b.start)
   const b=job.base
   const finished=['inspection','passed','closed'].includes(job.stage)&&Array.from({length:job.cycles},(_,i)=>rs.filter(r=>r.cycle===i+1).at(-1)?.reason==='run').every(Boolean)
   const last=rs.at(-1)
   const planned=b?d.timeCost(b.machine,b.minutes).total:null
   const actual=moneySum(rs)
   const stops=moneySum(rs.filter(r=>r.reason!=='run'))
   const rework=moneySum(rs.filter(r=>r.reason==='run'&&r.cycle>1))
   const afterDue=b?moneySum(rs.filter(r=>r.date>b.due)):null
   const profitGap=finished&&b?Math.round((planned-actual)*100)/100:null
   Object.assign(job,{planned,actual,stops,rework,afterDue,profitGap},stats(rs),{rs,finished,delta:rs.length&&b?stats(rs).time-b.minutes:null,
    finishGap:finished&&b?last.end-(Math.floor(b.last/8)*1440+540+b.last%8*60):null,
    late:finished&&b?Math.max(0,last.day-dates.indexOf(b.due)):null})
  }
  const lossesFor=rs=>reasons.slice(1).map(reason=>({reason,minutes:total(rs,r=>r.reason===reason)})).filter(x=>x.minutes).sort((a,b)=>b.minutes-a.minutes)
  const resources=[...crew.map(w=>w.id),...machines].map(id=>{
   const rs=rows.filter(r=>r.worker===id||r.machine===id)
   const downtime=lossesFor(rs)
   const labour=moneySum(rs,'labour'),energy=moneySum(rs,'energy'),depreciation=moneySum(rs,'depreciation')
   return {id,count:new Set(rs.map(r=>r.job)).size,...stats(rs),downtime,labour,energy,depreciation}
  })
  const losses=lossesFor(rows)
  return {jobs,rows,resources,losses,...stats(rows)}
 }
 return {key,baseline,report,reasons,arNames,enNames,moneySum}
})()
if(typeof module!=='undefined')module.exports=execution
if(typeof window!=='undefined')window.openExecution=(stockKey,edit)=>{
 const {crew,dates,allowed}=productionPlan
 const {key,report,reasons}=execution
 const ar=document.documentElement.lang==='ar',t=(a,b)=>ar?a:b
 const names=ar?execution.arNames:execution.enNames
 const stages=ar?['لم يبدأ','جارٍ','فحص','إصلاح','اجتاز الفحص','مغلق']:['Pending','Running','Inspection','Repair','Passed','Closed']
 const label=id=>crew.find(w=>w.id===id)?.[ar?'ar':'en']||id
 const cause=x=>names[reasons.indexOf(x)]
 const day=i=>dates[i].slice(8)+'/'+dates[i].slice(5,7)
 const clock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
 const slot=(i,end=0)=>`<bdi dir="ltr">${day(Math.floor(i/8))} · ${clock(480+(i%8+end)*60)}</bdi>`
 const mins=n=>n+' '+t('د','min')
 const signed=n=>`<bdi dir="ltr">${n>0?'+':''}${n}</bdi> ${t('د','min')}`
 const opener=document.activeElement
 const box=document.createElement('dialog')
 box.className='pp-box ex-box'
 box.setAttribute('aria-labelledby','ex-title')
 document.body.append(box)
 const $=s=>box.querySelector(s)
 const options=(xs,fn,selected)=>xs.map(x=>`<option value="${x}" ${x===selected?'selected':''}>${fn(x)}</option>`).join('')
 let raw,snapshot,entries,log,state,waiting=false
 const stats=r=>`${t('تشغيل','Run')} ${mins(r.run)} · ${t('منه إصلاح','incl. repair')} ${mins(r.repair)} · ${t('توقف','Stop')} ${mins(r.stop)}`
 const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:2})
 const cash=n=>`<bdi dir="ltr">${fmt(n)}</bdi> ${t('ج.م','EGP')}`
 const total=execution.moneySum
 const parts=rs=>`${t('عمالة','Labour')} ${cash(total(rs,'labour'))} · ${t('إهلاك','Depreciation')} ${cash(total(rs,'depreciation'))} · ${t('طاقة','Energy')} ${cash(total(rs,'energy'))}`
 function resourceCost(r){
  if(crew.some(w=>w.id===r.id))return t('أجر محمّل','Wages')+' · '+cash(r.labour)
  return t('إهلاك','Depreciation')+' '+cash(r.depreciation)+' · '+t('طاقة','Energy')+' '+cash(r.energy)
 }
 function timePanel(){
  const d=showroom,rs=state.rows
  const full=d.costing(d.first,dates.at(-1))
  const latest=d.latest()
  const stopped=rs.filter(r=>r.reason!=='run')
  const broken=stopped.filter(r=>r.reason==='breakdown')
  const repairs=rs.filter(r=>r.reason==='run'&&r.cycle>1)
  return `<article data-time-cost><strong>${t('أثر الوقت على ربح المشروع','Time impact on project profit')}</strong>
   <div>${t('تكلفة الفترات المسجلة','All logged intervals')} · <b data-time-total>${cash(full.timeTotal)}</b></div>
   <div>${parts(rs)}</div>
   <div>${t('من الإجمالي','Included above')} · ${t('التوقف','Stops')} ${cash(total(stopped))} (${t('منها أعطال','incl. breakdowns')} ${cash(total(broken))}) · ${t('الإصلاح','Repair')} ${cash(total(repairs))}</div>
   <div class="pp-slots">${t('ربح المشروع بكل الفترات حتى','Profit including all entries through')} <bdi>${latest}</bdi> · <b data-time-profit>${cash(full.profit)}</b></div>
   <div>${cash(full.profit+full.timeTotal)} − ${cash(full.timeTotal)} = ${cash(full.profit)}</div>
   <details><summary>${t('معدلات الحساب والافتراضات','Rates and assumptions')}</summary>
    <p>${t('الساعة','Hourly wage')} ${cash(d.rates.hour)} · ${t('سعر ك.و.س','Per kWh')} ${cash(d.power.tariff)}</p>
    ${d.machines.map(m=>`<div>${m.id} · ${t('إهلاك في الساعة','Depreciation per hour')} ${cash(d.depreciationFor(m,1).hourly)} · ${t('قدرة تقديرية','Estimated load')} ${m.demoKW} kW</div>`).join('')}
    <p>${t('تكلفة الطاقة = ساعات التشغيل × القدرة التقديرية × التعريفة. التوقف مدفوع الأجر عدا الغياب، والماكينة متوقفة بلا إهلاك أو استهلاك طاقة في المحاكاة. لا غرامة تلقائية على التأخير ولا حركة نقدية.','Energy = running hours × estimated load × tariff. Stops incur wages except absence. Stopped machines incur no depreciation or power in this demo. No automatic late penalty or cash posting.')}</p>
   </details></article>`
 }
 function orderCost(j){
  const piece=showroom.replay(log).issued.find(x=>x.job===j.id)
  if(!piece)return ''
  const material=piece.cut?.charged??piece.value
  const initial=total(j.rs.filter(r=>r.cycle===1&&r.reason==='run'))
  return `<div class="pp-day"><strong data-order-total>${t('إجمالي الأمر','Order total')} · ${cash(material+j.actual)}</strong>
   <div>${t('خامة','Material')} · ${cash(material)}</div>
   <strong>${t('تكلفة الوقت','Time cost')} · ${cash(j.actual)}</strong>
   <p>${parts(j.rs)}</p>
   ${j.base?`<p>${t('خطة الوقت','Baseline cost')} ${cash(j.planned)} · ${t('من المسجل بعد الاستحقاق','Included after deadline')} ${cash(j.afterDue)}</p>`:''}
   ${j.afterDue>0?'<p>'+t("وقت ما بعد الموعد داخل الإجمالي. لا يُضاف مرة أخرى كخسارة تأخير.","Post-deadline work is included once. It is not an additional delay charge.")+"</p>":""}
   <p>${t('تشغيل أولي','Initial run')} ${cash(initial)} · ${t('توقف','Stops')} ${cash(j.stops)} · ${t('إصلاح','Repair')} ${cash(j.rework)}</p>
   ${j.profitGap!==null?`<b data-time-gap>${t('أثر فرق تكلفة الوقت على الربح مقابل خطة الأمر','Profit impact vs order time plan')} · ${cash(j.profitGap)}</b><br>${cash(j.planned)} − ${cash(initial)} − ${cash(j.stops)} − ${cash(j.rework)}`:''}
  </div>`
 }
 function card(j){
  const b=j.base
  const stage=stages[['pending','working','inspection','repair','passed','closed'].indexOf(j.stage)]
  const title=`<strong>${j.id} · ${stage}</strong>`
  if(!j.anchor)return `<article>${title}</article>`
  return `<article data-ex-order="${j.id}" class="${j.late||j.delta>0?'pp-late':''}">${title}
    <div>${b?`${t('خطة البدء','Baseline')} · ${label(b.worker)} · ${b.machine} · ${mins(b.minutes)}<br>${slot(b.first)} – ${slot(b.last,1)} · ${t('التسليم','Due')} ${day(dates.indexOf(b.due))}`:t('لا توجد خطة محفوظة عند البدء.','No baseline at start.')}</div>
    ${j.rs.length?`<div class="pp-slots">${stats(j)}</div>
    <b>${t('المسجل','Logged')} ${mins(j.time)} · ${j.delta===null?'—':j.finished?t('فرق المدة','Duration variance')+' '+signed(j.delta):j.delta>0?t('تجاوز حتى الآن','Overrun so far')+' '+signed(j.delta):t('المتبقي من الخطة','Budget left')+' '+mins(-j.delta)}</b>
    ${j.finished&&b?`<div class="ex-variance">${t("فرق التشغيل الأساسي","Initial run variance")} ${signed(j.run-j.repair-b.minutes)} · ${t("إصلاح","Repair")} ${signed(j.repair)} · ${t("توقف","Stopped")} ${signed(j.stop)}</div>`:''}
    <div>${j.finished&&b?`${t('فرق توقيت الإنهاء بالدقائق التقويمية','Finish variance in calendar minutes')} ${signed(j.finishGap)} · ${j.late?t('تأخير بالأيام','Days late')+' '+j.late:t('ضمن موعد التسليم','Within deadline')}`:t('الإنهاء غير مؤكد. يلزم إرسال القطعة للفحص وتسجيل التشغيل لكل دورة.','Finish pending submission and a run entry for every cycle.')}</div>
    ${orderCost(j)}
    ${j.rs.map(r=>`<div class="ex-line"><bdi dir="ltr">${day(r.day)} · ${clock(r.from)}–${clock(r.to)}</bdi> · ${label(r.worker)} · ${r.machine} · ${r.cycle>1?t('إصلاح','Repair')+' '+(r.cycle-1)+' · ':''}${cause(r.reason)} · ${mins(r.duration)} · ${r.ref} · ${cash(r.total)}</div>`).join('')}`:t('لم يُسجّل وقت بعد.','No time logged.')}
   </article>`
 }
 function draw(note=''){
  box.innerHTML=`<header><h2 id="ex-title">${t('متابعة التنفيذ','Execution tracking')} · SH-500</h2><button data-ex-close aria-label="${t('إغلاق','Close')}">×</button></header>
    <p role="status" tabindex="-1"></p>`
  $('[data-ex-close]').onclick=()=>box.close()
  try{
   raw=localStorage.getItem(key)
   snapshot=localStorage.getItem(stockKey)
   entries=JSON.parse(raw||'[]')
   log=JSON.parse(snapshot||'[]')
   if(!Array.isArray(entries))throw Error()
   state=report(log,entries)
  }catch{$('[role=status]').textContent=t('تعذرت قراءة السجل المحلي.','Cannot read local log.');return}
  const active=state.jobs.filter(j=>j.anchor&&j.stage!=='closed')
  const last=entries.at(-1)
  const canUndo=active.some(j=>j.anchor===last?.anchor)
  box.insertAdjacentHTML('beforeend',`<div class="pp-counts">${[[t('تشغيل بالدقائق','Run min'),state.run],[t('توقف بالدقائق','Stop min'),state.stop],[t('من التشغيل للإصلاح','Repair min'),state.repair]].map(([k,v])=>`<div><strong>${v}</strong>${k}</div>`).join('')}</div>
  <p>${t('سجل محلي يدوي لمحاكاة ديسمبر 2026. المسجل = التشغيل شامل الإصلاح + التوقف. الفجوات غير محسوبة. آخر تشغيل مسجّل يحدد الإنهاء بعد الإرسال للفحص.','Local manual log for Dec 2026. Logged time includes runs, repairs and stops, excluding gaps. The last run determines finish after submission.')}</p>
  ${edit&&active.length?`<form class="ex-form"><fieldset><legend>${t('تسجيل فترة فعلية','Log actual interval')}</legend>
   <label>${t('الأمر','Order')}<select name="order">${options(active.map(j=>j.id),x=>x)}</select></label>
   <label>${t('الدورة','Cycle')}<select name="cycle"></select></label>
   <label>${t('الفني','Technician')}<select name="worker"></select></label>
   <label>${t('الماكينة','Machine')}<select name="machine"></select></label>
   <label>${t('اليوم','Day')}<select name="day">${options(dates.map((_,i)=>i).filter(i=>new Date(dates[i]+'T00:00Z').getUTCDay()!==5),day)}</select></label>
   <label>${t('نوع الفترة','Activity')}<select name="reason">${options(reasons,cause)}</select></label>
   <label>${t('من','From')}<input type="time" required min="08:00" max="15:59" name="from" value="08:00"></label>
   <label>${t('إلى','To')}<input type="time" required min="08:01" max="16:00" name="to" value="09:00"></label>
   </fieldset><button type="submit">${t('حفظ الفترة','Save interval')}</button>
   ${canUndo?`<button type="button" data-undo>${t('تراجع عن آخر فترة','Undo last interval')}</button>`:''}</form>`:
    `<p>${t('سجّل الفترات من شاشة المصنع بعد بدء التشغيل وقبل الإقفال.','Record intervals in Production after starting and before closing.')}</p>`}
   ${timePanel()}
   <h3>${t('أسباب التوقف المسجلة','Recorded downtime')}</h3>
   ${state.losses.map(x=>`<div>${cause(x.reason)} · ${mins(x.minutes)} · ${cash(total(state.rows.filter(r=>r.reason===x.reason)))} <meter max="${state.stop}" value="${x.minutes}"></meter></div>`).join('')||t('لا يوجد توقف مسجّل.','No downtime logged.')}
   <h3>${t('المخطط والفعلي','Plan vs actual')}</h3>${state.jobs.map(card).join('')}
   <h3>${t('أداء الفنيين والماكينات','Technicians and machines')}</h3>
   <p>${t('نسبة التشغيل من الوقت المسجّل لكل مورد. يتشارك الفني والماكينة الفترة نفسها. التوقف لا يحدّد المسؤولية.','Run share of logged time per resource. Technician and machine share the same interval. Downtime does not assign blame.')}</p>
   ${state.resources.map(r=>`<div class="pp-day" data-resource="${r.id}"><strong>${label(r.id)} · ${r.rate===null?'—':r.rate+'%'}</strong> · ${t('أوامر','Orders')} ${r.count}<br>${r.time?stats(r):t('لا توجد فترات','No entries')}${r.time?'<br>'+resourceCost(r):''}${r.downtime.length?'<br>'+r.downtime.map(x=>cause(x.reason)+' '+mins(x.minutes)).join(' · '):''}</div>`).join('')}`)
  $('[role=status]').textContent=note
  if(!$('form'))return
  const form=$('form'),f=form.elements
  const current=()=>active.find(j=>j.id===f.order.value)
  function selectJob(){
   const j=current(),b=j.base
   const end=j.rs.at(-1)
   const assignment=end?.cycle===j.cycles?end:b
   f.cycle.innerHTML=options(Array.from({length:j.cycles},(_,i)=>i+1),i=>i===1?t('أولى','Initial'):t('إصلاح ','Repair ')+(i-1),j.cycles)
   f.machine.innerHTML=options(allowed(j.index),x=>x,assignment?.machine)
   const updateWorkers=preferred=>{
    const qualified=crew.filter(w=>w.skills.includes(f.machine.value)).map(w=>w.id)
    f.worker.innerHTML=options(qualified,label,preferred)
   }
   updateWorkers(assignment?.worker)
   f.machine.onchange=()=>updateWorkers(f.worker.value)
   const start=end?end.to:b?480+b.first%8*60:480
   f.day.value=String(end?end.day:b?Math.floor(b.first/8):0)
   if(start===960&&f.day.selectedIndex===f.day.options.length-1){
    f.from.value=''
    f.to.value=''
    return
   }
   if(start===960)f.day.selectedIndex++
   f.from.value=clock(start===960?480:start)
   f.to.value=clock(start===960?540:Math.min(start+60,960))
  }
  f.order.onchange=selectJob
  selectJob()

  async function save(next){
   if(waiting)return
   waiting=true
   const selected=f.order.value
   const commit=()=>{
    if(raw!==localStorage.getItem(key)||snapshot!==localStorage.getItem(stockKey))throw Error('stale')
    const updated=report(log,next)
    if(typeof maintenance!=='undefined')maintenance.read(updated.rows)
    localStorage.setItem(key,JSON.stringify(next))
    window.dispatchEvent(new Event('execution-updated'))
   }
   try{
    if(navigator.locks)await navigator.locks.request(stockKey,commit)
    else commit()
    if(!box.open)return
    draw(t('تم تحديث سجل الوقت.','Time log updated.'))
    if($('form')){
     $('form').elements.order.value=selected
     $('form').elements.order.onchange()
    }
    $('[role=status]').focus({preventScroll:true})
   }catch(e){
    const errors={running:t('الماكينة تحت الصيانة في هذه الفترة.','Machine is under maintenance during this interval.'),stale:t('تغيّر السجل. أعد فتح المتابعة.','Log changed. Reopen tracking.'),overlap:t('الفترة تتداخل مع الأمر أو الفني أو الماكينة.','Order, technician or machine overlap.'),time:t('راجع بداية الفترة ونهايتها بين 08:00 و16:00.','Check interval between 08:00 and 16:00.'),sequence:t('يجب تسجيل الإصلاح بعد التشغيل.','Repairs must follow production.')}
    $('[role=status]').textContent=errors[e.message]||t('تعذر حفظ الفترة.','Could not save interval.')
   }finally{waiting=false;box.scrollTop=0}
  }
  form.onsubmit=e=>{
   e.preventDefault()
   const minutes=input=>{
    const [hour,minute]=input.value.split(':').map(Number)
    return hour*60+minute
   }
   save(entries.concat({anchor:current().anchor,cycle:+f.cycle.value,worker:f.worker.value,machine:f.machine.value,
    day:+f.day.value,reason:f.reason.value,from:minutes(f.from),to:minutes(f.to),at:Date.now()}))
  }
  if(canUndo)$('[data-undo]').onclick=()=>{
   if(confirm(last.anchor.split('/')[0]+' · '+day(last.day)+' '+clock(last.from)+'–'+clock(last.to)+' · '+t('حذف آخر فترة؟','Delete last interval?')))save(entries.slice(0,-1))
  }
 }
 draw()
 box.onclose=()=>{
  box.remove()
  // A time update can replace the original button while the dialog is open.
  const desk=document.getElementById('sh500-stock')
  const target=opener?.matches('[data-execution]')&&opener.isConnected
   ?opener:desk?.querySelector('[data-execution]')||desk
  target?.focus()
 }
 box.showModal()
}
