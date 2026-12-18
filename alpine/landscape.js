export function shouldRotate({mobile,width,height}){
  return Boolean(mobile&&height>width)
}

export function gameViewport(win=window,doc=document){
  const rotated=doc.documentElement.classList.contains('landscape-game')
  const w=win.innerWidth,h=win.innerHeight
  return rotated
    ? {width:doc.body.clientWidth||h,height:doc.body.clientHeight||w,rotated}
    : {width:w,height:h,rotated}
}

export function gamePointer(event,rotated=document.documentElement.classList.contains('landscape-game')){
  return rotated?{x:event.clientY,y:-event.clientX}:{x:event.clientX,y:event.clientY}
}

export function startLandscape(win=window,doc=document){
  const coarse=win.matchMedia('(pointer: coarse)')
  function sync(){
    const turned=shouldRotate({mobile:(win.navigator.maxTouchPoints||0)>0||coarse.matches,width:win.innerWidth,height:win.innerHeight})
    const was=doc.documentElement.classList.contains('landscape-game')
    doc.documentElement.classList.toggle('landscape-game',turned)
    if(was!==turned)win.dispatchEvent(new Event('gameviewportchange'))
  }
  sync()
  win.addEventListener('resize',sync)
  win.addEventListener('pageshow',sync)
  win.screen?.orientation?.addEventListener?.('change',sync)
  return sync
}
