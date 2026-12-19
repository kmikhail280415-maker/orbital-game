import test from 'node:test'
import assert from 'node:assert/strict'
import {doorAt,walkable} from '../alpine/city-foot.js'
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
