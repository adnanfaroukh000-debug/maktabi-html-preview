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
    maintenance:t('صيانة الماكينات','Machine maintenance'),
    execution:t('تكلفة وقت أوامر المتابعة','Follow-up time costs'),
    issued:t('صافي صرف البواقي للمتابعة','Net follow-up material issues'),
    energy:t('كهرباء الدفعات','Batch electricity'),
    depreciation:t('إهلاك المعدات','Equipment depreciation'),
    recovery:t('بواقي عادت للمخزن','Returned offcuts'),
    price:t('زيادة سعر الشراء','Purchase price'),
    waste:t('فاقد القص الزائد قبل الفرز','Excess cutting residue'),
    labour:t('ساعات العمالة الإضافية','Extra labour hours'),
    logistics:t('وفر النقل والتركيب','Transport & installation savings'),
    remake:t('إعادة التصنيع','Remakes'),
    admin:t('مصروفات الإدارة','Administration')
  }
  const formulas={
    maintenance:c.maintenanceRows.map(x=>n(x.total)).join(' + ')+' = '+n(c.maintenanceTotal),
    execution:c.shifts.map(x=>n(x.total)).join(' + ')+' = '+n(c.timeTotal),
    issued:n(c.issuedCost),
    energy:n(c.kWh)+' × '+n(d.power.tariff),
    depreciation:c.jobs.map(b=>n(b.depreciation)).join(' + '),
    recovery:n(c.recovered)+' × '+n(r.paid/r.area),
    price:n(total(b=>b.quotedBoards))+' × ('+n(r.paid)+' − '+n(r.quote)+')',
    waste:'('+n(c.waste)+' − '+n(c.allowed)+') × '+n(r.paid/r.area),
    labour:'('+n(total(b=>b.hours))+' − '+n(total(b=>b.plannedHours))+') × '+n(r.hour),
    logistics:n(total(b=>b.plannedFreight))+' − '+n(total(b=>b.actual[2])),
    remake:n(c.remakes)+' × '+n(r.remake),
    admin:n(d.admin.budget)+' − '+n(d.admin.actual)
  }
  const max=Math.max(1,...Object.values(c.drivers).map(Math.abs))
  function driver([key,v]){
    const ref=key==='maintenance'?c.maintenanceRows.map(x=>eq([x.ref,x.machine,...(x.spareRefs||[])].join(' · '))+' · '+date(x.date)+' · '+eq(n(x.parts)+' + '+n(x.service)+' = '+n(x.total))).join('<br>'):key==='execution'?c.shifts.map(x=>eq(x.ref)+' · '+date(x.date)+' · '+t(x.ar,x.en)+' · '+eq(n(x.labour)+' + '+n(x.depreciation)+' + '+n(x.energy)+' = '+n(x.total))).join('<br>'):key==='issued'?c.movements.map(m=>eq(m.ref+' · '+m.job+' · '+m.id+' · '+n(m.amount))).join('<br>'):key==='admin'?'OH-01':c.jobs.filter(b=>key!=='remake'||b.remakes).map(b=>'<a href="#sheet-'+b.id+'">'+b.id+'</a>').join(' · ')
    const units={
      maintenance:t('قطع الغيار + الخدمة الخارجية عند الإقفال','Parts + external service at closure'),
      execution:t('العمالة + الإهلاك + الطاقة التقديرية لكل فترة','Labour + depreciation + estimated energy per interval'),
      issued:t('الصرف ناقص المرتجعات السليمة وبواقي القص','Issues less intact returns and recovered strips'),
      energy:t('الاستهلاك × التعريفة','Consumption × tariff'),
      depreciation:t('إهلاك الدفعات المسلّمة','Depreciation by delivered batch'),
      recovery:t('المساحة المستردة × تكلفة المتر','Returned area × rate per m²'),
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
    if(!c.jobs.length&&!c.hasAdmin&&!c.movements.length&&!c.shifts.length&&!c.maintenanceRows.length)return '<p>'+t('لا توجد تسليمات أو مصروفات إدارة في الفترة. تظهر التكاليف عند تسليم الدفعة.','No deliveries or administration charges in this period. Job costs post on delivery.')+'</p>'
    return `<div class="cv-metrics">
    ${metric('planned',t('التكلفة المقدّرة','Planned cost'),num(c.planned))}
    ${metric('actual',t('التكلفة الفعلية','Actual cost'),num(c.actual))}
    ${metric('planProfit',t('الربح المتوقع','Planned profit'),num(c.plannedProfit))}
    ${metric('profit',t('الربح الفعلي','Actual profit'),num(c.profit))}
    </div>
    <p>${t('المبيعات','Sales')} ${num(c.sales)} · ${t('التكلفة تشمل مصروفات الإدارة المسجلة في الفترة.','Cost includes administration posted in the period.')}</p>
    <div class="cv-total">${t('فرق الربح عن الموازنة','Profit vs budget')} ${signed(c.delta)}</div>
    <p>${t('افتح البند لمراجعة الحساب. السالب يخفض الربح والموجب يرفعه.','Expand a line to check the calculation. Negative values reduce profit, positive values increase it.')}</p>
    ${Object.entries(c.drivers).filter(([k])=>k==='issued'||k==='execution'||k==='maintenance'?true:k==='admin'?c.hasAdmin:c.jobs.length).map(driver).join('')}
    <p>${t('هامش صافي الربح = الربح ÷ المبيعات','Net margin = profit ÷ sales')} ${num(c.margin,'%')} · ${t('نسبة الربح إلى التكلفة','Markup on total cost')} ${num(c.markup,'%')}</p>`
  }
  const area=t('م²','m²')
  const line=(name,v)=>`<div><dt>${name}</dt><dd>${v}</dd></div>`
  function resources(){
    const paid=start<=d.power.paidOn&&end>=d.power.paidOn
    const bill=d.records.find(row=>row[1]===d.power.ref)
    const machineRows=d.machines.map(asset=>{
      const readings=c.jobs.map(b=>b.equipment.find(m=>m.id===asset.id))
      return {...asset,rate:readings[0]?.hourly,hours:readings.reduce((s,m)=>s+m.charged,0),cost:readings.reduce((s,m)=>s+m.cost,0)}
    })
    const electricity=c.jobs.map(b=>line(eq(b.id)+' · '+date(b.date),
      eq('('+n(b.energy.end)+' − '+n(b.energy.start)+') × '+n(d.power.tariff)+' = '+n(b.energy.cost)))).join('')
    const machines=machineRows.map(m=>`<div class="rc-machine"><strong>${eq(m.id)} · ${m.id==='CNC-01'?t('ماكينة تشكيل','CNC router'):t('منشار ألواح','Panel saw')}</strong>
      <dl>${line(t('الإهلاك لكل ساعة','Depreciation per hour'),eq('('+n(m.price)+' − '+n(m.residual)+') ÷ '+n(m.life)+' = '+n(m.rate)))}
      ${line(t('ساعات محمّلة × معدل الساعة','Charged hours × rate'),eq(n(m.hours)+' × '+n(m.rate)+' = '+n(m.cost)))}</dl></div>`).join('')
    const before=c.actual-c.energy-c.depreciation+c.credit-c.issuedCost-c.timeTotal-c.maintenanceTotal
    return `<section id="resource-costs" class="rc-panel" tabindex="-1">
      <h4>${t('الطاقة والإهلاك وبواقي الخامات','Energy, depreciation & offcuts')}</h4>
      <p>${date(start)} – ${date(end)} · ${t('أسعار وقراءات تدريبية بالجنيه المصري','Sample readings and rates in EGP')}</p>
      ${c.jobs.length?`
      <div class="cv-metrics">
        ${metric('energy',t('كهرباء التشغيل','Electricity'),num(c.energy))}
        ${metric('dep',t('إهلاك الدفعات','Batch depreciation'),num(c.depreciation))}
        ${metric('credit',t('خصم البواقي','Offcut credit'),num(-c.credit))}
        ${metric('net',t('صافي زيادة التكلفة','Net extra cost'),num(c.actual-before))}
      </div>
      <p>${t('التكلفة الأساسية + الكهرباء + الإهلاك − البواقي المستردة + صافي الصرف + وقت المتابعة + الصيانة','Base cost + electricity + depreciation − recovery + net issues + follow-up time + maintenance')}</p>
      <strong>${eq(n(before)+[c.energy,c.depreciation,-c.credit,c.issuedCost,c.timeTotal,c.maintenanceTotal].filter(v=>v!==0).map(v=>(v<0?' − ':' + ')+n(Math.abs(v))).join('')+' = '+n(c.actual))}</strong>
      <p>${t('الموازنة المعتمدة لم تتضمّن هذه البنود. يظهر أثرها كاملًا في فرق الربح.','The approved budget excluded these items. Their full impact is reflected in profit variance.')}</p>
      <details class="rc-power"><summary>${t('قراءات عداد التشغيل','Production meter readings')} · ${num(c.kWh)} ${t('ك.و.س','kWh')}</summary>
        <p>${t('القراءة النهائية ناقص الابتدائية، مضروبة في تعريفة الكيلوواط ساعة.','Closing less opening meter reading, multiplied by the rate per kWh.')}</p>
        <dl>${electricity}</dl>
        <p>${t('تُحمّل الكهرباء عند تسليم الدفعة. سداد الفاتورة يغيّر البنك فقط.','Electricity posts on delivery. Paying the bill only changes the bank balance.')}</p>
      </details>
      <details class="rc-assets"><summary>${t('ساعات الماكينات وحساب الإهلاك','Machine hours & depreciation')}</summary>
        <p>${t('معدل الساعة = (ثمن المعدة − قيمتها المتبقية) ÷ ساعات عمرها الإنتاجي. الإهلاك غير نقدي ويتوقف عند استنفاد الساعات.','Hourly rate = (cost − residual value) ÷ productive lifetime hours. Depreciation is noncash and stops at the hour limit.')}</p>
        ${machines}
      </details>`:'<p>'+t('لا توجد دفعات مسلّمة لتحميل تكاليفها في الفترة.','No delivered batches to cost in this period.')+'</p>'}
      ${paid?'<p class="rc-payment">'+eq(bill[1])+' · '+date(bill[0])+' · '+t('سداد من البنك','Bank payment')+' '+num(bill[3])+' '+money+'</p>':''}
      ${inventory()}
    </section>`
  }
  function inventory(){
    const stock=c.stock
    const amount=stock.reduce((s,p)=>s+p.value,0)
    const rows=stock.map(p=>`<li data-piece="${p.id}"><div><strong>${eq(p.id)}</strong> · ${eq(p.order)} · ${t('رف','Rack')} ${eq(p.bin)}</div>
      <span>${eq(p.length+' × '+p.width)} ${t('مم','mm')} · ${num(p.area)} ${area} · ${num(p.value)} ${money}</span></li>`).join('')
    return `<div id="offcut-finder" class="rc-inventory" tabindex="-1"><h4>${t('بواقي صالحة في المخزن','Usable offcuts in stock')}</h4>
      <a class="cv-jump" href="ledger-warehouse.html#warehouse-offcuts">${t("سجل بواقي المخزن","Warehouse offcut register")}</a>
      <p>${t('الرصيد حتى','Stock through')} ${date(end)} · ${num(stock.length)} ${t('قطع','pieces')} · ${num(amount)} ${money}</p>
      ${stock.length?`<p>${t('ألواح MDF بسُمك 18 مم. الفحص لقطعة واحدة من نفس الخامة. أدخل المقاس بالملليمتر شامل سماح القص.','18 mm MDF panels. Check one piece of the same material. Enter dimensions in mm including cutting allowance.')}</p>
      <form class="rc-fit" novalidate>
        <label>${t('الطول','Length')}<input type="text" inputmode="numeric" name="lengthMM" maxlength="6" required placeholder="1000"></label>
        <label>${t('العرض','Width')}<input type="text" inputmode="numeric" name="widthMM" maxlength="6" required placeholder="800"></label>
        <label class="rc-rotate"><input type="checkbox" name="rotate"> ${t('السماح بالتدوير 90° إذا سمح اتجاه العروق','Allow 90° rotation if grain permits')}</label>
        <button type="submit">${t('ابحث عن بقايا مناسبة','Find a fit')}</button>
        <button type="reset">${t('مسح','Clear')}</button>
      </form>
      <p role="status" class="rc-result"></p>

      <p>${t('البحث في المتاح فقط. راجع مقاس أمر التشغيل قبل الحجز.','Search covers available pieces only. Check the work order size before reserving.')}</p>`:'<p>'+t('لا توجد قطع في المخزن بهذا التاريخ.','No pieces on hand at this date.')+'</p>'}
    ${window.offcutDesk?window.offcutDesk.view(end):'<ul class="rc-stock">'+rows+'</ul>'}
    </div>`
  }
  function recut(){
    if(!c.inventory.history.some(e=>e.cut))return ''
    const through=c.wasteToDate
    const rows=c.cuts.map(e=>`<li><strong>${eq(e.ref+' · '+e.id+' · '+e.job)}</strong>
      <p>${t('جزء مستخدم','Used')} ${num(e.cut.usedCost)} · ${t('هالك','Scrap')} ${num(e.cut.wasteCost)} · ${t('عاد للمخزن','Returned')} ${num(e.cut.returned)} ${money}</p>
      <p>${e.cut.parts.filter(p=>p.keep).map(p=>eq(p.id+' · '+p.length+' × '+p.width+' mm')).join(' · ')}</p></li>`).join('')
    return `<section class="cv-recut"><h4>${t('أثر قص البواقي على المشروع','Impact of recutting offcuts')}</h4>
    <div class="cv-metrics">
      ${metric('cut-scrap',t('هالك القص في الفترة','Recut scrap this period'),num(c.extraLoss))}
      ${metric('cut-charge',t('صافي صرف المتابعة','Net follow-up issues'),num(c.issuedCost))}
      ${metric('total-scrap',t('إجمالي الهالك حتى التاريخ','Total scrap to date'),num(through.cost))}
      ${metric('total-rate',t('نسبة الهالك التراكمية','Cumulative scrap rate'),num(through.rate,'%'))}
    </div>
    <p>${t('المساحة المهدرة حتى نهاية الفترة ÷ مساحة الألواح الأصلية','Scrap area to date ÷ original board area')} · ${eq(through.area.toFixed(6)+' / '+through.input)} ${area} · ${t('النسبة قبل التقريب','Detailed rate')} ${eq(through.rate.toFixed(5)+'%')}</p>
    <p>${t('تشمل تكلفة الصرف قيمة الجزء المستخدم وهالك القص. لا يضاف الهالك مرة ثانية، ولا يُحسب الباقي كلوح جديد.','Issue cost includes the used part and cutting loss. Scrap is counted once and returns are not new board purchases.')}</p>
    <ul>${rows}</ul></section>`
  }
  function production(){
    if(!c.jobs.length)return ''
    const cap=c.allowed/c.plannedArea*100
    return `<div class="cv-floor">
    <h4>${t('فرز بواقي القص وإعادة التصنيع','Cutting residue & remakes')}</h4>
    <div class="cv-metrics">
      ${metric('wasteRate',t('الفاقد قبل الفرز','Pre-sort loss rate'),num(c.rate,'%'))}
      ${metric('scrap',t('قيمة الفاقد قبل الفرز','Pre-sort loss'),num(c.wasteCost))}
      ${metric('excess',t('الزيادة قبل الفرز','Excess before sorting'),num(-c.drivers.waste||0))}
      ${metric('redo',t('تكلفة إعادة التصنيع','Remake cost'),num(c.remakeCost))}
    </div>
    <p class="rc-yield">${t('المتبقي بعد القص − الصالح للمخزن = هالك التصنيع الأولي','Cutting residue − usable returns = initial production scrap')} · ${eq(n(c.waste)+' − '+n(c.recovered)+' = '+n(c.discard))} ${area} · ${num(c.discardRate,'%')} · ${num(c.discardCost)} ${money}</p>
    <p>${t('المخطط','Plan')} · ${eq(n(c.allowed)+' / '+n(c.plannedArea))} ${area} (${num(cap,'%')})</p>
    <p>${t('قبل الفرز','Before sorting')} · ${eq(n(c.waste)+' / '+n(c.used))} ${area} (${num(c.rate,'%')})</p>
    <p>${t('الهالك ضمن الخامات، وإعادة التصنيع ضمن تكلفة المبيعات. فرق الربح يشمل الزيادة فقط، ولا تُضاف القيم مرتين.','Waste is included in materials and remakes in cost of sales. Only the excess affects the variance. Neither is added twice.')}</p>
    <details class="cv-method"><summary>${t('كيف فُصل أثر السعر عن الهالك؟','How are price and waste separated?')}</summary>
      <p>${t('المساحة المفيدة','Usable output')} ${num(c.used-c.waste)} ${area} · ${t('مساحة اللوح','Board area')} ${num(r.area)} ${area} · ${t('تكلفة المتر الفعلية','Actual cost per m²')} ${num(r.paid/r.area)} ${money}</p>
      <p>${t('حُسب فرق السعر على الألواح المخطط شراؤها فقط. الفاقد الزائد قبل الفرز يُقيّم بسعر المتر الفعلي. لم تتغير تكلفة مخزون البداية.','Price change applies only to planned purchases. Extra residue before sorting uses the actual rate per square metre. Opening stock is unchanged.')}</p>
      <p>${t('فرق سعر اللوح','Board price change')} · ${eq(n(r.paid)+' − '+n(r.quote)+' = '+n(r.paid-r.quote))} ${money} · SUP-01</p>
      <p>${t('الزيادة قبل رد البواقي','Excess before returns')} · ${eq(n(c.waste-c.allowed)+' × '+n(r.paid/r.area)+' = '+n(-c.drivers.waste||0))} ${money}</p>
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
      [t('إعادة التصنيع','Remakes'),eq(b.remakes+' × '+n(r.remake)+' = '+n(b.actual[3]))],
      [names.energy,eq(n(b.energy.kWh)+' × '+n(d.power.tariff)+' = '+n(b.energy.cost))],
      [names.depreciation,num(b.depreciation)],
      [names.recovery,eq('−'+n(b.recovered)+' × '+n(r.paid/r.area)+' = '+n(-b.credit))]
    ]
    return `<details class="cv-job" id="sheet-${b.id}" data-order="${b.id}"><summary><bdi>${b.id}</bdi> · ${b.qty} ${t('قطعة','pieces')} · ${num(direct)} ${money}</summary>
      <p><bdi>${b.invoice}</bdi> · ${date(b.date)} · ${t('بدون مصروفات الإدارة','Excludes administration')}</p>
      <dl>
      ${line(t('تكلفة الدفعة المقدّرة','Planned batch cost'),num(planned))}
      ${line(t('الخامات المقدّرة · ألواح مخزون + شراء','Planned materials · stock + purchases'),eq(b.opening+' × '+n(r.opening)+' + '+b.quotedBoards+' × '+n(r.quote)+' = '+n(b.planned[0])))}
      ${line(t('العمالة المقدّرة','Planned labour'),eq(b.plannedHours+' × '+n(r.hour)+' = '+n(b.planned[1])))}
      ${line(t('النقل والتركيب المقدّران','Planned logistics'),num(b.planned[2]))}
      ${line(t('المساحة المفيدة + الفاقد قبل الفرز','Useful area + cutting residue'),eq(b.good+' + '+b.waste+' = '+b.used)+' '+area)}
      ${line(t('الهالك المسموح','Waste allowance'),num(b.plannedWaste)+' '+area)}
      ${parts.map(([name,amount],i)=>line(name+' <small>'+eq(b.invoice+'-'+(i+1))+'</small>',amount)).filter((_,i)=>b.actual[i]).join('')}
      ${b.equipment.map(m=>line(eq(m.id)+' · '+t('ساعة × معدل','hours × rate'),eq(m.charged+' × '+n(m.hourly)+' = '+n(m.cost)))).join('')}
      ${line(t('مراجع المرتجعات','Return references'),eq(b.pieces.map(p=>p.id).join(' · ')))}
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
    if(!c.jobs.length&&!c.hasAdmin&&!c.movements.length)return ''
    return `<div class="cv-sheets"><h4>${t('تفاصيل التكلفة حسب أمر التشغيل','Job costing sheets')}</h4>
      ${c.jobs.map(job).join('')}
      ${c.movements.map(m=>'<p>'+eq(m.ref+' · '+m.job+' · '+m.id)+' · '+t('أثر التكلفة','Cost impact')+' '+num(m.amount)+' '+money+'</p>').join('')}
      ${c.hasAdmin?'<p>OH-01 · '+date(d.admin.date)+' · '+t('مصروفات إدارة مستقلة','Separate administration expense')+' '+num(d.admin.actual)+' '+money+'</p>':''}
      </div>`
  }
  function scope(){
    const [contractDate]=d.events.find(e=>e[2]==='project')
    if(end<contractDate)return ''
    const [approvalDate,approvalRef]=d.events.find(e=>e[2]==='plan')
    const pendingChange=d.events.find(e=>e[1]==='CO-01')
    const planningStatus=end<approvalDate
      ? t('تقدير التعاقد · بانتظار اعتماد الحصر','Contract estimate · quantities pending approval')+' · '+date(contractDate)
      : t('اعتماد الحصر والتصميم','Design and quantity approval')+' · '+date(approvalDate)+' · '+eq(approvalRef)
    const pendingNote=!c.approved&&pendingChange&&pendingChange[0]<=end
      ? '<p><bdi>CO-01</bdi> · '+t('قيد المراجعة. الموازنة الأصلية سارية.','Pending approval. The original budget remains in effect.')+'</p>' : ''
    return `<details class="cv-scope"><summary>${t('موازنة المشروع بالكامل وأثر التعديل','Full project budget & change impact')}</summary>
    <p>${planningStatus}</p>
    <p>${t('الموازنة الأصلية · العقد − التكلفة التقديرية = الربح المتوقع','Original budget · contract − estimate = expected profit')}</p>
    <strong>${eq(n(d.original)+' − '+n(c.originalCost)+' = '+n(c.originalProfit))}</strong>
    ${c.approved?`<p>CO-01 · ${date(d.change.approved)} · ${t('زيادة البيع − تكلفة التعديل = زيادة الربح المتوقع','Added sales − added cost = expected profit increase')}</p>
    <strong>${eq(n(d.extra)+' − '+n(c.changeCost)+' = '+n(c.changeProfit))}</strong>
    <p>${t('ألواح، ساعات عمل، نقل وتركيب','Boards, labour hours, transport & installation')} · ${eq(d.change.boards+' × '+n(r.quote)+' + '+d.change.hours+' × '+n(r.hour)+' + '+n(d.change.freight))}</p>
    <p>${t('بعد التعديل','After change')} · ${eq(n(d.original+d.extra)+' − '+n(c.budget)+' = '+n(d.original+d.extra-c.budget))}</p>` : ''}
    ${pendingNote}
    ${c.full?'<p>'+t('الفرق عن الربح الأصلي بعد التنفيذ','Final profit vs original plan')+' '+signed(c.profit-c.originalProfit)+'</p>':''}
    </details>`
  }
  return `<section id="cost-review" tabindex="-1" aria-labelledby="cost-heading">
    <h3 id="cost-heading">${t('التكاليف وفرق الربحية','Costs & profit variance')} · SH-500</h3>
    <p>${date(start)} – ${date(end)} · ${money} · ${t('الموازنة والكميات والأسعار افتراضات تدريبية.','Budget, quantities and rates are training assumptions.')}</p>
    ${overview()}${scope()}
    ${resources()}${production()}${recut()}${rework()}${trace()}
    <a class="cv-jump" href="#owner-kpis">${t("العودة إلى فلاتر الفترة","Back to period filters")}</a>
  </section>`
}
