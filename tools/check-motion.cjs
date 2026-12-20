const {chromium,webkit}=require('playwright-core')
const assert=require('node:assert/strict')
const base=process.env.SITE||require('node:url').pathToFileURL(process.cwd()+'/').href
async function run(engine){
 const b=await engine.launch(engine===chromium?{channel:'chrome'}:{})
 try{
  for(const width of [390,1440])for(const lang of ['ar','en']){
   const p=await b.newPage({viewport:{width,height:740},reducedMotion:'no-preference'})
   p.setDefaultTimeout(6000)
   const open=async()=>{
    if(width===390)await p.locator('.static-drawer-trigger').click()
    await p.locator('.owner-menu:visible').waitFor()
    await p.waitForTimeout(550)
   }
   await p.goto(base+lang+'/owner-dashboard.html')
   await open()
   const group=p.locator('.owner-menu:visible details').last()
   const trigger=group.locator('summary')
   const height=async()=>group.evaluate(n=>n.getBoundingClientRect().height)
   const initial=await height()
   // Sample the animation timeline directly instead of assuming a particular frame rate.
   const middle=await trigger.evaluate(summary=>{
     summary.click()
     const section=summary.parentElement
     const animation=section.getAnimations().find(a=>a.effect.getKeyframes().some(k=>k.height))
     if(!animation)throw Error('No height animation')
     animation.pause()
     animation.currentTime=animation.effect.getTiming().duration/2
     const height=section.getBoundingClientRect().height
     animation.play()
     return height
   })
   const settled=()=>group.evaluate(async n=>{
     await Promise.all(n.getAnimations().map(a=>a.finished))
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
   })
   await settled()
   const final=await height()
   assert(initial<middle&&middle<final,[initial,middle,final])
   await trigger.click()
   await settled()
   assert(Math.abs(await height()-initial)<1)
   await trigger.evaluate(n=>{n.click();n.click();n.click()})
   await settled()
   assert(await group.evaluate(n=>n.open&&!n.style.overflow))
   await group.locator('a').first().click()
   await p.waitForLoadState('domcontentloaded')
   assert((await p.locator('main').first().evaluate(n=>getComputedStyle(n).animationName)).includes('maktabi-page-in'))
   await p.emulateMedia({reducedMotion:'reduce'})
   assert.equal(await p.locator('main').first().evaluate(n=>getComputedStyle(n).animationName),'none')
   console.log(engine.name(),lang,width,'motion passed')
   await p.close()
  }
 }finally{await b.close()}
}
;(async()=>{for(const engine of [chromium,webkit])await run(engine)})().catch(e=>{console.error(e);process.exitCode=1})
