const fs=require('node:fs'),{pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const {webkit}=require('playwright-core')
const base=process.env.SITE||pathToFileURL(process.cwd()+'/').href
;(async()=>{
 const b=await webkit.launch()
 try{
  const errors=[]
  let count=0
  for(const mobile of [true,false]){
   const p=await b.newPage({isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'})
   p.on('pageerror',e=>errors.push([p.url(),e.message]))
   for(const lang of ['ar','en'])for(const f of fs.readdirSync(lang)){
    const file=lang+'/'+f
    if(!f.endsWith('.html')||/http-equiv="refresh"/i.test(fs.readFileSync(file,'utf8')))continue
    for(const [i,width] of (mobile?[320,390,768]:[1440]).entries()){
     await p.setViewportSize({width,height:800})
     if(i===0)await p.goto(base+file)
     const issues=await p.evaluate(async width=>{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      const root=document.documentElement
      const issues=[]
      if(root.scrollWidth>width+1)issues.push(['width',root.scrollWidth])
      if(!document.querySelector('meta[name="viewport"]'))issues.push('viewport')
      for(const n of document.querySelectorAll('main button,main h1,main h2,main summary')){
       if(n.clientWidth>5&&n.scrollWidth>n.clientWidth+3&&['hidden','clip'].includes(getComputedStyle(n).overflowX)&&getComputedStyle(n).textOverflow!=='ellipsis')
        issues.push(['clipped',n.textContent.trim().slice(0,42)])
      }
      return issues.slice(0,4)
     },width)
     if(issues.length)errors.push([file,width,issues])
     count++
    }
   }
   await p.close()
  }
  console.log(count,'layouts',errors.length,'issues',JSON.stringify(errors.slice(0,15)))
  assert.equal(errors.length,0)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
