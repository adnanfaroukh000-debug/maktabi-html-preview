;(()=>{
 if(!showroom.pilot)return
 const ar=document.documentElement.lang==='ar',t=(a,b)=>ar?a:b
 const page=showroom.pageFile(location.pathname)
 const warehouse=page==='ledger-warehouse.html',buyer=page==='ledger-purchases.html'
 const title=t('قطع غيار الماكينات','Machine spares')
 const stockKey=showroom.storageKey('maktabi.sh500.offcuts.v1')
 const {key}=maintenance
 const safe=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const cash=v=>`<bdi dir="ltr">${(v/100).toLocaleString('en-US',{maximumFractionDigits:2})}</bdi> ${t('ج.م','EGP')}`
 const terms=o=>t('التوريد ','Delivery ')+o.delivery+t(' · المقدم ',' · Advance ')+o.advance+'%'+t(' · أجل الباقي بعد التوريد بالأيام ',' · Balance due days after delivery ')+o.credit
 const names={reserve:t('حجز','Reserve'),release:t('فك الحجز','Release'),issue:t('صرف','Issue'),return:t('رد للمخزن','Return'),request:t('طلب شراء','Request purchase'),order:t('إصدار أمر شراء','Place demo order'),receive:t('استلام','Receive'),cancel:t('إلغاء المتبقي','Cancel remainder')}
 const load=()=>maintenance.read([]).spares
 function label(){
  try{
   const s=load(),low=s.items.filter(x=>s.balance(x).low).length
   return title+' · '+(low?t('تحتاج مراجعة ','Low stock ')+low:t('الرصيد كافٍ','Stock OK'))
  }catch{return title+' · '+t('تعذر قراءة الرصيد','Balance unavailable')}
 }
 const nav=`<nav class="spares-links"><a href="ledger-factory.html#sh500-stock">${t('الصيانة','Maintenance')}</a><a href="ledger-warehouse.html#sh500-stock">${t('المخزن','Warehouse')}</a><a href="ledger-purchases.html#spares">${t('المشتريات','Purchasing')}</a><a href="ledger-suppliers.html#spare-accounts">${t('فواتير الموردين','Supplier bills')}</a></nav>`
 function open(){
  const box=document.createElement('dialog')
  box.className='pp-box spare-box'
  box.setAttribute('aria-labelledby','spares-title')
  document.body.append(box)
  let source,log,locked=false
  const $=q=>box.querySelector(q)
  const form=(op,max,ref='',qty=1,price=0,first=showroom.asOf)=>max>0?`<form data-sp-op="${op}" data-ref="${ref}">
   ${op==='order'?`<label>${t('المورد','Supplier')}<input name="vendor" required maxlength="80" dir="auto" pattern=".*\\S.*"></label>
   <label>${t('سعر الوحدة بالجنيه','Unit price EGP')}<input name="price" type="number" min="0.01" max="1000000" step="0.01" required value="${price/100}"></label>`:''}
   ${['receive','issue','reserve'].includes(op)?'<label>'+(op==='reserve'?t('تاريخ الحجز','Reserve on'):op==='issue'?t('تاريخ الصرف','Issue date'):t('تاريخ الاستلام','Received on'))+'<input required type="date" name="date" min="'+first+'" max="'+showroom.shift(showroom.asOf,13)+'" value="'+first+'"></label>':''}
   <label>${t('الكمية','Qty')}<input aria-label="${names[op]} · ${t('الكمية','Qty')}" name="qty" type="number" required min="1" max="${max}" value="${qty}" ${['order','cancel'].includes(op)?'readonly':''}></label>
   <button>${names[op]}</button></form>`:''
  function item(x,s,orders){
   const b=s.balance(x)
   const jobs=orders.filter(j=>['planned','active'].includes(j.status)&&(!x.machine||x.machine===j.machine))
   const reqs=x.requests.map(r=>{
    const left=r.qty-r.received
    return `<section><bdi>${r.id} ${r.po?' · '+r.po:''}</bdi> · ${t('الكمية','Qty')} ${r.qty} · ${r.cancelled?t('أُلغي المتبقي','Remainder cancelled'):!left?t('مكتمل','Complete'):r.po?t('بانتظار التوريد','Awaiting delivery'):t('بانتظار الشراء','Awaiting buyer')}
     ${r.po?`<br><bdi dir="auto">${safe(r.vendor)}</bdi> · ${cash(r.price)} × ${r.qty} · ${t('المستلم','Received')} ${r.received}`:''}
     ${r.terms?'<p data-terms>'+terms(r.terms)+'</p>':''}
     ${buyer&&!r.po&&!r.cancelled&&window.openVendorChoice?'<button type="button" data-compare="'+r.id+'">'+t('مقارنة عروض الموردين','Compare suppliers')+'</button>':''}
     ${!r.cancelled&&left?`${buyer&&!r.po?form('order',left,r.id,left,x.price):''}
      ${buyer?form('cancel',left,r.id,left):''}${warehouse&&r.po?form('receive',left,r.id,left,0,x.lastIssue||showroom.asOf):''}`:''}</section>`
   }).join('')
   const jobsUI=jobs.map(j=>{
    const a=x.allocations.find(a=>a.ref===j.ref)
    const count=a?.issued.reduce((n,r)=>n+r.qty,0)||0
    const held=a?.held||0
    return `<section><strong>${j.ref} · ${j.machine}</strong> · ${t('حجز','Held')} ${held} · ${t('صافي الصرف','Issued')} ${count}
     ${warehouse?form('reserve',b.available,j.ref)+form('release',held,j.ref)+(j.status==='active'?form('issue',held,j.ref,1,0,[showroom.shift(showroom.asOf,Math.floor(j.start/1440)),x.lastIssue,a?.holds[0]?.date].filter(Boolean).sort().at(-1))+form('return',count,j.ref):t('يبدأ الصرف بعد بدء الصيانة.','Issue after maintenance starts.')):''}</section>`
   }).join('')
   return `<article data-sku="${x.id}" class="${b.low?'pp-late':''}">
    <strong><bdi>${x.id}</bdi> · ${ar?x.ar:x.en} · ${x.machine||t('مشترك','Shared')}</strong>
    <div class="pp-counts">${[[t('فعلي','On hand'),b.stock],[t('محجوز','Held'),b.held],[t('متاح','Available'),b.available]].map(([k,v],i)=>`<div><strong data-count="${i}">${v}</strong>${k}</div>`).join('')}</div>
    <div>${t('قيمة الرصيد','Stock value')} ${cash(b.value)} · ${t('حد الطلب','Reorder at')} ${x.min} · ${t('المستهدف','Target')} ${x.target}</div>
    <div>${t('طلبات معلقة','Requested')} ${b.pending} · ${t('بالطريق','Incoming')} ${b.transit}</div>
    ${b.low?`<b data-low>${b.available?t('اقترب النفاد','Low stock'):t('نفد المتاح','Out of available stock')} · ${b.suggest?t('المقترح شراؤه ','Buy ')+b.suggest:t('تغطي الطلبات الحالية الاحتياج','Covered by open requests')}</b>`:''}
    ${warehouse||buyer?form('request',b.suggest,'',b.suggest):''}
    ${reqs}${jobsUI}
    <details><summary>${t('دفعات المخزن والحركات','Lots and movements')}</summary>
    ${x.lots.map(l=>`<p>${l.source} ${l.date||''} · ${l.qty} × ${cash(l.price)}</p>`).join('')}
    ${s.history.filter(h=>h.sku===x.id).map(h=>`<p><bdi>${h.id} ${h.date||''} · ${h.ref||x.id}</bdi> · ${names[h.op]} × ${h.qty} · ${cash(h.amount)} · <bdi>${h.sources.join(', ')}</bdi></p>`).join('')}
    </details></article>`
  }
  function draw(note='',origin){
   const offset=origin?.getBoundingClientRect().top
   const expanded=[...box.querySelectorAll('details[open]')].map(n=>n.closest('article').dataset.sku)
   box.innerHTML=`<header><h2 id="spares-title">${title}</h2><button data-x aria-label="${t('إغلاق','Close')}">×</button></header><p role="status"></p>`
   $('[data-x]').onclick=()=>box.close()
   try{
    source=localStorage.getItem(key)
    log=JSON.parse(source??'[]')
    const {spares:s,orders}=maintenance.replay(log)
    box.insertAdjacentHTML('beforeend',`${nav}<p>${t('محاكاة محلية. الحجز لأمر صيانة مفتوح، والصرف للأمر الجاري من أقدم دفعة مستلمة حتى تاريخ الصرف. يُرد آخر صرف بسعره. يُخصم من المقترح ما طُلب وما في الطريق.','Local demo. Reserve for open tickets and issue the oldest lots received by the issue date to active tickets. Returns reverse the latest issue at cost. Suggestions exclude requested and incoming quantities.')}</p>
     ${warehouse&&!orders.some(j=>['planned','active'].includes(j.status))?`<p>${t('افتح أمر صيانة في المصنع لإتاحة الحجز.','Open a maintenance ticket in Production to reserve stock.')}</p>`:''}
     ${s.items.map(x=>item(x,s,orders)).join('')}`)
    for(const sku of expanded)box.querySelector('[data-sku="'+sku+'"] details').open=true
    for(const f of box.querySelectorAll('[data-sp-op=reserve]')){
     const x=s.items.find(i=>i.id===f.closest('article').dataset.sku)
     const hint=document.createElement('small')
     f.elements.date.after(hint)
     const sync=()=>{
      const n=f.elements.date.value?s.reservable(x,f.elements.date.value):0
      hint.textContent=t('المتاح للحجز في التاريخ المحدد ','Available on this date ')+n
      f.elements.qty.max=n
      f.querySelector('button').disabled=!n
     }
     f.elements.date.oninput=sync
     sync()
    }
    const status=$('[role=status]')
    if(origin){
     const article=$('[data-sku="'+origin.closest('article').dataset.sku+'"]')
     const form=[...article.querySelectorAll('form')].find(f=>f.dataset.spOp===origin.dataset.spOp&&f.dataset.ref===origin.dataset.ref)
     const anchor=form||article.querySelector('details')
     anchor.before(status)
     status.tabIndex=-1
     status.textContent=note
     status.focus({preventScroll:true})
     const bounds=box.getBoundingClientRect()
     const top=Math.max(bounds.top+$('header').offsetHeight+8,Math.min(offset,bounds.bottom-status.offsetHeight-12))
     box.scrollTop+=status.getBoundingClientRect().top-top
    }else status.textContent=note
    box.querySelectorAll('[data-compare]').forEach(btn=>{
     const x=s.items.find(i=>i.id===btn.closest('article').dataset.sku)
     const r=x.requests.find(i=>i.id===btn.dataset.compare)
     const f=btn.closest('section').querySelector('[data-sp-op=order]')
     const summary=document.createElement('p')
     f.after(summary)
     btn.onclick=()=>window.openVendorChoice(r,x,(offer,source)=>{
      f.elements.vendor.value=offer.vendor
      f.elements.price.value=String(offer.price/100)
      f.selection={offer,source}
      summary.textContent=terms(offer)+t(' · راجع ثم أكّد الأمر. لا يتم دفع المقدم تلقائيًا.',' · Review before confirming. No automatic payment.')
      f.oninput=()=>{f.selection=null;summary.textContent=t('تغيّر العرض وأُزيلت شروطه.','Quote changed. Terms removed.')}
      f.scrollIntoView({block:'center'})
     })
    })
   }catch{$('[role=status]').textContent=t('تعذرت قراءة السجل المحلي.','Local journal unavailable.')}
   if(!origin)box.scrollTop=0
  }
  box.onsubmit=async e=>{
   e.preventDefault()
   if(locked)return
   const f=e.target,op=f.dataset.spOp,sku=f.closest('article').dataset.sku
   const event={action:'spare',op,sku,ref:f.dataset.ref,qty:Number(f.elements.qty.value),at:Date.now()}
   if(['reserve','receive','issue'].includes(op))event.date=f.elements.date.value
   if(op==='order'&&f.selection){
    const {offer,source:stamp}=f.selection
    if(stamp!==window.vendorSnapshot()){draw(t('تغيرت البيانات. أعد المقارنة.','Data changed. Compare again.'),f);return}
    const {delivery,advance,credit,need}=offer
    event.terms={delivery,advance,credit,need}
   }
   if(op==='order')Object.assign(event,{vendor:f.elements.vendor.value.trim(),price:Math.round(Number(f.elements.price.value)*100)})
   if(['cancel','order','issue','receive'].includes(op)&&!confirm(names[op]+' · '+sku+' × '+event.qty+' · '+event.ref))return
   locked=true
   const commit=()=>{
    if(localStorage.getItem(key)!==source)throw Error('stale')
    const next=log.concat(event)
    const state=maintenance.replay(next)
    localStorage.setItem(key,JSON.stringify(next))
    window.dispatchEvent(new Event('execution-updated'))
    update()
    const h=state.spares.history.at(-1)
    draw(t('تم الحفظ محليًا','Saved locally')+' · '+sku+' · '+h.id+' · '+names[op]+' × '+h.qty,f)
   }
   try{
    if(navigator.locks)await navigator.locks.request(stockKey,commit)
    else commit()
   }catch(error){
    if(error.message==='fifoDate')return draw(t('لا يمكن تسجيل حركة تسبق آخر صرف لهذا الصنف حفاظًا على تكلفة الصرف المسجّلة.','Cannot predate the last issue for this item. Its posted cost is protected.'),f)
    if(error.message==='reserveDate')return draw(t('الكمية غير متاحة في تاريخ الحجز. راجع تاريخ الاستلام.','Quantity not available on the reservation date. Check receipt dates.'),f)
    if(error.message==='issueDate')return draw(t('راجع تاريخ الصرف والكمية المستلمة حتى ذلك التاريخ. لم يُحفظ الصرف.','Check the issue date and quantity received by then. Issue not saved.'),f)
    draw(error.message==='stale'?t('تغيّر الرصيد. لم تُحفظ الحركة. راجع الكميات.','Stock changed. Nothing saved. Review quantities.'):t('لم تُحفظ الحركة. راجع الكمية والتخزين المحلي.','Not saved. Check quantity and local storage.'),f)
   }finally{locked=false}
  }
  box.onclose=()=>{box.remove();document.querySelector('[data-spares]')?.focus({preventScroll:true})}
  draw()
  box.showModal()
 }
 function update(){
  document.querySelectorAll('[data-spares]').forEach(b=>b.textContent=label())
 }
 window.spareDesk={label,open}
 if(buyer){
  document.querySelector('#ledger-shortcuts-title')?.closest('article').insertAdjacentHTML('beforebegin',`<article id="spares"><h2>${title}</h2><p>${t('تجربة محلية مستقلة. لا تُرسل الطلبات إلى الموردين.','Local demo. No orders are sent to suppliers.')}</p><button type="button" data-spares>${label()}</button></article>`)
  document.querySelector('[data-spares]').onclick=open
  if(location.hash==='#spares')document.getElementById('spares').scrollIntoView()
 }
 window.addEventListener('storage',e=>{if(e.key===key||e.key===null)update()})
})()
