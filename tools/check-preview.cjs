// Audit every entry point independently of whether a menu is present.
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const {chromium,webkit}=require('playwright-core')
const assert=require('node:assert/strict')
const base=process.env.SITE||pathToFileURL(process.cwd()+'/').href
const languages=['ar','en']
const files=['index.html',...['pages',...languages].flatMap(lang=>
  fs.readdirSync(lang).filter(f=>f.endsWith('.html')).map(f=>lang+'/'+f))]
const key=url=>new URL(url).pathname.replace(/\.html$/,'')
const engine=process.env.WEBKIT?webkit:chromium
;(async()=>{
 const browser=await engine.launch(engine===webkit?{}:{channel:'chrome'})
 const results=new Map(),errors=[],targets=new Set()
 let redirects=0,links=0
 try{
  const p=await browser.newPage({viewport:{width:390,height:740},reducedMotion:'reduce'})
  p.setDefaultTimeout(20000)
  p.on('pageerror',error=>errors.push([p.url(),error.message]))
  p.on('response',r=>{if(r.status()>=400)errors.push([p.url(),r.url(),r.status()])})
  for(const file of files){
   const url=new URL(file,base)
   const match=fs.readFileSync(file,'utf8').match(/http-equiv="refresh" content="0;\s*url=([^"]+)"/i)
   if(match){
    redirects++
    const dest=new URL(match[1],url)
    await p.goto(url.href,{waitUntil:'commit'})
    await p.waitForURL(u=>key(u)===key(dest)&&u.hash===dest.hash)
    if(dest.hash)targets.add(key(dest)+dest.hash)
    continue
   }
   await p.goto(url.href)
   if(file.endsWith('/ledger-messages.html'))await p.waitForSelector('#tc-rows [data-staff]')
   const result=await p.evaluate(()=>{
    const all=s=>Array.from(document.querySelectorAll(s))
    const visible=e=>e.getClientRects().length>0
    const each=s=>all(s).length
    const ids=all('[id]').map(e=>e.id)
    const lang=document.documentElement.lang
    const other=lang==='ar'?'en':'ar'
    const main=document.querySelector('main')
    return {lang,ids,dir:document.documentElement.dir,
     switcher:all('a[lang="'+other+'"]').filter(visible).map(a=>a.href),
     headings:all('main h1').filter(visible).length,
     invalid:all('label[for]').filter(el=>!el.control).length,
     blank:!main?.innerText.trim(),menu:all('.static-drawer-trigger').filter(visible).length,
     hrefs:[...new Set(Array.from(document.links,a=>a.href))],
     sections:['article','table','tr','h2','form','input','details','button','a[href]'].map(s=>each('main '+s)),
     exportButtons:each('main [data-report]:enabled'),
     missingImages:all('img').filter(e=>e.complete&&!e.naturalWidth).length}
   })
   const lang=file.split('/')[0],other=lang==='ar'?'en':'ar'
   const expectMenu=!/\/(auth|home|forgot-password|reset-password|demo)\.html$/.test(file)
   if(result.lang!==lang||result.dir!==(lang==='ar'?'rtl':'ltr')||result.blank||result.headings!==1||result.invalid||result.missingImages||result.ids.length!==new Set(result.ids).size)errors.push([file,'document'])
   if(expectMenu&&result.menu!==1)errors.push([file,'drawer'])
   if(!result.switcher.some(h=>key(h)===key(new URL(other+file.slice(2),base))))errors.push([file,'language'])
   if(result.exportButtons!==(/\/reports-/.test(file)?2:/\/project-\d/.test(file)?1:0))errors.push([file,'export'])
   results.set(key(url),result)
   for(const href of result.hrefs){
    if(!href.startsWith(base))continue
    links++
    const dest=new URL(href)
    if(dest.hash)targets.add(key(dest)+dest.hash)
   }
  }
  for(const [route,r] of results){
   if(r.lang==='ar'){
    const alt=results.get(route.replace(/\/ar\//,'/en/'))
    if(String(alt?.sections)!==String(r.sections))errors.push([route,'translation',r.sections,alt?.sections])
   }
  }
  for(const target of targets){
   const [path,id]=target.split('#')
   if(!results.get(path)?.ids.includes(decodeURIComponent(id)))errors.push([path,id,'unresolved'])
  }
  console.log({pages:results.size,redirects,links,targets:targets.size})
  if(process.env.AUDIT_TARGETS)fs.writeFileSync(process.env.AUDIT_TARGETS,JSON.stringify([...targets]))
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
