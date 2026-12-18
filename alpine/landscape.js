export function shouldRotate({mobile,width,height}){
  return Boolean(mobile&&height>width)
}

export function stageLayout({mobile,width,height,left=0,top=0}){
  const rotated=shouldRotate({mobile,width,height})
  return {width:rotated?height:width,height:rotated?width:height,
    centerX:left+width*.5,centerY:top+height*.5,rotated}
}

function visible(win){
  const v=win.visualViewport
  return {width:v?.width>0?v.width:win.innerWidth,height:v?.height>0?v.height:win.innerHeight,
    left:v?.offsetLeft||0,top:v?.offsetTop||0}
}
export function gameViewport(win=window,doc=document){
  const stage=doc.getElementById('driveStage')
  const v=visible(win)
  const rotated=doc.documentElement.classList.contains('landscape-game')
  return {width:stage?.clientWidth|| (rotated?v.height:v.width),
    height:stage?.clientHeight|| (rotated?v.width:v.height),rotated}
}

export function gamePointer(event,rotated=document.documentElement.classList.contains('landscape-game'),
  flipped=globalThis.document?.documentElement.classList.contains('flip-game')){
  if(!rotated)return {x:event.clientX,y:event.clientY}
  const sign=flipped?-1:1
  return {x:sign*event.clientY,y:-sign*event.clientX}
}

export function steeringAxis(event,box){
  const root=document.documentElement
  if(!root.classList.contains('landscape-game'))return {offset:event.clientX-box.left,width:box.width}
  const offset=event.clientY-box.top
  return {offset:root.classList.contains('flip-game')?box.height-offset:offset,width:box.height}
}

export function startLandscape(win=window,doc=document){
  const root=doc.documentElement,coarse=win.matchMedia('(pointer: coarse)')
  const flip=doc.getElementById?.('flipStage'),full=doc.getElementById?.('fullStage')
  const orientation=win.screen?.orientation
  const touch=()=>!!(win.navigator.maxTouchPoints||coarse.matches||win.matchMedia('(any-pointer: coarse)').matches)
  let key='',flipped=false,locked=false
  try{flipped=win.localStorage?.getItem('alpine.flip')==='1'}catch{}
  function sync(){
    const mobile=touch()
    const r=stageLayout({...visible(win),mobile})
    if(flip)flip.hidden=!r.rotated
    if(full){
      full.hidden=!mobile||!doc.fullscreenEnabled||!root.requestFullscreen
      full.textContent=doc.fullscreenElement?'Выйти из полного экрана':'На весь экран'
    }
    const next=[r.width,r.height,r.centerX,r.centerY,r.rotated,mobile,flipped].join(':')
    if(next===key)return
    key=next
    root.classList.toggle('landscape-game',r.rotated)
    root.classList.toggle('flip-game',r.rotated&&flipped)
    root.classList.toggle('touch-game',mobile)
    root.classList.toggle('short-game',r.height<505)
    for(const [name,value] of [['width',r.width],['height',r.height],['cx',r.centerX],['cy',r.centerY]])
      root.style.setProperty('--game-'+name,value+'px')
    root.style.setProperty('--game-rotation',r.rotated?(flipped?'-90deg':'90deg'):'0deg')
    win.dispatchEvent(new Event('gameviewportchange'))
  }
  // Fullscreen Android and installed PWAs may support native orientation lock.
  // CSS always lays out the game immediately, even when the request is denied.
  async function lock(){
    if(!touch()||!orientation?.lock)return
    try{await orientation.lock('landscape');locked=true}catch{}
    sync()
  }
  if(flip)flip.onclick=()=>{
    flipped=!flipped
    try{win.localStorage.setItem('alpine.flip',flipped?'1':'0')}catch{}
    flip.blur()
    sync()
  }
  if(full)full.onclick=async()=>{
    try{
      if(doc.fullscreenElement)await doc.exitFullscreen()
      else{await root.requestFullscreen();await lock()}
    }catch{full.textContent='Полный экран недоступен';return}
    sync()
  }
  function afterTurn(){
    sync()
    // iOS may report the previous visual viewport for a frame after a physical turn.
    win.requestAnimationFrame?.(sync)
    win.setTimeout?.(sync,250)
  }
  sync()
  lock()
  win.addEventListener('resize',sync)
  win.addEventListener('pageshow',event=>{afterTurn();if(event.persisted)lock()})
  win.addEventListener('pagehide',()=>{
    if(locked){try{orientation.unlock?.()}catch{}locked=false}
  })
  win.addEventListener('orientationchange',afterTurn)
  doc.addEventListener?.('fullscreenchange',afterTurn)
  win.visualViewport?.addEventListener('resize',sync)
  win.visualViewport?.addEventListener('scroll',sync)
  orientation?.addEventListener?.('change',afterTurn)
  coarse.addEventListener?.('change',sync)
  return sync
}
