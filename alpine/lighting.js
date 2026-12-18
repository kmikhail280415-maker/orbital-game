import {CanvasTexture,SpotLight} from './engine.js'
import {beamAlpha,beamAim,beamMode} from './headlights.js'

const presets=[
  {name:'День',sun:0xffe4c2,power:2.7,sky:0xffffff,ambient:.88,env:.84,fog:0x728fa0,haze:.00125,lamps:0,water:[1,1,1]},
  {name:'Закат',sun:0xff9550,power:3.4,sky:0xffb4a1,ambient:.58,env:.53,fog:0x775c5d,haze:.00135,lamps:42,water:[1,.49,.44]},
  {name:'Ночь',sun:0x8abaff,power:.24,sky:0x243966,ambient:.17,env:.19,fog:0x102044,haze:.00225,lamps:285,water:[.014,.035,.105]}
]

export function lighting({car,model,sun,ambient,scene,dome,lake,red,paint,edgeStud,beamShadows,menu}){
  const lamps=[]
  const lenses=new Set()
  model.traverse(o=>{
    if(o.material?.name==='Projector_Glass')lenses.add(o.material)
  })
  for(const side of [-1,1]){
    const main=side===-1
    const light=new SpotLight(main?0xfff1df:0xffe9d2,0,main?108:61,main?.37:.30,.72,1.05)
    light.position.set(.66*side,.70,-2.36)
    if(main&&beamShadows){
      light.map=lowBeamMap()
      light.shadow.mapSize.set(512,512)
      light.shadow.camera.near=.3
      light.shadow.camera.far=108
      light.shadow.bias=-.0002
      light.shadow.normalBias=.038
    }
    car.add(light,light.target)
    lamps.push(light)
  }

  let weather=false,selected=0
  function apply(index){
    selected=index
    const p=presets[index]
    sun.color.set(p.sun)
    sun.intensity=p.power*(weather?.52:1)
    ambient.intensity=p.ambient*(weather?.88:1)
    scene.environmentIntensity=p.env*(weather?.91:1)
    scene.fog.color.set(weather?[0x647784,0x605161,0x172644][index]:p.fog)
    scene.fog.density=p.haze*(weather?1.66:1)
    dome.material.color.set(weather?[0x768490,0x886b79,0x243655][index]:p.sky)
    lake.material.uniforms.tint.value.set(...p.water.map(x=>x*(weather?.82:1)))
    const lampPower=weather?Math.max(67,p.lamps):p.lamps
    const config=beamMode(lampPower,beamShadows&&!!lamps[0].map)
    lamps.forEach((lamp,i)=>{
      lamp.visible=lampPower>0
      lamp.intensity=i===0?config.main:config.fill
      lamp.castShadow=i===0&&config.shadow
    })
    for(const lens of lenses){
      lens.emissive.set(0xe1f6ff)
      lens.emissiveIntensity=lampPower?2:0
    }
    red.emissive.set(index===2?0xbc1806:0)
    paint.emissive.set(index===2?0x454d54:0)
    edgeStud.emissiveIntensity=index===2?1.75:weather?.95:index===1?.66:.15
    Array.from(menu.children).forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)))
  }
  presets.forEach(({name},index)=>{
    const button=document.createElement('button')
    button.textContent=name
    button.onclick=()=>{
      apply(index)
      try{localStorage.setItem('alpine.light',String(index))}catch{}
    }
    menu.append(button)
  })
  let saved
  try{saved=Number(localStorage.getItem('alpine.light'))}catch{}
  apply(presets[saved]?saved:0)
  const aim=turn=>{
    for(let i=0;i<lamps.length;i++){
      const config=beamAim(i===0,turn,!!lamps[0].map)
      lamps[i].target.position.set(config.x,config.y,config.z)
    }
  }
  aim(0)
  aim.weather=wet=>{weather=wet;apply(selected)}
  return aim
}

// A spotlight map masks the light with black pixels whose alpha is the
// amount to block. The transparent part leaves the lamp's warm tint intact.
function lowBeamMap(){
  const canvas=document.createElement('canvas')
  const size=128
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d')
  if(!ctx)return null
  const image=ctx.createImageData(size,size)
  for(let row=0;row<size;row++)for(let col=0;col<size;col++){
    const x=2*(col+.5)/size-1,y=2*(row+.5)/size-1
    image.data[(row*size+col)*4+3]=beamAlpha(x,y)
  }
  ctx.putImageData(image,0,0)
  return new CanvasTexture(canvas)
}
