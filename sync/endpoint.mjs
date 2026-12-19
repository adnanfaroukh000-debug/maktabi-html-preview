// Same request handler for the database-backed demo and the test server.
// The private pairing code stays out of URLs, logs and database rows.
export function endpoint(model,store,origin){
  return async request=>{
    const headers={
      'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
      'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,content-type',
      'Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'
    }
    const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers})
    if(request.headers.get('origin')&&request.headers.get('origin')!==origin)return reply(403,{error:'origin'})
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers})
    if(request.method!=='POST')return reply(405,{error:'method'})
    const key=request.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
    if(!key)return reply(401,{error:'pair'})
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))
    const id=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')
    let body
    try{
      if(Number(request.headers.get('content-length'))>8192)throw Error()
      const raw=await request.text()
      if(new TextEncoder().encode(raw).byteLength>8192)throw Error()
      body=JSON.parse(raw)
      if(!body||!Number.isInteger(body.revision)||body.revision<0)throw Error()
    }catch{return reply(400,{error:'request'})}
    try{
      const row=await store.get(id)
      if(!row)return reply(401,{error:'pair'})
      const {entries,revision}=row
      if(!Array.isArray(entries)||entries.length!==revision)throw Error('inconsistent')
      const snapshot=()=>({revision,entries})
      if(body.op==='read')return reply(200,body.revision===revision&&!body.full?{revision}:snapshot())
      if(body.op!=='append'||!/^[a-f0-9-]{36}$/.test(body.requestId||'')||typeof body.requestId!=='string')return reply(400,{error:'request'})
      const prior=entries.find(e=>e.requestId===body.requestId)
      if(prior)return reply(200,{...snapshot(),accepted:prior.requestId})
      if(body.revision!==revision)return reply(409,snapshot())
      if(revision>=1000)return reply(422,{error:'limit'})
      const e=body.event
      if(!e||typeof e!=='object'||typeof e.action!=='string'||typeof e.job!=='string'||typeof e.id!=='string')return reply(422,{error:'event'})
      const event={action:e.action,id:e.id,job:e.job,requestId:body.requestId,at:Date.now()}
      if(['approve','reject'].includes(e.action))event.result=e.result
      if(['trim','cut'].includes(e.action)){
        if(!['length','width'].includes(e.layout)||!Array.isArray(e.discard)||e.discard.length>2)return reply(422,{error:'cut'})
        Object.assign(event,{layout:e.layout,kerf:e.kerf,discard:e.discard})
      }
      const updated=[...entries,event]
      try{model.replay(updated)}catch{return reply(422,{error:'event'})}
      // Only one writer can advance this revision, even across independent workers.
      if(!await store.replace(id,revision,updated)){
        const fresh=await store.get(id)
        if(!fresh)return reply(401,{error:'pair'})
        const accepted=fresh.entries.some(e=>e.requestId===event.requestId)
        return reply(accepted?200:409,{entries:fresh.entries,revision:fresh.revision,accepted:accepted?event.requestId:undefined})
      }
      return reply(200,{revision:revision+1,entries:updated,accepted:event.requestId})
    }catch{return reply(503,{error:'unavailable'})}
  }
}
