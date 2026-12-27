const {chromium,webkit}=require('playwright-core')
const assert=require('node:assert/strict')
const base=process.env.SITE
if(!base)throw Error('Set SITE to the local preview URL with trailing slash')
;(async()=>{
 const engine=process.env.WEBKIT?webkit:chromium
 const b=await engine.launch(engine===webkit?{}:{channel:'chrome'})
 try{
 for(const lang of ['ar','en'])for(const width of [320,390,768,1440]){
  const c=await b.newContext({viewport:{width,height:800},reducedMotion:'reduce'})
  const errors=[]
  const page=async()=>{
   const p=await c.newPage()
   p.setDefaultTimeout(6000)
   p.on('pageerror',e=>errors.push(e.message))
   await p.addInitScript(()=>Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:(ok,no)=>window.deny?no():ok({coords:{latitude:30,longitude:31}})}}))
   return p
  }
  const p=await page(),chat=base+lang+'/ledger-messages.html'
  const badge='header .chat-count',osama='[data-staff=accountant]'
  const send='.tc-actions [type=submit]',log='.tc-log',input='#team-messages textarea'
  const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await p.goto(base+lang+'/owner-dashboard.html')
  assert.equal(await p.locator(badge).innerText(),'2')
  await p.locator(badge).click()
  await p.waitForSelector(osama)
  await fits()
  assert.equal(await p.locator(osama+' .tc-unread').innerText(),'2')
  await p.click(osama)
  await p.waitForSelector(badge,{state:'hidden'})
  await fits()
  await p.click(send)
  assert.equal(await p.locator('.tc-bubble').count(),2)
  const sendMsg=async text=>{
   await p.fill(input,text)
   await p.click(send)
   await p.getByText(text,{exact:true}).last().waitFor()
  }
  await sendMsg('A <test> 50')
  const files=p.locator('#team-messages input[type=file]')
  const file=async(i,name,mimeType,buffer)=>{
   await files.nth(i).setInputFiles({name,mimeType,buffer})
   await p.waitForSelector('#tc-pending:not([hidden])')
   await p.click(send)
   await p.waitForSelector(log+' a[download="'+name+'"]')
  }
  await file(0,'sample.pdf','application/pdf',Buffer.from('%PDF-1.4\n%%EOF'))
  await file(1,'sample.png','image/png',Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64'))
  const location='.tc-actions button:nth-child(3)'
  await p.evaluate(()=>window.deny=true)
  await p.click(location)
  assert.equal(await p.locator('#tc-pending').isVisible(),false)
  assert.match(await p.locator('.tc-note').last().innerText(),/تعذّر|unavailable/)
  await p.evaluate(()=>window.deny=false)
  await p.click(location)
  await p.click(send)
  await p.waitForSelector('a[href*="30.000000,31.000000"]')
  await p.reload()
  await p.click(osama)
  await p.waitForFunction(()=>document.querySelector('.tc-log img')?.naturalWidth>0)
  assert.equal(await p.locator('.tc-log a[download]').count(),2)
  assert.equal(await p.locator('a[download="sample.pdf"]').evaluate(async a=>(await fetch(a.href)).text()),'%PDF-1.4\n%%EOF')
  await fits()
  const q=await page()
  await q.goto(chat)
  await q.waitForSelector(osama)
  await Promise.all([q.waitForEvent('domcontentloaded'),q.selectOption('#tc-person','accountant')])
  await q.click('[data-staff=owner]')
  await q.locator(log).getByText('A <test> 50',{exact:true}).waitFor()
  await q.fill(input,'reply')
  await p.locator('#tc-status').filter({hasText:/يكتب|Typing/}).waitFor()
  await q.click(send)
  await p.locator(log).getByText('reply',{exact:true}).waitFor()
  await p.click('#tc-back')
  await q.fill(input,'second reply')
  await q.click(send)
  await p.locator(osama+' .tc-unread').filter({hasText:'1'}).waitFor()
  await p.locator(badge).filter({hasText:'1'}).waitFor()
  await p.click(osama)
  await p.waitForSelector(badge,{state:'hidden'})
  await p.evaluate(()=>sessionStorage.setItem('maktabi.pilot.workspace','B'))
  await p.reload()
  await p.click(osama)
  assert.equal(await p.locator('.tc-bubble').count(),2)
  assert.deepEqual(errors,[])
  await c.close()
  console.log(engine.name(),lang,width,'passed')
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
