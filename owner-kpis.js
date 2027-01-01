;(()=>{
 if(typeof showroom==='undefined'||!showroom.pilot)return
 const d=showroom,ar=document.documentElement.lang==='ar',t=(a,b)=>ar?a:b
 const fmt=(v,precision=1)=>v==null?'—':v.toLocaleString('en-US',{maximumFractionDigits:precision})
 const date=iso=>new Date(iso).toLocaleDateString(t('ar-EG-u-nu-latn','en-GB'),{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
 const money=t('ج.م','EGP')
 const names={
  sales:['المبيعات المفوترة','Invoiced sales'],cost:['تكلفة المبيعات','Cost of sales'],expense:['مصروفات الإدارة','Operating expenses'],
  gross:['مجمل الربح','Gross profit'],profit:['صافي الربح','Net profit'],margin:['هامش صافي الربح','Net margin'],
  liquid:['السيولة المتاحة','Available funds'],ar:['مستحقات العملاء','Receivables'],ap:['مستحقات الموردين','Payables'],
  overdue:['المتأخر على العميل','Overdue receivables'],expected:['تحصيل خلال 7 أيام','Due in next 7 days'],payable:['سداد خلال 7 أيام','Payable in next 7 days'],
  cash:['الخزنة','Cash on hand'],bank:['البنك','Bank balance'],advance:['مقدم غير مخصّص','Unapplied advance'],
  paid:['المدفوعات','Payments'],received:['المقبوضات','Receipts'],netCash:['صافي التدفق النقدي','Net cash flow']
 }
 const rules={
  sum:['مجموع الحركات خلال الفترة','Sum of entries in the period'],
  gross:['المبيعات − تكلفة المبيعات','Sales − cost of sales'],
  net:['المبيعات − التكلفة − مصروفات الإدارة','Sales − costs − administration'],
  margin:['صافي الربح ÷ المبيعات × 100. لا يُحسب دون مبيعات.','Net profit ÷ sales × 100. Undefined without sales.'],
  liquid:['الخزنة + البنك. الرصيد الافتتاحي لا يُحسب تحصيلًا.','Cash + bank. Opening funds are excluded from receipts.'],
  bank:['المقبوضات البنكية − المدفوعات البنكية','Bank receipts − bank payments'],
  cash:['رصيد البداية − مصروفات الخزنة','Opening cash − cash payments'],
  ar:['الفواتير − المقبوضات، بحد أدنى صفر','Invoices less receipts, minimum zero'],
  advance:['الزيادة في المقبوضات عن الفواتير، بحد أدنى صفر','Receipts less invoices, with a minimum of zero'],
  ap:['فواتير الموردين − صافي المدفوعات','Supplier bills less net payments'],
  expected:['الرصيد المستحق خلال الأيام السبعة التالية، باستثناء المتأخر','Balance due in the next seven days, excluding overdue amounts'],
  payable:['رصيد المورد المستحق خلال الأيام السبعة التالية','Supplier balance due in the next seven days'],
  overdue:['الرصيد غير المحصّل بعد موعد الدفعة النهائية','Outstanding amount after final payment deadline'],
  netCash:['المقبوضات − المدفوعات دون رصيد البداية','Receipts − payments excluding opening balance']
 }
 const opsNames={
  open:['مشاريع قيد التنفيذ','Active projects'],late:['مشاريع متأخرة حاليًا','Currently late'],ready:['جاهزة للتسليم','Ready to deliver'],
  progress:['إنجاز الإنتاج','Production progress'],work:['أوامر تشغيل مفتوحة','Open work orders'],purchase:['أوامر شراء مفتوحة','Open purchase orders'],
  shortage:['العجز بالألواح','Missing boards'],reject:['قطع مرفوضة قيد الإصلاح','Rejected pieces pending repair'],
  approval:['موافقات مطلوبة','Pending approvals'],shipped:['قطع مسلّمة','Delivered pieces'],delay:['تأخير التسليم بالأيام','Delivery delay in days'],remade:['قطع أُعيد تصنيعها','Remade pieces']
 }
 Object.assign(names,opsNames)
 Object.assign(rules,{
  active:['المفتوح في نهاية الفترة فقط. يشير التاريخ الثاني إلى الإقفال.','Open at period end. The second date indicates resolution.'],
  open:['المشروع مفتوح حتى اكتمال تسليم القطع المخططة.','Open until all planned pieces have been delivered.'],
  late:['مشروع مفتوح بعد موعد التسليم المتفق عليه.','Open beyond the agreed delivery date.'],
  ready:['اكتمل فحص جميع القطع ولم يكتمل تسليمها.','All planned pieces passed inspection but delivery is incomplete.'],
  progress:['القطع المعتمدة ÷ الكمية المخططة × 100','Approved pieces ÷ planned pieces × 100'],
  shipped:['مجموع قطع أذون التسليم حتى نهاية الفترة','Pieces on delivery notes through period end'],
  delay:['تاريخ آخر تسليم − الموعد المتفق عليه، بعد اكتمال التسليم','Final handover minus agreed date, once delivered'],
  remade:['القطع المرفوضة التي اكتملت إعادة تصنيعها','Rejected pieces for which remakes were completed']
 })
 function operational(k){
   const m=current[k]
   const plannedBoards=d.batches.reduce((n,b)=>n+b.plannedArea,0)/d.rates.area-(end<d.change.approved?d.change.boards:0)
   const material=k==='progress'&&m.rows.some(row=>row[1]==='BOM-01')?
     '<p>BOM-01 · '+t('احتياج تقديري حسب الموازنة السارية بالألواح','Planned boards under current budget')+' · '+plannedBoards+' × '+d.rates.area+' '+t('م²','m²')+' = '+plannedBoards*d.rates.area+' '+t('م²','m²')+'</p>':''
   const list=m.rows.map(([when,id,,qty,a,b,closed])=>{
     const status=closed&&closed<=end?' → '+date(closed):''
     return `<li><div>${t(a,b)}<small>${date(when)}${status} · <bdi>${id}</bdi></small></div><bdi>${qty}</bdi></li>`
   }).join('')
   $('.kp-detail').innerHTML=`<h2 id="kp-title">${label(k)}</h2><p>${date(end)}</p><strong>${value(k,m.value)}</strong>
   <p>${t(...rules[m.rule])}</p>${material}
   ${['delay','late'].includes(k)?'<p>'+t('موعد التسليم · ','Agreed delivery · ')+date(d.promised)+'</p>':''}
   ${compare?'<p>'+t('نهاية الفترة السابقة · ','Previous closing · ')+value(k,prior[k].value)+'</p>':''}
   <ul>${list||'<li>'+t('لا توجد حركات حتى هذا التاريخ.','No events through this date.')+'</li>'}</ul>`
   dialog.showModal()
 }
 const host=document.querySelector('main > div > .space-y-6')
 const heading=document.querySelector('main h1').parentElement
 const root=document.createElement('section')
 root.id='owner-kpis'
 const label=k=>t(...names[k])
 const title=t('تجهيز معرض دهانات','Paint showroom fit-out')
 const modes=[['day','اليوم','Day'],['week','آخر 7 أيام','Last 7 days'],['month','الشهر','Month'],['year','السنة','Year'],['custom','فترة محددة','Custom']]
 root.innerHTML=`
 <div class="kp-head"><div><h2>${title} <bdi>SH-500</bdi></h2>
 <p>${t('مثال مستقل بالجنيه · تحديث','Demo project in EGP · Updated')} <span data-cutoff>${date(d.latest())}</span></p></div>
 <div class="kp-modes">${modes.map(([key,a,b])=>'<button type="button" data-mode="'+key+'">'+t(a,b)+'</button>').join('')}</div></div>
 <form hidden class="kp-dates"><label>${t('من','From')} <input type="date" name="start" required min="${d.first}" max="${d.latest()}"></label>
 <label>${t('إلى','To')} <input type="date" name="end" required min="${d.first}" max="${d.latest()}"></label>
 <button>${t('تطبيق','Apply')}</button><span role="alert"></span></form>
 <p class="kp-period" role="status"></p>
 <div class="kp-results"></div>
 <dialog aria-labelledby="kp-title"><button class="kp-close" aria-label="${t('إغلاق','Close')}">×</button><div class="kp-detail"><h2 id="kp-title">${t('تفاصيل المؤشر','Metric details')}</h2></div></dialog>`
 const $=q=>root.querySelector(q),form=$('form'),dialog=$('dialog')
 let mode='month',start,end,current,prior,compare
 const periodKey=d.storageKey('maktabi.sh500.owner-period.v1')
 function savedPeriod(){
   try{
     const saved=JSON.parse(sessionStorage.getItem(periodKey))
     if(!saved||!modes.some(([key])=>key===saved.mode))return null
     if(saved.mode!=='custom')return saved
     const valid=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&
       Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value
     if(valid(saved.start)&&valid(saved.end)&&saved.start>=d.first&&saved.start<=saved.end&&saved.end<=d.latest())return saved
   }catch{}
   return null
 }
 const unit=k=>['margin','progress'].includes(k)?'%':''
 const value=(k,n)=>'<bdi dir="ltr">'+fmt(n,unit(k)?1:2)+(n==null?'':unit(k))+'</bdi>'
 function delta(k){
   const a=current[k].value,b=prior[k].value
   if(!compare||b==null||a==null)return t('لا توجد مقارنة','No comparison')
   if(a===b)return t('دون تغير','Unchanged')
   if(b===0&&!unit(k))return t('الفترة السابقة 0','Previous period: 0')
   const n=unit(k)?a-b:(a-b)/Math.abs(b)*100
   return '<bdi dir="ltr">'+(n>0?'+':'')+fmt(n)+(unit(k)?t(' نقطة',' pp'):'%')+'</bdi>'
 }
 function card(k){
   return `<button type="button" class="kp-card" data-key="${k}"><span>${label(k)}</span><strong>${value(k,current[k].value)}</strong><small>${delta(k)}</small></button>`
 }
 const grid=keys=>'<div class="kp-grid">'+keys.map(card).join('')+'</div>'
 function details(k){
   if(current[k].op)return operational(k)
   const {rows,rule,value:n}=current[k]
   const deadline=['expected','overdue','ar'].includes(k)&&end>=d.deliveries.at(-1)[0]?d.due:['ap','payable'].includes(k)&&rows.length&&!rows.some(r=>r[7])?d.supplierDue:null
   const minus={gross:['cost'],net:['cost','expense'],margin:['cost','expense'],ar:['receipt','customerCash'],advance:['sale'],ap:['supplier','supplierCash'],
     overdue:['receipt','customerCash'],expected:['receipt','customerCash'],payable:['supplier','supplierCash'],cash:['cashOut','supplierCash'],bank:['bankOut','expense','supplier'],
     liquid:['cashOut','supplier','supplierCash','expense','bankOut'],netCash:['cashOut','supplier','supplierCash','expense','bankOut']}
   const dated=rule==='sum'||['net','gross','margin','netCash'].includes(rule)
   const notes=[]
   if(['advance','expected','overdue','ar'].includes(k)&&rows.length){
     const raw=rows.reduce((total,r)=>total+(minus[rule]?.includes(r[2])?-1:1)*Math.round(r[3]*100),0)/100
     if(raw!==n)notes.push(t('صافي الحركات قبل تطبيق القاعدة','Net entries before applying the rule')+' · <bdi dir="ltr">'+fmt(raw,2)+'</bdi> '+money+' · '+t('بعد تطبيق قاعدة المؤشر','After applying the metric rule')+' <bdi dir="ltr">'+fmt(n,2)+'</bdi> '+money)
   }
   if(rows.some(r=>r[7]))notes.push('<a href="ledger-suppliers.html#spare-accounts">'+t('كشف فواتير قطع الغيار وسدادها','Spare parts invoices and payments')+'</a>')
   if(['ap','payable'].includes(k)&&rows.some(r=>r[7])&&rows.some(r=>!r[7]))notes.push('SUP-01 · '+date(d.supplierDue))
   if(rows.some(r=>r[1].startsWith('OC-')))notes.push(t('صافي صرف البواقي يخصم قيمة الأجزاء العائدة للمخزن دون حركة نقدية.','Net issues exclude usable returns. These entries have no cash impact.'))
   if(rows.some(r=>r[2]==='cost'))notes.push(t('خامات المشروع تشمل 60,000 من المخزون الافتتاحي و180,000 من فاتورة SUP-01. تُسجّل التكلفة عند تسليم كل دفعة.','Project materials comprise 60,000 from opening stock and 180,000 from SUP-01. Costs are recognized on each delivery.'))
   if(rows.some(r=>r[1]==='INV-02'))notes.push(t('العقد الأصلي 500,000 وتعديل CO-01 المعتمد في 21 نوفمبر أضاف 30,000 للدفعة الثانية.','The 500,000 contract increased by 30,000 on the second invoice under CO-01, approved 21 November.'))
   const lines=rows.map(([when,id,type,amount,a,b])=>`<li><div>${t(a,b)}<small>${date(when)} · <bdi>${id}</bdi></small></div><bdi dir="ltr">${fmt(minus[rule]?.includes(type)?-amount:amount,2)}</bdi></li>`).join('')
   $('.kp-detail').innerHTML=`<h2 id="kp-title">${label(k)}</h2><p>${dated?date(start)+' – ':t('حتى ','Through ')}${date(end)}</p>
   <strong>${value(k,n)} ${unit(k)?'':money}</strong>
   <p>${t(...rules[rule])}</p>
   ${deadline?'<p>'+t('موعد الاستحقاق · ','Due date · ')+date(deadline)+'</p>':''}
   ${compare?'<p>'+t('الفترة السابقة · ','Previous · ')+value(k,prior[k].value)+'</p>':''}
   <ul>${lines||'<li>'+t('لا توجد حركات في هذه الفترة.','No entries in this period.')+'</li>'}</ul>${notes.map(note=>'<p>'+note+'</p>').join('')}`
   if(['cost','profit','gross','margin'].includes(k)&&$('#cost-review')){
     const go=document.createElement('a')
     go.href='#cost-review'
     go.className='cv-jump'
     go.textContent=t('تحليل تكلفة الفترة وفرق الربح','Review costs & profit variance')
     go.onclick=()=>dialog.close()
     $('.kp-detail').append(go)
   }
   dialog.showModal()
 }
 function charts(){
   const sets=[
     [t('المبيعات والتكلفة والربح','Sales, costs & profit'),['sales','cost','expense','profit']],
     [t('الحركة النقدية','Cash flow'),['received','paid','netCash']]
   ]
   return '<div class="kp-charts">'+sets.map(([name,keys])=>{
     const max=Math.max(1,...keys.map(k=>Math.abs(current[k].value)))
     const bars=keys.map(k=>{
       const n=current[k].value
       return `<button data-key="${k}"><span>${label(k)}</span>${value(k,n)}<i><em style="width:${Math.abs(n)*100/max}%" class="${n<0?'negative':k}"></em></i></button>`
     }).join('')
     return '<section><h3>'+name+'</h3>'+bars+'</section>'
   }).join('')+'</div>'
 }
 function liquidityAlert(){
   if(end!==d.latest())return ''
   const r=d.forecast(end)
   const link=' · <a href="treasury.html#payment-priority">'+t('أولويات السداد','Payment priorities')+'</a>'
   const warning=r.firstGap||r.firstRisk
   const delayed=!r.firstGap&&r.delayedGap
   const text=warning?t(r.firstGap?'عجز سيولة متوقع':'الرصيد دون الاحتياطي',r.firstGap?'Expected cash shortfall':'Below reserve')+' · '+date(warning.date)+' · '+fmt(((r.firstGap?0:r.reserve)-warning.before)/100,2)+' '+money:
     delayed?'':t('أدنى سيولة متوقعة','Lowest projected funds')+' · '+fmt(r.low/100,2)+' '+money
   const delayedText=delayed?t('عجز إذا تأخر التحصيل','Shortfall if collection slips')+' · '+date(delayed.date)+' · '+fmt(-delayed.without/100,2)+' '+money:''
   return '<p data-cash-alert><strong>'+[text,delayedText].filter(Boolean).join(' · ')+'</strong> · <a href="treasury.html#liquidity">'+t('مراجعة التحصيل والتدفقات','Review cash forecast')+'</a>'+link+'</p>'
 }
 function actions(){
   const prompts=[]
   const add=(key,a,b)=>prompts.push(`<section><div><strong>${label(key)} · ${value(key,current[key].value)} ${current[key].op?'':money}</strong>
     <p>${t(a,b)}</p></div><button data-key="${key}">${key==='overdue'?t('مراجعة التحصيل','Review collections'):['ap','payable'].includes(key)?t('مراجعة مستحقات الموردين','Review supplier dues'):t('مراجعة المستندات','Review records')}</button></section>`)
   if(current.overdue.value)add('overdue',
     'تأخرت الدفعة النهائية '+d.days(d.due,end)+' أيام. على مسؤول التحصيل تأكيد موعد السداد قبل الاعتماد على المبلغ في دفعات المورد.',
     'The final payment is '+d.days(d.due,end)+' days overdue. Collections should confirm a payment date before allocating funds to suppliers.')
   if(current.ap.late||current.ap.today)add('ap',
     'متأخر '+fmt(current.ap.late,2)+' ج.م · مستحق اليوم '+fmt(current.ap.today,2)+' ج.م. راجع كشف المورد قبل السداد.',
     'Overdue EGP '+fmt(current.ap.late,2)+' · due today EGP '+fmt(current.ap.today,2)+'. Review supplier balances before payment.')
   if(current.payable.value)add('payable',
     'راجع مواعيد الفواتير المستحقة خلال الأسبوع قبل السداد.',
     'Review invoices due in the coming week before payment.')
   if(current.approval.value)add('approval','طلب العميل وحدات إضافية. راجع أثر السعر والتسليم مع مدير المشروع قبل اعتماد التنفيذ.','Extra units requested. Review price and delivery impact with the project lead before approval.')
   if(current.shortage.value)add('shortage','تأخر المورد يهدد بدء التشغيل. على المشتريات تأكيد موعد الباقي أو توفير بديل.','Late materials threaten production. Purchasing should expedite the balance or source a substitute.')
   if(current.reject.value&&end>=d.asOf)add('reject','قطع المتابعة تحتاج إصلاحًا ثم إعادة الفحص. التسليم الأصلي لم يتغير.','Follow-up pieces require repair and reinspection. Original deliveries are unchanged.')
   else if(current.reject.value)add('reject','القطع المرفوضة تعطل التسليم. على مسؤول الجودة إعادة الفحص بعد التصنيع.','Rejected pieces block delivery. Quality should reinspect the remakes.')
   if(current.late.value)add('late','تجاوز المشروع موعده. على مدير المشروع تنسيق موعد بديل مع العميل.','Delivery is late. The project manager should agree a new date with the customer.')
   return `<div class="kp-actions" id="kp-actions"><h3>${t('قرارات ومتابعات','Decisions & follow-up')} · ${prompts.length}</h3>
   ${prompts.join('')||'<p>'+t('لا توجد متابعة عاجلة في هذا التاريخ.','No urgent follow-up at this date.')+'</p>'}</div>`
 }
 function projectReview(){
   if(end<d.events[0][0])return '<p id="project-review">'+t('لم يبدأ مشروع المعرض بعد.','The showroom project has not started yet.')+'</p>'
   const c=d.costing(d.first,end),f=d.finance(d.first,end),o=d.operations(end)
   const cash=n=>'<span class="kp-cash"><bdi dir="ltr">'+n.toLocaleString('en-US',{maximumFractionDigits:2})+'</bdi> '+money+'</span>'
   const item=(label,n)=>'<div><dt>'+label+'</dt><dd>'+cash(n)+'</dd></div>'
   const titles={
     start:t('بدء التشغيل','Started'),submit:t('إرسال للفحص','Submitted for inspection'),
     reject:t('رفض','Rejected'),resubmit:t('إعادة للفحص','Resubmitted'),approve:t('اعتماد الجودة','Passed inspection'),close:t('إقفال','Closed')
   }
   const inspectionLog=c.inventory.history.filter(e=>Object.hasOwn(titles,e.action)).map(e=>{
     const criteria=[t('المقاس','Dimensions'),t('الحواف','Edges'),t('التشطيب','Finish')]
     const reason=e.action==='reject'?' · '+criteria.filter((_,i)=>e.result[i]==='0').join(' / '):''
     return '<li><time>'+date(d.asOf)+'</time><div><a href="#sh500-stock"><bdi>'+e.ref+' · '+e.job+' · '+e.id+'</bdi></a><br>'+titles[e.action]+reason+'</div></li>'
   }).join('')
   const timeline=d.events.filter(e=>e[0]<=end).map(e=>{
     const role={project:t('المبيعات','Sales'),approval:t('إدارة المشروع','Project management'),plan:t('المكتب الفني','Technical office'),purchase:t('المشتريات','Purchasing'),stock:t('المخزن','Warehouse'),shortage:t('المشتريات','Purchasing'),work:t('التصنيع','Production'),reject:t('الجودة','Quality'),pass:t('الجودة','Quality'),ship:t('التسليم','Delivery')}[e[2]]
     const piece=c.inventory.issued.find(p=>p.job===e[1])
     const done=piece?.stage==='closed'
     const ref='<bdi>'+e[1]+'</bdi>'
     const batch=d.batches.find(b=>b.id===e[1])
     const workLink=batch?(batch.date>=start&&batch.date<=end?'<a href="#sheet-'+batch.id+'">'+ref+'</a>':'<button type="button" class="review-ref" data-review-key="work">'+ref+'</button>'):'<a href="ledger-factory.html#sh500-stock">'+ref+'</a>'
     const reference=e[2]==='plan'?'<button type="button" class="review-ref" data-review-key="progress">'+ref+'</button>':e[2]==='work'?workLink:ref
     const qualityTarget=['QC-02','QC-04'].includes(e[1])?' id="review-'+e[1]+'" tabindex="-1"':''
     return '<li'+qualityTarget+'><time datetime="'+e[0]+'">'+date(e[0])+'</time><div>'+reference+' · '+role+'<br>'+e[ar?4:5]+(done?t(' · مغلق',' · Closed'):'')+'</div></li>'
   }).join('')
   const pending=d.events.find(e=>e[1]==='CO-01')
   const changes=c.approved?`<h4 id="review-CO-01" tabindex="-1">CO-01 · ${t('إضافة وحدات عرض','Additional display units')} · ${date(d.change.approved)}</h4>
     <p>${t('زيادة البيع','Additional sales')} ${cash(d.extra)} · ${t('تكلفة إضافية مقدرة','Added budget')} ${cash(c.changeCost)} · ${t('زيادة الربح المتوقع','Expected profit increase')} ${cash(c.changeProfit)}</p>
     <p>${t('النسخة الثانية','Version 2')} · ${cash(d.original+d.extra)} − ${cash(c.budget)} = ${cash(d.original+d.extra-c.budget)}</p>
     <p>${t('سُجّل الاعتماد دون مستندين منفصلين للعميل والإدارة. موعد التسليم المسجّل','Approval recorded without separate client and management documents. Recorded delivery date')} ${date(d.promised)}. ${t('لم يُوثّق تغيير في الموعد.','No deadline change is documented.')}</p>`:pending&&pending[0]<=end?'<p id="review-CO-01" tabindex="-1">CO-01 · '+date(pending[0])+' · '+t('طلب إضافة وحدات عرض بانتظار الاعتماد. الموازنة الأصلية سارية.','Extra display units pending approval. The original budget remains in effect.')+'</p>':''
   const note=(label,url,body)=>'<li>'+(url.startsWith('#')?'<a href="'+url+'">'+label+'</a>':'<button type="button" class="review-ref" data-review-key="'+url+'">'+label+'</button>')+' · '+body+'</li>'
   const decisions=[]
   if(f.overdue.value>0)decisions.push(note('INV-02','#kp-actions',t('المحاسب يتابع تحصيل ','Accounts to collect ')+cash(f.overdue.value)+t(' المستحقة منذ ',' due ')+date(d.due)))
   if(f.ap.value>0)decisions.push(note('AP','ap',t('مستحقات الموردين ','Outstanding supplier balances ')+cash(f.ap.value)))
   if(c.remakeCost){
     decisions.push(note('QC-02','#review-QC-02',t('رفض قطعتين. تكلفة إعادة التصنيع ','Two pieces rejected. Remake cost ')+cash(c.remakeCost)))
     decisions.push(note('QC-04','#review-QC-04',t('قبول القطعتين بعد إعادة التصنيع.','Both pieces passed after rework.')))
   }
   if(o.shortage.value)decisions.push(note('PO-01','shortage',t('تأكيد موعد توريد الألواح الناقصة قبل بدء التشغيل.','Confirm arrival of outstanding boards before starting work.')))
   if(o.delay.value>0)decisions.push(note('INV-02','delay',t('مدة التأخير (بالأيام)','Delivery delay (days)')+' '+o.delay.value+t('. راجع مهلة التوريد والفحص قبل تثبيت الموعد التالي.','. Review procurement and inspection lead times before committing to the next deadline.')))
   const stock=c.inventory
   return `<section id="project-review" class="project-review" tabindex="-1">
     <h3>${t('الملخص التنفيذي','Executive summary')} · SH-500</h3><p data-pilot-report dir="auto"></p>
     <p>${t('من بداية المشروع حتى ','Project to date through ')}${date(end)} · ${t('محسوب من سجلات المحاكاة','Calculated from demo records')}</p>
     <dl>${item(t('المبيعات','Sales'),c.sales)}${item(t('التكلفة شاملة الإدارة','Cost incl. administration'),c.actual)}${item(t('صافي الربح','Net profit'),c.profit)}${item(t('فرق الربح عن الموازنة المناظرة','Profit vs matched budget'),c.delta)}</dl>
     <p>${t('تم تسليم','Delivered')} ${o.shipped.value} ${t('من 20 قطعة','of 20 pieces')} · ${t('المحصّل','Collected')} ${cash(f.received.value)} · ${t('المدفوع','Paid')} ${cash(f.paid.value)}</p>
     ${c.timeTotal?'<p>'+t('تكلفة الوقت ضمن الإجمالي','Time included in total')+' · '+cash(c.timeTotal)+' · <a href="#sh500-stock">'+t('سجل التنفيذ','Execution log')+'</a></p>':''}
     ${decisions.length?'<ul>'+decisions.join('')+'</ul>':''}
     <p><a href="#review-budget">${t('الموازنة الأصلية','Original budget')}</a>${changes?' · <a href="#review-CO-01">CO-01</a>':''}</p>
     <details><summary>${t('العقد وسجل التعديل','Contract and change history')}</summary>
       <p id="review-budget" tabindex="-1">${t('النسخة الأولى · البيع ناقص التكلفة المقدرة','Version 1 · sales less budget')} · ${cash(d.original)} − ${cash(c.originalCost)} = ${cash(c.originalProfit)}</p>${changes}</details>
     <details><summary>${t('مسار المشروع ومسؤول كل مرحلة','Timeline and responsible teams')}</summary><ol>${timeline}${inspectionLog}</ol></details>
     <details><summary>${t('الخامة والهالك وأوامر المتابعة','Material use, waste and follow-up orders')}</summary>
       <p>${t('مساحة ألواح الدفعات المسلّمة بالمتر المربع','Delivered batches · board area in m²')} · ${fmt(c.used)} · ${t('هالك الدفعات','Batch waste')} ${cash(c.discardCost)}</p>
       <p>${t('رصيد البواقي','Offcut balance')} ${cash(stock.stockValue)} · ${t('صافي الصرف','Net issues')} ${cash(stock.charged)} · ${t('منه هالك قص','including cut waste')} ${cash(stock.scrapCost)}</p>
       <a href="#sh500-stock">${t('مراجعة حركات المخزن والتشغيل','Review stock and work orders')}</a></details>
     <a href="#cost-review">${t('مصادر التكلفة وفروق الربح للفترة المختارة','Cost sources and profit variance for the selected period')}</a>
   </section>`
 }
 function projectNote(){
   if(end<'2026-11-15')return t('تسبق نهاية الفترة بدء التعاقد.','The period ends before the contract.')
   const changed=end>='2026-11-21'
   const contract=d.original+(changed?d.extra:0)
   const total=d.finance(d.first,end)
   const progress=current.progress.value
   return `<div class="kp-contract"><span>${t('العقد','Contract')} <bdi dir="ltr">${fmt(d.original)}${changed?' + '+fmt(d.extra)+' = '+fmt(contract):''}</bdi>${changed?' <bdi>(CO-01)</bdi>':''}</span>
     <span>${t('إجمالي المحصّل منذ البداية','Total receipts to date')} <bdi>${fmt(total.received.value)}</bdi> · <bdi>${fmt(total.received.value*100/contract)}%</bdi></span></div>
     ${progress===null?'':'<div class="kp-progress"><span>'+t('إنجاز الإنتاج','Production progress')+'</span><progress aria-label="'+t('إنجاز الإنتاج','Production progress')+'" max="100" value="'+progress+'"></progress>'+value('progress',progress)+'</div>'}`
 }
 function configure(){
   const options=document.createElement('details')
   options.className='kp-options'
   const groups=[['balances','الأرصدة','Balances'],['ops','التشغيل','Operations'],['graphs','الرسوم','Charts']]
   options.innerHTML='<summary>'+t('تخصيص العرض','Customize view')+'</summary>'+groups.map(([id,a,b])=>'<label><input type="checkbox" value="'+id+'"> '+t(a,b)+'</label>').join('')
   $('.kp-results').before(options)
   for(const input of options.querySelectorAll('input')){
     const id=input.value
     input.checked=true
     try{input.checked=localStorage.getItem(d.storageKey('sh500-'+id))!=='off'}catch{}
     const apply=()=>root.classList.toggle('hide-'+id,!input.checked)
     apply()
     input.onchange=()=>{
       apply()
       try{localStorage.setItem(d.storageKey('sh500-'+id),input.checked?'on':'off')}catch{}
     }
   }
 }
 function render(a,b){
   const expanded=$('.kp-more')?.open
   start=a;end=b
   try{sessionStorage.setItem(periodKey,JSON.stringify({mode,start,end}))}catch{}
   const [p,q]=d.previous(a,b)
   compare=p>=d.first
   current={...d.finance(a,b),...d.operations(b)};prior={...d.finance(p,q),...d.operations(q)}
   const rangeText=(from,to)=>from===to?date(from):date(from)+' – '+date(to)
   const period=$('.kp-period')
   const comparison=document.createElement('span')
   comparison.textContent=compare?t('مقارنةً بـ ','Compared with ')+rangeText(p,q):t('لا تتوفر فترة سابقة كاملة','No complete comparison period')
   period.replaceChildren(rangeText(a,b),comparison)
   $('.kp-results').innerHTML=`
   <h3>${t('نتائج الفترة','Period results')}</h3>
   ${grid(['sales','cost','profit','margin'])}
   <div class="kp-balances"><h3>${t('الأرصدة في نهاية الفترة','Closing balances')}</h3>
   ${grid(['liquid','ar','ap','overdue'])}
   ${liquidityAlert()}
   </div><details class="kp-more" ${expanded?"open":""}><summary>${t('تفاصيل الربح والسيولة والاستحقاقات','Profit, cash flow & deadlines')}</summary>
   ${grid(['gross','expense','received','paid','netCash','cash','bank','advance','expected','payable'])}</details>
   ${projectNote()}${projectReview()}
   <div class="kp-operations"><h3 id="kp-ops">${t("التشغيل في نهاية الفترة","Operations at period end")}</h3>
   ${grid(Object.keys(opsNames))}</div>
   ${charts()}${actions()}
   ${typeof ownerCosts==="function"?ownerCosts(d,a,b,t,date):""}`
   const identity=root.querySelector("[data-pilot-report]")
   if(identity&&d.reportIdentity)identity.textContent=d.reportIdentity()
 }
 function choose(key,saved){
   mode=key
   for(const btn of root.querySelectorAll('[data-mode]'))btn.setAttribute('aria-pressed',String(btn.dataset.mode===key))
   form.hidden=key!=='custom'
   $('[role=alert]').textContent=''
   if(form.hidden)render(...d.range(key))
   else {
     if(saved)render(saved.start,saved.end)
     form.elements.start.value=start<d.first?d.first:start
     form.elements.end.value=end
   }
 }
 form.onsubmit=e=>{
   e.preventDefault()
   const a=form.elements.start.value,b=form.elements.end.value
   $('[role=alert]').textContent=a>b?t('تاريخ البداية بعد النهاية.','Start must precede end.'):''
   if(a<=b)render(a,b)
 }
 function offcutSearch(form,reset=false){
   const result=$('.rc-result')
   const cards=[...root.querySelectorAll('[data-piece]')]
   result.textContent=''
   for(const card of cards)card.classList.remove('best-fit')
   if(reset)return
   const read=input=>{
     const raw=input.value.trim().replace(/[٠-٩]/g,ch=>ch.charCodeAt(0)-1632)
     return /^\d+$/.test(raw)?Number(raw):NaN
   }
   const fields=form.elements
   const length=read(fields.lengthMM),width=read(fields.widthMM)
   if(![length,width].every(v=>Number.isSafeInteger(v)&&v>0&&v<=100000)){
     result.textContent=t('أدخل طولًا وعرضًا صحيحين من 1 إلى 100000 مم.','Enter whole dimensions from 1 to 100000 mm.')
     return
   }
   const [best]=d.fit(d.stockAt(end).available,length,width,fields.rotate.checked)
   if(!best){
     result.textContent=t('لا توجد قطعة مناسبة بهذه الأبعاد.','No matching offcut for these dimensions.')
     return
   }
   cards.find(card=>card.dataset.piece===best.id).classList.add('best-fit')
   result.textContent=t('أصغر قطعة مناسبة ','Smallest fit ')+best.id+' · '+best.bin+
     (best.rotated?t(' · بتدوير 90°',' · rotate 90°'):t(' · دون تدوير',' · no rotation'))+
     t(' · المساحة المتبقية ',' · spare area ')+Number(best.spare.toFixed(6))+t(' م²',' m²')
 }
 root.addEventListener('submit',event=>{
   if(!event.target.matches('.rc-fit'))return
   event.preventDefault()
   offcutSearch(event.target)
 })
 for(const type of ['reset','input'])root.addEventListener(type,event=>{
   const fit=event.target.closest('.rc-fit')
   if(fit)offcutSearch(fit,true)
 })
 root.onclick=e=>{
   const jump=e.target.closest('.cv-driver a, .project-review a[href^="#sheet-"], .project-review a[href^="#review-"]')
   const detailsTarget=jump&&$(jump.hash)
   const disclosure=detailsTarget?.closest('details')
   if(disclosure)disclosure.open=true
   const btn=e.target.closest('button')
   if(!btn)return
   if(btn.dataset.mode)choose(btn.dataset.mode)
   if(btn.dataset.key||btn.dataset.reviewKey)details(btn.dataset.key||btn.dataset.reviewKey)
   if(btn.matches('.kp-close'))dialog.close()
 }
 window.addEventListener('offcut-update',()=>{
   if(dialog.open)dialog.close()
   const last=d.latest()
   $('[data-cutoff]').textContent=date(last)
   form.elements.start.max=form.elements.end.max=last
   if(mode==='custom'){
     for(const field of [form.elements.start,form.elements.end])if(field.value>last)field.value=last
     render(start>last?last:start,end>last?last:end)
   }else render(...d.range(mode))
 })
 configure()
 const saved=savedPeriod()
 choose(saved?.mode||mode,saved)
 heading.querySelector('p').textContent=t('اضغط على أي مؤشر لمراجعة مستنداته.','Select a metric to inspect its calculation and sample records.')
 const link=document.createElement('a')
 link.href='#reference-cases';link.className='font-semibold text-primary underline'
 link.textContent=t('أمثلة الدفتر المستقلة','Separate ledger examples')
 const shortcuts=heading.lastElementChild
 shortcuts.classList.add('kp-shortcuts')
 const ops=document.createElement('a')
 ops.href='#kp-ops'
 ops.textContent=t('التشغيل','Operations')
 ops.className=link.className
 ops.onclick=()=>{
   const field=$('[value=ops]')
   if(!field.checked)field.click()
 }
 const decision=ops.cloneNode()
 decision.href='#kp-actions'
 decision.textContent=t('المتابعات','Follow-up')
 const costs=ops.cloneNode()
 costs.href='#cost-review'
 costs.textContent=t('فرق الربحية','Profit variance')
 if(typeof ownerCosts==='function'){
   const resources=ops.cloneNode()
   resources.href='#resource-costs'
   resources.textContent=t('الطاقة والبواقي','Energy & offcuts')
   const stock=ops.cloneNode()
   stock.href='#sh500-stock'
   stock.textContent=t('حجز وصرف','Reserve & issue')
   heading.append(costs,resources,stock)
 }
 const brief=ops.cloneNode()
 brief.href='#project-review'
 brief.textContent=t('الملخص التنفيذي','Executive summary')
 heading.append(brief,ops,decision,link)
 const separator=document.createElement('h2')
 separator.id='reference-cases'
 separator.textContent=t('أمثلة مستقلة لا تدخل في حسابات المعرض','Separate examples excluded from showroom totals')
 const stale=[...host.children].find(el=>el.querySelector('h2')?.textContent.match(/متابعة اليوم في لقطة|follow-up in this sample/))
 if(stale&&!stale.querySelector('a,button'))stale.remove()
 host.prepend(root,separator,shortcuts)
})()
