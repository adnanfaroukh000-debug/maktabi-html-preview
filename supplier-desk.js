;(()=>{
 if(!showroom.pilot)return
 const d=showroom,ar=document.documentElement.lang==='ar',t=(a,b)=>ar?a:b
 const page=showroom.pageFile(location.pathname)
 const accountant=page==='ledger-suppliers.html',cashier=['treasury.html','ledger-treasury.html'].includes(page)
 const {key}=maintenance,lock=d.storageKey('maktabi.sh500.offcuts.v1')
 const safe=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const cash=n=>`<bdi dir="ltr">${(n/100).toLocaleString('en-US',{maximumFractionDigits:2})}</bdi> ${t('ج.م','EGP')}`
 const today=d.asOf,limit=d.shift(today,13)
 const date=(v,min=today,max=limit,name='date')=>`<input required type="date" name="${name}" min="${min}" max="${max}" value="${v}">`
 const amount=n=>`<input name="amount" type="number" required min="0.01" step="0.01" value="${n/100}" max="${n/100}">`
 const title=t('حسابات موردي قطع الغيار','Spare parts payables')
 const nav=`<nav class="spares-links"><a href="ledger-purchases.html#spares">${t('المشتريات','Purchases')}</a><a href="ledger-suppliers.html#spare-accounts">${t('الفواتير','Invoices')}</a><a href="ledger-treasury.html#spare-accounts">${t('السداد','Payments')}</a><a href="ledger-today.html#spare-accounts">${t('اليومية','Daybook')}</a></nav>`
 const panel=document.createElement('article')
 panel.id='spare-accounts'
 panel.innerHTML=`<h2>${title}</h2><p></p><button type="button">${t('فتح كشف الحساب','Open statement')}</button>${nav}`
 const target=document.querySelector('#spares, #ledger-shortcuts-title')
 if(target)target.closest('article').after(panel)
 else document.querySelector('main').prepend(panel)
 const openButton=panel.querySelector('button')
 const sum=rows=>rows.reduce((n,r)=>n+r.amount,0)
 const latestReceipt=rows=>rows.reduce((date,row)=>row.date>date?row.date:date,today)
 function suggestedDue(rows,invoiceDate){
  const terms=rows[0]?.terms
  const due=terms?d.shift(latestReceipt(rows),terms.credit):d.shift(invoiceDate,7)
  return due<invoiceDate?invoiceDate:due
 }
 function load(){
  const raw=localStorage.getItem(key),log=JSON.parse(raw??'[]')
  const {accounts,history}=maintenance.replay(log).spares
  const receipts=history.filter(x=>x.op==='receive')
  const last=accounts.entries.concat(receipts).reduce((v,r)=>r.date>v?r.date:v,today)
  return {raw,log,receipts,...accounts,last}
 }
 function balances(state,asof){
  const entries=state.entries.filter(e=>e.date<=asof)
  const bills=state.bills.filter(b=>b.date<=asof).map(b=>{
   const moves=entries.filter(e=>e.bill===b.id)
   const paid=sum(moves.filter(e=>e.kind!=='bill'))
   const total=sum(moves.filter(e=>e.kind==='bill'))
   return {...b,moves,paid,total,left:total-paid,age:d.days(b.due,asof)}
  }).sort((a,b)=>a.due.localeCompare(b.due))
  const amountWhere=fn=>bills.filter(fn).reduce((s,b)=>s+b.left,0)
  return {entries:entries.filter(x=>!x.customer&&x.bill!=='SUP-01'),bills,total:amountWhere(()=>true),late:amountWhere(b=>b.age>0),soon:amountWhere(b=>b.age<=0&&b.age>=-7)}
 }
 function update(){
  try{
   const state=load(),b=balances(state,state.last)
   panel.querySelector('p').innerHTML=`${t('محاكاة محلية حتى','Local demo through')} <bdi>${state.last}</bdi> · ${t('المتبقي','Outstanding')} ${cash(b.total)} · ${t('متأخر','Overdue')} ${cash(b.late)} · ${t('استلامات دون فاتورة','Unbilled receipts')} ${state.receipts.filter(r=>!r.invoice).length}`
  }catch{panel.querySelector('p').textContent=t('تعذر قراءة السجل المحلي.','Local ledger unavailable.')}
 }
 function open(){
  const box=document.createElement('dialog')
  box.className='pp-box spare-box ap-box'
  box.setAttribute('aria-labelledby','ap-title')
  document.body.append(box)
  const $=s=>box.querySelector(s)
  let state,asof,busy=false
  const status=msg=>{$('[role=status]').textContent=msg;box.scrollTop=0}
  function receipts(lines){
   if(!lines.length)return t('لا توجد استلامات بانتظار الفوترة.','No receipts pending invoicing.')
   return [...new Set(lines.map(x=>x.ref))].map(po=>{
    const rs=lines.filter(x=>x.ref===po),first=rs[0]
    const latest=latestReceipt(rs)
    return `<article><strong><bdi dir="auto">${safe(first.vendor)}</bdi> · ${po} · ${first.sku}</strong>
     <form data-ap="invoice">
     ${rs.map(r=>`<label class="ap-receipt"><input type="checkbox" name="receipt" value="${r.id}" checked> <bdi>${r.id} · ${r.date}</bdi> · ${r.qty} × ${cash(r.price)} = ${cash(r.amount)}</label>`).join('')}
     ${accountant?`<label>${t('رقم فاتورة المورد','Supplier invoice no.')}<input name="code" maxlength="50" required dir="auto"></label>
      <label>${t('قيمة الفاتورة بالجنيه','Invoice total EGP')}${amount(sum(rs))}</label>
      <label>${t('تاريخ الفاتورة','Invoice date')}${date(latest,latest)}</label>
      <label>${t('الاستحقاق','Due date')}${date(suggestedDue(rs,latest),latest,'2027-12-31','due')}</label>
      <button>${t('مطابقة وتسجيل الفاتورة','Match and post bill')}</button>`:t('تسجيل الفاتورة من حسابات الموردين.','Post via supplier accounts.')}
     </form></article>`
   }).join('')
  }
  const type=x=>x.kind==='bill'?t('فاتورة','Bill'):x.kind==='supplierCash'?t('خزنة','Cash'):t('بنك','Bank')
  function invoice(b,editable){
   const funding=state.entries.filter(x=>x.customer&&x.code&&!x.reversed&&state.free(x)>0)
   const stateName=!b.total?t('ملغاة','Voided'):!b.left?t('مسددة','Paid'):b.age>0?t('أيام التأخير ','Days overdue ')+b.age:b.age===0?t('تستحق اليوم','Due today'):b.paid?t('سداد جزئي','Part-paid'):t('مفتوحة','Open')
   const control=(op,text,ref='')=>`<form data-ap="${op}" data-ref="${b.id}" data-voucher="${ref}"><label>${t('تاريخ العكس','Reversal date')}${date(b.last,b.last)}</label><button>${text} ${ref}</button></form>`
   return `<article data-invoice="${b.id}" class="${b.left&&b.age>0?'pp-late':''}">
    <strong><bdi dir="auto">${safe(b.vendor)}</bdi> · <bdi>${safe(b.code)}</bdi> · ${stateName}</strong>
    <p><bdi>${b.id} · ${b.po} · ${b.lines.map(l=>l.id).join(' + ')}</bdi><br>${t('الفاتورة','Bill')} <bdi>${b.date}</bdi> · ${t('الاستحقاق','Due')} <bdi>${b.due}</bdi></p>
    ${t('القيمة','Total')} ${cash(b.amount)} · ${t('المسدّد','Paid')} ${cash(b.paid)} · <b data-balance>${t('المتبقي','Balance')} ${cash(b.left)}</b>
    ${b.moves.filter(x=>x.kind!=='bill').map(x=>`<p><bdi>${x.date} · ${x.id} · ${safe(x.code||x.original)} ${x.funding?' · '+x.funding:''}</bdi> · ${type(x)} · ${cash(x.amount)}</p>${cashier&&editable&&x.code&&!x.reversed&&!b.voided?control('reverse',t('عكس سند','Reverse'),x.id):''}`).join('')}
    ${cashier&&editable&&b.left?`<form data-ap="pay" data-ref="${b.id}">
     <label>${t('مرجع السداد','Payment ref.')}<input required maxlength="50" name="code" dir="auto"></label>
     <label>${t('المبلغ بالجنيه','Amount EGP')}${amount(b.left)}</label>
     <label>${t('تاريخ السداد','Paid on')}${date(b.last,b.last)}</label>
     <label>${t('من حساب','Pay from')}<select name="method"><option value="bank">${t('البنك','Bank')}</option><option value="cash">${t('الخزنة','Cash')}</option></select></label>
     ${funding.length?'<label>'+t('ربط بتحصيل','Link receipt')+'<select name="funding"><option value="">'+t('الرصيد العام','General funds')+'</option>'+funding.map(x=>'<option value="'+x.id+'">'+x.id+' · '+(x.method==='cash'?t('الخزنة','Cash'):t('البنك','Bank'))+' · '+state.free(x)/100+'</option>').join('')+'</select></label>':''}
     <button>${t('تسجيل السداد','Post payment')}</button></form>`:''}
    ${accountant&&editable&&b.total&&!b.paid?control('void',t('إلغاء الفاتورة','Void invoice')):''}
   </article>`
  }

  function journalLine(x){
   const supplier=t('الموردون','Accounts payable')
   const counter=x.kind==='bill'?t('تسوية استلام قطع الغيار','Goods receipt clearing'):type(x)
   const debitSupplier=(x.kind!=='bill')===(x.amount>0)
   return '<article data-entry="'+x.id+'"><bdi>'+x.date+' · '+x.id+' · '+x.po+'</bdi> · '+cash(Math.abs(x.amount))+
    '<br>'+t('مدين · ','Debit · ')+(debitSupplier?supplier:counter)+'<br>'+t('دائن · ','Credit · ')+(debitSupplier?counter:supplier)+
    (x.original?' · '+x.original:'')+'</article>'
  }
  function draw(note='',cutoff){
   box.innerHTML=`<header><h2 id="ap-title">${title}</h2><button type="button" data-exit aria-label="${t('إغلاق','Close')}">×</button></header><p role="status"></p>`
   $('[data-exit]').onclick=()=>box.close()
   state=load()
   asof=cutoff||state.last
   const b=balances(state,asof),editable=asof===state.last
   const f=d.finance(d.first,asof,state.entries)
   const vendors=new Map()
   for(const bill of b.bills){
    const id=bill.vendor.normalize('NFKC').replace(/\s+/g,' ').trim().toLowerCase()
    const v=vendors.get(id)||{name:bill.vendor,total:0}
    v.total+=bill.left
    vendors.set(id,v)
   }
   box.insertAdjacentHTML('beforeend',`${nav}
    <p>${t('سجل تجريبي محلي لقطع الغيار. لا تحويلات حقيقية. تطابق قيمة الفاتورة أذون الاستلام المحددة. السداد يخفض السيولة والدين دون تكلفة إضافية.','Local spares demo. No funds are transferred. Bills must match selected receipts. Payments reduce liquidity and debt without adding cost.')}</p>
    <label>${t('موقف الحساب حتى','Statement through')}${date(asof,today,'2027-12-31','cutoff')}</label>
    <button type="button" data-apply>${t('عرض الكشف','Show statement')}</button>
    <p>${t('تاريخ الكشف','Statement date')+' · '+asof}</p>
    ${editable?'':`<button type="button" data-current>${t('عرض آخر حركة للتسجيل','Return to latest entry to post')}</button>`}
    <div class="pp-counts">${[[t('المتبقي','Outstanding'),b.total],[t('متأخر','Overdue'),b.late],[t('اليوم و٧ أيام تالية','Today + 7 days'),b.soon]].map(([name,n],i)=>`<div><strong data-ap-total="${i}">${cash(n)}</strong>${name}</div>`).join('')}</div>
    <p>${t('أرصدة المحاكاة','Demo balances')} · ${t('الخزنة','Cash')} ${cash(Math.round(f.cash.value*100))} · ${t('البنك','Bank')} ${cash(Math.round(f.bank.value*100))}</p>
    ${[...vendors.values()].map(({name:v,total:n})=>`<p><bdi dir="auto">${safe(v)}</bdi> · ${cash(n)}</p>`).join('')}
    ${editable?`<h3>${t('استلامات دون فاتورة','Unbilled receipts')}</h3>${receipts(state.receipts.filter(r=>!r.invoice))}`:''}
    <h3>${t('الفواتير حسب تاريخ الاستحقاق','Bills by due date')}</h3>
    ${b.bills.map(bill=>invoice(bill,editable)).join('')||t('لا توجد فواتير حتى هذا التاريخ.','No bills through this date.')}
    <h3>${t('يومية الفواتير والسداد','Bills and payment journal')}</h3>
    ${b.entries.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(journalLine).join('')||'—'}`)
   $('[data-apply]').onclick=()=>{
    const field=$('[name=cutoff]')
    if(field.reportValidity())draw('',field.value)
   }
   if($('[data-current]'))$('[data-current]').onclick=()=>draw()
   for(const f of box.querySelectorAll('[data-ap=invoice]')){
    const checked=()=>state.receipts.filter(r=>new FormData(f).getAll('receipt').includes(r.id))
    if(!accountant){for(const c of f.querySelectorAll('input'))c.disabled=true;continue}
    const fields=f.elements
    let dueEdited=false
    fields.due.oninput=()=>{dueEdited=true}
    function refreshDue(rows){
     if(!fields.date.value||!rows.length)return
     fields.due.min=fields.date.value
     if(!dueEdited)fields.due.value=suggestedDue(rows,fields.date.value)
    }
    fields.date.onchange=()=>refreshDue(checked())
    for(const c of f.querySelectorAll('[name=receipt]'))c.onchange=()=>{
     const rs=checked(),last=latestReceipt(rs)
     fields.amount.value=sum(rs)/100
     fields.date.min=last
     if(fields.date.value<last)fields.date.value=last
     refreshDue(rs)
     f.querySelector('button').disabled=!rs.length
    }
   }
   status(note)
  }
  box.onsubmit=async ev=>{
   ev.preventDefault()
   if(busy||asof!==state.last)return
   const form=ev.target,op=form.dataset.ap
   if(!((accountant&&['invoice','void'].includes(op))||(cashier&&['pay','reverse'].includes(op))))return
   const values=new FormData(form)
   const event={action:'spare',op,ref:form.dataset.ref,date:values.get('date'),at:Date.now()}
   if(op==='invoice'||op==='pay'){
    event.code=values.get('code').trim()
    event.amount=Math.round(Number(values.get('amount'))*100)
   }
   if(op==='invoice')Object.assign(event,{due:values.get('due'),receipts:values.getAll('receipt')})
   if(op==='pay')Object.assign(event,{method:values.get('method'),funding:values.get('funding')||''})
   if(op==='reverse')event.voucher=form.dataset.voucher
   const commit=()=>{
    if(localStorage.getItem(key)!==state.raw)throw Error('stale')
    const next=state.log.concat(event)
    const row=maintenance.replay(next).spares.accounts.entries.at(-1)
    localStorage.setItem(key,JSON.stringify(next))
    window.dispatchEvent(new Event('execution-updated'))
    draw(t('تم الحفظ محليًا','Saved locally')+' · '+row.id)
   }
   busy=true
   try{
    const preview=maintenance.replay(state.log.concat(event)).spares.accounts.entries.at(-1)
    if(!confirm(form.querySelector('button').innerText+' · '+preview.bill+' · '+preview.date+' · '+(preview.amount/100).toFixed(2)+' EGP'))return
    if(navigator.locks)await navigator.locks.request(lock,commit)
    else commit()
   }catch(error){
    const messages={
     match:t('راجع مجموع أذون الاستلام وتاريخ الفاتورة.','Check receipt totals and invoice date.'),
     duplicate:t('راجع رقم الفاتورة المكرر لهذا المورد.','Check duplicate invoice number for this supplier.'),
     date:t('راجع تاريخ الفاتورة والاستحقاق وتسلسل السداد.','Check bill date, due date and payment sequence.'),
     amount:t('راجع الرصيد المتبقي.','Check the remaining balance.'),
     linked:t('راجع رصيد التحصيل وتاريخه وحسابه.','Check the receipt date, account and unused amount.'),
     funds:t('رصيد الحساب غير كافٍ.','Insufficient account balance.'),
     voucher:t('تحقق من مرجع السداد وحالة السند.','Check payment reference and voucher status.')
    }
    if(error.message==='stale')draw(t('تغيّر الرصيد. لم تُحفظ الحركة، راجع الحساب.','Balance changed. Not saved. Review account.'))
    else status(t('لم تُحفظ الحركة. ','Not saved. ')+(messages[error.message]||t('راجع بيانات الحركة والتخزين المحلي.','Check entry and local storage.')))
   }finally{busy=false}
  }
  box.onclose=()=>{box.remove();openButton.focus({preventScroll:true})}
  try{draw()}catch{status(t('تعذرت قراءة السجل.','Unable to read journal.'))}
  box.showModal()
 }
 openButton.onclick=open
 update()
 window.addEventListener('execution-updated',update)
 window.addEventListener('storage',e=>{if(e.key===key||e.key===null){update();document.querySelector('.ap-box[open]')?.close()}})
 if(location.hash==='#spare-accounts')panel.scrollIntoView()
})()
