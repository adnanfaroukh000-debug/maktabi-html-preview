import './build-sync.mjs'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {createHash,randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const {PGlite}=createRequire(import.meta.url)(process.env.PGLITE_MODULE||'@electric-sql/pglite')
const db=new PGlite()
const code=randomBytes(32).toString('hex')
let handler
try{
 await db.exec('create role anon;create role authenticated;create role service_role bypassrls;grant usage on schema public to service_role;')
 await db.exec(readFileSync('supabase/migrations/20261216053558_sh500_sync_journals.sql','utf8'))
 await db.query('insert into maktabi_sh500_journals(id) values ($1)',[createHash('sha256').update(code).digest('hex')])
 await db.exec('set role service_role')
 // Simulate the REST gateway only. The SQL, permissions, handler and journal model run locally.
 globalThis.Deno={env:{get:key=>({SUPABASE_URL:'https://test.invalid',SUPABASE_SECRET_KEYS:'{"default":"sb_secret_fixture"}'})[key]},serve:fn=>handler=fn}
 globalThis.fetch=async(url,options)=>{
   const u=new URL(url)
   assert.equal(u.pathname,'/rest/v1/maktabi_sh500_journals')
   assert.equal(options.headers.apikey,'sb_secret_fixture')
   const id=u.searchParams.get('id').slice(3)
   if(options.method==='PATCH'){
     const body=JSON.parse(options.body)
     const result=await db.query('update maktabi_sh500_journals set entries=$1,revision=$2 where id=$3 and revision=$4 returning revision',[JSON.stringify(body.entries),body.revision,id,u.searchParams.get('revision').slice(3)])
     return Response.json(result.rows)
   }
   return Response.json((await db.query('select entries,revision from maktabi_sh500_journals where id=$1',[id])).rows)
 }
 await import(pathToFileURL(resolve('.git/sh500-edge/index.js')).href)
 const event=(action,revision,extra={})=>handler(new Request('https://test.invalid',{method:'POST',headers:{Authorization:'Bearer '+code},body:JSON.stringify({op:'append',revision,requestId:crypto.randomUUID(),event:{id:'R01',job:'WO-03',action,...extra}})}))
 const large=new Request('https://test.invalid',{method:'POST',headers:{Authorization:'Bearer '+code},body:JSON.stringify({op:'read',revision:0,note:'ب'.repeat(4200)})})
 assert.equal((await handler(large)).status,400)
 assert.equal((await event('reserve',0)).status,200)
 assert.equal((await event('issue',0)).status,409)
 assert.equal((await event('start',1)).status,422)
 assert.equal((await event('cut',1,{kerf:3,layout:'length',discard:[]})).status,200)
 for(const [index,action] of ['start','submit','reject','resubmit','approve','close'].entries()){
   const result=action==='reject'?'101':action==='approve'?'111':undefined
   assert.equal((await event(action,index+2,{result})).status,200,action)
 }
 assert.equal((await event('restore',8)).status,422)
 assert.equal((await db.query('select revision from maktabi_sh500_journals')).rows[0].revision,8)
 console.log('Edge adapter with local gateway substitute and embedded PostgreSQL passed')
}finally{await db.close()}
