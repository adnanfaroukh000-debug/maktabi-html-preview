/* Local, append-only demo movements for the same five SH-500 returns in all three views. */
;(()=>{
  if(typeof showroom==='undefined')return
  const d=showroom,key='maktabi.sh500.offcuts.v1'
  const ar=document.documentElement.lang==='ar',t=(a,b)=>ar?a:b
  const money=v=>'<bdi dir="ltr">'+v.toLocaleString('en-US')+'</bdi> '+t('ج.م','EGP')
  const page=location.pathname.split('/').pop()
  const read=()=>JSON.parse(localStorage.getItem(key)??'[]')
  let failed=false,busy=false,selected=d.service[0].id,message=''
  function sync(){
    try{d.loadJournal(read());failed=false}catch{failed=true}
  }
  sync()
  const states={
    available:t('متاح','Available'),reserved:t('محجوز','Reserved'),issued:t('مصروف','Issued')
  }
  const actions={
    reserve:t('حجز','Reserve'),release:t('فك الحجز','Release'),
    issue:t('صرف للأمر','Issue to order'),restore:t('رد سليم للمخزن','Return intact')
  }
  const links=[
    ['ledger-warehouse.html',t('المخزن','Warehouse')],
    ['ledger-factory.html',t('أوامر التشغيل','Work orders')],
    ['owner-dashboard.html',t('تكلفة المشروع','Project costing')]
  ]
  const title=t('حركة بواقي المعرض','Showroom offcut movements')
  function view(end){
    const s=d.stockAt(end)
    const current=end===d.asOf
    const editable=current&&!failed
    const order=d.service.find(o=>o.id===selected)
    const taken=s.pieces.find(p=>p.job===selected)
    const options=d.fit(s.available,order.length,order.width)
    const button=(action,p)=>`<button type="button" data-move="${action}" data-id="${p.id}" data-job="${p.job||selected}" aria-label="${actions[action]} ${p.id} · ${p.job||selected}">${actions[action]}</button>`
    const stat=(name,count)=>'<div><span>'+name+'</span><strong>'+count+'</strong></div>'
    function row(p){
      const candidate=options.find(x=>x.id===p.id)
      let controls=''
      if(editable){
        if(p.status==='reserved')controls=button('issue',p)+button('release',p)
        else if(p.status==='issued')controls=button('restore',p)
        else if(!taken&&candidate)controls=button('reserve',p)
        else if(!candidate)controls='<small>'+t('المقاس أصغر من المطلوب','Too small for selection')+'</small>'
      }
      const best=editable&&!taken&&options[0]?.id===p.id
      return `<li class="oc-row ${p.status}" ${p.status==='issued'?'':'data-piece="'+p.id+'"'} data-stock-id="${p.id}">
        <div><strong><bdi>${p.id}</bdi> · <bdi dir="ltr">${p.length} × ${p.width}</bdi> ${t('مم','mm')}</strong>
        <small>${t('المصدر','Source')} <bdi>${p.order}</bdi> · ${t('رف','Rack')} <bdi>${p.bin}</bdi> · ${money(p.value)}</small></div>
        <span class="oc-status">${states[p.status]}${p.job?' · <bdi>'+p.job+'</bdi>':''}${best?' · '+t('أفضل مقاس','Best fit'):''}</span>
        <div class="oc-controls">${controls}</div></li>`
    }
    const history=s.history.slice().reverse().map(e=>{
      const time=new Date(e.at).toLocaleString(ar?'ar-EG':'en-GB',{dateStyle:'short',timeStyle:'medium',timeZone:'Africa/Cairo'})
      return `<li><strong><bdi>${e.ref}</bdi> · ${actions[e.action]} · <bdi>${e.id}</bdi> · <bdi>${e.job}</bdi></strong>
        <small>${states[e.from]} ${t('←','→')} ${states[e.to]} · ${t('أثر التكلفة','Cost impact')} ${money(e.amount)}</small>
        <small>${t('متصفح محلي · توقيت القاهرة','Local preview · Cairo time')} · ${time}</small></li>`
    }).join('')
    const totals=d.costing(d.first,end)
    const access=links.filter(([f])=>page!==f).map(([f,label])=>'<a href="'+f+'#sh500-stock">'+label+'</a>').join('')
    const nextPiece=taken||options[0]
    const preview=nextPiece&&nextPiece.status!=='issued'?
      '<p class="oc-preview">'+t('عند صرف ','Issuing ')+nextPiece.id+t(' تصبح تكلفة المشروع ',' brings project cost to ')+money(totals.actual+nextPiece.value)+t(' والربح ',' and profit to ')+money(totals.profit-nextPiece.value)+'</p>':''
    const display=[...s.pieces].sort((a,b)=>Number(b.id===nextPiece?.id)-Number(a.id===nextPiece?.id))
    const orders=d.service.map(job=>{
      const piece=s.pieces.find(p=>p.job===job.id)
      return `<button type="button" data-ticket="${job.id}" aria-pressed="${job.id===selected}">
        <strong><bdi>${job.id}</bdi> · ${t(job.ar,job.en)}</strong><span><bdi dir="ltr">${job.length} × ${job.width}</bdi> ${t('مم','mm')} · ${piece?states[piece.status]+' '+piece.id:t('يحتاج قطعة','Needs one piece')}</span>
        <span>${t('تكلفة الخامة','Material cost')} · ${money(piece?.status==='issued'?piece.value:0)}</span></button>`
    }).join('')
    const warning=t('تعذرت قراءة الحركات المحلية. أوقفنا التعديل حتى تتوفر بيانات سليمة.','Cannot read local movements. Changes are disabled until valid data is available.')
    return `<div id="sh500-stock" class="oc-desk" tabindex="-1" data-revision="${s.revision}">
      <div class="oc-top"><h3>${title} · SH-500</h3><div>${access}</div></div>
      <p>${t('تجربة محلية في هذا المتصفح فقط. تاريخ الحركة في المثال 15 ديسمبر 2026.','Local to this browser only. Demo posting date 15 Dec 2026.')}</p>
      ${failed?'<p class="oc-error">'+warning+'</p>':''}
      <div class="oc-stats">${stat(t('فعلي','On hand'),s.onHand.length)}${stat(states.available,s.available.length)}${stat(states.reserved,s.reserved.length)}${stat(states.issued,s.issued.length)}</div>
      <p>${t('قيمة المخزون','Stock value')} ${money(s.stockValue)} · ${t('محمّل على الأوامر','Charged to orders')} ${money(s.charged)}</p>
      ${current?`<h4>${t('اختر أمر متابعة بعد التسليم','Choose a follow-up order')}</h4>
      <div class="oc-tickets">${orders}</div>
      <p>${t('قطعة MDF واحدة بسمك 18 مم لكل أمر، دون تدوير. الحجز لا يغيّر التكلفة. الصرف يحمّل قيمة القطعة كاملة، والرد السليم يعكسها.','One 18 mm MDF piece per order, no rotation. Reservation has no cost. Issue charges the entire piece. An intact return reverses it.')}</p>`:
        '<p>'+t('عرض تاريخي فقط. اختر فترة تنتهي في 15 ديسمبر لتنفيذ حركة.','Historical view. Select a period ending 15 December to make a movement.')+'</p>'}
      <p class="oc-note" role="status">${current?message:''}</p>
      ${editable?preview:''}<ul class="oc-rows">${display.map(row).join('')}</ul>
      <div class="oc-stats oc-finance">${stat(t('تكلفة المشروع حتى التاريخ','Project cost to date'),money(totals.actual))}${stat(t('صافي الربح حتى التاريخ','Profit to date'),money(totals.profit))}</div>
      <details class="oc-log"><summary>${t('سجل الحركات','Movement log')} · ${s.history.length}</summary>
        <ol>${history||'<li>'+t('لا توجد حركات حجز أو صرف.','No reservations or issues.')+'</li>'}</ol></details>
    </div>`
  }
  function mount(){
    const target=document.querySelector('#warehouse-offcuts h2,#work-orders-title')
    if(!target)return
    const existing=document.getElementById('sh500-stock')
    if(existing)existing.outerHTML=view(d.asOf)
    else target.insertAdjacentHTML('afterend',view(d.asOf))
  }
  function refresh(focusId){
    const old=document.getElementById('sh500-stock')
    const box=old?.getBoundingClientRect()
    mount()
    window.dispatchEvent(new Event('offcut-update'))
    const next=document.getElementById('sh500-stock')
    if(!next)return
    if(focusId){
      const row=next.querySelector('[data-stock-id="'+focusId+'"]')
      const note=next.querySelector('.oc-note')
      const focus=note.textContent?note:row
      focus.tabIndex=-1
      focus.focus({preventScroll:true})
      focus.scrollIntoView({block:'center'})
    }else if(box&&box.top<innerHeight&&box.bottom>0)window.scrollBy(0,next.getBoundingClientRect().top-box.top)
  }
  async function post(entry,revision){
    if(busy||failed)return
    busy=true
    const save=()=>{
      const log=read()
      if(log.length!==revision)throw Error('stale')
      const updated=[...log,entry]
      const state=d.replay(updated)
      localStorage.setItem(key,JSON.stringify(updated))
      d.loadJournal(updated)
      const last=state.history.at(-1)
      message=last.ref+' · '+actions[last.action]+' · '+last.id+' · '+last.job+' · '+t('أثر التكلفة ','Cost impact ')+money(last.amount)
    }
    try{
      if(navigator.locks)await navigator.locks.request(key,save)
      else save()
    }catch(error){
      sync()
      message=error.message==='stale'?t('تغيّر الرصيد. راجع الحالة الجديدة ثم أعد المحاولة.','Stock changed. Review the new balance and retry.'):t('لم تُحفظ الحركة. تحقق من حالة القطعة والتخزين المحلي.','Movement not saved. Check the piece and local storage.')
    }finally{busy=false;refresh(entry.id)}
  }
  document.addEventListener('click',e=>{
    const btn=e.target.closest('#sh500-stock button')
    if(!btn||busy)return
    const {ticket,move,id,job}=btn.dataset
    if(ticket){
      selected=ticket;message=''
      refresh()
      document.querySelector('[data-ticket="'+ticket+'"]')?.focus({preventScroll:true})
      return
    }
    if(!move)return
    const rev=Number(btn.closest('.oc-desk').dataset.revision)
    const p=d.stockAt().pieces.find(p=>p.id===id)
    if(move==='issue'||move==='restore'){
      const sign=move==='issue'?'+':'−'
      if(!confirm(actions[move]+' · '+id+' · '+job+'\n'+t('تغيّر تكلفة المشروع ','Project cost change ')+sign+p.value+' '+t('ج.م','EGP')))return
    }
    post({action:move,id,job,at:Date.now()},rev)
  })
  function reload(){
    const previous=JSON.stringify(d.stockAt().history)
    const wasFailed=failed
    sync()
    if(wasFailed!==failed||previous!==JSON.stringify(d.stockAt().history)){message='';refresh()}
  }
  window.addEventListener('storage',e=>{if(e.key===key||e.key===null)reload()})
  window.addEventListener('pageshow',reload)
  window.offcutDesk={view}
  mount()
})()
