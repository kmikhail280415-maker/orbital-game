import assert from 'node:assert/strict'
import {test} from 'node:test'
import {shouldRotate,gameViewport,gamePointer,startLandscape} from '../alpine/landscape.js'
test('only a phone held in portrait gets the landscape fallback',()=>{
  assert.equal(shouldRotate({mobile:true,width:390,height:844}),true)
  assert.equal(shouldRotate({mobile:true,width:844,height:390}),false)
  assert.equal(shouldRotate({mobile:false,width:760,height:900}),false)
})
test('both the canvas and pointer axes follow the landscape transformation',()=>{
  const touch={clientX:355,clientY:711}
  assert.deepEqual(gamePointer(touch,true),{x:711,y:-355})
  assert.deepEqual(gamePointer(touch,false),{x:355,y:711})
  const doc={documentElement:{classList:{contains:()=>true}},body:{clientWidth:819,clientHeight:390}}
  assert.deepEqual(gameViewport({innerWidth:390,innerHeight:844},doc),{width:819,height:390,rotated:true})
})
test('entering the game rotates immediately and a physical rotation removes the fallback',()=>{
  const listeners=new Map(),changes=[]
  let cls=false
  const doc={documentElement:{classList:{contains:()=>cls,toggle:(_,on)=>{cls=on}}}}
  const win={innerWidth:390,innerHeight:844,navigator:{maxTouchPoints:1},matchMedia:()=>({matches:true}),
    addEventListener:(e,f)=>listeners.set(e,f),dispatchEvent:e=>changes.push(e.type)}
  startLandscape(win,doc)
  assert.equal(cls,true)
  win.innerWidth=844;win.innerHeight=390;listeners.get('resize')()
  assert.equal(cls,false)
  assert.deepEqual(changes,['gameviewportchange','gameviewportchange'])
})
