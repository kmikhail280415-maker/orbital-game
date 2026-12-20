import {progress} from './progress.js'
import * as T from './engine.js'
import {onStreet,canDriveCity} from './city-map.js'
import {storageKey} from './appearance.js'
import {goods,traffic,advanceTraffic,overlap,nearCar,transfer,advanceTransfer,parkingHint,express,advanceExpress,offer,distance,wallet,wanted,routeStep,rayBox} from './city-life.js'
import {fleet,selectedCar} from './fleet.js'
import {automobile} from './coachwork.js'
import {citizen,handgun} from './city-actors.js'

const $=id=>document.getElementById(id)
const ground=p=>onStreet(p.x,p.z)?.01:.125
const smooth=T.MathUtils.smoothstep
const money=n=>n.toLocaleString('ru-RU')+' ₸'


export function cityWorld({scene,car,driver,camera,buildings,shotSound,loan}){
  const storage=progress
  const account=wallet(storage),state=account.state
  const world=traffic(),{cars,people}=world,law=wanted()
  const marker=new T.Group()
  scene.add(marker)
  const gold=new T.MeshBasicMaterial({color:0xffd33a,transparent:true,opacity:.88,side:T.DoubleSide})
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,m=new T.Mesh(new T.BoxGeometry(.64,.034,.125),gold)
    m.position.set(Math.sin(a)*3.9,.05,Math.cos(a)*3.9);m.rotation.y=a;marker.add(m)
  }
  const bay=new T.Group()
  const mint=new T.MeshBasicMaterial({color:0x54ffd4})
  for(const sign of [-1,1]){
    const side=new T.Mesh(new T.BoxGeometry(.115,.045,6.4),mint)
    side.position.set(sign*1.75,.06,0)
    const end=new T.Mesh(new T.BoxGeometry(3.6,.045,.115),mint)
    end.position.set(0,.06,sign*3.2)
    bay.add(side,end)
  }
  marker.add(bay)
  const pointer=new T.Mesh(new T.DodecahedronGeometry(.36),gold)
  pointer.scale.y=1.56;marker.add(pointer);marker.visible=false
  let player={x:2.78,z:76,yaw:0},walker=null,trip=null,courier=null,clock=0,expiry=0,revision=1
  let queued=false,shooting=false,cool=0,flash=0,ready=false,energyTimer=0
  const guns=[handgun(scene,false),handgun(scene,true)]
  const trace=new T.Mesh(new T.BoxGeometry(.018,.018,1),new T.MeshBasicMaterial({color:0xffd270}))
  scene.add(trace)
  for(const m of [...guns,trace])m.visible=false
  const cops=[]
  function notify(text,seconds=4){$('notice').textContent=text;expiry=clock+seconds}
  function wear(outfit){
    driver.appearance.apply([...driver.appearance.style.slice(0,2),...outfit])
    try{storage.setItem(storageKey,JSON.stringify(driver.appearance.style))}catch{}
  }
  function free(p,self){
    return !nearCar(p,player)&&!cars.some(c=>nearCar(p,c))&&
      !people.some(b=>b!==self&&b.hp>0&&distance(p,b)<.59)&&canDriveCity(p.x,p.z)
  }
  function spawn(pos,role,radius){
    for(let n=0;n<96;n++){
      const r=radius+Math.floor(n/16)*.85,a=n*2.4
      const p={x:pos.x+Math.cos(a)*r,z:pos.z+Math.sin(a)*r,hp:100,special:role,yaw:0}
      if(free(p)&&(!walker||distance(walker,p)>.7)){people.push(p);return p}
    }
  }
  function remove(p){
    if(!p)return
    const i=people.indexOf(p)
    if(i>=0)people.splice(i,1)
    if(p.actor){p.actor.mesh.removeFromParent();if(p.actor.dispose)p.actor.dispose();else p.actor.mesh.geometry.dispose()}
  }
  function travel(p,to,speed,dt){
    const d=distance(p,to)
    if(d<.05)return
    function step(q){
      const f=Math.min(1,speed*dt/(distance(p,q)||1))
      return {x:p.x+(q.x-p.x)*f,z:p.z+(q.z-p.z)*f}
    }
    if(p.detour&&distance(p,p.detour)<.12)p.detour=null
    let next=step(p.detour||to)
    if(!free(next,p)){
      if(clock<(p.retry||0))return
      p.retry=clock+.35
      p.detour=routeStep(p,to,q=>free(q,p))
      if(!p.detour)return
      next=step(p.detour)
      if(!free(next,p))return
    }
    if(walker&&distance(next,walker)<.65)return
    p.yaw=Math.atan2(next.x-p.x,p.z-next.z)
    Object.assign(p,next)
  }
  function order(accept){
    if(accept&&trip)return
    if(trip?.carId&&trip.stage!=='pickup')loan(null)
    if(trip)remove(trip.rider)
    trip=null
    if(accept==='transfer'){
      trip=transfer(state.transfers,selectedCar(state).id)
      notify('Перегон · Заберите '+fleet[trip.carId].name+' у метки')
    }else if(accept==='express'){
      trip=express(state.parcels)
      notify('Экспресс · Заберите посылку у жёлтой метки')
    }else if(accept){
      const job=offer(state.trips),rider=spawn({x:job.pickup.x+4.55,z:job.pickup.z},'rider',0)
      if(!rider){notify('Площадка занята. Попробуйте ещё раз');return}
      rider.look=state.trips+7
      trip={...job,rider,stage:'pickup',wait:0}
      notify('Яндекс Go · Заказ принят')
    }
    revision++
  }
  function ship(){
    if(!state.delivery||courier)return
    courier=spawn(walker||player,'delivery',12)
    if(courier)notify('Курьер в пути · Остановитесь рядом')
  }
  function target(){
    return trip?(trip.stage==='drive'?trip.drop:trip.pickup):courier
  }
  function task(){
    if(trip){
      if(trip.stage==='board')return 'Посадка пассажира…'
      const place=target(),d=Math.round(distance(player,place))
      if(walker)return 'Сядьте за руль · E'
      if(trip.carId){
        if(trip.stage==='pickup')return d>4?'За машиной · '+place.name+' · '+d+' м':
          Math.abs(player.speed)>.4?'Остановитесь для пересадки':'Получаем ключи…'
        if(d<=6)return parkingHint(trip,player)||'Передача ключей…'
        return place.name+' · '+d+' м · '+(trip.bonus?'Бонус +1 200 ₸':'Без бонуса')
      }
      if(trip.parcel){
        const pickup=trip.stage==='pickup'
        const bonus=trip.remaining>0?' · +800 ₸ · '+Math.ceil(trip.remaining)+' с':' · Без бонуса'
        if(d<=4)return Math.abs(player.speed)>.4?'Остановитесь':pickup?'Загрузка…':'Передача посылки…'
        return (pickup?'Забрать':'Доставить')+' · '+place.name+' · '+d+' м'+(pickup?'':bonus)
      }
      if(d<=4)return Math.abs(player.speed)>.4?'Остановитесь':trip.stage==='drive'?'Высадка…':'Ждите пассажира'
      return (trip.stage==='drive'?'Высадка':'Подача')+' · '+place.name+' · '+d+' м'
    }
    if(courier)return 'Курьер · '+Math.ceil(distance(courier,walker||player))+' м'
    return ''
  }
  function impact(speed){
    if(trip?.carId&&trip.stage==='drive'&&trip.bonus&&Math.abs(speed)>1){
      trip.bonus=0
      notify('Удар · Бонус за аккуратность потерян')
    }
  }
  function ride(dt){
    if(!trip)return
    if(trip.carId){
      const stage=trip.stage
      const pay=advanceTransfer(trip,dt,player,!walker&&!player.boarding)
      if(pay){
        state.transfers++;account.pay(pay,'Перегон')
        order(false);notify('Kaspi · +'+money(pay)+' за перегон',6)
      }else if(stage!==trip.stage){
        loan(trip.carId);revision++
        notify(fleet[trip.carId].name+' · Припаркуйтесь в зелёной рамке')
      }
      return
    }
    const r=trip.rider
    const stopped=!walker&&Math.abs(player.speed)<.4&&distance(player,target())<4.1
    if(trip.parcel){
      const stage=trip.stage
      const pay=advanceExpress(trip,dt,stopped)
      if(pay){
        state.parcels++;account.pay(pay,'Экспресс')
        order(false);notify('Kaspi · +'+money(pay)+' за доставку',5)
      }else if(stage!==trip.stage){
        revision++;notify('Посылка загружена · '+trip.drop.name)
      }
      return
    }
    if(trip.stage==='drive'){
      trip.wait=stopped?trip.wait+dt:0
      if(trip.wait<.85)return
      const fare=trip.fare
      state.trips++;account.pay(fare,'Яндекс Go')
      const exit=spawn(player,'leaving',2.9)
      if(exit){exit.look=trip.rider.look;exit.until=clock+5;exit.to={x:player.x+5,z:player.z-3}}
      order(false);notify('Kaspi · +'+money(fare)+' за поездку',6)
      return
    }
    if(trip.stage==='pickup'&&!stopped&&distance(r,trip.pickup)>5){
      travel(r,{x:trip.pickup.x+4.55,z:trip.pickup.z},1.45,dt)
    }
    if(!stopped&&trip.stage!=='board'){trip.wait=0;return}
    const c=Math.cos(player.yaw),s=Math.sin(player.yaw)
    const side=(r.x-player.x)*c+(r.z-player.z)*s<0?-1:1
    const coupe=selectedCar(state).seats===2,seatZ=coupe?.075:.88
    const door={x:player.x+1.49*side*c-seatZ*s,z:player.z+1.49*side*s+seatZ*c}
    if(trip.stage==='pickup'){
      trip.wait+=dt
      if(trip.wait<.65)return
      if(distance(r,door)>.38){travel(r,door,1.9,dt);return}
      trip.stage='board';trip.side=side;trip.wait=0
      trip.from={x:r.x,z:r.z}
    }
    if(trip.stage==='board'){
      const t=Math.min(1,trip.wait+=dt),u=smooth(t,.08,.96)
      const seatX=.37*(coupe?1:trip.side)
      r.x=trip.from.x+(player.x+seatX*c-seatZ*s-trip.from.x)*u
      r.z=trip.from.z+(player.z+seatX*s+seatZ*c-trip.from.z)*u
      r.yaw=player.yaw;r.seated=u;r.height=.09*Math.sin(Math.PI*t)-.31*smooth(t,0,.55)
      if(t===1){
        trip.stage='drive';trip.wait=0;revision++
        people.splice(people.indexOf(r),1)
        const m=r.actor.mesh
        car.add(m);m.position.set(seatX,-.31,seatZ);m.scale.setScalar(.856);m.rotation.y=0
        r.actor.animate(0,1)
        notify('Пассажир в машине · '+trip.drop.name)
      }
    }
  }
  function delivery(dt){
    if(!courier){if(state.delivery)ship();return}
    // If the player has driven to a different neighbourhood, bring the
    // courier back into range from outside the immediate field of view.
    if(distance(courier,walker||player)>52){
      const next=spawn(walker||player,'delivery',28)
      if(next){remove(courier);courier=next}
    }
    const to=walker||player
    const close=walker?distance(courier,to)<1.32:nearCar(courier,player,1.04)
    if(close&&(walker||Math.abs(player.speed)<.55)){
      notify('Получено · '+account.deliver()+' · Инвентарь I',5)
      remove(courier);courier=null;revision++
    }else if(!close)travel(courier,to,2.85,dt)
  }
  function blockedCar(p){
    return cars.some(c=>overlap(p,c))||people.some(b=>b.hp>0&&nearCar(b,p))
  }
  function blockedFoot(x,z){
    const p={x,z}
    return cars.some(c=>nearCar(p,c))||people.some(b=>b.hp>0&&distance(p,b)<.64)
  }
  function barrier(origin,dir){
    let limit=95
    for(const b of buildings)limit=Math.min(limit,rayBox(origin,dir,b,b.w/2,b.d/2,b.h))
    return limit
  }
  function police(dt){
    if(!law.scene)return
    const target=walker||player
    let seen=false,caught=false
    for(const cop of cops){
      if(cop.hp<=0)continue
      const d=distance(cop,target)||.01
      const sight=d<24&&barrier({...cop,y:1.5},{x:(target.x-cop.x)/d,z:(target.z-cop.z)/d,y:0})>d
      if(sight){
        seen=true;travel(cop,target,3.5,dt)
        if(walker?d<1.2:nearCar(cop,player,.77)&&Math.abs(player.speed)<1)caught=true
      }else{
        if(!cop.goal||distance(cop,cop.goal)<1||clock>cop.next){
          cop.next=clock+4
          cop.goal={x:law.scene.x+Math.sin(clock+cop.x)*6,z:law.scene.z+Math.cos(clock+cop.z)*6}
        }
        travel(cop,cop.goal,2.8,dt)
      }
    }
    const result=law.tick(dt,seen,caught)
    $('search').textContent=seen?'★ Полиция · Вас видят':'★ Поиск · '+Math.ceil(law.left)+' с'
    if(result){
      if(caught){account.pay(-Math.min(900,state.balance),'Штраф');state.weapon=null;account.save()}
      notify(caught?'Задержание · Штраф до 900 ₸':'Вы ушли от полиции')
      cops.splice(0).forEach(remove);$('search').textContent='';revision++
    }
  }
  function hit(p){
    if(p.path){p.down=clock;notify('Машина остановлена',2);return}
    p.down=clock
    if(p===trip?.rider){order(false);notify('Заказ отменён')}
    if(p===courier){remove(courier);courier=null}
    if(!law.kill(p)){notify('Погибших · '+law.deaths,2);return}
    notify('Розыск · Покиньте район',3)
    cops.splice(0).forEach(remove)
    for(let i=0;i<3;i++){
      const cop=spawn(p,'police',13+i*2)
      if(cop)cops.push(cop)
    }
    revision++
  }
  const muzzle=new T.Vector3(),dir=new T.Vector3(),aim=new T.Vector3()
  const bones=['RightArm','RightForeArm','RightHand','RightHandMiddle1'].map(name=>driver.body.getObjectByName('mixamorig'+name))
  function pointGun(view){
    const arm=bones[0]
    driver.body.rotation.y=Math.PI-view
    const rotation=arm.quaternion.clone(),parent=rotation.clone(),direction=new T.Vector3()
    for(let i=0;i<3;i++){
      const b=bones[i]
      b.getWorldPosition(muzzle)
      bones[i+1].getWorldPosition(direction).sub(muzzle).normalize()
      b.parent.getWorldQuaternion(parent).invert()
      rotation.setFromUnitVectors(direction.applyQuaternion(parent),dir.clone().applyQuaternion(parent))
      b.quaternion.premultiply(rotation)
    }
    bones[2].getWorldPosition(muzzle)
    muzzle.addScaledVector(dir,.09);muzzle.y+=.075
    const gun=guns[state.weapon==='smg'?1:0]
    gun.position.copy(muzzle);gun.quaternion.copy(camera.quaternion);gun.visible=true
  }
  function fire(){
    const item=goods[state.weapon]
    cool=item.delay;shotSound()
    let victim=null,limit=Math.min(barrier(camera.position,dir),rayBox(camera.position,dir,player,1,2.26,1.26))
    for(const list of [cars,people])for(const p of list){
      if(p.hp<=0&&!p.path)continue
      const d=p.path?rayBox(camera.position,dir,p,1,2.25,1.45):rayBox(camera.position,dir,p,.34,.34,1.94)
      if(d<limit){limit=d;victim=p}
    }
    if(victim&&victim.hp>0){
      victim.hp-=item.damage
      if(victim.hp<=0)hit(victim)
      else if(victim.path)notify('Машина · '+Math.ceil(victim.hp/1.7)+'%',1)
      else if(!victim.special){victim.pace=3.4;victim.dir*=-1}
    }
    aim.copy(camera.position).addScaledVector(dir,limit)
    trace.position.lerpVectors(muzzle,aim,.5);trace.scale.z=muzzle.distanceTo(aim)
    trace.lookAt(aim);trace.visible=true;flash=.075
    $('reticle').style.borderColor=victim?'#ff5847':'#ffdd83'
  }
  function controls(dt,view){
    cool-=dt;flash-=dt
    if(flash<=0){trace.visible=false;$('reticle').style.borderColor=''}
    for(const gun of guns)gun.visible=false
    $('reticle').hidden=$('fire').hidden=!ready
    if(!ready){queued=shooting=false;return}
    camera.getWorldDirection(dir)
    pointGun(view)
    if((shooting||queued)&&cool<=0){
      queued=false
      fire()
      if(state.weapon!=='smg')shooting=false
    }
  }
  const templates=new Map()
  function trafficModel(p,i){
    const id=i%(fleet.length-1)
    if(!templates.has(id))templates.set(id,automobile(fleet[id],true))
    const source=templates.get(id)
    p.model=source.root.clone()
    p.body=p.model.children[source.root.children.indexOf(source.body)]
    p.tires=p.model.children.filter(o=>o.name==='axle')
    p.radius=p.tires[0].position.y
    p.spin=0
    scene.add(p.model)
  }
  function models(dt){
    const focus=walker||player
    cars.forEach((p,i)=>{
      const visible=distance(focus,p)<110
      if(!p.model&&visible)trafficModel(p,i)
      if(!p.model)return
      p.model.visible=visible
      if(visible){
        const shift=Math.hypot(p.x-p.model.position.x,p.z-p.model.position.z)
        const turn=T.MathUtils.clamp((-p.yaw-p.model.rotation.y)*2,-.38,.38)
        p.spin-=shift/p.radius
        for(const tire of p.tires){
          const side=Math.sign(tire.position.x)
          tire.rotation.set(side*p.spin,(side<0?Math.PI:0)+(tire.position.z<0?turn:0),0,'YXZ')
        }
        p.model.position.set(p.x,.01,p.z);p.model.rotation.y=-p.yaw
        if(p.hp<=0&&!p.damaged){
          p.damaged=true
          const dark= p.body.material.clone()
          dark.color.set(0x474748);p.body.material=dark
        }
      }
    })
    for(const [i,p] of people.entries()){
      const visible=distance(focus,p)<62||p===trip?.rider
      if(!p.actor&&visible){
        const look=p.look??i
        p.actor=!p.special&&look%3===1?driver.pedestrian(scene,look):citizen(scene,look,p.special)
      }
      if(!p.actor)continue
      const {mesh,animate}=p.actor
      mesh.visible=visible
      if(!visible)continue
      const step=Math.min(dt*4,Math.hypot(mesh.position.x-p.x,mesh.position.z-p.z))
      const fall=p.hp<=0?smooth(clock-p.down,0,.48):0
      if(p.seated)mesh.scale.setScalar(1-.144*p.seated)
      mesh.position.set(p.x,ground(p)+(p.height||0)+fall*.15,p.z)
      mesh.rotation.set(fall*1.54,-(p.yaw||0),0,'YXZ')
      animate(step,p.seated,dt)
    }
  }
  function tick(dt,vehicleState,person,view,canFire){
    clock+=dt;player=vehicleState;walker=person
    ready=!!(walker&&state.weapon&&canFire)
    advanceTraffic(world,dt,player,walker)
    for(const p of [...people]){
      if(p.down&&clock-p.down>10){remove(p);continue}
      if(p.until){if(clock>p.until)remove(p);else travel(p,p.to,1.3,dt)}
    }
    ride(dt);delivery(dt);police(dt);models(dt);controls(dt,view)
    if(walker&&state.energy>0){
      state.energy=Math.max(0,state.energy-dt*.22)
      if((energyTimer+=dt)>15){energyTimer=0;account.save()}
    }
    if(clock>expiry)$('notice').textContent=''
    const focus=walker||player,destination=target()
    const arrow=destination?['↑','↗','→','↘','↓','↙','←','↖'][
      (Math.round((Math.atan2(destination.x-focus.x,focus.z-destination.z)-view)*4/Math.PI)%8+8)%8
    ]:''
    const text=(arrow&&distance(focus,destination)>4.1?arrow+'  ':'')+task()
    if($('job').textContent!==text)$('job').textContent=text
    const place=destination
    bay.visible=!!trip?.carId&&trip.stage==='drive'
    marker.visible=!!place
    if(place){
      marker.position.set(place.x,ground(place),place.z)
      pointer.position.y=2.55+.18*Math.sin(clock*3)
      pointer.rotation.y=clock*2
      if(courier)revision++
    }
  }
  function mapLayer(map,X,Z,px,pz){
    map.save()
    const place=target()
    if(courier){
      map.fillStyle='#62f3b2';map.fillRect(X(courier.x)-3,Z(courier.z)-3,6,6)
    }
    if(place){
      map.strokeStyle='#ffcf28';map.lineWidth=2.5;map.setLineDash([4,3])
      map.beginPath();map.moveTo(X(px),Z(pz));map.lineTo(X(place.x),Z(place.z));map.stroke()
      map.setLineDash([]);map.fillStyle='#ffcc18'
      map.beginPath();map.arc(X(place.x),Z(place.z),5,0,Math.PI*2);map.fill()
    }
    if(law.scene){
      map.fillStyle='#ff34464f';map.strokeStyle='#ff4559'
      map.beginPath();map.arc(X(law.scene.x),Z(law.scene.z),12,0,Math.PI*2);map.fill();map.stroke()
    }
    map.restore()
  }
  notify('Яндекс Go · Новый заказ в телефоне · V',7)
  return {account,wear,order,ship,tick,task,impact,blockedFoot,blockedCar,mapLayer,
    get revision(){return revision},get trip(){return trip},
    get locked(){return trip?.stage==='board'},
    get armed(){return !!state.weapon},
    trigger(active){shooting=active&&ready;if(shooting)queued=true},
    stop(){queued=shooting=false}
  }
}
