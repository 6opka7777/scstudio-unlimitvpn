const base='https://api.telegram.org/bot'+process.env.BOT_TOKEN+'/'
const url=process.env.APP_URL
if(!process.env.BOT_TOKEN||!url?.startsWith('https://'))throw Error('Missing bot settings')
async function call(method,body={}){
 const response=await fetch(base+method,{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(40000)})
 const result=await response.json()
 if(!result.ok)throw Error(String(response.status))
 return result.result
}
const button={text:'Получить ссылку',web_app:{url}}
let offset=0,ready=false
while(true){
 try{
  if(!ready){
   if((await call('getWebhookInfo')).url)throw Error('Webhook already set')
   await call('setChatMenuButton',{menu_button:{type:'web_app',...button}})
   await call('setMyCommands',{commands:[{command:'start',description:'Открыть UnlimitVPN'},{command:'help',description:'Как перенести подписку в Happ'}]})
   ready=true
   console.log('Bot ready')
  }
  for(const update of await call('getUpdates',{offset,timeout:25,allowed_updates:['message']})){
   offset=update.update_id+1
   const m=update.message
   if(m?.chat.type!=='private'||!m.text?.startsWith('/'))continue
   const text=m.text.startsWith('/help')?'Откройте кабинет, вставьте исходную HTTPS-ссылку, нажмите «Получить ссылку для Happ», выберите выделенное устройство, скопируйте результат и добавьте в Happ через «+» → «Из буфера обмена». Список и лимиты определяет провайдер.':'SCStudio UnlimitVPN · Бесплатный кабинет подписок Happ. Получите ссылку для выделенного профиля SCStudio в мини-приложении. Не отправляйте ключи и коды доступа в чат.'
   await call('sendMessage',{chat_id:m.chat.id,text,reply_markup:{inline_keyboard:[[button],[{text:'Открыть в браузере',url}]]}})
  }
 }catch{console.log('Retrying Telegram API');await new Promise(r=>setTimeout(r,5000))}
}
