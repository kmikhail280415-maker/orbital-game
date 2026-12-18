import assert from 'node:assert/strict'
import {test} from 'node:test'
import {rainStreaks,traction,weatherPreference} from '../alpine/weather.js'
test('rain survives reload, never applies to a timed run and resumes in free drive',()=>{
  const data=new Map()
  const storage=()=>({getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)})
  const first=weatherPreference(storage)
  assert.equal(first.active(false),false)
  assert.equal(first.toggle(false),true)
  const restored=weatherPreference(storage)
  assert.equal(restored.active(false),true)
  assert.equal(restored.active(true),false)
  assert.equal(restored.toggle(true),false)
  assert.equal(restored.active(false),true)
  assert.equal(restored.toggle(false),false)
  assert.equal(weatherPreference(storage).active(false),false)
})
test('storage errors do not prevent weather changes',()=>{
  const fault=weatherPreference(()=>{throw new Error('storage denied')})
  assert.equal(fault.active(false),false)
  assert.equal(fault.toggle(false),true)
  assert.equal(fault.active(true),false)
})
test('dry traction stays unchanged and wet traction reduces acceleration, braking and turning',()=>{
  assert.deepEqual(traction(false),{accel:1,brake:1,steer:1})
  for(const value of Object.values(traction(true)))assert.ok(value>0&&value<1)
  assert.ok(traction(true).brake<traction(true).accel)
})
test('rain layer resets on disable and paints just one still frame in reduced motion',()=>{
  let lines=0
  const context={clearRect(){},beginPath(){},moveTo(){},lineTo(){lines++},stroke(){}}
  const canvas={getContext:()=>context,clientWidth:844,clientHeight:390,width:0,height:0}
  const rain=rainStreaks(canvas,{budget:58,reduced:{matches:true}})
  rain.set(false);rain.draw(0,5)
  assert.equal(lines,0)
  rain.set(true);rain.draw(31,12)
  assert.equal(canvas.hidden,false)
  assert.ok(lines>0)
  const before=lines
  rain.draw(66,60)
  assert.equal(lines,before)
  canvas.clientWidth=390;rain.draw(100,60)
  assert.ok(lines>before)
  rain.set(false)
  assert.equal(canvas.hidden,true)
})
