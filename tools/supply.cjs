// Static bilingual render for the showroom example. Run with Node and jsdom 20.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const {JSDOM} = require('jsdom')
const {required,reserved,received,need,expected,quotes,threshold} = require('./supply.json')
const ordered = required-reserved
const remaining = ordered-received
const rate = Math.round(received*1000/ordered)/10
const [a,b] = quotes
const amount = ordered*a.price
const diff = (x,y)=>(Date.parse(x)-Date.parse(y))/86400000
// This scenario is a partial delivery against quote A, not a warehouse posting.
assert([required,reserved,received,a.price,b.price,threshold].every(n=>Number.isSafeInteger(n)&&n>0))
assert(remaining>0 && a.price>b.price && amount>threshold)
assert(diff(need,a.date)>0 && diff(expected,need)>0 && diff(b.date,expected)>0)
const output = new Map()
for(const lang of ['ar','en']){
  const ar=lang==='ar'
  const t=(x,y)=>ar?x:y
  const num=n=>n.toLocaleString(t('ar-EG','en-US'))
  const money=n=>t(num(n)+' ج.م','EGP '+num(n))
  const date=iso=>new Intl.DateTimeFormat(t('ar-EG','en-GB'),{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(iso))
  const time=iso=>'<time datetime="'+iso+'">'+date(iso)+'</time>'
  const link=(href,label)=>'<a class="text-primary underline" href="'+href+'">'+label+'</a>'
  const order='<bdi dir="ltr">PO-DEMO-104</bdi>'
  const late=diff(expected,need), shift=diff(expected,a.date)
  const variance=t('الموعد الجديد بعد موعد العرض '+(shift===2?'بيومين':'بـ '+num(shift)+' أيام')+'، وبعد احتياج المشروع '+(late===1?'بيوم واحد':'بـ '+num(late)+' أيام')+'.','The revised date is '+shift+' days later than quoted and '+late+' day'+(late===1?'':'s')+' after the project needs the boards.')
  const risk=t('خطر تأخير التوريد · المتبقي '+num(remaining)+' ألواح','Delivery risk · '+num(remaining)+' boards outstanding')
  const progress=t('سجّلت المشتريات استلام '+num(received)+' من '+num(ordered)+' ألواح بلوط ('+num(rate)+'٪).','Purchasing reports '+num(received)+' of '+num(ordered)+' oak boards received ('+num(rate)+'%).')
  const timing=t('الاحتياج يوم '+time(need)+'، والمتوقع للباقي يوم '+time(expected)+'.','Required by '+time(need)+'. The balance is expected on '+time(expected)+'.')
  const action=t('على مسؤول المشتريات تأكيد وصول الباقي قبل التشغيل أو تنسيق بديل مع مدير المشروع.','Purchasing should confirm the balance before production or arrange an alternative with the project manager.')
  const pending=t('لا يوجد سند استلام لهذا الأمر في المعاينة.','No warehouse receipt is available for this order in the preview.')
  const warehouse=link('ledger-warehouse.html#showroom-receiving',t('مطابقة الكمية في المخزن','Check warehouse records'))
  const back=link('owner-dashboard.html#supply-risk',t('العودة لتنبيه المالك','Back to owner alert'))
  const details=link('ledger-purchases.html#purchase-orders-title',t('مراجعة أمر الشراء','Review purchase order'))
  function edit(file,render){
    const path=lang+'/'+file+'.html'
    const source=fs.readFileSync(path,'utf8')
    const dom=new JSDOM(source,{includeNodeLocations:true})
    const d=dom.window.document
    const edits=[]
    function save(node,html=node.outerHTML){
      const {startOffset,endOffset}=dom.nodeLocation(node)
      edits.push([startOffset,endOffset,html])
    }
    render(s=>{const n=d.querySelector(s);assert(n,path+' '+s);return n},save,d)
    let html=source,limit=source.length
    for(const [start,end,part] of edits.sort((x,y)=>y[0]-x[0])){
      assert(end<=limit)
      html=html.slice(0,start)+part.replace(/\r?\n/g,source.includes('\r\n')?'\r\n':'\n')+html.slice(end)
      limit=start
    }
    output.set(path,html)
    dom.window.close()
  }
  edit('owner-dashboard',($,save)=>{
    const card=$('main a[href="ledger-purchases.html#purchase-orders-title"]').closest('article')
    card.id='supply-risk'
    card.tabIndex=-1
    card.querySelector('h2, h3').textContent=risk
    card.querySelector('p').innerHTML=t('معرض الأثاث التجريبي · ','Sample furniture showroom · ')+progress+' '+timing+' '+pending+' '+action
    save(card)
  })
  edit('ledger-purchases',($,save)=>{
    const req=$('#purchase-request')
    const cells=req.querySelectorAll('dd')
    cells[0].textContent=num(required)
    cells[1].textContent=num(reserved)
    cells[2].querySelector('strong').textContent=num(ordered)+t(' ألواح',' boards')
    const ref=req.querySelector('a[href$="#materials-handoff"]')
    ref.textContent=t('مثال منفصل لطريقة تسليم الحصر في مشروع الورشة','Separate workshop example of a materials handoff')
    ref.closest('p').innerHTML=t('لا يوجد حصر معتمد مرفق لطلب المعرض. ','No approved takeoff is attached to the showroom request. ')+ref.outerHTML
    save(req)
    const offers=$('#offer-comparison')
    offers.querySelector('p').innerHTML='<bdi dir="ltr">PR-DEMO-104</bdi> · '+t('مقارنة قبل الضريبة لعدد '+num(ordered)+' ألواح بلوط بسُمك ١٨ مم. موعد الاحتياج ','Before tax for '+num(ordered)+' oak boards, 18 mm thick. Required by ')+time(need)+'.'
    offers.querySelectorAll('tbody tr').forEach((row,i)=>{
      const quote=quotes[i]
      row.cells[2].textContent=money(quote.price)
      row.cells[3].innerHTML=time(quote.date)
      row.cells[6].textContent=money(quote.price*ordered)
    })
    const approval=[...offers.querySelectorAll('p')].find(p=>p.textContent.includes('APR-DEMO-104'))
    approval.previousElementSibling.innerHTML=t('تكلفة العرض أ أعلى بمقدار '+money((a.price-b.price)*ordered)+'، وموعده الأصلي قبل الاحتياج. العرض ب لا يعالج النقص لأن موعده بعد الاحتياج.','Quote A costs '+money((a.price-b.price)*ordered)+' more and originally offered delivery before the need date. Quote B cannot cover the gap on time.')
    approval.innerHTML=t('قيمة الأمر '+money(amount)+' تتجاوز حد الاعتماد التجريبي '+money(threshold)+'. مرجع القرار ','Order value '+money(amount)+' exceeds the sample approval threshold of '+money(threshold)+'. Decision reference ')+'<bdi dir="ltr">APR-DEMO-104</bdi>.'
    offers.querySelector('a[href="#partial-delivery"],a[href="#purchase-orders-title"]').href='#purchase-orders-title'
    save(offers)
    const alert=$('#purchase-orders-title').nextElementSibling
    alert.innerHTML='<strong>'+order+' · '+risk+'</strong><br>'+progress+' '+timing+'<br>'+t('موعد العرض أ الأصلي ','Quote A originally promised ')+time(a.date)+'. '+variance+'<br>'+action+'<br>'+link('#purchase-request',t('حصر الاحتياج','Requirements'))+' · '+link('#offer-comparison',t('مقارنة العرضين','Compare quotes'))+' · '+warehouse+' · '+back
    save(alert)
    const row=$('#partial-delivery')
    ;[ordered,received,remaining].forEach((v,i)=>row.cells[i+1].textContent=num(v))
    row.cells[4].innerHTML=time(expected)
    save(row)
  })
  edit('ledger-warehouse',($,save,d)=>{
    const receipt=$('#warehouse-receiving')
    const existing=d.querySelector('#showroom-receiving')
    const card='<article id="showroom-receiving" tabindex="-1"><h2>'+t('مطابقة توريد معرض الأثاث','Furniture showroom delivery check')+' · '+order+'</h2><p>'+progress+' '+pending+'</p><p>'+t('راجع سند المعرض والكمية المقبولة قبل تحديث الرصيد أو الصرف. سند ','Check the showroom receipt and accepted quantity before updating stock or issuing boards. Receipt ')+'<bdi dir="ltr">DEMO-REC</bdi>'+t(' يخص مشروع الورشة وحده.',' belongs only to the workshop.')+'</p><p>'+details+' · '+back+'</p></article>'
    if(existing)save(existing,card)
    else save(receipt,receipt.outerHTML+'\n'+card)
  })
}
for(const [file,html] of output){
  if(process.argv.includes('--check'))assert(fs.readFileSync(file,'utf8')===html,file+' needs regeneration')
  else fs.writeFileSync(file,html)
}
