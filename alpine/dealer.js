import * as T from './engine.js'
import {fleet,finish,selectedCar,selectCar} from './fleet.js'
import {automobile} from './coachwork.js'
import {CITY} from './city-map.js'

const $=id=>document.getElementById(id)
export const showroom=CITY.destinations.at(-1)
export const atDealer=(x,z)=>Math.hypot(x-showroom.x,z-showroom.z)<6.5
const cash=value=>value.toLocaleString('ru-RU')+' ₸'

export function storefront(scene,makeTexture){
  const sign=makeTexture(1024,160,g=>{
    g.fillStyle='#0b1420';g.fillRect(0,0,1024,160)
    g.fillStyle='#72ffdc';g.fillRect(0,151,1024,7)
    g.font='bold italic 87px Arial';g.textAlign='center'
    g.fillText('ORBIT',231,111);g.fillStyle='white';g.fillText('MOTORS',656,111)
  })
  const board=new T.Mesh(new T.PlaneGeometry(11,1.72),new T.MeshBasicMaterial({map:sign}))
  board.rotation.y=-Math.PI/2;board.position.set(10.16,4.4,10);scene.add(board)
  const paint=new T.MeshBasicMaterial({color:0x65f8df})
  const dash=new T.BoxGeometry(.64,.015,.127)
  for(let i=0;i<26;i++){
    const a=Math.PI*i/13,t=new T.Mesh(dash,paint)
    t.position.set(showroom.x+3.2*Math.sin(a),.044,showroom.z+3.2*Math.cos(a))
    t.rotation.y=a;scene.add(t)
  }
}

export function dealership({account,car,ferrari,body,show,refresh,canVisit,navigate}){
  const {state}=account
  const cache=new Map()
  let spec,model,confirming=false,filter='Все'
  const panel=$('dealer')
  function display(option){
    if(model)model.root.removeFromParent()
    spec=option
    ferrari.visible=option.seats===2
    if(!ferrari.visible&&!cache.has(option.id))cache.set(option.id,automobile(option))
    model=cache.get(option.id)
    if(model){
      car.add(model.root)
      model.aero.visible=state.wings?.[spec.id]??model.aero.visible
    }
    paint(finish(state,spec))
    $('vehicleName').textContent=spec.name
  }
  function paint(color){
    const material=model?.coat||body.material
    material.color.set(color)
  }
  function owned(id){return id===0||state.owned?.includes(id)}
  function list(){
    return fleet.filter(v=>filter==='Все'||(filter==='Мои'?owned(v.id):v.type===filter))
  }
  function browse(option){
    confirming=false;display(option)
    const items=list()
    $('series').textContent=option.type+'  ·  '+(items.indexOf(spec)+1)+' / '+items.length
    $('modelTitle').textContent=option.name
    $('credit').textContent=cash(state.balance)
    $('stats').innerHTML='<div><b>'+option.limit+'</b> км/ч</div><div><b>'+option.seats+'</b> места</div><div><b>'+option.length.toFixed(2)+'</b> м</div>'
    const mine=owned(spec.id),short=spec.price-state.balance
    $('price').textContent=mine?'В гараже':cash(option.price)
    const buy=$('buyCar')
    buy.disabled=!mine&&short>0
    buy.textContent=mine?'Выбрать и выехать':short>0?'Не хватает '+cash(short):'Купить'
    refresh()
  }
  function step(n){
    const items=list()
    browse(items[(items.indexOf(spec)+n+items.length)%items.length])
  }
  function close(){
    document.activeElement?.blur()
    display(selectedCar(state));panel.hidden=true
    document.body.classList.remove('shopping')
    show(false)
  }
  function visit(){
    if(!panel.hidden)return
    if(!canVisit()){navigate();return}
    filter='Все';$('carType').value=filter
    panel.hidden=false;document.body.classList.add('shopping')
    show(true);browse(spec)
  }
  for(const value of ['Все','Мои',...new Set(fleet.map(v=>v.type))]){
    $('carType').add(new Option(value,value))
  }
  $('carType').onchange=e=>{filter=e.target.value;browse(list()[0])}
  $('prevCar').onclick=()=>step(-1)
  $('nextCar').onclick=()=>step(1)
  $('exitDealer').onclick=close
  $('visitDealer').onclick=()=>{visit();$('visitDealer').blur()}
  $('buyCar').onclick=()=>{
    if(!owned(spec.id)&&!confirming){
      confirming=true;$('buyCar').textContent='Подтвердить · '+cash(spec.price);return
    }
    if(selectCar(account,spec.id))close()
  }
  display(selectedCar(state))
  // Loan cars never enter the owned list or change the saved selection.
  function loan(id){display(id?fleet[id]:selectedCar(state))}
  return {loan,get spec(){return spec},get model(){return model},get open(){return !panel.hidden},paint,visit,close,step}
}
