import {fleet,selectedCar} from './fleet.js'
import {gamePointer} from './landscape.js'
import {goods,offer,express,transfer} from './city-life.js'

export function apps({phone,game}){
  const $=id=>document.getElementById(id)
  const {account}=game,s=account.state
  const screen=$('apps')
  let page='home',message=''
  let scroll
  screen.addEventListener("pointerdown",e=>{
    if(document.documentElement.classList.contains("landscape-game"))scroll={id:e.pointerId,y:gamePointer(e).y,top:screen.scrollTop}
  })
  screen.onpointermove=e=>{
    if(scroll?.id!==e.pointerId)return
    const dy=scroll.y-gamePointer(e).y
    if(Math.abs(dy)>6){screen.setPointerCapture(e.pointerId);screen.scrollTop=scroll.top+dy}
  }
  screen.onpointerup=screen.onpointercancel=()=>{scroll=null}
  const carIcon='<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 15l4-8h16l4 8v9H4zM4 15h24M8 19h3m10 0h3M7 24v3m18-3v3M3 12h2m22 0h2"/></svg>'
  const parcelIcon='<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 9l12-6 12 6v14l-12 6-12-6zM4 9l12 6 12-6M16 15v14M10 6l12 6v5"/></svg>'
  const money=n=>n.toLocaleString('ru-RU')+' ₸'
  const btn=(action,label,disabled=false)=>`<button data-do="${action}" ${disabled?'disabled':''}>${label}</button>`
  function render(){
    const trip=game.trip||offer(s.trips)
    document.querySelector('.phoneGlass').dataset.page=page
    let html=''
    if(page==='home'){
      html=btn('go','<b>Go</b>Яндекс Go')+btn('bank','<b>₸</b>Kaspi')+btn('bag','<b>▤</b>Инвентарь')+btn('express','<b>'+parcelIcon+'</b>Экспресс')+btn('transfer','<b>'+carIcon+'</b>Перегон')
    }else{
      html='<header>'+btn('home','‹')+({go:'Яндекс Go',bank:'Kaspi',express:'Экспресс',transfer:'Перегон',bag:'Инвентарь'})[page]+'</header>'
      if(page==='transfer'){
        const job=game.trip||transfer(s.transfers,selectedCar(s).id)
        if(!job.carId)html+='<p>Сначала завершите текущий заказ.</p>'+btn(job.parcel?'express':'go','К заказу')
        else{
          html+=`<article>${carIcon}<small>ПЕРЕГОН · № ${s.transfers+1}</small><strong>${money(job.fare)}</strong>
          <p>${fleet[job.carId].name}<br>${job.pickup.name} → ${job.drop.name}</p></article>`
          if(game.trip)html+='<p>'+game.task()+'</p>'+btn('resume','К маршруту')+btn('cancel','Отменить перегон')
          else html+=btn('takeCar','Принять заказ')+`<p>+${money(job.bonus)} без столкновений. У метки остановитесь для пересадки. На финише припаркуйтесь вдоль улицы в зелёной рамке. Личное авто вернётся автоматически.</p>`
        }
      }
      if(page==='go'&&trip.carId)html+='<p>Идёт перегон автомобиля.</p>'+btn('transfer','К перегону')
      else if(page==='go'&&trip.parcel)html+='<p>У вас активная доставка.</p>'+btn('express','К доставке')
      else if(page==='go'){
        html+=`<article><small>${game.trip?'ЗАКАЗ В РАБОТЕ':'● НОВЫЙ ЗАКАЗ'}</small><strong>${money(trip.fare)}</strong>
        <p>Откуда · ${trip.pickup.name}</p><p>Куда · ${trip.drop.name}</p></article>`
        if(!game.trip)html+=btn('accept','Принять заказ')+'<p>Поездка на вашей машине. Сядьте за руль и остановитесь у жёлтого круга.</p>'
        else html+=`<p>${game.task()}</p>`+btn('resume','К маршруту')+btn('cancel','Отменить заказ',trip.stage==='board')
      }
      if(page==='express'){
        const job=game.trip||express(s.parcels)
        if(job.carId)html+='<p>Идёт перегон автомобиля.</p>'+btn('transfer','К перегону')
        else if(game.trip&&!job.parcel)html+='<p>Сначала завершите поездку в Яндекс Go.</p>'+btn('go','К поездке')
        else{
          html+=`<article>${parcelIcon}<small>ЭКСПРЕСС · № ${s.parcels+1}</small><strong>${money(job.fare)}</strong>
          <p>${job.pickup.name} → ${job.drop.name}</p></article>`
          if(game.trip)html+='<p>'+game.task()+'</p>'+btn('resume','К маршруту')+btn('cancel','Отменить доставку')
          else html+=btn('dispatch','Взять посылку')+`<p>Бонус +${money(job.bonus)}, если успеете за ${job.remaining} с после загрузки. Останавливайтесь у жёлтых меток до подтверждения. При опоздании базовая оплата сохраняется.</p>`
        }
      }
      if(page==='bank'){
        html+=`<article><small>ИГРОВОЙ БАЛАНС</small><strong>${money(s.balance)}</strong></article>`
        if(s.delivery)html+='<p>В пути · '+goods[s.delivery].name+'</p>'
        html+='<h3>Магазин</h3>'
        for(const [id,item] of Object.entries(goods)){
          const owned=!item.energy&&s.bag[id]
          html+=btn('buy-'+id,'<span>'+item.icon+' '+item.name+'</span><em>'+(owned?'Есть':money(item.price))+'</em>',owned||!!s.delivery||s.balance<item.price)
        }
        if(!s.balance)html+='<p>Выполните заказ в Яндекс Go, чтобы заработать.</p>'
        if(s.history.length)html+='<h3>Операции</h3>'+s.history.map(e=>'<p>'+e.label+' · '+(e.amount>0?'+':'')+money(e.amount)+'</p>').join('')
      }
      if(page==='bag'){
        html+='<article><small>ЭНЕРГИЯ</small><strong>'+Math.round(s.energy)+'%</strong></article>'
        if(!Object.values(s.bag).some(Boolean))html+='<p>Здесь появятся вещи после доставки. Покупки доступны в Kaspi.</p>'
        for(const [id,item] of Object.entries(goods)){
          if(!s.bag[id])continue
          const action=item.energy?'Съесть ×'+s.bag[id]:item.outfit?'Надеть':s.weapon===id?'Убрать':'Взять'
          html+=btn('use-'+id,'<span>'+item.icon+' '+item.name+'</span><em>'+action+'</em>',item.energy&&s.energy>=100)
        }
        if(s.weapon)html+='<p>Стрельба пешком · ЛКМ или кнопка прицела. Обзор · ПКМ или свайп.</p>'
      }
      if(message)html='<div class="appNote">'+message+'</div>'+html
    }
    screen.innerHTML=html
  }
  function show(name){
    page=name;message='';render();screen.scrollTop=0
  }
  screen.onclick=e=>{
    const action=e.target.closest('[data-do]')?.dataset.do
    if(!action)return
    if(['home','go','bank','bag','express','transfer'].includes(action))return show(action)
    if(action==='resume')return phone.toggle()
    if(action==='takeCar'){game.order('transfer');phone.toggle();return}
    if(action==='dispatch'||action==='accept'||action==='cancel'){
      game.order(action==='dispatch'?'express':action==='accept');phone.toggle();return
    }
    const [op,id]=action.split('-')
    if(op==='buy'&&account.buy(id)){
      game.ship();message='Оплачено · Курьер в пути'
    }else if(op==='use'){
      account.use(id,game.wear)
      message=goods[id].energy?'Энергия восстановлена':goods[id].outfit?'Образ сохранён':s.weapon?'Оружие экипировано':'Оружие убрано'
    }
    render();screen.scrollTop=0
  }
  return show
}
