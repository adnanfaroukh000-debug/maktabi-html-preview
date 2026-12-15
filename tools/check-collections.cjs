// Run after node tools/collections.cjs --check. Requires playwright-core and Chrome/WebKit.
const {chromium,webkit}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const base=process.argv[2] || pathToFileURL(process.cwd()+'/').href
async function check(engine){
  const browser=await engine.launch(engine===chromium?{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}:{})
  try{
    const page=await browser.newPage()
    page.setDefaultTimeout(4500)
    for(const lang of ['ar','en'])for(const width of [320,390,768,1440]){
      const url=f=>new URL(lang+'/'+f+'.html',base).href
      await page.setViewportSize({width,height:760})
      async function follow(selector,id){
        await page.locator(selector).first().click()
        const target=page.locator('#'+id+':target')
        await target.waitFor({state:'visible'})
        await page.evaluate(()=>document.fonts.ready)
        await page.waitForFunction(id=>{
          const el=document.getElementById(id),header=document.querySelector('header')
          const top=el.getBoundingClientRect().top
          return top>=header.getBoundingClientRect().bottom-1 && top<innerHeight
        },id)
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),page.url())
      }
      await page.goto(url('owner-dashboard'))
      const card=await page.locator('#customer-balance').innerText()
      for(const value of ['45,000','62.5%','20,000','25,000'])assert(card.includes(value))
      await follow('#customer-balance a[href$="#installments"]','installments')
      const rows=await page.locator('#invoice-collection tbody').last().locator('tr').evaluateAll(rs=>rs.map(r=>Array.from(r.cells).slice(2,5).map(c=>Number(c.innerText.replaceAll(',','')))))
      assert.deepEqual(rows,[[45000,45000,0],[20000,0,20000],[25000,0,0]])
      await follow('#installments a[href$="#collections"]','collections')
      assert((await page.locator('#collections p').first().innerText()).includes('75,000'))
      for(const id of ['cash-voucher-demo-adv-01','bank-receipt-demo-rc-18']){
        await follow('main tbody a[href$="#'+id+'"]',id)
        await page.goBack()
      }
      await follow('#collections a[href$="#customer-balance"]','customer-balance')
      await page.goto(url('ledger-dashboard'))
      await follow('.collection-snapshot a','installments')
      await page.goto(url('ledger-office'))
      await follow('#collections-report a[href$="#collections"]','collections')
      console.log(engine.name(),lang,width,'OK')
    }
  } finally {await browser.close()}
}
;(async()=>{for(const engine of [chromium,webkit])await check(engine)})().catch(e=>{console.error(e);process.exitCode=1})
