export const CITY=Object.freeze({
  x:Object.freeze([-218,-166,-108,-58,0,61,112,169,225]),
  z:Object.freeze([-212,-160,-112,-61,-10,41,92,146]),
  half:6.4,bounds:Object.freeze([-224.4,231.4,-247,152.4]),
  exit:Object.freeze({x:0,z:-239,half:5.35}),
  start:Object.freeze({x:0,z:80}),
  destinations:Object.freeze([
    Object.freeze({name:'Вокзал',x:-58,z:-10}),
    Object.freeze({name:'Набережная',x:-218,z:41}),
    Object.freeze({name:'Рыночная площадь',x:61,z:-10}),
    Object.freeze({name:'Выезд в Альпы',x:0,z:-237}),
    Object.freeze({name:'Северный парк',x:-108,z:-160}),
    Object.freeze({name:'Восточный квартал',x:169,z:92}),
  ])
})
const inRange=(n,a,b)=>n>=a&&n<=b
export function onStreet(x,z,margin=0){
  const [xmin,xmax,zmin,zmax]=CITY.bounds
  const width=CITY.half-margin
  if(!(width>0)||!inRange(x,xmin+margin,xmax-margin)||!inRange(z,zmin+margin,zmax-margin))return false
  const [west,east]=[CITY.x[0],CITY.x.at(-1)], [north,south]=[CITY.z[0],CITY.z.at(-1)]
  if(z<north-CITY.half)return Math.abs(x-CITY.exit.x)<=width
  return (inRange(z,north-CITY.half+margin,south+CITY.half-margin)&&CITY.x.some(v=>Math.abs(v-x)<=width))||
    (inRange(x,west-CITY.half+margin,east+CITY.half-margin)&&CITY.z.some(v=>Math.abs(v-z)<=width))
}
export function atAlpineExit(x,z,heading,speed){
  return Math.abs(x-CITY.exit.x)<CITY.exit.half&&z<=CITY.exit.z&&onStreet(x,z)&&speed>2&&Math.cos(heading)>.56
}
// Split motion into short steps so a slow mobile frame cannot tunnel through a block.
export function advanceCity(x,z,dx,dz){
  const slices=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.75))
  let blocked=false
  for(let i=0;i<slices;i++){
    const nextX=x+dx/slices,nextZ=z+dz/slices
    if(onStreet(nextX,nextZ,1.05)){x=nextX;z=nextZ;continue}
    if(Math.abs(dx)>1e-6&&onStreet(nextX,z,1.05))x=nextX
    if(Math.abs(dz)>1e-6&&onStreet(x,nextZ,1.05))z=nextZ
    blocked=true
  }
  return {x,z,blocked}
}
