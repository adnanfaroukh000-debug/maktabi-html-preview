// Independent, fictional project ledger. Dates are Cairo calendar dates, amounts are whole EGP.
const showroom = (() => {
  // A keeps the existing pilot journal. The selected workspace belongs to this tab.
  // Sites removes .html from URLs while static file links keep it.
  const pageFile=path=>path.split('/').pop().replace(/(\.html)?$/i,'.html')
  const pilotKey='maktabi.pilot.workspace'
  function activePilot(){
    if(typeof window==='undefined')return 'A'
    try{
      const current=sessionStorage.getItem(pilotKey)
      if(current===null||current==='A')return 'A'
      if(current==='B')return 'B'
    }catch{}
    return null
  }
  const pilot=activePilot()
  function storageKey(key){
    if(!pilot)throw Error('Workspace unavailable')
    return pilot==='A'?key:'maktabi.pilot.B.'+key
  }
  const asOf='2026-12-15', first='2026-11-01'
  const original=500000, extra=30000
  const due='2026-12-12', supplierDue='2026-12-19'
  // Fictional production sheets. A board is 3 m². Opening boards are issued first.
  const sum=values=>values.reduce((a,b)=>a+b,0)
  const rates={area:3,opening:3000,quote:2750,paid:3000,hour:100,remake:5000}
  // Dedicated batch meter readings, kWh. Training tariff in EGP, not a live utility quote.
  const power={tariff:3,paidOn:'2026-12-12',ref:'ELEC-01'}
  function energyFor([start,end],tariff){
    if(![start,end,tariff].every(Number.isFinite)||start<0||end<start||tariff<0)throw new RangeError('Invalid electricity reading or tariff')
    const kWh=end-start
    return {start,end,kWh,cost:kWh*tariff}
  }
  const machines=[
    {id:'CNC-01',demoKW:12,price:660000,residual:60000,life:10000,prior:2200},
    {id:'SAW-02',demoKW:8,price:330000,residual:30000,life:6000,prior:950}
  ]
  function depreciationFor(asset,hours,alreadyUsed=asset.prior){
    const {price,residual,life}=asset
    if(![price,residual,life,hours,alreadyUsed].every(Number.isFinite)||residual<0||price<residual||life<=0||hours<0||alreadyUsed<0)
      throw new RangeError('Invalid equipment values')
    const hourly=(price-residual)/life
    const charged=Math.min(hours,Math.max(0,life-alreadyUsed))
    return {...asset,hours,hourly,charged,cost:charged*hourly}
  }
  // Accepted, net usable rectangles of the same 18 mm board, measured in mm.
  const returns=[
    ['R01','WO-01',1500,1000,'A-01'],['R02','WO-01',1500,1000,'A-01'],
    ['R03','WO-01',1250,800,'A-02'],['R04','WO-02',1500,800,'B-01'],
    ['R05','WO-02',1000,800,'B-02']
  ]
  function offcutRegister(rows){
    const ids=new Set()
    return rows.map(([id,order,length,width,bin])=>{
      if(ids.has(id)||![length,width].every(n=>Number.isSafeInteger(n)&&n>0))throw new RangeError('Duplicate or invalid offcut')
      ids.add(id)
      const area=length*width/1e6
      return {id,order,length,width,bin,area,value:area*rates.paid/rates.area}
    })
  }
  const offcuts=offcutRegister(returns)
  function fit(stock,length,width,rotate=false){
    if(![length,width].every(n=>Number.isSafeInteger(n)&&n>0&&n<=100000))throw new RangeError('Invalid dimensions')
    return stock.flatMap(piece=>{
      const straight=length<=piece.length&&width<=piece.width
      if(!straight&&!(rotate&&width<=piece.length&&length<=piece.width))return []
      return [{...piece,rotated:!straight,spare:(piece.length*piece.width-length*width)/1e6}]
    }).sort((a,b)=>a.area-b.area||a.id.localeCompare(b.id))
  }
  const orders=[
    {id:'WO-01',run:{'CNC-01':60,'SAW-02':40},meter:[10500,11700],invoice:'INV-01',date:'2026-12-05',qty:12,sale:300000,
      opening:20,good:120,plannedWaste:3,waste:10,plannedHours:580,hours:600,
      plannedFreight:20000,transport:9000,install:6000,remakes:0},
    {id:'WO-02',run:{'CNC-01':40,'SAW-02':20},meter:[11700,12500],invoice:'INV-02',date:'2026-12-10',qty:8,sale:original+extra-300000,
      opening:0,good:99,plannedWaste:6,waste:11,plannedHours:480,hours:500,
      plannedFreight:20000,transport:8000,install:7000,remakes:2}
  ]
  const change={approved:'2026-11-21',boards:4,hours:60,freight:3000}
  const admin={date:'2026-12-11',budget:10000,actual:10000}
  function sheet(order){
    const {area,opening,quote,paid,hour,remake}=rates
    const plannedArea=order.good+order.plannedWaste
    const used=order.good+order.waste
    const quotedBoards=plannedArea/area-order.opening
    const cost=order.opening*opening
    const planned=[cost+quotedBoards*quote,order.plannedHours*hour,order.plannedFreight,0]
    // Replacement work is outsourced and paid separately. No extra shop hours or material issues.
    const energy=energyFor(order.meter,power.tariff)
    const equipment=machines.map(asset=>{
      const prior=asset.prior+sum(orders.filter(o=>o.date<order.date).map(o=>o.run[asset.id]))
      return depreciationFor(asset,order.run[asset.id],prior)
    })
    const depreciation=sum(equipment.map(m=>m.cost))
    const pieces=offcuts.filter(row=>row.order===order.id)
    const recovered=sum(pieces.map(p=>p.area))
    if(recovered>order.waste)throw new RangeError('Returned area exceeds cutting residue')
    const credit=sum(pieces.map(p=>p.value))
    const actual=[cost+(used/area-order.opening)*paid,order.hours*hour,
      order.transport+order.install,order.remakes*remake,energy.cost,depreciation,-credit]
    return {...order,pieces,recovered,credit,discard:order.waste-recovered,equipment,depreciation,energy,planned,actual,plannedArea,used,quotedBoards,
      priceImpact:quotedBoards*(paid-quote),wasteImpact:(order.waste-order.plannedWaste)*paid/area,
      wasteCost:order.waste*paid/area,unitCost:sum(actual)/order.qty}
  }
  const batches=orders.map(sheet)
  // Follow-up work after delivery. Each ticket consumes at most one complete panel.
  const service=[
    {id:'WO-03',length:1000,width:800,ar:'ظهر وحدة عرض',en:'Display unit back'},
    {id:'WO-04',length:1250,width:800,ar:'رف إضافي',en:'Additional shelf'},
    {id:'WO-05',length:400,width:600,ar:'فاصل داخلي',en:'Internal divider'}
  ]
  const cents=v=>Math.round(v*100)
  const cashSum=xs=>sum(xs.map(cents))/100
  // Two guillotine layouts, measured in integer mm. Final trim may consume a strip narrower than the kerf.
  function cutPlan(piece,job,{kerf=3,layout='length',discard=[]}={}){
    if(!Number.isInteger(kerf)||kerf<0||kerf>10||!['length','width'].includes(layout)||
      !Array.isArray(discard)||new Set(discard).size!==discard.length)throw Error('settings')
    const {length:L,width:W}=piece,{length:l,width:w}=job
    if(![L,W,l,w].every(n=>Number.isSafeInteger(n)&&n>0)||l>L||w>W||l===L&&w===W)throw Error('size')
    const whole=L*W,used=l*w
    const raw=[
      ['A',l+kerf,0,L-l-kerf,layout==='length'?W:w],
      ['B',0,w+kerf,layout==='length'?l:L,W-w-kerf]
    ]
    const sourceCents=cents(piece.value)
    const valueFor=mm=>Math.round(mm*sourceCents/whole)
    const parts=raw.filter(a=>a[3]>0&&a[4]>0).map(([tag,x,y,length,width])=>{
      const mm=length*width
      return {tag,x,y,length,width,mm,id:piece.id+'-'+tag,area:mm/1e6,value:valueFor(mm)/100,keep:!discard.includes(tag)}
    })
    if(discard.some(tag=>!parts.some(p=>p.tag===tag)))throw Error('unknown strip')
    const kept=parts.filter(p=>p.keep)
    let returnedCents=sum(kept.map(p=>cents(p.value)))
    if(returnedCents>sourceCents){
      // Independently rounded strips can total one cent more than their source.
      const largest=kept.reduce((a,b)=>a.value>=b.value?a:b)
      largest.value=(cents(largest.value)-(returnedCents-sourceCents))/100
      returnedCents=sourceCents
    }
    const chargedCents=sourceCents-returnedCents
    const saw=whole-used-sum(parts.map(p=>p.mm))
    const scrap=whole-used-sum(kept.map(p=>p.mm))
    if(saw<0)throw Error('invalid balance')
    // Preserve the stock credit; allocate the rounding remainder to the used part when there is no scrap.
    const usedCents=scrap?Math.min(chargedCents,valueFor(used)):chargedCents
    return {kerf,layout,parts,returned:returnedCents/100,charged:chargedCents/100,saw,used,scrap,
      wasteCost:(chargedCents-usedCents)/100,usedCost:usedCents/100,keptArea:(whole-used-scrap)/1e6}
  }
  const transitions={
    reserve:['available','reserved'],release:['reserved','available'],
    cut:['reserved','issued'],trim:['issued','issued'],
    issue:['reserved','issued'],restore:['issued','available']
  }
  // Issued stock stays charged once, independently of the production stage.
  const workflow={
    start:['issued','working'],submit:['working','inspection'],
    approve:['inspection','passed'],reject:['inspection','repair'],
    resubmit:['repair','inspection'],close:['passed','closed']
  }
  const checks=['dimensions','edges','finish']
  function replay(entries,end=asOf){
    if(!Array.isArray(entries))throw Error('invalid')
    const pieces=batches.filter(b=>b.date<=end).flatMap(b=>b.pieces.map(p=>({...p,received:b.date,status:'available',job:null})))
    const history=[]
    for(const [i,entry] of entries.entries()){
      const {action,id,job,at,timeException}=entry
      // Earlier local journals and shared closes do not carry time exceptions.
      if(timeException!==undefined&&(action!=='close'||!['paper','missing','external'].includes(timeException)))throw Error('invalid time exception')
      if(typeof action!=="string"||(!Object.hasOwn(transitions,action)&&!Object.hasOwn(workflow,action))||!Number.isSafeInteger(at)||at<=0||at>8640000000000000)throw Error('invalid')
      if(end<asOf)continue
      const p=pieces.find(x=>x.id===id)
      const order=service.find(x=>x.id===job)
      if(!p||!order)throw Error('invalid')
      if(Object.hasOwn(workflow,action)){
        const [from,to]=workflow[action]
        if(p.status!=='issued'||p.job!==job||(p.stage||'issued')!==from)throw Error('stage')
        if(action==='start'&&!p.cut&&(p.length!==order.length||p.width!==order.width))throw Error('record cut first')
        const result=entry.result
        if(action==='approve'||action==='reject'){
          if(typeof result!=='string'||!/^[01]{3}$/.test(result)||(action==='approve')!==(result==='111'))throw Error('inspection')
          p.result=result
        }else if(result!==undefined)throw Error('unexpected result')
        p.stage=to
        history.push({action,id,job,at,from,to,result,...(timeException?{timeException}:{}),amount:0,ref:'OC-'+String(i+1).padStart(3,'0')})
        continue
      }
      if(p.stage||entry.result!==undefined)throw Error('already in production')
      const [from,to]=transitions[action]
      const cutting=action==='cut'||action==='trim'
      if(p.status!==from||p.cut)throw Error('state')
      if(action==='reserve'){
        if(pieces.some(x=>x.job===job))throw Error('assigned')
        if(!fit([p],order.length,order.width).length)throw Error('size')
      }else if(p.job!==job)throw Error('mismatch')
      let amount=action==='issue'?p.value:action==='restore'?-p.value:0
      const ref='OC-'+String(i+1).padStart(3,'0')
      if(cutting){
        if(!Number.isInteger(entry.kerf)||!entry.layout||!Array.isArray(entry.discard))throw Error('invalid cut')
        const plan=cutPlan(p,order,entry)
        p.cut=plan
        amount=action==='cut'?plan.charged:-plan.returned
        for(const part of plan.parts.filter(part=>part.keep)){
          if(pieces.some(x=>x.id===part.id))throw Error('duplicate')
          pieces.push({id:part.id,parent:id,ref,order:job,received:asOf,bin:p.bin,
            length:part.length,width:part.width,value:part.value,area:part.area,status:'available',job:null})
        }
      }
      p.status=to
      p.job=to==='available'?null:job
      history.push({action,id,job,at,amount,from,to,ref,cut:p.cut})
    }
    const group=status=>pieces.filter(p=>p.status===status)
    const available=group('available'),reserved=group('reserved'),issued=group('issued')
    const onHand=pieces.filter(p=>p.status!=='issued')
    const cuts=issued.filter(p=>p.cut).map(p=>p.cut)
    return {pieces,available,reserved,issued,onHand,history,revision:history.length,
      scrap:sum(cuts.map(c=>c.scrap))/1e6,scrapCost:cashSum(cuts.map(c=>c.wasteCost)),
      stockValue:cashSum(onHand.map(p=>p.value)),charged:cashSum(issued.map(p=>p.cut?.charged??p.value))}
  }
  // SH-500 follow-up time is incremental to the two original, metered batches.
  // Paid stops consume labour only. A recorded absence has no paid minutes.
  function timeCost(machine,minutes,reason='run'){
    const asset=machines.find(m=>m.id===machine)
    if(!asset||!Number.isInteger(minutes)||minutes<1||minutes>5760)throw Error('Invalid time charge')
    const run=reason==='run'?minutes/60:0
    const labour=reason==='staff'?0:cents(minutes*rates.hour/60)/100
    const prior=asset.prior+sum(batches.map(b=>b.run[machine]))
    const depreciation=cents(depreciationFor(asset,run,prior).cost)/100
    const kWh=run*asset.demoKW
    const energy=cents(energyFor([0,kWh],power.tariff).cost)/100
    return {labour,depreciation,kWh,energy,total:cashSum([labour,depreciation,energy])}
  }
  let forecastSettings={}
  let supplierEntries=[]
  let maintenanceCosts=[],outages=[]
  let timeRows=[]
  const latest=()=>timeRows.concat(maintenanceCosts,supplierEntries).reduce((last,r)=>r.date>last?r.date:last,asOf)
  let journal=[]
  function loadJournal(entries,times=[],serviceLog={}){
    replay(entries)
    forecastSettings=serviceLog.spares?.accounts?.settings||{}
    supplierEntries=serviceLog.spares?.accounts?.entries||[]
    maintenanceCosts=(serviceLog.costs||[]).map(r=>({...r}))
    outages=(serviceLog.outages||[]).map(({machine,start,end})=>({machine,start,end}))
    timeRows=times.map(r=>({...r}))
    journal=entries.map(({action,id,job,at,result,kerf,layout,discard,timeException})=>({action,id,job,at,result,kerf,layout,discard:discard?.slice(),timeException}))
  }
  const stockAt=(end=asOf)=>({...replay(journal,end),outages:end>=asOf?outages:[]})
  const purchased=sum(batches.map(b=>b.used/rates.area-b.opening))
  const deliveries=batches.map(b=>[b.date,b.invoice,b.sale,b.actual,b.qty])
  const costs=deliveries[0][3].map((_,i)=>sum(deliveries.map(row=>row[3][i])))
  // date, reference, category, amount, Arabic, English
  const records=[
    [first,'OPEN-01','cash',20000,'رصيد الخزنة الافتتاحي','Opening cash'],
    ['2026-11-16','RC-01','receipt',original/2,'مقدم العقد 50%','50% deposit'],
    ['2026-11-22','SUP-01','bill',purchased*rates.paid,'فاتورة توريد الخامات','Material bill'],
    ['2026-11-24','PAY-01','supplier',70000,'دفعة للمورد','Supplier payment'],
    ['2026-12-05','PAY-02','supplier',50000,'دفعة للمورد','Supplier payment'],
    ['2026-12-06','RC-02','receipt',150000,'تحصيل المرحلة الأولى','First delivery receipt'],
    ['2026-12-07','W-01','bankOut',costs[1],'أجور التصنيع','Production wages'],
    ['2026-12-09','QA-02','cashOut',costs[3],'إعادة تصنيع قطعتين','Two remakes'],
    ['2026-12-10','LOG-02','bankOut',costs[2],'النقل والتركيب','Transport and installation'],
    ['2026-12-11','RC-03','receipt',80000,'تحصيل المرحلة الثانية','Second delivery receipt'],
    [power.paidOn,power.ref,'bankOut',costs[4],'سداد كهرباء التشغيل','Production electricity payment'],
    [admin.date,'OH-01','expense',admin.actual,'مصروفات الإدارة المدفوعة','Paid administration costs']
  ]
  for(const [date,id,value,parts] of deliveries){
    records.push([date,id,'sale',value,'فاتورة تسليم','Delivery invoice'])
    parts.forEach((v,i)=>{
      if(v)records.push([date,id+'-'+(i+1),'cost',v,
        ['خامات شاملة الهالك','عمالة','نقل وتركيب','إعادة تصنيع','كهرباء التشغيل','إهلاك المعدات','رد بواقي سليمة للمخزن'][i],
        ['Materials incl. waste','Labour','Transport & installation','Remakes','Production electricity','Equipment depreciation','Usable offcuts returned'][i]])
    })
  }
  records.sort((a,b)=>a[0].localeCompare(b[0]))
  const shift=(date,n)=>new Date(Date.parse(date)+86400000*n).toISOString().slice(0,10)
  const days=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000
  function range(mode,end=latest()){
    const start={day:end,week:shift(end,-6),month:end.slice(0,7)+'-01',year:end.slice(0,4)+'-01-01'}[mode]
    return [start,end]
  }
  function previous(start,end){
    return [shift(start,-1-days(start,end)),shift(start,-1)]
  }
  function finance(start,end,spareEntries=supplierEntries){
    const vendorRows=spareEntries.filter(x=>x.date<=end).map(x=>{
      if(x.customer){
        const label=x.kind==='customerCash'?['تحصيل نقدي','Cash receipt']:['تحصيل بنكي','Bank receipt']
        return [x.date,x.id,x.kind,x.amount/100,(x.amount<0?'عكس ':'')+label[0]+' · INV-02',(x.amount<0?'Reverse ':'')+label[1]+' · INV-02']
      }
      const refs=[x.bill,x.po,x.original,x.funding].filter(Boolean).join(' · ')+' · '+x.due
      const title=x.kind==='bill'?['فاتورة قطع غيار','Spare parts bill']:x.kind==='supplierCash'?['سداد نقدي','Cash payment']:['سداد بنكي','Bank payment']
      return [x.date,x.id,x.kind,x.amount/100,(x.amount<0?'عكس ':'')+title[0]+' · '+refs,(x.amount<0?'Reverse ':'')+title[1]+' · '+refs,x.bill,x.due]
    })
    const issues=stockAt(end).history.filter(e=>e.amount).map(e=>{
      const subject=e.job+' · '+e.id
      if(e.cut)return [asOf,e.ref,'cost',e.amount,(e.action==='cut'?'صرف جزئي ':'رد ناتج القص ')+subject,(e.action==='cut'?'Partial issue ':'Cut returns ')+subject]
      return [asOf,e.ref,'cost',e.amount,(e.amount>0?'صرف بواقي ':'رد بواقي ')+subject,(e.amount>0?'Offcut issue ':'Offcut return ')+subject]
    })
    const timed=timeRows.filter(r=>r.date<=end&&r.total).map(r=>[
      r.date,r.ref,'cost',r.total,r.ar,r.en
    ])
    const repairs=maintenanceCosts.filter(r=>r.date<=end&&r.total).map(r=>[
      r.date,r.ref,'cost',r.total,'صيانة '+r.machine,'Maintenance '+r.machine
    ])
    const through=records.filter(r=>r[0]<=end).concat(issues,timed,repairs,vendorRows)
    const period=through.filter(r=>r[0]>=start)
    const metric=(value,rows,rule)=>({value,rows,rule})
    const select=(rows,...kinds)=>rows.filter(r=>kinds.includes(r[2]))
    const total=(rows,...kinds)=>cashSum(select(rows,...kinds).map(r=>r[3]))
    const flow=(...kinds)=>metric(total(period,...kinds),select(period,...kinds),'sum')
    const sales=flow('sale'),cost=flow('cost'),expense=flow('expense')
    const gross=cashSum([sales.value,-cost.value]),net=cashSum([gross,-expense.value])
    const income=select(period,'sale','cost','expense')
    const cash=cashSum([total(through,'cash','customerCash'),-total(through,'cashOut','supplierCash')])
    const bank=cashSum([total(through,'receipt'),-total(through,'supplier','bankOut','expense')])
    const cashRows=select(through,'cash','customerCash','cashOut','supplierCash')
    const bankRows=select(through,'receipt','supplier','bankOut','expense')
    const arRows=select(through,'sale','receipt','customerCash'),apRows=select(through,'bill','supplier','supplierCash')
    const balance=cashSum([total(through,'sale'),-total(through,'receipt','customerCash')])
    const ar=Math.max(0,balance),ap=cashSum([total(through,'bill'),-total(through,'supplier','supplierCash')])
    const upcoming=date=>date>end&&date<=shift(end,7)
    const payableBalance=test=>cashSum(apRows.filter(row=>test(row[7]||supplierDue)).map(row=>row[2]==='bill'?row[3]:-row[3]))
    const dueRows=apRows.filter(row=>upcoming(row[7]||supplierDue))
    const dueTotal=payableBalance(upcoming)
    const completed=end>=deliveries.at(-1)[0]
    const paid=flow('supplier','supplierCash','bankOut','cashOut','expense')
    const received=flow('receipt','customerCash')
    return {
      sales,cost,expense,
      gross:metric(gross,select(period,'sale','cost'),'gross'),
      profit:metric(net,income,'net'),
      margin:metric(sales.value?net/sales.value*100:null,income,'margin'),
      cash:metric(cash,cashRows,'cash'),bank:metric(bank,bankRows,'bank'),
      liquid:metric(cashSum([bank,cash]),[...cashRows,...bankRows].sort((a,b)=>a[0].localeCompare(b[0])),'liquid'),
      ar:metric(ar,arRows,'ar'),advance:metric(Math.max(0,-balance),arRows,'advance'),
      ap:{...metric(ap,apRows,'ap'),late:payableBalance(v=>v<end),today:payableBalance(v=>v===end)},
      overdue:metric(completed&&end>due?ar:0,arRows,'overdue'),
      expected:metric(completed&&upcoming(due)?ar:0,arRows,'expected'),
      payable:metric(dueTotal,dueRows,'payable'),
      received,paid,
      netCash:metric(cashSum([received.value,-paid.value]),select(period,'receipt','customerCash','supplier','supplierCash','bankOut','cashOut','expense'),'netCash')
    }
  }
  // Forecast in piastres. Due payments precede unconfirmed receipts on the same date.
  function forecast(end=latest(),entries=supplierEntries,plan=forecastSettings){
    const f=finance(first,end,entries)
    const opening=cents(f.liquid.value),ar=cents(f.ar.value),reserve=plan.reserve||0
    const bills=new Map()
    for(const row of f.ap.rows){
      const ref=row[6]||'SUP-01'
      const b=bills.get(ref)||{ref,due:row[7]||supplierDue,amount:0}
      b.amount+=cents(row[3])*(row[2]==='bill'?1:-1)
      bills.set(ref,b)
    }
    // Only receipts recorded after the promise can fulfil it. A reversal
    // cancels its own receipt and cannot offset an unrelated later payment.
    const priorIds=plan.receiptIds&&new Set(plan.receiptIds)
    const received=sum(entries.filter(x=>x.customer&&x.date<=end&&!priorIds?.has(x.original||x.id)).map(x=>x.amount))
    const expected=Math.max(0,Math.min(ar,(plan.expected||0)-Math.max(0,received-(priorIds?0:plan.baseline||0))))
    const missed=expected>0&&plan.promise<end
    const daysOut=[],pending=[...bills.values()].filter(x=>x.amount>0)
    let balance=opening,low=opening,firstGap=null,firstRisk=null,without=opening
    for(let i=0;i<=(plan.days||14);i++){
      const date=shift(end,i)
      const due=pending.filter(x=>x.due===date||(!i&&x.due<date))
      const extra=plan.outDate===date?plan.extra:0
      const payment=sum(due.map(x=>x.amount))+extra
      const income=plan.promise===date?expected:0
      const before=balance-payment
      without-=payment
      low=Math.min(low,before)
      const row={date,opening:balance,due,extra,payment,income,before,close:before+income,without}
      if(!firstGap&&before<0)firstGap=row
      if(!firstRisk&&before<reserve)firstRisk=row
      daysOut.push(row)
      balance=row.close
    }
    const delayedGap=daysOut.find(x=>x.without<0)
    return {end,opening,ar,expected,missed,reserve,low,firstGap,firstRisk,delayedGap,pending,days:daysOut,closing:balance,without}
  }
  // A status is open from its recorded start up to (but not including) its resolution.
  const events=[
    ['2026-11-15','SH-500','project',1,'التعاقد على تجهيز المعرض','Showroom contract'],
    ['2026-11-17','BOM-01','plan',20,'اعتماد الحصر والتصميم','Design and quantities approved'],
    ['2026-11-18','PO-01','purchase',1,'طلب 60 لوحًا إضافيًا','Order for 60 additional boards','2026-11-25'],
    ['2026-11-19','CO-01','approval',1,'طلب إضافة وحدات عرض','Extra display units requested',change.approved],
    ['2026-11-22','GR-01','stock',40,'استلام 40 لوحًا من 60','40 of 60 boards received'],
    ['2026-11-23','PO-01','shortage',20,'نقص 20 لوحًا في موعد الاحتياج','20 boards missing on need date','2026-11-25'],
    ['2026-11-25','GR-02','stock',20,'استلام باقي الألواح','Remaining boards received'],
    ['2026-11-26','WO-01','work',1,'تشغيل الدفعة الأولى','First production batch','2026-12-04'],
    ['2026-11-30','WO-02','work',1,'تشغيل الدفعة الثانية','Second production batch','2026-12-09'],
    ['2026-12-04','QC-01','pass',12,'اعتماد الدفعة الأولى','First batch passed'],
    ['2026-12-06','QC-02','reject',orders[1].remakes,'رفض قطعتين وإعادتهما للتصنيع','Two pieces rejected for remake','2026-12-09'],
    ['2026-12-06','QC-03','pass',6,'اعتماد ست قطع من الدفعة الثانية','Six pieces passed in batch two'],
    ['2026-12-09','QC-04','pass',orders[1].remakes,'قبول القطعتين بعد إعادة التصنيع','Both remakes passed'],
    ...service.map(job=>[asOf,job.id,'work',1,job.ar,job.en]),
    ...deliveries.map(([date,id,,,qty])=>[date,id,'ship',qty,'قطع تم تسليمها','Pieces delivered'])
  ].sort((a,b)=>a[0].localeCompare(b[0]))
  const promised='2026-12-07'
  function operations(end){
    const by=(...types)=>events.filter(e=>e[0]<=end&&types.includes(e[2]))
    const qty=rows=>sum(rows.map(r=>r[3]))
    const count=(value,rows,rule)=>({value,rows,rule,op:true})
    const active=type=>{
      const closed=type==='work'?stockAt(end).issued.filter(p=>p.stage==='closed').map(p=>p.job):[]
      const rows=by(type).map(r=>closed.includes(r[1])?[...r.slice(0,6),asOf]:r)
      if(type==='reject'){
        for(const piece of stockAt(end).issued.filter(p=>p.stage==='repair')){
          rows.push([asOf,piece.job+' · '+piece.id,'reject',1,'إصلاح قطعة متابعة','Follow-up piece for repair'])
        }
      }
      return count(qty(rows.filter(r=>!r[6]||r[6]>end)),rows,'active')
    }
    const plan=qty(by('plan')),passed=qty(by('pass')),shipped=qty(by('ship'))
    const open=by('project').length&&(!plan||shipped<plan)?1:0
    const delivery=by('project','plan','ship')
    return {
      open:count(open,delivery,'open'),
      late:count(open&&end>promised?1:0,delivery,'late'),
      ready:count(Number(open&&passed===plan&&plan>0),by('plan','pass','ship'),'ready'),
      progress:count(plan?100*passed/plan:null,by('plan','pass'),'progress'),
      work:active('work'),purchase:active('purchase'),shortage:active('shortage'),reject:active('reject'),
      approval:active('approval'),shipped:count(shipped,by('ship'),'shipped'),
      delay:count(open||!shipped?null:Math.max(0,days(promised,by('ship').at(-1)[0])),delivery,'delay'),
      remade:count(qty(by('reject').filter(r=>r[6]<=end)),by('reject'),'remade')
    }
  }
  // Match planned costs to posted deliveries and OH-01, never to the payment date.
  function costing(start,end){
    if(start>end)throw new RangeError('Reversed costing period')
    const inPeriod=date=>start<=date&&date<=end
    const jobs=batches.filter(b=>inPeriod(b.date))
    const total=fn=>sum(jobs.map(fn))
    const result=finance(start,end)
    const planned=total(b=>sum(b.planned))+(inPeriod(admin.date)?admin.budget:0)
    const actual=result.cost.value+result.expense.value
    const sales=result.sales.value
    const profit=result.profit.value
    const inventory=stockAt(end)
    const movements=inPeriod(asOf)?inventory.history.filter(e=>e.amount):[]
    const issuedCost=cashSum(movements.map(e=>e.amount))
    const cuts=inPeriod(asOf)?inventory.history.filter(e=>e.cut):[]
    const extraWaste=sum(cuts.map(e=>e.cut.scrap))/1e6
    const extraLoss=cashSum(cuts.map(e=>e.cut.wasteCost))
    const delivered=batches.filter(b=>b.date<=end)
    const input=sum(delivered.map(b=>b.used))
    const scrapArea=sum(delivered.map(b=>b.discard))+inventory.scrap
    const wasteToDate={input,area:scrapArea,rate:input?scrapArea/input*100:null,
      cost:cashSum([...delivered.map(b=>b.wasteCost-b.credit),inventory.scrapCost])}
    const maintenanceRows=maintenanceCosts.filter(r=>inPeriod(r.date))
    const maintenanceTotal=cashSum(maintenanceRows.map(r=>r.total))
    const shifts=timeRows.filter(r=>inPeriod(r.date))
    const timeTotal=cashSum(shifts.map(r=>r.total))
    const drivers={
      ...(maintenanceTotal?{maintenance:-maintenanceTotal}:{}),
      ...(timeTotal?{execution:-timeTotal}:{}),
      ...(issuedCost?{issued:-issuedCost}:{}),
      recovery:total(b=>b.credit),
      depreciation:-total(b=>b.depreciation),
      energy:-total(b=>b.energy.cost),
      price:-total(b=>b.priceImpact),
      waste:-total(b=>b.wasteImpact),
      labour:total(b=>b.planned[1]-b.actual[1]),
      logistics:total(b=>b.planned[2]-b.actual[2]),
      remake:-total(b=>b.actual[3]),
      admin:inPeriod(admin.date)?admin.budget-admin.actual:0
    }
    const used=total(b=>b.used),waste=total(b=>b.waste)
    const changeCost=change.boards*rates.quote+change.hours*rates.hour+change.freight
    const budget=sum(batches.map(b=>sum(b.planned)))+admin.budget
    const originalCost=budget-changeCost
    const paidRemake=records.find(r=>r[1]==='QA-02')
    const failed=events.find(e=>e[1]==='QC-02')
    const passed=events.find(e=>e[1]==='QC-04')
    const stock=inventory.onHand
    const credit=total(b=>b.credit),recovered=total(b=>b.recovered)
    return {maintenanceRows,maintenanceTotal,shifts,timeTotal,jobs,inventory,movements,wasteToDate,cuts,extraWaste,extraLoss,issuedCost,stock,credit,recovered,discard:waste-recovered,discardCost:total(b=>b.wasteCost)-credit,
      discardRate:used?100*(waste-recovered)/used:null,depreciation:total(b=>b.depreciation),kWh:total(b=>b.energy.kWh),energy:total(b=>b.energy.cost),planned,actual,sales,profit,drivers,plannedProfit:sales-planned,
      delta:cashSum([planned,-actual]),qty:total(b=>b.qty),used,waste,allowed:total(b=>b.plannedWaste),
      wasteCost:total(b=>b.wasteCost),rate:used?100*waste/used:null,
      plannedArea:total(b=>b.plannedArea),remakes:total(b=>b.remakes),
      remakeCost:total(b=>b.actual[3]),hasAdmin:inPeriod(admin.date),
      payment:inPeriod(paidRemake[0])?paidRemake:null,
      quality:[failed,passed].filter(e=>e[0]<=end),
      originalCost,originalProfit:original-originalCost,approved:end>=change.approved,
      budget,changeCost,changeProfit:extra-changeCost,
      full:start<=batches[0].date&&end>=admin.date,
      margin:sales?profit/sales*100:null,markup:actual&&sales?profit/actual*100:null}
  }
  return {pageFile,pilot,pilotKey,activePilot,storageKey,forecast,latest,timeCost,workflow,checks,cutPlan,service,replay,loadJournal,stockAt,fit,offcutRegister,machines,depreciationFor,power,energyFor,costing,rates,batches,change,admin,purchased,operations,events,promised,asOf,first,original,extra,due,supplierDue,deliveries,records,shift,days,range,previous,finance}
})()
if(typeof module!=='undefined')module.exports=showroom

// Each tab selects a local SH-500 practice ledger. Static examples stay independent.
if(typeof window!=='undefined')(()=>{
 const {pilot,pilotKey,activePilot,storageKey}=showroom
 const ar=document.documentElement.lang==='ar',t=(a,b)=>ar?a:b
 const bar=document.createElement('details')
 bar.className='pilot-context'
 const main=document.querySelector('main')
 const crumb=main.querySelector('.owner-path')
 if(crumb)crumb.after(bar);else main.prepend(bar)
 if(!pilot){
  const choice=document.getElementById('supplier-choice')
  if(choice)choice.disabled=true
  bar.open=true
  bar.innerHTML='<summary>'+t('تعذر تحديد المصنع. الحركات متوقفة.','Workspace unavailable. Entries paused.')+'</summary><button>'+t('فتح المصنع أ','Open factory A')+'</button>'
  bar.querySelector('button').onclick=()=>{try{sessionStorage.setItem(pilotKey,'A');location.reload()}catch{bar.querySelector('button').textContent=t('فعّل تخزين المتصفح','Enable browser storage')}}
  return
 }
 const key=storageKey('maktabi.pilot.profile.v1')
 const code=id=>ar?(id==='A'?'أ':'ب'):id
 const initial=pilot==='A'?[t('الأفق للأثاث','Horizon Furniture'),t('عميل الأفق','Horizon customer'),t('مورد الأفق','Horizon supplier')]:
  [t('النخيل للتجهيزات','Palm Interiors'),t('عميل النخيل','Palm customer'),t('مورد النخيل','Palm supplier')]
 const fields=['company','customer','supplier']
 const titles=[t('اسم المصنع','Factory name'),t('عميل المعرض','Showroom customer'),t('مورد الألواح','Board supplier')]
 let raw,profile
 function readProfile(){
  try{
   raw=localStorage.getItem(key)
   const next=raw===null?initial:JSON.parse(raw)
   profile=Array.isArray(next)&&next.length===3&&next.every(x=>typeof x==='string'&&x.trim()&&x.length<=48)?next:null
  }catch{profile=null}
 }
 readProfile()
 const caption=t('مصنع تجريبي ','Demo factory ')+code(pilot)
 bar.innerHTML=`<summary><span class="pilot-mark">${code(pilot)}</span><strong dir="auto"></strong><span>${t('تبديل المصنع','Switch factory')}</span></summary>
 <div class="pilot-body"><p>${t('لتجربة إدارة مصنع أثاث وتجهيزات. يبدأ المصنعان بنفس مثال المعرض. تُحفظ حركات كل مصنع محليًا على هذا الجهاز، والاختيار يخص علامة التبويب الحالية. استخدم أسماء وهمية فقط.','Furniture and fit-out pilot. Both factories start with the same showroom example. Each stores its changes locally on this device. Selection applies to this tab. Use fictional names only.')}</p>
 <p>${t('الأسماء تخص تقرير المعرض فقط. أمثلة الورشة والتحصيل والجرد مستقلة. التبديل يعيد تحميل الصفحة ويفقد المدخلات غير المحفوظة.','Names apply to the showroom report only. Workshop, collection and count samples are separate. Switching reloads this page and discards unsaved fields.')}</p>
 <button type="button" data-switch>${t('الانتقال إلى المصنع ','Switch to factory ')+code(pilot==='A'?'B':'A')}</button>
 <form>${titles.map((label,i)=>'<label>'+label+'<input name="'+fields[i]+'" required maxlength="48" dir="auto" autocomplete="off"></label>').join('')}<button>${t('حفظ بيانات المصنع','Save factory details')}</button></form>
 <p role="status"></p></div><div class="pilot-report"></div>`
 const form=bar.querySelector('form'),status=bar.querySelector('[role=status]')
 // Keep the edit baseline separate from the latest profile shown in reports.
 let baseRaw,baseNames,saving=false
 const refresh=document.createElement('button')
 refresh.type='button'
 refresh.hidden=true
 refresh.textContent=t('تحميل آخر نسخة محفوظة','Load latest saved details')
 status.after(refresh)
 function dirty(){
  return baseNames&&fields.some((k,i)=>form.elements[k].value!==baseNames[i])
 }
 function paint(keepDraft=false){
  const initials=profile?.[0].split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('')
  bar.querySelector('.pilot-mark').textContent=initials||code(pilot)
  bar.querySelector('strong').textContent=caption+' · '+(profile?.[0]||'—')+' · SH-500'
  bar.querySelector('.pilot-report').textContent=profile?titles.slice(1).map((title,i)=>title+' · '+profile[i+1]).join('   |   '):''
  const report=document.querySelector('[data-pilot-report]')
  if(report)report.textContent=showroom.reportIdentity()
  const conflict=keepDraft&&(raw!==baseRaw||!profile)
  refresh.hidden=!conflict||!profile
  if(conflict){
   status.textContent=t('تغيّرت بيانات المصنع. بقيت مسودتك في الحقول. انسخ تعديلاتك قبل تحميل آخر نسخة.','Factory details changed. Your draft remains in the fields. Copy your edits before loading the latest version.')
   return
  }
  if(keepDraft)return
  baseRaw=raw
  baseNames=profile
  form.hidden=!profile
  if(profile)fields.forEach((f,i)=>form.elements[f].value=profile[i])
  else status.textContent=t('تعذرت قراءة الملف. لم يتم استبداله.','Profile unavailable. Stored data preserved.')
 }
 function reconcile(){
  const previous=raw
  const available=!!profile
  readProfile()
  if(previous===raw&&available===!!profile)return
  status.textContent=''
  paint(dirty())
 }
 refresh.onclick=()=>{
  if(saving||!confirm(t('تجاهل المسودة وتحميل آخر نسخة محفوظة؟','Discard this draft and load the latest saved details?')))return
  readProfile()
  if(!profile){paint(true);return}
  status.textContent=''
  paint()
  form.elements.company.focus()
 }
 showroom.reportIdentity=()=>bar.querySelector('strong').textContent+' · '+bar.querySelector('.pilot-report').textContent
 paint()
 bar.querySelector('[data-switch]').onclick=()=>{
  if(!confirm(t('تبديل المصنع؟ ستفقد المدخلات غير المحفوظة.','Switch factory and discard unsaved inputs?')))return
  try{sessionStorage.setItem(pilotKey,pilot==='A'?'B':'A');location.reload()}
  catch{status.textContent=t('تعذر تبديل المصنع.','Could not switch factory.')}
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(saving||!baseNames)return
  const expected=baseRaw
  const inputs=fields.map(k=>form.elements[k].value)
  const names=inputs.map(x=>x.trim())
  if(names.some(x=>!x)){status.textContent=t('أدخل الأسماء الثلاثة.','Enter all three names.');return}
  const commit=()=>{
   if(activePilot()!==pilot){
    status.textContent=t('تغير المصنع. أعد تحميل الصفحة.','Factory changed. Reload this page.')
    return
   }
   if(localStorage.getItem(key)!==expected){reconcile();return}
   if(fields.some((k,i)=>form.elements[k].value!==inputs[i]))return
   const next=JSON.stringify(names)
   localStorage.setItem(key,next)
   raw=next;profile=names;paint()
   status.textContent=t('حُفظت الأسماء على هذا الجهاز.','Names saved on this device.')
  }
  saving=true
  try{
   if(navigator.locks)await navigator.locks.request(key,commit)
   else commit()
  }catch{status.textContent=t('تعذر حفظ البيانات.','Could not save changes.')}
  finally{saving=false}
 }
 window.addEventListener('storage',e=>{
  if(e.key===key||e.key===null)reconcile()
 })
 window.addEventListener('pageshow',event=>{
  if(!event.persisted)return
  if(activePilot()!==pilot)location.reload()
  else reconcile()
 })
})()
