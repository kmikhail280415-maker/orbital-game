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

export function gamePointer(event,rotated=document.documentElement.classList.contains('landscape-game')){
  return rotated?{x:event.clientY,y:-event.clientX}:{x:event.clientX,y:event.clientY}
}

export function startLandscape(win=window,doc=document){
  const root=doc.documentElement,coarse=win.matchMedia('(pointer: coarse)')
  let key=''
  function sync(){
    const touch=(win.navigator.maxTouchPoints||0)>0||coarse.matches
    const r=stageLayout({...visible(win),mobile:touch})
    const next=[r.width,r.height,r.centerX,r.centerY,r.rotated,touch].join(':')
    if(next===key)return
    key=next
    root.classList.toggle('landscape-game',r.rotated)
    root.classList.toggle('touch-game',touch)
    root.classList.toggle('short-game',r.height<505)
    for(const [name,value] of [['width',r.width],['height',r.height],['cx',r.centerX],['cy',r.centerY]])
      root.style.setProperty('--game-'+name,value+'px')
    root.style.setProperty('--game-rotation',r.rotated?'90deg':'0deg')
    win.dispatchEvent(new Event('gameviewportchange'))
  }
  sync()
  win.addEventListener('resize',sync)
  win.addEventListener('pageshow',sync)
  win.visualViewport?.addEventListener('resize',sync)
  win.visualViewport?.addEventListener('scroll',sync)
  win.screen?.orientation?.addEventListener?.('change',sync)
  return sync
}
