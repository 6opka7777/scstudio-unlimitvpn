import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const dir=mkdtempSync(join(tmpdir(),'sc-check-'))
process.env.GRANTS=join(dir,'grants.json')
const {install}=await import('./issue.mjs')
const owner='b'.repeat(64)
const db=new DatabaseSync(':memory:')
const handler=install(db)
async function request(path,slot=0){
 const req=Object.assign([JSON.stringify({owner,slot})],{method:path==='/issue'?'POST':'GET',headers:{'content-type':'application/json'}})
 return handler(req,{setHeader(){}},path,(status,body)=>({status,body}))
}
test('authorizations, slots, ordered feed, revocation',async t=>{
 const save=links=>writeFileSync(process.env.GRANTS,JSON.stringify({[owner]:links}))
 const base='https://unlimited1.scstudio.tech/s/'
 save(['https://example.org'])
 assert.equal((await request('/issue')).status,403)
 save([base+'A'.repeat(43),base+'B'.repeat(43)])
 const first=await request('/issue')
 assert.equal(first.status,200)
 assert.equal(first.body,(await request('/issue')).body)
 assert.notEqual(first.body,(await request('/issue',1)).body)
 assert.equal((await request('/issue',2)).status,403)
 const path=new URL(JSON.parse(first.body).url).pathname
 const data=Buffer.from(['London','Paris','London'].map(x=>'ss://demo@unlimited1.scstudio.tech:24431#'+x).join('\n')).toString('base64')
 t.mock.method(globalThis,'fetch',async()=>new Response(data))
 assert.equal((await request(path)).body,data)
 save([])
 assert.equal((await request(path)).status,404)
 db.close();rmSync(dir,{recursive:true})
})
