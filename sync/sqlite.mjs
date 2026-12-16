import {DatabaseSync} from 'node:sqlite'
import {createHash,randomBytes} from 'node:crypto'
import {endpoint} from './endpoint.mjs'
import model from '../showroom.js'
export function localStore(file,origin){
  const db=new DatabaseSync(file)
  db.exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS journals (id TEXT PRIMARY KEY, revision INTEGER NOT NULL, entries TEXT NOT NULL CHECK(json_array_length(entries)=revision)) STRICT')
  const get=db.prepare('SELECT revision,entries FROM journals WHERE id=?')
  const update=db.prepare('UPDATE journals SET revision=revision+1,entries=? WHERE id=? AND revision=?')
  const insert=db.prepare("INSERT INTO journals VALUES(?,0,'[]')")
  const repository={
    get(id){const row=get.get(id);return row&&{revision:row.revision,entries:JSON.parse(row.entries)}},
    replace(id,version,entries){return update.run(JSON.stringify(entries),id,version).changes===1}
  }
  return {
    pair(){const code=randomBytes(32).toString('hex');insert.run(createHash('sha256').update(code).digest('hex'));return code},
    handle:endpoint(model,repository,origin),
    close:()=>db.close()
  }
}
