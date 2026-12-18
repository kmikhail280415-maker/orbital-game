import * as T from './engine.js'
import {CITY,onStreet} from './city-map.js'
import {Surfaces} from './city-geometry.js'

const alloy=0x364048,post=0x474f51,caseColor=0x182027
const white=0xeeeeeb,yellow=0xe7b45f
const signalColors=['#28ffd5','#ffb733','#ff3d24']
const lamps=[0x16ffc0,0xffb73d,0xff3620]
const {x:xs,z:zs,half}=CITY

// Each street has a brief amber phase, then both directions are red.
export function signalPhase(seconds,cross=false){
  const t=((seconds+(cross?16:0))%32+32)%32
  return t<12?0:t<15?1:2
}

function markings(scene,roadtex){
  const paint=new Surfaces()
  function mark(x,z,w,d,color){
    const a=x-w*.5,b=z-d*.5,c=x+w*.5,e=z+d*.5
    paint.ground(a,b,c,e,.006,color,a/2,b/2,c/2,e/2)
  }
  function lanes(x,z,length,cross){
    for(const s of [-1,1]){
      const edge=s*(half-.59),middle=s*.15
      if(cross){
        mark(x,z+edge,length+4.2,.116,white)
        mark(x,z+middle,length,.117,yellow)
      }else{
        mark(x+edge,z,.116,length+4.2,white)
        mark(x+middle,z,.117,length,yellow)
      }
    }
  }
  for(const x of xs)for(let j=1;j<zs.length;j++)
    lanes(x,(zs[j-1]+zs[j])/2,zs[j]-zs[j-1]-19.6,false)
  for(const z of zs)for(let i=1;i<xs.length;i++)
    lanes((xs[i-1]+xs[i])/2,z,xs[i]-xs[i-1]-19.6,true)
  const north=zs[0]-9.8
  lanes(0,north-65,130,false)
  for(const x of xs)for(const z of zs)for(const s of [-1,1]){
    if(onStreet(x,z+s*8)){
      for(let i=-5;i<=5;i++)mark(x+i*.965,z+s*8,.51,2.52,white)
      mark(x+s*2.94,z+s*9.86,5.56,.26,white)
    }
    if(onStreet(x+s*8,z)){
      for(let i=-5;i<=5;i++)mark(x+s*8,z+i*.965,2.52,.51,white)
      mark(x+s*9.86,z-s*2.94,.26,5.56,white)
    }
  }
  // A thin base lets the asphalt texture and water show through worn paint.
  const material=new T.MeshLambertMaterial({map:roadtex,vertexColors:true,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      float wear=texture2D(map,vMapUv).g;
      diffuseColor.rgb*=clamp(.67+wear*1.71,.54,1.0);
      diffuseColor.a*=clamp(.10+wear*4.05,.19,.91);
    `)
  }
  return paint.build(scene,material,false)
}

function crossingSign(makeTexture){
  return makeTexture(192,192,g=>{
    g.fillStyle='#e7edf3';g.fillRect(0,0,192,192)
    g.fillStyle='#1260ad';g.fillRect(6,6,180,180)
    g.fillStyle='#f9f8ee';g.beginPath();g.moveTo(96,17);g.lineTo(180,166);g.lineTo(12,166);g.fill()
    g.fillStyle=g.strokeStyle='#20232a'
    g.beginPath();g.arc(90,73,10,0,Math.PI*2);g.fill()
    g.lineWidth=11;g.lineCap='round';g.lineJoin='round'
    g.beginPath();g.moveTo(75,142);g.lineTo(102,114);g.lineTo(95,88);g.lineTo(78,110);g.lineTo(61,114)
    g.moveTo(102,114);g.lineTo(126,138);g.moveTo(95,88);g.lineTo(115,96);g.lineTo(122,108);g.stroke()
    for(let i=0;i<5;i++)g.fillRect(35+i*26,152,18,6)
  })
}

function signalMaterial(makeTexture){
  const map=makeTexture(288,256,g=>{
    for(let state=0;state<3;state++){
      const x=48+state*96
      g.fillStyle='#161d21';g.fillRect(x-48,0,96,256)
      g.strokeStyle='#73756e';g.lineWidth=3;g.strokeRect(x-45,3,90,250)
      for(let j=0;j<3;j++){
        const y=204-j*76
        g.beginPath();g.fillStyle='#0c0f13';g.arc(x,y,37,0,Math.PI*2);g.fill()
        g.beginPath();g.fillStyle=j===state?signalColors[j]:['#193534','#3d3125','#361e21'][j]
        g.arc(x,y,30,0,Math.PI*2);g.fill()
        if(j===state){
          g.shadowColor=signalColors[j];g.shadowBlur=14;g.fill()
          g.fillStyle='#fffcda';g.beginPath();g.arc(x,y,16,0,Math.PI*2);g.fill()
          g.shadowBlur=0
        }
      }
    }
  })
  map.repeat.x=1/3
  return new T.MeshBasicMaterial({map})
}

function haloTexture(makeTexture){
  return makeTexture(96,96,g=>{
    const fade=g.createRadialGradient(48,48,1,48,48,47)
    fade.addColorStop(0,'#ffffffef');fade.addColorStop(.17,'#ffffff80')
    fade.addColorStop(.47,'#ffffff31');fade.addColorStop(1,'#ffffff00')
    g.fillStyle=fade;g.fillRect(0,0,96,96)
  })
}

export function cityStreets({scene,makeTexture,roadtex}){
  const paint=markings(scene,roadtex)
  const pole=new Surfaces(),bulb=new Surfaces(),signs=new Surfaces()
  const signals=[new Surfaces(),new Surfaces()],halos=[new Surfaces(),new Surfaces()]
  const points=[]
  function lamp(x,z,dx,dz){
    const tx=x+dx*2.63,tz=z+dz*2.63
    pole.tube(x,0,z,x,6.03,z,.109,.057,alloy)
    pole.tube(x,.06,z,x,.55,z,.16,.132,post)
    pole.tube(x,5.93,z,tx,6.16,tz,.066,.051,alloy)
    pole.tube(x,5.47,z,x+dx*1.22,6.04,z+dz*1.22,.029,.031,post,4)
    pole.block(tx,6.12,tz,.8,.165,.335,alloy,dx,dz)
    bulb.block(tx,6.02,tz,.64,.075,.259,0xfff1cf,dx,dz)
    points.push({x:tx,z:tz,y:5.93,dx,dz})
  }
  for(const [i,x] of xs.entries())for(const [j,z] of zs.entries()){
    if(j>0)for(const s of [-1,1])lamp(x+s*6.93,(zs[j-1]+z)/2+s*1.68,-s,0)
    if(i>0)for(const s of [-1,1])lamp((xs[i-1]+x)/2+s*2.1,z+s*6.93,0,-s)
    for(const [cross,sign] of [[0,1],[0,-1],[1,1],[1,-1]]){
      const dx=cross?0:sign,dz=cross?-sign:0
      const atX=(right,depth)=>x+dx*right-dz*depth
      const atZ=(right,depth)=>z+dz*right+dx*depth
      if(!onStreet(atX(0,8),atZ(0,8)))continue
      const sx=atX(6.91,6.97),sz=atZ(6.91,6.97)
      const controlled=(i+j)%2===1
      pole.tube(sx,0,sz,sx,controlled?5.64:3.21,sz,.094,.063,post)
      function face(batch,u,v,height,w,h){
        batch.wall(atX(u-w/2,v),atZ(u-w/2,v),atX(u+w/2,v),atZ(u+w/2,v),height-h/2,height+h/2)
      }
      face(signs,6.91,7.09,2.87,.74,.74)
      if(!controlled)continue
      const tx=atX(2.76,6.97),tz=atZ(2.76,6.97)
      pole.tube(sx,5.59,sz,tx,5.59,tz,.076,.06,post)
      pole.block(tx,4.92,tz,.5,1.29,.29,caseColor,dx,dz)
      face(signals[cross],2.76,7.124,4.92,.495,1.28)
      face(halos[cross],2.76,7.17,4.54,1.79,1.64)
    }
  }
  const gateZ=CITY.exit.z+5
  for(const side of [-1,1]){
    lamp(side*6.92,gateZ+9,-side,0)
    pole.tube(side*5.86,0,gateZ,side*5.86,4.51,gateZ,.132,.113,alloy)
  }
  pole.block(0,4.5,gateZ,11.9,.31,.32,alloy)
  const exitSign=new T.Mesh(new T.PlaneGeometry(5.9,1.2),new T.MeshBasicMaterial({map:makeTexture(512,104,g=>{
    g.fillStyle='#20604a';g.fillRect(0,0,512,104);g.strokeStyle='#eef7ee';g.lineWidth=5;g.strokeRect(8,7,496,90)
    g.fillStyle='#f5fff8';g.font='bold 49px sans-serif';g.textAlign='center';g.fillText('АЛЬПЫ  ↑',256,70)
  })}))
  exitSign.position.set(0,4.32,gateZ+.21);scene.add(exitSign)
  pole.build(scene,new T.MeshLambertMaterial({vertexColors:true}),true)
  bulb.build(scene,new T.MeshBasicMaterial({vertexColors:true}),false,false)
  signs.build(scene,new T.MeshLambertMaterial({map:crossingSign(makeTexture),side:T.DoubleSide}))
  const glow=haloTexture(makeTexture)
  const controls=signals.map((group,i)=>{
    const lampsMaterial=signalMaterial(makeTexture)
    group.build(scene,lampsMaterial,false,false)
    const halo=halos[i].build(scene,new T.MeshBasicMaterial({map:glow,transparent:true,depthWrite:false,opacity:.62}),false,false)
    halo.renderOrder=2
    return {lampsMaterial,halo,phase:-1}
  })
  return {points,glow,paint,update(t,wet){
    let changed=false
    for(const [i,c] of controls.entries()){
      const state=signalPhase(t/1000,i===1)
      c.halo.visible=wet
      if(c.phase===state)continue
      changed=true
      c.phase=state;c.halo.position.y=.38*state
      c.halo.material.color.set(lamps[state]);c.lampsMaterial.map.offset.x=state/3
    }
    return changed
  }}
}
