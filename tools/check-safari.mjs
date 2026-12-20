import fs from 'node:fs'
import assert from 'node:assert/strict'
const site='http://127.0.0.1:8321/'
let endpoint='http://127.0.0.1:4444/session'
async function call(path,body,method='POST'){
 const res=await fetch(endpoint+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(60000)})
 const {value}=await res.json()
 if(!res.ok)throw Error(path+' '+res.status+' '+JSON.stringify(value))
 return value
}
const session=await call('',{capabilities:{alwaysMatch:{browserName:'safari'}}})
console.log(session.capabilities.browserName,session.capabilities.browserVersion)
endpoint+='/'+session.sessionId
const run=f=>call('/execute/sync',{script:'return ('+f.toString()+')()',args:[]})
const visit=file=>call('/url',{url:site+file})
const errors=[],targets=new Set(),pages=new Map()
let redirects=0,links=0
try{
 const files=['index.html',...['ar','en','pages'].flatMap(dir=>fs.readdirSync(dir).filter(f=>f.endsWith('.html')).map(f=>dir+'/'+f))]
 for(const file of files){
  const redirect=fs.readFileSync(file,'utf8').match(/http-equiv="refresh" content="0;\s*url=([^"]+)"/i)
  try{await visit(file)}catch(e){if(!redirect)throw e;console.log('Checking redirect after navigation',file)}
  if(redirect){
   const dest=new URL(redirect[1],site+file).href
   let actual
   for(let i=0;i<20;i++){
    // A meta refresh can unload the document while WebDriver reads it.
    try{actual=await call('/url',undefined,'GET')}catch(e){if(i===19)throw e}
    if(actual===dest)break
    await new Promise(resolve=>setTimeout(resolve,100))
   }
   if(actual!==dest)errors.push([file,'redirect',actual])
   redirects++
   continue
  }
  const r=await run(()=>{
   const all=s=>Array.from(document.querySelectorAll(s))
   const visible=e=>e.getClientRects().length>0
   return {lang:document.documentElement.lang,dir:document.documentElement.dir,
    heads:all('main h1').filter(visible).length,ids:all('[id]').map(e=>e.id),
    wide:document.documentElement.scrollWidth-innerWidth,images:all('img').filter(e=>!e.naturalWidth).length,
    badLabels:all('label[for]').filter(l=>!l.control).length,links:[...new Set(Array.from(document.links,a=>a.href))],
    hasMenu:innerWidth>=1024||all('.static-drawer-trigger').some(visible)}
  })
  const lang=file.split('/')[0]
  if(r.lang!==lang||r.dir!==(lang==='ar'?'rtl':'ltr')||r.heads!==1||r.wide>1||r.images||r.badLabels||r.ids.length!==new Set(r.ids).size||
    (!r.hasMenu&&!/\/(auth|home|forgot-password|reset-password|demo)\.html$/.test(file)))errors.push([file,{...r,ids:undefined,links:undefined}])
  pages.set(site+file,new Set(r.ids))
  for(const link of r.links)if(link.startsWith(site)){links++;if(link.includes('#'))targets.add(link)}
  if(pages.size%25===0)console.log(pages.size,'pages')
 }
 for(const href of targets){
  const [page,id]=href.split('#')
  if(id&&!pages.get(page)?.has(decodeURIComponent(id)))errors.push([page,id])
 }
 for(const lang of ['ar','en']){
  await visit(lang+'/owner-dashboard.html')
  const menus=await run(()=>Array.from(document.querySelectorAll('.owner-menu'),n=>[n.querySelectorAll('summary').length,n.querySelectorAll('a').length]))
  if(!menus.length||menus.some(([groups,links])=>groups!==14||links!==61))errors.push([lang,'menu',menus])
  await visit(lang+'/treasury.html')
  await run(()=>document.getElementById('payment-priority').click())
  const ok=await run(()=>document.activeElement.matches('[data-priority]')&&document.activeElement.getBoundingClientRect().top<innerHeight)
  if(!ok)errors.push([lang,'payment priority'])
 }
 console.log({pages:pages.size,redirects,links,targets:targets.size,errors:errors.length},JSON.stringify(errors.slice(0,15)))
 assert.deepEqual(errors,[])
}finally{await call('',undefined,'DELETE')}
