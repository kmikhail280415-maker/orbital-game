import * as T from './engine.js'
import {CITY_LOTS} from './city-map.js'
import {generator,Surfaces} from './city-geometry.js'

// Each card is a single leafy branch. Offset clusters around a real, tapered
// branch skeleton give the tree volume from a car and in its reflection.
function leafAtlas(makeTexture){
  const random=generator(60733)
  return makeTexture(768,384,g=>{
    for(let i=0;i<2;i++){
      const x=i*384+192
      const clusters=[]
      for(let j=0;j<39;j++){
        const a=j*2.4,r=Math.sqrt(random())*130
        clusters.push({x:x+Math.cos(a)*r,y:193+Math.sin(a)*r,spread:17+random()*40})
      }
      g.lineCap='round';g.strokeStyle='#433b2f'
      for(const cluster of clusters){
        g.beginPath();g.lineWidth=1+random()*1.65
        g.moveTo(x,360);g.quadraticCurveTo(x+random()*40-20,238,cluster.x,cluster.y)
        g.stroke()
      }
      for(const {x:cx,y,spread} of clusters){
        const shade=(338-y)*.21+random()*26
        for(let j=0;j<94;j++){
          const a=random()*Math.PI*2,r=Math.sqrt(random())*spread,dy=Math.sin(a)*r
          const l=29+shade-dy*.58+random()*30
          g.fillStyle='rgb('+Math.round(l*.89)+','+Math.round(l*1.11)+','+Math.round(l*.58)+')'
          g.beginPath()
          g.ellipse(cx+Math.cos(a)*r,y+dy,1.2+random()*2.7,2.6+random()*4.3,random()*3.14,0,Math.PI*2)
          g.fill()
        }
      }
    }
  })
}

export function cityTrees(scene,makeTexture){
  const leaves=new Surfaces(),wood=new Surfaces(),shade=new Surfaces()
  const random=generator(40104)
  const colors=[0xa7c4ac,0xc2c9b0,0x9eb298,0xcab374,0x999e8c]
  function cluster(x,y,z,w,h,angle,tint){
    const u=random()<.5?0:.5
    const dx=Math.cos(angle)*w*.5,dz=Math.sin(angle)*w*.5
    leaves.wall(x-dx,z-dz,x+dx,z+dz,y-h*.5,y+h*.5,tint,u,0,u+.5,1)
  }
  function tree(x,z,height){
    const tint=colors[Math.floor(random()*colors.length)],angle=random()*Math.PI
    const trunk=height*(.30+random()*.14),r=height*.022
    const bend=random()*.3-.15
    wood.tube(x,.105,z,x+bend,trunk,z,r,.64*r,0x5a4b3e,7)
    wood.tube(x+bend,trunk,z,x,height*.82,z+.22,r*.67,.022,0x5a4b3e)
    for(let k=0;k<6;k++){
      const a=angle+k*2.4,w=height*(.18+random()*.08)*(1-k/12)
      const dx=Math.sin(a)*w,dz=Math.cos(a)*w
      const y=trunk+height*(.11+k*.059)
      wood.tube(x+bend,trunk+.11*k,z,x+dx,y,z+dz,.064,.02,0x53493e,4)
      cluster(x+dx,y+height*.105,z+dz,height*.49,height*.41,a+random()*.45,tint)
    }
    cluster(x,height*.824,z,height*.53,height*.47,angle,tint)
    cluster(x,height*.813,z,height*.44,height*.51,angle+1.57,tint)
    shade.ground(x-1.8,z-1.8,x+1.8,z+1.8,.135)
  }
  for(const [i,lot] of CITY_LOTS.entries()){
    const {x,z,w,d,park,buildings}=lot
    if(park){
      for(const sx of [-1,1])for(const sz of [-1,1]){
        tree(x+sx*w*.31,z+sz*d*.3,5.7+random()*4.2)
        tree(x+sx*w*.19,z+sz*d*.2,4.7+random()*1.9)
      }
    }else for(const side of [-1,1]){
      const b=buildings[side<0?0:2]
      const south=z+d/2-2.55,north=b.z+b.d/2+1.62
      if(south>north+2.65&&((i+side)%3!==0||i===26)){
        const px=x+side*(w/2-5.49),pz=(south+north)*.5
        tree(px,pz,5.2+random()*2.6)
        for(let k=-1;k<=1;k++){
          const point=px-side*(2.14+k*.78)
          cluster(point,.59,pz,1.52,1.21,k+.6,0xb1b098)
          cluster(point,.57,pz,1.46,1.17,k+2.1,0xabb597)
        }
      }
    }
  }
  const leafMaterial=new T.MeshBasicMaterial({map:leafAtlas(makeTexture),vertexColors:true,alphaTest:.32,side:T.DoubleSide})
  leaves.build(scene,leafMaterial,true,false)
  wood.build(scene,new T.MeshLambertMaterial({vertexColors:true}),true)
  const map=makeTexture(96,96,g=>{
    const fade=g.createRadialGradient(48,48,0,48,48,48)
    fade.addColorStop(0,'#0b1008db');fade.addColorStop(.43,'#0e20165c');fade.addColorStop(1,'#16241000')
    g.fillStyle=fade;g.fillRect(0,0,96,96)
  })
  shade.build(scene,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),false,false)
}
