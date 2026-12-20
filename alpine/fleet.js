// Body dimensions are in metres, relative to the shared seat and wheel rig.
// name, trim, price, finish, length, width, roof, wheelbase, roof ends,
// lamp family, rim spokes, top speed, acceleration, equipment
const specs=[
 ['Mira 1.1','Хэтчбек',0,0x949e94,3.72,1.68,1.48,2.36,-.43,1.29,0,6,126,6.2,'base'],
 ['Corsa Uno','Хэтчбек',2200,0xd86236,3.86,1.72,1.44,2.45,-.34,1.18,2,5,145,7.1,'black'],
 ['Vela 160','Седан',4300,0x49688a,4.24,1.77,1.43,2.58,-.36,.94,1,8,154,7.7,'chrome'],
 ['Milano S','Классика',6400,0x824434,4.32,1.76,1.47,2.62,-.5,1.08,0,12,160,7.9,'classic'],
 ['Lido Touring','Универсал',8800,0x2d655d,4.45,1.82,1.53,2.7,-.41,1.56,3,7,164,8.3,'rails'],
 ['Riva Cross','Кроссовер',10900,0xc5ced0,4.19,1.87,1.62,2.55,-.48,1.36,4,5,158,8.5,'offroad'],
 ['Metro RS','Хэтчбек',13200,0xe2b222,4.01,1.82,1.41,2.54,-.35,1.16,1,10,181,9.6,'sport'],
 ['Torino 250','Седан',15900,0x1b304c,4.55,1.88,1.46,2.82,-.37,1.06,4,13,186,9.8,'lux'],
 ['Sierra 4X','Внедорожник',18200,0x676e47,4.31,1.92,1.79,2.66,-.59,1.65,0,6,155,8.8,'trail'],
 ['Brava GT','Купе',21000,0x993325,4.46,1.91,1.35,2.73,-.27,.78,3,5,195,10.3,'muscle'],
 ['Delta Sprint','Купе',23500,0x2589be,4.15,1.85,1.34,2.51,-.31,.79,2,9,202,10.9,'sport'],
 ['Nord Estate','Универсал',26700,0xb4bfc9,4.54,1.9,1.5,2.8,-.44,1.55,1,10,199,10.5,'rails'],
 ['Atlas LX','Внедорожник',29500,0x292e36,4.56,1.96,1.75,2.82,-.55,1.53,4,9,187,10,'lux'],
 ['Argento 6','Седан',32000,0x53273c,4.55,1.93,1.41,2.85,-.35,.98,2,16,211,11.4,'lux'],
 ['Strada Evo','Купе',35500,0x314bce,4.41,1.95,1.33,2.69,-.33,.89,0,7,218,12.1,'wing'],
 ['Vento E','Фастбек',39000,0xe8e6de,4.5,1.9,1.45,2.84,-.44,.84,3,6,222,13.4,'electric'],
 ['Alto Rally','Кроссовер',43000,0xc39254,4.48,1.94,1.64,2.72,-.41,1.28,2,8,207,12.6,'offroad'],
 ['Viperia R','Купе',47500,0x322a3a,4.48,1.96,1.31,2.75,-.34,.82,4,10,231,13.1,'wing'],
 ['Solare GT','Фастбек',52000,0xe59b20,4.54,1.96,1.34,2.8,-.38,.79,1,11,239,13.7,'sport'],
 ['Ferrari 458 Italia','Кабриолет',58000,0xd81b18,4.56,1.94,1.22,2.65,0,0,0,5,248,14.2,'italia']
]
export const fleet=specs.map(([name,type,price,paint,length,width,roof,base,front,rear,lamp,spokes,limit,power,kit],id)=>
  ({id,name,type,price,paint,length,width,roof,base,front,rear,lamp,spokes,limit,power,kit,seats:kit==='italia'?2:4}))
export function selectedCar(state){
  const id=state?.activeCar
  return state?.owned?.includes(id)&&fleet[id]||fleet[0]
}
export function selectCar(account,id){
  const spec=fleet[id],s=account.state
  if(!spec)return false
  s.owned??=[0]
  const cost=s.owned.includes(id)?0:spec.price
  if(s.balance<cost)return false
  if(!s.owned.includes(id))s.owned.push(id)
  s.activeCar=id
  if(cost)account.pay(-cost,spec.name)
  else account.save()
  return true
}
export function finish(state,spec){
  return state.finishes?.[spec.id]||'#'+spec.paint.toString(16).padStart(6,'0')
}
