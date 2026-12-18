import assert from 'node:assert/strict'
import {test} from 'node:test'
import {CITY,CITY_LOTS,canDriveCity,onStreet,advanceCity,atAlpineExit} from '../alpine/city-map.js'
import {dropImpact,rainBudget} from '../alpine/world-rain.js'

test('city streets form a grid that can be driven in either direction',()=>{
  assert.equal(CITY.x.length*CITY.z.length,72)
  for(const x of CITY.x)for(const z of CITY.z)assert.ok(onStreet(x,z))
  const first=advanceCity(0,80,0,-39)
  assert.deepEqual(first,{x:0,z:41,blocked:false})
  const east=advanceCity(first.x,first.z,61,0)
  assert.ok(Math.abs(east.x-61)<.001&&east.z===41&&!east.blocked)
  const north=advanceCity(east.x,east.z,0,-51)
  assert.ok(Math.abs(north.z+10)<.001&&!north.blocked)
  assert.ok(CITY.destinations.every(p=>onStreet(p.x,p.z)))
})
test('sidewalks and a lawn are drivable but actual facade footprints block fast movement',()=>{
  const park=CITY_LOTS.find(q=>q.park)
  assert.equal(onStreet(park.x,park.z),false)
  assert.equal(canDriveCity(park.x,park.z),true)
  const from=park.x-park.w/2-3,walk=advanceCity(from,park.z,park.x-from,0)
  assert.ok(Math.abs(walk.x-park.x)<.001&&!walk.blocked)
  const lot=CITY_LOTS.find(q=>!q.park),b=lot.buildings[0]
  assert.equal(canDriveCity(b.x,b.z),false)
  const start=b.x-b.w*.5-1.6
  assert.ok(canDriveCity(start,b.z))
  const hit=advanceCity(start,b.z,b.w+3,0)
  assert.ok(hit.blocked&&hit.x<b.x-b.w*.5)
  assert.equal(canDriveCity(61,CITY.z[0]-18),false)
})
test('driving toward the arch leads to Alpine Run, not reversing or crossing another lane',()=>{
  assert.equal(atAlpineExit(0,CITY.exit.z-1,0,7),true)
  assert.equal(atAlpineExit(0,CITY.exit.z-1,Math.PI,7),false)
  assert.equal(atAlpineExit(0,CITY.exit.z-1,0,-7),false)
  assert.equal(atAlpineExit(61,CITY.exit.z-1,0,7),false)
  assert.equal(atAlpineExit(0,CITY.exit.z+2,0,7),false)
})
test('a falling drop lands at its true hit point between frames',()=>{
  const d={x:0,y:1,z:0,floor:0,speed:10,vx:2,vz:1}
  assert.equal(dropImpact(d,.09),null)
  assert.deepEqual(dropImpact(d,.16),{x:.2,y:0,z:.1,time:.1})
  assert.equal(dropImpact({...d,y:.4,floor:.6},.16),null)
})
test('mobile and reduced-motion particle budgets stay below the standard budget',()=>{
  assert.ok(rainBudget(true,false).drops<rainBudget(false,false).drops)
  assert.ok(rainBudget(false,true).drops<rainBudget(true,false).drops)
})

test('world-space density produces impacts while stationary, then fully clears when dry',async()=>{
  const {worldRain}=await import('../alpine/world-rain.js')
  const T=await import('../alpine/engine.js')
  const prev=globalThis.document
  const oldRandom=Math.random
  const gradient={addColorStop(){}}
  const ctx={createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,fillRect(){}}
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  Math.random=()=>.4
  try{
    const scene=new T.Group(),center=new T.Vector3(),camera=new T.PerspectiveCamera()
    const rain=worldRain(scene,{lite:true,reduced:{matches:true},ground:()=>({x:0,y:0,z:0,receiver:true})})
    const [falling,rings,sparks]=rain.mesh.children
    rain.set(true)
    let hit=false,splash=false
    for(let i=0;i<55;i++){
      rain.update({center,camera,dt:.04})
      hit||=rings.count>0;splash||=sparks.count>0
    }
    assert.equal(falling.count,62)
    assert.ok(hit&&splash)
    rain.set(false)
    assert.equal(rain.mesh.visible,false)
    assert.deepEqual([falling.count,rings.count,sparks.count],[0,0,0])
  }finally{Math.random=oldRandom;globalThis.document=prev}
})
