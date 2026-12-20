import * as T from './engine.js'
import {CITY_LOTS} from './city-map.js'
import {Surfaces,tiled,generator} from './city-geometry.js'
import {gardenWindow,railAtlas,lobbyAtlas,facadeMaterial,shopAtlas,shopUV,stationClock,upperFloors} from './city-facades.js'

const frames=[0xc2beb2,0x54616a,0xbcaa96,0xd0c8b9,0xa8aea9]
const awnings=[0x9e513a,0x194943,0x29364a,0x4d3843]
const tint=[0xf7f4ee,0xd2d3d4,0xeddac9,0xc2c7cb,0xfdfdfb]
const stone=0x8f9393,metal=0x37424c

export function cityArchitecture({scene,makeTexture,environment,grassTex,paving}){
  const shops=new Surfaces(),structure=new Surfaces(),lights=new Surfaces()
  const walls=frames.map(()=>new Surfaces()),pavement=new Surfaces(),lawns=new Surfaces()
  const clocks=new Surfaces(),shadow=new Surfaces(),random=generator(97125)
  const gardens=new Surfaces(),lobby=new Surfaces(),nearby=[]
  const municipal=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const iron=new T.MeshLambertMaterial({map:railAtlas(makeTexture),side:T.DoubleSide,alphaTest:.44})
  function tile(id){
    const u=(id%2)*.5,v=id<2?.5:0
    return [u+.001,v+.001,u+.499,v+.499]
  }
  function building(b,index,k){
    const {x,z,w,d,h}=b
    const detail=new Surfaces(),rail=new Surfaces()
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
        const width=station?length/Math.round(length/3.6):2*length/Math.round(length/2.76)
        for(let u=0;u<length-.1;u+=width)
          slab(u-.09,u+.09,(h+y)*.5,h-y,.045,.17,style===1?0x96a4ac:finish)
      }
      // Only street elevations and the broad courtyard faces have space
      // for projecting balconies. Keep the narrow service alleys clear.
      const street=i===0||i===2||(i===3&&k===0)||(i===1&&k===2)
      const homes=street&&!station&&!market&&style!==1
      const columns=Math.round(length/2.76),pitch=length/columns,level=(h-y)/floors
      const trim=style===2?0xd9c7af:style===3?0xe5dfce:0xd3cfc1
      if(street&&!station){
        for(let row=0;row<floors;row++){
          const base=y+level*row
          if(style===1){
            slab(0,length,base+level*.12,.105,.16,.38,metal,detail)
            continue
          }
          const sill=base+level*[.183,.17,.151,.14,.185][style]
          for(let col=0;col<columns;col++){
            const mid=pitch*(col+.5)
            const balcony=style===3||(style===2?col%3===1:(col+index)%3===0&&row%2===0)
            const width=balcony?pitch*.98:pitch*.82
            const a=mid-width/2,b=mid+width/2
            if(!balcony){
              slab(a,b,sill,.106,.115,.27,trim,detail)
              if(style===0){
                slab(a,b,base+level*.855,.11,.065,.18,trim,detail)
                const paint=[0x264646,0x354457,0x644339][index%3]
                for(const side of [-1,1]){
                  const shutter=mid+side*pitch*.424
                  slab(shutter-pitch*.062,shutter+pitch*.062,base+level*.52,level*.65,.059,.11,paint,detail)
                }
              }
              continue
            }
            const out=style===3?1.02:.74
            slab(a,b,sill,.15,out/2,out+.03,trim,detail)
            slab(a,b,sill+1.04,.054,out,.068,0x343432,detail)
            const type=(row*13+col*2+index+k)%5
            const uv=tile(type<2?1:type===2?2:3)
            const panel=(p,r,q,s,coords)=>rail.wall(xAt(p,r),zAt(p,r),xAt(q,s),zAt(q,s),sill+.06,sill+1.56,0xffffff,...coords)
            panel(a,out,b,out,uv)
            if(!col||style!==3)panel(a,0,a,out,tile(0))
            if(col===columns-1||style!==3)panel(b,out,b,0,tile(0))
          }
        }
        if(style!==1){
          for(const edge of [.16,length-.16])slab(edge-.15,edge+.15,(h+y)/2,h-y,.054,.155,trim,detail)
        }
      }
      let stripStart=.09
      const bays=Math.max(1,Math.round(length/10.5))
      for(let m=0;m<bays;m++){
        const a=length*m/bays,b=length*(m+1)/bays
        const id=station?9:market?8:index===33&&k===0&&i===3?m:Math.floor(random()*8)
        const mid=(a+b)/2
        const entry=homes&&m===0&&(style===3||((index+i+k)%3===0&&b-a>7))
        if(entry){
          const p=mid-2.06,q=mid+2.06
          stripStart=b
          lobby.wall(xAt(p,.015),zAt(p,.015),xAt(q,.015),zAt(q,.015),.15,y,0xffffff,...tile((index+i+k)%4))
          for(const sign of [-1,1]){
            const edge=mid+sign*1.2,lantern=mid+sign*1.58
            slab(edge-.085,edge+.085,1.96,3.55,.09,.21,trim,detail)
            const handle=mid+sign*.071
            slab(handle-.018,handle+.018,1.39,.47,.088,.058,0xdab57b,detail)
            slab(lantern-.095,lantern+.095,2.82,.36,.17,.16,0xffdda1,lights)
            for(const height of [2.61,3.03])slab(lantern-.13,lantern+.13,height,.065,.17,.23,metal,detail)
          }
          slab(p-.12,q+.12,3.78,.125,.34,.74,trim,detail)
          slab(p+.72,q-.72,.169,.11,.265,.58,stone,detail)
          for(const [lo,hi] of [[a,p],[q,b]]){
            gardens.wall(xAt(lo,0),zAt(lo,0),xAt(hi,0),zAt(hi,0),.15,y)
            const c=(lo+hi)/2,r=(hi-lo)*.325
            slab(c-r,c+r,1.09,.095,.127,.28,trim,detail)
            slab(c-r,c+r,3.4,.115,.096,.23,trim,detail)
          }
          continue
        }
        if(street){
          // Match the seams and handles painted in the storefront atlas.
          const at=u=>a+(b-a)*u/768
          for(const pos of [296,382,468])slab(at(pos)-.036,at(pos)+.036,1.67,2.66,.039,.09,metal,detail)
          for(const pos of [370,395])slab(at(pos)-.017,at(pos)+.017,1.6,.48,.111,.045,0xb69e77,detail)
          slab(a,b,3.48,.081,.123,.28,metal,detail)
          slab(at(290),at(478),.171,.115,.18,.4,stone,detail)
        }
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
      if(stripStart<length-.1)slab(stripStart,length-.09,3.51,.048,.015,.10,0xffdf9d,lights)
      // A thin ground contact shadow remains visible on devices without shadow maps.
      shadow.quad([xAt(0,1.2),.129,zAt(0,1.2)],[xAt(length,1.2),.129,zAt(length,1.2)],
        [bx,.129,bz],[ax,.129,az])
    }
    structure.block(x,.20,z,w+.21,.17,d+.21,metal)
    structure.block(x,y+.06,z,w+.57,.24,d+.57,style===1?metal:finish)
    structure.block(x,h+.08,z,w+.42,.36,d+.42,metal)
    if(style===0||style===2)structure.block(x,h-.35,z,w+.55,.19,d+.55,finish)
    if(!station&&(style===0||style===2)){
      const top=h+.27,peak=top+Math.min(2.9,w*.26),r=hw+.29,s=hd+.29
      const ridge=Math.max(.16,s-r*.78),roof=style===2?0x504f52:0x74473a
      const a=[x-r,top,z+s],b=[x+r,top,z+s],c=[x+r,top,z-s],e=[x-r,top,z-s]
      const f=[x,peak,z+ridge],g=[x,peak,z-ridge]
      structure.quad(a,b,f,f,roof);structure.quad(b,c,g,f,roof)
      structure.quad(c,e,g,g,roof);structure.quad(e,a,f,g,roof)
      structure.block(x,peak,z,.17,.14,2*ridge+.18,metal)
      const chimney=x+w*.21
      structure.block(chimney,top+1.43,z,.8,2.87,.67,0x99654e)
      structure.block(chimney,top+2.89,z,.99,.18,.84,stone)
    }else if(b.plant){
      structure.block(x,h+1,z,w*.54,1.53,d*.4,stone)
      structure.block(x,h+1.77,z,w*.56,.16,d*.41,metal)
      structure.tube(x+1,h+1,z+1,x+1,h+4.7,z+1,.071,.04,metal)
    }
    const meshes=[]
    if(detail.indices.length)meshes.push(detail.build(scene,municipal,true))
    if(rail.indices.length)meshes.push(rail.build(scene,iron,true))
    nearby.push({x,z,meshes})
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
  gardens.build(scene,facadeMaterial(gardenWindow(makeTexture),environment),true)
  lobby.build(scene,facadeMaterial(lobbyAtlas(makeTexture),environment,true),true)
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
  return (x,z)=>{
    for(const b of nearby){
      const visible=(x-b.x)**2+(z-b.z)**2<88**2
      for(const mesh of b.meshes)mesh.visible=visible
    }
  }
}
