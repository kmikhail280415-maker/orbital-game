import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {steeringControl} from '../alpine/steering.js'

const read=name=>readFileSync(new URL('../alpine/'+name,import.meta.url),'utf8')
const track=read('index.html'),city=read('city.html')
const button=(html,id)=>html.match(new RegExp('<button[^>]*id="'+id+'"[^>]*>(.*?)</button>'))?.[1]

test('city and track share the same controls, pause labels and style sheets',()=>{
  for(const name of ['drive-ui.css','race.css']){
    for(const html of [city,track])assert.ok(html.includes('href="./'+name+'"'))
  }
  const touch=html=>html.match(/<div id="touch">([\s\S]*?)<\/div>\s*<div id="overlay"/)[1].trim()
  assert.equal(touch(city),touch(track))
  for(const id of ['customize','sound','cam','pause','resume','steerMode','weather','done','photo']){
    assert.notEqual(button(track,id),undefined,id)
    assert.equal(button(city,id),button(track,id),id)
  }
  assert.match(city,/<button id="cam"[^>]*aria-pressed="false"/)
})

test('the shared slider uses the rotated viewport axis and resets when cancelled',()=>{
  const old=globalThis.document
  const classes={toggle(){},add(){},remove(){}}
  globalThis.document={body:{classList:classes}}
  try{
    const css=new Map()
    const pad={classList:classes,style:{setProperty:(k,v)=>css.set(k,v)},setPointerCapture(){},
      getBoundingClientRect:()=>({top:15,left:8,height:150,width:57})}
    const toggle={setAttribute(){}}
    const steering=steeringControl(pad,toggle,(e,b)=>({offset:e.clientY-b.top,width:b.height}))
    const move=(clientY)=>({pointerId:1,clientX:20,clientY})
    pad.onpointerdown(move(159))
    assert.equal(steering.axis,-1)
    pad.onpointermove(move(90))
    assert.equal(Math.abs(steering.axis),0)
    pad.onpointermove(move(15))
    assert.equal(steering.axis,1)
    pad.onpointercancel(move(15))
    assert.equal(steering.axis,0)
    assert.equal(css.get('--shift'),'0px')
  }finally{globalThis.document=old}
})
