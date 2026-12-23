import {install} from './issue.mjs'
import http from 'node:http'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'

const db=new DatabaseSync(process.env.DB||'/data/accounts.sqlite')
db.exec('CREATE TABLE IF NOT EXISTS vault(id TEXT PRIMARY KEY, version INTEGER, data TEXT)')
const gateway=install(db)
const pages=new Map(['index.html','qr.js','vault.js'].map(file=>['/'+file,readFileSync(file)]))
const counters=new Map()
setInterval(()=>counters.clear(),60000).unref()
http.createServer(async(req,res)=>{
 const end=(status,data='')=>{res.writeHead(status);res.end(data)}
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',"frame-ancestors 'self' https://web.telegram.org https://*.telegram.org")
 const path=new URL('https://localhost'+req.url).pathname.replace(/^\/unlimited\//,'/')
 if(req.method==='GET' && (path==='/'||pages.has(path))){
  res.setHeader('Content-Type',path.endsWith('.js')?'text/javascript':'text/html; charset=utf-8')
  return end(200,pages.get(path==='/'?'/index.html':path))
 }

 const ip=req.headers['x-real-ip']||req.socket.remoteAddress
 const hits=(counters.get(ip)||0)+1
 counters.set(ip,hits)
 if(hits>120)return end(429)
 if(path!=='/vault'||req.method!=='POST'){
  try{return await gateway(req,res,path,end)}catch{return end(500)}
 }
 if(req.headers['content-type']!=='application/json'||!Number(req.headers['content-length'])||Number(req.headers['content-length'])>50000)return end(400)
 try{
  let body=''
  for await(const chunk of req){body+=chunk;if(body.length>50000)return end(413)}
  const {token,op,data,version}=JSON.parse(body)
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return end(400)
  const id=createHash('sha256').update(token).digest('hex')
  const row=db.prepare('SELECT version,data FROM vault WHERE id=?').get(id)
  if(op==='read')return row?end(200,JSON.stringify(row)):end(404)
  if(version!==(row?.version??0))return end(409)
  if(op==='delete'&&row){db.prepare('DELETE FROM vault WHERE id=?').run(id);return end(204)}
  if(op!=='save'||typeof data!=='string'||!/^[A-Za-z0-9+/=]{40,48000}$/.test(data))return end(400)
  if(!row&&db.prepare('SELECT count(*) AS n FROM vault').get().n>=10000)return end(503)
  db.prepare('INSERT OR REPLACE INTO vault VALUES(?,?,?)').run(id,version+1,data)
  end(204)
 }catch{end(400)}
}).listen(8080,'0.0.0.0')
