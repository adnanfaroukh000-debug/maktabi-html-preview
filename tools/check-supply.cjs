const { chromium, webkit } = require('playwright-core')
const assert = require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const base=process.env.SITE||pathToFileURL(process.cwd()+'/').href
const clean=s=>s.replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[٬,]/g,'')
async function test(engine){
  const b=await engine.launch(engine===chromium?{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}:{})
  try {
    const p=await b.newPage({reducedMotion:'reduce'})
    p.setDefaultTimeout(5000)
    const errors=[]
    p.on('pageerror',err=>errors.push(err.message))
    for(const lang of ['ar','en'])for(const width of [320,390,768,1440]){
      await p.setViewportSize({width,height:700})
      await p.goto(base+lang+'/owner-dashboard.html')
      async function follow(from,id){
        await p.locator(from+' a[href$="#'+id+'"]').first().click()
        const node=p.locator('#'+id+':target')
        await node.waitFor()
        await p.evaluate(()=>document.fonts.ready)
        const [y,bottom,extra]=await node.evaluate(n=>[n.getBoundingClientRect().top,document.querySelector('header').getBoundingClientRect().bottom,document.documentElement.scrollWidth-innerWidth])
        assert(y>=bottom-1 && y<700 && extra<=1,[id,width,y,bottom,extra].join(' '))
        return clean(await node.innerText())
      }
      const alert=clean(await p.locator('#supply-risk').innerText())
      for(const v of ['PO-DEMO-104','60','17','18'])assert(alert.includes(v))
      await follow('#supply-risk','purchase-orders-title')
      const row=await p.locator('#partial-delivery').evaluate(n=>Array.from(n.cells,c=>c.textContent))
      assert.deepEqual(row.slice(1,4).map(clean),['10','6','4'])
      assert.equal(await p.locator('#partial-delivery time').getAttribute('datetime'),'2026-12-18')
      await follow('#purchase-orders','purchase-request')
      assert.deepEqual((await p.locator('#purchase-request dd').allInnerTexts()).map(x=>parseInt(clean(x))),[14,4,10])
      await follow('#purchase-request','offer-comparison')
      const prices=await p.locator('#offer-comparison tbody tr').evaluateAll(rows=>rows.map(r=>[r.cells[2].textContent,r.cells[6].textContent]))
      assert.deepEqual(prices.map(r=>r.map(s=>Number(clean(s).replace(/\D/g,'')))),[[500,5000],[470,4700]])
      await follow('#offer-comparison','purchase-orders-title')
      const check=await follow('#purchase-orders','showroom-receiving')
      assert(check.includes('PO-DEMO-104')&&check.includes('DEMO-REC')&&check.includes(lang==='ar'?'لا يوجد سند':'No warehouse receipt'))
      await follow('#showroom-receiving','supply-risk')
      assert.deepEqual(errors,[])
      console.log(engine.name(),lang,width,'OK')
    }
  }finally{await b.close()}
}
;(async()=>{for(const engine of [chromium,webkit])await test(engine)})().catch(e=>{console.error(e);process.exitCode=1})
