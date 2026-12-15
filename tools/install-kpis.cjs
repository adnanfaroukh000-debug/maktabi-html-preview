const fs=require('node:fs')
const previous='<link rel="stylesheet" href="../owner-kpis.css"><script defer src="../showroom.js"></script><script defer src="../owner-kpis.js"></script>'
const tags=previous.replace('<script defer src="../owner-kpis.js">','<script defer src="../owner-costs.js"></script><script defer src="../owner-kpis.js">')
for(const lang of ['ar','en']){
 const file=lang+'/owner-dashboard.html'
 const h=fs.readFileSync(file,'utf8')
 if(!h.includes(tags)&&!h.includes('src="../offcut-desk.js"'))fs.writeFileSync(file,h.includes(previous)?h.replace(previous,tags):h.replace('</head>',tags+'</head>'))
}
