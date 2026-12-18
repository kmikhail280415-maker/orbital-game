import assert from 'node:assert/strict'
import {test} from 'node:test'
import {puddleAt,splashRate,reflectionBudget,clipProjection} from '../alpine/rain-drive.js'
test('puddles are deterministic, local, and limited to 0–1',()=>{
  const v=[]
  for(let z=-200;z<200;z++)v.push(puddleAt(2.4,z))
  assert.deepEqual(v,Array.from({length:400},(_,i)=>puddleAt(2.4,i-200)))
  assert.ok(v.every(a=>a>=0&&a<=1))
  assert.ok(v.some(a=>a===0)&&v.some(a=>a>.9))
})
test('wheel spray needs both a puddle and moving wheels; it is bounded and works in reverse',()=>{
  assert.equal(splashRate(false,30,1),0)
  assert.equal(splashRate(true,0,1),0)
  assert.equal(splashRate(true,30,.2),0)
  assert.ok(splashRate(true,35,.9)>splashRate(true,15,.9))
  assert.equal(splashRate(true,-12,.9),splashRate(true,12,.9))
  assert.equal(splashRate(true,120,1),250)
})
test('reflection targets keep aspect ratio within a bounded render budget',()=>{
  assert.deepEqual(reflectionBudget(1920,1080),[569,320])
  assert.deepEqual(reflectionBudget(844,390),[338,156])
  assert.deepEqual(reflectionBudget(390,844),[148,320])
})
test('oblique clipping modifies only the depth row and rejects degenerate planes',()=>{
  const matrix=[1,0,0,0,0,1,0,0,0,0,-1.01,-1,0,0,-.16,0]
  const old=[...matrix]
  assert.equal(clipProjection(matrix,0,.95,-.2,-1),true)
  assert.ok(matrix.every(Number.isFinite))
  for(let i=0;i<16;i++)if(![2,6,10,14].includes(i))assert.equal(matrix[i],old[i])
  assert.equal(clipProjection(matrix,0,0,0,0),false)
})

test('the real Three.js camera and materials build one reflection pass and restore the renderer',async()=>{
  const T=await import('../alpine/engine.js')
  const {rainyRoad}=await import('../alpine/rain-drive.js')
  const scene=new T.Group(),asphalt=new T.Group(),other=new T.Group()
  scene.add(asphalt,other)
  const records=[]
  const original={name:'previous render target'}
  const r={
    active:original,domElement:{clientWidth:1200,clientHeight:700},shadowMap:{autoUpdate:true},
    getRenderTarget(){return this.active},setRenderTarget(target){this.active=target},
    clear(){records.push('clear')},
    render(graph,cam){
      assert.equal(graph,scene)
      assert.equal(cam.position.y,-3)
      assert.equal(asphalt.visible,false)
      assert.equal(other.visible,false)
      assert.equal(this.shadowMap.autoUpdate,false)
      assert.ok(cam.projectionMatrix.elements.every(Number.isFinite))
      records.push('render')
    }
  }
  const camera=new T.PerspectiveCamera(55,1200/700,.08,2400)
  camera.position.set(.2,3,6)
  camera.lookAt(0,1,-3)
  const frame={p:new T.Vector3(),r:new T.Vector3(1,0,0),dir:new T.Vector3(0,0,-1)}
  const effect=rainyRoad({T,renderer:r,scene,map:null,enabled:true})
  const shader={vertexShader:'#include <project_vertex>',fragmentShader:'#include <opaque_fragment>',uniforms:{}}
  effect.material.onBeforeCompile(shader)
  assert.match(shader.vertexShader,/\bwetWorld=/)
  assert.match(shader.fragmentShader,/texture2D\(wetMap/)
  effect.draw({camera,asphalt,hide:[other],frame,time:100})
  effect.draw({camera,asphalt,hide:[other],frame,time:110})
  assert.deepEqual(records,['clear','render'])
  assert.equal(r.active,original)
  assert.equal(r.shadowMap.autoUpdate,true)
  assert.equal(asphalt.visible,true)
  assert.equal(other.visible,true)
  assert.equal(shader.uniforms.wetReady.value,1)
  assert.equal(shader.uniforms.wetTick.value,.11)
  effect.draw({camera,asphalt,hide:[other],frame,time:500,unchanged:true})
  assert.equal(shader.uniforms.wetTick.value,.5)
  assert.deepEqual(records,['clear','render'])
  effect.draw({camera,asphalt,hide:[other],frame,time:510,unchanged:true,force:true})
  assert.deepEqual(records,['clear','render','clear','render'])
})
