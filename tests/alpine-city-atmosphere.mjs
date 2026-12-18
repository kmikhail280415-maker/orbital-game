import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from '../alpine/engine.js'
import {cityLighting,compass,nearestLampIndices} from '../alpine/city-atmosphere.js'

test('lamp budget selects only the closest lights within the fog range',()=>{
  const points=[{x:130,z:30},{x:4,z:0},{x:17,z:2},{x:5,z:0}]
  assert.deepEqual(nearestLampIndices(points,0,0,2),[1,3])
  assert.deepEqual(nearestLampIndices(points,220,0,4),[])
})
test('the city compass handles negative angles and wraps full turns',()=>{
  assert.equal(compass(0),'С')
  assert.equal(compass(Math.PI/2),'В')
  assert.equal(compass(-Math.PI/2),'З')
  assert.equal(compass(2*Math.PI),'С')
})
test('real Three.js spotlights aim at the road and turn off in dry weather',()=>{
  const scene=new T.Group(),car=new T.Group()
  scene.add(car)
  const light=cityLighting(scene,car,[{x:3,z:4}],true)
  light.update(0,0,0,true,100)
  const head=car.children.filter(o=>o.isSpotLight)
  const main=scene.children.filter(o=>o.isSpotLight)
  assert.ok(head.every(l=>l.intensity>0&&l.target.position.y<0))
  assert.equal(main.filter(l=>l.intensity>0).length,1)
  light.update(0,0,1,true,110)
  assert.ok(head[0].target.position.x<-2.2)
  light.update(0,0,0,false,120)
  assert.ok([...head,...main].every(l=>l.intensity===0))
})
