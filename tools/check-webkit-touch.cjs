const assert=require('node:assert/strict')
const {webkit}=require('playwright-core')
const base=process.env.SITE||require('node:url').pathToFileURL(process.cwd()+'/').href
;(async()=>{
 const browser=await webkit.launch()
 try{
  for(const lang of ['ar','en'])for(const width of [320,390,768]){
   const p=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width,height:790},reducedMotion:'reduce'})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   p.setDefaultTimeout(12000)
   for(const [page,selector] of [
    ['treasury','#liquidity button'],['treasury','#payment-priority'],['ledger-purchases','#supplier-choice'],
    ['ledger-suppliers','#spare-accounts button'],['owner-dashboard','.kp-card'],['ledger-factory','[data-schedule]'],
    ['ledger-factory','[data-plan]'],['ledger-factory','[data-maintenance]']
   ]){
    await p.goto(base+lang+'/'+page+'.html')
    const trigger=p.locator(selector).first()
    const name=[lang,width,page,selector].join(' ')
    await trigger.tap()
    const dialog=p.locator('dialog[open]').last()
    await dialog.waitFor()
    const state=await dialog.evaluate(n=>({
      inside:n.contains(document.activeElement),
      priority:document.activeElement.matches('[data-priority]'),
      overflow:n.scrollWidth-n.clientWidth,
      small:[...n.querySelectorAll('input:not([type=checkbox],[type=radio]),select,textarea')].filter(x=>x.getClientRects().length&&parseFloat(getComputedStyle(x).fontSize)<16).map(x=>x.name)
    }))
    assert(state.inside,name+' lost dialog focus')
    if(selector==='#payment-priority')assert(state.priority,name)
    assert(state.overflow<=1,name+' overflow '+state.overflow)
    assert.deepEqual(state.small,[],name+' small controls '+state.small)
    if(width===390)await p.keyboard.press('Escape')
    else await dialog.locator('button').first().tap()
    await dialog.waitFor({state:'hidden'})
    assert(await trigger.evaluate(x=>x===document.activeElement),name+' failed focus return')
   }
   assert.deepEqual(errors,[])
   console.log(lang,width,'eight touch dialogs passed')
   await p.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
