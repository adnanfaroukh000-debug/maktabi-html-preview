(() => {
  const history = document.querySelector('#accountant-history')
  if (!history) return

  const filters = history.querySelector('form')
  const { query, start, end } = filters.elements
  const status = history.querySelector('[role="status"]')
  const dateError = history.querySelector('#history-date-error')
  const cairoDate = new Intl.DateTimeFormat('en', {
    timeZone: 'Africa/Cairo',
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  })
  const localizedNumber = new Intl.NumberFormat(document.documentElement.lang === 'ar' ? 'ar-EG' : 'en')

  function searchKey(text) {
    return text.toLowerCase().normalize('NFKD')
      .replace(/[\u0640\p{M}]/gu, '')
      .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
      .replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
      .replace(/\s+/g, ' ').trim()
  }

  const records = Array.from(history.querySelectorAll('li'), row => {
    const parts = Object.fromEntries(cairoDate.formatToParts(new Date(row.querySelector('time').dateTime))
      .map(({ type, value }) => [type, value]))
    return {
      row,
      title: searchKey(row.querySelector('a').textContent),
      date: parts.year + '-' + parts.month + '-' + parts.day
    }
  })

  function update() {
    const invalidRange = Boolean(start.value && end.value && start.value > end.value)
    dateError.hidden = !invalidRange
    for (const field of [start, end]) {
      if (invalidRange) {
        field.setAttribute('aria-invalid', 'true')
        field.setAttribute('aria-describedby', dateError.id)
      } else {
        field.removeAttribute('aria-invalid')
        field.removeAttribute('aria-describedby')
      }
    }
    if (invalidRange) return

    const terms = searchKey(query.value).split(' ').filter(Boolean)
    let count = 0
    for (const { row, title, date } of records) {
      const matches = terms.every(term => title.includes(term)) &&
        (!start.value || date >= start.value) && (!end.value || date <= end.value)
      row.hidden = !matches
      if (matches) count++
    }
    status.textContent = count
      ? status.dataset.count.replace('{count}', localizedNumber.format(count))
      : status.dataset.empty
  }

  filters.addEventListener('submit', event => {
    event.preventDefault()
    update()
  })
  filters.addEventListener('input', update)
  filters.querySelector('[data-history-clear]').addEventListener('click', () => {
    filters.reset()
    update()
  })
  filters.hidden = false
  history.querySelector('#history-static-note').hidden = true
  update()
})()
