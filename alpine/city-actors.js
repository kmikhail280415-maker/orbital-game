import * as T from './engine.js'
import {Surfaces} from './city-geometry.js'

const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.48,metalness:.24})
const steel=0xa6b4be,dark=0x161b25
export const paints=[0x314356,0xd6d4cb,0x974032,0x2b645e,0x899bad,0x313038]

export function vehicle(parent,paint,taxi=false){
  const g=new Surfaces(),group=new T.Group()
  parent.add(group)
  const block=(...args)=>g.block(...args)
  // Tapered front and rear quarters surround an open passenger compartment.
  function rim(w,h,len,corner){
    return [[-w,h,len-corner],[-w+corner,h,len],[w-corner,h,len],[w,h,len-corner],
      [w,h,-len+corner],[w-corner,h,-len],[-w+corner,h,-len],[-w,h,-len+corner]]
  }
  const belt=[rim(.86,.19,2.09,.17),rim(.935,.34,2.2,.16),rim(.944,.59,2.15,.16),
    rim(.92,.72,2.095,.14),rim(.86,.825,1.98,.15)]
  for(let i=1;i<belt.length;i++){
    for(let j=0;j<8;j++){
      const k=(j+1)%8
      g.quad(belt[i-1][j],belt[i-1][k],belt[i][k],belt[i][j],i===1?dark:paint)
    }
  }
  block(0,.28,0,1.73,.09,3.97,dark)
  block(0,.802,-1.41,1.7,.05,1.15,paint)
  block(0,.801,1.67,1.7,.05,.65,paint)
  block(0,.824,1.96,1.66,.033,.073,dark)
  block(0,.714,2.097,1.56,.115,.04,dark)
  block(0,.59,2.164,1.68,.027,.04,steel)
  block(0,.442,2.193,.6,.204,.041,dark)
  block(0,.443,2.219,.518,.14,.018,0xffedc1)
  for(let j=0;j<8;j++)block(-.19+j*.052,.444,2.23,.019,.057,.013,dark)
  for(const s of [-1,1]){
    block(.86*s,.786,.233,.115,.095,2.27,paint)
    block(.916*s,.687,.23,.025,.035,2.14,steel)
    block(.59*s,.704,2.135,.46,.068,.034,0xff3437)
    block(.69*s,.268,2.159,.23,.08,.052,steel)
    block(.69*s,.271,2.191,.19,.052,.03,dark)
    block(s*.925,.84,-.57,.16,.09,.16,dark)
    for(let j=0;j<3;j++)block(s*.64,.403+j*.044,-2.204,.32,.021,.021,dark)
  }
  block(0,.32,-2.19,1.86,.095,.09,dark)
  block(0,.55,-2.19,.84,.25,.05,dark)
  block(0,.35,2.19,1.8,.15,.06,dark)

  for(const s of [-1,1]){
    block(.65*s,.69,-2.145,.46,.093,.13,0xfff2ca)
    block(.626*s,.661,2.132,.528,.024,.04,0xff4733)
    block(.92*s,.51,0,.038,.09,2.18,taxi?dark:steel)
    block(.932*s,.87,-.57,.18,.105,.21,paint)
    for(const z of [-1.43,1.43]){
      for(const [r,width,col] of [[.338,.25,0x121417],[.235,.265,steel],[.185,.275,dark],[.064,.29,steel]]){
        const x=.84*s
        g.tube(x-width/2,.34,z,x+width/2,.34,z,r,r,col,14)
        for(const sign of [-1,1])g.tube(x+sign*width/2,.34,z,x+sign*(width/2+.004),.34,z,r,.001,col,14)
      }
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3
        g.tube(s*.981,.34,z,s*.981,.34+.2*Math.cos(a),z+.2*Math.sin(a),.018,.03,steel,5)
      }
    }
    for(const z of [.24,1.13]){
      block(s*.912,.718,z,.025,.035,.17,steel)
      if(taxi)for(let j=0;j<6;j++)block(s*.924,.59+(j%2)*.075,z-.54+j*.08,.018,.078,.08,dark)
    }
    g.tube(s*.84,.82,-1,s*.77,1.33,-.42,.055,.051,dark)
  }
  if(!taxi){
    block(0,1.08,.41,1.58,.51,1.74,0x273642)
    block(0,1.36,.41,1.62,.09,1.81,paint)
    g.quad([.84,.83,-1],[-.84,.83,-1],[-.78,1.35,-.43],[.78,1.35,-.43],0x405061)
    g.quad([-.84,.83,1.7],[.84,.83,1.7],[.78,1.35,1.27],[-.78,1.35,1.27],0x313d50)
    for(const s of [-1,1]){
      for(const z of [-.43,.44,1.27])block(s*.78,1.1,z,.09,.52,.11,paint)
      g.quad([s*.84,.82,-1],[s*.84,.82,1.7],[s*.78,1.34,1.27],[s*.78,1.34,-.43],0x344354)
    }
  }else{
    block(0,.69,-.724,1.64,.31,.39,dark)
    block(0,.58,1.24,1.61,.22,.19,dark)
    block(0,.44,.12,.16,.27,1.96,dark)
    block(0,.452,.94,1.55,.14,.6,0x36353a)
    block(0,.45,-.01,1.54,.14,.57,0x36353a)
    for(let j=0;j<8;j++)block(-.28+j*.08,.805,2.03,.078,.07,.041,j%2?dark:0xffd458)
    block(0,.749,-.516,.255,.125,.023,0x478897)
    block(0,1.33,-.42,1.59,.054,.06,dark)
    for(const s of [-1,1]){
      for(const z of [.27,1.27]){
        block(s*.38,.765,z,.59,.58,.142,0x292d34)
        block(s*.38,1.095,z,.31,.18,.128,0x242431)
      }
    }
    for(let i=0;i<24;i++){
      const pt=j=>[-.346+.16*Math.cos(j*Math.PI/12),.8+.15*Math.sin(j*Math.PI/12),-.362+.057*Math.sin(j*Math.PI/12)]
      g.tube(...pt(i),...pt(i+1),.018,.018,dark)
    }
    block(-.346,.8,-.36,.31,.05,.05,dark)
  }
  g.build(group,material,true)
  return group
}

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
