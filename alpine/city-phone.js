import {generator} from './city-geometry.js'

// Draw the wallpaper only once. Nothing on the handset needs a game render loop.
function wallpaper(canvas){
  const g=canvas.getContext('2d'),random=generator(593)
  const sky=g.createLinearGradient(0,0,0,1440)
  for(const [stop,color] of [[0,'#120c38'],[.34,'#652aa0'],[.48,'#da4495'],[.59,'#ff8163'],[.68,'#ffd18b'],[1,'#382353']])sky.addColorStop(stop,color)
  g.fillStyle=sky;g.fillRect(0,0,720,1440)
  for(let i=0;i<340;i++){
    const x=random()*720,y=random()*715
    g.fillStyle='rgba(255,250,242,'+random()*(1-y/750)+')'
    g.beginPath();g.arc(x,y,.4+random()*1.65,0,Math.PI*2);g.fill()
  }
  const sun=g.createRadialGradient(436,782,90,436,782,328)
  sun.addColorStop(0,'#ffba69bd');sun.addColorStop(1,'#ff996000')
  g.fillStyle=sun;g.fillRect(0,430,720,680)
  g.fillStyle='#fff4c3';g.beginPath();g.arc(436,782,115,0,Math.PI*2);g.fill()
  // Distant waterfront in the last light of the day.
  for(let i=0;i<110;i++){
    const x=random()*720,y=478+random()*320
    g.fillStyle=i%3?'#fff1b91a':'#fc618e2b'
    g.beginPath();g.ellipse(x,y,10+random()*97,1+random()*4,-.07,0,Math.PI*2);g.fill()
  }
  for(let layer=0;layer<2;layer++){
    for(let x=-4;x<720;){
      const w=13+random()*33,h=(.35+Math.abs(x-450)/335)*random()*195+25
      const y=902-h+layer*32
      g.fillStyle=layer?'#372057':'#78336b'
      g.fillRect(x,y,w,912-y)
      g.fillRect(x+w*.2,y-7,w*.58,9)
      if(random()>.6)g.fillRect(x+w*.35,y-28,2,28)
      g.fillStyle='#ffcc89ba'
      for(let j=x+4;j<x+w-4;j+=7)for(let k=y+7;k<902;k+=10)
        if(random()<.24)g.fillRect(j,k,4,3)
      x+=w+random()*6
    }
  }
  const sea=g.createLinearGradient(0,900,0,1440)
  sea.addColorStop(0,'#fa7694');sea.addColorStop(.32,'#743a91');sea.addColorStop(1,'#140d35')
  g.fillStyle=sea;g.fillRect(0,900,720,540)
  for(let i=0;i<1650;i++){
    const y=random()*530,x=random()*720
    g.fillStyle=Math.abs(x-430)<random()*(115+y*.23)?'#ffcd878c':'#21155066'
    g.fillRect(x,900+y,3+random()*48,1+random()*3)
  }
  function palm(x,y,scale,lean){
    g.save();g.translate(x,y);g.scale(scale,scale)
    g.fillStyle='#0d0924';g.strokeStyle='#0d0924'
    g.beginPath();g.moveTo(-8,0);g.quadraticCurveTo(lean*.4,350,lean-28,1020)
    g.lineTo(lean+28,1020);g.quadraticCurveTo(lean*.4+14,350,8,0);g.fill()
    for(let n=0;n<14;n++){
      const angle=n*2.4,len=140+random()*122
      const dx=Math.cos(angle)*len,dy=Math.sin(angle)*len*.68-72
      g.lineWidth=4;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(dx/2,dy/2,dx,dy+143);g.stroke()
      for(let j=0;j<62;j++){
        const t=j/62,px=t*dx,py=t*dy+143*t*t
        const h=(28+random()*45)*Math.sin(Math.PI*t)**.65
        for(const side of [-1,1]){
          g.beginPath();g.moveTo(px,py)
          g.lineTo(px+dx*.09+side*h*.24,py+h*(1+side*.55))
          g.lineTo(px+dx*.025,py+(dy+286*t)*.025);g.fill()
        }
      }
    }
    g.restore()
  }
  palm(647,824,.79,115);palm(248,936,.64,-198);palm(85,652,1.21,-86)
  g.fillStyle='#0d0924';g.beginPath();g.moveTo(0,1160)
  g.quadraticCurveTo(180,1250,345,1320);g.lineTo(720,1190);g.lineTo(720,1440);g.lineTo(0,1440);g.fill()

}

export function cityPhone({canOpen,sync}){
  const panel=document.getElementById('phonePanel'),button=document.getElementById('phoneButton')
  const close=document.getElementById('phoneHome')
  const date=new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long'})
  const clock=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit'})
  let timer,painted=false
  function update(){
    const now=new Date()
    document.getElementById('phoneTime').textContent=clock.format(now)
    document.getElementById('phoneDate').textContent=date.format(now)
    timer=setTimeout(update,60000-now.getSeconds()*1000-now.getMilliseconds())
  }
  function toggle(){
    if(panel.hidden){
      if(!canOpen())return
      if(!painted){wallpaper(document.getElementById('phoneArt'));painted=true}
      panel.hidden=false;update()
      close.focus({preventScroll:true})
    }else{
      clearTimeout(timer);panel.hidden=true;close.blur()
    }
    document.body.classList.toggle('calling',!panel.hidden)
    button.setAttribute('aria-expanded',String(!panel.hidden))
    sync()
  }
  button.onclick=close.onclick=toggle
  panel.onclick=e=>{if(e.target===panel)toggle()}
  return {toggle,isOpen:()=>!panel.hidden}
}
