import * as T from './engine.js'
import {Surfaces} from './city-geometry.js'
const black=0x15191f,tyre=0x15161a,alloy=0xd6d9dc,trim=0x414751
const tau=Math.PI*2,white=0xffffff
const metal=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,metalness:.39,roughness:.36})
const led=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
const glass=new T.MeshPhysicalMaterial({side:T.DoubleSide,color:0x1d3443,metalness:.35,roughness:.08,transparent:true,opacity:.39,depthWrite:false,envMapIntensity:1.1})
const tint=new T.MeshStandardMaterial({side:T.DoubleSide,color:0x172b3a,metalness:.63,roughness:.14})
function ring(g,center,u,v,r,thickness,color,n=32){
  const at=i=>center.map((x,j)=>x+r*(Math.cos(i*tau/n)*u[j]+Math.sin(i*tau/n)*v[j]))
  for(let i=0;i<n;i++)g.tube(...at(i),...at(i+1),thickness,thickness,color,6)
}
function wheel(spec,r,traffic){
  const g=new Surfaces(),n=traffic?16:36
  const rim=r*(spec.kit==='base'?.54:spec.roof>1.6?.59:.728)
  // Turn a tyre, shoulder, bead, barrel and brake rotor around the axle.
  const sections=[[-.105,0,black],[-.105,r-.026,tyre],[-.077,r,tyre],[.069,r,tyre],[.1,r-.014,tyre],[.114,r-.042,tyre],[.116,rim,tyre],[.118,rim-.015,alloy],[.068,rim-.015,black],[.069,.036,trim],[.121,.036,alloy],[.122,0,black]]
  function pt(x,y,a){return [x,Math.sin(a)*y,Math.cos(a)*y]}
  for(let i=1;i<sections.length;i++){
    const [x,y,col]=sections[i],[a,b]=sections[i-1]
    for(let k=0;k<n;k++){
      const p=k*tau/n,q=(k+1)*tau/n
      g.quad(pt(a,b,p),pt(a,b,q),pt(x,y,q),pt(x,y,p),col)
    }
  }
  for(let j=0;j<spec.spokes;j++){
    const a=tau*j/spec.spokes,offset=spec.id%2?.15:0,w=1.02/spec.spokes
    g.quad(pt(.111,.032,a-w*2),pt(.111,.032,a+w*2),pt(.116,rim-.01,a+offset+w*.6),pt(.116,rim-.01,a+offset-w*.6),spec.kit==='base'?trim:alloy)
    if(!traffic)g.tube(...pt(.11,.04,a),...pt(.113,rim-.016,a+offset),.014,.007,0x808792,5)
  }
  if(!traffic){
    for(let i=0;i<5;i++)g.tube(...pt(.12,.025,i*tau/5),...pt(.126,.025,i*tau/5),.006,.005,alloy,6)
    for(let i=0;i<44;i++){
      const a=i*tau/44
      g.tube(...pt(-.065,r,a),...pt(.064,r,a+.035),.003,.003,0x25262a,3)
    }
    g.block(.082,.035,rim*.69,.03,.103,.045,spec.id>5?0xbf2517:trim)
  }
  const root=new T.Group()
  g.build(root,metal,true)
  return root
}

export function automobile(spec,traffic=false){
  const {width,length,roof,base,front,rear,lamp,kit,id}=spec
  const w=width/2,l=length/2,axle=base/2,tall=roof>1.57,fast=roof<1.4
  const r=tall?.379:fast?.336:.321,arch=r+.048
  const classic=kit==='classic',off=kit==='offroad'||kit==='trail'
  const belt=tall?.964:fast?.815:.86,low=tall?.243:fast?.112:.16
  const paint=new Surfaces(),parts=new Surfaces(),windows=new Surfaces(),lamps=new Surfaces(),brakes=new Surfaces()
  const root=new T.Group(),top=new T.Group(),aero=new T.Group(),rim=wheel(spec,r,traffic),tires=[]
  const roofParts=new Surfaces(),roofPaint=new Surfaces(),spoiler=new Surfaces()
  const plated=classic||kit==='lux'||kit==='chrome'?alloy:black
  const coat=new T.MeshPhysicalMaterial({color:spec.paint,metalness:.47,roughness:.24,clearcoat:.84,clearcoatRoughness:.14,side:T.DoubleSide})
  const roofMat=kit==='black'||kit==='electric'||off?new T.MeshStandardMaterial({color:0x161b21,side:T.DoubleSide}):coat
  root.add(top,aero)
  const block=(...a)=>parts.block(...a)
  const tube=(p,q,radius,color=black)=>parts.tube(...p,...q,radius,radius,color,traffic?4:7)
  const sideWidth=z=>w-.13*Math.pow(Math.abs(z)/l,10)-.02*Math.cos(z/axle*Math.PI)
  const shoulder=z=>belt-.09*Math.pow(Math.abs(z)/l,6)+.035*z/l
  const zs=[-l,-l+.08,-l+.17,-1.03,-.84,0,.34,.96,1.31,l-.18,l-.09,l]
  const segments=traffic?10:22
  for(const end of [-axle,axle])for(let i=0;i<=segments;i++)zs.push(end+arch*Math.cos(Math.PI*i/segments))
  const steps=[...new Set(zs)].sort((a,b)=>a-b)
  function section(z,s){
    const d=Math.abs(Math.abs(z)-axle),y=d<=arch+.00001?r+Math.sqrt(Math.max(0,arch*arch-d*d)):low
    const h=shoulder(z),b=sideWidth(z),flare=Math.exp(-d*d*6)*.026
    return [[s*(b-.046),y,z],[s*(b+flare),y+.025,z],[s*(b-.012),y+(h-y)*.51,z],
      [s*(b+.003),h-.082,z],[s*(b-.009),h-.037,z],[s*(b-.055),h,z]]
  }
  for(const s of [-1,1]){
    for(let i=1;i<steps.length;i++){
      const a=section(steps[i-1],s),b=section(steps[i],s)
      for(let k=1;k<a.length;k++)(off&&k===1?parts:paint).quad(a[k-1],b[k-1],b[k],a[k],off&&k===1?black:white)
      parts.quad(a[0],b[0],[b[0][0]*.65,b[0][1],b[0][2]],[a[0][0]*.65,a[0][1],a[0][2]],black)
    }
    for(const end of [-axle,axle]){
      const wheel=rim.clone();wheel.name="axle"
      wheel.position.set(s*(w-.106),r,end)
      root.add(wheel);tires.push({wheel,s,end})
      if(!traffic||off)for(let i=0;i<segments;i++){
        const p=a=>[s*(sideWidth(end+arch*Math.cos(a))+.018),r+arch*Math.sin(a),end+arch*Math.cos(a)]
        tube(p(i*Math.PI/segments),p((i+1)*Math.PI/segments),off?.029:.009,off?black:trim)
      }
    }
    block(s*(w-.048),low+.025,0,.09,.071,base-2*arch+.02,off?trim:black)
    if(kit==='sport'||kit==='wing'||kit==='muscle'){
      const stripe=kit==='sport'?black:trim
      block(s*(w-.026),low+.118,0,.019,.039,base-.81,stripe)
      for(let j=0;j<3;j++)block(s*(w-.012),low+.223,-.65+j*.093,.022,.087,.043,black)
    }
    if(kit==='lux'||classic)block(s*(w-.013),.42,0,.025,.025,base-.84,alloy)
    const doorEnds=fast?[-.72,.72]:[-.73,.34,1.08]
    for(const z of doorEnds){
      const x=s*(sideWidth(z)+.002)
      tube([x,belt-.07,z],[x,low+.078,z+.04],.006)
    }
    for(const z of fast?[.55]:[.18,.92]){
      block(s*sideWidth(z),belt-.137,z,.026,.027,.164,plated)
      block(s*sideWidth(z),belt-.155,z,.023,.01,.12,black)
    }
    tube([s*(w-.1),belt,-.58],[s*(w+.048),belt+.077,-.59],.022)
    paint.block(s*(w+.06),belt+.102,-.59,.156,.094,.122,white)
    block(s*(w+.06),belt+.101,-.526,.143,.08,.014,black)
    block(s*(w+.06),belt+.106,-.515,.125,.06,.008,0x94aaba)
    if(!traffic)lamps.block(s*(w+.06),belt+.092,-.655,.145,.011,.007,0xffdf96)
  }
  block(0,low+.03,0,width-.37,.08,length-.21,black)
  // Hood and trunk crowns follow the narrowing quarters.
  const start=-.94,finish=Math.min(l-.16,rear+(tall?.26:.5))
  for(const end of [-1,1]){
    const inside=end<0?start:finish
    const stations=[inside,...steps.filter(z=>end*z>end*inside)].sort((a,b)=>a-b)
    function crown(z,k){
      const m=k/8,h=shoulder(z)
      return [(sideWidth(z)-.055)*m,h+.041*(1-m*m)+.017*Math.exp(-((Math.abs(m)-.72)**2)*120),z]
    }
    for(let j=1;j<stations.length;j++)for(let i=-8;i<8;i++){
      const a=stations[j-1],b=stations[j]
      paint.quad(crown(a,i),crown(a,i+1),crown(b,i+1),crown(b,i))
    }
    const z=end*l,h=shoulder(z),span=sideWidth(z)
    for(let i=0;i<5;i++){
      const a=section(z,-1),b=section(z,1)
      paint.quad(a[i],b[i],b[i+1],a[i+1])
    }
    for(let i=-8;i<8;i++){
      const a=crown(z,i),b=crown(z,i+1)
      paint.quad([a[0],h,z],[b[0],h,z],b,a)
    }
    block(0,low+.093,z,span*2,.124,.071,black)
    block(0,low+.04,z,span*2+.015,.025,.096,classic?alloy:trim)
    if(classic||kit==='base')block(0,.39,z,span*2+.018,.076,.082,classic?alloy:black)
    const grille=lamp===4?.86:lamp===0?.58:1.09
    if(end<0){
      if(fast||off)for(const s of [-1,1]){
        block(s*.321,belt+.036,-1.34,.231,.036,.313,black)
        for(let j=0;j<5;j++)block(s*.321,belt+.061,-1.47+j*.061,.219,.013,.018,trim)
      }
      block(0,h-.188,z-.013,grille,.201,.032,black)
      for(let i=0;i<(kit==='lux'?18:5);i++){
        if(kit==='lux')block((i-8.5)*grille/18,h-.19,z-.037,.013,.189,.021,alloy)
        else block(0,h-.265+i*.039,z-.033,grille,.009,.018,kit==='electric'?black:trim)
      }
    }else{
      block(0,h-.14,z+.012,span*1.91,.101,.03,lamp===3?0x541117:black)
      if(lamp===3||lamp===4)brakes.block(0,h-.127,z+.034,span*1.87,.024,.019,0xff2334)
    }
    block(0,h-.14,z+end*.055,.063,.058,.026,alloy)
    const py=end===1?h-.327:low+.126
    block(0,py,z+end*.047,.464,.123,.023,black)
    block(0,py,z+end*.061,.435,.103,.009,0xf5f2db)
    if(traffic){
      block(0,py,z+end*.067,.295,.041,.007,trim)
    }else{
      block(-end*.194,py,z+end*.068,.037,.101,.01,0x194a90)
      const digits=[119,36,93,109,46,107,123,37,127,111]
      const plate=String(10000+(id+11)*937)
      for(let k=0;k<5;k++){
        const code=digits[+plate[k]],x=end*((k-2)*.062+.018)
        for(let j=0;j<7;j++){
          if(!(code&(1<<j)))continue
          const flat=j%3===0
          const dx=flat?0:(j%3===1?-1:1)*.017
          const dy=flat?(1-j/3)*.068:(j<3?.034:-.034)
          block(x+dx*end,py+dy/2,z+end*.07,flat?.04:.009,flat?.009:.035,.009,black)
        }
      }
    }
    const light=end<0?lamps:brakes,col=end<0?0xf2fbff:0xff2439
    for(const s of [-1,1]){
      const x=s*(span-.195),y=h-.138
      block(x,y,z+end*.024,.389,lamp===0?.186:.116,.048,black)
      if(lamp===0){
        for(const j of [-1,1]){
          const cx=x+j*.09
          if(traffic)light.tube(cx,y,z,cx,y,z+end*.066,.075,.001,col,12)
          else ring(light,[cx,y,z+end*.057],[1,0,0],[0,1,0],.064,.012,col,18)
          block(cx,y,z+end*.055,.05,.047,.028,end===1?0x941024:0x7194ae)
        }
      }else{
        for(let i=0;i<(lamp===1?3:1);i++)light.block(x,y+i*.032-.022,z+end*.056,.337,.019,.016,col)
        if(lamp===2||lamp===4)light.block(x+s*.164,y-.051,z+end*.053,.027,.129,.016,col)
        if(lamp===3)for(let i=-2;i<=2;i++)light.block(x+i*.07,y+.022,z+end*.056,.046,.032,.017,col)
      }
      light.block(s*(span+.011),y,z-end*.056,.026,.033,.164,end<0?0xffb04e:col)
      if(end===1&&kit!=='electric'){
        const pipe=(offset,radius,color)=>parts.tube(x,low+.079,z,x,low+.079,z+offset,radius,radius,color,12)
        pipe(.084,.047,alloy);pipe(.085,.034,black)
      }
      if(end<0)block(x,low+.118,z-.041,.254,.078,.037,black)
    }
  }
  const rw=w-(tall?.124:.166)
  function edge(z,s){return [s*(sideWidth(z)-.055),shoulder(z),z]}
  function roofline(s,t){return [s*rw,roof-.044+.035*Math.sin(t*Math.PI),front+(rear-front)*t]}
  for(const side of [-1,1]){
    const post=(a,b,radius,color)=>roofParts.tube(...a,...b,radius,radius,color,6)
    const a=edge(start,side),b=edge(finish,side),c=roofline(side,0),d=roofline(side,1)
    windows.quad(a,b,d,c)
    post(a,c,.042,plated);post(b,d,fast?.073:.05,plated)
    post(a,b,.018,plated)
    post(c,d,.028,black)
    const divider=fast?.58:.295
    post(edge(divider,side),roofline(side,(divider-front)/(rear-front)),.046,black)
    if(rear>1.3)post(edge(1.08,side),roofline(side,(1.08-front)/(rear-front)),.031,black)
    if(off||kit==='rails'){
      const p=[side*(rw-.099),roof+.074,front+.12],q=[p[0],p[1],rear-.12]
      post(p,q,.023,alloy)
      for(const k of [p,q])post(k,[k[0],roof-.02,k[2]],.032,black)
    }
  }
  windows.quad(edge(start,-1),edge(start,1),roofline(1,0),roofline(-1,0))
  windows.quad(edge(finish,1),edge(finish,-1),roofline(-1,1),roofline(1,1))
  function skin(i,j){
    const [x,y,z]=roofline(i/5,j/6)
    return [x,y+.068*(1-(i/5)**4),z]
  }
  for(let j=0;j<6;j++)for(let i=-5;i<5;i++)
    roofPaint.quad(skin(i,j),skin(i+1,j),skin(i+1,j+1),skin(i,j+1))
  for(const j of [0,6])for(let i=-5;i<5;i++){
    const a=skin(i,j),b=skin(i+1,j)
    roofPaint.quad(a,b,[b[0],roof-.06,b[2]],[a[0],roof-.06,a[2]])
  }
  if(rear>1.18){
    roofParts.block(0,roof+.005,rear+.061,rw*2,.05,.186,black)
    lamps.block(0,roof-.023,rear+.151,.45,.021,.021,0xef2738)
  }
  for(const s of [-1,1])spoiler.block(.56*s,belt+.067,l-.21,.034,.22,.138,black)
  spoiler.block(0,belt+.184,l-.21,width-.08,.04,.204,black)
  spoiler.build(aero,metal,true)
  aero.visible=kit==='wing'||kit==='sport'
  if(kit==='trail'){
    // Expedition roof basket, light bar and a rear-mounted spare.
    for(const side of [-1,1]){
      roofParts.block(.57*side,roof+.16,.52,.038,.12,1.48,black)
      roofParts.block(0,roof+.16,.52+.72*side,1.16,.12,.044,black)
      block(side*.39,.46,-l-.089,.044,.34,.046,trim)
    }
    for(let i=0;i<7;i++)roofParts.block(0,roof+.11,-.18+i*.225,1.16,.038,.048,trim)
    for(let i=0;i<8;i++)lamps.block(-.49+.14*i,roof+.165,-.231,.099,.058,.019,0xfff0b0)
    block(0,.6,-l-.088,.86,.045,.046,trim)
    const spare=rim.clone()
    spare.rotation.y=-Math.PI/2
    spare.position.set(0,.956,l+.052)
    root.add(spare)
  }
  if(kit==='muscle'||kit==='classic'){
    for(const side of [-1,1]){
      for(let j=0;j<12;j++){
        const a=start+(j/12)*(-l-start),b=start+((j+1)/12)*(-l-start)
        const at=(z,x)=>[side*x,shoulder(z)+.044-.042*(x/w)**2,z]
        parts.quad(at(a,.04),at(a,.219),at(b,.219),at(b,.04),classic?0xe4ca9d:black)
      }
      if(classic)block(side*(w-.03),.336,0,.035,.032,base-.77,alloy)
    }
  }
  if(kit==='electric'){
    roofParts.block(0,roof+.028,.2,1.16,.015,.872,0x162635)
    lamps.block(0,shoulder(-l)-.088,-l-.062,width*.71,.018,.014,0xb7f2ff)
  }
  const helm=new T.Group(),needles=[]
  if(!traffic){
    for(const s of [-1,1])for(const z of [.245,1.23]){
      const seat=kit==='lux'?0x754436:0x292d35
      block(s*.369,.475,z-.23,.581,.156,.532,seat)
      block(s*.369,.736,z,.557,.595,.136,seat)
      block(s*.369,1.107,z,.308,.19,.119,seat)
      for(const j of [-1,1]){
        block(s*.369+j*.197,.745,z-.079,.032,.486,.04,fast?0xa4362e:trim)
        block(s*.369+j*.085,1.018,z,.021,.102,.024,alloy)
      }
    }
    block(0,.655,-.74,1.59,.322,.454,black)
    block(0,.752,-.49,1.58,.016,.054,plated===black?trim:alloy)
    block(0,.716,-.462,.249,.166,.039,black)
    block(0,.709,-.44,.228,.141,.011,0x14283a)
    for(let i=0;i<5;i++)lamps.block(-.047,.748-i*.02,-.431,.09+i*.008,.006,.008,0x6dbbd4)
    for(const x of [-.68,.22,.68]){
      block(x,.725,-.49,.143,.113,.064,black)
      for(let j=0;j<4;j++)block(x,.694+j*.022,-.454,.124,.005,.012,trim)
    }
    for(const s of [-1,1]){
      block(s*(w-.099),.558,.15,.096,.59,2.03,black)
      block(s*(w-.16),.606,-.094,.05,.048,.35,trim)
      block(s*(w-.156),.733,-.321,.014,.017,.16,alloy)
    }
    block(0,.493,.069,.132,.191,1.09,trim)
    block(-.346,.81,-.55,.408,.191,.128,black)
    for(const cx of [-.445,-.25]){
      for(let i=0;i<21;i++){
        const a=-.72+i*.23
        lamps.block(cx+.069*Math.cos(a),.825+.069*Math.sin(a),-.479,.006,.008,.008,i<16?0xd3ecff:0xff4923)
      }
      const face=new Surfaces()
      face.tube(0,0,0,.058,0,0,.004,.0016,0xff5134,5)
      face.block(0,0,.001,.013,.013,.004,alloy)
      const needle=face.build(root,led,false,false)
      needle.position.set(cx,.825,-.468)
      needles.push(needle)
      ring(parts,[cx,.825,-.478],[1,0,0],[0,1,0],.081,.004,alloy,27)
    }
    const steer=new Surfaces()
    ring(steer,[0,0,0],[1,0,0],[0,1,0],.16,.018,black)
    steer.block(0,0,0,.309,.039,.038,trim)
    steer.block(0,-.069,0,.035,.141,.023,trim)
    steer.block(0,0,.02,.123,.087,.043,black)
    steer.block(0,0,.044,.037,.019,.006,alloy)
    steer.build(helm,metal);root.add(helm)
    helm.position.set(-.346,.8,-.362);helm.rotation.x=.367
  }
  const body=paint.build(root,coat,true)
  parts.build(root,metal,true)
  roofPaint.build(top,roofMat,true);roofParts.build(top,metal,true)
  const windshield=windows.build(top,traffic?tint:glass)
  lamps.build(root,led,false,false)
  const stop=brakes.build(root,traffic?led:led.clone(),false,false)
  return {root,coat,body,top,aero,windshield,stop,
    update(spin,turn,braking,cabin=false,open=false,speed=0){
      for(const {wheel,s,end} of tires){
        wheel.rotation.set(s*spin,(s<0?Math.PI:0)+(end<0?turn*.31:0),0,'YXZ')
      }
      helm.rotation.z=-turn*1.4
      const kmh=Math.abs(speed)*3.6
      if(!traffic){
        needles[0].rotation.z=3.85-4.6*Math.min(1,kmh/spec.limit)
        needles[1].rotation.z=3.4-3.7*(kmh%44)/44
      }
      if(!traffic)stop.material.color.setScalar(braking?2.7:.65)
      top.visible=!open;windshield.visible=!cabin
    }
  }
}
