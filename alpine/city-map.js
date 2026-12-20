export const CITY=Object.freeze({
  x:Object.freeze([-218,-166,-108,-58,0,61,112,169,225]),
  z:Object.freeze([-212,-160,-112,-61,-10,41,92,146]),
  half:6.4,bounds:Object.freeze([-224.4,231.4,-247,152.4]),
  exit:Object.freeze({x:0,z:-239,half:5.35}),
  start:Object.freeze({x:2.78,z:76}),
  destinations:Object.freeze([
    Object.freeze({name:'Вокзал',x:-58,z:-10}),
    Object.freeze({name:'Набережная',x:-218,z:41}),
    Object.freeze({name:'Рыночная площадь',x:61,z:-10}),
    Object.freeze({name:'Выезд в Альпы',x:0,z:-237}),
    Object.freeze({name:'Северный парк',x:-108,z:-160}),
    Object.freeze({name:'Восточный квартал',x:169,z:92}),
    Object.freeze({name:"Автосалон · Orbit Motors",x:4,z:16}),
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
export const CITY_LOTS=Object.freeze(CITY.x.slice(0,-1).flatMap((streetX,i)=>CITY.z.slice(0,-1).map((streetZ,j)=>{
  const x=(streetX+CITY.x[i+1])/2,z=(streetZ+CITY.z[j+1])/2
  const w=CITY.x[i+1]-streetX-2*CITY.half-.3,d=CITY.z[j+1]-streetZ-2*CITY.half-.3
  const park=(i*7+j*11)%9===3||(i===1&&j<2)
  const buildings=park?[]:Array.from({length:3},(_,k)=>Object.freeze({
    x:x+(k-1)*(w*.29),z:z+(k%2?4:-6),w:w*.25,d:d*(k===1?.69:.50),
    h:(i<2||j===0?11:17)+(i*19+j*13+k*7)%23,style:(i+j+k)%4,plant:k===1
  }))
  return Object.freeze({x,z,w,d,park,buildings:Object.freeze(buildings)})
})))
const footprints=CITY_LOTS.flatMap(lot=>lot.buildings)

// Four separating axes for the oriented body and a rectangular building.
// Keep the point query available to the map and route helpers.
export function fitsCityCar(x,z,heading){
  if(!Number.isFinite(x+z+heading))return false
  const [xmin,xmax,zmin,zmax]=CITY.bounds
  const s=Math.sin(heading),c=Math.cos(heading),u=Math.abs(s),v=Math.abs(c)
  const width=1.01,length=2.28
  const radiusX=width*v+length*u,radiusZ=width*u+length*v
  if(x-radiusX<xmin||x+radiusX>xmax||z-radiusZ<zmin||z+radiusZ>zmax)return false
  if(z-radiusZ<CITY.z[0]-CITY.half&&Math.abs(x)+radiusX>CITY.half)return false
  for(const b of footprints){
    const dx=x-b.x,dz=z-b.z,w=b.w*.5,d=b.d*.5
    if(Math.abs(dx)>=w+radiusX||Math.abs(dz)>=d+radiusZ)continue
    if(Math.abs(dx*c+dz*s)>=width+w*v+d*u)continue
    if(Math.abs(dx*s-dz*c)>=length+w*u+d*v)continue
    return false
  }
  return true
}

export function canDriveCity(x,z,heading){
  if(heading!==undefined)return fitsCityCar(x,z,heading)
  const [xmin,xmax,zmin,zmax]=CITY.bounds
  if(!Number.isFinite(x)||!Number.isFinite(z)||!inRange(x,xmin+.86,xmax-.86)||!inRange(z,zmin+.85,zmax-.85))return false
  if(z<CITY.z[0]-CITY.half)return onStreet(x,z,.85)
  return !footprints.some(b=>{
    const dx=Math.max(Math.abs(x-b.x)-b.w*.5,0),dz=Math.max(Math.abs(z-b.z)-b.d*.5,0)
    return dx*dx+dz*dz<.78*.78
  })
}
export function atAlpineExit(x,z,heading,speed){
  return Math.abs(x-CITY.exit.x)<CITY.exit.half&&z<=CITY.exit.z&&onStreet(x,z)&&speed>2&&Math.cos(heading)>.56
}
// Split motion into short steps so a slow mobile frame cannot tunnel through a block.
export function advanceCity(x,z,dx,dz,heading){
  const slices=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.75))
  let blocked=false
  for(let i=0;i<slices;i++){
    const nextX=x+dx/slices,nextZ=z+dz/slices
    if(canDriveCity(nextX,nextZ,heading)){x=nextX;z=nextZ;continue}
    if(Math.abs(dx)>1e-6&&canDriveCity(nextX,z,heading))x=nextX
    if(Math.abs(dz)>1e-6&&canDriveCity(x,nextZ,heading))z=nextZ
    blocked=true
  }
  return {x,z,blocked}
}
