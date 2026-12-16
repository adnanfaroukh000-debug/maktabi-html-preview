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
  return {items,history,apply,balance}
 }
 return {create}
})()
if(typeof module!=='undefined')module.exports=spareStore
