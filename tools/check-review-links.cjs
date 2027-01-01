const assert=require('node:assert/strict'),{chromium,webkit}=require('playwright-core')
const site=new URL(process.env.SITE)
;(async()=>{
 for(const engine of [chromium,webkit]){
 const b=await engine.launch(engine===chromium?{channel:'chrome'}:{})
 try{
 for(const lang of ['ar','en']){
 const p=await b.newPage({viewport:{width:390,height:780},reducedMotion:'reduce'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const go=f=>p.goto(new URL(lang+'/'+f,site).href)
 await go('owner-dashboard.html')
 for(const k of ['expected','advance']){
 const card=p.locator('[data-key='+k+']').first()
 if(!await card.isVisible())await p.locator('details:has([data-key='+k+']) > summary').first().click()
 await card.click()
 const note=p.locator('.kp-detail p').filter({hasText:/صافي الحركات قبل|Net entries before/})
 const line=await note.innerText()
 assert.match(line,k==='advance'?/-50,000/:/50,000/)
 assert.equal(await note.locator('bdi').last().textContent(),'0')
 await p.keyboard.press('Escape')
 }
 await go('selling.html#payment-and-returns')
 const follow=async(id)=>{
 const a=p.locator('main a[href$="#'+id+'"]').first()
 await a.evaluate(n=>{for(let e=n.parentElement;e;e=e.parentElement)if(e.tagName==='DETAILS')e.open=true})
 await a.click()
 await p.waitForURL(u=>u.hash==='#'+id)
 await p.locator('#'+id+':target').waitFor()
 }
 await follow('adv-100')
 assert.match(await p.locator('#adv-100').innerText(),/INV-100/)
 await follow('payment-and-returns')
 await go('reports-piece-27.html')
 await follow('piece-27')
 assert.equal(await p.locator('#piece-27 a[href="reports-piece-27.html"]').count(),1)
 assert.deepEqual(errors,[])
 console.log(engine.name(),lang,'ledger and cost links and reconciliations OK')
 await p.close()
 }
 }finally{await b.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1})
