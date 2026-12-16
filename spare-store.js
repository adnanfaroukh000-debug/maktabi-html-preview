// Amounts are piastres. Only matched goods receipts create payable invoices.
function supplierBook(history){
 const d=typeof showroom==='undefined'?require('./showroom.js'):showroom
 const entries=[],bills=[]
 const valid=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&d.shift(v,0)===v
 const number=x=>typeof x==='string'&&x.trim()&&x.length<=50
 const norm=x=>x.normalize('NFKC').replace(/\s+/g,' ').trim().toLowerCase().replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632)
 const sum=rs=>rs.reduce((a,r)=>a+r.amount,0)
 function apply(e){
  const {op,date,ref,amount}=e
  if(!valid(date)||date<d.asOf||date>d.shift(d.asOf,13))throw Error('date')
  const serial=String(entries.length+1).padStart(3,'0')
  if(op==='invoice'){
   const {receipts,code,due}=e
   if(!Array.isArray(receipts)||!receipts.length||new Set(receipts).size!==receipts.length)throw Error('match')
   const lines=receipts.map(id=>history.find(h=>h.id===id&&h.op==='receive'))
   if(lines.some(r=>!r||r.invoice||r.date>date||r.ref!==lines[0].ref)||amount!==sum(lines))throw Error('match')
   const {vendor,ref:po}=lines[0]
   if(!number(code)||bills.some(b=>!b.voided&&norm(b.vendor)===norm(vendor)&&norm(b.code)===norm(code)))throw Error('duplicate')
   if(!valid(due)||due<date)throw Error('date')
   const id='AP-'+serial
   for(const r of lines)r.invoice=id
   bills.push({id,code:code.trim(),vendor,po,date,due,amount,lines,paid:0,last:date})
   entries.push({id,bill:id,kind:'bill',date,due,amount,po})
   return
  }
  const bill=bills.find(b=>b.id===ref)
  if(!bill||bill.voided||date<bill.last)throw Error('date')
  const common={bill:ref,date,due:bill.due,po:bill.po}
  if(op==='pay'){
   if(!Number.isSafeInteger(amount)||amount<1||amount>bill.amount-bill.paid)throw Error('amount')
   if(!['cash','bank'].includes(e.method)||!number(e.code)||entries.some(x=>x.code&&norm(x.code)===norm(e.code)))throw Error('voucher')
   const base=d.finance(d.first,d.asOf,[])[e.method].value
   const kind=e.method==='cash'?'supplierCash':'supplier'
   const other=entries.filter(r=>r.kind===kind)
   for(const cutoff of new Set([date,...other.filter(r=>r.date>date).map(r=>r.date)])){
    if(sum(other.filter(r=>r.date<=cutoff))+amount>Math.round(base*100))throw Error('funds')
   }
   entries.push({...common,id:'PV-'+serial,kind,amount,code:e.code.trim()})
   bill.paid+=amount
  }else if(op==='reverse'){
   const pv=entries.find(v=>v.bill===ref&&v.id===e.voucher&&v.code&&!v.reversed)
   if(!pv)throw Error('voucher')
   pv.reversed='RV-'+serial
   entries.push({...common,id:pv.reversed,kind:pv.kind,amount:-pv.amount,original:pv.id})
   bill.paid-=pv.amount
  }else if(op==='void'&&!bill.paid){
   bill.voided='CN-'+serial
   entries.push({...common,id:bill.voided,kind:'bill',amount:-bill.amount})
   for(const r of bill.lines)delete r.invoice
  }else throw Error('state')
  bill.last=date
 }
 return {entries,bills,apply}
}
// SH-500 local stock ledger. Integer units; all lot values are in piastres.
const spareStore=(()=>{
 const catalog=[
  ['SP-01','فلتر تبريد','Coolant filter','CNC-01',3,2,6,15000],
  ['SP-02','سير نقل','Drive belt','SAW-02',1,1,4,32000],
  ['SP-03','محمل دوران','Bearing','',4,2,8,9500]
 ]
 function create(){
  const items=catalog.map(([id,ar,en,machine,opening,min,target,price])=>({
   id,ar,en,machine,opening,min,target,price,lots:[{source:'OPEN',qty:opening,price}],allocations:[],requests:[]
  }))
  const history=[]
  const accounts=supplierBook(history)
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
  function apply(e,orders){
   const {op,sku,qty,ref}=e
   if(['invoice','pay','reverse','void'].includes(op))return accounts.apply(e)
   const item=items.find(x=>x.id===sku)
   if(!item||!Number.isInteger(qty)||qty<1||qty>10000)throw Error('quantity')
   const b=balance(item)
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
     line.amount=qty*e.price
    }else if(op==='receive'){
     if(!req.po||qty>req.qty-req.received)throw Error('receipt')
     const d=typeof showroom==='undefined'?require('./showroom.js'):showroom
     line.date=e.date??d.asOf
     if(!Array.from({length:14},(_,i)=>d.shift(d.asOf,i)).includes(line.date))throw Error('date')
     line.vendor=req.vendor
     line.price=req.price
     req.received+=qty
     line.ref=req.po
     line.id='GR-'+serial
     line.amount=qty*req.price
     item.lots.push({source:line.id,qty,price:req.price})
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
    if(!a){a={ref,held:0,issued:[]};item.allocations.push(a)}
    if(op==='reserve'){
     if(qty>b.available)throw Error('available')
     a.held+=qty
    }else if(op==='release'){
     if(qty>a.held)throw Error('held')
     a.held-=qty
    }else if(op==='issue'){
     if(job.status!=='active'||qty>a.held)throw Error('held')
     a.held-=qty
     let left=qty
     for(const lot of item.lots){
      const n=Math.min(left,lot.qty)
      if(!n)continue
      lot.qty-=n
      left-=n
      a.issued.push({lot,qty:n,issue:line.id})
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
  return {items,history,apply,balance,accounts}
 }
 return {create}
})()
if(typeof module!=='undefined')module.exports=spareStore
