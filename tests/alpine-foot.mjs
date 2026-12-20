import test from 'node:test'
import assert from 'node:assert/strict'
import {doorAt,walkable,seatFrame,jumpFrame} from '../alpine/city-foot.js'
import {CITY,canDriveCity} from '../alpine/city-map.js'

const {x,z}=CITY.start
test('Both doors are reachable on an open road and boarding requires proximity',()=>{
  for(const yaw of [0,.4,Math.PI/2,Math.PI,5.1]){
    const left=doorAt(x,z,yaw)
    assert.equal(left.side,-1)
    assert.ok(walkable(left.x,left.z,x,z,yaw))
    const right=doorAt(x,z,yaw,{x:2*x-left.x,z:2*z-left.z})
    assert.equal(right.side,1)
    assert.ok(walkable(right.x,right.z,x,z,yaw))
    assert.equal(doorAt(x,z,yaw,{x:x+6,z}),undefined)
  }
})
test('The rotated parked car blocks walking, and the world edge blocks exit',()=>{
  assert.ok(!walkable(x,z+1.8,x,z,0))
  assert.ok(walkable(x,z+1.8,x,z,Math.PI/2))
  assert.ok(!walkable(x+1.8,z,x,z,Math.PI/2))
  const edge=CITY.bounds[0]+1.3
  assert.ok(!canDriveCity(edge-1.63,z))
  assert.equal(doorAt(edge,z,0).side,1)
  assert.ok(!walkable(edge-1.63,z,edge,z,0))
})

test('Boarding connects either side of the car to the driver seat',()=>{
  for(const side of [-1,1]){
    const seat=seatFrame(0,side),ground=seatFrame(1,side)
    assert.equal(seat.offset,-.346)
    assert.equal(seat.height,.56)
    assert.equal(seat.seat,1)
    assert.equal(ground.idle,1)
    assert.ok(Math.abs(ground.offset-side*1.63)<1e-6)
    assert.ok(Math.abs(ground.height)<1e-6)
    for(let i=0;i<=100;i++){
      const frame=seatFrame(i/100,side)
      assert.ok(frame.seat+frame.idle<=1.00001)
      if(Math.abs(frame.offset)>.87&&Math.abs(frame.offset)<1.04)assert.ok(frame.open>.98&&frame.height<.9)
    }
  }
})
test('Jump takes off and lands at ground height with a single apex',()=>{
  assert.equal(jumpFrame(0).height,0)
  assert.ok(Math.abs(jumpFrame(.48).air-1)<1e-9)
  assert.equal(jumpFrame(1.05).height,0)
  assert.equal(jumpFrame(1.05).done,true)
  for(let i=0;i<=110;i++){
    const {air,bend,leap}=jumpFrame(i/100)
    assert.ok(air>=0&&air<=1&&bend+leap<=1.00001)
  }
})

test('Doors open before either side is crossed and latch after the driver stands',()=>{
  for(const side of [-1,1]){
    assert.equal(seatFrame(0,side).open,0)
    assert.equal(seatFrame(1,side).open,0)
    for(let i=0;i<=100;i++){
      const f=seatFrame(i/100,side)
      if(Math.abs(f.offset)>.8&&Math.abs(f.offset)<1.12)assert.equal(f.open,1)
      if(f.open>0&&f.open<1)assert.ok(f.grip>.9)
      assert.ok(f.height<.9)
    }
  }
})
