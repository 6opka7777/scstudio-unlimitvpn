{
const panel=$('panel'),code=$('code'),notice=$('notice')
let key,token,version,items=[]
const enc=new TextEncoder()
const b64=b=>btoa(String.fromCharCode(...b))
const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
function lock(){
 key=token=undefined;version=0;items=[];code.value='';$('label').value=''
 $('entries').replaceChildren();$('signin').hidden=false;$('account').hidden=true
 $('clear').click();notice.textContent=''
}
async function api(op,rows){
 const body={op,token,version}
 if(rows){
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(rows)))
  if(cipher.byteLength>35000)throw Error('Список слишком большой.')
  body.data=b64([...iv,...new Uint8Array(cipher)])
 }
 const response=await fetch('./vault',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(!response.ok)throw Error(({404:'Кабинет не найден.',409:'Данные изменились. Войдите заново.',429:'Подождите минуту.'})[response.status]||'Сервис недоступен.')
 if(op==='read'){
  const row=await response.json(),data=bytes(row.data)
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},key,data.slice(12))
  items=JSON.parse(new TextDecoder().decode(plain));version=row.version
 }else if(rows){items=rows;version++}
 render()
}
function render(){
 $('signin').hidden=true;$('account').hidden=false
 const entries=$('entries');entries.replaceChildren()
 items.forEach(({name,url},i)=>{
  const line=document.createElement('div');line.className='row'
  const open=document.createElement('button'),del=document.createElement('button')
  open.textContent=name;open.style.overflowWrap='anywhere';del.textContent='Удалить';del.style.width='100px'
  open.onclick=()=>{mode(false);input.value=url;$('go').click();input.scrollIntoView({block:'center'})}
  del.onclick=()=>{if(confirm('Удалить запись?'))run(()=>api('save',items.filter((_,n)=>n!==i)))}
  line.append(open,del);entries.append(line)
 })
}
async function run(fn){
 if(panel.inert)return
 panel.inert=true;notice.textContent=''
 try{await fn()}catch(e){notice.textContent=e.message}finally{panel.inert=false}
}
$('new').onclick=()=>{
 code.value=b64(crypto.getRandomValues(new Uint8Array(32)))
 code.type='text';code.select()
 notice.textContent='Сохраните этот код в менеджере паролей. Восстановить его нельзя. Затем нажмите «Создать кабинет».'
 $('register').hidden=false
}
code.oninput=()=>{$('register').hidden=true}
$('show').onclick=()=>code.type=code.type==='text'?'password':'text'
function login(create){
 run(async()=>{
  const raw=code.value.trim()
  if(!/^[a-zA-Z0-9+/]{43}=$/.test(raw))throw Error('Проверьте код доступа.')
  const secret=bytes(raw)
  key=await crypto.subtle.importKey('raw',secret,'AES-GCM',false,['encrypt','decrypt'])
  token=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',secret)),n=>n.toString(16).padStart(2,'0')).join('')
  version=0
  await (create?api('save',[]):api('read'))
  code.type='password';code.value='';$('register').hidden=true
 })
}
$('register').onclick=()=>login(true)
$('enter').onclick=()=>login(false)
$('logout').onclick=lock
$('erase').onclick=()=>{if(confirm('Удалить кабинет и все сохранённые ссылки?'))run(async()=>{await api('delete');lock()})}
$('save').onclick=()=>run(async()=>{
 const url=input.value.trim(),name=$('label').value.trim()
 if(list||!/^https:\/\/[^\s\\]+$/i.test(url)||!name)throw Error('Введите HTTPS-ссылку в поле подписки выше и название здесь.')
 new URL(url)
 await api('save',[...items,{name,url}])
 $('label').value='';$('clear').click();notice.textContent='Ссылка сохранена.'
})
if(location.protocol==='file:')panel.hidden=true
}
