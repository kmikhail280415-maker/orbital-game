import {CanvasTexture,Group,InstancedMesh,MeshBasicMaterial,Object3D,PlaneGeometry,Vector3} from './engine.js'

export function dropImpact(p,dt){
  if(!(p.speed>0)||dt<0)return null
  const hit=(p.y-p.floor)/p.speed
  if(hit<0||hit>dt)return null
  return {x:p.x+hit*p.vx,z:p.z+hit*p.vz,y:p.floor,time:hit}
}
export function rainBudget(lite,reduced,heavy=false){
  if(heavy&&!reduced)return lite?{drops:285,hits:94}:{drops:535,hits:168}
  return reduced?{drops:62,hits:30}:lite?{drops:105,hits:48}:{drops:245,hits:96}
}
function texture(draw){
  const c=document.createElement('canvas');c.width=c.height=64
  const g=c.getContext('2d')
  if(!g)return null
  draw(g)
  return new CanvasTexture(c)
}
export function worldRain(scene,{lite=false,reduced,ground,heavy=false}){
  const mesh=new Group();mesh.visible=false;scene.add(mesh)
  const budget=rainBudget(lite,reduced?.matches,heavy),drops=[],hits=[]
  const streak=texture(g=>{
    const fade=g.createLinearGradient(0,0,0,64)
    fade.addColorStop(0,'#c9def200');fade.addColorStop(.45,'#b7d0e890')
    fade.addColorStop(.88,'#e4f2ffde');fade.addColorStop(1,'#dbeaff20')
    g.fillStyle=fade;g.fillRect(18,0,28,64)
  })
  const ripple=texture(g=>{
    const a=g.createRadialGradient(32,32,12,32,32,32)
    a.addColorStop(0,'#d4e9f700');a.addColorStop(.46,'#c1d8ed00');a.addColorStop(.64,'#def2ff8e');a.addColorStop(.79,'#e2efff42');a.addColorStop(1,'#c8dfec00')
    g.fillStyle=a;g.fillRect(0,0,64,64)
  })
  function layer(map,count,opacity,order){
    const o=new InstancedMesh(new PlaneGeometry(),new MeshBasicMaterial({map,transparent:true,opacity,depthWrite:false}),count)
    o.frustumCulled=false;o.count=0;o.renderOrder=order;mesh.add(o);return o
  }
  if(!streak||!ripple)return {mesh,set(){},update(){}}
  const air=layer(streak,budget.drops,heavy?.60:.58,6),rings=layer(ripple,budget.hits,.69,4),dropsUp=layer(streak,budget.hits*2,.55,5)
  const dummy=new Object3D(),last=new Vector3()
  const N=Math.random
  function seed(context,fill){
    const p=ground(context,N)
    if(heavy){
      const h=fill?.21+N()*7:6+N()*3
      return {x:p.x,y:p.y+h,z:p.z,floor:p.y,receiver:p.receiver,speed:13+N()*9,vx:2.1+N()*1.1,vz:1.35+N()*.45,
        width:.028+N()*.044,length:.29+N()*.52}
    }
    const h=fill ? .4+N()*13 : 9+N()*6
    return {x:p.x,y:p.y+h,z:p.z,floor:p.y,receiver:p.receiver,speed:12+N()*9,vx:.72+N()*.74,vz:.36+N()*.48,width:.015+N()*.034,length:.18+N()*.32}
  }
  function clear(){drops.length=hits.length=0;air.count=rings.count=dropsUp.count=0}
  return {mesh,set(on){mesh.visible=on;clear()},update({camera,center,dt,...context}){
    if(!mesh.visible)return
    dt=Math.max(0,Math.min(.09,dt))
    if(last.distanceToSquared(center)>56*56)clear()
    last.copy(center)
    const origin={center,camera,...context}
    const rightX=1-2*(camera.quaternion.y**2+camera.quaternion.z**2)
    const rightZ=2*(camera.quaternion.x*camera.quaternion.z-camera.quaternion.w*camera.quaternion.y)
    for(let i=0;i<budget.drops;i++){
      let d=drops[i]||(drops[i]=seed(origin,true))
      const impact=dropImpact(d,dt)
      if(impact){
        if(d.receiver){
          if(hits.length>=budget.hits)hits.shift()
          hits.push({...impact,age:-impact.time,max:.16+N()*.20,angle:N()*Math.PI*2})
        }
        d=drops[i]=seed(origin,false)
      }else{
        d.x+=d.vx*dt;d.z+=d.vz*dt;d.y-=d.speed*dt
      }
      dummy.position.set(d.x,d.y+d.length*.44,d.z);dummy.quaternion.copy(camera.quaternion);dummy.rotateZ(heavy?(d.vx*rightX+d.vz*rightZ)/d.speed:.105)
      const distance=heavy?dummy.position.distanceTo(camera.position):10
      const factor=heavy?Math.min(1.68,Math.max(.22,distance/11)):1
      dummy.scale.set(distance<1.6?0:d.width*factor,d.length*factor,1);dummy.updateMatrix();air.setMatrixAt(i,dummy.matrix)
    }
    air.count=drops.length
    let upCount=0
    for(let i=hits.length-1;i>=0;i--){
      const h=hits[i];h.age+=dt
      if(h.age>.32)hits.splice(i,1)
    }
    hits.forEach((h,i)=>{
      const life=h.age/.32,diam=.042+h.max*life
      dummy.position.set(h.x,h.y+.018,h.z);dummy.rotation.set(-Math.PI/2,0,0)
      dummy.scale.set(diam,diam,1);dummy.updateMatrix();rings.setMatrixAt(i,dummy.matrix)
      if(h.age<.13){
        for(const side of [-1,1]){
          const dx=Math.cos(h.angle)*side,dz=Math.sin(h.angle)*side
          const height=Math.max(.012,h.age*1.34-h.age*h.age*7)
          dummy.position.set(h.x+dx*h.age*.5,h.y+height,h.z+dz*h.age*.5)
          dummy.quaternion.copy(camera.quaternion);dummy.rotateZ(side*.43)
          dummy.scale.set(.019,.067,1);dummy.updateMatrix();dropsUp.setMatrixAt(upCount++,dummy.matrix)
        }
      }
    })
    rings.count=hits.length;dropsUp.count=upCount
    for(const o of [air,rings,dropsUp])o.instanceMatrix.needsUpdate=true
  }}
}
