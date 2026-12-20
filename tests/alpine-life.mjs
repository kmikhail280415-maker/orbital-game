import {test} from 'node:test'
import assert from 'node:assert/strict'
import {transfer,advanceTransfer,express,advanceExpress,advanceTraffic,nearCar,overlap,offer,rayBox,traffic,wallet,wanted,goods,routeStep} from '../alpine/city-life.js'

test('Taxi pay, pending shipment, receipt and inventory persist separately',()=>{
  let saved
  const storage={getItem:()=>saved,setItem:(key,data)=>{saved=data}}
  const a=wallet(storage)
  assert.equal(a.buy('meal'),false)
  const fare=offer(0).fare
  assert.notDeepEqual(offer(0).pickup,offer(0).drop)
  a.pay(fare,'Go')
  assert.ok(a.buy('pistol'))
  assert.equal(a.state.balance,fare-goods.pistol.price)
  assert.equal(a.state.bag.pistol,undefined)
  assert.equal(a.buy('meal'),false)
  const b=wallet(storage)
  assert.equal(b.deliver(),'Пистолет')
  assert.equal(b.deliver(),undefined)
  assert.equal(b.state.bag.pistol,1)
  b.use('pistol')
  assert.equal(wallet(storage).state.weapon,'pistol')
  b.use('pistol')
  assert.equal(b.state.weapon,null)
  b.pay(2000,'Go')
  assert.ok(b.buy('meal'));b.deliver();b.use('meal')
  assert.equal(b.state.energy,95)
  assert.equal(b.state.bag.meal,0)
  let outfit
  b.buy('mint');b.deliver();b.use('mint',o=>outfit=o)
  assert.deepEqual(outfit,goods.mint.outfit)
})

test('Traffic stops before a parked car and a player crossing a lane',()=>{
  for(const foot of [false,true]){
    const c={x:3,z:74,yaw:0,hp:150,k:0,path:[[3,74],[3,41]],pace:12}
    const player={x:foot?-3:3,z:62,yaw:0}
    const walker=foot?{x:3,z:62}:null
    for(let i=0;i<100;i++){
      advanceTraffic({cars:[c],people:[]},.05,player,walker)
      assert.ok(!overlap(player,c))
      if(foot)assert.ok(!nearCar(walker,c))
    }
    assert.ok(c.z<70&&c.z>64)
  }
  assert.ok(overlap({x:0,z:0,yaw:0},{x:2.7,z:0,yaw:Math.PI/2}))
})
test('Traffic continues to move without overlapping other vehicles',()=>{
  const w=traffic(),player={x:2.78,z:76,yaw:0}
  const initial=w.cars.map(c=>[c.x,c.z])
  for(let i=0;i<100;i++){
    advanceTraffic(w,.05,player,null)
    for(const [j,c] of w.cars.entries()){
      assert.ok(!overlap(c,player))
      assert.ok(!w.cars.slice(j+1).some(b=>overlap(b,c)))
    }
  }
  assert.ok(w.cars.filter((c,i)=>c.x!==initial[i][0]||c.z!==initial[i][1]).length>40)
})
test('Shot intersections resolve the closest solid and miss targets off axis',()=>{
  const from={x:0,y:1.3,z:0},dir={x:0,y:0,z:-1}
  const d=rayBox(from,dir,{x:0,z:-5},1,1,2)
  assert.equal(d,4)
  assert.ok(d<rayBox(from,dir,{x:0,z:-8},.35,.35,1.8))
  assert.equal(rayBox(from,dir,{x:3,z:-5},1,1,2),Infinity)
})
test('Fourth death starts a local search, sight resets the timer and escape ends it',()=>{
  const law=wanted(),p={x:3,z:42}
  for(let i=0;i<3;i++)assert.equal(law.kill(p),false)
  assert.equal(law.kill(p),true)
  p.x=98;assert.equal(law.scene.x,3)
  law.tick(29,false,false);law.tick(1,true,false)
  assert.equal(law.left,30)
  assert.equal(law.tick(30,false,false),'escaped')
  assert.equal(law.scene,null);assert.equal(law.deaths,0)
  for(let i=0;i<4;i++)law.kill(p)
  assert.equal(law.tick(.01,true,true),'caught')
})
test('Service NPCs find a path around obstructions',()=>{
  const first=routeStep({x:0,z:0},{x:4,z:0},p=>!(p.x>.4&&p.x<1.4&&Math.abs(p.z)<1))
  assert.ok(first&&first.z!==0)
})

test('Express starts its bonus clock after loading and pays once after a full stop',()=>{
  for(let n=0;n<14;n++){
    const job=express(n)
    assert.notEqual(job.pickup,job.drop)
    const initial=job.remaining
    advanceExpress(job,100,false)
    advanceExpress(job,.9,true)
    advanceExpress(job,.5,false)
    advanceExpress(job,.4,true)
    assert.equal(job.stage,'pickup')
    advanceExpress(job,.9,true)
    assert.equal(job.stage,'drive')
    assert.equal(job.remaining,initial)
    const fast=n%2===0
    advanceExpress(job,fast?2:initial+5,false)
    assert.equal(advanceExpress(job,1.25,true),job.fare+(fast?800:0))
    assert.equal(advanceExpress(job,5,true),0)
  }
})

test('Transfer requires a different car, a stopped pickup and aligned parking',()=>{
  for(let n=0;n<20;n++){
    const job=transfer(n,n)
    assert.notEqual(job.carId,n)
    assert.notDeepEqual(job.pickup,job.drop)
    const start={...job.pickup,speed:0,yaw:0}
    advanceTransfer(job,2,start,false)
    advanceTransfer(job,2,{...start,speed:4},true)
    assert.equal(job.stage,'pickup')
    advanceTransfer(job,1.3,start,true)
    assert.equal(job.stage,'drive')
    const end={...job.drop,speed:0,yaw:n%2?Math.PI:0}
    for(const change of [{yaw:Math.PI/2},{speed:2},{x:end.x+2}]){
      assert.equal(advanceTransfer(job,1,end,true),0)
      assert.equal(advanceTransfer(job,2,{...end,...change},true),0)
    }
    if(n%2)job.bonus=0
    assert.equal(advanceTransfer(job,1.3,end,true),job.fare+(n%2?0:1200))
    assert.equal(advanceTransfer(job,2,end,true),0)
  }
})
