const DRY=Object.freeze({accel:1,brake:1,steer:1})
const WET=Object.freeze({accel:.84,brake:.69,steer:.79})
const RAIN_KEY='alpine.rain'

export function weatherPreference(storage){
  let rain=false
  try{rain=storage().getItem(RAIN_KEY)==='1'}catch{}
  return {
    active:timed=>rain&&!timed,
    toggle(timed){
      if(timed)return false
      rain=!rain
      try{storage().setItem(RAIN_KEY,rain?'1':'0')}catch{}
      return rain
    }
  }
}

export function traction(wet){return wet?WET:DRY}

export function rainStreaks(canvas,{budget=115,reduced}={}){
  const ctx=canvas.getContext('2d'), motion=reduced||{matches:false}
  if(!ctx)return {set(){},draw(){}}
  const frac=x=>x-Math.floor(x)
  const points=Array.from({length:budget},(_,i)=>[
    frac((i+.5)*.618033989),frac((i+.5)*.754877666),frac((i+.5)*.414213562)
  ])
  let wet=false,last=NaN
  return {
    set(on){wet=on;canvas.hidden=!on;last=NaN},
    draw(t,speed){
      if(!wet)return
      const w=canvas.clientWidth,h=canvas.clientHeight
      if(!w||!h)return
      const still=motion.matches
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;last=NaN}
      if(still&&last===0)return
      if(!still&&t-last<29)return
      last=still?0:t
      const count=Math.min(points.length,Math.max(34,Math.round(w*h/8700)))
      const drift=26+Math.min(Math.abs(speed),75)*.45
      ctx.clearRect(0,0,w,h)
      ctx.lineWidth=1
      ctx.lineCap='round'
      for(let group=0;group<3;group++){
        ctx.strokeStyle=['rgba(193,226,255,.30)','rgba(208,237,255,.21)','rgba(190,221,255,.13)'][group]
        ctx.beginPath()
        for(let i=group;i<count;i+=3){
          if(still&&i%2)continue
          const [u,v,p]=points[i],now=still?0:t*.001
          const x=frac(u+now*drift/w)*(w+28)-14
          const y=frac(v+now*(340+200*p)/h)*(h+42)-21
          const len=(9+25*p)*(1+drift/130)
          ctx.moveTo(x,y);ctx.lineTo(x+len*.28,y+len)
        }
        ctx.stroke()
      }
    }
  }
}
