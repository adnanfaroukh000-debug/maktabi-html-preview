/* Export only the visible sample revision. No external libraries, network or formula cells. */
;(() => {
  const main=document.querySelector('main')
  const report=main?.querySelector('article[aria-label]')
  const table=main?.querySelector('table')
  const ar=document.documentElement.lang==='ar'
  const all=(root,selector)=>Array.from(root.querySelectorAll(selector))
  const text=node=>node.textContent.trim().replace(/\s+/g,' ')
  const amount=s=>/^(EGP )?[\d,]+(\.\d+)?( ج\.م)?$/.test(s)?Number(s.replace(/EGP | ج\.م|,/g,'')):s

  function collect(){
    const rows=[[report?.getAttribute('aria-label')||document.title,ar?'جنيه مصري':'EGP']]
    if(report){
      for(const line of all(report,'header > *'))rows.push([text(line)])
      for(const item of all(report,'dl > div, header + div > div')){
        rows.push(Array.from(item.children,child=>amount(text(child))))
      }
    }else{
      const link=main.querySelector('a[href^="reports-project-"]')
      rows.push([text(link),link.getAttribute('href')])
    }
    if(table){
      rows.push([text(table.caption)])
      for(const row of table.rows){
        rows.push(Array.from(row.cells,(cell,index)=>{
          if(cell.tagName==='TH')return text(cell)
          if(index===1)return Number(cell.lastChild.textContent.trim())
          if(index===2)return Array.from(cell.children,text).join(' · ')||text(cell)
          return amount(text(cell.querySelector('bdi')||cell))
        }))
      }
    }
    return rows
  }

  // A small, uncompressed ZIP for the five UTF-8 parts of a single-sheet workbook.
  function archive(parts){
    const encoder=new TextEncoder(),body=[],directory=[]
    let offset=0,size=0
    const word=n=>[n&255,(n>>>8)&255]
    const int=n=>[...word(n),...word(n>>>16)]
    for(const [path,xml] of Object.entries(parts)){
      const name=encoder.encode(path),data=encoder.encode(xml)
      let crc=-1
      for(const byte of data){
        crc^=byte
        for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
      }
      const fields=[...word(20),...word(0),...word(0),...word(0),...word(33),...int(~crc),
        ...int(data.length),...int(data.length),...word(name.length),...word(0)]
      const local=new Uint8Array([...int(0x04034b50),...fields,...name])
      const entry=new Uint8Array([...int(0x02014b50),...word(20),...fields,...Array(10).fill(0),...int(offset),...name])
      body.push(local,data)
      directory.push(entry)
      offset+=local.length+data.length
      size+=entry.length
    }
    const count=directory.length
    const end=new Uint8Array([...int(0x06054b50),...int(0),...word(count),...word(count),...int(size),...int(offset),...word(0)])
    return new Blob([...body,...directory,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
  }

  function workbook(){
    const xml=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    const ns='http://schemas.openxmlformats.org/'
    const sheet=ns+'spreadsheetml/2006/main',rel=ns+'officeDocument/2006/relationships'
    const link=(kind,path)=>'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+kind+'" Target="'+path+'"/></Relationships>'
    const rows=collect().map((row,i)=>'<row r="'+(i+1)+'">'+row.map((value,j)=>{
      const ref=String.fromCharCode(65+j)+(i+1)
      if(Number.isFinite(value))return '<c r="'+ref+'"><v>'+value+'</v></c>'
      return '<c r="'+ref+'" t="inlineStr"><is><t>'+xml(String(value))+'</t></is></c>'
    }).join('')+'</row>').join('')
    const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.'
    return archive({
      '[Content_Types].xml':'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+mime+'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+mime+'worksheet+xml"/></Types>',
      '_rels/.rels':link('officeDocument','xl/workbook.xml'),
      'xl/workbook.xml':'<workbook xmlns="'+sheet+'" xmlns:r="'+rel+'"><sheets><sheet name="'+(ar?'التكلفة':'Cost')+'" sheetId="1" r:id="rId1"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels':link('worksheet','worksheets/sheet1.xml'),
      'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+sheet+'"><sheetViews><sheetView workbookViewId="0" rightToLeft="'+(ar?1:0)+'"/></sheetViews><cols><col min="1" max="7" width="44" customWidth="1"/></cols><sheetData>'+rows+'</sheetData></worksheet>'
    })
  }

  for(const button of all(main,'button[data-report]')){
    button.disabled=false
    button.addEventListener('click',()=>{
      if(button.dataset.report==='print')return window.print()
      const a=document.createElement('a')
      a.href=URL.createObjectURL(workbook())
      a.download='Maktabi-'+location.pathname.split('/').pop().replace(/\.html$/,'')+'-'+document.documentElement.lang+'.xlsx'
      document.body.append(a)
      a.click()
      a.remove()
      setTimeout(()=>URL.revokeObjectURL(a.href),60000)
    })
  }
})()
