// Render from the same posting dates and production sheets as the owner metrics.
function ownerCosts(d,start,end,t,date){
  const c=d.costing(start,end),r=d.rates
  const n=v=>v===0?"0":v==null?'—':v.toLocaleString('en-US',{maximumFractionDigits:2})
  const num=(v,suffix='')=>'<bdi dir="ltr">'+n(v)+(v==null?'':suffix)+'</bdi>'
  const signed=v=>'<bdi dir="ltr" class="'+(v<0?'loss':v>0?'gain':'')+'">'+(v>0?'+':'')+n(v)+'</bdi>'
  const eq=expr=>'<bdi dir="ltr">'+expr+'</bdi>'
  const money=t('ج.م','EGP')
  const total=fn=>c.jobs.reduce((s,b)=>s+fn(b),0)
  const names={
    price:t('زيادة سعر الشراء','Purchase price'),
    waste:t('الهالك فوق المسموح','Excess waste'),
    labour:t('ساعات العمالة الإضافية','Extra labour hours'),
    logistics:t('وفر النقل والتركيب','Transport & installation savings'),
    remake:t('إعادة التصنيع','Remakes'),
    admin:t('مصروفات الإدارة','Administration')
  }
  const formulas={
    price:n(total(b=>b.quotedBoards))+' × ('+n(r.paid)+' − '+n(r.quote)+')',
    waste:'('+n(c.waste)+' − '+n(c.allowed)+') × '+n(r.paid/r.area),
    labour:'('+n(total(b=>b.hours))+' − '+n(total(b=>b.plannedHours))+') × '+n(r.hour),
    logistics:n(total(b=>b.plannedFreight))+' − '+n(total(b=>b.actual[2])),
    remake:n(c.remakes)+' × '+n(r.remake),
    admin:n(d.admin.budget)+' − '+n(d.admin.actual)
  }
  const max=Math.max(1,...Object.values(c.drivers).map(Math.abs))
  function driver([key,v]){
    const ref=key==='admin'?'OH-01':c.jobs.filter(b=>key!=='remake'||b.remakes).map(b=>'<a href="#sheet-'+b.id+'">'+b.id+'</a>').join(' · ')
    const units={
      price:t('ألواح × فرق سعر اللوح','Boards × rate difference'),
      waste:t('مساحة زائدة × تكلفة المتر المربع','Excess m² × actual rate'),
      labour:t('ساعات زائدة × أجر الساعة','Extra hours × hourly rate'),
      logistics:t('الموازنة − الفعلي','Budget − actual'),
      remake:t('قطع × سعر خارجي شامل','Pieces × contractor rate'),
      admin:t('الموازنة − الفعلي','Budget − actual')
    }
    return `<details class="cv-driver" data-driver="${key}"><summary><span>${names[key]}</span>
    <i aria-hidden="true"><em class="${v>0?'saving':''}" style="width:${Math.abs(v)*100/max}%"></em></i>${signed(v)}</summary>
    <p>${units[key]} · ${eq(formulas[key])}</p><p>${ref}</p></details>`
  }
  const metric=(key,name,v)=>`<div data-cv="${key}"><span>${name}</span><strong>${v}</strong></div>`
  function overview(){
    if(!c.jobs.length&&!c.hasAdmin)return '<p>'+t('لا توجد تسليمات أو مصروفات إدارة في الفترة. تظهر التكاليف عند تسليم الدفعة.','No deliveries or administration charges in this period. Job costs post on delivery.')+'</p>'
    return `<div class="cv-metrics">
    ${metric('planned',t('التكلفة المقدّرة','Planned cost'),num(c.planned))}
    ${metric('actual',t('التكلفة الفعلية','Actual cost'),num(c.actual))}
    ${metric('planProfit',t('الربح المتوقع','Planned profit'),num(c.plannedProfit))}
    ${metric('profit',t('الربح الفعلي','Actual profit'),num(c.profit))}
    </div>
    <p>${t('المبيعات','Sales')} ${num(c.sales)} · ${t('التكلفة تشمل مصروفات الإدارة المسجلة في الفترة.','Cost includes administration posted in the period.')}</p>
    <div class="cv-total">${t('فرق الربح عن الموازنة','Profit vs budget')} ${signed(c.delta)}</div>
    <p>${t('افتح البند لمراجعة الحساب. السالب يخفض الربح والموجب يرفعه.','Expand a line to check the calculation. Negative values reduce profit, positive values increase it.')}</p>
    ${Object.entries(c.drivers).filter(([k])=>k==='admin'?c.hasAdmin:c.jobs.length).map(driver).join('')}
    <p>${t('هامش صافي الربح = الربح ÷ المبيعات','Net margin = profit ÷ sales')} ${num(c.margin,'%')} · ${t('نسبة الربح إلى التكلفة','Markup on total cost')} ${num(c.markup,'%')}</p>`
  }
  const area=t('م²','m²')
  const line=(name,v)=>`<div><dt>${name}</dt><dd>${v}</dd></div>`
  function production(){
    if(!c.jobs.length)return ''
    const cap=c.allowed/c.plannedArea*100
    return `<div class="cv-floor">
    <h4>${t('الهالك وإعادة التصنيع','Waste & remakes')}</h4>
    <div class="cv-metrics">
      ${metric('wasteRate',t('نسبة الهالك','Waste rate'),num(c.rate,'%'))}
      ${metric('scrap',t('قيمة الهالك كله','All waste'),num(c.wasteCost))}
      ${metric('excess',t('تكلفة الهالك الزائد','Excess waste cost'),num(-c.drivers.waste||0))}
      ${metric('redo',t('تكلفة إعادة التصنيع','Remake cost'),num(c.remakeCost))}
    </div>
    <p>${t('المخطط','Plan')} · ${eq(n(c.allowed)+' / '+n(c.plannedArea))} ${area} (${num(cap,'%')})</p>
    <p>${t('الفعلي','Actual')} · ${eq(n(c.waste)+' / '+n(c.used))} ${area} (${num(c.rate,'%')})</p>
    <p>${t('الهالك ضمن الخامات، وإعادة التصنيع ضمن تكلفة المبيعات. فرق الربح يشمل الزيادة فقط، ولا تُضاف القيم مرتين.','Waste is included in materials and remakes in cost of sales. Only the excess affects the variance. Neither is added twice.')}</p>
    <details class="cv-method"><summary>${t('كيف فُصل أثر السعر عن الهالك؟','How are price and waste separated?')}</summary>
      <p>${t('المساحة المفيدة','Usable output')} ${num(c.used-c.waste)} ${area} · ${t('مساحة اللوح','Board area')} ${num(r.area)} ${area} · ${t('تكلفة المتر الفعلية','Actual cost per m²')} ${num(r.paid/r.area)} ${money}</p>
      <p>${t('حُسب فرق السعر على الألواح المخطط شراؤها فقط. الهالك الزائد يُقيّم بسعر المتر الفعلي. لم تتغير تكلفة مخزون البداية.','Price change applies only to planned purchases. Extra waste uses the actual rate per square metre. Opening stock is unchanged.')}</p>
      <p>${t('فرق سعر اللوح','Board price change')} · ${eq(n(r.paid)+' − '+n(r.quote)+' = '+n(r.paid-r.quote))} ${money} · SUP-01</p>
      <p>${t('الهالك الزائد','Extra waste')} · ${eq(n(c.waste-c.allowed)+' × '+n(r.paid/r.area)+' = '+n(-c.drivers.waste||0))} ${money}</p>
    </details></div>`
  }
  function job(b){
    const direct=b.actual.reduce((x,y)=>x+y,0)
    const planned=b.planned.reduce((x,y)=>x+y,0)
    const hours=eq(n(b.hours)+' × '+n(r.hour)+' = '+n(b.actual[1]))
    const pickup=eq(n(b.transport)+' + '+n(b.install)+' = '+n(b.actual[2]))
    const materials=eq(n(b.opening)+' × '+n(r.opening)+' + '+n(b.used-b.opening*r.area)+' × '+n(r.paid/r.area)+' = '+n(b.actual[0]))
    const parts=[
      [t('الخامات','Materials'),materials],
      [t('ساعات العمل × الأجر','Hours × rate'),hours],
      [t('النقل + التركيب','Transport + installation'),pickup],
      [t('إعادة التصنيع','Remakes'),eq(b.remakes+' × '+n(r.remake)+' = '+n(b.actual[3]))]
    ]
    return `<details class="cv-job" id="sheet-${b.id}" data-order="${b.id}"><summary><bdi>${b.id}</bdi> · ${b.qty} ${t('قطعة','pieces')} · ${num(direct)} ${money}</summary>
      <p><bdi>${b.invoice}</bdi> · ${date(b.date)} · ${t('بدون مصروفات الإدارة','Excludes administration')}</p>
      <dl>
      ${line(t('تكلفة الدفعة المقدّرة','Planned batch cost'),num(planned))}
      ${line(t('الخامات المقدّرة · ألواح مخزون + شراء','Planned materials · stock + purchases'),eq(b.opening+' × '+n(r.opening)+' + '+b.quotedBoards+' × '+n(r.quote)+' = '+n(b.planned[0])))}
      ${line(t('العمالة المقدّرة','Planned labour'),eq(b.plannedHours+' × '+n(r.hour)+' = '+n(b.planned[1])))}
      ${line(t('النقل والتركيب المقدّران','Planned logistics'),num(b.planned[2]))}
      ${line(t('المساحة المفيدة + الهالك الفعلي','Usable area + actual waste'),eq(b.good+' + '+b.waste+' = '+b.used)+' '+area)}
      ${line(t('الهالك المسموح','Waste allowance'),num(b.plannedWaste)+' '+area)}
      ${parts.map(([name,amount],i)=>line(name+' <small>'+eq(b.invoice+'-'+(i+1))+'</small>',amount)).filter((_,i)=>b.actual[i]).join('')}
      ${line(t('متوسط تكلفة القطعة','Mean cost per piece'),eq(n(direct)+' ÷ '+b.qty+' = '+n(b.unitCost)))}
      ${line(t('مجمل ربح الدفعة','Batch gross profit'),eq(n(b.sale)+' − '+n(direct)+' = '+n(b.sale-direct)))}
      </dl>
      <p>${t('معادلة الخامات الفعلية تجمع تكلفة ألواح البداية وتكلفة المساحة المشتراة بالمتر المربع.','Actual materials combine opening boards and purchased area in square metres.')}</p>
      </details>`
  }
  function rework(){
    if(!c.quality.length||(!c.remakes&&!c.payment&&c.quality.every(e=>e[0]<start)))return ''
    const failed=c.quality[0]
    const events=c.quality.map(([when,id,,qty,a,b])=>[when,id,t(a,b)+' · '+qty])
    if(c.payment)events.push([c.payment[0],c.payment[1],t('سداد للمصنّع الخارجي','Paid to contractor')+' · '+n(c.payment[3])])
    if(c.remakes)events.push([c.jobs.find(b=>b.remakes).date,c.jobs.find(b=>b.remakes).invoice+'-4',t('تسجيل التكلفة عند التسليم','Cost posted on delivery')+' · '+n(c.remakeCost)])
    return `<div class="cv-qa">
    <h4>${t('مسار القطع المرفوضة','Rejected pieces')} · WO-02</h4>
    <ol>${events.sort((a,b)=>a[0].localeCompare(b[0])).map(([when,id,label])=>'<li><bdi>'+id+'</bdi> · '+date(when)+'<br>'+label+'</li>').join('')}</ol>
    <p>${c.remakes?t('تكلفة خارجية شاملة الخامات والعمل','External cost including materials and labour')+' · '+eq(failed[3]+' × '+n(r.remake)+' = '+n(c.remakeCost))+' '+money:
      c.payment?t('دُفعت التكلفة ولم تُحمّل بعد على المبيعات.','Paid, pending recognition on delivery.'):t('بانتظار إعادة الفحص.','Awaiting reinspection.')}</p>
    </div>`
  }
  function trace(){
    if(!c.jobs.length&&!c.hasAdmin)return ''
    return `<div class="cv-sheets"><h4>${t('تفاصيل التكلفة حسب أمر التشغيل','Job costing sheets')}</h4>
      ${c.jobs.map(job).join('')}
      ${c.hasAdmin?'<p>OH-01 · '+date(d.admin.date)+' · '+t('مصروفات إدارة مستقلة','Separate administration expense')+' '+num(d.admin.actual)+' '+money+'</p>':''}
      </div>`
  }
  function scope(){
    if(end<d.events.find(e=>e[2]==='plan')[0])return ''
    return `<details class="cv-scope"><summary>${t('موازنة المشروع بالكامل وأثر التعديل','Full project budget & change impact')}</summary>
    <p>${t('قبل التعديل · العقد − التكلفة التقديرية = الربح','Before change · contract − estimate = profit')}</p>
    <strong>${eq(n(d.original)+' − '+n(c.originalCost)+' = '+n(c.originalProfit))}</strong>
    ${c.approved?`<p>CO-01 · ${date(d.change.approved)} · ${t('زيادة البيع − تكلفة التعديل = زيادة الربح المتوقع','Added sales − added cost = expected profit increase')}</p>
    <strong>${eq(n(d.extra)+' − '+n(c.changeCost)+' = '+n(c.changeProfit))}</strong>
    <p>${t('ألواح، ساعات عمل، نقل وتركيب','Boards, labour hours, transport & installation')} · ${eq(d.change.boards+' × '+n(r.quote)+' + '+d.change.hours+' × '+n(r.hour)+' + '+n(d.change.freight))}</p>
    <p>${t('بعد التعديل','After change')} · ${eq(n(d.original+d.extra)+' − '+n(c.budget)+' = '+n(d.original+d.extra-c.budget))}</p>` : ''}
    ${c.full?'<p>'+t('الفرق عن الربح الأصلي بعد التنفيذ','Final profit vs original plan')+' '+signed(c.profit-c.originalProfit)+'</p>':''}
    </details>`
  }
  return `<section id="cost-review" tabindex="-1" aria-labelledby="cost-heading">
    <h3 id="cost-heading">${t('التكاليف وفرق الربحية','Costs & profit variance')} · SH-500</h3>
    <p>${date(start)} – ${date(end)} · ${money} · ${t('الموازنة والكميات والأسعار افتراضات تدريبية.','Budget, quantities and rates are training assumptions.')}</p>
    ${overview()}${scope()}
    ${production()}${rework()}${trace()}
    <p>${t("لا توجد قيود مستقلة للطاقة أو إهلاك المعدات أو بواقي قابلة للاسترداد في هذا المثال.","This demo has no separate entries for energy, equipment depreciation or reusable offcuts.")}</p>
    <a class="cv-jump" href="#owner-kpis">${t("العودة إلى فلاتر الفترة","Back to period filters")}</a>
  </section>`
}
