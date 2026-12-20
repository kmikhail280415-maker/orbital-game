import test from 'node:test'
import assert from 'node:assert/strict'
import {wallet,offer} from '../alpine/city-life.js'
import {fleet,selectCar,selectedCar,finish} from '../alpine/fleet.js'
import {automobile} from '../alpine/coachwork.js'
import {atDealer,showroom} from '../alpine/dealer.js'
import {CITY,fitsCityCar} from '../alpine/city-map.js'

test('The showroom is reachable by driving straight from spawn',()=>{
  assert.ok(!atDealer(CITY.start.x,CITY.start.z))
  assert.ok(atDealer(CITY.start.x,showroom.z))
  for(let z=CITY.start.z;z>=showroom.z;z--)assert.ok(fitsCityCar(CITY.start.x,z,0))
})

test('Purchases survive reload and switching cars never charges twice',()=>{
  let data
  const storage={getItem:()=>data,setItem:(key,value)=>{data=value}}
  const account=wallet(storage)
  assert.equal(selectedCar(account.state).name,'Mira 1.1')
  assert.equal(selectCar(account,19),false)
  assert.equal(selectCar(account,20),false)
  const {fare}=offer(0)
  account.pay(fare,'Go')
  assert.ok(selectCar(account,1))
  const loaded=wallet(storage)
  assert.equal(selectedCar(loaded.state),fleet[1])
  assert.equal(selectedCar({activeCar:19,owned:[0]}),fleet[0])
  assert.ok(selectCar(loaded,0))
  assert.ok(selectCar(loaded,1))
  assert.equal(loaded.state.balance,fare-fleet[1].price)
  assert.equal(loaded.state.history.length,2)
  assert.equal(finish({finishes:{1:'#456123'}},fleet[1]),'#456123')
})

test('Twenty distinct models and finite animated geometry for every custom chassis',()=>{
  assert.equal(fleet.length,20)
  assert.equal(new Set(fleet.map(s=>s.name)).size,20)
  const bodies=new Set()
  for(const spec of fleet.filter(s=>s.seats===4)){
    const model=automobile(spec)
    model.update(3,.7,true,false,false,20)
    assert.equal(model.root.children.filter(o=>o.name==='axle').length,4)
    model.root.traverse(o=>{
      if(o.geometry)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
    })
    bodies.add(model.body.geometry.attributes.position.array.join(','))
  }
  assert.equal(bodies.size,19)
})
