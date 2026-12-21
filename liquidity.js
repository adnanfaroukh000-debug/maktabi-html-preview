;(()=>{
 if(!showroom.pilot)return
 const ar=document.documentElement.lang==='ar',t=(a,b)=>ar?a:b,d=showroom
 const {key}=maintenance,lock=d.storageKey('maktabi.sh500.offcuts.v1')
 const page=showroom.pageFile(location.pathname)
 const treasury=['treasury.html','ledger-treasury.html'].includes(page)
 const collector=page==='ledger-customers.html'||treasury
 const title=t('التحصيل والسيولة','Collections and liquidity')
 const cash=n=>`<bdi dir="ltr">${(n/100).toLocaleString('en-US',{maximumFractionDigits:2})}</bdi> ${t('ج.م','EGP')}`
 const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const date=(name,v,min,max)=>`<input name="${name}" type="date" required value="${v}" min="${min}" max="${max}">`
 const money=(name,v,max=1e11,min=0)=>`<input type="number" required name="${name}" step="0.01" value="${min&&v===0?'':v/100}" min="${min/100}" max="${max/100}">`
 const account=m=>m==='cash'?t('الخزنة','Cash'):t('البنك','Bank')
 const amount=(f,k)=>Math.round(Number(f[k].value)*100)
 const nav=`<nav class="spares-links"><a href="ledger-customers.html#liquidity">${t('العملاء','Customers')}</a><a href="treasury.html#liquidity">${t('الخزنة','Treasury')}</a><a href="ledger-suppliers.html#spare-accounts">${t('فواتير قطع الغيار','Spare parts bills')}</a><a href="owner-dashboard.html#owner-kpis">${t('المالك','Owner')}</a></nav>`
 const panel=document.createElement('article')
 panel.id='liquidity'
 panel.innerHTML=`<h2>${title} · SH-500</h2><p></p><button type="button">${t('فتح توقعات السيولة','View cash forecast')}</button>`
 const anchor=document.querySelector('#spare-accounts')
 if(anchor)anchor.before(panel)
 else document.querySelector('main').prepend(panel)
 const shortcut=document.createElement('a')
 shortcut.href='#payment-priority'
 shortcut.id='payment-priority'
 shortcut.textContent=t('أولويات سداد الموردين','Supplier payment priorities')
 panel.append(shortcut)
 function load(){
  const raw=localStorage.getItem(key)
  const log=JSON.parse(raw??'[]')
  const service=maintenance.replay(log)
  const times=execution.report(JSON.parse(localStorage.getItem(lock)??'[]'),JSON.parse(localStorage.getItem(execution.key)??'[]')).rows
  d.loadJournal(JSON.parse(localStorage.getItem(lock)??'[]'),times,service)
  return {raw,log,service,...service.spares.accounts}
 }
 function warning(r){
  const gap=r.firstGap,risk=r.firstRisk
  const reserve=risk&&r.reserve?t('أقل من الاحتياطي في','Below reserve on')+' <bdi>'+risk.date+'</bdi> · '+cash(r.reserve-risk.before)+' · ':''
  if(!gap&&r.delayedGap)return reserve+t('إذا تأخر التحصيل، يظهر عجز في ','If collection slips, a shortfall starts on ')+'<bdi>'+r.delayedGap.date+'</bdi> · '+cash(-r.delayedGap.without)
  return reserve+(gap?t('أول عجز في','First shortfall on')+' <bdi>'+gap.date+'</bdi> · '+cash(-gap.before):t('لا عجز متوقع خلال الفترة','No forecast shortfall in this period'))
 }
 function update(){
  try{
   load()
   const r=d.forecast()
   panel.querySelector('p').innerHTML=`<b>${warning(r)}</b><br>${t('السيولة الفعلية','Actual liquidity')} ${cash(r.opening)} · ${t('المتبقي على العميل','Receivable')} ${cash(r.ar)}`
  }catch{panel.querySelector('p').textContent=t('تعذرت قراءة الحركات المحلية.','Local journal unavailable.')}
 }
 function open(prioritize=false){
  const box=document.createElement('dialog')
  box.className='pp-box spare-box flow-box'
  box.setAttribute('aria-labelledby','flow-title')
  document.body.append(box)
  const $=s=>box.querySelector(s)
  let state,locked=false
  const notice=msg=>{$('[role=status]').textContent=msg;box.scrollTop=0}
  function projection(r){
   const rows=r.days.filter(x=>x.payment||x.income)
   const points=[[t('الرصيد الفعلي','Actual funds'),r.opening],[t('أدنى رصيد','Lowest balance'),r.low],[t('نهاية الفترة','Closing balance'),r.closing]]
   return `<article data-warning class="${r.firstRisk||r.firstGap||r.delayedGap?'pp-late':''}"><strong>${warning(r)}</strong>
    ${r.firstGap?`<p>${t('قبل هذا الموعد راجع تحصيل العميل أو اتفق مع المورد على تأجيل دفعة. أكبر عجز','Before this date confirm collection or negotiate a later payment. Peak gap')} ${cash(-r.low)}</p>`:''}
    ${r.missed?t('فات موعد التحصيل المتوقع. حدد موعدًا جديدًا لإدراجه.','Collection date missed. Reschedule to include it.'):''}</article>
    <div class="pp-counts">${points.map(([k,v],i)=>`<div><strong data-flow-total="${i}">${cash(v)}</strong>${k}</div>`).join('')}</div>
    <p>${t('الرصيد الختامي إذا لم يصل التحصيل','Closing balance without collection')} <b data-without>${cash(r.without)}</b> · ${t('الاحتياطي المطلوب','Reserve')} ${cash(r.reserve)}</p>
    <p><bdi>${r.end} – ${r.days.at(-1).date}</bdi> · ${t('نفترض سداد المتأخر اليوم، والمدفوعات قبل التحصيل في اليوم نفسه. الأرصدة تجمع الخزنة والبنك. التوقعات لا تحرّك الحسابات.','Overdue bills are due now. Payments precede same-day receipts. Cash and bank are combined. Forecasts do not post transactions.')}</p>
    <details open><summary>${t('أيام الحركة ومصادرها','Cash movements and sources')}</summary>
    ${rows.map(x=>`<article data-flow-day="${x.date}" class="${x.before<r.reserve?'pp-late':''}"><strong><bdi>${x.date}</bdi></strong> · ${t('بداية اليوم','Opening')} ${cash(x.opening)}
      ${x.due.map(b=>`<div><bdi>${b.ref} · ${b.due}</bdi> · ${t('سداد','Pay')} ${cash(b.amount)}</div>`).join('')}
      ${x.extra?`<div>${t('مصروف افتراضي إضافي','Additional simulated outflow')} · ${cash(x.extra)}</div>`:''}
      ${x.income?`<div>INV-02 · ${t('تحصيل متوقع','Expected receipt')} ${cash(x.income)}</div>`:''}
      <b>${t('نهاية اليوم','Closing')} ${cash(x.close)}</b></article>`).join('')||t('لا توجد حركات متوقعة.','No expected movements.')}</details>`
  }
  function settings(r){
   const v=state.settings,max=d.shift(r.end,30)
   return `<details><summary>${t('تعديل توقع التحصيل والاحتياطي','Edit forecast and reserve')}</summary>
    <form data-flow="forecast">
    <label>${t('الأيام المقبلة','Days ahead')}<select name="days">${[7,14,30].map(n=>`<option ${v.days===n?'selected':''}>${n}</option>`).join('')}</select></label>
    <label>${t('حد الاحتياطي','Reserve floor')}${money('reserve',v.reserve)}</label>
    <label>${t('المتوقع من العميل','Expected collection')}${money('expected',r.expected,r.ar)}</label>
    <label>${t('موعد التحصيل','Collection date')}${date('promise',v.promise>=r.end?v.promise:d.shift(r.end,1),r.end,max)}</label>
    <label>${t('مصروف افتراضي إضافي','Other simulated outflow')}${money('extra',v.outDate>=r.end?v.extra:0)}</label>
    <label>${t('موعد المصروف','Outflow date')}${date('outDate',v.outDate>=r.end?v.outDate:r.end,r.end,max)}</label>
    <button>${t('حفظ التوقع المحلي','Save local forecast')}</button></form>
    <p>${t('أدخل المبالغ بالجنيه. اترك المبلغ صفرًا لاستبعاده. لا تضف فاتورة مورد محسوبة بالفعل.','Amounts in EGP. Use zero to exclude a movement. Do not enter supplier bills already included.')}</p></details>`
  }
  function entry(op,ref,max,r,suggestion){
   const pay=op==='pay'
   const funding=state.entries.filter(x=>x.customer&&x.amount>0&&!x.reversed&&state.free(x)>0)
   return `<form data-flow="${op}" data-ref="${ref}">
    <label>${t('مرجع السند','Voucher ref.')}<input required name="code" dir="auto" maxlength="50"></label>
    <label>${t('المبلغ بالجنيه','Amount EGP')}${money('amount',suggestion?(suggestion.bank||suggestion.cash||0):max,max,1)}</label>
    <label>${t('الحساب','Account')}<select name="method"><option value="bank">${account('bank')}</option><option value="cash" ${suggestion?.cash&&!suggestion.bank?'selected':''}>${account('cash')}</option></select></label>
    <label>${t('تاريخ الحركة','Posting date')}${date('date',r.end,r.end,d.shift(d.asOf,13))}</label>
    ${pay?`<label>${t('ربط بتحصيل','Link receipt')}<select name="funding"><option value="">${t('الرصيد العام','General funds')}</option>${funding.map(x=>`<option value="${x.id}">${x.id} · ${account(x.method)} · ${state.free(x)/100}</option>`).join('')}</select></label>`:''}
    <button>${pay?t('سداد المورد','Pay supplier'):t('تسجيل التحصيل','Record receipt')}</button></form>`
  }

  function voucherLabel(entry){
   if(entry.original)return entry.customer?t('عكس تحصيل','Receipt reversal'):t('عكس سداد','Payment reversal')
   return entry.customer?t('تحصيل','Receipt'):t('سداد','Payment')
  }
  let proposal
  function draw(msg='',focusReceiptStatus=false){
   box.innerHTML=`<header><h2 id="flow-title">${title} · SH-500</h2><button type="button" data-exit aria-label="${t('إغلاق','Close')}">×</button></header><p role="status" tabindex="-1"></p>`
   $('[data-exit]').onclick=()=>box.close()
   state=load()
   const r=d.forecast(),f=d.finance(d.first,r.end)
   const config=JSON.parse(localStorage.getItem(productionPlan.key))||productionPlan.defaults()
   proposal=paymentPriority.build(r,f,state.service,d.stockAt(),config)
   const tracked=state.entries.filter(x=>x.kind!=='bill')
   box.insertAdjacentHTML('beforeend',`${nav}
    <p>${t('محاكاة محلية بالجنيه. لا تحويلات حقيقية.','Local simulation in EGP. No funds are transferred.')} · ${account('cash')} ${cash(Math.round(f.cash.value*100))} · ${account('bank')} ${cash(Math.round(f.bank.value*100))}</p>
    ${settings(r)}
    ${projection(r)}
    <h3>INV-02 · ${t('متبقي العميل','Customer balance')} <b data-flow-ar>${cash(r.ar)}</b></h3>
    ${collector&&r.ar?entry('collect','INV-02',r.ar,r):''}
    ${renderPriority(proposal,r,entry,treasury)}
    <h3>${t('سندات المتابعة','Follow-up vouchers')}</h3>
    ${tracked.slice().reverse().map(x=>`<article data-flow-id="${x.id}"><bdi>${x.date} · ${x.id} · ${safe(x.code||x.original)}</bdi>
     <div>${voucherLabel(x)} · ${x.bill||'INV-02'} · ${account(x.method||(x.kind==='supplier'?'bank':'cash'))} · ${cash(x.amount)}</div>
     ${x.funding?`<p>${t('من التحصيل','From receipt')} · ${x.funding}</p>`:''}
     ${x.customer&&x.code&&!x.reversed?`<p>${t('غير مخصص','Unallocated')} · ${cash(state.free(x))}</p>`:''}
     ${x.reversed?`<bdi>${x.reversed}</bdi>`:x.code&&(x.customer?collector:treasury)?`<form data-flow="${x.customer?'refund':'reverse'}" data-ref="${x.customer?x.id:x.bill}" data-voucher="${x.id}"><button>${t('عكس السند في','Reverse as of')} ${r.end}</button></form>`:''}</article>`).join('')||t('لا توجد سندات جديدة.','No new vouchers.') }`)
   notice(msg)
   if(box.open){
    if(focusReceiptStatus) $("[role=status]").focus({preventScroll:true})
    else focusPriority()
   }
  }
  box.onsubmit=async e=>{
   e.preventDefault()
   if(locked)return
   const form=e.target,f=form.elements,op=form.dataset.flow
   const event={action:'spare',op,ref:form.dataset.ref,date:f.date?.value||d.latest(),at:Date.now()}
   if(op==='priority')Object.assign(event,{amount:amount(f,'threshold'),need:f.need.value,delay:Number(f.delay.value),machine:f.machine.value})
   if(op==='forecast')Object.assign(event,{days:+f.days.value,expected:amount(f,'expected'),reserve:amount(f,'reserve'),extra:amount(f,'extra'),promise:f.promise.value,outDate:f.outDate.value})
   if(op==='pay'||op==='collect')Object.assign(event,{code:f.code.value.trim(),amount:amount(f,'amount'),method:f.method.value,funding:f.funding?.value||''})
   if(op==='reverse')event.voucher=form.dataset.voucher
   locked=true
   try{
    const next=state.log.concat(event)
    const preview=maintenance.replay(next).spares.accounts
    const advisory=['forecast','priority'].includes(op)
    if(op==='pay'&&event.amount>proposal.rows.find(x=>x.ref===event.ref).allocated&&!confirm(t('المبلغ أكبر من المقترح وقد يؤثر على الاحتياطي أو دفعات أخرى. هل تتابع؟','Amount exceeds the suggestion and could displace other payments or reserves. Continue?')))return
    if(!advisory&&!confirm(form.querySelector('button').innerText+' · '+(event.ref||'')+' · '+event.date+' · '+(preview.entries.at(-1).amount/100).toFixed(2)+' EGP'))return
    const save=()=>{
     if(localStorage.getItem(key)!==state.raw)throw Error('stale')
     localStorage.setItem(key,JSON.stringify(next))
     window.dispatchEvent(new Event('execution-updated'))
     prioritize=op==='priority'
     draw(t('تم الحفظ محليًا','Saved locally')+(advisory?'':' · '+preview.entries.at(-1).id),op==='collect')
    }
    if(navigator.locks)await navigator.locks.request(lock,save)
    else save()
   }catch(err){
    const messages={date:t('راجع التاريخ.','Check posting date.'),voucher:t('تحقق من مرجع السند وتكراره.','Check voucher reference or duplicate.'),funds:t('رصيد الحساب غير كافٍ.','Insufficient account balance.'),linked:t('راجع رصيد التحصيل والحساب المرتبط. اعكس السداد قبل عكس التحصيل.','Check receipt amount and account. Reverse linked payments before the receipt.'),amount:t('راجع المبلغ المتبقي.','Check outstanding amount.')}
    if(err.message==='stale')draw(t('تغيّر الرصيد. راجع البيانات قبل إعادة المحاولة.','Balance changed. Review before retrying.'))
    else notice(t('لم تُحفظ الحركة. ','Not saved. ')+(messages[err.message]||t('راجع البيانات والتخزين المحلي.','Check inputs and local storage.')))
   }finally{locked=false}
  }
  box.onclose=()=>box.remove()
  try{draw()}catch{notice(t('تعذر فتح السجل.','Could not load journal.'))}
  box.showModal()
  focusPriority()
  function focusPriority(){
   if(!prioritize||!$('[data-priority]'))return
   const section=$('[data-priority]')
   section.focus({preventScroll:true})
   box.scrollTop=section.offsetTop-$('header').offsetHeight
  }
 }
 panel.querySelector('button').onclick=()=>open()
 shortcut.onclick=e=>{e.preventDefault();open(true)}
 update()
 window.addEventListener('execution-updated',update)
 window.addEventListener('storage',e=>{if([key,lock,execution.key,productionPlan.key,null].includes(e.key)){document.querySelector('.flow-box[open]')?.close();update()}})
 window.addEventListener('pageshow',update)
 if(location.hash==='#liquidity'||location.hash==='#payment-priority')panel.scrollIntoView()
})()
