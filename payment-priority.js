// Recommendations only. All values are piastres, with no credit for uncollected receipts.
const paymentPriority=(()=>{
 const p=typeof productionPlan==='undefined'?require('./production-plan.js'):productionPlan
 function build(r,f,service,stock,config=p.defaults()){
  const s=service.spares,accounts=s.accounts
  const horizon=r.days.at(-1).date,extra=r.days.reduce((n,row)=>n+row.extra,0)
  const budget=Math.max(0,r.opening-r.reserve-extra)
  let left=budget,bank=Math.round(f.bank.value*100),cash=Math.round(f.cash.value*100)
  const first=p.dates.indexOf(r.end)
  const blocked=first>0?p.machines.map(machine=>({machine,start:0,end:first*1440})):[]
  const base={...stock,outages:[...(stock.outages||[]),...blocked]}
  const current=p.schedule(config,base)
  const finish=row=>row.slots.at(-1)
  const rows=r.pending.map(b=>{
   const bill=b.ref==='SUP-01'?accounts.original:accounts.bills.find(x=>x.id===b.ref)
   const item=s.items.find(i=>i.requests.some(q=>q.po===bill.po))
   const order=item?.requests.find(q=>q.po===bill.po)
   const incoming=order&&!order.cancelled?order.qty-order.received:0
   const balance=item?s.balance(item):null
   const term=bill.condition
   const needed=term&&(!item||incoming)?Math.max(0,term.threshold-bill.paid):0
   const impacts=[]
   let truncated=false
   if(needed&&term.machine){
    const start=Math.max(first,p.dates.indexOf(term.need))
    truncated=start+term.delay>p.dates.length
    const outage={machine:term.machine,start:start*1440,end:(start+term.delay)*1440}
    const alt=p.schedule(config,{...base,outages:base.outages.concat(outage)})
    for(const job of current.rows){
     const revised=alt.rows.find(x=>x.id===job.id)
     if(!revised||finish(revised)>finish(job))impacts.push({id:job.id,old:finish(job),next:revised?finish(revised):null,late:revised?Math.max(0,revised.late-job.late):null})
    }
   }
   const protect=needed&&term.need<=horizon?needed:0
   const urgency=protect?(impacts.some(x=>x.late===null||x.late>0)?3:impacts.length?2:1):0
   return {...b,bill,item,incoming,balance,needed,protect,impacts,truncated,urgency,
    target:b.due<=horizon?b.amount:protect,allocated:0,bank:0,cash:0}
  })
  const byDue=(a,b)=>a.due.localeCompare(b.due)||Number(!!(b.incoming&&b.balance.low))-Number(!!(a.incoming&&a.balance.low))||a.ref.localeCompare(b.ref)
  rows.sort((a,b)=>b.urgency-a.urgency||(a.urgency?a.bill.condition.need.localeCompare(b.bill.condition.need):0)||byDue(a,b))
  function allocate(row,n){
   const take=Math.min(left,n)
   const fromBank=take<=bank||take>cash?Math.min(take,bank):0
   row.bank+=fromBank
   row.cash+=take-fromBank
   row.allocated+=take
   left-=take
   bank-=fromBank
   cash-=take-fromBank
  }
  // Protect complete release thresholds first, then allocate remaining debt by due date.
  for(const row of rows)if(row.protect&&row.protect<=left)allocate(row,row.protect)
  for(const row of [...rows].sort(byDue)){
   if(row.protect>row.allocated)continue
   allocate(row,row.target-row.allocated)
  }
  const unfunded=rows.reduce((n,x)=>n+x.target-x.allocated,0)
  return {rows,budget,free:left,allocated:budget-left,unfunded,extra,horizon}
 }
 return {build}
})()
if(typeof module!=='undefined')module.exports=paymentPriority
if(typeof window!=='undefined')window.renderPriority=(proposal,r,entry,treasury)=>{
 const t=(a,b)=>document.documentElement.lang==='ar'?a:b
 const cash=n=>`<bdi dir="ltr">${(n/100).toLocaleString('en-US',{maximumFractionDigits:2})}</bdi> ${t('ج.م','EGP')}`
 const safe=v=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const {dates,machines}=productionPlan
 const finish=n=>n===null?t('خارج الجدول','Outside schedule'):`<bdi dir="ltr">${dates[Math.floor(n/8)]} · ${String(9+n%8).padStart(2,'0')}:00</bdi>`
 const card=(x,i)=>{
  const {bill,allocated,needed,protect,impacts,balance,item}=x
  const term=bill.condition,open=!item||x.incoming
  const options=item?.machine?[item.machine]:machines
  const deadline=showroom.days(r.end,x.due)
  const urgency=deadline<0?t('أيام التأخير ','Days overdue ')+(-deadline):!deadline?t('مستحق اليوم','Due today'):t('أيام للاستحقاق ','Days to due date ')+deadline
  const reason=protect?t('شرط توريد','Supply condition')+' · '+urgency:x.target?urgency:t('بعد فترة الخطة','Beyond horizon')
  const covered=protect&&allocated>=protect
  return `<article data-ranked="${x.ref}" class="${x.target>allocated?'pp-late':''}">
   <strong>${i+1}. <bdi dir="auto">${bill.vendor?safe(bill.vendor):t('مورد الخامات','Material supplier')}</bdi> · <bdi>${x.ref} · ${bill.po}</bdi></strong>
   <p>${t('المتبقي','Outstanding')} ${cash(x.amount)} · <bdi>${x.due}</bdi> · ${reason}</p>
   ${balance?`<div><bdi>${item.id}</bdi> · ${t('متاح','Available')} ${balance.available} · ${t('متبقٍ للتوريد','Pending delivery')} ${x.incoming} ${balance.low?t('· مخزون منخفض','· Low stock'):''}</div>`:''}
   <b data-allocation>${t('المقترح','Suggested')} ${cash(allocated)}</b>
   ${allocated?`<div>${t('البنك','Bank')} ${cash(x.bank)} · ${t('الخزنة','Cash')} ${cash(x.cash)}</div>`:''}
   ${needed?`<div>${t('الحد المطلوب لاستمرار التوريد','Supply release minimum')} ${cash(needed)} · <bdi>${term.need}</bdi> · ${term.delay} ${t('يوم توقف مفترض','simulated days stopped')}</div>`:''}
   ${protect?`<p>${covered?t('المقترح يغطي شرط التوريد.','Suggested amount covers release.'):t('لم نخصص دفعة جزئية لأنها لا تضمن استمرار التوريد. تفاوض على الحد المطلوب أو راجع موردًا بديلًا.','A partial allocation would not secure release. Negotiate the minimum or check another supplier.')}</p>`:''}
   ${needed&&term.machine?`<div data-impact>${t('إذا توقف التشغيل','If stopped')} · <bdi>${term.machine}</bdi><br>
    ${impacts.map(j=>`<bdi>${j.id}</bdi><br>${t('قبل التوقف','Before stop')} ${finish(j.old)}<br>${t('بعد التوقف','After stop')} ${finish(j.next)}<br> ${j.late===null?t('تعذّر حساب التأخير خارج فترة الجدولة','Delay unknown beyond the schedule'):j.late?t('تأخير إضافي بالأيام ','Additional late days ')+j.late:''}`).join('<br>')||t('لا يتغير موعد إنهاء أمر مجدول داخل الفترة.','No scheduled finish changes in this window.')}
    ${x.truncated?t('المحاكاة محدودة حتى 28 ديسمبر.','Simulation ends on 28 December.'):''}</div>`:''}
   ${x.target>allocated?`<p>${t('غير مغطى في الخطة','Unfunded in plan')} ${cash(x.target-allocated)} · ${t('راجع موعد التحصيل أو تفاوض على التأجيل.','Confirm collection or negotiate deferral.')}</p>`:''}
   ${open?`<details><summary>${t('محاكاة شرط التوريد','Simulate supply terms')}</summary>
    <p>${t('أدخل دفعة إضافية يشترطها المورد، أو صفرًا لإزالة الشرط. التوقف المفترض لا يغيّر الجدول الفعلي.','Enter the additional payment needed for release, or zero to clear. The simulated outage does not change production records.')}</p>
    <form data-flow="priority" data-ref="${x.ref}">
     <label>${t('الدفعة المطلوبة بالجنيه','Payment required EGP')}<input type="number" name="threshold" min="0" max="${x.amount/100}" step="0.01" required value="${needed/100}"></label>
     <label>${t('موعد الاحتياج','Need date')}<input type="date" name="need" min="${r.end}" max="${dates.at(-1)}" required value="${term?.need>=r.end?term.need:r.end}"></label>
     <label>${t('الماكينة المتأثرة','Affected machine')}<select name="machine"><option value="">${t('توريد فقط','Supply only')}</option>${options.map(id=>`<option ${term?.machine===id?'selected':''}>${id}</option>`).join('')}</select></label>
     <label>${t('أيام التوقف','Days stopped')}<input name="delay" type="number" min="1" max="14" required value="${term?.delay||1}"></label>
     <button>${t('إعادة ترتيب الأولويات','Recalculate priorities')}</button>
    </form></details>`:t('لا توجد كمية معلقة لهذا الأمر.','No remaining delivery on this order.')}
   ${treasury?`<details open class="priority-payment"><summary>${t('مراجعة وتسجيل السداد','Review and post payment')}</summary>
     ${entry('pay',x.ref,x.amount,r,x)}
    </details>`:`<a href="treasury.html#payment-priority">${t('مراجعة السداد بالخزنة','Review in Treasury')}</a>`}
  </article>`
 }
 return `<section data-priority tabindex="-1">
  <h3>${t('أولويات سداد الموردين','Supplier payment priorities')} · ${cash(r.pending.reduce((s,x)=>s+x.amount,0))}</h3>
  <p>${t('حتى','Through')} <bdi>${proposal.horizon}</bdi> · ${t('السيولة الفعلية','Actual funds')} ${cash(r.opening)} − ${t('الاحتياطي','Reserve')} ${cash(r.reserve)} − ${t('المصروف الإضافي','Other outflow')} ${cash(proposal.extra)}</p>
  <div class="pp-counts">${[[t('متاح للسداد','Available'),proposal.budget],[t('مقترح','Suggested'),proposal.allocated],[t('غير مغطى','Unfunded'),proposal.unfunded]].map(([k,n],i)=>`<div><strong data-budget="${i}">${cash(n)}</strong>${k}</div>`).join('')}</div>
  <p>${t('نغطي دفعات استمرار التوريد كاملة حسب أثر التعطل ثم موعد الاحتياج، ونوزع الباقي حسب الاستحقاق. لا نعتمد على تحصيل متوقع. الترتيب استرشادي ولا يحجز أموالًا.','Cover release minimums by production impact and need date, then earliest dues. Expected collections are excluded. Suggestions do not reserve money.')}</p>
  ${proposal.rows.map(card).join('')||t('لا فواتير مفتوحة.','No open invoices.')}
 </section>`
}
