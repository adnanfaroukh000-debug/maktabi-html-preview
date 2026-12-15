const fs=require('node:fs')
const assets='<link rel="stylesheet" href="../owner-nav.css"><script defer src="../owner-sections.js"></script><script defer src="../owner-nav.js"></script>'
for(const lang of ['ar','en']){
  let count=0
  for(const file of fs.readdirSync(lang).filter(f=>f.endsWith('.html'))){
    const path=lang+'/'+file
    const html=fs.readFileSync(path,'utf8')
    if(!html.match(/<aside [^]*?<\/aside>/)?.[0].includes('owner@fixture.invalid'))continue
    if(!html.includes(assets))fs.writeFileSync(path,html.replace('</head>',assets+'</head>'))
    count++
  }
  console.log(lang,count)
}
