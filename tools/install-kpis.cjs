const fs=require('node:fs')
const tags='<link rel="stylesheet" href="../owner-kpis.css"><script defer src="../showroom.js"></script><script defer src="../owner-kpis.js"></script>'
for(const lang of ['ar','en']){
 const file=lang+'/owner-dashboard.html'
 const h=fs.readFileSync(file,'utf8')
 if(!h.includes(tags))fs.writeFileSync(file,h.replace('</head>',tags+'</head>'))
}
