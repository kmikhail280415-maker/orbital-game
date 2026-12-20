// Lans replaces users/<id>/d in full. Keep Alpine in its own branch.
const keys={
  life:'alpine.life.1',style:'alpine.appearance.v1',
  lap:'alpine.lap.v1',ghost:'alpine.ghost.v1'
}
const fields=Object.keys(keys)
const accountKey='orbita-acct'
const database='https://orbital-c41b8-default-rtdb.firebaseio.com'

function valid(field,entry){
  if(!Number.isSafeInteger(entry?.at)||typeof entry.value!=='string')return false
  try{
    const data=JSON.parse(entry.value)
    if(field==='life')return data&&typeof data==='object'&&!Array.isArray(data)
    if(field==='lap')return Array.isArray(data)&&data.length===6&&data.every((t,i)=>Number.isFinite(t)&&t>(data[i-1]||0))
    if(field==='ghost')return data?.time>0&&Array.isArray(data.frames)&&data.frames.length<=72006&&data.frames.every(Number.isSafeInteger)
    return Array.isArray(data)
  }catch{return false}
}

function preferRemote(field,local,remote){
  if(!valid(field,remote))return false
  if(!local)return true
  if(field==='lap'||field==='ghost'){
    const time=e=>field==='lap'?JSON.parse(e.value)[5]:JSON.parse(e.value).time
    if(time(remote)!==time(local))return time(remote)<time(local)
  }
  return remote.at>=local.at
}

export function profile(storage,request,notify=()=>{},refresh=()=>{}){
  const id=storage.getItem(accountKey)
  if(!/^(?:[a-f0-9]{2})+$/.test(id||''))return null
  const url=database+'/users/'+id+'/alpine.json'
  const prefix='alpine.profile.'+id+'.'
  const current=()=>storage.getItem(accountKey)===id
  const read=field=>JSON.parse(storage.getItem(prefix+field))
  const write=(field,data)=>storage.setItem(prefix+field,JSON.stringify(data))
  const pending=()=>fields.some(field=>read(field)?.pending)
  let connected=false,running,started=false

  // Claim old device-only saves once. Existing cloud saves take priority.
  for(const field of fields){
    const old=storage.getItem(keys[field])
    if(old===null)continue
    const entry={value:old,at:0,pending:true}
    if(!valid(field,entry))continue
    if(!read(field))write(field,entry)
    else storage.setItem(prefix+'guest.'+field,old)
    storage.removeItem(keys[field])
  }

  async function send(options={}){
    const controller=new AbortController()
    const timer=setTimeout(()=>controller.abort(),4500)
    try{
      const res=await request(url,{cache:'no-store',signal:controller.signal,...options})
      if(!res.ok)throw Error('Lans sync')
      return await res.json()
    }finally{clearTimeout(timer)}
  }
  async function sync(){
    try{
      if(!current())return false
      if(!connected){
        const remote=await send()
        if(!current())return false
        let changed=false
        for(const field of fields){
          const local=read(field),other=remote?.[field]
          if(preferRemote(field,local,other)){
            if(local?.value!==other.value){
              changed=true
              if(local?.pending)storage.setItem(prefix+'backup.'+field,local.value)
            }
            write(field,{value:other.value,at:other.at})
          }else if(local&&!local.pending&&local.value!==other?.value){
            write(field,{...local,pending:true})
          }
        }
        connected=true
        if(started&&changed)refresh()
      }
      while(current()&&pending()){
        const patch={}
        for(const field of fields){
          const entry=read(field)
          if(entry?.pending)patch[field]={value:entry.value,at:entry.at||Date.now()}
        }
        const body=JSON.stringify(patch)
        await send({method:'PATCH',body,keepalive:body.length<28000})
        for(const [field,sent] of Object.entries(patch)){
          const now=read(field)
          if((now?.at===0||now?.at===sent.at)&&now.value===sent.value)write(field,sent)
        }
      }
      notify('Синхронизировано')
      return true
    }catch{
      connected=false
      notify('Нет связи с облаком')
      return false
    }finally{started=true}
  }
  function flush(){
    if(!running)running=sync().finally(()=>{running=null})
    return running
  }
  return {
    flush,current,
    needsSync:()=>!connected||pending(),
    getItem(key){
      return read(fields.find(f=>keys[f]===key))?.value??null
    },
    setItem(key,value){
      if(!current())return
      const field=fields.find(f=>keys[f]===key)
      if(!field)throw Error('Unknown Alpine key')
      const old=read(field)
      if(old?.value===value)return
      // A fresh offline installation must not erase an unseen garage.
      const at=!connected&&(!old||old.at===0)?0:Math.max(Date.now(),(old?.at||0)+1)
      write(field,{value,at,pending:true})
      notify('Сохраняю…')
      queueMicrotask(flush)
    }
  }
}

let active
export const progress={
  getItem(key){return (active??localStorage).getItem(key)},
  setItem(key,value){return (active??localStorage).setItem(key,value)}
}
export async function startProgress(){
  const reload=()=>location.reload()
  const status=text=>{
    window.alpineStatus=text
    const el=document.getElementById('alpineStatus')
    if(el)el.textContent='Alpine Run · '+text
  }
  try{
    const id=localStorage.getItem(accountKey)
    const check=()=>{if(localStorage.getItem(accountKey)!==id)reload()}
    window.addEventListener('storage',e=>{if(!e.key||e.key===accountKey)check()})
    window.addEventListener('pageshow',e=>{if(e.persisted)reload()})
    active=profile(localStorage,window.fetch.bind(window),status,reload)
    if(!active)return
    const retry=()=>{if(active.current()&&active.needsSync())active.flush()}
    window.addEventListener('online',retry)
    window.addEventListener('pagehide',retry)
    document.addEventListener('visibilitychange',retry)
    setInterval(retry,20000)
    await active.flush()
    return active
  }catch{status('Ошибка хранилища')}
}
