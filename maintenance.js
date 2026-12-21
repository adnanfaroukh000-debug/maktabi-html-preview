// Intervals are half-open minutes from the start of the SH-500 simulation.
const maintenance=(()=>{
 if(typeof window!=='undefined'&&!showroom.pilot)return null
 const plan=typeof productionPlan==='undefined'?require('./production-plan.js'):productionPlan
 const {dates,machines}=plan
 const key=(typeof showroom==='undefined'?require('./showroom.js'):showroom).storageKey('maktabi.sh500.maintenance.v1')
 const types=['preventive','mechanical','electrical','other']
 const validTime=(n,end)=>{
  const date=dates[Math.floor(n/1440)],m=n%1440
  return Number.isInteger(n)&&date&&new Date(date+'T00:00Z').getUTCDay()!==5&&m>=480+Number(end)&&m<=960-Number(!end)
 }
 const overlaps=(a,b)=>a.machine===b.machine&&a.start<b.end&&b.start<a.end
 const money=v=>Number.isFinite(v)&&v>=0&&v<=1e7&&Math.abs(v*100-Math.round(v*100))<1e-6
 function replay(events,rows=[]){
  if(!Array.isArray(events))throw Error('invalid')
  // Preserve already posted identifiers that only collide under the new digit rules.
  // A newly appended event must never qualify for the legacy comparison.
  let saved
  const posted=e=>{
   if(typeof localStorage==='undefined'||!Number.isFinite(e.at))return false
   saved??=JSON.parse(localStorage.getItem(key)??'[]')
   const i=events.lastIndexOf(e)
   return i>=0&&i<saved.length&&JSON.stringify(saved.slice(0,i+1))===JSON.stringify(events.slice(0,i+1))
  }
  const spares=(typeof module==='undefined'?spareStore:require('./spare-store.js')).create(posted)
  const orders=[]
  for(const e of events){
   const {action,ref}=e
   if(action==='spare'){spares.apply(e,orders);continue}
   if(action==='create'){
    const {machine,start,end,type,project,note}=e
    if(!machines.includes(machine)||!types.includes(type)||typeof project!=='boolean'||typeof note!=='string'||note.length>120)throw Error('invalid')
    orders.push({machine,start,end,type,project,note,ref:'MT-'+String(orders.length+1).padStart(3,'0'),status:type==='preventive'?'planned':'active'})
   }else{
    const item=orders.find(x=>x.ref===ref)
    if(!item)throw Error('invalid')
    if(item.reserved&&['finish','cancel'].includes(action))throw Error('reserved')
    if(action==='start'&&item.status==='planned')item.status='active'
    else if(action==='cancel'&&item.status==='planned')item.status='cancelled'
    else if(action==='finish'&&item.status==='active'){
     const {parts,service,end}=e
     if(item.spareCents&&parts!==item.spareCents/100)throw Error('parts')
     // Only manual inputs have a per-field cap. The stock ledger supplies exact piastres.
     const cents=item.spareCents||0
     if((!cents&&!money(parts))||!money(service)||!Number.isSafeInteger(cents+Math.round(service*100)))throw Error('cost')
     const date=dates[Math.floor(end/1440)]
     // Keep previously saved demo events readable.
     if((e.checkSpareDates||spares.history.some(h=>h.ref===ref&&h.op==='issue'&&h.date))&&date&&date<spares.latestIssuedReceipt(ref))throw Error('spareDate')
     Object.assign(item,{parts,service,end,status:'done',date,total:(Math.round(parts*100)+Math.round(service*100))/100})
    }else throw Error('state')
   }
   const item=action==='create'?orders.at(-1):orders.find(x=>x.ref===ref)
   if(!validTime(item.start,false)||!validTime(item.end,true)||item.start>=item.end)throw Error('time')
   if(item.status!=='cancelled'&&orders.some(x=>x!==item&&x.status!=='cancelled'&&overlaps(x,item)))throw Error('overlap')
  }
  const windows=orders.filter(x=>x.status!=='cancelled')
  if(rows.some(r=>r.reason==='run'&&windows.some(x=>overlaps(x,r))))throw Error('running')
  const costs=orders.filter(x=>x.project&&x.status==='done')
  const outages=windows.concat(rows.filter(x=>x.reason==='breakdown'))
  const meters=machines.map(machine=>{
   const last=Math.max(0,...orders.filter(x=>x.machine===machine&&x.status==='done'&&x.type==='preventive').map(x=>x.end))
   const minutes=rows.filter(x=>x.machine===machine&&x.reason==='run'&&x.start>=last).reduce((n,r)=>n+r.duration,0)
   return {machine,minutes,due:minutes>=480,remaining:Math.max(0,480-minutes)}
  })
  return {orders,windows,costs,outages,meters,spares}
 }
 function read(rows){return replay(JSON.parse(localStorage.getItem(key)??'[]'),rows)}
 return {key,types,replay,read}
})()
if(typeof module!=='undefined')module.exports=maintenance
if(typeof window!=='undefined')window.openMaintenance=(stockKey,edit)=>{
 const d=showroom,p=productionPlan,m=maintenance
 const ar=document.documentElement.lang==='ar',t=(a,b)=>ar?a:b
 const title=t('صيانة الماكينات','Machine maintenance')
 const names=ar?['وقائية','عطل ميكانيكي','عطل كهربائي','عطل آخر']:['Preventive','Mechanical fault','Electrical fault','Other fault']
 const states={planned:t('مخططة','Planned'),active:t('قيد الصيانة','In service'),done:t('مكتملة','Completed'),cancelled:t('ملغاة','Cancelled')}
 const cash=n=>`<bdi dir="ltr">${n.toLocaleString('en-US',{maximumFractionDigits:2})}</bdi> ${t('ج.م','EGP')}`
 const safe=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const day=i=>p.dates[i].slice(8)+'/'+p.dates[i].slice(5,7)
 const clock=x=>String(Math.floor(x%1440/60)).padStart(2,'0')+':'+String(x%60).padStart(2,'0')
 const stamp=x=>`<bdi dir="ltr">${day(Math.floor(x/1440))} · ${clock(x)}</bdi>`
 const input=(key,when)=>`<label>${key==='from'?t('يوم البداية','Start day'):t('يوم العودة','Return day')}<select name="${key}Day">${p.dates.map((v,i)=>new Date(v+'T00:00Z').getUTCDay()===5?'':`<option value="${i}" ${i===Math.floor(when/1440)?'selected':''}>${day(i)}</option>`).join('')}</select></label>
 <label>${key==='from'?t('بداية التوقف','Unavailable from'):t('وقت العودة','Return time')}<input type="time" required min="08:00" max="16:00" name="${key}" value="${clock(when)}"></label>`
 const stampOf=(f,k)=>{
  const [hour,min]=f[k].value.split(':').map(Number)
  return Number(f[k+'Day'].value)*1440+hour*60+min
 }
 const box=document.createElement('dialog')
 box.className='pp-box mt-box'
 box.setAttribute('aria-labelledby','mt-title')
 document.body.append(box)
 const $=q=>box.querySelector(q)
 let source,events,data,rows,locked=false
 function impact(){
  const stock=d.stockAt()
  const unrestricted={...stock,outages:[]}
  let config,before,usingDefaults=false
  try{
   config=JSON.parse(localStorage.getItem(p.key))||p.defaults()
   before=p.schedule(config,unrestricted)
  }catch{
   config=p.defaults()
   before=p.schedule(config,unrestricted)
   usingDefaults=true
  }
  const after=p.schedule(config,{...stock,outages:data.outages})
  const end=r=>r?stamp(Math.floor(r.slots.at(-1)/8)*1440+540+r.slots.at(-1)%8*60):t('لا طاقة','No capacity')
  return `<h3>${t('أثر الصيانة والأعطال على الأوامر','Maintenance and fault impact')}</h3>
   ${usingDefaults?'<p>'+t('تعذرت قراءة إعدادات الجدولة المحفوظة. المقارنة مبنية على القيم الافتراضية.','Could not read saved schedule settings. The comparison uses default values.')+'</p>':''}
   <p data-mt-hours>${t('ساعات مستبعدة من الطاقة المتاحة','Available hours blocked')} · ${after.blockedHours}</p>
   ${before.rows.map(a=>{
    const b=after.rows.find(x=>x.id===a.id)
    return `<article data-mt-job="${a.id}" class="${!b||b.late?'pp-late':''}"><strong>${a.id}</strong> · ${t('التسليم','Due')} ${day(p.dates.indexOf(a.due))}
     <br>${t('الانتهاء دون التوقفات','Finish without stops')} · ${a.machine} · ${end(a)}
     <br>${t('بعد التوقفات','With stops')} · ${b?.machine||''} · ${end(b)}
     ${b?.late?`<br><b>${t('تأخير بالأيام','Days late')} ${b.late}</b>`:''}</article>`
   }).join('')||t('لا أوامر مجدولة.','No scheduled orders.')}
   <p>${t('يُستبعد كل جزء متأثر من الجدول بالساعة الكاملة مرة واحدة. العودة المتوقعة تُستخدم حتى تسجيل العودة الفعلية.','Each affected hourly slot is excluded once. Expected return applies until actual return is recorded.')}</p>`
 }
 function ticket(x){
  const {ref,status}=x
  return `<article data-mt-ref="${ref}" class="${status==='active'?'pp-late':''}"><b>${ref} · ${x.machine} · ${names[m.types.indexOf(x.type)]}</b>
   <br>${states[status]} · ${x.project?'SH-500':t('صيانة عامة','General maintenance')}
   <br>${stamp(x.start)} – ${stamp(x.end)}
   <p>${safe(x.note)}</p>
   ${status!=='cancelled'?'<p>'+t('محجوز','Held')+' '+(x.reserved||0)+' · '+t('صافي صرف المخزن','Net stock issues')+' '+cash((x.spareCents||0)/100)+' <bdi>'+(x.spareRefs||[]).join(', ')+'</bdi></p>':''}
   ${['active','planned'].includes(status)?'<a href="ledger-warehouse.html#sh500-stock">'+t('حجز وصرف قطع الغيار من المخزن','Reserve and issue spares in warehouse')+'</a>':''}
   ${status==='done'?`<b>${t('قطع غيار + خدمة','Parts + service')} · ${cash(x.parts)} + ${cash(x.service)} = ${cash(x.total)}</b>`:''}
   ${edit&&status==='planned'?`<button data-op="start">${t('بدء الصيانة','Start maintenance')}</button> <button data-op="cancel">${t('إلغاء الموعد','Cancel slot')}</button>`:''}
   ${edit&&status==='active'?`<form data-finish="${ref}"><fieldset><legend>${t('العودة الفعلية','Actual return')}</legend>${input('to',x.end)}
    <label>${t('قطع خارجية أو صافي الصرف بالجنيه','External parts or stock issues EGP')}<input name="parts" type="number" min="0" ${x.spareCents?'':'max="10000000"'} step="0.01" required value="${(x.spareCents||0)/100}" ${x.spareCents?'readonly':''}></label>
    <label>${t('خدمة خارجية بالجنيه','External service EGP')}<input name="fee" type="number" min="0" max="10000000" step="0.01" required value="0"></label>
   </fieldset><button type="submit">${t('إقفال وتسجيل التكلفة','Close and record cost')}</button></form>`:''}</article>`
 }
 function draw(note=''){
  box.innerHTML=`<header><h2 id="mt-title">${title}</h2><button data-exit aria-label="${t('إغلاق','Close')}">×</button></header><p role="status"></p>`
  $('[data-exit]').onclick=()=>box.close()
  $('[role=status]').textContent=note
  source=localStorage.getItem(m.key)
  events=JSON.parse(source??'[]')
  rows=execution.report(JSON.parse(localStorage.getItem(stockKey)??'[]'),JSON.parse(localStorage.getItem(execution.key)??'[]')).rows
  data=m.replay(events,rows)
  const now=d.costing(d.first,d.asOf),full=d.costing(d.first,p.dates.at(-1))
  box.insertAdjacentHTML('beforeend',`<p>${t('محاكاة محلية 15–28 ديسمبر 2026. تنبيه وقائي بعد كل 8 ساعات تشغيل مسجلة منذ آخر صيانة وقائية مكتملة أو بداية المحاكاة.','Local simulation, 15–28 Dec 2026. Preventive reminder after 8 logged running hours since last completed preventive service or simulation start.')}</p>
   ${data.meters.map(r=>`<article class="${r.due?'pp-late':''}"><b>${r.machine}</b> · ${r.minutes} ${t('دقيقة تشغيل','run min')} · ${r.due?t('حان موعد الوقائية','Service due'):r.remaining+' '+t('دقيقة متبقية','min left')}
   ${edit?`<br><button data-book="${r.machine}">${t('تسجيل عطل أو جدولة صيانة','Log fault or schedule service')}</button>`:''}</article>`).join('')}
   ${edit?`<form hidden data-create><fieldset><legend>${t('أمر صيانة','Maintenance order')}</legend>
   <label>${t('الماكينة','Machine')}<select name="machine">${p.machines.map(id=>`<option>${id}</option>`).join('')}</select></label>
   <label>${t('النوع','Type')}<select name="kind">${m.types.map((v,i)=>`<option value="${v}">${names[i]}</option>`).join('')}</select></label>
   ${input('from',480)}${input('to',600)}
   <label>${t('تحميل التكلفة','Charge to')}<select name="scope"><option value="general">${t('صيانة عامة','General')}</option><option value="project">SH-500</option></select></label>
   <label>${t('وصف العطل أو المهمة','Fault or task')}<input name="note" maxlength="120" required></label></fieldset>
   <button type="submit">${t('تسجيل الأمر','Create order')}</button></form>`:`<p>${t('إدارة الأوامر من شاشة المصنع.','Manage tickets from Production.')}</p>`}
   <h3>${t('تكلفة الصيانة على المشروع','Maintenance charged to project')} · SH-500</h3>
   <p>${t('حتى 15 ديسمبر','Through 15 Dec')} · ${cash(now.maintenanceTotal)}<br>${t('كل الفترات','All entries')} · <b data-mt-total>${cash(full.maintenanceTotal)}</b> · ${t('الربح بعدها','Profit after costs')} <b data-mt-profit>${cash(full.profit)}</b></p>
   <p>${t('يُحمّل المشروع بقطع الغيار والخدمة المخصصة له عند الإقفال فقط. أجر الانتظار من سجل التنفيذ ولا يُضاف هنا.','Only project parts and service are charged at close. Waiting wages remain in the execution log.')}</p>
   ${data.orders.slice().reverse().map(ticket).join('')}
   ${impact()}
   <h3>${t('الأعطال في سجل التنفيذ','Breakdowns from execution')}</h3>
   ${rows.filter(r=>r.reason==='breakdown').map(r=>`<p>${r.ref} · ${r.machine} · ${stamp(r.start)} – ${clock(r.end)} · ${t('أجر انتظار','Waiting wage')} ${cash(r.labour)}</p>`).join('')||t('لا أعطال مسجلة في التنفيذ.','No breakdown intervals logged.')}`)
  box.scrollTop=0
 }

 async function save(event){
  if(!edit||locked)return
  locked=true
  const commit=()=>{
   if(localStorage.getItem(m.key)!==source)throw Error('stale')
   const current=execution.report(JSON.parse(localStorage.getItem(stockKey)??'[]'),JSON.parse(localStorage.getItem(execution.key)??'[]'))
   const next=events.concat({...event,at:Date.now()})
   m.replay(next,current.rows)
   localStorage.setItem(m.key,JSON.stringify(next))
   window.dispatchEvent(new Event('execution-updated'))
  }
  try{
   if(navigator.locks)await navigator.locks.request(stockKey,commit)
   else commit()
   draw(t('تم الحفظ وإعادة الجدولة.','Saved and rescheduled.'))
  }catch(error){
   const errors={spareDate:t('تاريخ الإقفال يسبق صرف قطعة أو استلامها. غيّر تاريخ العودة الفعلية أو رد القطعة من المخزن.','Closure predates a spare issue or receipt. Change the actual return date or return the spare to stock.'),reserved:t('يوجد حجز معلّق. اصرف القطع أو فك الحجز من المخزن أولًا.','Issue or release reserved spares before closing or cancelling.'),stale:t('تغيّر السجل. أعد فتح الصيانة.','Log changed. Reopen maintenance.'),overlap:t('يوجد أمر صيانة متداخل.','Maintenance orders overlap.'),running:t('يوجد تشغيل فعلي مسجل في الفترة.','Recorded production conflicts with this period.'),time:t('راجع التواريخ والأوقات. يجب أن تلي العودة بداية التوقف.','Check dates and times. Return must follow the start.')}
   $('[role=status]').textContent=errors[error.message]||t('تعذر حفظ أمر الصيانة.','Could not save order.')
   box.scrollTop=0
  }finally{locked=false}
 }
 box.addEventListener('click',e=>{
  const {book,op}=e.target.dataset
  if(book){
   const form=$('[data-create]')
   form.hidden=false
   form.elements.machine.value=book
   form.scrollIntoView({block:'center'})
  }
  if(op)save({action:op,ref:e.target.closest('article').dataset.mtRef})
 })
 box.addEventListener('submit',e=>{
  e.preventDefault()
  const f=e.target.elements,ref=e.target.dataset.finish,end=stampOf(f,'to')
  if(ref){
   const parts=Number(f.parts.value),service=Number(f.fee.value)
   if(confirm(ref+' · '+(parts+service).toFixed(2)+' EGP · '+t('تأكيد الإقفال؟','Confirm closure?')))save({action:'finish',ref,end,parts,service,checkSpareDates:true})
  }else if(f.note.value.trim())save({action:'create',machine:f.machine.value,start:stampOf(f,'from'),end,type:f.kind.value,project:f.scope.value==='project',note:f.note.value.trim()})
  else f.note.focus()
 })
 try{draw()}catch{$('[role=status]').textContent=t('تعذرت قراءة بيانات الجدولة أو الصيانة.','Unable to read schedule or maintenance data.')}
 box.onclose=()=>box.remove()
 box.showModal()
}
