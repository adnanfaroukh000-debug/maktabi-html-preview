const {chromium,webkit}=require('playwright-core'),{pathToFileURL}=require('url'),{resolve}=require('path'),assert=require('node:assert/strict')
const base=process.env.SITE||pathToFileURL(resolve('.')+'/').href
const url=f=>base+f+'.html'
const launch=engine=>engine.launch(engine===chromium?{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}:{})
;(async()=>{
  for(const engine of [chromium,webkit]){
    const browser=await launch(engine)
    try{
      for(const lang of ['ar','en']){
        const p=await browser.newPage({viewport:{width:390,height:700},reducedMotion:'reduce'})
        const errors=[]
        p.on('pageerror',error=>errors.push(error.message))
        p.setDefaultTimeout(10000)
        const press=key=>p.keyboard.press(key)
        const focused=locator=>locator.evaluate(el=>el===document.activeElement)
        for(const file of ['owner-dashboard','admin--team']){
          await p.goto(url(lang+'/'+file))
          const trigger=p.locator('.static-drawer-trigger:visible')
          const panel=p.locator('#maktabi-sections')
          const close=panel.locator('.static-drawer-close')
          // The bundled WebKit skips links with Tab in its default keyboard mode.
          if(engine===webkit)await p.locator('a[href="#main-content"]').first().focus()
          else await press('Tab')
          assert.ok(await focused(p.locator('a[href="#main-content"]').first()))
          await press('Enter')
          assert.ok(await focused(p.locator('#main-content')))
          await trigger.click()
          await panel.waitFor()
          await press('Escape')
          await panel.waitFor({state:'hidden'})
          assert.ok(await focused(trigger),file+' pointer to keyboard return')
          await trigger.press('Enter')
          await panel.waitFor()
          assert.ok(await focused(close))
          await press('Shift+Tab')
          assert.ok(await panel.evaluate(el=>el.contains(document.activeElement)))
          assert.ok(!await focused(close))
          await press('Tab')
          assert.ok(await focused(close))
          await press('Tab')
          assert.ok(await panel.evaluate(el=>el.contains(document.activeElement)))
          if(file==='admin--team')assert.equal(await p.evaluate(()=>document.activeElement.tagName),'A')
          if(file==='owner-dashboard'){
            const query=panel.locator('input[type=search]')
            await query.fill('nonexistent123')
            await press('Escape')
            assert.equal(await query.inputValue(),'')
            assert.ok(await panel.isVisible())
          }
          await press('Escape')
          await panel.waitFor({state:'hidden'})
          assert.ok(await focused(trigger))
          await trigger.press('Space')
          await panel.waitFor()
          await p.setViewportSize({width:1100,height:700})
          await p.waitForFunction(()=>!document.querySelector(':popover-open'))
          await p.setViewportSize({width:390,height:700})
        }
        await p.goto(url(lang+'/ledger-dashboard'))
        const tables=await p.evaluate(()=>[...document.querySelectorAll('.list')].filter(x=>x.clientWidth&&x.querySelector('table')&&x.scrollWidth>x.clientWidth+1).map(x=>x.tabIndex))
        assert.ok(tables.length && tables.every(x=>x===0))
        await p.locator('.list[tabindex="0"]').first().focus()
        assert.equal(await p.evaluate(()=>document.activeElement.tabIndex),0)
        await p.setViewportSize({width:640,height:640})
        await p.goto(url(lang+'/project-44444444-4444-4444-8444-444444444444'))
        await p.evaluate(()=>document.querySelectorAll('main details').forEach(item=>{item.open=true}))
        const report=p.locator('.report-table-wrap[tabindex="0"]').first()
        await report.waitFor()
        await report.focus()
        assert.ok(await focused(report))
        const treasury=p.locator('main details > a.underline[href="treasury.html"]').first()
        assert.ok((await treasury.boundingBox()).height>=24)
        await p.setViewportSize({width:1440,height:850})
        await p.waitForFunction(()=>[...document.querySelectorAll('.report-table-wrap')].every(el=>
          el.scrollWidth>el.clientWidth+1 || !el.hasAttribute('tabindex')))
        await p.emulateMedia({forcedColors:'active',reducedMotion:'reduce'})
        await p.setViewportSize({width:320,height:640})
        for(const file of ['ledger-dashboard','owner-dashboard','selling','auth']){
          await p.goto(url(lang+'/'+file))
          await p.evaluate(()=>document.fonts.ready)
          assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),file)
        }
        assert.deepEqual(errors,[])
        await p.close()
        console.log(engine.name(),lang,'skip link, drawer focus, Escape, resize, tables and narrow layout passed')
      }
    }finally{await browser.close()}
  }
})().catch(e=>{console.error(e);process.exitCode=1})
