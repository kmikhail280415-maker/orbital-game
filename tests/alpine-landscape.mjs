import assert from 'node:assert/strict'
import {test} from 'node:test'
import {shouldRotate,stageLayout,gameViewport,gamePointer,startLandscape} from '../alpine/landscape.js'
import {cameraSpec} from '../alpine/city-camera.js'
test('phone portrait yields a centered landscape stage; real landscape does not rotate',()=>{
  assert.equal(shouldRotate({mobile:true,width:390,height:844}),true)
  assert.deepEqual(stageLayout({mobile:true,width:390,height:844,left:12,top:5}),{width:844,height:390,centerX:207,centerY:427,rotated:true})
  assert.deepEqual(stageLayout({mobile:true,width:844,height:390}),{width:844,height:390,centerX:422,centerY:195,rotated:false})
  assert.equal(shouldRotate({mobile:false,width:760,height:900}),false)
})
test('the renderer uses actual stage dimensions and pointer rotation preserves local axes',()=>{
  const event={clientX:355,clientY:711}
  assert.deepEqual(gamePointer(event,true),{x:711,y:-355})
  const doc={documentElement:{classList:{contains:()=>true}},getElementById:()=>({clientWidth:819,clientHeight:390})}
  assert.deepEqual(gameViewport({innerWidth:390,innerHeight:844},doc),{width:819,height:390,rotated:true})
})
test('the visual viewport resize and physical turn update all stage dimensions',()=>{
  const listeners=new Map(),changes=[],styles=new Map()
  let cls=false;
  const doc={documentElement:{classList:{contains:()=>cls,toggle:(name,on)=>{if(name==='landscape-game')cls=on}},style:{setProperty:(key,v)=>styles.set(key,v)}}}
  const vv={width:390,height:780,offsetLeft:0,offsetTop:0,addEventListener:(e,f)=>listeners.set('viewport:'+e,f)}
  const win={innerWidth:390,innerHeight:844,visualViewport:vv,navigator:{maxTouchPoints:1},matchMedia:()=>({matches:true}),
    addEventListener:(e,f)=>listeners.set(e,f),dispatchEvent:e=>changes.push(e.type)}
  startLandscape(win,doc)
  assert.equal(styles.get('--game-width'),'780px')
  assert.equal(styles.get('--game-cx'),'195px')
  vv.height=750;listeners.get('viewport:resize')()
  assert.equal(styles.get('--game-width'),'750px')
  vv.width=820;vv.height=380;listeners.get('resize')()
  assert.equal(cls,false)
  assert.equal(styles.get('--game-rotation'),'0deg')
  assert.deepEqual(changes,['gameviewportchange','gameviewportchange','gameviewportchange'])
})
test('chase mode remains the default; cockpit uses the driver-side eye point',()=>{
  assert.equal(cameraSpec(false,true,0).cabin,false)
  assert.deepEqual(cameraSpec(true,true,20).eye,[-.346,1.032,.133])
  assert.ok(cameraSpec(true,true,20).fov>cameraSpec(false,true,20).fov)
})
test('locked portrait and reversed grips keep steering and orbit in landscape coordinates',async()=>{
  const {steeringAxis}=await import('../alpine/landscape.js')
  const classes=new Set(),props=new Map(),events={},flip={blur(){}},prev=globalThis.document
  const doc={documentElement:{classList:{contains:k=>classes.has(k),toggle:(k,on)=>on?classes.add(k):classes.delete(k)},
    style:{setProperty:(k,v)=>props.set(k,v)}},getElementById:id=>id==='flipStage'?flip:null}
  const win={navigator:{maxTouchPoints:2},innerWidth:375,innerHeight:812,dispatchEvent(){},
    matchMedia:()=>({matches:false}),addEventListener:(name,fn)=>events[name]=fn,
    screen:{orientation:{lock:async()=>{throw new Error('blocked')}}}}
  try{
    globalThis.document=doc
    startLandscape(win,doc)
    await Promise.resolve()
    assert.equal(props.get('--game-rotation'),'90deg')
    assert.equal(flip.hidden,false)
    const p={clientY:139,clientX:30},box={top:14,left:5,width:50,height:150}
    assert.deepEqual(steeringAxis(p,box),{offset:125,width:150})
    flip.onclick()
    assert.equal(props.get('--game-rotation'),'-90deg')
    assert.deepEqual(steeringAxis(p,box),{offset:25,width:150})
    assert.deepEqual(gamePointer(p),{x:-139,y:30})
    win.innerWidth=812;win.innerHeight=375
    events.orientationchange()
    assert.equal(flip.hidden,true)
    assert.equal(props.get('--game-rotation'),'0deg')
    assert.deepEqual(steeringAxis(p,box),{offset:25,width:50})
  }finally{globalThis.document=prev}
})
