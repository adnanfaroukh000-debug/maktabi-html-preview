;(() => {
  if(typeof ownerSections==='undefined')return
  const ar=document.documentElement.lang==='ar'
  const t=(a,b)=>ar?a:b
  const menus=[...document.querySelectorAll('aside nav,.static-drawer-panel nav')]
  if(!menus.length)return
  const file=location.pathname.split('/').pop().replace(/\.html$/,'')
  const href=route=>route.replace(/^([^#]+)/,'$1.html')
  const el=(tag,text,cls)=>{
    const node=document.createElement(tag)
    if(text)node.textContent=text
    if(cls)node.className=cls
    return node
  }
  const groups=ownerSections.map(([a,b,rows])=>({
    name:t(a,b),entries:rows.map(([route,x,y,ref])=>({route,label:t(x,y),ref}))
  }))
  const entries=groups.flatMap(g=>g.entries)
  function current(){
    const exact=entries.find(r=>r.route===file+location.hash)
    if(exact)return exact
    if(file==='ledger-statement-sample')return entries.find(r=>r.route===file+'#collections')
    const fallback=file==='ledger-employee'?'ledger-tasks':
      file==='ledger-employee-warehouse'?'ledger-warehouse':
      file==='ledger-employee-factory'?'ledger-factory':
      file==='ledger-label-sample'?'ledger-factory#work-orders':
      file.startsWith('ledger-piece-')?'production':
      file.startsWith('ledger-printdispatch-')?'ledger-dashboard#delivery-dispatch':
      file.startsWith('reports-piece-')?'price-list':
      /^(reports-)?project-/.test(file)?'projects':
      file.startsWith('price-list-')?'price-list':file
    return entries.find(r=>r.route===fallback)
  }
  // Keep the native disclosure and keyboard behavior when animation is disabled.
  function animateGroup(section,summary){
    let animation=null, expanding=false
    const stop=()=>{
      if(!animation)return
      animation.cancel()
      animation=null
      section.style.removeProperty('overflow')
    }
    summary.addEventListener('click',event=>{
      if(!section.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return
      event.preventDefault()
      const height=section.getBoundingClientRect().height
      expanding=animation?!expanding:!section.open
      stop()
      section.open=expanding
      const target=section.getBoundingClientRect().height
      section.open=true
      section.style.overflow='hidden'
      animation=section.animate([{height:height+'px'},{height:target+'px'}],{
        duration:expanding?440:320,easing:'cubic-bezier(.22,.7,.25,1)'
      })
      animation.onfinish=()=>{
        section.open=expanding
        stop()
      }
    })
    section.finishMotion=stop
  }
  function render(nav){
    nav.className='owner-menu'
    nav.setAttribute('aria-label',t('أقسام مكتبي','Maktabi sections'))
    nav.replaceChildren()
    groups.forEach((group,i)=>{
      const section=el('details')
      const summary=el('summary',group.name)
      section.append(summary)
      animateGroup(section,summary)
      for(const item of group.entries){
        const a=el('a',item.label)
        a.href=href(item.route)
        a.dataset.route=item.route
        if(item.ref)a.append(el('bdi',item.ref))
        a.addEventListener('click',()=>{
          const panel=nav.closest('[popover]')
          if(panel?.matches(':popover-open'))panel.hidePopover()
          const drawer=nav.closest('.static-drawer')
          if(drawer)drawer.open=false
        })
        section.append(a)
      }
      nav.append(section)
    })
  }
  function highlight(){
    const item=current()
    for(const nav of menus){
      nav.querySelectorAll('[aria-current]').forEach(a=>a.removeAttribute('aria-current'))
      for(const section of nav.querySelectorAll('details')){
        const link=[...section.querySelectorAll('a')].find(a=>a.dataset.route===item?.route)
        section.finishMotion()
        section.open=!!link
        if(link)link.setAttribute('aria-current',item.route.includes('#')?'location':'page')
      }
    }
  }
  menus.forEach(render)
  highlight()
  window.addEventListener('hashchange',highlight)
  const bar=el('div',null,'owner-path')
  const trail=el('nav')
  trail.setAttribute('aria-label',t('مسار الصفحة','Breadcrumbs'))
  const toggle=el('button',null,'owner-toggle')
  toggle.type='button'
  const sidebar=document.querySelector('aside')
  if(sidebar){
    sidebar.id=sidebar.id||'owner-sidebar'
    toggle.setAttribute('aria-controls',sidebar.id)
  }
  function collapse(hidden){
    sidebar.classList.toggle('owner-hidden',hidden)
    toggle.setAttribute('aria-expanded',String(!hidden))
    toggle.textContent=hidden?t('إظهار القائمة','Show menu'):t('طي القائمة','Hide menu')
  }
  if(sidebar){
    collapse(false)
    toggle.onclick=()=>collapse(!sidebar.classList.contains('owner-hidden'))
    bar.append(toggle)
  }
  bar.append(trail)
  document.querySelector('#main-content').prepend(bar)
  function breadcrumbs(){
    const item=current()
    const group=groups.find(g=>g.entries.includes(item))
    const root=el('a',t('لوحة المالك','Owner dashboard'))
    root.href='owner-dashboard.html'
    trail.replaceChildren()
    function add(element){
      if(trail.childElementCount){
        const divider=el('span','/')
        divider.setAttribute('aria-hidden','true')
        trail.append(divider)
      }
      trail.append(element)
    }
    if(file!=='owner-dashboard')add(root)
    if(group && group!==groups[0]){
      const parent=el('a',group.name)
      parent.href=href(group.entries[0].route)
      add(group.entries[0]===item?el('span',group.name):parent)
    }
    const label=item?.route===file||item?.route===file+location.hash?item.label:
      document.querySelector('main h1')?.textContent.trim()||document.title
    const here=el('span',label)
    here.setAttribute('aria-current','page')
    add(here)
  }
  breadcrumbs()
  window.addEventListener('hashchange',()=>{
    // WebKit scrolls before a wrapped breadcrumb changes height.
    breadcrumbs()
    const target=document.querySelector('main :target')
    const bottom=document.querySelector('header.sticky')?.getBoundingClientRect().bottom
    if(target && target.getBoundingClientRect().top<bottom && target.getClientRects().length){
      target.scrollIntoView({block:'start',behavior:'instant'})
    }
  })
  for(const link of document.querySelectorAll('.static-reference-bar a')){
    if(link.getAttribute('href')==='ledger-office.html')link.textContent=t('مكتب الوكلاء','Agent office')
    if(link.getAttribute('href')==='owner-dashboard.html')link.textContent=t('لوحة المالك','Owner dashboard')
  }
  // Keep queries local to each menu, including the mobile drawer.
  function normalize(value){
    return value.toLowerCase().normalize('NFKD').replace(/[\u0640\u064b-\u065f]/g,'')
      .replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632).replace(/[-_]/g,' ').replace(/\s+/g,' ').trim()
  }
  function addSearch(nav){
    const input=el('input')
    input.type='search'
    input.placeholder=t('بحث في الأقسام والمراجع','Find a page or reference')
    input.setAttribute('aria-label',input.placeholder)
    input.enterKeyHint='search'
    input.autocomplete='off'
    const status=el('p')
    status.setAttribute('role','status')
    const sections=[...nav.querySelectorAll('details')]
    let previous=null
    const aliases={'ledger-factory':'المصنع التصنيع factory manufacturing'}
    const rows=sections.map((section,i)=>[...section.querySelectorAll('a')].map((link,j)=>({
      link,key:normalize([...ownerSections[i].slice(0,2),...ownerSections[i][2][j].slice(1),aliases[link.dataset.route]||''].join(' '))
    })))
    function filter(){
      const query=normalize(input.value)
      if(query&&!previous)previous=sections.map(s=>s.open)
      let count=0
      sections.forEach((section,i)=>{
        let hits=0
        for(const {link,key} of rows[i]){
          link.hidden=!!query&&!(query.match(/\d/)?key.includes(query):query.split(' ').every(word=>key.includes(word)))
          if(!link.hidden)hits++
        }
        count+=hits
        section.finishMotion()
        section.hidden=!hits
        if(query)section.open=!!hits
        else if(previous)section.open=previous[i]
      })
      if(!query)previous=null
      status.textContent=!query?'':count?t('عدد النتائج ','Results ')+count:
        t('لا توجد نتائج. جرّب اسم القسم أو رقم المستند.','No matches. Try a section name or reference.')
    }
    input.addEventListener('input',filter)
    input.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&input.value){
        event.preventDefault()
        input.value=''
        filter()
      }else if(event.key==='Enter'&&normalize(input.value)){
        event.preventDefault()
        nav.querySelector('details:not([hidden]) a:not([hidden])')?.click()
      }
    })
    nav.prepend(input,status)
    nav.closest('[popover]')?.addEventListener('toggle',event=>{
      if(event.newState==='closed'){input.value='';filter();highlight()}
    })
  }
  menus.forEach(addSearch)
})()
