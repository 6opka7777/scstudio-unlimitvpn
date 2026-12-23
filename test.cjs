const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'msedge'})
 try{
 const p=await b.newPage({viewport:{width:1220,height:830}})
 p.on('pageerror',console.error)
 await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
 await p.screenshot({path:'preview.png'})
 await p.fill('textarea','https://example.org/token?x=1&y=2')
 await p.click('#go')
 assert(await p.locator('img').evaluate(i=>i.naturalWidth>0))
 await p.click('#listTab')
 const data=['Лондон','Берлин','Берлин','東京'].map(x=>'vless://test@example.org#'+encodeURIComponent(x)).join('\n')
 for(const source of [data,Buffer.from(data).toString('base64'),JSON.stringify(['Лондон','Берлин','Берлин','東京'].map(remarks=>({remarks,outbounds:[{}]})))]){
 await p.fill('textarea',source)
 await p.click('#go')
 assert.deepEqual(await p.locator('li').allTextContents(),['Лондон','Берлин','Берлин','東京'])
 }
 await p.fill('textarea',data+'\ninvalid')
 await p.click('#go')
 assert.equal(await p.locator('li').count(),0)
 await p.setViewportSize({width:360,height:800})
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=360))
 console.log('OK')
 }finally{await b.close()}
})()

