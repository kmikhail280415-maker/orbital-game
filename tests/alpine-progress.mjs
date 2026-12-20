import test from 'node:test'
import assert from 'node:assert/strict'
import {profile} from '../alpine/progress.js'
import {wallet} from '../alpine/city-life.js'

function device(id='aa'){
  const map=new Map([['orbita-acct',id]])
  return {getItem:key=>map.get(key)??null,setItem:(k,v)=>map.set(k,v),removeItem:key=>map.delete(key)}
}
function server(){
  const saves={}
  return async (url,{method,body})=>{
    const data=saves[url]??={}
    if(method==='PATCH')Object.assign(data,JSON.parse(body))
    return {ok:true,json:async()=>structuredClone(data)}
  }
}
const life='alpine.life.1',lap='alpine.lap.v1',style='alpine.appearance.v1'
test('legacy garage migrates once and stays with its owner across devices',async()=>{
  const db=server(),storage=device()
  storage.setItem(life,JSON.stringify({balance:3200,activeCar:2,owned:[0,2],finishes:{2:'#add123'},wings:{2:false},bag:{meal:3}}))
  const a=profile(storage,db)
  assert.ok(await a.flush())
  assert.equal(storage.getItem(life),null)
  const account=wallet(a)
  account.pay(500,'Яндекс Go')
  a.setItem(style,'[1,2,3,4,5]')
  await a.flush()
  storage.setItem('orbita-acct','bb')
  account.pay(2000,'Старая вкладка')
  const b=profile(storage,db)
  await b.flush()
  assert.equal(wallet(b).state.balance,0)
  const restored=profile(device(),db)
  await restored.flush()
  assert.deepEqual(wallet(restored).state,{...account.state,balance:3700,history:account.state.history.slice(1)})
  assert.equal(restored.getItem(style),'[1,2,3,4,5]')
})
test('failed upload is retried from disk without crediting twice',async()=>{
  const storage=device(),db=server()
  let online=true
  const p=profile(storage,(...args)=>online?db(...args):Promise.reject(Error()))
  await p.flush()
  online=false
  wallet(p).pay(400,'Такси')
  assert.equal(await p.flush(),false)
  const next=profile(storage,db)
  await next.flush()
  const remote=profile(device(),db)
  await remote.flush()
  assert.equal(wallet(remote).state.balance,400)
})
test('old guest balance cannot replace cloud money, faster lap wins',async()=>{
  const db=server(),a=profile(device(),db)
  await a.flush()
  wallet(a).pay(900,'Такси')
  a.setItem(lap,'[1,2,3,4,5,8]')
  await a.flush()
  const storage=device()
  storage.setItem(life,'{"balance":20000}')
  storage.setItem(lap,'[1,2,3,4,5,6]')
  const b=profile(storage,db)
  await b.flush()
  assert.equal(wallet(b).state.balance,900)
  const c=profile(device(),db)
  await c.flush()
  assert.equal(c.getItem(lap),'[1,2,3,4,5,6]')
})
test('invalid shop and history values are discarded',()=>{
  const storage=device()
  storage.setItem(life,JSON.stringify({bag:{meal:'<b>'},history:[{label:'<img>',amount:1}],balance:'<a>',delivery:'invalid'}))
  const state=wallet(storage).state
  assert.deepEqual([state.bag,state.history,state.balance,state.delivery],[{},[],0,null])
})
