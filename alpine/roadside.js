// The signed angle uses the heading convention of the in-game roadbook.
export function findBends(count, frame){
  const bends=[]
  for(let j=0;j<count;j++){
    const a=frame(j-15).dir,b=frame(j+15).dir
    const angle=Math.atan2(a.z*b.x-a.x*b.z,a.dot(b))
    if(Math.abs(angle)<.47)continue
    const prev=bends.at(-1)
    if(prev&&j-prev.last<30&&angle*prev.angle>0){
      prev.last=j
      if(Math.abs(angle)>Math.abs(prev.angle))Object.assign(prev,{j,angle})
    }else bends.push({j,angle,last:j})
  }
  return bends
}

export function curveSigns(bends,count,step){
  const signs=[]
  const wrap=i=>(i%count+count)%count
  for(const {j,angle} of bends){
    const left=angle>0
    // The first board announces the turn, the second traces a sharp apex.
    const offsets=Math.abs(angle)>=.8?[34,12]:[26]
    for(const metres of offsets){
      signs.push({index:wrap(j-Math.round(metres/step)),left,side:left?1:-1})
    }
  }
  return signs
}
