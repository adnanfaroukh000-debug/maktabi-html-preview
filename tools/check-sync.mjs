import {start} from '../sync/server.mjs'
import {createRequire} from 'node:module'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const {chromium,webkit}=createRequire(import.meta.url)('playwright-core')
const dir=mkdtempSync(join(tmpdir(),'maktabi-test-'))
const file=join(dir,'db.sqlite')
let server,chrome,safari
try{
 server=await start(file)
 const code=server.pair(),second=server.pair()
 const req=async(body,token=code)=>{
   const res=await fetch(server.origin+'/api/sh500',{method:'POST',headers:{authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)})
   return {status:res.status,data:await res.json()}
 }
 const read={op:'read',full:true,revision:0}
 assert.equal((await req(read,'0'.repeat(64))).status,401)
 const add=(action,revision,id='R05')=>({op:'append',requestId:crypto.randomUUID(),revision,event:{id,job:'WO-03',action}})
 assert.equal((await req(add('issue',0))).status,422)
 const hold=add('reserve',0)
 const results=await Promise.all([req(hold),req(add('reserve',0))])
 assert.deepEqual(results.map(x=>x.status).sort(),[200,409])
 const win=results.find(x=>x.status===200)
 const replay=await req({...hold,requestId:win.data.accepted})
 assert.equal(replay.data.revision,1)
 assert.equal((await req(read,second)).data.revision,0)
 server.close()
 server=await start(file)
 assert.equal((await req(read)).data.entries[0].action,'reserve')
 console.log('SQLite restart, isolated journals, invalid moves, competing writers, duplicate requests passed')
 chrome=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'})
 safari=process.env.CHROME_ONLY?await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}):await webkit.launch()
 const a=await chrome.newPage({viewport:{width:390,height:800},reducedMotion:'reduce'})
 const b=await safari.newPage({viewport:{width:320,height:760},reducedMotion:'reduce'})
 const errors=[]
 const site=process.env.SITE||server.origin+'/'
 const shared=process.env.TEST_PAIR||second
 for(const p of [a,b]){
   p.on('pageerror',e=>errors.push(e.message))
   p.on('dialog',d=>d.accept())
   p.setDefaultTimeout(20000)
   if(!process.env.SITE)await p.route('**/sync-config.js',r=>r.fulfill({contentType:'text/javascript',body:"window.maktabiSyncEndpoint='/api/sh500'"}))
 }
 const open=async(p,path)=>{
   await p.goto(site+(p===a?'ar/':'en/')+path+'.html#sh500-stock')
   await p.waitForSelector('#sh500-stock')
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 }
 const connect=async p=>{
   await p.locator('.oc-pair summary').click()
   await p.fill('[data-pair-input]',shared)
   await p.click('[data-pair=connect]')
   await p.waitForSelector('[data-online=true]')
 }
 const state=(p,n)=>p.waitForSelector('#sh500-stock[data-revision="'+n+'"]')
 const act=(p,name)=>p.locator('[data-move="'+name+'"][data-id=R05]').click()
 await open(a,'ledger-warehouse')
 await open(b,'ledger-factory')
 await connect(a)
 await connect(b)
 if(!process.env.SITE){
   for(const status of [422,400]){
     const reject=route=>route.request().postDataJSON().op==='append'?route.fulfill({status,json:{error:'event'}}):route.continue()
     await a.route('**/api/sh500',reject)
     await act(a,'reserve')
     await a.locator('.oc-note').filter({hasText:status===422?'رفض الخادم':'راجع بيانات الطلب'}).waitFor()
     await a.unroute('**/api/sh500',reject)
     await state(a,0)
     assert.equal(await a.locator('[data-online=true]').count(),1)
   }
 }
 await act(a,'reserve')
 await state(a,1)
 await state(b,1)
 if(!process.env.SITE){
   let lost=false
   await b.route('**/api/sh500',async route=>{
     if(!lost&&route.request().postDataJSON().op==='append'){
       lost=true;await route.fetch();await route.abort()
     }else await route.continue()
   })
 }
 await act(b,'issue')
 await state(b,2)
 await open(a,'owner-dashboard')
 await state(a,2)
 assert.equal(await a.locator('[data-cv=actual] strong').innerText(),'409,800')
 await act(b,'start');await state(b,3)
 await act(b,'submit');await state(b,4)
 await open(a,'production');await state(a,4)
 for(const c of ['dimensions','edges','finish'])await a.selectOption('[data-check='+c+']','1')
 await act(a,'inspect');await state(a,5)
 await state(b,5)
 await act(b,'close');await state(b,6)
 await state(a,6)
 await open(a,'owner-dashboard');await state(a,6)
 assert.equal(await a.locator('[data-cv=profit] strong').innerText(),'120,200')
 if(!process.env.SITE){
   const expired=route=>route.fulfill({status:401,json:{error:'pair'}})
   await a.route('**/api/sh500',expired)
   await a.click('[data-pair=refresh]')
   await a.locator('[data-online=false]').filter({hasText:'رمز الربط غير صالح'}).waitFor()
   assert.equal(await a.locator('[data-move]').count(),0)
   await a.unroute('**/api/sh500',expired)
   await a.click('[data-pair=refresh]')
   await a.waitForSelector('[data-online=true]')
 }
 await a.context().setOffline(true)
 await a.click('[data-pair=refresh]')
 await a.waitForSelector('[data-online=false]')
 assert.equal(await a.locator('[data-move]').count(),0)
 await a.context().setOffline(false)
 await a.waitForSelector('[data-online=true]')
 await a.click('[data-pair=disconnect]')
 await state(a,0)
 assert.equal(await a.locator('[data-cv=actual] strong').innerText(),'409,000')
 assert.equal(await b.locator('[data-stage=closed]').count(),1)
 assert.deepEqual(errors,[])
 console.log('Two independent browser sessions: AR warehouse, EN production, quality, closure, cost, offline recovery and disconnect passed')
}finally{
 await chrome?.close();await safari?.close();server?.close()
 rmSync(dir,{recursive:true,force:true})
}
