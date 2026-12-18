import assert from 'node:assert/strict'
import {test} from 'node:test'
import {beamAim,beamAlpha,beamMode} from '../alpine/headlights.js'

test('low-beam map darkens above the cutoff and favors the right shoulder',()=>{
  assert.equal(beamAlpha(0,-.55),255)
  assert.ok(beamAlpha(0,.12)<20)
  assert.ok(beamAlpha(.49,-.15)<beamAlpha(-.49,-.15))
  assert.equal(beamAlpha(1,.1),255)
})
test('the two beams track the steering and the unmasked beam aims lower',()=>{
  for(const main of [true,false]){
    assert.ok(beamAim(main,1,true).x<beamAim(main,0,true).x)
    assert.ok(beamAim(main,-1,true).x>beamAim(main,0,true).x)
  }
  assert.ok(beamAim(true,0,false).y<beamAim(true,0,true).y)
  assert.deepEqual(beamAim(true,9,true),beamAim(true,1,true))
})
test('only the bright main beam casts shadows and the lightweight mode still lights the road',()=>{
  assert.deepEqual(beamMode(0,true),{main:0,fill:0,shadow:false})
  assert.equal(beamMode(42,true).shadow,false)
  assert.equal(beamMode(285,true).shadow,true)
  const simple=beamMode(285,false)
  assert.equal(simple.shadow,false)
  assert.ok(simple.main>simple.fill&&simple.fill>0)
})
