import http from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import {localStore} from './sqlite.mjs'
import {pathToFileURL} from 'node:url'
import {resolve,extname} from 'node:path'

export async function start(file,port=0){
  const server=http.createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,origin)
      if(url.pathname==='/api/sh500'){
        const parts=[]
        let bytes=0
        for await(const chunk of req){
          bytes+=chunk.length
          if(bytes>8192){res.writeHead(413);res.end();return}
          parts.push(chunk)
        }
        const r=await db.handle(new Request(url,{method:req.method,headers:req.headers,body:req.method==='POST'?Buffer.concat(parts):undefined}))
        res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));return
      }
      const name=url.pathname.slice(1)||'ar/owner-dashboard.html'
      if(!/^(?:(?:ar|en)\/[\w-]+\.html|[\w-]+\.(?:css|js)|assets\/[\w.-]+)$/.test(name)||!existsSync(name)){
        res.writeHead(404);res.end();return
      }
      const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.woff2':'font/woff2'}
      res.writeHead(200,{'Content-Type':mime[extname(name)]||'application/octet-stream','Cache-Control':'no-store'})
      res.end(readFileSync(name))
    }catch{res.writeHead(500);res.end()}
  })
  await new Promise((ok,fail)=>server.once('error',fail).listen(port,'127.0.0.1',ok))
  const origin='http://127.0.0.1:'+server.address().port
  const db=localStore(file,origin)
  return {origin,pair:db.pair,close:()=>{server.close();server.closeAllConnections();db.close()}}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const file=process.argv[2]
  if(!file||resolve(file).startsWith(process.cwd()))throw Error('Choose a database path outside the published repository')
  const app=await start(file,8787)
  console.log(app.origin+'/ar/ledger-warehouse.html#sh500-stock')
  if(process.argv.includes('--pair'))console.log('Private pairing code (do not publish):',app.pair())
}
