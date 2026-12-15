const fs=require('node:fs')
const assert=require('node:assert/strict')
const sections=require('../owner-sections.js')
assert.equal(sections.length,14)
const links=sections.flatMap(g=>g[2]).map(r=>r[0])
assert.equal(new Set(links).size,links.length)
for(const lang of ['ar','en']){
  const pages=new Set()
  for(const link of links){
    const [file,id]=link.split('#')
    const html=fs.readFileSync(lang+'/'+file+'.html','utf8')
    if(id)assert.ok(html.includes('id="'+id+'"'),lang+'/'+link)
    pages.add(file+'.html')
  }
  for(const file of fs.readdirSync(lang).filter(f=>f.endsWith('.html'))){
    const html=fs.readFileSync(lang+'/'+file,'utf8')
    if(!html.match(/<aside [^]*?<\/aside>/)?.[0].includes('owner@fixture.invalid'))continue
    const nav=html.match(/<nav .*?<\/nav>/s)[0]
    for(const [,href] of nav.matchAll(/href="([^"]+)"/g))assert.ok(pages.has(href),file+' lost '+href)
  }
  console.log(lang,links.length,'destinations valid, legacy navigation covered')
}
