import {endpoint} from './endpoint.mjs'
import model from './model.mjs'

const url=Deno.env.get('SUPABASE_URL')+'/rest/v1/maktabi_sh500_journals'
const secret=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
if(!secret)throw Error('Missing server credentials')
const headers={apikey:secret,'Content-Type':'application/json'}
if(!secret.startsWith('sb_secret_'))headers.Authorization='Bearer '+secret

const store={
  async get(id){
    const r=await fetch(url+'?id=eq.'+id+'&select=revision,entries',{headers})
    if(!r.ok)throw Error('read')
    return (await r.json())[0]
  },
  async replace(id,revision,entries){
    const r=await fetch(url+'?id=eq.'+id+'&revision=eq.'+revision+'&select=revision',{
      method:'PATCH',headers:{...headers,Prefer:'return=representation'},
      body:JSON.stringify({entries,revision:revision+1})
    })
    if(!r.ok)throw Error('write')
    return (await r.json()).length===1
  }
}
Deno.serve(endpoint(model,store,'https://adnanfaroukh000-debug.github.io'))
