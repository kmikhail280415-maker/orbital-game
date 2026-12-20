import {generator} from './city-geometry.js'

// Draw the wallpaper only once. Nothing on the handset needs a game render loop.
function wallpaper(canvas){
  const g=canvas.getContext('2d'),random=generator(593)
  const sky=g.createLinearGradient(0,0,0,1440)
  for(const [stop,color] of [[0,'#081633'],[.34,'#485393'],[.48,'#be779d'],[.59,'#ff996b'],[.68,'#ffd18b'],[1,'#382353']])sky.addColorStop(stop,color)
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
  const layers=[
    [810,730,792,715,775,818,786,852,805,718,757,684,742],
    [750,809,820,878,853,898,950,920,878,844,797,823,776],
    [811,838,899,929,973,999,1031,962,965,897,855,901,872],
    [1010,1040,1060,1091,1110,1087,1065,1054,1006,989,963,921,902],
    [952,990,1042,1100,1144,1184,1228,1206,1170,1142,1120,1095,1041]
  ]
  const shades=['#a25170','#723e6b','#493262','#232349','#0a122b']
  layers.forEach((ridge,i)=>{
    g.fillStyle=shades[i];g.beginPath();g.moveTo(0,1440)
    for(let x=0;x<720;x+=2){
      const j=Math.floor(x/60),y=ridge[j]+(ridge[j+1]-ridge[j])*(x%60)/60
      g.lineTo(x,y+Math.sin(x*.13)*3+random()*9)
    }
    g.lineTo(720,1440);g.closePath();g.fill()
    if(i<3)return
    for(let x=0;x<720;x+=3+random()*6){
      const j=Math.floor(x/60),y=ridge[j]+(ridge[j+1]-ridge[j])*(x%60)/60+15
      const h=23+random()**3*(i===3?44:145)
      for(let n=0;n<7;n++){
        const base=y-h*(6-n)*.12,w=h*(.035+n*.019)
        g.beginPath();g.moveTo(x-w,base);g.lineTo(x,base-h*.3);g.lineTo(x+w,base);g.fill()
      }
    }
  })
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
