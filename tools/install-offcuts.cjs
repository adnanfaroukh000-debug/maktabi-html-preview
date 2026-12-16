const fs=require('node:fs')
const model='<script defer src="../showroom.js"></script>'
const desk='<link rel="stylesheet" href="../offcut-desk.css"><script defer src="../sync-config.js"></script><script defer src="../offcut-desk.js"></script>'
for(const lang of ['ar','en'])for(const name of ['owner-dashboard','ledger-warehouse','ledger-factory','production']){
 const file=lang+'/'+name+'.html'
 let html=fs.readFileSync(file,'utf8')
 if(!html.includes(model))html=html.replace('</head>',model+'</head>')
 if(!html.includes(desk))html=html.replace(model,model+desk)
 if(name!=='production'&&!html.includes('sheet-planner.js'))html=html.replace(model,model+'<link rel="stylesheet" href="../sheet-planner.css"><script defer src="../sheet-planner.js"></script>')
 if(name!=='production'&&!html.includes('production-plan.js'))html=html.replace(model,model+'<link rel="stylesheet" href="../production-plan.css"><script defer src="../production-plan.js"></script>')
 if(name!=='production'&&!html.includes('execution.js'))html=html.replace('<script defer src="../production-plan.js"></script>','<script defer src="../production-plan.js"></script><script defer src="../execution.js"></script>')
 if(name!=='production'&&!html.includes('maintenance.js'))html=html.replace('<script defer src="../execution.js"></script>','<script defer src="../execution.js"></script><script defer src="../maintenance.js"></script>')
 fs.writeFileSync(file,html)
}
