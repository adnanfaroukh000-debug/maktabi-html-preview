// Run from the repository root with Node and jsdom 20. The site needs no runtime JavaScript.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const {JSDOM} = require('jsdom')
const data = require('./collections.json')
const {invoice, deposit, transfer, schedule, cutoff, asOf} = data
const fmt = n => n.toLocaleString('en-US')
const setCellDate = (cell, value) => {
  const text = cell.querySelector('bdi') || cell
  text.textContent = value
}
const days = (a,b) => (Date.parse(a)-Date.parse(b))/86400000
const sum = xs => xs.reduce((a,b)=>a+b,0)
const paid = deposit.amount + transfer.amount
const balance = invoice.amount - paid
const percent = fmt(Math.round(paid*1000/invoice.amount)/10)+'%'
assert(deposit.date <= invoice.date && invoice.date <= transfer.date && transfer.date <= cutoff && cutoff <= asOf)
assert([invoice.amount,deposit.amount,transfer.amount,...schedule.map(s=>s.amount)].every(n=>Number.isSafeInteger(n)&&n>0))
assert.equal(sum(schedule.map(s=>s.amount)),invoice.amount-deposit.amount)
assert.equal(schedule.length,3)
assert(transfer.date<=schedule[0].due)
assert.equal(days(asOf,schedule[1].due),3,'This dated example describes three days in arrears')
assert.equal(transfer.amount,schedule[0].amount)
assert(schedule[0].due <= cutoff && cutoff < schedule[1].due && schedule[1].due < asOf && asOf < schedule[2].due)
const overdue = schedule[1].amount, future = schedule[2].amount
assert.equal(overdue+future,balance)
const pending = new Map()
for(const lang of ['ar','en']){
  const t=(ar,en)=>lang==='ar'?ar:en
  const date=iso=>new Intl.DateTimeFormat(t('ar-EG-u-nu-latn','en-GB'),{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(iso))
  const link=(url,label)=>'<a class="text-primary underline" href="'+url+'">'+label+'</a>'
  const statement='ledger-statement-sample.html#collections'
  const details='accountant--selling.html#installments'
  const summary=t('الفاتورة ','Invoiced ')+fmt(invoice.amount)+t(' · المحصّل ',' · Collected ')+fmt(paid)+' ('+percent+')'+t(' · المتبقي ',' · Outstanding ')+fmt(balance)
  const age=days(asOf,schedule[1].due)
  const split=t('في '+date(asOf)+'، تأخّر سداد '+fmt(overdue)+' جنيه من '+date(schedule[1].due)+' ('+age+' أيام). تستحق الدفعة الأخيرة البالغة '+fmt(future)+' جنيه يوم '+date(schedule[2].due)+'.',
    'As of '+date(asOf)+', EGP '+fmt(overdue)+' was '+age+' days overdue (due '+date(schedule[1].due)+'). The final EGP '+fmt(future)+' is due on '+date(schedule[2].due)+'.')
  const short=t('جدول '+date(asOf)+' · '+fmt(overdue)+' متأخر · '+fmt(future)+' لم يحن موعده',
    date(asOf)+' schedule · '+fmt(overdue)+' overdue · '+fmt(future)+' not yet due')
  const scheduleLink=link(details,t('مراجعة مواعيد الدفعات','Review installments'))
  const back=link('owner-dashboard.html#customer-balance',t('رصيد العميل في لوحة المالك','Customer balance on owner dashboard'))
  function edit(file,build){
    const path=lang+'/'+file+'.html'
    const src=fs.readFileSync(path,'utf8')
    const dom=new JSDOM(src,{includeNodeLocations:true})
    const d=dom.window.document, changes=[]
    build(s=>{const el=d.querySelector(s);assert(el,path+' '+s);return el},el=>{
      const {startOffset,endOffset}=dom.nodeLocation(el)
      changes.push([startOffset,endOffset,el])
    })
    let out=src, limit=src.length
    for(const [start,end,el] of changes.sort((a,b)=>b[0]-a[0])){
      assert(end<=limit)
      out=out.slice(0,start)+el.outerHTML.replace(/\r?\n/g,src.includes('\r\n')?'\r\n':'\n')+out.slice(end)
      limit=start
    }
    if(!out.includes('href="../review.css"'))out=out.replace('</head>','<link rel="stylesheet" href="../review.css"></head>')
    pending.set(path,out)
    dom.window.close()
  }
  edit('owner-dashboard',($,save)=>{
    const card=$('main article a[href="'+statement+'"]').closest('article')
    save(card)
    card.id='customer-balance'
    card.tabIndex=-1
    card.querySelector('p bdi').textContent=t(fmt(balance)+' ج.م','EGP '+fmt(balance))
    card.querySelector('p + p').innerHTML=t('كشف '+date(cutoff)+' · تحصيل ','Statement '+date(cutoff)+' · Collected ')+percent+'<br>'+short+'<br>'+scheduleLink
  })
  edit('ledger-dashboard',($,save)=>{
    const card=$('main article a[href="'+statement+'"]').closest('article')
    save(card)
    card.querySelector('.collection-snapshot')?.remove()
    card.querySelector('h2').insertAdjacentHTML('afterend','<p class="collection-snapshot">'+t('عميل التوريد · رصيد ','Supply customer · Balance ')+fmt(balance)+t(' جنيه حتى ',' EGP through ')+date(cutoff)+'<br>'+short+'<br>'+scheduleLink+'</p>')
  })
  edit('ledger-office',($,save)=>{
    const p=$('#collections-report p')
    save(p)
    p.innerHTML=link(statement,t('كشف عميل التوريد حتى ','Supply customer statement through ')+date(cutoff))+' · '+scheduleLink+'<br>'+t('النموذج أدناه مثال مستقل لطلب تقرير جديد.','The form below is a separate sample request for a new report.')
  })
  edit('ledger-statement-sample',($,save)=>{
    const section=$('#collections')
    save(section)
    section.innerHTML='<h2>'+t('حركة الحساب حتى ','Account activity through ')+date(cutoff)+t(' · بالجنيه المصري',' · EGP')+'</h2><p>'+summary+'</p><p>'+t('يشمل التحصيل عربونًا بقيمة '+fmt(deposit.amount)+' وتحويلًا بقيمة '+fmt(transfer.amount)+'. لم تتأخر أي دفعة حتى نهاية الكشف.','Collected payments include a '+fmt(deposit.amount)+' deposit and a '+fmt(transfer.amount)+' transfer. No installment was overdue at the statement cutoff.')+'</p><p>'+split+' '+scheduleLink+'</p>'+back+' · '+link('ledger-office.html#collections-report',t('نموذج طلب تقرير جديد','New report request form'))
    const period=$('#collections + p')
    save(period)
    period.textContent=t('كشف تجريبي للقراءة فقط من '+date(deposit.date)+' إلى '+date(cutoff)+'. للطباعة أو حفظ PDF استخدم أمر الطباعة في المتصفح.', 'Read-only sample statement from '+date(deposit.date)+' to '+date(cutoff)+'. Use the browser print menu to print or save a PDF.')
    const body=$('main tbody')
    save(body)
    let running=0
    ;[deposit,invoice,transfer].forEach((entry,i)=>{
      const cells=body.rows[i].cells
      assert.equal(cells[1].textContent,entry.ref)
      setCellDate(cells[0],entry.date)
      running+=i===1?entry.amount:-entry.amount
      cells[3].querySelector('bdi').textContent=(i===1?'+':'−')+fmt(entry.amount)
      cells[4].querySelector('bdi').textContent=fmt(running).replace('-','−')
    })
    const closing=$('main .ledger-body > h2 bdi')
    save(closing)
    closing.textContent=fmt(running)
  })
  edit('accountant--selling',($,save)=>{
    const section=$('#invoice-collection')
    save(section)
    const [totals,plan]=section.querySelectorAll('tbody')
    ;[invoice.amount,deposit.amount,transfer.amount,balance].forEach((n,i)=>{
      const cell=totals.rows[0].cells[i]
      const value=cell.querySelector('bdi')
      const a=cell.querySelector('a')
      if(a) a.setAttribute('aria-label',a.getAttribute('aria-label').replace(value.textContent,fmt(n)))
      value.textContent=fmt(n)
    })
    const note=plan.closest('div').previousElementSibling
    note.id='installments'
    note.tabIndex=-1
    note.innerHTML=t('جدول تجريبي بعد خصم العربون. ','Sample schedule after applying the deposit. ')+split+'<br>'+link(statement,t('كشف الحركات حتى ','Statement through ')+date(cutoff))+' · '+back
    section.querySelector('p.flex a[href^="ledger-statement-sample.html"]')?.remove()
    for(const [i,row] of Array.from(plan.rows).entries()){
      const time=row.querySelector('time')
      time.dateTime=schedule[i].due
      time.querySelector('bdi').textContent=schedule[i].due
      const values=[schedule[i].amount,i===0?transfer.amount:0,i===1?overdue:0]
      values.forEach((value,j)=>{row.cells[j+2].querySelector('bdi').textContent=fmt(value)})
    }
  })
  for(const [file,id,entry,col] of [['ledger-treasury','cash-voucher-demo-adv-01',deposit,4],['accountant--treasury','bank-receipt-demo-rc-18',transfer,2]]){
    edit(file,($,save)=>{
      const row=$('#'+id).closest('tr')
      assert(row.textContent.includes(entry.ref))
      save(row)
      if(entry===deposit) setCellDate(row.cells[0],entry.date)
      row.cells[col].querySelector('bdi').textContent=(entry===deposit?'+':'')+fmt(entry.amount)
    })
  }
}
for(const [file,content] of pending){
  if(process.argv.includes('--check'))assert.equal(fs.readFileSync(file,'utf8')===content,true,file+' needs regeneration')
  else fs.writeFileSync(file,content)
}
