/* Local or paired, append-only demo movements for the same five SH-500 returns in all three views. */
;(()=>{
  if(typeof showroom==='undefined'||!showroom.pilot)return
  const d=showroom,key=d.storageKey('maktabi.sh500.offcuts.v1')
  const ar=document.documentElement.lang==='ar',t=(a,b)=>ar?a:b
  const money=v=>'<bdi dir="ltr">'+v.toLocaleString('en-US')+'</bdi> '+t('ج.م','EGP')
  const page=showroom.pageFile(location.pathname)
  const read=()=>JSON.parse(localStorage.getItem(key)??'[]')
  let failed=false,busy=false,selected=d.service[0].id,message=''
  const pairingKey='maktabi.sh500.sync.v1'
  const endpoint=d.pilot==='A'?window.maktabiSyncEndpoint:null
  let token='',remote=[],outage=false,polling=false,generation=0
  try{if(endpoint)token=sessionStorage.getItem(pairingKey)||''}catch{}
  let ready=!token
  const exceptions={
    paper:t('سجل ورقي','Paper record'),
    external:t('تنفيذ خارجي','External work'),
    missing:t('تعذّر استرجاع الوقت','Time unavailable')
  }
  const timeWarning=t('سجل التشغيل أو الإصلاح غير مكتمل. لن تُحتسب أجور أو طاقة أو إهلاك عن الوقت غير المسجّل، ولن يمكن تعديل الوقت بعد الإقفال.','Production or repair time is incomplete. No labour, energy or depreciation will be charged for unlogged time. Time cannot be edited after closure.')
  let timeSnapshot,finishedJobs=new Set()
  function timeRows(log){
    if(typeof execution==='undefined')return []
    timeSnapshot=localStorage.getItem(execution.key)
    const items=JSON.parse(timeSnapshot??'[]')
    if(!Array.isArray(items))throw Error('invalid time journal')
    const report=execution.report(log,items)
    finishedJobs=new Set(report.jobs.filter(j=>j.finished).map(j=>j.id))
    return report.rows
  }
  const serviceLog=rows=>typeof maintenance!=='undefined'?maintenance.read(rows):{}
  function sync(){
    if(token)return
    try{const log=read(),times=timeRows(log);d.loadJournal(log,times,serviceLog(times));failed=false}catch{failed=true}
  }
  sync()
  function pairing(){
    if(!endpoint)return ''
    if(!token)return `<details class="oc-pair"><summary>${t('ربط جهاز بالمزامنة','Connect this device')}</summary>
      <p>${t('أدخل نفس الرمز الخاص على الجهازين. يتيح الرمز قراءة الحركات وتعديلها. السجل المشترك مستقل، وحركاتك المحلية تظل على الجهاز. ينتهي الربط بإغلاق التبويب.','Use the same private code on both devices. It grants read and write access. Local movements stay separate. Closing the tab ends the session.')}</p>
      <label>${t('رمز الربط الخاص','Private pairing code')}<input type="password" dir="ltr" autocomplete="off" spellcheck="false" data-pair-input maxlength="64"></label>
      <button type="button" data-pair="connect">${t('اتصال','Connect')}</button><span role="status" data-pair-status></span></details>`
    const state=outage==='pair'?t('رمز الربط غير صالح. افصل الجهاز وأعد الربط.','Invalid pairing code. Disconnect and pair again.'):outage?t('انقطع الاتصال. قد تكون البيانات قديمة. التعديل متوقف.','Connection lost. Data may be stale. Editing paused.'):ready?t('متصل بالسجل المشترك','Connected to shared journal'):t('جارٍ تحميل السجل المشترك','Loading shared journal')
    return `<div class="oc-pair" data-online="${ready&&!outage}"><strong role="status">${state}</strong>
      <span> · ${t('الإصدار','Revision')} ${remote.length}</span>
      <button type="button" data-pair="refresh">${t('تحديث','Refresh')}</button>
      <button type="button" data-pair="disconnect">${t('فصل الجهاز','Disconnect')}</button></div>`
  }
  async function request(code,body){
    const controller=new AbortController()
    const timer=setTimeout(()=>controller.abort(),12000)
    try{
      const res=await fetch(endpoint,{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',
        signal:controller.signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+code},body:JSON.stringify(body)})
      if(!res.ok&&res.status!==409)throw Error(String(res.status))
      const data=await res.json()
      if(data.entries){
        if(data.revision!==data.entries.length||data.revision<body.revision)throw Error('revision')
        d.replay(data.entries)
      }else if(data.revision!==body.revision||body.full||body.op==='append')throw Error('snapshot')
      return {...data,conflict:res.status===409}
    }finally{clearTimeout(timer)}
  }
  function useRemote(data){
    if(data.entries&&data.revision>=remote.length){
      d.loadJournal(data.entries)
      remote=data.entries
    }
    ready=true;outage=false;failed=false
  }
  const previewDialog=()=>document.querySelector('dialog.oc-cut[open],dialog.sp-dialog[open],dialog.pp-box[open]')
  function redraw(){
    previewDialog()?.close()
    refresh()
  }
  async function poll(){
    if(!token||busy||polling||document.hidden)return
    polling=true
    const version=generation
    try{
      const data=await request(token,{op:'read',revision:remote.length,full:!ready})
      if(version!==generation||busy)return
      const changed=outage||!ready||data.revision>remote.length
      useRemote(data)
      if(changed){
        message=t('تم تحديث السجل. راجع آخر حركة قبل المتابعة.','Journal updated. Review the last movement before continuing.')
        redraw()
      }
    }catch(error){
      const reason=error.message==='401'?'pair':true
      if(version===generation&&outage!==reason&&!busy){outage=reason;redraw()}
    }finally{polling=false}
  }
  async function pair(action,btn){
    if(action==='refresh')return poll()
    if(action==='disconnect'){
      try{sessionStorage.removeItem(pairingKey)}catch{return}
      generation++;token='';remote=[];outage=false;ready=true;message=''
      d.loadJournal([]);sync();redraw();return
    }
    const field=btn.parentElement.querySelector('input')
    const code=field.value.trim().toLowerCase()
    const status=btn.parentElement.querySelector('[data-pair-status]')
    if(!/^[a-f0-9]{64}$/.test(code)){status.textContent=t('راجع الرمز المكون من 64 خانة.','Check the 64-character code.');return}
    busy=true;btn.disabled=true
    try{
      const data=await request(code,{op:'read',revision:0,full:true})
      sessionStorage.setItem(pairingKey,code)
      generation++;token=code;message='';useRemote(data);redraw()
    }catch(error){
      status.textContent=error.message==='401'?t('رمز الربط غير صالح.','Invalid code.'):t('تعذر الربط. تحقق من الاتصال والتخزين.','Could not connect. Check network and storage.')
    }finally{busy=false;btn.disabled=false}
  }
  async function publish(entry,revision){
    generation++
    const body={op:'append',revision,event:entry,requestId:crypto.randomUUID()}
    let data
    try{
      try{data=await request(token,body)}
      catch(e){if(['401','422','400'].includes(e.message))throw e;data=await request(token,body)}
      useRemote(data)
      if(data.conflict){message=t('سبقك جهاز آخر. لم تُحفظ حركتك. راجع الرصيد الجديد.','Another device updated first. Your change was not saved. Review the latest balance.');return}
      const idx=remote.findIndex(e=>e.requestId===body.requestId)
      if(idx<0)throw Error('missing')
      const receipt=d.stockAt().history[idx]
      message=receipt.ref+' · '+actions[entry.action]+' · '+entry.id+' · '+entry.job+' · '+money(receipt.amount)
    }catch(error){
      outage=error.message==='401'?'pair':!['422','400'].includes(error.message)
      message=error.message==='401'?'':error.message==='400'?t('لم تُحفظ الحركة. راجع بيانات الطلب.','Not saved. Check request details.'):
        error.message==='422'?t('رفض الخادم الحركة. راجع حالة الأمر.','Server declined this movement. Review the order.'):t('تعذر تأكيد الحفظ. راجع السجل بعد عودة الاتصال.','Save not confirmed. Check the log after reconnecting.')
    }
  }
  const quality=page==='production.html',factory=page==='ledger-factory.html'
  const criteria={dimensions:t('المقاس','Dimensions'),edges:t('الحواف','Edges'),finish:t('التشطيب','Finish')}
  const defects=result=>d.checks.filter((k,i)=>result[i]==='0').map(k=>criteria[k]).join(t('، ',', '))
  const states={
    working:t('قيد التشغيل','In production'),inspection:t('بانتظار الفحص','Awaiting inspection'),
    repair:t('يحتاج إصلاحًا','Repair required'),passed:t('اجتاز الفحص','Passed inspection'),closed:t('مغلق','Closed'),
    available:t('متاح','Available'),reserved:t('محجوز','Reserved'),issued:t('مصروف','Issued')
  }
  const actions={
    inspect:t('تسجيل الفحص','Record inspection'),
    start:t('بدء التشغيل','Start production'),submit:t('إرسال للجودة','Send for inspection'),
    approve:t('اعتماد الفحص','Approve inspection'),reject:t('إرجاع للإصلاح','Return for repair'),
    resubmit:t('تم الإصلاح · إعادة للفحص','Repair complete · Resubmit'),close:t('إقفال أمر المتابعة','Close follow-up order'),
    reserve:t('حجز','Reserve'),release:t('فك الحجز','Release'),
    cut:t('قص وصرف جزئي','Cut & issue'),trim:t('تسجيل ناتج القص','Record cut'),issue:t('صرف كامل','Issue whole'),restore:t('رد سليم للمخزن','Return intact')
  }
  const links=[
    ['ledger-warehouse.html',t('المخزن','Warehouse')],
    ['ledger-factory.html',t('أوامر التشغيل','Work orders')],
    ['production.html',t('فحص الجودة','Quality inspection')],
    ['owner-dashboard.html',t('تكلفة المشروع','Project costing')]
  ]
  const title=t('حركة بواقي المعرض','Showroom offcut movements')
  const mm=(l,w)=>'<bdi dir="ltr">'+l+' × '+w+'</bdi> '+t('مم','mm')
  const area=mm2=>'<bdi dir="ltr">'+(mm2/1e6).toLocaleString('en-US',{maximumFractionDigits:6})+'</bdi> '+t('م²','m²')
  function cutSummary(plan){
    const ids=plan.parts.filter(part=>part.keep).map(part=>part.id)
    return '<small>'+t('الجزء المستخدم','Used part')+' '+money(plan.usedCost)+' · '+t('الهالك','Scrap')+' '+area(plan.scrap)+' · '+money(plan.wasteCost)+'</small>'+
      '<small>'+t('بواقي للمخزن','Returned stock')+' <bdi>'+ids.join(' · ')+'</bdi> '+money(plan.returned)+'</small>'
  }
  function openCut(p,action,revision){
    const job=d.service.find(o=>o.id===p.job)
    if(!job||p.cut)return
    const dialog=document.createElement('dialog')
    dialog.className='oc-cut'
    dialog.setAttribute('aria-labelledby','cut-title')
    dialog.innerHTML=`<form novalidate>
      <div class="cut-top"><h2 id="cut-title">${actions[action]} · <bdi>${p.id}</bdi></h2><button type="button" data-cancel aria-label="${t('إغلاق','Close')}">×</button></div>
      <div class="cut-sizes"><p>${t('المصدر','Source')} · ${mm(p.length,p.width)} · ${money(p.value)}</p>
      <p><bdi>${job.id}</bdi> · ${t('المطلوب','Required')} · ${mm(job.length,job.width)}</p></div>
      <div class="cut-inputs"><label>${t('ترتيب القص','Cut sequence')}
        <select name="layout"><option value="length">${t('الطول أولًا','Length first')}</option><option value="width">${t('العرض أولًا','Width first')}</option></select></label>
        <label>${t('عرض مسار القص (مم)','Kerf (mm)')}<input name="kerf" inputmode="numeric" value="3" maxlength="2"></label></div>
      <div class="cut-preview"></div>
      <div class="cut-bottom"><button type="submit">${t('تأكيد القص وتسجيل الحركة','Confirm cut and record')}</button>
        <button type="button" data-cancel>${t('إلغاء','Cancel')}</button></div>
    </form>`
    document.body.append(dialog)
    const form=dialog.querySelector('form')
    const output=dialog.querySelector('.cut-preview')
    const submit=dialog.querySelector('[type=submit]')
    const discarded=new Set()
    let entry
    function draw(){
      const raw=form.elements.kerf.value.trim().replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632)
      const kerf=Number(raw)
      const layout=form.elements.layout.value
      entry=null
      submit.disabled=true
      if(!/^\d+$/.test(raw)||kerf>10){
        output.innerHTML='<p role="alert">'+t('أدخل عددًا صحيحًا من 0 إلى 10 مم.','Enter a whole number from 0 to 10 mm.')+'</p>'
        return
      }
      const discard=[...discarded]
      const plan=d.cutPlan(p,job,{kerf,layout,discard})
      const amount=action==='cut'?plan.charged:-plan.returned
      const project=d.costing(d.first,d.latest())
      const rect=(x,y,l,w,color,label)=>`<rect x="${x}" y="${y}" width="${l}" height="${w}" fill="${color}" stroke="white" stroke-width="2"/>
        <text x="${x+l/2}" y="${y+w/2}" text-anchor="middle" dominant-baseline="middle" fill="white" font-size="${Math.min(l/Math.max(1,label.length),w*.6,p.length/18)}">${label}</text>`
      output.innerHTML=`
        <svg viewBox="0 0 ${p.length} ${p.width}" role="img" aria-label="${t('تقسيم القطعة حسب المقاسات','Scaled cutting layout')}">
         <rect width="100%" height="100%" fill="#a34326"/>
         ${rect(0,0,job.length,job.width,'#792042',job.id)}
         ${plan.parts.map(part=>rect(part.x,part.y,part.length,part.width,part.keep?'#176b57':'#a34326',part.tag)).join('')}
        </svg>
        <p>${t('حدّد البواقي السليمة لإعادتها إلى الرف. غير المحدد يُسجّل هالكًا.','Select intact offcuts to return to the rack. Unchecked strips count as scrap.')}</p>
        ${plan.parts.map(part=>`<label class="cut-strip"><input type="checkbox" data-strip="${part.tag}" ${part.keep?'checked':''}>
          <span><bdi>${part.tag} · ${part.id}</bdi> · ${mm(part.length,part.width)}<small>${part.keep?t('للمخزن','Return')+' · '+p.bin:t('هالك','Scrap')} · ${money(part.value)}</small></span></label>`).join('')}
        <div class="cut-totals" aria-live="polite">
          <div>${t('الجزء المستخدم','Used part')}<b>${money(plan.usedCost)}</b></div>
          <div>${t('فاقد مسار القص','Kerf loss')}<b>${area(plan.saw)}</b></div>
          ${plan.scrap>plan.saw?'<div>'+t('بواقي مستبعدة','Discarded strips')+'<b>'+area(plan.scrap-plan.saw)+'</b></div>':''}
          <div>${t('إجمالي الهالك','Total scrap')} · ${area(plan.scrap)}<b data-scrap>${money(plan.wasteCost)}</b></div>
          <div>${t('بواقي للمخزن','Returned stock')}<b data-credit>${money(plan.returned)}</b></div>
          <div class="charge-line">${t('تكلفة الأمر بعد القص','Order cost after cut')}<b data-charge>${money(plan.charged)}</b></div>
          <div>${t('تكلفة المشروع بعد القص','Project cost after cut')}<b>${money(project.actual+amount)}</b></div>
          <div>${t('الربح بعد القص','Profit after cut')}<b>${money(project.profit-amount)}</b></div>
        </div>
        <p>${t('تُستهلك القطعة الأصلية عند التأكيد ولا يمكن ردها كاملة.','Confirmation consumes the source piece. It cannot be returned intact.')}</p>`
      entry={action,id:p.id,job:job.id,kerf,layout,discard}
      submit.disabled=false
    }
    form.oninput=e=>{
      const tag=e.target.dataset.strip
      if(tag){
        if(e.target.checked)discarded.delete(tag)
        else discarded.add(tag)
      }else discarded.clear()
      draw()
      if(tag)form.querySelector('[data-strip="'+tag+'"]')?.focus({preventScroll:true})
    }
    form.onsubmit=e=>{
      e.preventDefault()
      if(!dialog.open||!entry||busy||submit.disabled)return
      submit.disabled=true
      dialog.close()
      post({...entry,at:Date.now()},revision)
    }
    dialog.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=()=>dialog.close())
    dialog.onclose=()=>dialog.remove()
    draw()
    dialog.showModal()
  }
  function view(end){
    const s=d.stockAt(end)
    const current=end===d.latest()
    const editable=current&&!failed&&ready&&!outage
    const order=d.service.find(o=>o.id===selected)
    const taken=s.pieces.find(p=>p.job===selected)
    const options=d.fit(s.available,order.length,order.width)
    const button=(action,p)=>`<button type="button" data-move="${action}" data-id="${p.id}" data-job="${p.job||selected}" aria-label="${actions[action]} ${p.id} · ${p.job||selected}">${actions[action]}</button>`
    const stat=(name,count)=>'<div><span>'+name+'</span><strong>'+count+'</strong></div>'
    function row(p){
      const candidate=options.find(x=>x.id===p.id)
      let controls=''
      if(editable){
        const target=d.service.find(o=>o.id===p.job)
        const canCut=target&&!p.cut&&(p.length>target.length||p.width>target.width)
        if(p.status==='reserved')controls=(canCut?button('cut',p):'')+button('issue',p)+button('release',p)
        else if(p.status==='issued')controls=(p.stage||p.cut)?'':(canCut?button('trim',p):'')+button('restore',p)
        else if(!taken&&candidate)controls=button('reserve',p)
        else if(!candidate)controls='<small>'+t('المقاس أصغر من المطلوب','Too small for selection')+'</small>'
      }
      const best=editable&&!taken&&options[0]?.id===p.id
      return `<li class="oc-row ${p.status}" ${p.status==='issued'?'':'data-piece="'+p.id+'"'} data-stock-id="${p.id}">
        <div><strong><bdi>${p.id}</bdi> · <bdi dir="ltr">${p.length} × ${p.width}</bdi> ${t('مم','mm')}</strong>
        <small>${t('المصدر','Source')} <bdi>${p.order}</bdi> · ${t('رف','Rack')} <bdi>${p.bin}</bdi> · ${money(p.value)}</small>
        ${p.parent?'<small>'+t('من القطعة ','From ')+p.parent+' · '+p.ref+'</small>':''}
        ${p.cut?cutSummary(p.cut):''}</div>
        <span class="oc-status">${p.stage?states[p.stage]:p.cut?t("تم القص","Cut"):states[p.status]}${p.job?' · <bdi>'+p.job+'</bdi>':''}${best?' · '+t('أفضل مقاس','Best fit'):''}</span>
        <div class="oc-controls">${controls}</div></li>`
    }
    const history=s.history.slice().reverse().map(e=>{
      const time=new Date(e.at).toLocaleString(ar?'ar-EG':'en-GB',{dateStyle:'short',timeStyle:'medium',timeZone:'Africa/Cairo'})
      return `<li><strong><bdi>${e.ref}</bdi> · ${actions[e.action]} · <bdi>${e.id}</bdi> · <bdi>${e.job}</bdi></strong>
        <small>${states[e.from]} ${t('←','→')} ${states[e.to]}${e.action==="reject"?" · "+defects(e.result):""} · ${t('أثر التكلفة','Cost impact')} ${money(e.amount)}</small>
        ${e.cut?cutSummary(e.cut)+'<small>'+t('سُمك القص','Kerf')+' '+e.cut.kerf+' mm · '+(e.cut.layout==='length'?t('الطول أولًا','Length first'):t('العرض أولًا','Width first'))+'</small>':''}
        ${e.timeException?'<small>'+t('استثناء وقت · ','Time exception · ')+exceptions[e.timeException]+'</small>':''}
        <small>${t('توقيت القاهرة','Cairo time')} · ${time}</small></li>`
    }).join('')
    const totals=d.costing(d.first,end)
    const access=links.filter(([f])=>page!==f).map(([f,label])=>'<a href="'+f+'#sh500-stock">'+label+'</a>').join('')
    const nextPiece=taken||options[0]
    const preview=nextPiece&&nextPiece.status!=='issued'?
      '<p class="oc-preview">'+t('عند الصرف الكامل للقطعة ','Issuing the whole piece ')+nextPiece.id+t(' تصبح تكلفة المشروع ',' brings project cost to ')+money(totals.actual+nextPiece.value)+t(' والربح ',' and profit to ')+money(totals.profit-nextPiece.value)+'</p>':''
    const display=[...s.pieces].sort((a,b)=>Number(b.id===nextPiece?.id)-Number(a.id===nextPiece?.id))
    const orders=d.service.map(job=>{
      const piece=s.pieces.find(p=>p.job===job.id)
      const minutesCost=totals.shifts.filter(r=>r.job===job.id).reduce((n,r)=>n+Math.round(r.total*100),0)/100
      const material=piece?.status==='issued'?(piece.cut?.charged??piece.value):0
      return `<button type="button" data-ticket="${job.id}" aria-pressed="${job.id===selected}">
        <strong><bdi>${job.id}</bdi> · ${t(job.ar,job.en)}</strong><span><bdi dir="ltr">${job.length} × ${job.width}</bdi> ${t('مم','mm')} · ${piece?states[piece.stage||piece.status]+' '+piece.id:t('يحتاج قطعة','Needs one piece')}</span>
        <span>${t('تكلفة الخامة','Material cost')} · ${money(material)}</span>${minutesCost?'<span>'+t('الوقت','Time')+' · '+money(minutesCost)+' · '+t('إجمالي الأمر','Order total')+' '+money(Math.round((minutesCost+material)*100)/100)+'</span>':''}</button>`
    }).join('')
    const warning=t('تعذرت قراءة الحركات المحلية. أوقفنا التعديل حتى تتوفر بيانات سليمة.','Cannot read local movements. Changes are disabled until valid data is available.')
    const scheduled=editable&&!token&&typeof productionPlan!=='undefined'?productionPlan.savedRows(s):null
    const panels=s.issued.map(p=>{
      const job=d.service.find(o=>o.id===p.job)
      const stage=p.stage||'issued'
      const inspection=quality&&stage==='inspection'?s.history.findLast(e=>e.job===p.job&&e.id===p.id):null
      const round=inspection?' data-inspection-round="'+inspection.ref+'-'+inspection.at+'"':''
      let assignment=''
      if(scheduled&&['issued','working','repair'].includes(stage)){
        const r=scheduled.find(row=>row.id===job.id)
        if(r){
          const worker=productionPlan.crew.find(w=>w.id===r.worker)
          const slot=r.slots[0]
          const start=productionPlan.dates[Math.floor(slot/8)]+' '+String(8+slot%8).padStart(2,'0')+':00'
          assignment='<p class="pp-assignment">'+t('بداية مخططة','Planned start')+' · '+t(worker.ar,worker.en)+' · '+r.machine+' · <bdi>'+start+'</bdi>'+(r.late?t(' · تأخير متوقع',' · Late'):'')+'</p>'
        }else assignment='<p class="pp-assignment">'+t('غير مجدول · راجع الطاقة المتاحة','Unscheduled · Check capacity')+'</p>'
      }
      const next={issued:'start',working:'submit',repair:'resubmit',passed:'close'}[stage]
      const destination=stage==='inspection'?'production.html':'ledger-factory.html'
      let controls=''
      if(editable&&stage!=='closed'){
        if(stage==='issued'&&!p.cut&&(p.length!==job.length||p.width!==job.width)){
          controls=quality?'<a href="ledger-factory.html#sh500-stock">'+t('تسجيل القص في التشغيل','Record cut in production')+'</a>':t('سجّل ناتج القص من صف القطعة قبل التشغيل.','Record the cut on the piece row before starting.')
        }else if(page!==destination)controls='<a href="'+destination+'#sh500-stock">'+(next?stage==='passed'?t('إحالة لمدير الإنتاج للإقفال','Hand off to the production manager'):t('متابعة التشغيل','Continue in production'):t('فتح الفحص','Inspect piece'))+'</a>'
        else if(factory)controls=(stage==='passed'?t('مسؤول الإقفال · مدير الإنتاج','Closed by the production manager'):t('مسؤول التنفيذ · الفني','Assigned to the technician'))+button(next,p)
        else controls=d.checks.map(key=>`<label>${criteria[key]}<select data-check="${key}" required><option value="">${t('اختر النتيجة','Select result')}</option><option value="1">${t('مطابق','Pass')}</option><option value="0">${t('غير مطابق','Fail')}</option></select></label>`).join('')+button('inspect',p)
      }
      if(editable&&factory&&!token&&stage==='passed'&&!finishedJobs.has(job.id)){
        const options=Object.entries(exceptions).map(([code,label])=>'<option value="'+code+'">'+label+'</option>').join('')
        controls='<p>'+timeWarning+'</p><label>'+t('سبب الإقفال الاستثنائي','Reason for exceptional closure')+
          '<select data-time-exception required><option value="">'+t('اختر السبب','Select reason')+'</option>'+options+'</select></label>'+controls
      }
      const exception=s.history.find(e=>e.job===job.id&&e.timeException)
      if(exception)controls='<p>'+t('إقفال بوقت غير مكتمل · ','Closed with incomplete time · ')+exceptions[exception.timeException]+'</p>'
      const reason=p.result?.includes('0')?'<p>'+t('سبب الرفض السابق · ','Last rejection · ')+defects(p.result)+'</p>':''
      return `<section class="oc-job" data-stage="${stage}" data-order="${job.id}"${round}>
        <h4><bdi>${job.id}</bdi> · ${t(job.ar,job.en)} · ${states[stage]}</h4>
        <p><bdi>${p.id}</bdi> · ${t('المقاس المطلوب','Target size')} <bdi dir="ltr">${job.length} × ${job.width}</bdi> ${t('مم','mm')}</p>
        ${assignment}${reason}<div class="oc-controls">${controls}</div></section>`
    }).join('')
    if(quality)return `<div id="sh500-stock" class="oc-desk" tabindex="-1" data-revision="${s.revision}">
      ${pairing()}<div class="oc-top"><h3>${t('فحص أوامر متابعة المعرض','Showroom follow-up inspections')} · SH-500</h3><div>${access}</div></div>
      <p>${t('محاكاة يوم 15 ديسمبر 2026. أي بند غير مطابق يعيد القطعة للإصلاح وتُحسب تكلفة وقت الإصلاح عند تسجيله محليًا.','Demo on 15 Dec 2026. Any failed check sends the piece for repair with time charged when recorded locally.')}</p>
      ${failed?'<p class="oc-error">'+warning+'</p>':panels||'<p>'+t('لا توجد قطع مصروفة للمتابعة. ابدأ بحجز قطعة وصرفها من المخزن.','No follow-up pieces issued. Reserve and issue a piece in the warehouse first.')+'</p>'}
      <p class="oc-note" role="status">${message}</p>
      <details class="oc-log"><summary>${t('سجل الحركات','Movement log')} · ${s.history.length}</summary><ol>${history}</ol></details></div>`
    return `<div id="sh500-stock" class="oc-desk" tabindex="-1" data-revision="${s.revision}">
      ${pairing()}<div class="oc-top"><h3>${title} · SH-500</h3><div>${access}</div></div>
      <p>${(token?t('حركات مشتركة. ','Shared movements. '):t('حركات محلية على هذا المتصفح. ','Local to this browser. '))+t('تاريخ الحركة التجريبي 15 ديسمبر 2026.','Demo posting date 15 Dec 2026.')}</p>
      ${failed?'<p class="oc-error">'+warning+'</p>':''}
      <div class="oc-stats">${stat(t('فعلي','On hand'),s.onHand.length)}${stat(states.available,s.available.length)}${stat(states.reserved,s.reserved.length)}${stat(states.issued,s.issued.length)}</div>
      <p>${t('قيمة المخزون','Stock value')} ${money(s.stockValue)} · ${t('محمّل على الأوامر','Charged to orders')} ${money(s.charged)}</p>
      ${editable&&!token&&window.spareDesk?'<button type="button" data-spares>'+window.spareDesk.label()+'</button>':''}
      ${editable&&!token&&window.openMaintenance?'<button type="button" data-maintenance>'+t('صيانة الماكينات','Machine maintenance')+'</button>':''}
      ${editable&&!token&&window.openExecution?'<button type="button" data-execution>'+t('متابعة التنفيذ','Execution tracking')+'</button>':''}
      ${editable&&window.openProductionPlan?'<button type="button" data-schedule>'+t('جدولة الإنتاج','Production schedule')+'</button>':''}
      ${editable&&window.openSheetPlanner?'<button type="button" data-plan>'+t('تخطيط قص عدة قطع','Plan multiple cuts')+'</button>':''}
      ${current?`<h4>${t('اختر أمر متابعة بعد التسليم','Choose a follow-up order')}</h4>
      <div class="oc-tickets">${orders}</div>
      <p>${t('قطعة MDF واحدة بسمك 18 مم لكل أمر، دون تدوير. الحجز لا يغيّر التكلفة. احجز قطعة أكبر من المقاس المطلوب لإتاحة القص الجزئي. يُحمّل الأمر بالجزء المستخدم والهالك فقط.','One 18 mm MDF piece per order, no rotation. Reservation has no cost. Reserve a larger piece to enable partial issue. Cutting charges only the used part and scrap.')}</p>`:
        '<p>'+t('عرض تاريخي فقط. اختر آخر فترة متاحة لتنفيذ حركة.','Historical view. Select the latest period to make a movement.')+'</p>'}
      ${current?panels:""}
      <p class="oc-note" role="status">${current?message:''}</p>
      ${editable?preview:''}<ul class="oc-rows">${display.map(row).join('')}</ul>
      <div class="oc-stats oc-finance">${stat(t('تكلفة المشروع حتى التاريخ','Project cost to date'),money(totals.actual))}${stat(t('صافي الربح حتى التاريخ','Profit to date'),money(totals.profit))}</div>
      ${s.history.some(e=>e.cut)?'<p class="oc-preview">'+t('إجمالي هالك القص الإضافي','Additional cutting waste')+' · '+area(Math.round(s.scrap*1e6))+' · '+money(s.scrapCost)+'</p>':''}
      <details class="oc-log"><summary>${t('سجل الحركات','Movement log')} · ${s.history.length}</summary>
        <ol>${history||'<li>'+t('لا توجد حركات حجز أو صرف.','No reservations or issues.')+'</li>'}</ol></details>
    </div>`
  }
  function mount(){
    const target=document.querySelector(quality?'#quality-inspection-title':'#warehouse-offcuts h2,#work-orders-title')
    if(!target)return
    const existing=document.getElementById('sh500-stock')
    if(existing)existing.outerHTML=view(d.latest())
    else target.insertAdjacentHTML('afterend',view(d.latest()))
  }
  function restoreControl(control){
    const desk=document.getElementById('sh500-stock')
    if(!desk||document.activeElement!==document.body)return
    const attrs=Object.entries(control.dataset)
    const match=attrs.length&&[...desk.querySelectorAll('button:not(:disabled)')].find(btn=>
      attrs.every(([name,value])=>btn.dataset[name]===value))
    const target=match||desk.querySelector('.oc-note:not(:empty),.oc-error')||desk
    target.tabIndex=match?0:-1
    target.focus({preventScroll:true})
  }
  function openPreview(button,open){
    button.focus({preventScroll:true})
    open()
    // Saving inside a dialog may replace the original opener before close.
    previewDialog()?.addEventListener('close',()=>restoreControl(button),{once:true})
  }
  function refresh(focusId){
    const old=document.getElementById('sh500-stock')
    const box=old?.getBoundingClientRect()
    const active=document.activeElement
    const drafts=new Map()
    for(const panel of old?.querySelectorAll('[data-inspection-round]')||[]){
      const fields=new Map([...panel.querySelectorAll('select[data-check]')].map(field=>[field.dataset.check,{value:field.value,focused:field===active}]))
      drafts.set(panel.dataset.order+':'+panel.dataset.inspectionRound,fields)
    }
    mount()
    window.dispatchEvent(new Event('offcut-update'))
    const next=document.getElementById('sh500-stock')
    if(!next)return
    for(const panel of next.querySelectorAll('[data-inspection-round]')){
      const fields=drafts.get(panel.dataset.order+':'+panel.dataset.inspectionRound)
      if(!fields)continue
      for(const field of panel.querySelectorAll('select[data-check]')){
        const draft=fields.get(field.dataset.check)
        if(!draft)continue
        field.value=draft.value
        if(draft.focused&&!focusId)field.focus({preventScroll:true})
      }
    }
    if(focusId){
      const row=next.querySelector('[data-stock-id="'+focusId+'"]')
      const note=next.querySelector('.oc-note')
      const focus=note.textContent?note:row||next
      focus.tabIndex=-1
      focus.focus({preventScroll:true})
      focus.scrollIntoView({block:'center'})
    }else{
      if(old?.contains(active)&&active.matches('button'))restoreControl(active)
      if(box&&box.top<innerHeight&&box.bottom>0)window.scrollBy(0,next.getBoundingClientRect().top-box.top)
    }
  }
  async function post(entry,revision,expectedTime){
    const batch=Array.isArray(entry)
    if(batch&&(token||!entry.length))return
    if(busy||failed||!ready||outage)return
    busy=true
    const save=()=>{
      const log=read()
      if(log.length!==revision)throw Error('stale')
      if(entry.action==='close'){
        if(typeof execution==='undefined'||localStorage.getItem(execution.key)!==expectedTime)throw Error('stale')
        timeRows(log)
        if(finishedJobs.has(entry.job)===Boolean(entry.timeException))throw Error('stale')
      }
      if(entry.action==='start'&&typeof execution!=='undefined'){
        try{
          const config=JSON.parse(localStorage.getItem(productionPlan.key))||productionPlan.defaults()
          entry.baseline=execution.baseline({...d.replay(log),outages:serviceLog(timeRows(log)).outages},entry.job,config)
        }catch{entry.baseline=null}
      }
      const updated=log.concat(entry)
      const state=d.replay(updated)
      const times=timeRows(updated)
      const service=serviceLog(times)
      localStorage.setItem(key,JSON.stringify(updated))
      d.loadJournal(updated,times,service)
      const last=state.history.at(-1)
      message=batch?
        t('نُفّذت خطة القص · ','Plan posted · ')+state.history[revision].ref+' – '+last.ref+' · '+t('أثر التكلفة ','Cost impact ')+money(state.history.slice(revision).reduce((v,e)=>v+e.amount,0)):
        last.ref+' · '+actions[last.action]+' · '+last.id+' · '+last.job+' · '+t('أثر التكلفة ','Cost impact ')+money(last.amount)
    }
    try{
      if(token)await publish(entry,revision)
      else if(navigator.locks)await navigator.locks.request(key,save)
      else save()
    }catch(error){
      sync()
      message=error.message==='stale'?t('تغيّر الرصيد. راجع الحالة الجديدة ثم أعد المحاولة.','Stock changed. Review the new balance and retry.'):t('لم تُحفظ الحركة. تحقق من حالة القطعة والتخزين المحلي.','Movement not saved. Check the piece and local storage.')
    }finally{busy=false;refresh(batch?entry[0].id:entry.id)}
  }
  document.addEventListener('click',e=>{
    const btn=e.target.closest('#sh500-stock button')
    if(!btn||busy)return
    if(btn.hasAttribute('data-spares')&&!token){window.spareDesk.open();return}
    if(btn.hasAttribute('data-maintenance')&&!token){
      openPreview(btn,()=>window.openMaintenance(key,factory))
      return
    }
    if(btn.hasAttribute('data-execution')&&!token){
      openPreview(btn,()=>window.openExecution(key,factory))
      return
    }
    if(btn.hasAttribute('data-schedule')){
      openPreview(btn,()=>window.openProductionPlan(d.stockAt(),!!token))
      return
    }
    if(btn.hasAttribute('data-plan')){
      const snapshot=d.stockAt()
      openPreview(btn,()=>window.openSheetPlanner(d,snapshot,!!token,entries=>post(entries,snapshot.revision)))
      return
    }
    if(btn.dataset.pair)return pair(btn.dataset.pair,btn)
    let {ticket,move,id,job}=btn.dataset
    if(ticket){
      selected=ticket;message=''
      refresh()
      document.querySelector('[data-ticket="'+ticket+'"]')?.focus({preventScroll:true})
      return
    }
    if(!move)return
    const rev=Number(btn.closest('.oc-desk').dataset.revision)
    const p=d.stockAt().pieces.find(p=>p.id===id)
    if(move==='cut'||move==='trim'){openPreview(btn,()=>openCut(p,move,rev));return}
    let result
    if(move==='inspect'){
      const fields=[...btn.closest('.oc-job').querySelectorAll('select')]
      const missing=fields.find(field=>!field.value)
      if(missing){missing.focus();missing.reportValidity();return}
      result=fields.map(field=>field.value).join('')
      move=result==='111'?'approve':'reject'
      if(!confirm(job+' · '+id+' · '+actions[move]+(move==='reject'?' · '+defects(result):'')))return
    }
    if(move==='start'&&!confirm(job+' · '+id+'\n'+t('بعد بدء التشغيل لا يمكن رد القطعة للمخزن كقطعة سليمة.','Starting production prevents an intact return to stock.')))return
    if(move==='close'){
      const field=btn.closest('.oc-job').querySelector('[data-time-exception]')
      if(field&&!field.value){field.focus();field.reportValidity();return}
      const timeException=field?.value
      const snapshot=timeSnapshot
      const detail=timeException?'\n'+timeWarning+'\n'+exceptions[timeException]:''
      if(!confirm(actions.close+' · '+job+' · '+id+detail))return
      return post({action:move,id,job,at:Date.now(),...(timeException?{timeException}:{})},rev,snapshot)
    }
    if(move==='issue'||move==='restore'){
      const sign=move==='issue'?'+':'−'
      if(!confirm(actions[move]+' · '+id+' · '+job+'\n'+t('تغيّر تكلفة المشروع ','Project cost change ')+sign+p.value+' '+t('ج.م','EGP')))return
    }
    post({action:move,id,job,at:Date.now(),result},rev)
  })
  function reload(){
    if(token)return poll()
    const previous=JSON.stringify(d.stockAt().history)
    const wasFailed=failed
    sync()
    if(wasFailed!==failed||previous!==JSON.stringify(d.stockAt().history)){
      invalidatePreview()
    }
  }
  function invalidatePreview(){
    const preview=previewDialog()
    preview?.close()
    message=preview?t('تغيّرت البيانات. أُغلقت المعاينة، راجع الحالة الجديدة.','Data changed. Preview closed. Review the latest state.'):''
    refresh()
  }
  function syncTime(){
    if(token)return
    sync()
    refresh()
  }
  window.addEventListener('execution-updated',syncTime)
  window.addEventListener('production-plan-saved',()=>refresh())
  window.addEventListener('storage',e=>{
    if(e.storageArea&&e.storageArea!==localStorage)return
    const plan=typeof productionPlan!=='undefined'&&e.key===productionPlan.key
    const local=e.key===key||(typeof execution!=='undefined'&&e.key===execution.key)||
      (typeof maintenance!=='undefined'&&e.key===maintenance.key)
    if(e.key!==null&&!plan&&(token||!local))return
    sync()
    invalidatePreview()
  })
  window.addEventListener('pageshow',reload)
  window.offcutDesk={view}
  mount()
  if(endpoint){
    setInterval(poll,5000)
    window.addEventListener('online',poll)
    window.addEventListener('focus',poll)
    document.addEventListener('visibilitychange',poll)
    poll()
  }
})()
