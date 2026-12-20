import {CITY,canDriveCity, fitsCityCar} from './city-map.js'

export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const goods={
  meal:{name:'Бургер',price:350,icon:'🍔',energy:35},
  sushi:{name:'Роллы',price:600,icon:'🍱',energy:65},
  coral:{name:'Костюм «Коралл»',price:1100,icon:'👚',outfit:[3,1,3]},
  mint:{name:'Костюм «Лагуна»',price:1250,icon:'👕',outfit:[5,2,5]},
  pistol:{name:'Пистолет',price:1800,icon:'◩',damage:55,delay:.32},
  smg:{name:'ПП «Вектор»',price:3100,icon:'▰',damage:36,delay:.115}
}
export const stops=[
  [3,54,'Кофейня'],[3,-36,'Галерея'],[64,-85,'Парк'],[-55,-35,'Вокзал'],
  [-105,68,'Отель'],[115,17,'Торговый центр'],[-55,121,'Пекарня']
].map(([x,z,name])=>({x,z,name}))

export function wallet(storage){
  const key='alpine.life.1'
  let saved
  try{saved=JSON.parse(storage.getItem(key))}catch{}
  const count=n=>Number.isSafeInteger(n)&&n>=0?n:0
  const state={
    balance:count(saved?.balance),parcels:count(saved?.parcels),transfers:count(saved?.transfers),trips:count(saved?.trips),
    energy:Number.isFinite(saved?.energy)?Math.max(0,Math.min(100,saved.energy)):60,
    bag:{},weapon:['smg','pistol'].includes(saved?.weapon)?saved.weapon:null,
    delivery:typeof saved?.delivery==='string'&&Object.hasOwn(goods,saved.delivery)?saved.delivery:null,
    history:Array.isArray(saved?.history)?saved.history.slice(0,6).filter(e=>
      typeof e?.label==='string'&&!/[<>]/.test(e.label)&&Number.isSafeInteger(e.amount)):[]
  }
  for(const id of Object.keys(goods)){
    if(Number.isSafeInteger(saved?.bag?.[id]))state.bag[id]=count(saved.bag[id])
  }
  if(Array.isArray(saved?.owned))state.owned=saved.owned.filter(Number.isSafeInteger)
  if(Number.isSafeInteger(saved?.activeCar))state.activeCar=saved.activeCar
  for(const field of ['finishes','wings']){
    if(saved?.[field])state[field]=Object.fromEntries(Object.entries(saved[field]).filter(([id,v])=>
      /^\d+$/.test(id)&&(field==='wings'?typeof v==='boolean':typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v))))
  }
  function save(){try{storage.setItem(key,JSON.stringify(state))}catch{}}
  function pay(amount,label){
    state.balance+=amount
    state.history.unshift({label,amount})
    state.history.length=Math.min(6,state.history.length)
    save()
  }
  function buy(id){
    const item=goods[id]
    if(!item||state.delivery||state.balance<item.price||(!item.energy&&state.bag[id]))return false
    state.delivery=id
    pay(-item.price,item.name)
    return true
  }
  function deliver(){
    const id=state.delivery
    if(!id)return
    state.bag[id]=(state.bag[id]||0)+1
    state.delivery=null;save()
    return goods[id].name
  }
  function use(id,wear){
    if(!state.bag[id])return
    const item=goods[id]
    if(item.energy){
      if(state.energy>=100)return
      state.energy=Math.min(100,state.energy+item.energy)
      state.bag[id]--
    }else if(item.outfit)wear(item.outfit)
    else state.weapon=state.weapon===id?null:id
    save()
  }
  return {state,pay,buy,deliver,use,save}
}

export function transfer(n,personalId=0){
  const pickup=stops[n%stops.length],drop=stops[(n+2)%stops.length]
  let carId=1+(n*7+11)%19
  if(carId===personalId)carId=carId%19+1
  return {pickup,drop,carId,stage:'pickup',wait:0,bonus:1200,
    fare:2100+100*Math.ceil(distance(pickup,drop)/20)}
}

// Each destination lies on a north-south street. Both parking directions count.
export function parkingHint(job,vehicle){
  const {x,z,speed,yaw}=vehicle
  if(Math.abs(x-job.drop.x)>1.1||Math.abs(z-job.drop.z)>1.65)return 'Встаньте в рамку'
  if(Math.abs(Math.cos(yaw))<.94)return 'Выровняйте авто вдоль улицы'
  if(Math.abs(speed)>.25)return 'Остановитесь'
  return ''
}

export function advanceTransfer(job,dt,vehicle,inCar){
  if(job.stage==='paid')return 0
  const pickup=job.stage==='pickup'
  const ready=inCar&&(pickup?distance(vehicle,job.pickup)<4&&Math.abs(vehicle.speed)<.4:!parkingHint(job,vehicle))
  job.wait=ready?job.wait+dt:0
  if(job.wait<1.25)return 0
  job.wait=0
  if(pickup){job.stage='drive';return 0}
  job.stage='paid'
  return job.fare+job.bonus
}

export function express(n){
  const pickup=stops[n%stops.length],drop=stops[(n+3)%stops.length]
  const meters=Math.abs(pickup.x-drop.x)+Math.abs(pickup.z-drop.z)
  return {pickup,drop,parcel:true,fare:1400+50*Math.ceil(meters/10),bonus:800,
    remaining:22+Math.ceil(meters/7),stage:'pickup',wait:0}
}

export function advanceExpress(job,dt,stopped){
  if(job.stage==='paid')return 0
  if(job.stage==='drive')job.remaining=Math.max(0,job.remaining-dt)
  job.wait=stopped?job.wait+dt:0
  if(job.wait<1.2)return 0
  job.wait=0
  if(job.stage==='pickup'){job.stage='drive';return 0}
  job.stage='paid'
  return job.fare+(job.remaining>0?job.bonus:0)
}

export function offer(n){
  const pickup=stops[n%stops.length],drop=stops[(n+1)%stops.length]
  return {pickup,drop,fare:2000+Math.round(distance(pickup,drop)*4/50)*50}
}

// Test both local axes of each vehicle, including when they cross at a junction.
export function overlap(a,b){
  const dx=a.x-b.x,dz=a.z-b.z
  if(Math.abs(dx)>5||Math.abs(dz)>5)return false
  const s=Math.abs(Math.sin(a.yaw-b.yaw)),c=Math.abs(Math.cos(a.yaw-b.yaw))
  for(const {yaw} of [a,b]){
    const u=Math.sin(yaw),v=Math.cos(yaw)
    if(Math.abs(dx*v+dz*u)>=1.01*(1+c)+2.28*s||
       Math.abs(dx*u-dz*v)>=2.28*(1+c)+1.01*s)return false
  }
  return true
}

export function nearCar(p,car,pad=.32){
  const dx=p.x-car.x,dz=p.z-car.z
  if(Math.abs(dx)>2.51+pad*1.42||Math.abs(dz)>2.51+pad*1.42)return false
  const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
  return Math.abs(dx*c+dz*s)<1.01+pad&&Math.abs(dx*s-dz*c)<2.28+pad
}

export function traffic(){
  const cars=[],people=[]
  // Clockwise circuits on the inside lane of each block.
  for(let i=0;i<CITY.x.length-1;i++)for(let j=0;j<CITY.z.length-1;j++){
    const a=CITY.x[i],b=CITY.x[i+1],c=CITY.z[j],d=CITY.z[j+1],n=i*7+j
    const path=[[a+2.7,c+2.7],[b-2.7,c+2.7],[b-2.7,d-2.7],[a+2.7,d-2.7]]
    const k=(i+2*j)%4,[x,z]=path[k],[endX,endZ]=path[(k+1)%4]
    const f=.3+(n*13%41)/100
    cars.push({x:x+(endX-x)*f,z:z+(endZ-z)*f,yaw:Math.atan2(endX-x,z-endZ),path,k,hp:170,pace:6+n%6})
    for(let h=0;h<3;h++){
      const vertical=h!==2,start=(vertical?c:a)+9,end=(vertical?d:b)-9
      const lane=h===0?a+7.55:h===1?b-7.55:c+7.55
      const pos=start+(end-start)*((n*17+h*29)%97)/97
      const p={x:vertical?lane:pos,z:vertical?pos:lane,hp:100,axis:vertical?'z':'x',start,end,dir:n%2?1:-1,pace:1.05+(n+h)%6*.13}
      if(canDriveCity(p.x,p.z))people.push(p)
    }
  }
  return {cars,people}
}

export function advanceTraffic(world,dt,player,walker){
  const {cars,people}=world
  for(const car of cars){
    if(car.hp<=0)continue
    const [x,z]=car.path[(car.k+1)%4]
    const dx=x-car.x,dz=z-car.z,d=Math.hypot(dx,dz)
    if(d<.1){car.k=(car.k+1)%4;continue}
    const turn=Math.atan2(dx,-dz)-car.yaw
    const step=Math.min(d,dt*car.pace)
    const next={x:car.x+dx*step/d,z:car.z+dz*step/d,yaw:car.yaw+Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*8)}
    if(overlap(next,player)||walker&&nearCar(walker,next)||cars.some(b=>b!==car&&overlap(next,b))||
       people.some(p=>p.hp>0&&nearCar(p,next))||!fitsCityCar(next.x,next.z,next.yaw))continue
    Object.assign(car,next)
  }
  for(const p of people){
    if(p.hp<=0||p.special)continue
    const next={x:p.x,z:p.z}
    next[p.axis]+=dt*p.dir*p.pace
    if(next[p.axis]<p.start||next[p.axis]>p.end||!canDriveCity(next.x,next.z)||nearCar(next,player)||
       cars.some(c=>nearCar(next,c))||walker&&distance(next,walker)<.62||
       people.some(b=>b!==p&&b.hp>0&&Math.abs(b.x-next.x)<.57&&distance(b,next)<.57)){
      p.dir*=-1;continue
    }
    p.yaw=p.axis==='x'?p.dir*Math.PI/2:p.dir>0?Math.PI:0
    Object.assign(p,next)
  }
}

// Slab intersection in local coordinates, shared by aiming and police sight.
export function rayBox(origin,dir,b,w,d,height){
  const x=origin.x-b.x,z=origin.z-b.z,c=Math.cos(b.yaw||0),s=Math.sin(b.yaw||0)
  let lo=0,hi=Infinity
  for(const [p,v,r] of [[x*c+z*s,dir.x*c+dir.z*s,w],[z*c-x*s,dir.z*c-dir.x*s,d],[origin.y-height/2,dir.y,height/2]]){
    if(Math.abs(v)<1e-7){if(Math.abs(p)>r)return Infinity;continue}
    const a=(-r-p)/v,f=(r-p)/v
    lo=Math.max(lo,Math.min(a,f));hi=Math.min(hi,Math.max(a,f))
    if(lo>hi)return Infinity
  }
  return lo
}

// Short local detours around parked cars and building corners for service NPCs.
export function routeStep(from,to,free){
  const queue=[{x:from.x,z:from.z}],seen=new Set()
  let best=queue[0],score=distance(from,to)
  for(let i=0;i<queue.length&&i<560;i++){
    const p=queue[i],d=distance(p,to)
    if(d<score){score=d;best=p}
    if(d<.72)break
    for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
      const next={x:p.x+x*.8,z:p.z+z*.8}
      const key=Math.round(next.x*10)*10000+Math.round(next.z*10)
      if(seen.has(key))continue
      seen.add(key)
      if(free(next))queue.push({...next,first:p.first||next})
    }
  }
  return best.first
}

export function wanted(){
  let deaths=0,scene=null,left=0
  return {
    get scene(){return scene},get left(){return left},get deaths(){return deaths},
    kill(victim){
      deaths++
      if(deaths<4)return false
      scene={x:victim.x,z:victim.z};left=30
      return true
    },
    tick(dt,seen,caught){
      if(!scene)return
      left=seen?30:left-dt
      if(!caught&&left>0)return
      deaths=0;scene=null;left=0
      return caught?'caught':'escaped'
    }
  }
}
