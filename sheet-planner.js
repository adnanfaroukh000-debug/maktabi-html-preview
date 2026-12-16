// Guillotine nesting for matching 18 mm MDF. All dimensions in mm, ranks use mm².
const sheetPlanner=(()=>{
  const model=typeof showroom==='undefined'?require('./showroom.js'):showroom
  const board={length:2500,width:1200,value:model.rates.paid}
  const area=p=>p.length*p.width
  const sum=(xs,f)=>xs.reduce((s,x)=>s+f(x),0)
  const compare=(compact)=>(a,b)=>a.buy-b.buy||a.newArea-b.newArea||
    (compact?a.roots.length-b.roots.length:0)||a.loss-b.loss||
    a.roots.length-b.roots.length||a.opened-b.opened||a.cuts-b.cuts
  function place(state,p,part,layout,kerf,min){
    const fresh=!p.root
    const root=p.root||p.id
    const exact=part.length===p.length&&part.width===p.width
    let split=null,discard=[]
    if(!exact){
      split=model.cutPlan(p,part,{layout,kerf})
      discard=split.parts.filter(x=>Math.min(x.length,x.width)<min||x.value<=0).map(x=>x.tag)
      if(discard.length)split=model.cutPlan(p,part,{layout,kerf,discard})
    }
    const strips=(split?.parts||[]).map(x=>({...x,root,bought:p.bought,x:p.x+x.x,y:p.y+x.y}))
    const rest=state.free.filter(x=>x!==p).concat(strips.filter(x=>x.keep))
    const step={id:p.id,root,job:part.id,x:p.x,y:p.y,length:part.length,width:part.width,
      rotated:part.rotated,layout,kerf,discard,exact,loss:split?.scrap||0,charge:split?.charged??p.value,
      rejected:strips.filter(x=>!x.keep),children:strips.filter(x=>x.keep)}
    return {free:rest,steps:state.steps.concat(step),roots:fresh?state.roots.concat(p):state.roots,
      buy:state.buy+Number(fresh&&p.bought),newArea:state.newArea+(p.bought?area(part):0),
      opened:state.opened+(fresh?area(p):0),loss:state.loss+step.loss,
      cuts:state.cuts+Number(p.length>part.length)+Number(p.width>part.width)}
  }
  function optimize(stock,jobs,{kerf=3,min=50,rotate=false,compact=false}={}){
    if(!Number.isInteger(kerf)||kerf<0||kerf>10||!Number.isInteger(min)||min<1||min>500)throw Error('settings')
    if(!jobs.length||jobs.length>12||new Set(jobs.map(j=>j.id)).size!==jobs.length)throw Error('count')
    for(const j of jobs){
      if(![j.length,j.width].every(v=>Number.isInteger(v)&&v>0))throw Error('size')
      if(!(j.length<=board.length&&j.width<=board.width)&&!(rotate&&j.width<=board.length&&j.length<=board.width))throw Error('oversize')
    }
    const free=stock.filter(p=>p.status==='available').map(p=>({...p,x:0,y:0,bought:false}))
    let states=[{free,steps:[],roots:[],buy:0,newArea:0,opened:0,loss:0,cuts:0,pending:[...jobs].sort((a,b)=>area(b)-area(a))}]
    // Explore every order for the live tickets. Larger what-if lists use bounded beam search.
    const rank=compare(compact)
    for(let i=0;i<jobs.length;i++){
      const next=[]
      for(const state of states){
        const candidates=state.free.concat({...board,id:'NEW-'+(state.buy+1),x:0,y:0,bought:true})
        const pending=jobs.length<=3?state.pending:state.pending.slice(0,1)
        for(const job of pending){
          const versions=[job]
          if(rotate&&job.length!==job.width)versions.push({...job,length:job.width,width:job.length,rotated:true})
          for(const part of versions){
            const seen=new Set()
            for(const p of candidates){
              if(p.length<part.length||p.width<part.width)continue
              const key=[p.length,p.width,p.bought,!!p.root,p.value].join('/')
              if(seen.has(key))continue
              seen.add(key)
              const layouts=p.length===part.length||p.width===part.width?['length']:['length','width']
              for(const layout of layouts){
                const child=place(state,p,part,layout,kerf,min)
                child.pending=state.pending.filter(j=>j!==job)
                next.push(child)
              }
            }
          }
        }
      }
      if(!next.length)throw Error('no-layout')
      next.sort(rank)
      states=jobs.length<=3?next:next.slice(0,40)
    }
    const best=states[0]
    best.kept=best.free.filter(p=>p.root)
    best.used=sum(best.steps,area)
    best.returned=sum(best.kept,area)
    best.charge=sum(best.steps,x=>Math.round(x.charge*100))/100
    if(best.opened!==best.used+best.returned+best.loss)throw Error('balance')
    return best
  }
  // Emit existing stock events only. New boards are proposals until received.
  function events(plan,at){
    if(plan.buy||plan.steps.some(s=>s.rotated))throw Error('preview only')
    return plan.steps.flatMap(s=>{
      const common={job:s.job,id:s.id,at}
      return [{...common,action:'reserve'},s.exact?{...common,action:'issue'}:
        {...common,action:'cut',layout:s.layout,kerf:s.kerf,discard:s.discard}]
    })
  }
  return {optimize,events,board}
})()
if(typeof module!=='undefined')module.exports=sheetPlanner

if(typeof document!=='undefined')window.openSheetPlanner=function(d,s,paired,commit){
  const engine=sheetPlanner,ar=document.documentElement.lang==='ar'
  const t=(a,b)=>ar?a:b
  const n=v=>v.toLocaleString('en-US',{maximumFractionDigits:2})
  const area=v=>'<bdi>'+(v/1e6).toLocaleString('en-US',{maximumFractionDigits:6})+'</bdi> '+t('م²','m²')
  const money=v=>'<bdi>'+n(v)+'</bdi> '+t('ج.م','EGP')
  const size=p=>'<bdi dir="ltr">'+p.length+' × '+p.width+'</bdi>'
  const freeJobs=d.service.filter(job=>!s.pieces.some(p=>p.job===job.id))
  const dialog=document.createElement('dialog')
  dialog.className='sp-dialog'
  dialog.setAttribute('aria-labelledby','sp-title')
  dialog.innerHTML=`<form>
   <header><h2 id="sp-title">${t('تخطيط تقطيع الألواح','Panel cutting planner')}</h2><button type="button" data-close aria-label="${t('إغلاق','Close')}">×</button></header>
   <p>${t('ألواح MDF بسُمك 18 مم. اللوح الجديد','18 mm MDF. New panel')} ${size(engine.board)} ${t('مم بسعر تقديري','mm at an estimated')} ${money(engine.board.value)}. ${t('الأولوية للبواقي المتاحة، دون المحجوز أو المصروف.','Available offcuts are preferred. Reserved and issued pieces are excluded.')}</p>
   <div class="sp-fields">
    <label>${t('المطلوب','Demand')}<select name="mode"><option value="live">${t('أوامر المتابعة','Follow-up orders')}</option><option value="custom">${t('مقاسات للتجربة','Custom estimate')}</option></select></label>
    <label>${t('مسار القص (مم)','Kerf (mm)')}<input name="kerf" value="3" inputmode="numeric"></label>
    <label>${t('أقل ضلع يُحفظ (مم)','Minimum strip side (mm)')}<input name="min" value="50" inputmode="numeric"></label>
   </div>
   <div class="sp-jobs">${freeJobs.map(j=>`<label><input type="checkbox" name="job" value="${j.id}" checked><span><bdi>${j.id}</bdi> · ${ar?j.ar:j.en}<br>${size(j)}</span></label>`).join('')||t('كل الأوامر محجوزة أو مصروفة. جرّب مقاسات مخصصة.','All orders are assigned. Try a custom estimate.')}</div>
   <section class="sp-custom" hidden>
    <p>${t('حتى 12 قطعة. أدخل الأطوال والعروض بالمليمتر. المقاسات المخصصة للتقدير فقط.','Up to 12 pieces. Enter length and width in mm. Estimates only.')}</p>
    <div class="sp-list"></div>
    <button type="button" data-add>+ ${t('إضافة مقاس','Add size')}</button>
    <label><input type="checkbox" name="rotate"> ${t('السماح بالتدوير إذا سمح اتجاه العروق','Allow rotation if grain permits')}</label>
   </section>
   <button class="sp-go" type="submit">${t('احسب خطط القص','Calculate plans')}</button>
   <p class="sp-error" role="alert"></p><div class="sp-results"></div>
  </form>`
  document.body.append(dialog)
  const $=q=>dialog.querySelector(q)
  const form=$('form'),fields=form.elements,out=$('.sp-results')
  let selected=null
  const int=el=>{
    const raw=el.value.trim().replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632)
    return /^\d+$/.test(raw)?Number(raw):NaN
  }
  function invalidate(){
    out.replaceChildren()
    selected=null
    $('.sp-error').textContent=''
  }
  function add(){
    if($('.sp-list').children.length>=12)return
    const row=document.createElement('div')
    row.className='sp-size'
    row.innerHTML=`<label>${t('الطول','Length')}<input name="len" value="600" inputmode="numeric"></label>
    <label>${t('العرض','Width')}<input name="wid" value="400" inputmode="numeric"></label>
    <label>${t('العدد','Qty')}<input name="qty" value="2" inputmode="numeric"></label>
    <button type="button" aria-label="${t('حذف المقاس','Remove size')}">×</button>`
    row.querySelector('button').onclick=()=>{row.remove();invalidate()}
    $('.sp-list').append(row)
    invalidate()
  }
  function diagram(root,plan){
    const selected=plan.steps.filter(p=>p.root===root.id)
    const kept=plan.kept.filter(p=>p.root===root.id)
    function rect(p,label,color){
      const font=Math.min(p.width*.48,p.length/Math.max(1,label.length)*1.3,root.length/17)
      return `<rect x="${p.x}" y="${p.y}" width="${p.length}" height="${p.width}" fill="${color}" stroke="#fff" stroke-width="2"/>
       <text x="${p.x+p.length/2}" y="${p.y+p.width/2}" font-size="${font}" dominant-baseline="middle" text-anchor="middle" fill="white">${label}</text>`
    }
    return `<section class="sp-sheet"><h4><bdi>${root.id}</bdi> · ${size(root)} · ${root.bought?t('شراء مقترح','Proposed purchase'):t('رف ','Rack ')+root.bin}</h4>
      <svg dir="ltr" role="img" aria-label="${root.id}" viewBox="0 0 ${root.length} ${root.width}"><rect width="100%" height="100%" fill="#c86528"/>
       ${selected.map(p=>rect(p,p.job,'#801d43')).join('')}${kept.map(p=>rect(p,p.id,'#166751')).join('')}
      </svg>
      ${selected.map(p=>`<div><bdi>${p.job}</bdi> · ${size(p)} ${p.rotated?t('مدوّرة','rotated'):''} · ${money(p.charge)}</div>`).join('')}
      <p>${t('يتبقى','Kept')} · ${kept.map(k=>'<bdi>'+k.id+'</bdi> '+size(k)).join(' · ')||t('لا شيء','None')}</p></section>`
  }
  function calculate(){
    invalidate()
    const custom=fields.mode.value==='custom'
    const jobs=[]
    const fail=msg=>{$('.sp-error').textContent=msg}
    if(custom){
      for(const row of $('.sp-list').children){
        const [length,width,count]=[...row.querySelectorAll('input')].map(int)
        if(![length,width,count].every(v=>Number.isSafeInteger(v)&&v>0)||jobs.length+count>12)
          return fail(t('أدخل أعدادًا صحيحة موجبة بحد أقصى 12 قطعة إجمالًا.','Use positive integers and at most 12 pieces in total.'))
        for(let i=0;i<count;i++)jobs.push({id:'P'+(jobs.length+1),length,width})
      }
    }else{
      for(const job of freeJobs)if(form.querySelector('[value="'+job.id+'"]').checked)jobs.push(job)
    }
    if(!jobs.length)return fail(t('اختر أمرًا أو أضف مقاسًا أولًا.','Select an order or add a size.'))
    const opts={kerf:int(fields.kerf),min:int(fields.min),rotate:custom&&fields.rotate.checked}
    let choices,base
    try{
      choices=[false,true].map(compact=>engine.optimize(s.available,jobs,{...opts,compact}))
      base=engine.optimize([],jobs,opts)
    }catch(e){
      if(e.message==='oversize')return fail(t('مقاس مطلوب لا يتسع له اللوح. راجع الأبعاد واتجاه العروق.','A piece does not fit the board. Check dimensions and grain direction.'))
      return fail(t('مسار القص من 0 إلى 10 مم وأقل ضلع من 1 إلى 500 مم بأعداد صحيحة.','Use whole mm: kerf 0–10, minimum side 1–500.'))
    }
    function show(index){
      const plan=choices[index]
      selected=null
      const saved=base.buy-plan.buy
      const canPost=!custom&&!paired&&!plan.buy
      const info=custom?t('مقاسات تقديرية فقط. لا تغيير في المخزون.','Estimate only. Stock is unchanged.'):
        plan.buy?t('لا تكفي البواقي. راجع الشراء قبل التنفيذ. لم يتم إصدار طلب شراء.','Offcuts are insufficient. Review purchasing before posting. No purchase order was created.'):
        paired?t('الخطة للعرض في السجل المشترك. نفّذ الخطوات من حركات المخزن.','Preview in shared mode. Use individual warehouse movements to execute the steps.'):
        t('التأكيد يسجل الحجز والصرف والقص لكل الأوامر المحددة. لا يمكن رد قطعة مقصوصة كاملة.','Confirmation records reservations, issues and cuts for all selected orders. A cut piece cannot be restored intact.')
      out.innerHTML=`<h3>${t('مقارنة الخطط','Compare plans')}</h3>
       <div class="sp-options">${choices.map((p,i)=>`<button type="button" data-choice="${i}" aria-pressed="${index===i}"><strong>${i?t('أقل عدد مصادر','Fewer source panels'):t('أقل هالك','Lower waste')}</strong>
       <span>${t('المصادر','Sources')} ${p.roots.length} · ${t('شراء','Buy')} ${p.buy}</span>
       <span>${t('هالك','Waste')} ${area(p.loss)}</span><span>${t('تكلفة الأجزاء','Parts cost')} ${money(p.charge)}</span></button>`).join('')}</div>
       <p class="sp-saving">${t('ألواح جديدة بدون بواقي','New sheets without offcuts')} ${base.buy} · ${t('بعد إعادة الاستخدام','After reuse')} ${plan.buy}<br>
       ${t('قيمة الشراء المطلوبة','Purchase needed')} ${money(plan.buy*engine.board.value)} · ${t('شراء متجنَّب','Avoided purchasing')} ${money(saved*engine.board.value)}</p>
       <p>${t('التوفير في الشراء لا يُضاف إلى الربح. المقارنة بين الخطط المحسوبة، وقد تتوفر ترتيبات أخرى.','Avoided purchases are not extra profit. Other arrangements may exist beyond these calculated plans.')}</p>
       <p class="sp-legend"><span>${t('مطلوب','Parts')} ${area(plan.used)}</span><span>${t('صالح للمخزن','Reusable')} ${area(plan.returned)}</span><span>${t('هالك','Waste')} ${area(plan.loss)}</span></p>
       <div class="sp-boards">${plan.roots.map(r=>diagram(r,plan)).join('')}</div>
       <h3>${t('ترتيب التشغيل','Cut sequence')}</h3>
       <ol>${plan.steps.map(p=>`<li><bdi>${p.id} → ${p.job}</bdi> · ${p.exact?t('صرف بالمقاس','Exact fit'):p.layout==='length'?t('الطول أولًا','Length first'):t('العرض أولًا','Width first')} · ${area(p.loss)} ${t('هالك','waste')}${p.discard.length?' · '+t('استبعاد ','Discard ')+p.discard.join(', '):''}</li>`).join('')}</ol>
       <p>${info}</p>${canPost?`<button type="button" class="sp-post">${t('تأكيد تنفيذ الخطة','Confirm execution')} · ${money(plan.charge)}</button>`:''}`
      if(canPost)selected=plan
      for(const button of out.querySelectorAll('[data-choice]'))button.onclick=()=>show(Number(button.dataset.choice))
      if(canPost)$('.sp-post').onclick=()=>{
        if(!selected||!confirm(t('تأكيد الصرف والقص لكل الأوامر المحددة؟','Confirm issue and cutting for all selected orders?')))return
        const entries=engine.events(selected,Date.now())
        selected=null
        dialog.close()
        commit(entries)
      }
    }
    show(0)
  }
  fields.mode.onchange=()=>{
    const custom=fields.mode.value==='custom'
    $('.sp-jobs').hidden=custom
    $('.sp-custom').hidden=!custom
    if(custom&&!$('.sp-list').children.length)add()
    invalidate()
  }
  form.oninput=invalidate
  form.onsubmit=e=>{e.preventDefault();calculate()}
  $('[data-close]').onclick=()=>dialog.close()
  $('[data-add]').onclick=add
  dialog.onclose=()=>dialog.remove()
  if(freeJobs.length)calculate()
  else {fields.mode.value='custom';fields.mode.onchange()}
  dialog.showModal()
}
