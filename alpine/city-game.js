import {steeringControl} from './steering.js'
import {drawDial} from './drive-dial.js'
import {paintOptions} from './drive-paint.js'
import {gameViewport} from './landscape.js'
import {cameraSpec} from './city-camera.js'
import * as T from './engine.js'
import {CITY,CITY_LOTS,onStreet,atAlpineExit,advanceCity} from './city-map.js'
import {rainyRoad,puddleSpray} from './rain-drive.js'
import {worldRain} from './world-rain.js'
import {cityLighting,compass,createCitySound,nearestLampIndices} from './city-atmosphere.js'
const $=id=>document.getElementById(id),V=T.Vector3
const render=new T.WebGLRenderer({canvas:$('world'),antialias:true})
const scene=new T.Scene(),camera=new T.PerspectiveCamera(57,1,.08,770)
const gl=render.getContext(),dbg=gl.getExtension('WEBGL_debug_renderer_info')
const lite=!!(dbg&&/swiftshader|llvmpipe/i.test(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)))
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
render.shadowMap.enabled=!lite;render.shadowMap.type=T.PCFShadowMap
scene.fog=new T.FogExp2(0xadb8bd,.009);scene.background=scene.fog.color.clone().set(0xa7b1b6)
const hemi=new T.HemisphereLight(0xf1f5ff,0x77818b,1.45),sun=new T.DirectionalLight(0xeff5ff,1.05)
scene.add(hemi,sun,sun.target)
sun.castShadow=!lite;sun.shadow.mapSize.set(1024,1024)
Object.assign(sun.shadow.camera,{left:-28,right:28,top:28,bottom:-28,near:1,far:100})
sun.shadow.normalBias=.035;sun.shadow.bias=-.00018
const loader=new T.TextureLoader(),draco=new T.DRACOLoader().setDecoderPath('./')
const [roadtex,env,ao,grassTex,model]=await Promise.all([
  loader.loadAsync('./asphalt_02.jpg'),loader.loadAsync('./env.jpg'),loader.loadAsync('./ao.png'),loader.loadAsync('./grass_path_2.jpg'),
  new T.GLTFLoader().setDRACOLoader(draco).loadAsync('./ferrari.glb')
])
roadtex.colorSpace=env.colorSpace=T.SRGBColorSpace;roadtex.wrapS=roadtex.wrapT=T.RepeatWrapping;roadtex.anisotropy=lite?1:4
env.mapping=T.EquirectangularReflectionMapping;scene.environment=env;scene.environmentIntensity=.75
const shadow=new T.Mesh(new T.PlaneGeometry(2.62,5.1),new T.MeshBasicMaterial({map:ao,blending:T.MultiplyBlending,transparent:true,premultipliedAlpha:true,depthWrite:false}))
shadow.rotation.x=-Math.PI/2;shadow.position.y=.009
const ferrari=model.scene.children[0],car=new T.Group()
scene.add(car);car.add(ferrari,shadow)
const part=name=>ferrari.getObjectByName(name),body=part('body')
let chosen
try{chosen=localStorage.getItem('alpine.paint')}catch{}
if(body)body.material=new T.MeshPhysicalMaterial({color:/^#[a-f0-9]{6}$/i.test(chosen??'')?chosen:0x8851d8,metalness:.35,roughness:.20,clearcoat:1,clearcoatRoughness:.09})
const tail=new Set()
ferrari.traverse(o=>{
  if(!o.isMesh)return;o.castShadow=true
  if(o.material?.name==='Taillight_Glass'){
    o.material.emissive.set(0xff193a);tail.add(o.material)
  }
})
const wheels=['fl','fr','rl','rr'].map(n=>part('wheel_'+n))
const steering=part('steering_wheel'),steeringNeutral=steering?.quaternion.clone(),windshield=part('glass')
const initialGlass=windshield?.visible??true
const road=rainyRoad({T,renderer:render,scene,map:roadtex,enabled:!lite})
const asphaltDry=new T.MeshLambertMaterial({color:0x777d84,map:roadtex,side:T.DoubleSide})
const roadMesh=(()=>{
  const ps=[],uv=[],ix=[]
  function quad(x1,z1,x2,z2){
    const n=ps.length/3;ps.push(x1,0,z1,x1,0,z2,x2,0,z2,x2,0,z1)
    uv.push(x1/7,z1/7,x1/7,z2/7,x2/7,z2/7,x2/7,z1/7)
    ix.push(n,n+1,n+2,n,n+2,n+3)
  }
  const {x,z,half,bounds}=CITY
  for(const j of x)quad(j-half,j===0?bounds[2]:z[0]-half,j+half,z.at(-1)+half)
  for(const k of z)for(let i=0;i<x.length-1;i++)quad(x[i]+half,k-half,x[i+1]-half,k+half)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals()
  const o=new T.Mesh(g,road.material);o.receiveShadow=true;scene.add(o);return o
})()
const lambert=(color,map)=>new T.MeshLambertMaterial({color,map:map??null})
const cube=new T.BoxGeometry(),pole=lambert(0x34404a),stone=lambert(0x8a979e),curb=lambert(0xb2b8b8),roof=lambert(0x454f57)
const stripe=lambert(0xf1e5cf),amber=lambert(0xddb768),glass=new T.MeshBasicMaterial({color:0xffdd9e})
grassTex.colorSpace=T.SRGBColorSpace;grassTex.wrapS=grassTex.wrapT=T.RepeatWrapping;grassTex.repeat.set(8,8)
const dryPark=lambert(0x63765e,grassTex),asphaltEdge=lambert(0x718089)
const items=new Map(),dummy=new T.Object3D()
function box(m,x,y,z,w,h,d,yaw=0){
  if(!items.has(m))items.set(m,[])
  dummy.position.set(x,y,z);dummy.rotation.set(0,yaw,0);dummy.scale.set(w,h,d);dummy.updateMatrix()
  items.get(m).push(dummy.matrix.clone())
}
function makeTexture(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h
  draw(c.getContext('2d'));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
}
const facades=[0,1,2,3].map(style=>lambert([0xc1c8ca,0xb2b9bb,0xddd3be,0x9faeb8][style],makeTexture(256,320,g=>{
  g.fillStyle=['#a5abb1','#838e96','#aba59c','#7b8b99'][style];g.fillRect(0,0,256,320)
  for(let row=0;row<5;row++){
    const y=13+row*60;g.fillStyle='#b6b9b5';g.fillRect(0,y-6,256,6);g.fillStyle='#434f5b';g.fillRect(0,y+32,256,2)
    for(let col=0;col<4;col++){
      const x=12+col*62,on=(row*5+col*3+style)%9===0
      g.fillStyle='#404d59';g.fillRect(x-2,y-2,48,34)
      g.fillStyle=on?'#e4c398':'#526477';g.fillRect(x,y,44,30)
      g.fillStyle=on?'#f3ddb6':'#8496a9';g.fillRect(x+2,y+2,40,9)
      g.fillStyle='#969e9d';g.fillRect(x+20,y,2,31)
    }
  }
})))
const {x:xs,z:zs,half,bounds}=CITY
box(asphaltEdge,2,-.75,-45,580,1,500)
const canopy=[0x35543a,0x496444,0x61775a,0x53664b].map(c=>lambert(c))
const bark=lambert(0x665345),crownGeo=new T.SphereGeometry(1,10,7)
function taper(){
  const ps=[],faces=[],n=8
  for(let j=0;j<=1;j++)for(let i=0;i<n;i++){const a=i/n*Math.PI*2,r=j?.48:1;ps.push(Math.sin(a)*r,j,Math.cos(a)*r)}
  for(let i=0;i<n;i++){const a=(i+1)%n;faces.push(i,a,i+n,a,a+n,i+n)}
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(ps,3));geo.setIndex(faces);geo.computeVertexNormals()
  return geo
}
const trunkGeo=taper(),foliage=new Map(),segment=new V(),upAxis=new V(0,1,0)
function treePart(geo,material){
  if(!foliage.has(material))foliage.set(material,{geo,list:[]})
  dummy.updateMatrix();foliage.get(material).list.push(dummy.matrix.clone())
}
function treeBranch(x,y,z,dx,dy,dz,r){
  dummy.position.set(x,y,z);segment.set(dx,dy,dz)
  dummy.scale.set(r,segment.length(),r)
  dummy.quaternion.setFromUnitVectors(upAxis,segment.normalize())
  treePart(trunkGeo,bark)
}
function renderTree(x,z,k){
  const h=3.8+(k%7)*.32, drift=Math.sin(k*.83)*.23
  treeBranch(x,.1,z,drift,h*.81,.05,.125)
  for(let j=0;j<5;j++){
    const a=k*1.18+j*2.4,r=.60+(j%3)*.24
    const dx=Math.cos(a)*r,dz=Math.sin(a)*r
    const y=h*(.59+j*.072)
    treeBranch(x+drift*.48,y-.64,z,dx,.96,dz,.07)
    dummy.position.set(x+dx+drift,y+.58,z+dz)
    dummy.rotation.set(.18*Math.sin(a),a,-.14);dummy.scale.set(.94+r*.38,.76+r*.31,.96)
    treePart(crownGeo,canopy[(k+j)%canopy.length])
  }
  dummy.position.set(x+drift,h+.13,z);dummy.rotation.set(.14,k,.09);dummy.scale.set(1.08,.94,1.04)
  treePart(crownGeo,canopy[k%canopy.length])
}
for(const [i,lot] of CITY_LOTS.entries()){
  const {x:ix,z:iz,w,d,park,buildings}=lot
  box(stone,ix,-.006,iz,w,.22,d)
  if(park){
    box(dryPark,ix,.118,iz,w-4,.045,d-4)
    box(curb,ix,.151,iz,w-4,.046,2.5)
    // Leave a clear center and an open entrance from every side.
    for(let k=0;k<7;k++){
      const tx=ix+(k%4-1.5)*7+Math.sin(i*2.1+k)*1.1
      const tz=iz+(k<4?-1:1)*(d*.28)+Math.cos(i+k)*1.4
      renderTree(tx,tz,i*11+k)
    }
  }else for(const b of buildings){
    box(facades[b.style],b.x,b.h*.5+.10,b.z,b.w,b.h,b.d)
    box(roof,b.x,b.h+.2,b.z,b.w+.32,.35,b.d+.32)
    if(b.plant)box(stone,b.x,b.h+.88,b.z,b.w*.31,1.6,b.d*.31)
  }
}
for(const [material,{geo,list}] of foliage){
  const batch=new T.InstancedMesh(geo,material,list.length)
  list.forEach((matrix,i)=>batch.setMatrixAt(i,matrix))
  batch.instanceMatrix.needsUpdate=true;batch.castShadow=!lite;batch.receiveShadow=true;scene.add(batch)
}
for(const x of xs)for(let z=zs[0]-4;z<zs.at(-1);z+=4.35){
  if(zs.some(q=>Math.abs(q-z)<8))continue
  for(const side of [-1,1]){
    box(amber,x+side*.13,.009,z,.10,.016,3.79)
    box(stripe,x+side*5.64,.01,z,.11,.016,3.91)
  }
}
for(const z of zs)for(let x=xs[0]-4;x<xs.at(-1);x+=4.35){
  if(xs.some(q=>Math.abs(q-x)<8))continue
  for(const side of [-1,1]){
    box(amber,x,.009,z+side*.13,3.79,.016,.10)
    box(stripe,x,.01,z+side*5.64,3.91,.016,.11)
  }
}
const lampPositions=[]
for(const x of xs)for(const z of zs){
  for(const side of [-1,1]){
    if(onStreet(x,z+side*7.6))for(let i=-4;i<=4;i++)box(stripe,x+i*1.03,.019,z+side*7.6,.45,.015,2.05)
    if(onStreet(x+side*7.6,z))for(let i=-4;i<=4;i++)box(stripe,x+side*7.6,.019,z+i*1.03,2.05,.015,.45)
  }
  box(pole,x+6.65,2.46,z+6.65,.105,4.95,.105)
  box(pole,x+5.8,4.87,z+6.65,1.75,.10,.10)
  box(glass,x+4.96,4.75,z+6.65,.37,.14,.26)
  lampPositions.push({x:x+4.96,z:z+6.65})
}
for(let z=zs[0]-11;z>bounds[2]+4;z-=4)box(amber,0,.009,z,.13,.015,2.5)
const gateZ=CITY.exit.z+5
box(pole,-5.86,2.2,gateZ,.2,4.4,.23);box(pole,5.86,2.2,gateZ,.2,4.4,.23)
box(pole,0,4.5,gateZ,11.9,.31,.32)
const exitSign=new T.Mesh(new T.PlaneGeometry(5.9,1.2),new T.MeshBasicMaterial({map:makeTexture(512,104,g=>{
  g.fillStyle='#265743';g.fillRect(0,0,512,104);g.strokeStyle='#eef7ee';g.lineWidth=5;g.strokeRect(8,7,496,90)
  g.fillStyle='#f5fff8';g.font='bold 49px sans-serif';g.textAlign='center';g.fillText('АЛЬПЫ  ↑',256,70)
})}))
exitSign.position.set(0,4.32,gateZ+.21);scene.add(exitSign)
for(const [m,arr] of items){
  const o=new T.InstancedMesh(cube,m,arr.length)
  arr.forEach((v,i)=>o.setMatrixAt(i,v));o.instanceMatrix.needsUpdate=true
  o.receiveShadow=true;o.castShadow=facades.includes(m)||m===roof||m===pole
  scene.add(o)
}
const lamps=cityLighting(scene,car,lampPositions,lite)
const glowTexture=makeTexture(64,64,g=>{
  const fade=g.createRadialGradient(32,32,1,32,32,30)
  fade.addColorStop(0,'#ffecbbca');fade.addColorStop(.26,'#ffda9866');fade.addColorStop(1,'#ffcf8000')
  g.fillStyle=fade;g.fillRect(0,0,64,64)
})
const bloom=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:glowTexture,opacity:.52,transparent:true,depthWrite:false}),lite?8:16)
bloom.count=0;bloom.frustumCulled=false;bloom.renderOrder=2;scene.add(bloom)
const bloomPose=new T.Object3D()
function drawLampGlow(){
  const close=wet?nearestLampIndices(lampPositions,x,z,lite?8:16):[]
  close.forEach((index,i)=>{
    bloomPose.position.copy(lamps.haloPoints[index])
    bloomPose.quaternion.copy(camera.quaternion);bloomPose.scale.set(1.50,.87,1);bloomPose.updateMatrix()
    bloom.setMatrixAt(i,bloomPose.matrix)
  })
  bloom.count=close.length;bloom.instanceMatrix.needsUpdate=true
}
const rain=worldRain(scene,{lite,reduced,ground:({center},rand)=>{
  const x=center.x+(rand()-.5)*36,z=center.z+(rand()-.5)*44
  return {x,y:onStreet(x,z)?0:.105,z,receiver:onStreet(x,z)}
}})
const spray=puddleSpray(scene,{budget:lite?34:92,reduced})
let wet=true, x=CITY.start.x,z=CITY.start.z,yaw=0,speed=0,steer=0,spin=0,rideY=.005,selected=-1,reached=false,leaving=false
let last=performance.now(),cabinView=false,sound=null,photoTimer,distance=0
const keys=new Set(),touches=new Map()
const map=$('map').getContext('2d'), routeMap=$('cityMap').getContext('2d'), dial=$('dial').getContext('2d')
const mapX=v=>16+(v-bounds[0])/(bounds[1]-bounds[0])*188,mapZ=v=>16+(v-bounds[2])/(bounds[3]-bounds[2])*188
const mapBase=document.createElement('canvas');mapBase.width=mapBase.height=220
{
  const g=mapBase.getContext('2d');g.fillStyle='#101e2d';g.fillRect(0,0,220,220)
  g.strokeStyle='#6b8397';g.lineWidth=4
  for(const v of xs){g.beginPath();g.moveTo(mapX(v),mapZ(v===0?bounds[2]:zs[0]));g.lineTo(mapX(v),mapZ(zs.at(-1)));g.stroke()}
  for(const v of zs){g.beginPath();g.moveTo(mapX(xs[0]),mapZ(v));g.lineTo(mapX(xs.at(-1)),mapZ(v));g.stroke()}
}
for(const [i,d] of CITY.destinations.entries()){
  const o=document.createElement('option');o.value=String(i);o.textContent=d.name;$('destination').append(o)
}
function drawMap(){
  map.drawImage(mapBase,0,0)
  for(const [i,p] of CITY.destinations.entries()){
    map.fillStyle=i===selected?'#fed6a0':i===3?'#8af2b8':'#bedcf0'
    map.beginPath();map.arc(mapX(p.x),mapZ(p.z),i===selected?6:4,0,Math.PI*2);map.fill()
  }
  map.save();map.translate(mapX(x),mapZ(z));map.rotate(yaw)
  map.fillStyle='#ff707e';map.beginPath();map.moveTo(0,-8);map.lineTo(5,5);map.lineTo(-5,5);map.closePath();map.fill();map.restore()
  const target=CITY.destinations[selected]
  if(target){
    const d=Math.hypot(target.x-x,target.z-z);if(d<9)reached=true
    $('waypoint').textContent=reached?'На месте':Math.ceil(d)+' м до точки'
  }else $('waypoint').textContent=''
  if(!$('cityRoute').hidden)routeMap.drawImage($('map'),0,0)
}
function updateWeather(){
  roadMesh.material=wet?road.material:asphaltDry
  scene.background.set(wet?0xa7b1b6:0xb9d7ec);scene.fog.color.set(wet?0xadb8bd:0xb5d0e1);scene.fog.density=wet?.009:.0048
  sun.intensity=wet?1.05:2.35;scene.environmentIntensity=wet?.75:.58
  $('wetStatus').hidden=!wet;$('weather').textContent=wet?'Погода: дождь':'Погода: сухо';$('weather').setAttribute('aria-pressed',String(wet));rain.set(wet)
  $('cityLink').href='./?from=city&weather='+(wet?'rain':'dry')
  if(!wet)spray.update({active:false})
}
$('weather').onclick=()=>{wet=!wet;updateWeather()}
updateWeather()
function flipCamera(){
  cabinView=!cabinView;resetCamera=true
  const spec=cameraSpec(cabinView,wet,speed)
  camera.fov=spec.fov;camera.updateProjectionMatrix()
  if(windshield)windshield.visible=cabinView?false:initialGlass
  $('cam').setAttribute('aria-pressed',String(cabinView))
  $('cam').setAttribute('aria-label',cabinView?'Вид снаружи':'Вид из салона')
}
$('cam').onclick=()=>{flipCamera();$('cam').blur()}
const menu=$('overlay'),route=$('cityRoute'),garage=$('garage')
const pad=steeringControl($('steerPad'),$('steerMode'),(event,box)=>
  gameViewport().rotated?{offset:event.clientY-box.top,width:box.height}:{offset:event.clientX-box.left,width:box.width})
const blocked=()=>!menu.hidden||!route.hidden||!garage.hidden
function syncOverlay(){
  for(const el of document.querySelectorAll('nav,#touch,#map')){
    el.inert=blocked()
  }
  sound?.update({speed,wet,paused:blocked()})
}
function pause(){
  clear()
  menu.hidden=!menu.hidden
  $('distance').textContent=distance.toFixed(2)+' км'
  syncOverlay()
  if(!menu.hidden)$('resume').focus()
}
$('pause').onclick=$('resume').onclick=pause
function showRoute(open){
  clear();route.hidden=!open
  syncOverlay()
  if(open){drawMap();$('closeRoute').focus()}
}
$('map').onclick=()=>showRoute(true)
$('map').onkeydown=e=>{
  if(e.code==='Enter'||e.code==='Space'){e.preventDefault();showRoute(true)}
}
$('closeRoute').onclick=()=>showRoute(false)
$('destination').onchange=()=>{
  selected=$('destination').value===''?-1:Number($('destination').value);reached=false;drawMap()
}
$('sound').onclick=async()=>{
  try{
    sound??=createCitySound(window.AudioContext||window.webkitAudioContext)
    if(!sound)return
    const on=await sound.toggle()
    $('sound').classList.toggle('on',on)
    $('sound').setAttribute('aria-pressed',String(on))
    $('wave').setAttribute('d',on?'M16 9q3 3 0 6M19 5q7 7 0 14':'m17 10 5 5m0-5-5 5')
    sound.update({speed,wet,paused:blocked()})
  }catch{ $('sound').title='Звук недоступен' }
  $('sound').blur()
}
function paintCar(color){
  const [name,value]=paintOptions.find(p=>p[1]===color)||paintOptions[4]
  body?.material.color.set(value);$('paintName').textContent=name
  for(const b of $('palette').children)b.setAttribute('aria-pressed',String(b.title===name))
}
for(const [name,color] of paintOptions){
  const b=document.createElement('button')
  b.title=name;b.setAttribute('aria-label',name);b.style.setProperty('--paint',color)
  b.onclick=()=>{
    paintCar(color)
    chosen=color
    try{localStorage.setItem('alpine.paint',color)}catch{}
    drawFrame(performance.now(),true)
  }
  $('palette').append(b)
}
paintCar(chosen)
function showGarage(open){
  clear();garage.hidden=!open;document.body.classList.toggle('garage',open)
  syncOverlay()
  const spec=cameraSpec(cabinView,wet,speed)
  camera.fov=open?48:spec.fov;camera.updateProjectionMatrix();resetCamera=true
  if(windshield)windshield.visible=open?initialGlass:!cabinView&&initialGlass
  if(open){
    const angle=yaw+.9
    camera.position.set(x+Math.sin(angle)*5,rideY+1.7,z-Math.cos(angle)*5)
    camera.lookAt(x,rideY+.65,z);drawFrame(performance.now(),true)
    $('done').focus()
  }
}
$('customize').onclick=()=>showGarage(true)
$('done').onclick=()=>showGarage(false)
$('photo').onclick=()=>{
  if(!$('loading').hidden)return
  drawFrame(performance.now(),true)
  $('world').toBlob(blob=>{
    if(!blob)return
    const url=URL.createObjectURL(blob),link=document.createElement('a')
    link.download='Alpine-Run-City.png';link.href=url;link.click()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
    $('photoNotice').textContent='Скачивание фото'
    clearTimeout(photoTimer);photoTimer=setTimeout(()=>$('photoNotice').textContent='',1600)
  },'image/png')
  $('photo').blur()
}
const bind={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake',Space:'hand'}
function clear(){keys.clear();touches.clear();pad.reset();document.querySelectorAll('#touch [data-code]').forEach(b=>b.classList.remove('active'))}
const reset=()=>{x=CITY.start.x;z=CITY.start.z;yaw=speed=steer=spin=0;resetCamera=true}
addEventListener('keydown',e=>{
  if(e.code==='Escape'&&!e.repeat){
    e.preventDefault();if(!garage.hidden)showGarage(false);else if(!route.hidden)showRoute(false);else pause();return
  }
  if(blocked()||e.target.closest?.('button,select,a'))return
  const k=bind[e.code];if(k){e.preventDefault();keys.add(k)}
  if(e.code==='KeyR')reset()
  if(e.repeat)return
  if(e.code==='KeyC')flipCamera()
  if(e.code==='KeyM')$('sound').click()
  if(e.code==='KeyG')showGarage(true)
  if(e.code==='KeyK')showRoute(true)
})
addEventListener('keyup',e=>keys.delete(bind[e.code]))
addEventListener('blur',clear);document.addEventListener('visibilitychange',clear)
for(const b of document.querySelectorAll('#touch [data-code]')){
  b.onpointerdown=e=>{e.preventDefault();touches.set(e.pointerId,bind[b.dataset.code]);b.setPointerCapture(e.pointerId);b.classList.add('active')}
  const up=e=>{touches.delete(e.pointerId);if(![...touches.values()].includes(bind[b.dataset.code]))b.classList.remove('active')}
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=up
}
function button(k){return keys.has(k)||[...touches.values()].includes(k)}
const desired=new V(),look=new V(),center=new V(),eye=new V(),dir=new V(0,0,-1),right=new V(1,0,0)
let resetCamera=true
function update(dt){
  const gas=button('gas'),brake=button('brake'),hand=button('hand')
  const turn=-pad.axis||Number(button('right'))-Number(button('left'))
  distance+=Math.abs(speed)*dt/1000
  steer+=(turn-steer)*(1-Math.exp(-8*dt))
  if(gas)speed+=dt*(wet?9:11)
  if(brake)speed-=dt*(speed>0?(wet?17:22):5)
  const drag=dt*((hand?23:gas||brake?.38:2.1)+speed*speed*.0035)
  speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-drag)
  speed=Math.max(-8,Math.min(wet?40:49,speed))
  yaw+=steer*speed*dt*.29/(1+Math.abs(speed)*.13)*(hand?1.46:1)
  const moved=advanceCity(x,z,Math.sin(yaw)*speed*dt,-Math.cos(yaw)*speed*dt)
  x=moved.x;z=moved.z
  if(moved.blocked)speed*=Math.exp(-9*dt)
  if(atAlpineExit(x,z,yaw,speed)&&!leaving){
    leaving=true;$('cityHint').textContent='Выезд в Альпы…'
    if(!chosen)try{localStorage.setItem('alpine.paint','#8851d8')}catch{}
    location.assign('./?from=city&weather='+(wet?'rain':'dry'))
    return
  }
  rideY+=((onStreet(x,z)?.005:.125)-rideY)*(1-Math.exp(-14*dt))
  center.set(x,rideY,z);car.position.copy(center);car.rotation.y=-yaw
  for(const m of tail)m.emissiveIntensity=brake||hand?2.3:.61
  spin-=speed*dt/.35
  wheels.forEach((wheel,i)=>{if(wheel)wheel.rotation.set(spin-Math.PI/2,i<2?steer*.28:0,0,'YXZ')})
  if(steering){steering.quaternion.copy(steeringNeutral);steering.rotateY(steer*1.4)}
  const spec=cameraSpec(cabinView,wet,speed)
  if(spec.cabin){
    eye.fromArray(spec.eye)
    camera.position.copy(car.localToWorld(eye));camera.quaternion.copy(car.quaternion);camera.rotateX(spec.tilt)
  }else{
    const dist=spec.distance
    desired.set(x-Math.sin(yaw)*dist,rideY+spec.height,z+Math.cos(yaw)*dist)
    if(resetCamera||reduced.matches){camera.position.copy(desired);resetCamera=false}
    else camera.position.lerp(desired,1-Math.exp(-10*dt))
    look.set(x+Math.sin(yaw)*3.1,.9,z-Math.cos(yaw)*3.1);camera.lookAt(look)
  }
  sun.target.position.copy(center);sun.position.set(x-36,36,z+25)
  const v=Math.round(Math.abs(speed)*3.6),gear=Math.max(1,Math.ceil(v/44))
  drawDial(dial,v,speed<-.25?'R':v?gear:'N',gear>1?.53+.42*(v-(gear-1)*44)/44:.1+.87*v/44)
  $('heading').textContent=compass(yaw)
  drawMap()
  const message=z<zs[0]-2&&Math.abs(x)<9?'Прямо под знаком — выезд в Альпы':$('waypoint').textContent
  if($('cityHint').textContent!==message)$('cityHint').textContent=message
}
function resize(){const {width,height}=gameViewport();camera.aspect=width/height;camera.updateProjectionMatrix();render.setPixelRatio(lite?1:Math.min(1.6,devicePixelRatio));render.setSize(width,height)}
window.addEventListener('resize',resize);window.addEventListener('gameviewportchange',()=>{clear();resetCamera=true;resize()});resize()
function drawFrame(t,force=false){
  lamps.update(x,z,steer,wet,t);drawLampGlow()
  if(wet)road.draw({camera,asphalt:roadMesh,hide:[shadow,rain.mesh,spray.mesh],frame:{p:center.clone().setY(0),dir,r:right},time:t,force})
  render.render(scene,camera)
}
function animate(t){
  if(leaving)return
  requestAnimationFrame(animate)
  const dt=Math.min(.05,(t-last)/1000);last=t
  if(document.hidden||blocked()){sound?.update({speed,wet,paused:true});return}
  update(dt)
  rain.update({camera,center,dt})
  spray.update({car,camera,dt,speed,active:wet})
  sound?.update({speed,wet,paused:false})
  drawFrame(t);$('loading').hidden=true
}
requestAnimationFrame(animate)
