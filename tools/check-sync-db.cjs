const fs=require('node:fs')
const assert=require('node:assert/strict')
const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite')
;(async()=>{
 const db=new PGlite()
 try{
  await db.exec('create role anon;create role authenticated;create role service_role bypassrls;grant usage on schema public to anon,authenticated,service_role;')
  await db.exec(fs.readFileSync('supabase/migrations/20261216053558_sh500_sync_journals.sql','utf8'))
  const table='public.maktabi_sh500_journals'
  await db.exec("insert into "+table+"(id) values(repeat('a',64)),(repeat('b',64))")
  const patch="update "+table+" set revision=1,entries='[{}]' where id=repeat('a',64) and revision=0 returning revision"
  for(const role of ['anon','authenticated']){
    await db.exec('set role '+role)
    await assert.rejects(db.query('select entries from '+table),/permission denied/)
    await assert.rejects(db.query(patch),/permission denied/)
    await db.exec('reset role')
  }
  await db.exec('set role service_role')
  assert.equal((await db.query(patch)).rows.length,1)
  assert.equal((await db.query(patch)).rows.length,0)
  await assert.rejects(db.query('delete from '+table),/permission denied/)
  await assert.rejects(db.query('update '+table+' set revision=4'),/check constraint/)
  assert.deepEqual((await db.query('select revision from '+table+' order by id')).rows.map(r=>r.revision),[1,0])
  console.log('Embedded PostgreSQL: migration, privileges, version checks and isolation passed')
 }finally{await db.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
