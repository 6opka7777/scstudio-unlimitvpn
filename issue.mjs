import {randomBytes,createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {dirname,join} from 'node:path'

const source=/^https:\/\/unlimited1\.scstudio\.tech\/s\/[A-Za-z0-9_-]{43}$/
const hash=v=>createHash('sha256').update(v).digest('hex')
const file=process.env.GRANTS||join(dirname(process.env.DB||'/data/accounts.sqlite'),'grants.json')
const publicOrigin=process.env.APP_URL||'https://unlimited.scstudio.tech/'
function grants(){
 try{return JSON.parse(readFileSync(file,'utf8'))}
 catch{return {}}
}
export function install(db){
 db.exec('CREATE TABLE IF NOT EXISTS subscriptions(id TEXT PRIMARY KEY, owner TEXT, slot INTEGER, binding TEXT, UNIQUE(owner,slot))')
 return async function gateway(req,res,path,end){
  if(path==='/issue' && req.method==='POST'){
   if(req.headers['content-type']!=='application/json')return end(415)
   let raw=''
   for await(const part of req){raw+=part;if(raw.length>256)return end(413)}
   let params
   try{params=JSON.parse(raw)}catch{return end(400)}
   const {owner,slot}=params||{}
   if(typeof owner!=='string'||!/^[0-9a-f]{64}$/.test(owner)||!Number.isInteger(slot)||slot<0||slot>9)return end(400)
   const list=grants()[owner]
   if(!Array.isArray(list)||!source.test(list[slot]))return end(403)
   const binding=hash(list[slot])
   const prev=db.prepare('SELECT id,binding FROM subscriptions WHERE owner=? AND slot=?').get(owner,slot)
   const id=prev?.binding===binding?prev.id:randomBytes(32).toString('base64url')
   if(id!==prev?.id)db.prepare('INSERT OR REPLACE INTO subscriptions VALUES(?,?,?,?)').run(id,owner,slot,binding)
   res.setHeader('Content-Type','application/json')
   return end(200,JSON.stringify({url:new URL('h/'+id,publicOrigin).href,count:list.length}))
  }
  if(!/^\/h\/[A-Za-z0-9_-]{43}$/.test(path)||!['GET','HEAD'].includes(req.method))return end(404)
  const row=db.prepare('SELECT * FROM subscriptions WHERE id=?').get(path.slice(3))
  const url=row&&grants()[row.owner]?.[row.slot]
  if(typeof url!=='string'||!source.test(url)||hash(url)!==row.binding)return end(404)
  try{
   const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(18000)})
   if(!r.ok)return end(r.status===404?404:502)
   const raw=await r.text()
   if(!raw||raw.length>1000000||!/^[a-z0-9+/=\r\n]+$/i.test(raw))return end(502)
   const rows=Buffer.from(raw,'base64').toString('utf8').trim().split(/\r?\n/)
   if(!rows.every(link=>/^ss:\/\/[a-zA-Z0-9_=-]+@unlimited1\.scstudio\.tech:244[0-9]{2}#.+$/.test(link)||/^ss:\/\/[a-zA-Z0-9_=-]+@unlimited1\.scstudio\.tech:245[0-3][0-9]#.+$/.test(link)))return end(502)
   res.setHeader('Content-Type','text/plain; charset=utf-8')
   res.setHeader('Profile-Title','SCStudio UnlimitVPN')
   res.setHeader('Profile-Update-Interval','6')
   return end(200,raw)
  }catch{return end(502)}
 }
}
