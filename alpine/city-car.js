import * as T from './engine.js'
import {cabin} from './cabin.js'

// A curved, tapered carbon blade. Sections are in the car's own coordinates.
function rearWing(mesh,parent,carbon){
  const wing=new T.Group()
  parent.add(wing)
  const positions=[],faces=[]
  const section=[[-.104,-.002],[-.093,.011],[-.03,.016],[.095,.030],[.114,.032],[.117,.015],[.08,.006],[-.052,-.019],[-.091,-.015]]
  for(let i=-16;i<=16;i++){
    const u=i/16,k=u*u
    for(const [z,y] of section){
      const j=positions.length/3
      positions.push(u*1.022,1.113+.026*k+y,2.068+.091*k+z*(1-.15*k))
      if(i===16)continue
      const n=section.length,next=(j+1)%n?j+1:j-n+1
      faces.push(j,j+n,next,next,j+n,next+n)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(faces);g.computeVertexNormals()
  mesh(g,carbon,wing)
  for(const side of [-1,1]){
    const base=mesh(new T.BoxGeometry(.048,.024,.135),carbon,wing)
    base.position.set(side*.394,.951,1.998)
    const mount=mesh(new T.BoxGeometry(.026,.195,.066),carbon,wing)
    mount.rotation.x=.41;mount.position.set(side*.394,1.026,2.029)
    const tip=mesh(new T.BoxGeometry(.017,.102,.253),carbon,wing)
    tip.position.set(side*1.019,1.123,2.167);tip.rotation.x=-.17
  }
  wing.traverse(o=>{if(o.isMesh)o.castShadow=true})
  return wing
}

export function detailCar({model,renderer,scene,car,software,makeTexture}){
  const part=name=>model.getObjectByName(name)
  function mesh(g,m,parent){
    const o=new T.Mesh(g,m)
    parent.add(o);o.receiveShadow=true;return o
  }
  const decal=(draw,w=512,h=512)=>new T.MeshBasicMaterial({map:makeTexture(w,h,draw),alphaTest:.5})
  const standard=(color,metalness,roughness,envMapIntensity=1)=>new T.MeshStandardMaterial({color,metalness,roughness,envMapIntensity})
  const body=part('body'),glass=part('glass'),steering=part('steering_wheel')
  const paint=new T.MeshPhysicalMaterial({metalness:.48,roughness:.225,clearcoat:1,clearcoatRoughness:.048,envMapIntensity:1.17})
  body.material=paint
  const updateCoat=lacquer(paint)
  glass.material=new T.MeshPhysicalMaterial({color:0x09151e,roughness:.075,metalness:.38,clearcoat:.8,clearcoatRoughness:.04,transparent:true,opacity:.87,envMapIntensity:1.13})
  // The source glass also contains the headlamp covers. Give them their own
  // clear material while leaving the windscreen and roof surround tinted.
  const lens=new T.MeshPhysicalMaterial({color:0xb7dbf0,metalness:.22,roughness:.08,transparent:true,opacity:.16})
  const windowMesh=glass.geometry
  const tinted=[],clear=[],vertex=new T.Vector3()
  model.updateMatrixWorld(true)
  const indices=windowMesh.index
  for(let i=0;i<indices.count;i+=3){
    vertex.fromBufferAttribute(windowMesh.attributes.position,indices.getX(i)).applyMatrix4(glass.matrixWorld)
    const face=vertex.z<-1.38||vertex.z>2?clear:tinted
    face.push(indices.getX(i),indices.getX(i+1),indices.getX(i+2))
  }
  windowMesh.setIndex(tinted.concat(clear))
  windowMesh.clearGroups();windowMesh.addGroup(0,tinted.length,0)
  windowMesh.addGroup(tinted.length,clear.length,1)
  glass.material=[glass.material,lens]
  const alloy=standard(0xb0aeb2,.92,.23,1.3),barrel=standard(0x494953,.85,.35,.81)
  const rubber=standard(0x17191b,.01,.86,.33),ceramic=standard(0x67605c,.66,.5)
  const carbon=standard(0x212326,.47,.27,.86)
  carbon.side=T.DoubleSide
  model.traverse(o=>{
    if(!o.isMesh)return
    if(o.name.startsWith('rim_'))o.material=alloy
    if(o.name.startsWith('wheel'))o.material=barrel
    if(o.name.startsWith('tire'))o.material=rubber
    if(/^brake(_|$)/.test(o.name))o.material=ceramic
    o.castShadow=o===body||o.material===rubber;o.receiveShadow=true
  })
  part('grills').material=standard(0x11131b,.35,.6,.23)
  part('metal').material=barrel
  part('chrome').material=standard(0xc1c0be,.98,.16,1.5)
  part('carpet').material=rubber
  part('carbon_fibre_trim').material=carbon
  part('steering_carbon').material=standard(0x2d3034,.47,.32)
  model.attach(part('steering_column'))
  const updateCabin=cabin({model,part,steering,mesh,decal,renderer,scene,car,software})
  const red=standard(0x58000a,.28,.26)
  red.emissive.set(0xff0212)
  part('lights_red').material=red
  part('brakes').material=red
  const lamp=standard(0xcde7fa,.25,.27)
  lamp.emissive.set(0xecf6ff)
  part('lights').material=lamp;part('leds').material=lamp
  // Projector and the six light-guide segments follow the lens curve.
  const ice=new T.MeshBasicMaterial({color:0xedfbff})
  for(const s of [-1,1]){
    const projector=mesh(new T.CircleGeometry(.043,22),ice,model)
    projector.position.set(s*.682,.627,-1.957)
    projector.rotation.set(.41,Math.PI-.31*s,0,'YXZ')
    for(let k=0;k<6;k++){
      const strip=mesh(new T.BoxGeometry(.044,.009,.023),ice,model)
      strip.position.set(s*(.74+k*.0095),.685+.019*k,-1.791+k*.046)
      strip.rotation.x=-.39
    }
  }
  const wing=rearWing(mesh,model,carbon)
  const led=decal(g=>{
    g.translate(128,128)
    g.lineWidth=18;g.strokeStyle='#ff321e';g.beginPath();g.arc(0,0,110,0,Math.PI*2);g.stroke()
    for(let i=0;i<32;i++){
      g.rotate(Math.PI/16);g.fillStyle='#ffeaca';g.fillRect(-4,101,8,14)
    }
    g.beginPath();g.arc(0,0,77,0,Math.PI*2);g.strokeStyle='#83020c';g.lineWidth=13;g.stroke()
  },256,256)
  const halo=makeTexture(128,128,g=>{
    const a=g.createRadialGradient(64,64,1,64,64,64)
    a.addColorStop(0,'#fff');a.addColorStop(.19,'#ffffffaa')
    a.addColorStop(.43,'#ffffff38');a.addColorStop(1,'#ffffff00')
    g.fillStyle=a;g.fillRect(0,0,128,128)
  })
  const rear=new T.MeshBasicMaterial({color:0xff0015,map:halo,transparent:true,depthWrite:false})
  const front=new T.MeshBasicMaterial({color:0xcbeaff,map:halo,transparent:true,depthWrite:false})
  const lights=[]
  for(const side of [-1,1]){
    const x=side*.768-.004
    const ring=mesh(new T.PlaneGeometry(.157,.157),led,model)
    ring.position.set(x,.874,2.062);ring.rotation.y=side*.03
    const glow=mesh(new T.PlaneGeometry(.60,.45),rear,model)
    glow.position.set(x,.875,2.094);glow.renderOrder=3
    const beam=mesh(new T.PlaneGeometry(.73,.49),front,model)
    beam.position.set(side*.69,.671,-1.999);beam.rotation.y=Math.PI-side*.35;beam.renderOrder=3
    lights.push({glow,beam})
  }
  const plate=mesh(new T.PlaneGeometry(.51,.129),decal(g=>{
    g.fillStyle='#0b0e14';g.fillRect(0,0,512,128)
    g.fillStyle='#faf5e2';g.fillRect(6,6,500,116)
    for(const x of [6,460]){
      g.fillStyle='#164093';g.fillRect(x,6,46,116)
      g.fillStyle='#f6d96c';g.beginPath();g.arc(x+23,42,14,0,Math.PI*2);g.fill()
    }
    g.textAlign='center';g.fillStyle='#11151a';g.font='900 90px Arial';g.fillText('ALPINE',256,96)
    g.fillStyle='white';g.font='bold 29px Arial';g.fillText('I',30,99)
    g.font='bold 20px Arial';g.fillText('AR',483,99)
  },512,128),model)
  model.updateMatrixWorld(true)
  const hit=new T.Raycaster(new T.Vector3(0,.59,4),new T.Vector3(0,0,-1)).intersectObject(body)[0]
  plate.position.set(0,.59,(hit?.point.z??2.21)+.015)
  plate.rotation.x=-.11
  const carEye=new T.Vector3()
  return {wing,updateCabin,update({wet,braking,camera,lightPositions}){
    updateCoat(lightPositions,wet)
    car.worldToLocal(carEye.copy(camera.position))
    red.emissiveIntensity=braking?2.1:.62
    rear.opacity=braking?.69:wet?.38:.14
    lamp.emissiveIntensity=wet?2.3:.17;front.opacity=wet?.62:0
    for(const {glow,beam} of lights){
      glow.visible=carEye.z>1.85
      if(glow.visible)glow.scale.setScalar(braking?1.58:1)
      beam.visible=wet&&carEye.z<-.65
    }
  }}
}

export function drivingDetail(model){
  const parts=[],jobs=[]
  let ready=false,compact=false
  model.traverse(mesh=>{
    if(!mesh.isMesh)return
    if(['glass','grills','interior_dark','lights_red'].includes(mesh.name))return
    const g=mesh.geometry,{position,normal}=g.attributes
    if(!g.index||g.index.count<2400||!(position.array instanceof Float32Array)||!(normal?.array instanceof Float32Array))return
    parts.push({mesh,full:g})
    jobs.push({position:position.array.slice(),normal:normal.array.slice(),index:g.index.array.slice(),body:mesh.name==='body'})
  })
  try{
    const worker=new Worker(new URL('./car-lod-worker.js',import.meta.url),{type:'module'})
    worker.onmessage=({data})=>{
      worker.terminate()
      if(!data||data.length!==parts.length)return
      parts.forEach((p,i)=>{
        const g=new T.BufferGeometry()
        for(const [name,attribute] of Object.entries(p.full.attributes))g.setAttribute(name,attribute)
        g.setIndex(new p.full.index.constructor(data[i],1))
        g.boundingSphere=p.full.boundingSphere
        p.small=g
      })
      ready=true
    }
    worker.onerror=()=>worker.terminate()
    worker.postMessage(jobs,jobs.flatMap(j=>[j.position.buffer,j.normal.buffer,j.index.buffer]))
  }catch{
    // Module workers are optional on older phones.
  }
  return small=>{
    if(!ready||compact===small)return
    compact=small
    for(const part of parts)part.mesh.geometry=compact?part.small:part.full
  }
}

// Apply the nearest street lights to the painted clearcoat. The broader halo
// on a wet car moves with the reflected direction, even as it turns in place.
function lacquer(material){
  const lamps={value:[]},wetness={value:0}
  material.onBeforeCompile=shader=>{
    shader.uniforms.clearcoatLamps=lamps
    shader.uniforms.rainFilm=wetness
    shader.vertexShader='varying vec3 paintPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n paintPoint=(modelMatrix*vec4(transformed,1.)).xyz;')
    shader.fragmentShader='varying vec3 paintPoint; uniform vec3 clearcoatLamps[4]; uniform float rainFilm;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
        vec3 n=transformNormalByInverseViewMatrix(normal,viewMatrix);
        vec3 sight=normalize(paintPoint-cameraPosition);
        vec3 direction=reflect(sight,n);
        float facing=abs(dot(n,sight));
        float edge=pow(1.-facing,3.);
        float lower=1.-smoothstep(-.3,.65,n.y);
        outgoingLight*=1.-lower*.24;
        float band=1.-smoothstep(.05,.22,abs(direction.y-.115));
        outgoingLight+=vec3(.34,.36,.43)*band*(.072+.45*edge);
        for(int i=0;i<4;i++){
          vec3 toLamp=clearcoatLamps[i]-paintPoint;
          float shine=max(0.,dot(direction,normalize(toLamp)));
          float distanceFade=1.-smoothstep(6.,22.,length(toLamp));
          float intensity=pow(shine,155.)*.29+pow(shine,1000.)*.73;
          outgoingLight+=vec3(1.,.79,.54)*intensity*distanceFade*rainFilm;
        }
        #include <opaque_fragment>
      `)
  }
  return (points,wet)=>{lamps.value=points;wetness.value=wet?1:0}
}
