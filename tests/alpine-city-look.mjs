import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createDriveLook} from '../alpine/city-camera.js'
import {gamePointer} from '../alpine/landscape.js'

test('drag follows the game display in native and both rotated orientations',()=>{
  for(const [rotated,flipped,start,end] of [
    [false,false,{clientX:10,clientY:10},{clientX:90,clientY:40}],
    [true,false,{clientX:50,clientY:10},{clientX:20,clientY:90}],
    [true,true,{clientX:20,clientY:90},{clientX:50,clientY:10}]
  ]){
    const [a,b]=[start,end].map(e=>gamePointer(e,rotated,flipped))
    const look=createDriveLook()
    look.move(b.x-a.x,b.y-a.y,false)
    assert.ok(Math.abs(look.yaw-.64)<1e-9)
    assert.equal(look.tilt,.15)
    look.move(a.x-b.x,a.y-b.y,false)
    assert.ok(Math.abs(look.yaw)<1e-9)
    assert.equal(look.tilt,0)
  }
})

test('cockpit cannot look behind the seat; only a moving car recenters after release',()=>{
  const look=createDriveLook()
  look.move(2000,-2000,true)
  assert.equal(look.yaw,.96)
  assert.equal(look.tilt,-.28)
  look.settle(1,true,15)
  look.settle(1,false,0)
  look.settle(.3,false,15)
  assert.equal(look.yaw,.96)
  look.settle(.3,false,15)
  assert.ok(Math.abs(look.yaw)<.96)
  look.reset()
  assert.equal(look.yaw,0)
  assert.equal(look.tilt,0)
})
