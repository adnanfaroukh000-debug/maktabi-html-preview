const {chromium,webkit}=require('playwright-core')
const assert=require('node:assert/strict')
const base=new URL(process.env.SITE)
assert(['localhost','127.0.0.1'].includes(base.hostname),'Local isolated preview required')
async function run(engine){
 const b=await engine.launch(engine===chromium?{channel:'chrome'}:{})
 try{
  for(const lang of ['ar','en']){
   const c=await b.newContext({viewport:{width:320,height:480},reducedMotion:'reduce'})
   const p=await c.newPage(),q=await c.newPage()
   const chat=new URL(lang+'/ledger-messages.html',base).href
   const row='[data-staff=accountant]',input='#team-messages textarea',send='.tc-actions [type=submit]'
   const badge=p.locator('header .chat-count')
   await p.addInitScript(()=>{
    const decode=Image.prototype.decode
    Image.prototype.decode=async function(){
     await new Promise(resolve=>window.resumeDecode=resolve)
     return decode.call(this)
    }
   })
   await p.goto(chat)
   await p.click(row)
   await p.waitForSelector('header .chat-count',{state:'hidden'})
   await q.goto(chat)
   await q.waitForSelector(row)
   await Promise.all([q.waitForEvent('domcontentloaded'),q.selectOption('#tc-person','accountant')])
   await q.click('[data-staff=owner]')
   await p.bringToFront()
   await p.evaluate(()=>window.scrollTo(0,0))
   await q.fill(input,'unseen')
   await q.click(send)
   const last=p.locator('.tc-bubble').filter({hasText:'unseen'})
   await last.waitFor()
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
   assert(await last.evaluate(n=>n.getBoundingClientRect().top>innerHeight))
   assert.equal(await badge.innerText(),'1')
   await last.evaluate(n=>n.scrollIntoView({block:'center'}))
   await p.waitForSelector('header .chat-count',{state:'hidden'})
   const photo=p.locator('#team-messages input[type=file]').nth(1)
   const image={name:'example.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64')}
   await p.fill(input,'with photo')
   await photo.setInputFiles(image)
   await p.waitForFunction(()=>!!window.resumeDecode)
   assert(await p.isDisabled(send))
   await p.evaluate(()=>document.querySelector('#team-messages form').requestSubmit())
   assert.equal(await p.inputValue(input),'with photo')
   await p.evaluate(()=>window.resumeDecode())
   await p.waitForSelector('#tc-pending:not([hidden])')
   await p.click(send)
   await p.waitForSelector('.tc-bubble img')
   assert.equal(await p.locator('.tc-bubble').filter({hasText:'with photo'}).count(),1)
   await p.fill(input,'keep me')
   await photo.setInputFiles(image)
   await p.click('#team-messages > .tc-note button')
   await p.evaluate(()=>window.resumeDecode())
   assert(await p.isEnabled(send))
   assert.equal(await p.inputValue(input),'keep me')
   assert(await p.isHidden('#tc-pending'))
   await c.close()
   console.log(engine.name(),lang,'offscreen receipt, deferred photo, submit guard and cancel passed')
  }
 }finally{await b.close()}
}
;(async()=>{for(const engine of [chromium,webkit])await run(engine)})().catch(e=>{console.error(e);process.exitCode=1})
