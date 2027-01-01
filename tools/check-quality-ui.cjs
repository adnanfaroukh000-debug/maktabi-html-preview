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
 const browser=process.env.WEBKIT?await webkit.launch():await chromium.launch({channel:'chrome'})
 try{
  const errors=[]
  const small=process.env.FAST
  for(const lang of ['ar','en'])for(const width of small?[390,1440]:[320,390,768,1440]){
   const context=await browser.newContext({viewport:{width,height:780},reducedMotion:'reduce'})
   const p=await context.newPage()
   p.setDefaultTimeout(35000)
   p.on('pageerror',e=>errors.push(e.message))
   let confirm=true
   let promptText=''
   p.on('dialog',box=>{promptText=box.message();return confirm?box.accept():box.dismiss()})
   const open=async file=>{
     await p.goto(base+lang+'/'+file+'.html#sh500-stock')
     await p.waitForSelector('#sh500-stock:target')
     await p.evaluate(()=>document.fonts.ready)
     assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),p.url())
   }
   const stage=async name=>{
     await p.locator('[data-order="WO-03"][data-stage="'+name+'"]').waitFor()
     assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   }
   const click=action=>p.locator('[data-move="'+action+'"][data-id="R05"]').click()
   await open('ledger-warehouse')
   await click('reserve')
   await click('issue')
   await stage('issued')
   await open('ledger-factory')
   confirm=false
   await click('start')
   await stage('issued')
   confirm=true
   await click('start')
   await stage('working')
   assert.equal(await p.locator('[data-move="restore"]').count(),0)
   await click('submit')
   await stage('inspection')
   await p.locator('.oc-job a').click()
   await stage('inspection')
   await click('inspect')
   await stage('inspection')
   const inspect=async result=>{
     for(const [i,c] of [...result].entries())await p.locator('.oc-job select').nth(i).selectOption(c)
     await click('inspect')
   }
   await inspect('101')
   await stage('repair')
   await open('owner-dashboard')
   assert.equal(await p.locator('.kp-card[data-key=reject] strong').innerText(),'1')
   await open('production')
   await p.locator('.oc-job a').click()
   await stage('repair')
   assert((await p.locator('.oc-job').innerText()).includes(lang==='ar'?'الحواف':'Edges'))
   await click('resubmit')
   await stage('inspection')
   await open('production')
   await inspect('111')
   await stage('passed')
   await open('ledger-factory')
   const reason=p.locator('[data-time-exception]')
   assert.equal(await reason.count(),1)
   await click('close')
   await stage('passed')
   assert.equal(await reason.evaluate(el=>el.validity.valueMissing),true)
   await reason.selectOption('paper')
   confirm=false
   await click('close')
   await stage('passed')
   assert.match(promptText,lang==='ar'?/الوقت غير المسجّل/:/unlogged time/)
   confirm=true
   await click('close')
   await stage('closed')
   await p.reload()
   await stage('closed')
   assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).at(-1).timeException,key),'paper')
   await open('owner-dashboard')
   await stage('closed')
   assert.match(await p.locator('.oc-log li').first().textContent(),lang==='ar'?/ورقي/:/paper/i)
   assert.equal(await p.locator('.kp-card[data-key=reject] strong').innerText(),'0')
   assert.equal(await p.locator('.kp-card[data-key=work] strong').innerText(),'2')
   assert((await p.locator('#project-review ol').textContent()).includes(lang==='ar'?'الحواف':'Edges'))
   assert.equal(await p.locator('[data-cv=actual] strong').innerText(),'409,800')
   assert.equal(await p.locator('[data-cv=profit] strong').innerText(),'120,200')
   assert.equal(await p.locator('[data-move=restore]').count(),0)
   assert.deepEqual(errors,[])
   console.log(lang,width,'issue > inspection > repair > recheck > close passed')
   await context.close()
  }
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1})
