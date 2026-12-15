const fs=require('node:fs')
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'})
 try{
  const p=await b.newPage({viewport:{width:390,height:780}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  for(const lang of ['ar','en']){
    let n=0
    for(const f of fs.readdirSync(lang).filter(f=>f.endsWith('.html'))){
      const file=lang+'/'+f
      const html=fs.readFileSync(file,'utf8')
      const owner=html.match(/<aside [^]*?<\/aside>/)?.[0].includes('owner@fixture.invalid')||false
      assert.equal(html.includes('owner-nav.js'),owner,file)
      if(!owner)continue
      await p.goto(pathToFileURL(process.cwd()+'/'+file).href,{waitUntil:'domcontentloaded'})
      const state=await p.evaluate(()=>[document.querySelectorAll('.owner-menu').length,document.querySelectorAll('.owner-menu [aria-current]').length,document.querySelectorAll('.owner-path [aria-current]').length,document.documentElement.scrollWidth<=innerWidth+1])
      if(state.join()!=='3,3,1,true')errors.push([file,state])
      n++
    }
    console.log(lang,n,'owner pages')
  }
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
