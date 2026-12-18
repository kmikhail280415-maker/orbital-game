import assert from 'node:assert/strict'
import {test} from 'node:test'
import {signalPhase} from '../alpine/city-streets.js'
import {CITY,CITY_LOTS,advanceCity,fitsCityCar} from '../alpine/city-map.js'
import {cameraRange,cameraSpec} from '../alpine/city-camera.js'
import {rainNoise} from '../alpine/city-road.js'
import {rainBudget} from '../alpine/world-rain.js'

test('start leaves the center line clear, and the full car can reach the Alpine gate',()=>{
  assert.ok(CITY.start.x>1.2&&CITY.start.x<CITY.half-1.2)
  const drive=advanceCity(CITY.start.x,CITY.start.z,0,CITY.exit.z-CITY.start.z,0)
  assert.equal(drive.blocked,false)
  assert.equal(fitsCityCar(CITY.half-1,CITY.exit.z,0),false)
  for(const z of CITY.z){
    const right=advanceCity(CITY.x[0],z,CITY.x.at(-1)-CITY.x[0],0,Math.PI/2)
    assert.equal(right.blocked,false)
  }
})

test('clearance uses length and width at the actual heading and prevents fast wall clipping',()=>{
  const {x,z,w}=CITY_LOTS[33].buildings[0]
  const edge=x-w/2
  assert.ok(fitsCityCar(edge-1.3,z,0))
  assert.ok(!fitsCityCar(edge-1.3,z,Math.PI/2))
  assert.ok(!fitsCityCar(edge-1.8,z,Math.PI/4))
  const hit=advanceCity(edge-7,z,30,0,Math.PI/2)
  assert.ok(hit.blocked&&hit.x<=edge-2.28)
  const path=advanceCity(edge-7,z,2.7,0,Math.PI/2)
  assert.equal(path.blocked,false)
  assert.ok(!fitsCityCar(0,0,NaN))
})

test('the chase camera retracts before a wall without hitting buildings beside or behind it',()=>{
  const lot=[{x:5,z:0,w:2,d:9}]
  assert.ok(Math.abs(cameraRange(lot,0,0,1,0,10)-3.73)<1e-5)
  assert.equal(cameraRange(lot,0,0,-1,0,10),10)
  assert.equal(cameraRange(lot,0,0,0,1,10),10)
  assert.equal(cameraRange(lot,0,7,1,0,10),10)
  assert.ok(cameraSpec(false,true,40).distance>cameraSpec(false,true,0).distance)
  assert.ok(cameraSpec(false,true,0).height<cameraSpec(false,false,0).height)
})

test('cross traffic gets a clearance phase and never shares a green',()=>{
  for(let t=-64;t<96;t+=.125){
    const light=signalPhase(t),cross=signalPhase(t,true)
    assert.ok(light===2||cross===2)
    assert.equal(light,signalPhase(t+32))
  }
  assert.deepEqual([0,12,15,16].map(t=>signalPhase(t)),[0,1,2,2])
  assert.equal(signalPhase(15,true),2)
  assert.equal(signalPhase(16,true),0)
})

test('the water texture is repeatable, varied and opaque, heavy rain respects reduced motion',()=>{
  const data=rainNoise(96)
  assert.deepEqual(data,rainNoise(96))
  assert.equal(data.length,96*96*4)
  for(let i=3;i<data.length;i+=4)assert.equal(data[i],255)
  for(let ch=0;ch<3;ch++)assert.ok(new Set(data.filter((_,i)=>i%4===ch)).size>130)
  assert.deepEqual(rainBudget(false,true,true),rainBudget(true,true))
  assert.ok(rainBudget(true,false,true).drops<rainBudget(false,false,true).drops)
})
