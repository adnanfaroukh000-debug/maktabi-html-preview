// Amounts are piastres. Only matched goods receipts create payable invoices.
function normalizeSpareId(x){
 return x.normalize('NFKC').replace(/\s+/g,' ').trim().toLowerCase().replace(/[٠-٩۰-۹]/g,c=>c.charCodeAt(0)&15)
}
function supplierBook(history,posted){
 const d=typeof showroom==='undefined'?require('./showroom.js'):showroom
 const entries=[],bills=[]
 const opening=d.finance(d.first,d.asOf,[])
 const original={id:'SUP-01',due:d.supplierDue,amount:Math.round(opening.ap.value*100),paid:0,last:d.asOf,po:'PO-01'}
 const settings={days:14,reserve:0,expected:0,extra:0}
 const customerLimit=Math.round(opening.ar.value*100)
 const valid=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&d.shift(v,0)===v
 const number=x=>typeof x==='string'&&x.trim()&&x.length<=50
 const norm=normalizeSpareId
 const legacy=x=>x.normalize('NFKC').replace(/\s+/g,' ').trim().toLowerCase().replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632)
 const duplicate=(e,match)=>match(norm)&&(!posted(e)||match(legacy))
 const usedVoucher=e=>duplicate(e,id=>entries.some(x=>x.code&&id(x.code)===id(e.code)))
 const sum=rs=>rs.reduce((a,r)=>a+r.amount,0)
 const receipts=()=>entries.filter(x=>x.customer)
 const free=r=>r.amount-sum(entries.filter(v=>v.funding===r.id))
 function checkFunds(date,method,amount){
  const cash=method==='cash'
  const rows=entries.filter(r=>cash?['customerCash','supplierCash'].includes(r.kind):['receipt','supplier'].includes(r.kind))
  for(const cutoff of new Set([date,...rows.filter(r=>r.date>date).map(r=>r.date)])){
   const spent=rows.reduce((n,r)=>n+(r.date>cutoff?0:r.customer?-r.amount:r.amount),0)
   if(spent+amount>Math.round(opening[method].value*100))throw Error('funds')
  }
 }
 function apply(e){
  const {op,date,ref,amount}=e
  if(!valid(date)||date<d.asOf||date>d.shift(d.asOf,13))throw Error('date')
  const serial=String(entries.length+1).padStart(3,'0')
  if(op==='forecast'){
   if(![7,14,30].includes(e.days)||![e.reserve,e.expected,e.extra].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=1e11))throw Error('amount')
   if(e.expected>customerLimit-sum(receipts()))throw Error('amount')
   for(const [v,when] of [[e.expected,e.promise],[e.extra,e.outDate]]){
    if(v&&(!valid(when)||when<date||when>d.shift(date,30)))throw Error('date')
   }
   Object.assign(settings,{days:e.days,reserve:e.reserve,expected:e.expected,extra:e.extra,promise:e.promise,outDate:e.outDate,baseline:sum(receipts()),receiptIds:receipts().map(x=>x.id)})
   return
  }
  if(op==='collect'||op==='refund'){
   if(receipts().some(x=>x.date>date))throw Error('date')
   if(op==='collect'){
    if(!Number.isSafeInteger(amount)||amount<1||amount>customerLimit-sum(receipts()))throw Error('amount')
    if(!['cash','bank'].includes(e.method)||!number(e.code)||usedVoucher(e))throw Error('voucher')
    entries.push({customer:true,id:'CR-'+serial,kind:e.method==='cash'?'customerCash':'receipt',amount,date,code:e.code.trim(),method:e.method})
   }else{
    const r=receipts().find(v=>v.id===ref&&v.amount>0&&!v.reversed)
    if(!r||free(r)!==r.amount)throw Error('linked')
    checkFunds(date,r.method,r.amount)
    r.reversed='CX-'+serial
    entries.push({customer:true,id:r.reversed,kind:r.kind,amount:-r.amount,date,original:r.id,method:r.method})
   }
   return
  }
  if(op==='invoice'){
   const {receipts,code,due}=e
   if(!Array.isArray(receipts)||!receipts.length||new Set(receipts).size!==receipts.length)throw Error('match')
   const lines=receipts.map(id=>history.find(h=>h.id===id&&h.op==='receive'))
   if(lines.some(r=>!r||r.invoice||r.date>date||r.ref!==lines[0].ref)||amount!==sum(lines))throw Error('match')
   const {vendor,ref:po}=lines[0]
   if(!number(code)||duplicate(e,id=>bills.some(b=>!b.voided&&id(b.vendor)===id(vendor)&&id(b.code)===id(code))))throw Error('duplicate')
   if(!valid(due)||due<date)throw Error('date')
   const id='AP-'+serial
   for(const r of lines)r.invoice=id
   bills.push({id,code:code.trim(),vendor,po,date,due,amount,lines,paid:0,last:date})
   entries.push({id,bill:id,kind:'bill',date,due,amount,po})
   return
  }
  const bill=ref==='SUP-01'?original:bills.find(b=>b.id===ref)
  if(!bill||bill.voided||date<bill.last)throw Error('date')
  if(op==='priority'){
   if(amount===0){delete bill.condition;return}
   if(!Number.isSafeInteger(amount)||amount<1||amount>bill.amount-bill.paid)throw Error('amount')
   if(!valid(e.need)||e.need<date||e.need>d.shift(d.asOf,13)||!Number.isInteger(e.delay)||e.delay<1||e.delay>14)throw Error('date')
   if(e.machine&&!d.machines.some(m=>m.id===e.machine))throw Error('machine')
   bill.condition={need:e.need,delay:e.delay,machine:e.machine||'',threshold:bill.paid+amount}
   return
  }
  const common={bill:ref,date,due:bill.due,po:bill.po}
  if(op==='pay'){
   if(!Number.isSafeInteger(amount)||amount<1||amount>bill.amount-bill.paid)throw Error('amount')
   if(!['cash','bank'].includes(e.method)||!number(e.code)||usedVoucher(e))throw Error('voucher')
   const kind=e.method==='cash'?'supplierCash':'supplier'
   checkFunds(date,e.method,amount)
   if(e.funding){
    const r=receipts().find(x=>x.id===e.funding&&!x.reversed&&x.method===e.method&&x.date<=date)
    if(!r||free(r)<amount||entries.some(x=>x.funding===e.funding&&x.date>date))throw Error('linked')
   }
   entries.push({...common,id:'PV-'+serial,kind,amount,code:e.code.trim(),funding:e.funding})
   bill.paid+=amount
  }else if(op==='reverse'){
   const pv=entries.find(v=>v.bill===ref&&v.id===e.voucher&&v.code&&!v.reversed)
   if(!pv)throw Error('voucher')
   pv.reversed='RV-'+serial
   entries.push({...common,id:pv.reversed,kind:pv.kind,amount:-pv.amount,original:pv.id,funding:pv.funding})
   bill.paid-=pv.amount
  }else if(op==='void'&&!bill.paid&&bill!==original){
   bill.voided='CN-'+serial
   entries.push({...common,id:bill.voided,kind:'bill',amount:-bill.amount})
   for(const r of bill.lines)delete r.invoice
  }else throw Error('state')
  bill.last=date
 }
 return {entries,bills,apply,settings,original,free}
}
// SH-500 local stock ledger. Integer units; all lot values are in piastres.
const spareStore=(()=>{
 const catalog=[
  ['SP-01','فلتر تبريد','Coolant filter','CNC-01',3,2,6,15000],
  ['SP-02','سير نقل','Drive belt','SAW-02',1,1,4,32000],
  ['SP-03','محمل دوران','Bearing','',4,2,8,9500]
 ]
 function create(posted=()=>false){
  const items=catalog.map(([id,ar,en,machine,opening,min,target,price])=>({
   id,ar,en,machine,opening,min,target,price,lots:[{source:'OPEN',qty:opening,price}],allocations:[],requests:[]
  }))
  const history=[]
  const accounts=supplierBook(history,posted)
  function latestIssuedReceipt(ref){
   const dates=items.flatMap(item=>item.allocations
    .filter(allocation=>allocation.ref===ref)
    .flatMap(allocation=>allocation.issued.filter(take=>take.qty>0).map(take=>take.date||take.lot.date||'')))
   return dates.reduce((latest,date)=>date>latest?date:latest,'')
  }
  function balance(item){
   const sum=(xs,fn)=>xs.reduce((a,x)=>a+fn(x),0)
   const stock=sum(item.lots,x=>x.qty),value=sum(item.lots,x=>x.qty*x.price)
   const held=sum(item.allocations,x=>x.held)
   const available=stock-held
   const demand=item.requests.filter(x=>!x.cancelled&&x.qty>x.received)
   const transit=sum(demand.filter(x=>x.po),x=>x.qty-x.received)
   const pending=sum(demand.filter(x=>!x.po),x=>x.qty)
   const low=available<=item.min
   return {stock,value,held,available,low,transit,pending,suggest:low?Math.max(0,item.target-available-transit-pending):0}
  }
  // Check each cutoff: an earlier hold must not consume units already promised later.
  function reservable(item,date){
   const holds=item.allocations.flatMap(a=>a.holds)
   const dates=new Set([date,...holds.filter(h=>h.date>date).map(h=>h.date)])
   let free=Infinity
   for(const cutoff of dates){
    const stock=item.lots.reduce((n,l)=>n+(!l.date||l.date<=cutoff?l.qty:0),0)
    const held=holds.reduce((n,h)=>n+(h.date<=cutoff?h.qty:0),0)
    free=Math.min(free,stock-held)
   }
   return Math.max(0,free)
  }
  function consumeHolds(a,qty,latest=false){
   // Issue from the earliest reservation, release the newest first.
   while(qty>0){
    const hold=latest?a.holds.at(-1):a.holds[0]
    const n=Math.min(qty,hold.qty)
    hold.qty-=n
    qty-=n
    if(!hold.qty)latest?a.holds.pop():a.holds.shift()
   }
  }
  function apply(e,orders){
   const {op,sku,qty,ref}=e
   if(['priority','invoice','pay','reverse','void','forecast','collect','refund'].includes(op))return accounts.apply(e)
   const item=items.find(x=>x.id===sku)
   if(!item||!Number.isInteger(qty)||qty<1||qty>10000)throw Error('quantity')
   const b=balance(item)
   // Never reprice an existing issue by inserting an earlier issue or receipt.
   // Already persisted historical rows must remain readable at their original cost.
   if((op==='issue'||op==='receive')&&e.date&&item.lastIssue>e.date&&!posted(e))throw Error('fifoDate')
   const serial=String(history.length+1).padStart(3,'0')
   const line={sku,op,qty,id:'MV-'+serial,amount:0,sources:[]}
   if(op==='request'){
    if(!b.suggest||qty>b.suggest)throw Error('covered')
    line.id='PR-'+serial
    item.requests.push({id:line.id,qty,received:0})
   }else if(['order','receive','cancel'].includes(op)){
    const req=item.requests.find(x=>x.id===ref)
    if(!req||req.cancelled||req.qty===req.received)throw Error('request')
    line.ref=ref
    if(op==='order'){
     if(req.po||qty!==req.qty||!Number.isInteger(e.price)||e.price<=0||e.price>100000000||typeof e.vendor!=='string'||!e.vendor.trim()||e.vendor.length>80)throw Error('order')
     line.id='PO-'+serial
     Object.assign(req,{po:line.id,price:e.price,vendor:e.vendor.trim()})
     if(e.terms){
      const {delivery,advance,credit,need}=e.terms
      const d=typeof showroom==='undefined'?require('./showroom.js'):showroom
      const dates=Array.from({length:14},(_,i)=>d.shift(d.asOf,i))
      if(!dates.includes(delivery)||!dates.includes(need)||!Number.isInteger(advance)||advance<0||advance>100||
        !Number.isInteger(credit)||credit<0||credit>90)throw Error('terms')
      req.terms={delivery,advance,credit,need}
     }
     line.amount=qty*e.price
    }else if(op==='receive'){
     if(!req.po||qty>req.qty-req.received)throw Error('receipt')
     const d=typeof showroom==='undefined'?require('./showroom.js'):showroom
     line.date=e.date??d.asOf
     if(!Array.from({length:14},(_,i)=>d.shift(d.asOf,i)).includes(line.date))throw Error('date')
     line.vendor=req.vendor
     line.price=req.price
     if(req.terms)line.terms=req.terms
     req.received+=qty
     line.ref=req.po
     line.id='GR-'+serial
     line.amount=qty*req.price
     item.lots.push({source:line.id,qty,price:req.price,date:line.date})
    }else{
     if(qty!==req.qty-req.received)throw Error('request')
     req.cancelled=true
     line.ref=req.po||ref
    }
   }else{
    const job=orders.find(x=>x.ref===ref)
    if(!job||!['planned','active'].includes(job.status)||(item.machine&&item.machine!==job.machine))throw Error('ticket')
    line.ref=ref
    let a=item.allocations.find(x=>x.ref===ref)
    if(!a){a={ref,held:0,issued:[],holds:[]};item.allocations.push(a)}
    if(op==='reserve'){
     if(qty>b.available)throw Error('available')
     if(e.date!==undefined){
      const d=typeof showroom==='undefined'?require('./showroom.js'):showroom
      if(!Array.from({length:14},(_,i)=>d.shift(d.asOf,i)).includes(e.date))throw Error('reserveDate')
      if(qty>reservable(item,e.date)&&!posted(e))throw Error('reserveDate')
      line.date=e.date
     }
     a.holds.push({date:line.date||'',qty})
     a.holds.sort((x,y)=>x.date.localeCompare(y.date))
     a.held+=qty
    }else if(op==='release'){
     if(qty>a.held)throw Error('held')
     consumeHolds(a,qty,true)
     a.held-=qty
    }else if(op==='issue'){
     if(job.status!=='active'||qty>a.held)throw Error('held')
     // Undated issues must replay in their original journal order at the original cost.
     let lots=item.lots
     if(e.date!==undefined){
      const d=typeof showroom==='undefined'?require('./showroom.js'):showroom
      const first=d.shift(d.asOf,Math.floor(job.start/1440))
      if(!Array.from({length:14},(_,i)=>d.shift(d.asOf,i)).includes(e.date)||e.date<first)throw Error('issueDate')
      if(a.holds.reduce((n,h)=>n+(h.date<=e.date?h.qty:0),0)<qty)throw Error('issueDate')
      if(!item.lastIssue||e.date>item.lastIssue)item.lastIssue=e.date
      line.date=e.date
      lots=lots.filter(l=>!l.date||l.date<=e.date).sort((a,b)=>(a.date||'').localeCompare(b.date||''))
      if(lots.reduce((n,l)=>n+l.qty,0)<qty)throw Error('issueDate')
     }
     consumeHolds(a,qty)
     a.held-=qty
     let left=qty
     for(const lot of lots){
      const n=Math.min(left,lot.qty)
      if(!n)continue
      lot.qty-=n
      left-=n
      a.issued.push({lot,qty:n,issue:line.id,date:line.date})
      line.amount+=n*lot.price
      line.sources.push(lot.source)
     }
     if(left)throw Error('available')
    }else if(op==='return'){
     let left=qty
     for(const take of a.issued.slice().reverse()){
      const n=Math.min(left,take.qty)
      if(!n)continue
      take.lot.qty+=n
      take.qty-=n
      left-=n
      line.amount-=n*take.lot.price
      line.sources.push(take.issue)
     }
     if(left)throw Error('issued')
    }else throw Error('action')
    job.reserved=(job.reserved||0)+(op==='reserve'?qty:['issue','release'].includes(op)?-qty:0)
    job.spareCents=(job.spareCents||0)+line.amount
    if(line.amount)job.spareRefs=(job.spareRefs||[]).concat(line.id)
   }
   history.push(line)
  }
  return {items,history,apply,balance,accounts,latestIssuedReceipt,reservable}
 }
 return {create,normalizeId:normalizeSpareId}
})()
if(typeof module!=='undefined')module.exports=spareStore
