import * as T from './engine.js'
import {Surfaces} from './city-geometry.js'

const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.48,metalness:.24})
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
  tube(0,.84,0,0,1.33,0,.158,.206,shirt)
  tube(0,1.33,0,0,1.414,0,.206,.084,shirt)
  tube(0,1.4,0,0,1.51,0,.074,.074,skin)
  tube(0,1.47,0,0,1.53,0,.075,.124,skin)
  tube(0,1.53,0,0,1.7,0,.124,.142,skin)
  tube(0,1.67,0,0,1.76,0,.149,.125,hair)
  tube(0,1.76,0,0,1.8,0,.125,.002,hair)
  g.block(0,1.61,.079,.204,.154,.117,hair)
  tube(0,.839,0,0,.86,0,.001,.161,pants)
  tube(0,1.408,0,0,1.411,0,.09,.001,shirt)
  for(const s of [-1,1])g.block(s*.132,1.59,.005,.026,.057,.049,skin)
  g.block(0,1.54,-.109,.045,.007,.017,0x743933)
  if(n%4===1)g.block(0,1.633,-.122,.246,.058,.033,dark)
  g.block(0,1.599,-.126,.036,.05,.033,skin)
  g.block(0,1.534,-.115,.061,.01,.022,0x622f29)
  if(role==='police'||role==='delivery'){
    g.block(0,1.77,-.036,.296,.094,.34,shirt)
    g.block(0,1.721,-.178,.26,.021,.12,dark)
    g.block(.095,1.29,-.176,.054,.07,.027,0xffd66d)
    if(role==='delivery')g.block(0,1.15,.24,.42,.48,.28,0xd22a30)
  }else if(n%3===0)g.block(0,1.51,.119,.265,.42,.12,hair)
  for(const s of [-1,1]){
    g.block(.05*s,1.628,-.118,.031,.017,.021,dark)
    let start=g.positions.length
    tube(s*.188,1.324,0,s*.256,1.083,0,.077,.059,shirt)
    tube(s*.256,1.083,0,s*.265,.83,-.073,.057,.04,skin)
    g.block(s*.265,.8,-.084,.082,.102,.088,skin)
    joints.push({start,end:g.positions.length,s,arm:true,pivot:1.32})
    start=g.positions.length
    tube(s*.091,.9,0,s*.103,.497,0,.095,.078,pants)
    tube(s*.103,.497,0,s*.11,.096,0,.078,.057,pants)
    g.block(s*.11,.073,-.052,.145,.114,.262,dark)
    g.block(s*.11,.02,-.052,.148,.032,.264,0xcfcac4)
    joints.push({start,end:g.positions.length,s,arm:false,pivot:.9})
  }
  const mesh=g.build(scene,material,true)
  mesh.frustumCulled=false
  const pos=mesh.geometry.attributes.position
  let phase=n
  function animate(stride,seated=0){
    phase+=stride*4.6
    for(const {start,end,s,arm,pivot} of joints){
      const angle=seated*(arm?.52:1.36)+(stride?Math.sin(phase)*s*(arm?-.39:.55):0)
      const c=Math.cos(angle),v=Math.sin(angle)
      for(let i=start;i<end;i+=3){
        const y=g.positions[i+1]-pivot,z=g.positions[i+2]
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
