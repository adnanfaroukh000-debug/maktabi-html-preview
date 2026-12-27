// A tap in WebKit can leave focus on main. Establish the return target
// before the button handler opens the native dialog, including nested pickers.
document.addEventListener('click',event=>{
  const trigger=event.target.closest?.('button,#payment-priority')
  if(trigger && !trigger.disabled && trigger.closest('#liquidity,#spare-accounts,#supplier-choice,#spares,#sh500-stock,#owner-kpis,.pp-box') && !trigger.matches('[data-exit],.kp-close')){
    trigger.focus({preventScroll:true})
  }
},true)

// Keep the toolbar available without pinning the preview links or print instructions.
;(() => {
  const header=document.querySelector('header.sticky,body > header')
  if(!header)return
  const refs=header.querySelector(':scope > .static-reference-bar')
  const compact=matchMedia('(max-width:1023px)')
  const lang=refs?.querySelector('a[href^="../en/"],a[href^="../ar/"]')
  const ar=document.documentElement.lang==='ar'
  if(refs){
    refs.setAttribute('role','navigation')
    refs.setAttribute('aria-label',ar?'روابط المعاينة':'Preview links')
  }
  // Keep the selected section when switching languages, including after a second jump.
  const language=header.querySelector('a[lang][href^="../"]')
  if(language){
    const original=language.getAttribute('href')
    function translateSection(){
      const target=document.querySelector('main:target, main :target')
      language.setAttribute('href',target ? original.split('#')[0]+location.hash : original)
    }
    translateSection()
    window.addEventListener('hashchange',translateSection)
    window.addEventListener('load',translateSection,{once:true})
  }
  const print=document.querySelector('main button[data-print]')
  if(print){
    print.disabled=false
    print.classList.add('print:hidden')
    print.addEventListener('click',()=>window.print())
  }
  function measure(){
    // When the public landing page wraps to two lines, let the full header scroll.
    const wrapped=header.firstElementChild?.matches('.mx-auto') && header.offsetHeight>80
    header.classList.toggle('preview-wrap',Boolean(wrapped))
    const height=wrapped?0:header.offsetHeight
    document.documentElement.style.setProperty('--preview-bar',height+'px')
  }
  function layout(){
    if(refs){
      if(compact.matches){
        header.after(refs)
        if(lang)header.append(lang)
      }else{
        header.append(refs)
        if(lang)refs.append(lang)
      }
    }
    measure()
  }
  layout()
  compact.addEventListener('change',layout)
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(measure).observe(header)
})()

// Shared keyboard behavior for the static preview. Native popovers still handle
// Escape, light dismissal and returning focus to their trigger.
;(() => {
  const panel = document.querySelector('#maktabi-sections[popover]')
  if (panel && typeof panel.hidePopover === 'function') {
    // WebKit does not focus a tapped button. Give the native popover a return
    // target before its default action so Escape also works after a tap.
    for(const trigger of document.querySelectorAll('.static-drawer-trigger')){
      trigger.addEventListener('click',()=>trigger.focus({preventScroll:true}))
    }
    panel.addEventListener('keydown', event => {
      if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return
      // The search results and expanded sections may change between keystrokes.
      const stops = [...panel.querySelectorAll('button, input, summary, a[href], [tabindex]')]
        .filter(el => el.tabIndex >= 0 && !el.disabled && el.getClientRects().length &&
          (el.matches('summary') || !el.closest('details:not([open])')) &&
          !el.closest('[inert]') && getComputedStyle(el).visibility !== 'hidden')
      const index = stops.indexOf(event.target)
      if (index < 0) return
      // Some WebKit configurations omit links from sequential keyboard focus.
      const step = event.shiftKey ? -1 : 1
      event.preventDefault()
      stops[(index + step + stops.length) % stops.length].focus()
    })
    const desktop = matchMedia('(min-width: 64rem)')
    desktop.addEventListener('change', () => {
      if (desktop.matches && panel.matches(':popover-open')) panel.hidePopover()
    })
  }

  // Give overflow tables a keyboard stop only when scrolling is necessary.
  const tables = document.querySelectorAll(':is(.list, .report-table-wrap, .review-scroll):not([tabindex]) > table')
  if (!tables.length) return
  function update(box) {
    if (!box) return
    if (box.scrollWidth > box.clientWidth + 1 && box.clientWidth) {
      box.tabIndex = 0
    } else {
      box.removeAttribute('tabindex')
    }
  }
  const observer = window.ResizeObserver && new ResizeObserver(entries => {
    for (const {target} of entries) update(target.closest('.list, .report-table-wrap, .review-scroll'))
  })
  for (const table of tables) {
    const box = table.parentElement
    update(box)
    observer?.observe(box)
    observer?.observe(table)
  }
})()

;(() => {
  const icon=document.querySelector('header a[aria-label][href="ledger-messages.html"]')
  const inbox=document.getElementById('team-messages')
  if(!icon&&!inbox)return
  const ar=document.documentElement.lang==='ar'
  let prefix
  try{
    prefix='maktabi.chat.v1.'+(sessionStorage.getItem('maktabi.pilot.workspace')||'A')+'.'
    const badge=document.createElement('span')
    badge.className='chat-count'
    const label=icon?.getAttribute('aria-label')
    function update(){
      const id=sessionStorage.getItem(prefix+'as')||'owner'
      const count=Number(localStorage.getItem(prefix+'count.'+id)??(id==='owner'?2:0))
      if(!icon)return
      badge.textContent=count>99?'99+':String(count)
      badge.hidden=!count
      icon.setAttribute('aria-label',label+(count?' · '+count+(ar?' غير مقروءة':' unread'):''))
    }
    icon?.append(badge)
    if(icon)icon.style.position='relative'
    update()
    for(const name of ['storage','pageshow','chat-count'])window.addEventListener(name,update)
  }catch{}
})()
