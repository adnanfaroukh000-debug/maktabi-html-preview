const {chromium,webkit}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const base=process.env.SITE||pathToFileURL(process.cwd()+'/').href
;(async()=>{
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch(engine===chromium?{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}:{})
  try{
   const p=await browser.newPage({reducedMotion:'reduce',viewport:{width:320,height:720}})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   for(const lang of ['ar','en']){
    const open=async file=>{
      await p.goto(base+lang+'/'+file+'.html')
      await p.evaluate(()=>document.fonts.ready)
    }
    for(const file of ['price-list','accountant--price-list','price-list-missing','demo']){
     await open(file)
     for(const width of [320,340,359,360,390,639,640,768,1023,1024,1440]){
      await p.setViewportSize({width,height:720})
      const problems=await p.evaluate(async()=>{
       await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
       const table=document.querySelector('main table.table-fixed')
       if(!table)return ['missing table']
       const issues=[]
       if(document.documentElement.scrollWidth>innerWidth+1)issues.push('page overflow')
       if(parseFloat(getComputedStyle(table.parentElement).paddingInlineStart)<8)issues.push('padding')
       for(const cell of table.querySelectorAll('td,th')){
        if(cell.scrollWidth>cell.clientWidth+1)issues.push([cell.tagName,cell.innerText.slice(0,30),cell.scrollWidth-cell.clientWidth])
       }
       return issues.slice(0,3)
      })
      if(problems.length)errors.push([file,lang,width,problems])
     }
    }
    await open('ledger-dashboard')
    for(const width of [1440,390]){
     await p.setViewportSize({width,height:720})
     const mobile=width<1024
     if(mobile)await p.locator('.static-drawer-trigger:visible').click()
     const label=p.locator((mobile?'#maktabi-sections':'aside')+' .text-sidebar-muted.font-medium:visible').first()
     assert.ok(await label.evaluate(n=>parseFloat(getComputedStyle(n).fontSize)>=13&&n.scrollWidth<=n.clientWidth+1))
     if(mobile)await p.keyboard.press('Escape')
     assert.ok(await p.locator('#weekly-cash > h2').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=20))
     const details=p.locator('#weekly-cash > details').first()
     await details.locator('summary').click()
     assert.ok(await details.locator('table').isVisible())
     await details.locator('summary').click()
     assert.ok(!await details.locator('table').isVisible())
    }
   }
   console.log(engine.name(),JSON.stringify(errors.slice(0,5)),errors.length)
   if(errors.length)process.exitCode=1
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1})
