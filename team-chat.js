// Local staff preview. A conversation belongs to one workspace and two demo identities.
;(async()=>{
 const root=document.getElementById('team-messages')
 const ar=document.documentElement.lang==='ar',t=(a,b)=>ar?a:b
 const people=[
  ['owner','المالك','Owner','الإدارة','Management',60],
  ['accountant','أسامة محمد','Osama Mohamed','محاسب','Accountant',0],
  ['warehouse','ليلى منصور','Layla Mansour','أمينة مخزن','Storekeeper',1],
  ['T1','أحمد','Ahmed','فني تشغيل','Machine operator',3],
  ['T2','منى','Mona','فنية تشغيل','Machine operator',4],
  ['T3','عمر','Omar','فني تشغيل','Machine operator',60],
  ['hr','شؤون الموظفين','Human resources','الإدارة','Management',1440]
 ].map(([id,a,b,c,d,age])=>({id,name:t(a,b),role:t(c,d),age}))
 const lookup=id=>people.find(p=>p.id===id)
 const make=(tag,cls,text)=>{
  const node=document.createElement(tag)
  if(cls)node.className=cls
  if(text!=null)node.textContent=text
  return node
 }
 const fail=t('تعذّر فتح المحادثات. تأكد من إتاحة تخزين الموقع في المتصفح.','Cannot open conversations. Check browser storage permissions.')
 try{
 const workspace=()=>sessionStorage.getItem('maktabi.pilot.workspace')||'A'
 const pilot=workspace(),key='maktabi.chat.v1.'+pilot+'.'
 const me=lookup(sessionStorage.getItem(key+'as'))?.id||'owner'
 const start=Number(localStorage.getItem(key+'start'))||Date.now()
 localStorage.setItem(key+'start',start)
 const db=await new Promise((ok,no)=>{
  const r=indexedDB.open(key+'inbox',1)
  r.onupgradeneeded=()=>{
   const messages=r.result.createObjectStore('messages',{keyPath:'id',autoIncrement:true})
   r.result.createObjectStore('files')
   for(const [i,body] of [
    ['صباح الخير، راجعت كشف حساب الموردين.','Good morning, I checked the supplier statement.'],
    ['ممكن نراجع دفعات الأسبوع مع بعض؟','Can we review this week’s payments together?']
   ].entries())messages.add({from:'accountant',to:'owner',at:start-(2-i)*60000,body})
  }
  r.onsuccess=()=>ok(r.result)
  r.onerror=()=>no(r.error)
 })
 const read=(store,id)=>new Promise((ok,no)=>{
  const table=db.transaction(store).objectStore(store)
  const r=id==null?table.getAll():table.get(id)
  r.onsuccess=()=>ok(r.result)
  r.onerror=()=>no(r.error)
 })
 const save=(record,file)=>new Promise((ok,no)=>{
  const tx=db.transaction(['messages','files'],'readwrite')
  tx.oncomplete=ok
  tx.onabort=()=>no(tx.error)
  const r=tx.objectStore('messages').add(record)
  if(file)r.onsuccess=()=>tx.objectStore('files').add(file,r.result)
 })
 const icons={
  pdf:'M5 2h9l5 5v15H5z M14 2v6h5 M8 13h8 M8 17h5',
  photo:'M3 3h18v18H3z M3 17l6-6 5 5 3-3 4 4 M15 8a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0',
  loc:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0 M9 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  send:'M3 3l19 9-19 9 4-9z M7 12h15'
 }
 const icon=id=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[id]}"/></svg>`
 root.innerHTML=`<div class="tc-tools"><h2>${t('المحادثات','Conversations')}</h2>
 <label>${t('تجربة باسم','Preview as')}<select id="tc-person"></select></label></div>
 <div class="tc-grid">
 <div class="tc-directory"><input type="search" aria-label="${t('ابحث بالاسم أو الوظيفة','Search names or roles')}" placeholder="${t('ابحث بالاسم أو الوظيفة','Search names or roles')}"><div id="tc-rows"></div></div>
 <div class="tc-thread" hidden>
 <div class="tc-head"><button type="button" id="tc-back">${t('رجوع','Back')}</button><div><h2 tabindex="-1"></h2><small id="tc-status"></small></div></div>
 <div class="tc-log" role="log" tabindex="0" aria-label="${t('سجل الرسائل','Message history')}"></div>
 <form><div id="tc-pending" hidden><bdi></bdi><button type="button">${t('إزالة','Remove')}</button></div>
 <textarea dir="auto" rows="2" maxlength="2000" aria-label="${t('نص الرسالة','Message')}" placeholder="${t('اكتب رسالة أو الصق رابطًا…','Write a message or paste a link…')}"></textarea>
 <input hidden type="file" accept="application/pdf"><input hidden type="file" accept="image/jpeg,image/png,image/webp,image/gif">
 <div class="tc-actions"><button type="button" aria-label="${t('إرفاق PDF','Attach PDF')}">${icon('pdf')} PDF</button>
 <button type="button">${icon('photo')} ${t('صورة','Photo')}</button><button type="button">${icon('loc')} ${t('موقع','Location')}</button>
 <button type="submit">${icon('send')} ${t('إرسال','Send')}</button></div></form></div>
 <div class="tc-empty">${t('اختار موظف عشان تبدأ المحادثة','Choose a teammate to start chatting')}</div></div>
 <p role="status" class="tc-note"></p>`
 const $=s=>root.querySelector(s)
 const rows=$('#tc-rows'),thread=$('.tc-thread'),log=$('.tc-log'),box=$('textarea'),form=$('form'),person=$('select'),search=$('[type=search]'),pending=$('#tc-pending'),note=$('.tc-note')
 for(const p of people)person.add(new Option(p.name,p.id))
 person.value=me
 let peer=null,messages=[],busy=false,revision=0,request=0,urls=[]
 const drafts=new Map(),typing=new Map()
 const channel=typeof BroadcastChannel==='function'?new BroadcastChannel(key+'events'):null
 const clock=new Intl.DateTimeFormat(ar?'ar-EG':'en-GB',{dateStyle:'short',timeStyle:'short',timeZone:'Africa/Cairo'})
 const ago=new Intl.RelativeTimeFormat(ar?'ar-EG':'en',{numeric:'always'})
 const content=m=>Array.isArray(m.body)?t(...m.body):m.body
 const draft=()=>drafts.get(peer.id)||{}
 const seen=id=>key+'read.'+me+'.'+id
 const history=id=>messages.filter(m=>m.from===me&&m.to===id||m.from===id&&m.to===me)
 const unread=id=>history(id).filter(m=>m.to===me&&m.id>Number(localStorage.getItem(seen(id))||0)).length
 function status(p){
  if(typing.get(p.id)>Date.now())return t('يكتب الآن…','Typing…')
  const last=Number(localStorage.getItem(key+'active.'+p.id))||start-p.age*60000
  const n=Math.floor((Date.now()-last)/60000)
  if(n<1)return t('نشط الآن','Active now')
  return t('آخر نشاط ','Active ')+ago.format(n<60?-n:n<1440?-Math.floor(n/60):-Math.floor(n/1440),n<60?'minute':n<1440?'hour':'day')
 }
 function updateStatus(){
  for(const node of root.querySelectorAll('[data-presence]')){
   const p=lookup(node.dataset.presence)
   node.textContent=status(p)
   node.classList.toggle('tc-online',node.textContent===t('نشط الآن','Active now'))
  }
 }
 function pulse(){
  if(!document.hidden&&workspace()===pilot)localStorage.setItem(key+'active.'+me,String(Date.now()))
  updateStatus()
 }
 function directory(){
  let total=0
  const list=people.filter(p=>p.id!==me).map(p=>{
   const last=history(p.id).at(-1),n=unread(p.id)
   total+=n
   return {p,last,n}
  }).sort((a,b)=>Number(!!b.n)-Number(!!a.n)||(b.last?.id||0)-(a.last?.id||0))
  const focus=document.activeElement?.dataset.staff
  rows.replaceChildren()
  for(const {p,last,n} of list){
   if(!(p.name+' '+p.role).toLowerCase().includes(search.value.trim().toLowerCase()))continue
   const row=make('button','tc-person'),info=make('span','tc-info')
   row.dataset.staff=p.id
   row.setAttribute('aria-pressed',String(peer===p))
   const presence=make('small')
   presence.dataset.presence=p.id
   info.append(make('strong','',p.name),make('span','',p.role),presence)
   if(last)info.append(make('bdi','tc-snippet',content(last)||last.file||t('موقع على الخريطة','Map location')))
   const avatar=make('span','tc-avatar',p.name.split(' ').map(x=>x[0]).slice(0,2).join(' '))
   avatar.setAttribute('aria-hidden','true')
   row.append(avatar,info)
   if(n){
    const count=make('span','tc-unread',n)
    count.setAttribute('aria-label',n===2&&ar?'رسالتان غير مقروءتين':n+t(' غير مقروءة',' unread'))
    row.append(count)
   }
   row.onclick=()=>openChat(p)
   rows.append(row)
   if(focus===p.id)row.focus({preventScroll:true})
  }
  if(!rows.children.length)rows.append(make('p','tc-note',t('لا يوجد موظف مطابق','No teammates found')))
  localStorage.setItem(key+'count.'+me,String(total))
  dispatchEvent(new Event('chat-count'))
  updateStatus()
 }
 // The log can be at its bottom while the whole thread is below the viewport.
 const visibility=new IntersectionObserver(mark,{threshold:[0,.5,1]})
 function mark(){
  if(!peer||document.hidden||!log.isConnected)return
  const end=log.querySelector('time[data-unread]')
  if(!end)return
  const rect=end.getBoundingClientRect(),view=window.visualViewport
  const x=rect.left+rect.width/2,y=rect.top+rect.height/2
  if(view&&(y<view.offsetTop||y>=view.offsetTop+view.height))return
  if(document.elementFromPoint(x,y)!==end)return
  const id=Number(end.dataset.unread)
  visibility.disconnect()
  delete end.dataset.unread
  if(id>Number(localStorage.getItem(seen(peer.id))||0)){
   localStorage.setItem(seen(peer.id),String(id))
   directory()
  }
 }
 function link(url,label){
  const a=make('a','',label)
  a.href=url
  a.target='_blank'
  a.rel='noopener noreferrer'
  return a
 }
 function clearUrls(){
  urls.forEach(u=>URL.revokeObjectURL(u))
  urls=[]
 }
 function paint(force=false){
  if(!peer)return
  const bottom=force||log.scrollHeight-log.scrollTop-log.clientHeight<28
  const top=log.scrollTop
  clearUrls()
  visibility.disconnect()
  log.replaceChildren()
  const cursor=Number(localStorage.getItem(seen(peer.id))||0)
  let marker
  for(const m of history(peer.id)){
   const bubble=make('div','tc-bubble'+(m.from===me?' tc-mine':''))
   const text=make('p')
   text.dir='auto'
   for(const s of content(m).split(/(https?:\/\/[^\s]+)/ig)){
    text.append(/^https?:\/\//i.test(s)?link(s,s):s)
   }
   bubble.append(text)
   if(m.loc)bubble.append(link('https://www.google.com/maps?q='+m.loc,t('عرض الموقع على الخريطة','View on map')))
   if(m.file){
    const a=make('a','',m.file)
    a.download=m.file
    bubble.append(a)
    // Reserve media space before calculating the bottom and read cursor.
    const img=m.image?make('img'):null
    if(img){img.alt=m.file;a.prepend(img)}
    read('files',m.id).then(file=>{
     if(!a.isConnected)return
     if(!file)throw Error()
     const u=URL.createObjectURL(new Blob([file.bytes],{type:file.type}))
     urls.push(u)
     a.href=u
     if(img)img.src=u
    }).catch(()=>a.textContent=t('المرفق غير متاح','Attachment unavailable'))
   }
   const time=make('time','',clock.format(m.at))
   if(m.to===me&&m.id>cursor)marker={time,id:m.id}
   bubble.append(time)
   log.append(bubble)
  }
  if(!log.children.length)log.append(make('p','tc-note',t('ابدأ برسالة إلى ','Start a conversation with ')+peer.name))
  log.scrollTop=bottom?log.scrollHeight:top
  if(marker){
   marker.time.dataset.unread=marker.id
   visibility.observe(marker.time)
  }
 }
 async function load(force=false,recipient=null){
  const token=++revision
  const data=await read('messages')
  if(token!==revision)return
  const previous=peer&&history(peer.id).at(-1)?.id
  messages=data
  // Keep badges current even when the recipient only has the dashboard open.
  if(recipient){
   const total=messages.filter(m=>m.to===recipient&&m.id>Number(localStorage.getItem(key+'read.'+recipient+'.'+m.from)||0)).length
   localStorage.setItem(key+'count.'+recipient,String(total))
  }
  directory()
  if(peer&&(force||history(peer.id).at(-1)?.id!==previous))paint(force)
 }
 function attachment(value){
  drafts.set(peer.id,{text:box.value,attachment:value})
  pending.hidden=!value
  pending.querySelector('bdi').textContent=value?.name||value?.loc||''
 }
 function leave(){
  visibility.disconnect()
  finishPreparation()
  request++
  if(peer){
   drafts.set(peer.id,{...draft(),text:box.value})
   channel?.postMessage({from:me,to:peer.id,typing:false})
  }
  note.textContent=''
  clearUrls()
 }
 function openChat(p){
  if(busy)return
  leave()
  peer=p
  root.classList.add('tc-open')
  $('.tc-empty').hidden=true
  thread.hidden=false
  $('.tc-head h2').textContent=p.name+' · '+p.role
  $('#tc-status').dataset.presence=p.id
  box.value=draft().text||''
  attachment(draft().attachment)
  directory()
  paint(true)
  $('.tc-head h2').focus({preventScroll:true})
  if(matchMedia('(max-width: 760px)').matches)thread.scrollIntoView({block:'start'})
 }
 $('#tc-back').onclick=()=>{
  if(busy)return
  const id=peer.id
  leave()
  peer=null
  thread.hidden=true
  root.classList.remove('tc-open')
  $('.tc-empty').hidden=false
  directory()
  const row=rows.querySelector('[data-staff="'+id+'"]')
  ;(row||search).focus()
 }
 person.onchange=()=>{
  if(busy){person.value=me;return}
  sessionStorage.setItem(key+'as',person.value)
  location.reload()
 }
 search.oninput=directory
 window.visualViewport?.addEventListener('resize',mark)
 window.visualViewport?.addEventListener('scroll',mark)
 box.oninput=()=>channel?.postMessage({from:me,to:peer.id,typing:!!box.value.trim()})
 const actions=root.querySelectorAll('.tc-actions button')
 const send=form.querySelector('[type=submit]')
 let preparing=false
 function finishPreparation(){
  preparing=false
  send.disabled=busy
 }
 function cancel(){
  request++
  finishPreparation()
  attachment(null)
  note.textContent=''
 }
 function prepare(message){
  cancel()
  preparing=true
  send.disabled=true
  note.textContent=message+' '
  const button=make('button','',t('إلغاء','Cancel'))
  button.type='button'
  button.onclick=cancel
  note.append(button)
  return request
 }
 pending.querySelector('button').onclick=cancel
 root.querySelectorAll('input[type=file]').forEach((picker,i)=>{
  actions[i].onclick=()=>picker.click()
  picker.onchange=async()=>{
   const file=picker.files[0]
   picker.value=''
   if(!file)return
   const token=prepare(t('جارٍ تجهيز المرفق…','Preparing attachment…'))
   try{
    if(!file.size||file.size>10*1024*1024)throw Error()
    if(i===0){
     if(await file.slice(0,5).text()!=='%PDF-')throw Error()
    }else{
     if(!picker.accept.split(',').includes(file.type))throw Error()
     const img=new Image(),src=URL.createObjectURL(file)
     try{img.src=src;await img.decode()}finally{URL.revokeObjectURL(src)}
    }
    if(token===request){attachment(file);note.textContent=''}
   }catch{
    if(token===request)note.textContent=t('اختر ملفًا صالحًا بالحجم المطلوب حتى ١٠ ميجابايت.','Select a valid file up to 10 MB.')
   }finally{if(token===request)finishPreparation()}
  }
 })
 actions[2].onclick=()=>{
  const token=prepare(t('جارٍ تحديد موقعك…','Finding your location…'))
  const denied=()=>{if(token!==request)return;finishPreparation();note.textContent=t('تعذّر تحديد الموقع. اسمح للمتصفح أو الصق رابط الخريطة.','Location unavailable. Allow location access or paste a map link.')}
  if(!navigator.geolocation)return denied()
  navigator.geolocation.getCurrentPosition(({coords})=>{
   if(token!==request)return
   finishPreparation()
   attachment({loc:coords.latitude.toFixed(6)+','+coords.longitude.toFixed(6)})
   note.textContent=t('راجع الموقع ثم اضغط إرسال.','Check your location before sending.')
  },denied,{timeout:12000,maximumAge:0})
 }
 box.onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing&&!e.shiftKey&&matchMedia('(pointer:fine)').matches){
   e.preventDefault()
   form.requestSubmit()
  }
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(busy||preparing||!peer)return
  const body=box.value.trim(),part=draft().attachment
  if(!body&&!part){note.textContent=t('اكتب رسالة أو اختر مرفقًا.','Write a message or attach a file.');box.focus();return}
  if(workspace()!==pilot||!lookup(me)){location.reload();return}
  busy=true
  request++
  const record={from:me,to:peer.id,body,at:Date.now(),file:part?.name,loc:part?.loc,image:!!part?.type?.startsWith('image/')}
  note.textContent=''
  for(const el of form.elements)el.disabled=true
  try{
   // Store bytes instead of File objects for IndexedDB compatibility in WebKit.
   const file=part?.name?{bytes:await part.arrayBuffer(),type:part.type.startsWith('image/')?part.type:'application/pdf'}:null
   await save(record,file)
   box.value=''
   attachment(null)
   channel?.postMessage({from:me,to:peer.id,typing:false})
   await load(true,record.to)
   localStorage.setItem(key+'changed',String(Date.now())+Math.random())
   note.textContent=t('تم الإرسال في المعاينة المحلية.','Sent in this local preview.')
  }catch{
   note.textContent=box.value||draft().attachment?t('تعذر الحفظ. تحقق من مساحة المتصفح.','Could not save. Check browser storage.'):t('تم الحفظ. حدّث الصفحة لعرض الرسالة.','Saved. Refresh to see the message.')
  }finally{
   busy=false
   for(const el of form.elements)el.disabled=false
   if(matchMedia('(pointer:fine)').matches)box.focus({preventScroll:true})
  }
 }
 if(channel)channel.onmessage=({data})=>{
  if(data?.to!==me||!lookup(data.from))return
  typing.set(data.from,data.typing?Date.now()+3500:0)
  updateStatus()
  if(data.typing)setTimeout(updateStatus,3600)
 }
 window.addEventListener('storage',e=>{
  if(e.key===key+'changed')load()
  if(e.key?.startsWith(key+'read.'+me+'.'))directory()
  if(e.key?.startsWith(key+'active.'))updateStatus()
  if(e.key===null)location.reload()
 })
 window.addEventListener('pageshow',e=>{
  if(e.persisted){
   if(workspace()!==pilot||(sessionStorage.getItem(key+'as')||'owner')!==me)location.reload()
   else load(true)
  }
 })
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){pulse();load();mark()}})
 await load()
 pulse()
 setInterval(pulse,15000)
 }catch{root.textContent=fail}
})()
