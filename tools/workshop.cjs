const fs = require('node:fs')
const data = require('./workshop.json')
const sum = [2,3].map(i => data.costs.reduce((s,row) => s+row[i],0))
const profit = data.sales.map((v,i)=>v-sum[i])
for (const lang of ['ar','en']) {
  const ar=lang==='ar'
  const t=(a,b)=>ar?a:b
  const fmt=(v)=>v.toLocaleString(t('ar-EG','en-US'),{maximumFractionDigits:1})
  const num=v=>'<bdi>'+fmt(v)+'</bdi>'
  const date=new Date(data.asOf).toLocaleDateString(t('ar-EG','en-GB'),{dateStyle:'long',timeZone:'UTC'})
  const title=t('مشروع الورشة التجريبي','Demo workshop project')
  const note=t('مثال تدريبي مستقل بالجنيه المصري','Independent training example in EGP')+' · '+date
  const rows=[
    ['صافي البيع','Net sales',...data.sales], ...data.costs,
    ['إجمالي التكلفة','Total cost',...sum],
    ['ربح المشروع','Project profit',...profit],
    ['هامش الربح','Profit margin',...profit.map((v,i)=>data.sales[i]?v/data.sales[i]*100:null)]
  ]
  const headers=[t('البند','Item'),t('المتوقع','Expected'),t('الفعلي','Actual'),t('الفرق','Change')]
  function table(detail) {
    const head=headers.slice(0,detail?4:3).map(s=>'<th scope="col">'+s+'</th>').join('')
    const body=rows.map(([a,b,x,y],i)=>{
      const pct=i===rows.length-1
      const cells=[x,y]
      if(detail) cells.push(x==null||y==null?null:y-x)
      const label=detail?t(a,b):'<a href="'+data.project+'#metric-'+i+'">'+t(a,b)+'</a>'
      return '<tr'+(detail?' id="metric-'+i+'"':'')+(i>=rows.length-3?' class="total"':'')+'><th scope="row">'+label+'</th>'+cells.map((v,k)=>'<td>'+(v==null?'—':'<bdi dir="ltr">'+(k===2&&v>0?'+':'')+fmt(v)+(pct?(k===2?t(' نقطة',' pp'):'%'):'')+'</bdi>')+'</td>').join('')+'</tr>'
    }).join('\n')
    return '<div class="review-scroll" tabindex="0" role="region" aria-label="'+title+'"><table><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div>'
  }
  const gap=profit[1]-profit[0]
  const change=t('تغيّر الربح عن المتوقع','Profit vs plan')+' <bdi dir="ltr">'+(gap>0?'+':'')+fmt(gap)+'</bdi> '+t('ج.م','EGP')
  const summary='<p>'+title+' · '+note+'</p>'+table(false)+'<p><strong>'+change+'</strong> · <a href="'+data.project+'#delivery-margin">'+t('تحليل الفرق في سجل المشروع','Explain the variance in the project record')+'</a></p>'
  const breakdown=data.costs.map(([a,b,x,y])=>t(a,b)+' '+num(y-x)).join(' · ')
  const details='<h2>'+t('ربحية المشروع عند التسليم','Project delivery margin')+'</h2><p>'+title+' · '+note+'</p><strong>'+change+'</strong>'+table(true)+'<p>'+t('فرق التكلفة لكل بند بالجنيه','Cost variance by item in EGP')+' · '+breakdown+'</p><p>'+t('الفرق = الفعلي − المتوقع. الربح = صافي البيع − مجموع البنود الأربعة. الهامش = الربح ÷ صافي البيع. لم تُسجّل أسباب الزيادة أو سندات صرف لهذا المثال.','Change = actual minus expected. Profit = net sales minus the four costs. Margin = profit divided by net sales. This example has no supporting vouchers or recorded causes.')+'</p><a href="owner-dashboard.html#owner-project-profitability">'+t('العودة إلى لوحة المالك','Back to owner dashboard')+'</a>'
  for(const [file,content] of [['owner-dashboard.html',summary],[data.project,details]]) {
    const path=lang+'/'+file
    let html=fs.readFileSync(path,'utf8')
    const start='<!-- workshop -->', end='<!-- /workshop -->'
    if(!html.includes(start)){
      if(file===data.project){
        const pos=html.indexOf('<article><h2>'+t('الموقف المالي للمشروع','Project financial position'))
        const stop=html.indexOf('</article>',html.indexOf('id="delivery-margin"'))+10
        if(pos<0||stop<=pos) throw Error(path)
        html=html.slice(0,pos)+'<article class="review" id="delivery-margin" tabindex="-1">'+start+end+'</article><details><summary>'+t('قيود الدفتر الأصلية · المثال أعلاه غير مرحّل','Original ledger entries · example above is unposted')+'</summary>'+html.slice(pos,stop).replace('id="delivery-margin"','id="posted-margin"')+'</details>'+html.slice(stop)
      } else {
        html=html.replace(/(<h2 id="owner-project-profitability"[^]*?<\/h2>)[^]*?<\/section>/,'$1<div class="review">'+start+end+'</div></section>')
      }
      html=html.replace('</head>','<link rel="stylesheet" href="../review.css"></head>')
    }
    if(!html.includes(start)||!html.includes(end))throw Error(path)
    fs.writeFileSync(path,html.replace(/<!-- workshop -->[^]*?<!-- \/workshop -->/,start+content+end))
  }
}
