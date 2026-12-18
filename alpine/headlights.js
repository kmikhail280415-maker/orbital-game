const clamp=(value,lo,hi)=>Math.min(hi,Math.max(lo,value))
const smooth=(lo,hi,x)=>{
  const t=clamp((x-lo)/(hi-lo),0,1)
  return t*t*(3-2*t)
}

// Canvas coordinates are positive down. The cutoff steps up toward the
// right-hand shoulder, with a wide pool and a softly fading foreground.
export function beamAlpha(x,y){
  const cutoff=-.10-.105*smooth(.06,.77,x)
  const edge=smooth(cutoff-.018,cutoff+.024,y)
  const lobe=Math.exp(-(((x-.08)/.76)**2+((y-.08)/.45)**2))
  const side=1-smooth(.66,.96,Math.abs(x))
  const bottom=1-smooth(.65,.97,y)
  return Math.round(255*(1-clamp(edge*lobe*side*bottom,0,1)))
}

export function beamAim(main,turn,masked){
  const steer=clamp(turn,-1,1)
  // Positive steering turns the car to its left in this game.
  if(main)return {x:-.88-4.9*steer,y:masked?-1.72:-2.6,z:-39}
  return {x:2.40-3.8*steer,y:-2.23,z:-26}
}

export function beamMode(power,canShade){
  return {
    main:power*(canShade?1.30:1.12),
    fill:power*(canShade?.41:.57),
    shadow:canShade&&power>=67
  }
}
