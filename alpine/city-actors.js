import * as T from './engine.js'
import {Surfaces} from './city-geometry.js'

const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.78,metalness:.025})
const dark=0x161b25

// A single mesh per pedestrian. Rotate each limb about its shoulder or hip
// in the bind pose so the same geometry also works for seated passengers.
export function citizen(scene,n,role){
  const g=new Surfaces(),joints=[]
  const skin=[0x9f6041,0xd19773,0x75462d,0xe2af8c][n%4]
  const shirt=role==='police'?0x17325b:role==='delivery'?0xf53432:[0xd89340,0x538b95,0x99414d,0xf1e4c8,0x5e6679,0x566840,0x6f5092][n%7]
  const pants=[0x293751,0x20212a,0x584c43][n%3]
  const hair=[0x231e20,0x512f22,0x211611,0xa47245,0x272328][n%5]
  const tube=(x,y,z,X,Y,Z,r,R,col)=>g.tube(x,y,z,X,Y,Z,r,R,col,9)
  // Elliptical horizontal sections, from hem to shoulders and jaw to crown.
  function contour(levels,color){
    for(let k=1;k<levels.length;k++){
      const point=([y,x,z,d=0],i)=>[x*Math.sin(i*Math.PI/8),y,d+z*Math.cos(i*Math.PI/8)]
      const a=levels[k-1],b=levels[k]
      for(let i=0;i<16;i++)g.quad(point(a,i),point(a,i+1),point(b,i+1),point(b,i),color)
    }
  }
  const jacket=n%2===0||role==='police'
  contour([[.83,.165,.132],[.98,.171,.123],[1.1,.149,.113],[1.28,.197,.133],[1.345,.204,.11],[1.404,.084,.083]],shirt)
  tube(0,1.38,0,0,1.54,0,.075,.064,skin)
  contour([[1.465,.039,.048,-.05],[1.515,.09,.096,-.025],[1.59,.12,.128],[1.68,.123,.136],[1.73,.107,.112]],skin)
  contour([[1.666,.128,.142],[1.706,.135,.155],[1.761,.109,.129],[1.793,.058,.07],[1.798,.001,.001]],hair)
  tube(0,1.49,.077,0,1.71,.056,.068,.105,hair)
  tube(0,.839,0,0,.88,0,.001,.161,pants)
  tube(0,1.377,0,0,1.408,0,.104,.081,jacket?dark:shirt)
  if(jacket){
    tube(0,.88,-.133,0,1.35,-.124,.008,.009,0xcbd2d4)
    g.block(.095,1.245,-.114,.092,.069,.012,shirt)
    g.block(.095,1.28,-.117,.094,.011,.014,dark)
  }else if(n%5!==1){
    g.block(0,1.15,.167,.312,.385,.173,dark)
    g.block(0,1.09,.254,.26,.17,.055,pants)
    for(const s of [-1,1])tube(.128*s,1.36,-.081,.136*s,.99,-.068,.025,.018,dark)
  }
  for(const s of [-1,1]){
    tube(s*.114,1.555,.006,s*.117,1.627,0,.014,.021,skin)
    tube(s*.027,1.646,-.13,s*.083,1.64,-.1,.007,.006,hair)
    g.block(.05*s,1.615,-.118,.041,.016,.013,0xf3e5d6)
    g.block(.05*s,1.615,-.127,.015,.016,.01,dark)
    if(n%4===1)g.block(s*.057,1.615,-.137,.097,.052,.016,dark)
  }
  if(n%4===1)g.block(0,1.625,-.144,.031,.008,.012,dark)
  tube(0,1.63,-.121,0,1.572,-.139,.009,.019,skin)
  g.block(0,1.535,-.123,.054,.009,.014,0x773e32)
  if(n%4===2&&!role){
    tube(0,1.687,0,0,1.788,0,.148,.131,pants)
    g.block(0,1.702,-.146,.228,.019,.166,pants)
  }
  if(role==='police'||role==='delivery'){
    g.block(0,1.77,-.036,.296,.094,.34,shirt)
    g.block(0,1.721,-.178,.26,.021,.12,dark)
    g.block(.095,1.29,-.176,.054,.07,.027,0xffd66d)
    if(role==='delivery')g.block(0,1.15,.24,.42,.48,.28,0xd22a30)
  }else if(n%3===0)g.block(0,1.51,.119,.265,.42,.12,hair)
  for(const s of [-1,1]){
    let start=g.positions.length
    tube(s*.188,1.324,0,s*.256,1.083,0,.077,.059,shirt)
    const elbow=g.positions.length
    tube(s*.256,1.083,0,s*.265,.83,-.073,.057,.04,jacket?shirt:skin)
    tube(s*.265,.861,-.06,s*.265,.838,-.069,.045,.046,s===1?dark:shirt)
    g.block(s*.265,.8,-.084,.082,.102,.088,skin)
    joints.push({start,end:g.positions.length,s,arm:true,pivot:1.32,split:elbow})
    start=g.positions.length
    tube(s*.091,.9,0,s*.103,.497,0,.095,.078,pants)
    const knee=g.positions.length
    tube(s*.103,.497,0,s*.11,.096,0,.078,.057,pants)
    g.block(s*.11,.073,-.052,.145,.114,.262,dark)
    g.block(s*.11,.108,-.093,.149,.041,.063,shirt)
    g.block(s*.11,.02,-.052,.148,.032,.264,0xcfcac4)
    joints.push({start,end:g.positions.length,s,arm:false,pivot:.9,split:knee})
  }
  const mesh=g.build(scene,material,true)
  mesh.scale.set(1+(n%3-1)*.085,1+(n%5-2)*.028,1)
  mesh.frustumCulled=false
  const pos=mesh.geometry.attributes.position
  let phase=n
  function animate(stride,seated=0){
    phase+=stride*4.6
    for(const {start,end,s,arm,pivot,split} of joints){
      const swing=stride?Math.sin(phase)*s:0
      const angle=seated*(arm?.52:1.36)+swing*(arm?-.33:.42)
      const bend=arm?.2+.25*Math.max(0,-swing):-1.36*seated-(stride?.68*Math.max(0,s*Math.cos(phase)):.035)
      const joint=arm?1.083:.497,C=Math.cos(bend),S=Math.sin(bend)
      const c=Math.cos(angle),v=Math.sin(angle)
      for(let i=start;i<end;i+=3){
        let y=g.positions[i+1],z=g.positions[i+2]
        if(i>=split){
          const dy=y-joint
          y=joint+dy*C-z*S;z=dy*S+z*C
        }
        y-=pivot
        pos.array[i+1]=pivot+y*c-z*v
        pos.array[i+2]=y*v+z*c
      }
    }
    pos.needsUpdate=true
  }
  return {mesh,animate}
}

export function handgun(parent,long){
  const g=new Surfaces()
  g.block(0,0,-.07,.067,.073,long?.47:.24,0x313139)
  g.block(0,.037,-.075,.047,.019,long?.42:.21,0x75767e)
  g.block(0,-.08,0,.048,.145,.068,0x19191d)
  g.block(0,.059,-.15,.015,.019,.018,0xff7624)
  if(long)g.block(0,-.11,-.14,.046,.19,.072,dark)
  return g.build(parent,material)
}
