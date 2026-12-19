const {chromium,webkit}=require('playwright-core')
const fs=require('node:fs'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const base=process.env.SITE||pathToFileURL(process.cwd()+'/').href
;(async()=>{
 const browser=process.env.WEBKIT?await webkit.launch():await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'})
 const errors=[]
 try{
  for(const lang of ['ar','en']){
   const p=await browser.newPage({reducedMotion:'reduce'})
   p.setDefaultTimeout(15000)
   p.on('pageerror',e=>errors.push(e.message))
   const open=f=>p.goto(base+lang+'/'+f)
   for(const width of [320,390,768,1440]){
    await p.setViewportSize({width,height:780})
    await open('treasury.html')
    await p.click('#payment-priority')
    assert(await p.locator('[data-priority]').evaluate(e=>{
     const r=e.getBoundingClientRect(),box=e.closest('dialog')
     return document.activeElement===e&&r.top>=box.getBoundingClientRect().top&&r.top<innerHeight-40
    }))
    await p.keyboard.press('Escape')
    await p.locator('.flow-box').waitFor({state:'detached'})
   }
   await p.addInitScript(()=>Object.defineProperty(window,'sessionStorage',{get(){throw Error('storage blocked')}}))
   const files=fs.readdirSync(lang).filter(f=>f.endsWith('.html')&&fs.readFileSync(lang+'/'+f,'utf8').includes('showroom.js'))
   assert(files.length>=11)
   for(const file of files){
    await open(file)
    await p.locator('.pilot-context[open] button').click()
    assert.equal(await p.locator('.pilot-context button').innerText(),lang==='ar'?'فعّل تخزين المتصفح':'Enable browser storage')
    assert.equal(await p.locator('#supplier-choice:enabled,#payment-priority,[data-move]').count(),0)
   }
   console.log(lang,files.length,'blocked workspaces and four priority shortcuts passed')
   await p.close()
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
