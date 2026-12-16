// Stage the three Edge Function sources outside the published tree.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
const output=resolve('.git','sh500-edge')
mkdirSync(output,{recursive:true})
const read=path=>readFileSync(path,'utf8')
writeFileSync(resolve(output,'index.js'),read('sync/edge.mjs'))
writeFileSync(resolve(output,'endpoint.mjs'),read('sync/endpoint.mjs'))
writeFileSync(resolve(output,'model.mjs'),read('showroom.js')+'\nexport default showroom\n')
console.log(output)
