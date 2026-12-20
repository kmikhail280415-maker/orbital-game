import {progress} from './progress.js'
import * as T from './engine.js'
import {choices,storageKey} from './appearance.js'
import {gamePointer,gameViewport} from './landscape.js'

export function wardrobe({driver,render,makeTexture,canOpen,sync}){
  const $=id=>document.getElementById(id)
  const panel=$('wardrobe'),stage=$('fitting'),{appearance,body}=driver
  const studio=new T.Scene(),lens=new T.PerspectiveCamera(32,1,.1,10)
  const key=new T.DirectionalLight(0xffeadb,2.2),rim=new T.DirectionalLight(0x90caff,3)
  key.position.set(2,3,4);rim.position.set(-2,2,-2)
  studio.add(key,rim,new T.HemisphereLight(0xf4f7ff,0xffcabb,1.45))
  studio.background=makeTexture(512,512,g=>{
    const sky=g.createRadialGradient(140,205,0,140,205,340)
    sky.addColorStop(0,'#60758b');sky.addColorStop(.77,'#182537');sky.addColorStop(1,'#0c131f')
    g.fillStyle=sky;g.fillRect(0,0,512,512)
    g.translate(140,448);g.scale(1,.24)
    const floor=g.createRadialGradient(0,0,0,0,0,88)
    floor.addColorStop(0,'#020611cf');floor.addColorStop(1,'#02061100')
    g.fillStyle=floor
    g.fillRect(-90,-90,180,180)
  })
  let previous,angle,drag
  function draw(){
    if(panel.hidden)return
    const {width,height}=gameViewport()
    lens.aspect=width/height
    lens.setViewOffset(width,height,width*.225,0,width,height)
    lens.position.set(0,1.03,4.12);lens.lookAt(0,.89,0)
    body.rotation.y=angle
    render.render(studio,lens)
  }
  const rows=choices.map(([label,colors],i)=>{
    const row=document.createElement('div')
    row.setAttribute('role','group');row.setAttribute('aria-label',label)
    row.textContent=label;$('colors').append(row)
    return colors.map((color,j)=>{
      const b=document.createElement('button')
      b.style.background=color;b.setAttribute('aria-label',label+' '+(j+1))
      b.onclick=()=>{const next=appearance.style.slice();next[i]=j;select(next)}
      row.append(b);return b
    })
  })
  function select(next){
    appearance.apply(next)
    rows.forEach((row,i)=>row.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===next[i]))))
    draw()
  }
  function open(){
    if(!canOpen())return
    previous={parent:body.parent,pos:body.position.clone(),rotation:body.rotation.clone(),style:appearance.style.slice()}
    panel.hidden=false;angle=-.24
    studio.add(body);body.position.set(0,0,0);driver.climb(1)
    sync();select(previous.style);$('saveStyle').focus()
  }
  function close(save){
    if(panel.hidden)return
    if(save){
      try{progress.setItem(storageKey,JSON.stringify(appearance.style))}
      catch{$('saveStyle').textContent='Только на сеанс'}
    }else appearance.apply(previous.style)
    previous.parent.add(body);body.position.copy(previous.pos);body.rotation.copy(previous.rotation)
    document.activeElement?.blur()
    panel.hidden=true;drag=null;sync()
  }
  $('character').onclick=open
  $('saveStyle').onclick=()=>close(true)
  $('cancelStyle').onclick=()=>close(false)
  $('randomStyle').onclick=()=>select(choices.map(([,colors])=>Math.floor(Math.random()*colors.length)))
  $('turnModel').onclick=()=>{angle+=Math.PI/2;draw()}
  stage.onpointerdown=e=>{
    if(e.target!==stage)return
    drag={x:gamePointer(e).x,id:e.pointerId};stage.setPointerCapture(e.pointerId)
  }
  stage.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return
    const x=gamePointer(e).x;angle+=(x-drag.x)*.016;drag.x=x;draw()
  }
  stage.onlostpointercapture=()=>{drag=null}
  return {open,draw,cancel:()=>close(false)}
}
