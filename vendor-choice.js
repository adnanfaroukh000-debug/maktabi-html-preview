// Compare equivalent quantities. Money in piastres; quote cash flows never post to the ledger.
const vendorChoice=(()=>{
 const d=typeof showroom==='undefined'?require('./showroom.js'):showroom
 const p=typeof productionPlan==='undefined'?require('./production-plan.js'):productionPlan
 const {normalizeId}=typeof spareStore==='undefined'?require('./spare-store.js'):spareStore
 function check(q,now){
  if(!q||typeof q.vendor!=='string'||!q.vendor.trim()||q.vendor.length>80||
    !Number.isInteger(q.price)||q.price<1||q.price>1e8||
    !Number.isInteger(q.advance)||q.advance<0||q.advance>100||
    !Number.isInteger(q.credit)||q.credit<0||q.credit>90||
    !p.dates.includes(q.delivery)||q.delivery<now)throw Error('quote')
 }
 function compare({now,need,qty,machine,offers,accounts,stock,config}){
  if(!p.dates.includes(now)||!p.dates.includes(need)||need<now||!Number.isInteger(qty)||qty<1||qty>10000||
     !Array.isArray(offers)||offers.length<2||offers.length>5||machine&&!p.machines.includes(machine))throw Error('request')
  offers.forEach(x=>check(x,now))
  const vendorIds=offers.map(offer=>normalizeId(offer.vendor))
  if(new Set(vendorIds).size!==offers.length)throw Error('duplicate')
  const end=offers.reduce((v,q)=>Math.max(v,d.days(now,q.delivery)+q.credit),Math.max(30,accounts.settings.days))
  const forecast=d.forecast(now,accounts.entries,{...accounts.settings,days:end})
  const start=p.dates.indexOf(now)*1440
  const outages=(stock.outages||[]).concat(p.machines.map(machine=>({machine,start:0,end:start})))
  const current=p.schedule(config,{...stock,outages})
  const results=offers.map((q,index)=>{
   const total=q.price*qty,upfront=Math.round(total*q.advance/100),remaining=total-upfront
   const due=remaining?d.shift(q.delivery,q.credit):now,late=Math.max(0,d.days(need,q.delivery))
   const impacts=[]
   if(machine&&late){
    const stop={machine,start:p.dates.indexOf(need)*1440,end:p.dates.indexOf(q.delivery)*1440}
    const scenario=p.schedule(config,{...stock,outages:outages.concat(stop)})
    for(const job of current.rows){
     const after=scenario.rows.find(x=>x.id===job.id)
     const from=job.slots.at(-1),to=after?.slots.at(-1)??null
     if(to===null||to>from)impacts.push({id:job.id,from,to,delay:after?Math.max(0,after.late-job.late):null})
    }
   }
   let low=Infinity,without=Infinity,risk=null
   for(const day of forecast.days){
    const paid=upfront+(day.date>=due?remaining:0)
    const balance=day.before-paid
    if(balance<forecast.reserve&&!risk)risk=day.date
    low=Math.min(low,balance)
    without=Math.min(without,day.without-paid)
   }
   const gap=Math.max(0,forecast.reserve-low)
   const blocked=impacts.filter(x=>x.to===null).length
   const delay=impacts.reduce((n,x)=>n+(x.delay||0),0)
   const score=[Number(gap>0),gap,Number(without<forecast.reserve),blocked,delay,late,impacts.length,total,upfront,-d.days(now,due),d.days(now,q.delivery)]
   return {...q,index,total,upfront,remaining,due,late,impacts,low,without,risk,gap,score}
  })
  const rank=(a,b)=>{
   const i=a.score.findIndex((v,k)=>v!==b.score[k])
   return i<0?0:a.score[i]-b.score[i]
  }
  results.sort(rank)
  return {results,opening:forecast.opening,reserve:forecast.reserve,last:forecast.days.at(-1).date,
   baseLow:forecast.low,tie:rank(results[0],results[1])===0,cheapest:Math.min(...results.map(r=>r.total))}
 }
 return {compare,check}
})()
if(typeof module!=='undefined')module.exports=vendorChoice
if(typeof window!=='undefined'&&showroom.pilot){
 const d=showroom,p=productionPlan,ar=document.documentElement.lang==='ar',t=(a,b)=>ar?a:b
 const cash=n=>`<bdi dir="ltr">${(n/100).toLocaleString('en-US',{maximumFractionDigits:2})}</bdi> ${t('ج.م','EGP')}`
 const safe=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
 const launch=document.querySelector('#supplier-choice')
 const snapshot=()=>JSON.stringify([maintenance.key,execution.key,p.key,d.storageKey('maktabi.sh500.offcuts.v1')].map(k=>localStorage.getItem(k)))
 window.vendorSnapshot=snapshot
 const demo=JSON.parse(launch.dataset.example)
 window.openVendorChoice=(req,item,choose)=>{
  const box=document.createElement('dialog')
  box.className='pp-box spare-box vc-box'
  box.setAttribute('aria-labelledby','vc-title')
  document.body.append(box)
  const $=s=>box.querySelector(s)
  box.innerHTML=`<header><h2 id="vc-title">${t('اختيار المورد','Supplier selection')} · <bdi>${req?.id||'PR-DEMO-104'}</bdi></h2><button data-exit aria-label="${t('إغلاق','Close')}">×</button></header><p role="status"></p>`
  $('[data-exit]').onclick=()=>box.close()
  box.onclose=()=>box.remove()
  box.showModal()
  let source,now,service,config
  try{
   source=snapshot()
   const raw=JSON.parse(source).map(s=>JSON.parse(s??'null'))
   const times=execution.report(raw[3]||[],raw[1]||[]).rows
   service=maintenance.replay(raw[0]||[],times)
   d.loadJournal(raw[3]||[],times,service)
   now=d.latest()
   config=raw[2]||p.defaults()
  }catch{$('[role=status]').textContent=t('تعذرت قراءة بيانات المقارنة.','Could not read comparison data.');return}
  const qty=req?req.qty:demo.required-demo.reserved
  const defaultNeed=req?p.dates[Math.min(13,p.dates.indexOf(now)+2)]:demo.need
  const dateInput=(k,v)=>`<input type="date" required name="${k}" min="${now}" max="${p.dates.at(-1)}" value="${v}">`
  box.insertAdjacentHTML('beforeend',`<p>${req?(ar?item.ar:item.en):t('تجربة مستقلة على عرضي الألواح الأصليين باستخدام سيولة المعرض الحالية. لا تغيّر أمر الشراء السابق.','Independent simulation of the original board quotes using current showroom liquidity. The original order is unchanged.')} · ${t('الكمية','Qty')} ${qty} · ${t('قبل الضريبة','Before tax')}</p>
   <form class="vc-form"><label>${t('موعد الاحتياج','Needed by')}${dateInput('need',defaultNeed)}</label>
   <label>${t('الماكينة عند تأخر الخامة','Machine if supply is late')}<select name="machine"><option value="">${t('دون توقف مفترض','No assumed stop')}</option>${p.machines.map(id=>`<option ${item?.machine===id?'selected':''}>${id}</option>`).join('')}</select></label>
   <div data-offers></div><button type="button" data-add>${t('إضافة عرض','Add quote')}</button><button type="submit">${t('مقارنة العروض','Compare quotes')}</button></form>
   <section tabindex="-1" data-results></section>`)
  const form=$('form'),list=$('[data-offers]'),output=$('[data-results]'),notice=$('[role=status]')
  const reset=()=>{output.replaceChildren();notice.textContent=''}
  const revise=()=>{
   reset()
   $('[data-add]').disabled=list.children.length>=5
   Array.from(list.children).forEach((el,i)=>{
    el.querySelector('legend').textContent=t('العرض ','Quote ')+(i+1)
    el.querySelector('button').hidden=list.children.length<=2
   })
  }
  function add(q){
   const n=list.children.length
   if(n>=5)return
   const part=document.createElement('fieldset')
   const vendor=q?document.querySelectorAll('#offer-comparison tbody tr')[n].cells[1].textContent.trim():''
   part.innerHTML=`<legend></legend>
    <label>${t('المورد','Supplier')}<input required name="vendor" dir="auto" maxlength="80" value="${safe(vendor)}"></label>
    <label>${t('سعر الوحدة بالجنيه','Unit price EGP')}<input required name="price" type="number" min="0.01" max="1000000" step="0.01" value="${q?.price??''}"></label>
    <label>${t('التوريد','Delivery')}${dateInput('delivery',q?.date||now)}</label>
    <label>${t('المقدم اليوم %','Advance today %')}<input required name="advance" type="number" min="0" max="100" value="0"></label>
    <label>${t('أيام السداد بعد التوريد','Days after delivery')}<input required name="credit" type="number" min="0" max="90" value="${q?.credit||0}"></label>
    <button type="button">${t('حذف العرض','Remove quote')}</button>`
   part.querySelector('button').onclick=()=>{part.remove();revise()}
   list.append(part)
   revise()
  }
  form.oninput=reset
  $('[data-add]').onclick=()=>add()
  add(req?null:demo.quotes[0]);add(req?null:demo.quotes[1])
  const finish=n=>n===null?t('خارج الجدول','Outside schedule'):`<bdi dir="ltr">${p.dates[Math.floor(n/8)]} · ${String(9+n%8).padStart(2,'0')}:00</bdi>`
  const stale=()=>{
   if(snapshot()===source)return false
   reset()
   notice.textContent=t('تغيّرت البيانات. أعد فتح المقارنة.','Inputs changed. Reopen comparison.')
   box.scrollTop=0
   return true
  }
  function calculate(scroll){
   if(stale())return
   const need=form.elements.need.value,machine=form.elements.machine.value
   const offers=Array.from(list.children,part=>{
    const f=part.elements
    return {vendor:f.vendor.value.trim(),price:Math.round(Number(f.price.value)*100),advance:+f.advance.value,credit:+f.credit.value,delivery:f.delivery.value}
   })
   let report
   try{report=vendorChoice.compare({now,need,machine,offers,qty,config,accounts:service.spares.accounts,stock:d.stockAt()})}
   catch(error){
    reset()
    notice.textContent=error.message==='duplicate'?t('أدخل موردًا مختلفًا لكل عرض.','Enter a different supplier for each quote.'):t('راجع الأسعار والتواريخ وبيانات الجدولة.','Check prices, dates and schedule inputs.')
    box.scrollTop=0
    return
   }
   const {results,baseLow,reserve,last,cheapest,tie}=report
   const top=results[0],second=results[1]
   const reasons=ar?['حماية الاحتياطي','أقل نقص في السيولة','أقل اعتماد على التحصيل المتوقع','تجنب خروج أمر من الجدول','تقليل تأخر التسليم','الالتزام بموعد التوريد','تقليل الأوامر المتأثرة','أقل إجمالي','أقل مقدم','أجل سداد أطول','توريد أبكر']:['Preserve reserve','Smaller cash shortfall','Less reliant on collection','Avoid unscheduled orders','Reduce missed deadlines','Meet supply date','Fewer disrupted orders','Lowest total','Lower advance','Later payment','Earlier delivery']
   const reason=reasons[top.score.findIndex((v,k)=>v!==second.score[k])]
   const head=top.gap?t('لا عرض يحافظ على الاحتياطي. تفاوض قبل الشراء.','No offer protects the reserve. Renegotiate first.'):top.late?t('التوريد متأخر. راجع الجدول قبل الاختيار.','Late delivery. Review the schedule first.'):tie?t('تعادل أفضل عرضين. راجع الجودة قبل الاختيار.','Top offers tied. Review quality before choosing.'):t('المورد المقترح','Suggested supplier')+' · <bdi dir="auto">'+safe(top.vendor)+'</bdi>'
   output.innerHTML=`<article data-winner class="${top.gap||top.late?'pp-late':''}"><strong>${head}</strong>
    ${reason?`<p>${t('العامل الفاصل عن العرض التالي','Deciding factor vs runner-up')} · ${reason}</p>`:''}
    <div>${t('الفرق عن الأرخص','Premium vs cheapest')} · ${cash(top.total-cheapest)}</div>
    <button type="button" data-edit>${t('تعديل العروض','Edit quotes')}</button></article>
    <p>${t('السيولة أولًا، ثم أثر التعطل والتوريد، ثم التكلفة وشروط السداد. المقارنة تفترض جودة متكافئة، وتوقف الماكينة المحددة فقط من الاحتياج حتى التوريد.','Liquidity first, then production and delivery, then cost and terms. Assumes equivalent quality and stops only the selected machine from need date to delivery.')}</p>
    <p><bdi>${now} – ${last}</bdi> · ${t('أدنى رصيد قبل الشراء','Baseline low')} ${cash(baseLow)} · ${t('الاحتياطي','Reserve')} ${cash(reserve)}</p>
    ${results.map((q,i)=>`<article data-result="${q.index}" class="${q.gap||q.late?'pp-late':''}"><strong>${i+1}. <bdi dir="auto">${safe(q.vendor)}</bdi> · ${cash(q.total)}</strong>
     <p>${qty} × ${cash(q.price)} · <bdi>${q.delivery}</bdi> · ${q.late?t('أيام التأخير ','Days late ')+q.late:t('في الموعد','On time')}</p>
     <div>${t('المقدم','Advance')} ${cash(q.upfront)} · ${t('الباقي','Balance')} ${cash(q.remaining)} <bdi>${q.remaining?q.due:''}</bdi></div>
     <div>${t('أدنى سيولة','Lowest cash')} ${cash(q.low)} · ${t('دون التحصيل المتوقع','Without collection')} ${cash(q.without)}</div>
     ${q.risk?`<b>${t('أول انخفاض دون الاحتياطي','First reserve breach')} <bdi>${q.risk}</bdi> · ${t('أقصى نقص','Peak shortfall')} ${cash(q.gap)}</b>`:q.without<reserve?t('يعتمد على التحصيل المتوقع.','Depends on expected collection.'):''}
     ${q.impacts.map(j=>`<p data-affected>${j.id} · ${t('قبل','Before')} ${finish(j.from)}<br>${t('بعد','After')} ${finish(j.to)} · ${j.delay===null?t('لا طاقة كافية','Insufficient capacity'):t('تأخير إضافي بالأيام ','Additional days late ')+j.delay}</p>`).join('')||`<p>${machine?t('لم يتغير انتهاء أمر مجدول.','No scheduled finish changed.'):t('لم تُحدد ماكينة للمحاكاة.','No machine selected.')}</p>`}
     ${req?`<button data-pick="${q.index}">${t('نقل العرض إلى نموذج الشراء','Use in purchase form')}</button>`:''}</article>`).join('')}`
   $('[data-edit]').onclick=()=>{form.elements.need.focus({preventScroll:true});box.scrollTop=0}
   output.querySelectorAll('[data-pick]').forEach(btn=>btn.onclick=()=>{
    if(stale())return
    const offer=offers[Number(btn.dataset.pick)]
    choose({...offer,need},source)
    box.close()
   })
   if(scroll){output.focus({preventScroll:true});box.scrollTop=output.offsetTop-$('header').offsetHeight}
  }
  form.onsubmit=e=>{e.preventDefault();calculate(true)}
  if(!req){
   if(form.checkValidity())calculate(true)
   else notice.textContent=t('انتهت تواريخ المثال. حدّث المواعيد بعد تاريخ آخر حركة.','Sample dates have passed. Update the dates to match the latest posting.')
  }
 }
 launch.onclick=()=>window.openVendorChoice()
}
