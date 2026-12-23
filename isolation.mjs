import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
const url=new URL('vault',process.argv[2]||'http://localhost:8080/')
const a=randomBytes(32).toString('hex'), b=randomBytes(32).toString('hex')
async function request(token,op,status,version,data){
 const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,op,version,data})})
 assert.equal(response.status,status)
 if(status===200)return response.json()
}
const first=randomBytes(64).toString('base64'),second=randomBytes(64).toString('base64')
await request(a,'read',404)
await request(a,'save',204,0,first)
try{
 await request(b,'read',404)
 await request(b,'save',204,0,second)
 assert.deepEqual(await request(a,'read',200),{version:1,data:first})
 assert.deepEqual(await request(b,'read',200),{version:1,data:second})
 await request(a,'save',409,0,second)
 await request(b,'delete',409,0)
 await request('bad','read',400)
 await request(b,'save',400,1,'https://example.org')
}finally{
 await request(a,'delete',204,1)
 await request(b,'delete',204,1)
}
await request(a,'read',404)
await request(b,'read',404)
console.log('Isolation, validation, stale writes and deletion OK')
