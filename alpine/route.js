import {clock} from './trial.js'

export function routeMap({points,length,lap,travel}){
  const $=id=>document.getElementById(id)
  const labels=['Старт у озера','Северный мыс','Верхний перевал','Западный берег','Южный подъём','Долина']
  const n=points.length-1
  const location=p=>[p.x+970,p.z+600]
  const svgPath=points.filter((_,i)=>i%3===0).map(p=>location(p).join(',')).join('L')
  $('roadLine').setAttribute('d','M'+svgPath+'Z')
  const place=(item,p)=>{
    const [x,y]=location(p)
    item.style.left=x/11+'%'
    item.style.top=y/11+'%'
  }
  let selected=0
  const stops=labels.map((label,i)=>{
    const button=document.createElement('button')
    button.textContent=i+1
    button.setAttribute('aria-label',label)
    place(button,points[Math.round(i*n/lap.sectors)])
    button.onclick=()=>select(i)
    $('plot').append(button)
    return button
  })
  function select(i){
    selected=i
    stops.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))
    $('stopName').textContent=labels[i]
    $('stopSection').textContent='СЕКТОР 0'+(i+1)+' / 06'
    const split=lap.best[i]-(lap.best[i-1]||0)
    $('stopBest').textContent=Number.isFinite(split)?'На лучшем круге · '+clock(split):'Время сектора ещё не записано'
  }
  $('travel').onclick=()=>{
    if(lap.active)return
    travel(Math.round(selected*n/lap.sectors))
    $('route').close()
  }
  $('closeRoute').onclick=()=>$('route').close()
  return (index,pos,yaw)=>{
    place($('you'),pos)
    const near=points[Math.round(Math.round(index*lap.sectors/n)*n/lap.sectors)]
    // Offset the arrow toward the lake when it would hide a sector number.
    const overlap=near.distanceTo(pos)<85
    const direction=Math.atan2(-30-pos.z,-420-pos.x)
    $('you').style.marginLeft=overlap?Math.cos(direction)*31+'px':'0'
    $('you').style.marginTop=overlap?Math.sin(direction)*31+'px':'0'
    $('you').style.transform='translate(-50%,-50%) rotate('+(-yaw)+'rad)'
    $('routeLength').textContent=(length/1000).toFixed(2).replace('.',',')+' км · 6 секторов'
    $('travel').hidden=lap.active
    $('raceNote').hidden=!lap.active
    select(lap.active?lap.splits.length:Math.floor(index*lap.sectors/n))
    $('route').showModal()
  }
}
