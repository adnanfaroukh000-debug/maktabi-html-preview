const { chromium }=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
;(async()=>{
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'})
try {
const p=await b.newPage()
p.setDefaultTimeout(3000)
const check=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),p.url())
for(const lang of ['ar','en'])for(const width of [320,390,768,1440]){
await p.setViewportSize({width,height:850})
const url=f=>pathToFileURL(path.resolve(lang,f+'.html')).href
await p.goto(url('owner-dashboard'))
await check()
const rows=()=>p.locator('.review tbody tr').evaluateAll(rs=>rs.map(r=>[...r.cells].slice(1,3).map(c=>c.innerText)))
const initial=await rows()
assert.equal(initial.length,8)
assert.deepEqual(initial[6],lang==='ar'?['٢٬٢٠٠','١٬٧٠٠']:['2,200','1,700'])
await p.locator('.review p a').click()
await p.waitForSelector('#delivery-margin:target')
await check()
assert.deepEqual(await rows(),initial)
assert.ok((await p.locator('.review strong').innerText()).includes(lang==='ar'?'٥٠٠':'500'))
await p.locator('.review > a').click()
await p.waitForSelector('#owner-project-profitability:target')
await p.locator('.review tbody a').first().click()
await p.waitForSelector('#metric-0:target')

for(const [file,id] of [['ledger-statement-sample','collections'],['ledger-purchases','purchase-orders-title'],['ledger-warehouse','count-demo-po'],['audit','audit-count-demo-po'],['admin--team','pending-invitations'],['reports-piece-27','']]){
  await p.goto(url('owner-dashboard'))
  const link=file+'.html'+(id?'#'+id:'')
  await p.locator('a[href="'+link+'"]').last().click()
  if(id)await p.waitForSelector('#'+id+':target',{state:'attached'})
  await check()
  if(id==='collections'){
    const mobile=width<1024
    if(mobile)await p.locator('.static-drawer-trigger:visible').click()
    const menu=p.locator('.owner-menu:visible')
    await menu.waitFor()
    assert.equal(await menu.locator('[aria-current]').getAttribute('data-route'),file+'#'+id)
    if(mobile){
      await p.keyboard.press('Escape')
      await menu.waitFor({state:'hidden'})
    }
    await p.emulateMedia({media:'print'})
    assert.equal(await p.locator('header:visible,aside:visible,.owner-path:visible').count(),0)
    assert.ok(await p.locator('main table').isVisible())
    await p.emulateMedia({media:'screen'})
    const entries=await p.locator('tbody tr').evaluateAll(rs=>rs.map(r=>Number(r.cells[3].innerText.replaceAll(',','').replace('−','-'))))
    assert.deepEqual(entries,[-30000,120000,-45000])
    const summary=await p.locator('#collections p').first().innerText()
    const paid=-entries[0]-entries[2]
    for(const v of [paid,entries[1],entries[1]-paid])assert.ok(summary.includes(v.toLocaleString('en-US')))
  }
  if(!id)assert.ok((await p.locator('body').innerText()).includes('125.50'))
}
console.log(lang,width,'OK')
}
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
