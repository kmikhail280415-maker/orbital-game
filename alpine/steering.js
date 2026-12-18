export function steeringControl(pad,button,axisPosition){
  let pointer=null,amount=0
  let enabled=false
  try{enabled=localStorage.getItem('alpine.steering')==='slider'}catch{}
  function select(){
    document.body.classList.toggle('analog',enabled)
    button.textContent=enabled?'Руль · Ползунок':'Руль · Стрелки'
    button.setAttribute('aria-pressed',String(enabled))
  }
  select()
  button.onclick=()=>{
    enabled=!enabled
    reset()
    select()
    try{localStorage.setItem('alpine.steering',enabled?'slider':'buttons')}catch{}
  }
  function reset(){
    pointer=null
    amount=0
    pad.style.setProperty('--shift','0px')
    pad.classList.remove('held')
  }
  function move(e){
    if(pointer!==e.pointerId)return
    const box=pad.getBoundingClientRect()
    const {offset,width}=axisPosition?.(e,box)??{offset:e.clientX-box.left,width:box.width}
    const range=Math.max(1,width/2-23)
    const x=Math.max(-1,Math.min(1,(offset-width/2)/range))
    // A small dead zone around center keeps the car straight under a resting thumb.
    amount=Math.abs(x)===1?-x:-Math.sign(x)*Math.pow(Math.max(0,(Math.abs(x)-.07)/.93),1.55)
    pad.style.setProperty('--shift',x*range+'px')
  }
  pad.onpointerdown=e=>{
    if(pointer!==null)return
    pointer=e.pointerId
    pad.setPointerCapture(pointer)
    pad.classList.add('held')
    move(e)
  }
  pad.onpointermove=move
  pad.onlostpointercapture=pad.onpointercancel=pad.onpointerup=e=>{
    if(pointer===e.pointerId)reset()
  }
  return {reset,get axis(){return amount}}
}
