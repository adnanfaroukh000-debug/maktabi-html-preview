const fs=require('node:fs')
const model='<script defer src="../showroom.js"></script>'
const desk='<link rel="stylesheet" href="../offcut-desk.css"><script defer src="../sync-config.js"></script><script defer src="../offcut-desk.js"></script>'
const spareFiles='<link rel="stylesheet" href="../spare-desk.css"><script defer src="../spare-store.js"></script><script defer src="../maintenance.js"></script><script defer src="../spare-desk.js"></script>'
const accounts=['ledger-suppliers','ledger-treasury','ledger-today','treasury','ledger-purchases']
const flows=['ledger-dashboard','ledger-customers','treasury','ledger-treasury','ledger-today','ledger-suppliers']
for(const lang of ['ar','en'])for(const name of ['owner-dashboard','ledger-warehouse','ledger-factory','production','ledger-dashboard','ledger-customers',...accounts]){
 const file=lang+'/'+name+'.html'
 let html=fs.readFileSync(file,'utf8')
 if(accounts.includes(name)||flows.includes(name)){
  if(!html.includes('spare-store.js'))html=html.replace('</head>',model+'<link rel="stylesheet" href="../production-plan.css"><script defer src="../production-plan.js"></script>'+(name==='ledger-purchases'?spareFiles:spareFiles.replace('<script defer src="../spare-desk.js"></script>',''))+'</head>')
  if(accounts.includes(name)&&!html.includes('supplier-desk.js'))html=html.replace('</head>','<script defer src="../supplier-desk.js"></script></head>')
  if(flows.includes(name)&&!html.includes('liquidity.js'))html=html.replace('</head>','<script defer src="../execution.js"></script><script defer src="../liquidity.js"></script></head>')
  if(flows.includes(name)&&!html.includes('payment-priority.js'))html=html.replace('<script defer src="../liquidity.js"></script>','<script defer src="../payment-priority.js"></script><script defer src="../liquidity.js"></script>')
  if(name==='ledger-purchases'){
   if(!html.includes('vendor-choice.js'))html=html.replace('</head>','<script defer src="../execution.js"></script><script defer src="../vendor-choice.js"></script></head>')
   const example=JSON.stringify(require('./supply.json')).replaceAll('"','&quot;')
   html=html.replace(/(<h2 id="offer-comparison-title">[^<]+<\/h2>)(?:<button id="supplier-choice"[^>]*>[^<]*<\/button>)?/,(_,title)=>title+'<button id="supplier-choice" type="button" data-example="'+example+'">'+(lang==='ar'?'مقارنة الموردين واختيار الأنسب':'Compare and select a supplier')+'</button>')
  }
  fs.writeFileSync(file,html)
  continue
 }
 if(!html.includes(model))html=html.replace('</head>',model+'</head>')
 if(!html.includes(desk))html=html.replace(model,model+desk)
 if(name!=='production'&&!html.includes('sheet-planner.js'))html=html.replace(model,model+'<link rel="stylesheet" href="../sheet-planner.css"><script defer src="../sheet-planner.js"></script>')
 if(name!=='production'&&!html.includes('production-plan.js'))html=html.replace(model,model+'<link rel="stylesheet" href="../production-plan.css"><script defer src="../production-plan.js"></script>')
 if(name!=='production'&&!html.includes('execution.js'))html=html.replace('<script defer src="../production-plan.js"></script>','<script defer src="../production-plan.js"></script><script defer src="../execution.js"></script>')
 if(name!=='production'&&!html.includes('maintenance.js'))html=html.replace('<script defer src="../execution.js"></script>','<script defer src="../execution.js"></script><script defer src="../maintenance.js"></script>')
 if(!html.includes('spare-store.js'))html=html.replace('<script defer src="../maintenance.js"></script>',spareFiles)
 fs.writeFileSync(file,html)
}
