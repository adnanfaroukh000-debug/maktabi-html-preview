// Shared keyboard behavior for the static preview. Native popovers still handle
// Escape, light dismissal and returning focus to their trigger.
;(() => {
  const panel = document.querySelector('#maktabi-sections[popover]')
  if (panel && typeof panel.hidePopover === 'function') {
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
  const tables = document.querySelectorAll(':is(.list, .report-table-wrap):not([tabindex]) > table')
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
    for (const {target} of entries) update(target.closest('.list, .report-table-wrap'))
  })
  for (const table of tables) {
    const box = table.parentElement
    update(box)
    observer?.observe(box)
    observer?.observe(table)
  }
})()
