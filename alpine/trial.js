import {progress} from './progress.js'
const key='alpine.lap.v1'
export function clock(seconds){
  const n=Math.floor(seconds*100)
  return Math.floor(n/6000)+':'+String(Math.floor(n/100)%60).padStart(2,'0')+'.'+String(n%100).padStart(2,'0')
}
export function trial(length){
  const sectors=6
  let best=[]
  try{
    const data=JSON.parse(progress.getItem(key))
    if(Array.isArray(data)&&data.length===sectors&&data.every((t,i)=>Number.isFinite(t)&&t>(data[i-1]||0)))best=data
  }catch{}
  return {
    sectors,best,active:false,
    start(){
      Object.assign(this,{active:true,elapsed:0,progress:0,splits:[],record:false,wrong:false})
    },
    advance(dt,meters,wrong){
      if(!this.active||(!this.elapsed&&!meters))return
      this.wrong=wrong
      const target=length*(this.splits.length+1)/sectors
      if(this.progress+meters>=target){
        const split=this.elapsed+dt*(target-this.progress)/meters
        this.splits.push(split)
        if(this.splits.length===sectors){
          this.active=false
          this.elapsed=split
          this.progress=length
          this.record=!this.best.length||split<this.best.at(-1)
          if(this.record){
            this.best=this.splits.slice()
            try{progress.setItem(key,JSON.stringify(this.best))}catch{}
          }
          return
        }
      }
      this.elapsed+=dt
      this.progress+=meters
    }
  }
}
