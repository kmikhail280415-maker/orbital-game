import * as T from './engine.js'
import {CITY_LOTS} from './city-map.js'
import {Surfaces,tiled,generator} from './city-geometry.js'
import {facadeMaterial,shopAtlas,shopUV,stationClock,upperFloors} from './city-facades.js'

const frames=[0xc2beb2,0x54616a,0xbcaa96,0xd0c8b9,0xa8aea9]
const awnings=[0x9e513a,0x194943,0x29364a,0x4d3843]
const tint=[0xf7f4ee,0xd2d3d4,0xeddac9,0xc2c7cb,0xfdfdfb]
const stone=0x8f9393,metal=0x37424c

export function cityArchitecture({scene,makeTexture,environment,grassTex,paving}){
  const shops=new Surfaces(),structure=new Surfaces(),lights=new Surfaces()
  const walls=frames.map(()=>new Surfaces()),pavement=new Surfaces(),lawns=new Surfaces()
  const clocks=new Surfaces(),shadow=new Surfaces(),random=generator(97125)
  function building(b,index,k){
    const {x,z,w,d,h}=b
    const station=index===18&&k===2,market=(index===39&&k===0)||(index===32&&k===2)
    const style=station?4:market?2:b.style
    const finish=frames[style],color=tint[Math.floor(random()*tint.length)]
    const y=4.25,floors=Math.max(2,Math.round((h-y)/3.32))
    const hw=w/2,hd=d/2
    const corners=[[x-hw,z+hd],[x+hw,z+hd],[x+hw,z-hd],[x-hw,z-hd]]
    for(let i=0;i<4;i++){
      const [ax,az]=corners[i],[bx,bz]=corners[(i+1)%4]
      const length=i%2?d:w,dx=(bx-ax)/length,dz=(bz-az)/length
      const xAt=(along,out)=>ax+dx*along-dz*out,zAt=(along,out)=>az+dz*along+dx*out
      function slab(start,end,mid,high,out,depth,paint,batch=structure){
        const center=(start+end)*.5
        batch.block(xAt(center,out),mid,zAt(center,out),end-start,high,depth,paint,dx,dz)
      }
      if(station&&(i===1||i===2)){
        // Clock tower and the cantilevered steel entrance roof.
        const mid=length/2
        slab(mid-2.19,mid+2.19,7.54,6.55,.25,.57,0xb8b09f)
        for(const s of [-1,1])slab(mid+s*2-.15,mid+s*2+.15,7.52,6.56,.47,.32,0x686c6e)
        clocks.wall(xAt(mid-1.76,.545),zAt(mid-1.76,.545),xAt(mid+1.76,.545),zAt(mid+1.76,.545),6.46,9.98)
        slab(mid-2.38,mid+2.38,10.88,.28,.35,1.05,0x43565a)
        slab(0,length,3.43,.18,1.07,2.13,0x284952)
        slab(.17,length-.17,3.36,.055,2.13,.067,0xffdda4,lights)
        for(let j=0;j<length-.7;j+=2.32){
          structure.tube(xAt(j,0),4.82,zAt(j,0),xAt(j,2.07),3.48,zAt(j,2.07),.039,.038,metal,4)
        }
      }
      const start=Math.floor(random()*4)/4
      walls[style].wall(ax,az,bx,bz,y,h,color,start,0,start+Math.round(length/2.76)/4,floors/4)
      if(style===1||style===3||station){
        const width=length/Math.round(length/(station?3.6:5.4))
        for(let u=0;u<length-.1;u+=width)
          slab(u-.09,u+.09,(h+y)*.5,h-y,.045,.17,style===1?0x96a4ac:finish)
      }
      const bays=Math.max(1,Math.round(length/10.5))
      for(let m=0;m<bays;m++){
        const a=length*m/bays,b=length*(m+1)/bays
        const id=station?9:market?8:index===33&&k===0&&i===3?m:Math.floor(random()*8)
        shops.wall(xAt(a,0),zAt(a,0),xAt(b,0),zAt(b,0),.15,y,0xffffff,...shopUV(id))
        slab(a-.18,a+.18,2.18,4.16,.017,.42,finish)
        if((id===0||id===4||market)&&!(i%2&&k===1)){
          const cloth=market?awnings[0]:awnings[(index+k)%4]
          const p=a+.25,q=b-.25
          structure.quad([xAt(p,1.19),3.02,zAt(p,1.19)],[xAt(q,1.19),3.02,zAt(q,1.19)],
            [xAt(q,.03),3.40,zAt(q,.03)],[xAt(p,.03),3.40,zAt(p,.03)],cloth)
          slab(p,q,2.95,.16,1.19,.055,cloth)
          if(market){
            for(let u=p;u<q-.4;u+=.81){
              const v=u+.37
              structure.quad([xAt(u,1.2),3.03,zAt(u,1.2)],[xAt(v,1.2),3.03,zAt(v,1.2)],
                [xAt(v,.03),3.41,zAt(v,.03)],[xAt(u,.03),3.41,zAt(u,.03)],0xeae1c8)
              slab(u,v,2.95,.16,1.222,.018,0xeae1c8)
            }
          }
          slab(p,q,2.89,.022,1.225,.01,0xffd596,lights)
        }
      }
      slab(.09,length-.09,3.51,.048,.015,.10,0xffdf9d,lights)
      // A thin ground contact shadow remains visible on devices without shadow maps.
      shadow.quad([xAt(0,1.2),.129,zAt(0,1.2)],[xAt(length,1.2),.129,zAt(length,1.2)],
        [bx,.129,bz],[ax,.129,az])
    }
    structure.block(x,.20,z,w+.21,.17,d+.21,metal)
    structure.block(x,y+.06,z,w+.57,.24,d+.57,style===1?metal:finish)
    structure.block(x,h+.08,z,w+.42,.36,d+.42,metal)
    if(style===0||style===2)structure.block(x,h-.35,z,w+.55,.19,d+.55,finish)
    if(b.plant){
      structure.block(x,h+1,z,w*.54,1.53,d*.4,stone)
      structure.block(x,h+1.77,z,w*.56,.16,d*.41,metal)
      structure.tube(x+1,h+1,z+1,x+1,h+4.7,z+1,.071,.04,metal)
    }
  }
  function ground(strip,x0,z0,x1,z1,y,scale,color){
    strip.ground(x0,z0,x1,z1,y,color,x0/scale,-z1/scale,x1/scale,-z0/scale)
  }
  for(const [i,lot] of CITY_LOTS.entries()){
    const {x,z,w,d,park,buildings}=lot
    const x0=x-w/2,z0=z-d/2,x1=x+w/2,z1=z+d/2
    ground(pavement,x0,z0,x1,z1,.111,3.6,0xbabdc1)
    for(const sign of [-1,1]){
      const r=x+sign*(w*.5+.04),s=z+sign*(d*.5+.04)
      structure.block(r,.035,z,.22,.17,d+.3,0xb3b7b6)
      structure.block(x,.035,s,w,.17,.22,0xb3b7b6)
    }
    if(park){
      for(const sx of [-1,1])for(const sz of [-1,1]){
        const cx=x+sx*1.6,cz=z+sz*1.6,px=x+sx*(w/2-2.3),pz=z+sz*(d/2-2.3)
        ground(lawns,Math.min(px,cx),Math.min(pz,cz),Math.max(px,cx),Math.max(pz,cz),.13,3.8,0x89ac71)
      }
    }else{
      buildings.forEach((b,k)=>building(b,i,k))
      for(const side of [-1,1]){
        const b=buildings[side<0?0:2],end=b.z+b.d/2+1.62
        if(end<z1-3.6){
          const p=x+side*(w*.5-2.55),q=b.x-side*b.w*.44
          ground(lawns,Math.min(p,q),end,Math.max(p,q),z1-2.55,.131,4.3,0x98b97f)
        }
      }
    }
  }
  clocks.build(scene,new T.MeshBasicMaterial({map:stationClock(makeTexture)}),false,false)
  const municipal=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  structure.build(scene,municipal,true)
  lights.build(scene,new T.MeshBasicMaterial({vertexColors:true}),false,false)
  walls.forEach((wall,i)=>wall.build(scene,facadeMaterial(upperFloors(makeTexture,i),environment),true))
  shops.build(scene,facadeMaterial(shopAtlas(makeTexture),environment,true),true)
  lawns.build(scene,new T.MeshLambertMaterial({vertexColors:true,map:tiled(grassTex)}))
  pavement.build(scene,new T.MeshLambertMaterial({vertexColors:true,map:tiled(paving)}))
  const shade=makeTexture(16,64,g=>{
    const fade=g.createLinearGradient(0,0,0,64)
    fade.addColorStop(0,'#13151ace');fade.addColorStop(.32,'#11162364');fade.addColorStop(1,'#10131900')
    g.fillStyle=fade;g.fillRect(0,0,16,64)
  })
  shadow.build(scene,new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}),false,false)
}
