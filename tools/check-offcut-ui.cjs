const assert=require('node:assert/strict')
const {chromium,webkit}=require('playwright-core')
const http=require('node:http'),fs=require('node:fs')
const server=http.createServer((req,res)=>{
 const file=new URL(req.url,'http://localhost').pathname.slice(1)
 if(!/^(?:(?:ar|en)\/[-\w]+\.html|[\w-]+\.(?:js|css)|assets\/[\w.-]+)$/.test(file)||!fs.existsSync(file)){res.writeHead(404);res.end();return}
 const type={js:'text/javascript',css:'text/css',html:'text/html',woff2:'font/woff2'}[file.split('.').pop()]
 res.writeHead(200,{'Content-Type':type||'application/octet-stream'})
 fs.createReadStream(file).pipe(res)
})
const key='maktabi.sh500.offcuts.v1'
;(async()=>{
 if(!process.env.SITE)await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
 const base=process.env.SITE||'http://127.0.0.1:'+server.address().port+'/'
 const browser=process.env.WEBKIT?await webkit.launch():await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'})
 try{
  const errors=[]
  const small=process.env.FAST
  for(const lang of ['ar','en'])for(const width of small?[390,1440]:[320,390,768,1440]){
   const context=await browser.newContext({viewport:{width,height:780},reducedMotion:'reduce'})
   const p=await context.newPage()
   p.setDefaultTimeout(process.env.SITE?35000:8000)
   p.on('pageerror',e=>errors.push(e.message))
   let confirm=true
   p.on('dialog',box=>confirm?box.accept():box.dismiss())
   const open=async (file,customHash)=>{
     const hash=file==='ledger-purchases'?'#spares':['ledger-suppliers','ledger-treasury','treasury','ledger-today'].includes(file)?'#spare-accounts':'#sh500-stock'
     await p.goto(base+lang+'/'+file+'.html'+(customHash||hash))
     await p.waitForSelector((customHash||hash)+':target')
     await p.evaluate(()=>document.fonts.ready)
     assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),p.url())
   }
   const row=(id='R05')=>p.locator('[data-stock-id="'+id+'"]')
   const act=(name,id)=>row(id).locator('[data-move="'+name+'"]').click()
   const state=async(status,revision)=>{
     await p.waitForSelector('[data-revision="'+revision+'"] [data-stock-id=R05].'+status)
     assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),p.url())
   }
   const value=k=>p.locator('[data-cv="'+k+'"] strong').innerText()
   if(process.env.PILOT_TESTS){await require('./check-pilot-ui.cjs')({p,open,lang,width});assert.deepEqual(errors,[]);await context.close();continue}
   if(process.env.VENDOR_TESTS){await require('./check-vendor-ui.cjs')({p,open,lang,width});assert.deepEqual(errors,[]);await context.close();continue}
   if(process.env.PRIORITY_TESTS){
     await require('./check-priority-ui.cjs')({p,open,lang,width})
     assert.deepEqual(errors,[])
     await context.close()
     continue
   }
   if(process.env.FLOW_TESTS){
     await require('./check-liquidity-ui.cjs')({p,open,lang,width})
     assert.deepEqual(errors,[])
     await context.close()
     continue
   }
   if(process.env.SUPPLIER_TESTS){
     await require('./check-supplier-ui.cjs')({p,open,lang,width})
     assert.deepEqual(errors,[])
     await context.close()
     continue
   }
   if(process.env.SPARE_TESTS){
     await require('./check-spares-ui.cjs')({p,open,lang,width})
     assert.deepEqual(errors,[])
     await context.close()
     continue
   }
   if(process.env.MAINTENANCE_TESTS){
     await require('./check-maintenance-ui.cjs')({p,open,lang,width})
     assert.deepEqual(errors,[])
     await context.close()
     continue
   }
   if(process.env.EXECUTION_TESTS){
     await require('./check-execution-ui.cjs')({p,open,lang,width})
     assert.deepEqual(errors,[])
     await context.close()
     continue
   }
   if(process.env.SCHEDULE_TESTS){
     await require('./check-production-ui.cjs')({p,open,lang,width})
     assert.deepEqual(errors,[])
     await context.close()
     continue
   }
   if(process.env.PLAN_TESTS){
     await require('./check-plan-ui.cjs')({p,open,row,act,value,lang,width})
     assert.deepEqual(errors,[])
     await context.close()
     continue
   }
   if(process.env.CUT_TESTS){
     await require('./check-cut-ui.cjs')({p,open,row,act,value,lang,width})
     assert.deepEqual(errors,[])
     await context.close()
     continue
   }
   await open('ledger-warehouse')
   await state('available',0)
   await p.locator('[data-ticket=WO-04]').click()
   assert.equal(await row().locator('button').count(),0)
   await p.locator('[data-ticket=WO-03]').click()
   await act('reserve')
   await state('reserved',1)
   assert.equal(await p.locator('[data-move=reserve]').count(),0)
   await act('release')
   await state('available',2)
   await act('reserve')
   await state('reserved',3)
   await open('owner-dashboard')
   await state('reserved',3)
   assert.equal(await value('actual'),'409,000')
   await p.fill('[name=lengthMM]','1000')
   await p.fill('[name=widthMM]','800')
   await p.locator('.rc-fit button[type=submit]').click()
   assert.equal(await p.locator('.best-fit').getAttribute('data-piece'),'R03')
   await open('ledger-factory')
   confirm=false
   await act('issue')
   await state('reserved',3)
   confirm=true
   await act('issue')
   await state('issued',4)
   assert.ok((await p.locator('.oc-finance').innerText()).includes('409,800'))
   await open('owner-dashboard')
   await state('issued',4)
   assert.equal(await value('actual'),'409,800')
   assert.equal(await value('profit'),'120,200')
   assert.equal(await p.locator('.kp-card[data-key=profit] strong').innerText(),'120,200')
   assert.equal(await p.locator('.cv-total bdi').innerText(),'-39,800')
   await p.locator('[data-driver=issued] summary').click()
   assert.ok((await p.locator('[data-driver=issued]').innerText()).includes('OC-004'))
   await p.locator('[data-mode=day]').click()
   assert.equal(await value('actual'),'800')
   await p.locator('[data-mode=custom]').click()
   await p.fill('[name=start]','2026-12-01')
   await p.fill('[name=end]','2026-12-14')
   await p.locator('.kp-dates button').click()
   assert.equal(await value('actual'),'409,000')
   assert.equal(await p.locator('[data-move]').count(),0)
   await p.locator('[data-mode=month]').click()
   await act('restore')
   await state('available',5)
   assert.equal(await value('profit'),'121,000')
   await p.reload()
   await state('available',5)
   await p.locator('.oc-log summary').click()
   assert.equal(await p.locator('.oc-log li').count(),5)
   if(lang==='ar'&&width===390){
     const q=await context.newPage()
     q.setDefaultTimeout(process.env.SITE?35000:8000)
     await q.goto(base+'en/ledger-warehouse.html#sh500-stock')
     await q.waitForSelector('[data-revision="5"]')
     await q.locator('[data-ticket=WO-04]').click()
     // Competing actions use the same revision. Queue both behind a test lock.
     if(await p.evaluate(()=>!!navigator.locks)){
       await p.evaluate(name=>new Promise(ready=>{
         navigator.locks.request(name,()=>new Promise(unlock=>{window.releaseTestLock=unlock;ready()}))
       }),key)
       await Promise.all([p,q].map(tab=>tab.evaluate(()=>document.querySelector('[data-stock-id=R03] [data-move=reserve]').click())))
       await p.evaluate(()=>window.releaseTestLock())
     }else await q.locator('[data-stock-id=R03] [data-move=reserve]').click()
     for(const tab of [p,q]){
       await tab.waitForSelector('[data-revision="6"] [data-stock-id=R03].reserved')
       assert.equal(await tab.evaluate(k=>JSON.parse(localStorage.getItem(k)).length,key),6)
     }
     await q.locator('[data-stock-id=R03] [data-move=release]').click()
     await state('available',7)
     await q.close()
     await p.evaluate(()=>{Storage.prototype.setItem=()=>{throw Error('quota')}})
     await act('reserve')
     await p.waitForFunction(()=>document.querySelector('.oc-note').textContent.includes('لم تُحفظ'))
     await state('available',7)
     await p.reload()
     await state('available',7)
     console.log('Two tabs, two languages, stale save and quota failure OK')
   }
   assert.deepEqual(errors,[])
   console.log(lang,width,'warehouse > owner > production > issue > return OK')
   await context.close()
  }
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1})
