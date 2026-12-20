import {hingedDoor} from './city-door.js'
import {dealership,atDealer,showroom,storefront} from './dealer.js'
import {finish} from './fleet.js'
import {cityWorld} from './city-world.js'
import {apps} from './city-apps.js'
import {cityPhone} from './city-phone.js'
import {wardrobe} from './wardrobe.js'
import {doorAt,footControls,walkable,seatFrame,jumpFrame} from './city-foot.js'
import {loadDriver} from './driver.js'
import {steeringControl} from './steering.js'
import {drawDial} from './drive-dial.js'
import {paintOptions} from './drive-paint.js'
import {gameViewport,gamePointer,steeringAxis} from './landscape.js'
import {citySurface} from './city-road.js'
import {windscreen} from './city-windscreen.js'
import {waterfront} from './city-waterfront.js'
import {cityTrees} from './city-trees.js'
import {cityStreets} from './city-streets.js'
import {cityArchitecture} from './city-architecture.js'
import {detailCar,drivingDetail} from './city-car.js'
import {cameraRange,cameraSpec,createDriveLook} from './city-camera.js'
import * as T from './engine.js'
import {CITY,CITY_LOTS,fitsCityCar,onStreet,atAlpineExit,advanceCity} from './city-map.js'
import {rainyRoad,puddleSpray} from './rain-drive.js'
import {worldRain} from './world-rain.js'
import {cityLighting,citySky,compass,createCitySound,nearestLampIndices} from './city-atmosphere.js'
import {startProgress} from './progress.js'
await startProgress()
const $=id=>document.getElementById(id),V=T.Vector3
const render=new T.WebGLRenderer({canvas:$('world'),antialias:true})
const scene=new T.Scene(),camera=new T.PerspectiveCamera(cameraSpec(false,true,0).fov,1,.08,770)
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
const [roadtex,env,ao,grassTex,model,paving,relief,panoramas]=await Promise.all([
  loader.loadAsync('./asphalt_02.jpg'),loader.loadAsync('./city-env.jpg'),loader.loadAsync('./ao.png'),loader.loadAsync('./grass_path_2.jpg'),
  new T.GLTFLoader().setDRACOLoader(draco).loadAsync('./ferrari.glb'),loader.loadAsync('./pavement.jpg'),loader.loadAsync('./road-normal.jpg'),loader.loadAsync('./city-sky.jpg')
])
roadtex.colorSpace=env.colorSpace=T.SRGBColorSpace;roadtex.wrapS=roadtex.wrapT=T.RepeatWrapping;roadtex.anisotropy=lite?1:4
env.mapping=T.EquirectangularReflectionMapping;scene.environment=env;scene.environmentIntensity=.75
const sky=citySky(T,scene,panoramas)
const shadow=new T.Mesh(new T.PlaneGeometry(2.62,5.1),new T.MeshBasicMaterial({map:ao,blending:T.MultiplyBlending,transparent:true,premultipliedAlpha:true,depthWrite:false}))
shadow.rotation.x=-Math.PI/2;shadow.position.y=.009
const ferrari=model.scene.children[0],car=new T.Group()
scene.add(car);car.add(ferrari,shadow)
const part=name=>ferrari.getObjectByName(name),body=part('body')
const details=detailCar({model:ferrari,renderer:render,scene,car,software:lite,makeTexture})
const carDetail=drivingDetail(ferrari)
const driver=await loadDriver(car)
const wheels=['fl','fr','rl','rr'].map(n=>part('wheel_'+n))
const steering=part('steering_wheel'),steeringNeutral=steering?.quaternion.clone(),windshield=part('glass')
const drops=windscreen(ferrari,windshield,reduced)
const initialGlass=windshield?.visible??true
const surface=citySurface({map:roadtex,relief,makeTexture})
const road=rainyRoad({T,renderer:render,scene,map:roadtex,enabled:true,surface,interval:lite?128:44})
const asphaltDry=new T.MeshLambertMaterial({color:0x777d84,map:roadtex,side:T.DoubleSide})
const roadMesh=(()=>{
  const ps=[],uv=[],ix=[]
  function quad(x1,z1,x2,z2){
    const n=ps.length/3;ps.push(x1,0,z1,x1,0,z2,x2,0,z2,x2,0,z1)
    uv.push(x1/7,z1/7,x1/7,z2/7,x2/7,z2/7,x2/7,z1/7)
    ix.push(n,n+1,n+2,n,n+2,n+3)
  }
  const {x,z,half}=CITY
  for(const j of x)quad(j-half,j===0?z[0]-half-136:z[0]-half,j+half,z.at(-1)+half)
  for(const k of z)for(let i=0;i<x.length-1;i++)quad(x[i]+half,k-half,x[i+1]-half,k+half)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals()
  const o=new T.Mesh(g,road.material);o.receiveShadow=true;scene.add(o);return o
})()
function makeTexture(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h
  draw(c.getContext('2d'));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
}
const showBuildings=cityArchitecture({scene,makeTexture,environment:env,grassTex,paving})
const {x:xs,z:zs,bounds}=CITY
const coast=waterfront({scene,paving,grassTex,sky:panoramas,normal:relief})
cityTrees(scene,makeTexture)
const streets=cityStreets({scene,makeTexture,roadtex})
const lampPositions=streets.points
const lamps=cityLighting(scene,car,lampPositions,lite)
const bloom=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:streets.glow,color:0xffdeb4,opacity:.86,transparent:true,depthWrite:false}),lite?8:16)
bloom.count=0;bloom.frustumCulled=false;bloom.renderOrder=2;scene.add(bloom)
const bloomPose=new T.Object3D()
function drawLampGlow(){
  const close=wet?nearestLampIndices(lampPositions,x,z,lite?8:16):[]
  for(let i=0;i<surface.streetLamps.length;i++){
    const position=lamps.haloPoints[close[i]]
    if(position)surface.streetLamps[i].copy(position)
    else surface.streetLamps[i].set(1000,10,1000)
  }
  close.forEach((index,i)=>{
    bloomPose.position.copy(lamps.haloPoints[index])
    bloomPose.quaternion.copy(camera.quaternion);bloomPose.scale.set(3.68,2.64,1);bloomPose.updateMatrix()
    bloom.setMatrixAt(i,bloomPose.matrix)
  })
  bloom.count=close.length;bloom.instanceMatrix.needsUpdate=true
}
const rainAxis=new V()
const rain=worldRain(scene,{lite,reduced,heavy:true,ground:({camera},rand)=>{
  camera.getWorldDirection(rainAxis)
  const depth=3+rand()*(24+Math.max(0,speed)*.35)
  const side=(rand()-.5)*(5+depth*camera.aspect)
  const x=camera.position.x+depth*rainAxis.x-side*rainAxis.z
  const z=camera.position.z+depth*rainAxis.z+side*rainAxis.x
  return {x,y:onStreet(x,z)?0:.105,z,receiver:onStreet(x,z)}
}})
const spray=puddleSpray(scene,{budget:lite?54:118,reduced,film:.51})
let invalidateView=true
let wet=true, x=CITY.start.x,z=CITY.start.z,yaw=0,speed=0,steer=0,spin=0,rideY=.005,selected=-1,reached=false,leaving=false
let last=performance.now(),cabinView=false,sound=null,photoTimer,distance=0
const keys=new Set(),touches=new Map()
const map=$('map').getContext('2d'), routeMap=$('cityMap').getContext('2d'), dial=$('dial').getContext('2d')
const mapX=v=>16+(v-bounds[0])/(bounds[1]-bounds[0])*188,mapZ=v=>16+(v-bounds[2])/(bounds[3]-bounds[2])*188
const mapBase=document.createElement('canvas');mapBase.width=mapBase.height=440
map.scale(2,2)
{
  const g=mapBase.getContext('2d');g.scale(2,2)
  g.fillStyle='#16415a';g.fillRect(0,0,220,220)
  g.fillStyle='#162b32';g.fillRect(13,mapZ(zs[0])-5,210,210)
  for(const lot of CITY_LOTS){
    const place=(b,color)=>{
      const x0=mapX(b.x-b.w/2),z0=mapZ(b.z-b.d/2)
      g.fillStyle=color;g.fillRect(x0,z0,mapX(b.x+b.w/2)-x0,mapZ(b.z+b.d/2)-z0)
    }
    place(lot,lot.park?'#296354':'#142132')
    for(const b of lot.buildings)place(b,'#2c4053')
  }
  g.beginPath()
  for(const v of xs){g.moveTo(mapX(v),mapZ(v===0?bounds[2]:zs[0]));g.lineTo(mapX(v),mapZ(zs.at(-1)))}
  for(const v of zs){g.moveTo(mapX(xs[0]),mapZ(v));g.lineTo(mapX(xs.at(-1)),mapZ(v))}
  g.lineCap='round';g.strokeStyle='#101c2e';g.lineWidth=6.2;g.stroke()
  g.strokeStyle='#657e92';g.lineWidth=4;g.stroke()
  g.fillStyle='#d3dee4';g.textAlign='center';g.font='bold 10px Arial'
  g.fillText('С',mapX(0),10)
}
for(const [i,d] of CITY.destinations.entries()){
  const o=document.createElement('option');o.value=String(i);o.textContent=d.name;$('destination').append(o)
}
const game=cityWorld({scene,car,driver,camera,loan(id){
  speed=steer=0
  dealer.loan(id)
  invalidateView=true
},shotSound:()=>sound?.shot(),buildings:CITY_LOTS.flatMap(l=>l.buildings)})
storefront(scene,makeTexture)
const lastMap={}
function drawMap(){
  const px=walking?person.x:x,pz=walking?person.z:z,angle=walking?yaw+driveLook.yaw:yaw
  const open=!$('cityRoute').hidden
  if(lastMap.revision===game.revision&&lastMap.x===px&&lastMap.z===pz&&lastMap.yaw===angle&&lastMap.walking===walking&&lastMap.selected===selected&&lastMap.open===open)return
  Object.assign(lastMap,{revision:game.revision,x:px,z:pz,yaw:angle,walking,selected,open})
  map.drawImage(mapBase,0,0,220,220)
  map.strokeStyle='#16212e';map.lineWidth=1.7
  for(const [i,p] of CITY.destinations.entries()){
    map.fillStyle=p===showroom?'#57ffcd':i===selected?'#fed6a0':i===3?'#8af2b8':'#bedcf0'
    map.beginPath();map.arc(mapX(p.x),mapZ(p.z),i===selected?6:3.9,0,Math.PI*2);map.fill();map.stroke()
  }
  if(walking){
    map.save();map.translate(mapX(x),mapZ(z));map.rotate(yaw)
    map.fillStyle='#56e3ff';map.fillRect(-3,-5,6,10);map.strokeRect(-3,-5,6,10);map.restore()
  }
  if(CITY.destinations[selected]===showroom){
    map.save();map.strokeStyle='#57ffcd';map.lineWidth=2;map.setLineDash([3,2])
    map.beginPath();map.moveTo(mapX(px),mapZ(pz));map.lineTo(mapX(showroom.x),mapZ(showroom.z));map.stroke()
    map.restore()
  }
  game.mapLayer(map,mapX,mapZ,px,pz)
  map.save();map.translate(mapX(px),mapZ(pz));map.rotate(angle)
  map.strokeStyle='#fff4ed';map.fillStyle='#ff4936';map.lineJoin='round'
  map.beginPath();map.moveTo(0,-10);map.lineTo(6,6);map.lineTo(0,3);map.lineTo(-6,6);map.closePath()
  map.stroke();map.fill();map.restore()
  const target=CITY.destinations[selected]
  if(target){
    const d=Math.hypot(target.x-px,target.z-pz);if(d<9)reached=true
    $('waypoint').textContent=reached?'На месте':Math.ceil(d)+' м до точки'
  }else $('waypoint').textContent=''
  if(open)routeMap.drawImage($('map'),0,0)
}
function updateWeather(){
  invalidateView=true
  roadMesh.material=wet?road.material:asphaltDry
  sky.set(wet)
  scene.fog.color.set(wet?0xa0a8b0:0xb9d1df);scene.fog.density=wet?.0145:.0057
  scene.background.copy(scene.fog.color)
  hemi.intensity=wet?1.26:1.53
  sun.color.set(wet?0xe5edff:0xffe4b5)
  sun.intensity=wet?.63:2.65;scene.environmentIntensity=wet?.62:.85
  $('wetStatus').hidden=!wet;$('weather').textContent=wet?'Погода: дождь':'Погода: сухо';$('weather').setAttribute('aria-pressed',String(wet));rain.set(wet)
  $('cityLink').href='./?from=city&weather='+(wet?'rain':'dry')
  if(!wet)spray.update({active:false})
}
$('weather').onclick=()=>{wet=!wet;updateWeather()}
updateWeather()
function flipCamera(){
  cabinView=!cabinView;drag=null;driveLook.reset();resetCamera=true;invalidateView=true
  const spec=cameraSpec(cabinView,wet,speed)
  camera.fov=spec.fov;camera.updateProjectionMatrix()
  if(windshield)windshield.visible=cabinView?false:initialGlass
  $('cam').setAttribute('aria-pressed',String(cabinView))
  $('cam').setAttribute('aria-label',cabinView?'Вид снаружи':'Вид из салона')
}
$('cam').onclick=()=>{flipCamera();$('cam').blur()}
const menu=$('overlay'),route=$('cityRoute'),garage=$('garage')
const pad=steeringControl($('steerPad'),$('steerMode'),steeringAxis)
const editing=()=>!$("wardrobe").hidden
const phone=cityPhone({
  canOpen:()=>!blocked()&&!transition,
  sync(){clear();syncOverlay();if(phone.isOpen())showApp("home");else document.activeElement?.blur()}
})
const showApp=apps({phone,game})
const blocked=()=>phone.isOpen()||editing()||!menu.hidden||!route.hidden||!garage.hidden
function syncOverlay(){
  for(const el of document.querySelectorAll('nav,#touch,#map,#enterCar,#footPad,#fire,#visitDealer')){
    el.inert=blocked()
  }
  sound?.update({speed,wet,paused:blocked(),walking})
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
    sound.update({speed,wet,paused:blocked(),walking})
  }catch{ $('sound').title='Звук недоступен' }
  $('sound').blur()
}
const dealer=dealership({
  account:game.account,car,ferrari,body,
  canVisit:()=>!walking&&!game.trip&&!transition&&Math.abs(speed)<.65&&atDealer(x,z),
  navigate(){
    selected=CITY.destinations.indexOf(showroom);$('destination').value=String(selected)
    reached=false;drawMap()
  },
  show(open){
    if(open)speed=0
    else {
      camera.clearViewOffset()
      if(CITY.destinations[selected]===showroom){
        selected=-1;$('destination').value='';reached=false
      }
    }
    showGarage(open)
  },
  refresh(){garageCamera();drawFrame(performance.now(),true)}
})
function paintCar(color){
  const [name,value]=paintOptions.find(p=>p[1]===color)||paintOptions[4]
  dealer.paint(color);$('paintName').textContent=color===value?name:'Заводской цвет'
  for(const b of $('palette').children)b.setAttribute('aria-pressed',String(color===value&&b.title===name))
}
for(const [name,color] of paintOptions){
  const b=document.createElement('button')
  b.title=name;b.setAttribute('aria-label',name);b.style.setProperty('--paint',color)
  b.onclick=()=>{
    paintCar(color)
    const {state}=game.account
    state.finishes??={}
    state.finishes[dealer.spec.id]=color;game.account.save()
    drawFrame(performance.now(),true)
  }
  $('palette').append(b)
}
paintCar(finish(game.account.state,dealer.spec))
const buildings=CITY_LOTS.flatMap(lot=>lot.buildings)
let photoYaw=.9,photoTilt=.21,drag=null,queued=false
const driveLook=createDriveLook()
function nearWall(distance){
  if(camera.near===distance)return
  camera.near=distance;camera.updateProjectionMatrix()
}
function garageCamera(){
  const angle=yaw+photoYaw,dx=Math.sin(angle),dz=-Math.cos(angle)
  if(dealer.open){
    const {width,height}=gameViewport()
    camera.setViewOffset(width,height,width*.204,0,width,height)
  }
  const radius=dealer.open?Math.max(5.9,10.5/camera.aspect):Math.max(5.1,5.55/camera.aspect)
  const range=cameraRange(buildings,x,z,dx,dz,radius*Math.cos(photoTilt))
  // When parked tight to a building, move up instead of putting the lens
  // inside the car or behind the shop display.
  const up=Math.sqrt(Math.max(0,radius*radius-range*range))
  camera.position.set(x+dx*range,rideY+.65+up,z+dz*range)
  camera.lookAt(x,rideY+.65,z)
  nearWall(up>3.1?Math.max(.08,up-2.08):.08)
}
function wing(on){
  if(dealer.model)dealer.model.aero.visible=on
  else details.wing.visible=on
  $('wingToggle').setAttribute('aria-pressed',String(on))
}
details.wing.visible=game.account.state.wings?.[19]??true
$('wingToggle').onclick=()=>{
  wing(!(dealer.model?.aero.visible??details.wing.visible))
  const state=game.account.state
  state.wings??={}
  state.wings[dealer.spec.id]=dealer.model?.aero.visible??details.wing.visible
  game.account.save()
  drawFrame(performance.now(),true)
}
const world=$('world')
world.oncontextmenu=e=>e.preventDefault()
function beginLook(e){
  if(transition||drag||!menu.hidden||!route.hidden)return
  if(!dealer.open&&e.button!==(e.pointerType==='touch'?0:2))return
  e.preventDefault()
  const p=gamePointer(e)
  drag={id:e.pointerId,x:p.x,y:p.y,photo:!garage.hidden}
  world.setPointerCapture(e.pointerId)
}
function trigger(e){
  if(blocked()||!walking||!game.armed||transition)return
  e.preventDefault();game.trigger(true);e.currentTarget.setPointerCapture(e.pointerId)
}
$('fire').onpointerdown=trigger
world.onpointerdown=e=>{
  if(!dealer.open&&e.pointerType==='mouse'&&e.button===0)return trigger(e)
  beginLook(e)
}
for(const b of [world,$('fire')]){
  for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,()=>game.trigger(false))
}
world.onpointermove=e=>{
  // Pointer Events report extra mouse-button presses/releases as moves.
  if(!drag&&e.pointerType==='mouse'&&e.button===2&&(e.buttons&2))return beginLook(e)
  if(!drag||e.pointerId!==drag.id)return
  if(!dealer.open&&e.pointerType!=='touch'&&!(e.buttons&2)){
    drag=null
    if(world.hasPointerCapture(e.pointerId))world.releasePointerCapture(e.pointerId)
    return
  }
  const p=gamePointer(e)
  const dx=p.x-drag.x,dy=p.y-drag.y
  drag.x=p.x;drag.y=p.y
  if(!drag.photo){driveLook.move(dx,dy,cabinView);return}
  photoYaw+=dx*.009
  photoTilt=T.MathUtils.clamp(photoTilt+dy*.005,.032,1.20)
  if(!queued){
    queued=true
    requestAnimationFrame(t=>{
      queued=false
      if(!garage.hidden){garageCamera();drawFrame(t,true)}
    })
  }
}
world.onpointerup=world.onpointercancel=world.onlostpointercapture=e=>{
  if(drag?.id===e.pointerId)drag=null
}
function showGarage(open){
  if(open&&game.trip)return
  clear();drag=null;invalidateView=true;garage.hidden=!open;document.body.classList.toggle('garage',open)
  syncOverlay()
  const spec=cameraSpec(cabinView,wet,speed)
  camera.fov=open?48:spec.fov;camera.updateProjectionMatrix();resetCamera=true
  if(windshield)windshield.visible=open?initialGlass:!cabinView&&initialGlass
  if(open){
    paintCar(finish(game.account.state,dealer.spec))
    $('wingToggle').setAttribute('aria-pressed',String(dealer.model?.aero.visible??details.wing.visible))
    photoYaw=.94;photoTilt=.19
    garageCamera()
    drawFrame(performance.now(),true)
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
const bind={ShiftLeft:'run',ShiftRight:'run',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake',KeyR:'hand'}
function clear(){game.stop();foot.reset();drag=null;keys.clear();touches.clear();pad.reset();document.querySelectorAll('#touch [data-code]').forEach(b=>b.classList.remove('active'))}
addEventListener('keydown',e=>{
  if(dealer.open){
    if(e.code==='Escape'||e.code==='KeyB'){if(!e.repeat)dealer.close()}
    if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
      e.preventDefault();dealer.step(e.code==='ArrowRight'?1:-1)
    }
    return
  }
  if(e.code==='KeyB'&&!blocked()&&!e.repeat){dealer.visit();return}
  if(e.code==='KeyI'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!blocked()&&!transition){
    phone.toggle();showApp('bag');return
  }
  if(phone.isOpen()||(e.code==='KeyV'&&!e.ctrlKey&&!e.metaKey&&!e.altKey)){
    if(e.code==='KeyV'||e.code==='Escape'){
      e.preventDefault()
      if(!e.repeat)phone.toggle()
    }
    return
  }
  if(editing()){
    if(e.code==='Escape')editor.cancel()
    return
  }
  if(e.code==='KeyP'&&!e.repeat){editor.open();return}
  if(e.code==='Escape'&&!e.repeat){
    e.preventDefault();if(!garage.hidden)showGarage(false);else if(!route.hidden)showRoute(false);else pause();return
  }
  if(!garage.hidden&&e.code==='KeyG'&&!e.repeat){showGarage(false);return}
  if(blocked()||e.target.closest?.('button,select,a'))return
  const k=bind[e.code];if(k){e.preventDefault();keys.add(k)}
  if(e.code==='Space'||e.code==='KeyE'){
    e.preventDefault()
    if(!e.repeat){
      if(e.code==='Space')jump()
      else changeSeat()
    }
    return
  }
  if(walking||transition){if(!e.repeat&&e.code==='KeyK')showRoute(true);return}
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
let followRange=0,followYaw=0,cockpitRPM=.1,cockpitGear='N',cockpitSpeed=0
const look=new V(),center=new V(),eye=new V(),dir=new V(0,0,-1),right=new V(1,0,0)
let resetCamera=true
const foot=footControls($('stick'),$('sprint')),enter=$('enterCar')
const drivingHelp=document.querySelector('footer').innerHTML
const person=driver.body.position
const contact=new T.Mesh(new T.PlaneGeometry(1.12,.82),new T.MeshBasicMaterial({
  map:makeTexture(64,64,g=>{
    const grad=g.createRadialGradient(32,32,0,32,32,32)
    grad.addColorStop(0,'#000a');grad.addColorStop(1,'#0000')
    g.fillStyle=grad;g.fillRect(0,0,64,64)
  }),transparent:true,depthWrite:false
}))
scene.add(contact);contact.rotation.x=-Math.PI/2;contact.visible=false
let walking=false,returnCabin=false,transition=null,blend=null,vx=0,vz=0
const editor=wardrobe({driver,render,makeTexture,
  canOpen:()=>!blocked()&&!transition&&jumpTime===null,
  sync(){
    clear();invalidateView=true
    document.body.classList.toggle('dressing',editing())
    syncOverlay()
  }
})
let jumpTime=null
function jump(){
  $('jump').blur()
  if(!walking||blocked()||transition||jumpTime!==null)return
  jumpTime=0
  $('jump').disabled=true
}
$('jump').onclick=jump
function cameraBlend(duration){
  if(!cabinView&&!reduced.matches)blend={
    from:camera.position.clone(),orientation:camera.quaternion.clone(),time:0,duration
  }
}
function changeSeat(){
  enter.blur()
  if(game.locked||blocked()||transition||jumpTime!==null||Math.abs(speed)>.65)return
  const door=doorAt(x,z,yaw,walking?person:null,game.blockedFoot)
  if(!door)return
  clear();speed=steer=vx=vz=0
  steering?.quaternion.copy(steeringNeutral)
  cameraBlend(.46)
  transition={hinge:hingedDoor(car,dealer.model?.root||ferrari,dealer.spec,door.side),door,time:0,out:!walking,from:person.clone(),
    approach:walking?Math.hypot(person.x-door.x,person.z-door.z)/2.7:0}
  document.body.classList.add('boarding')
  enter.disabled=true
  if(!walking)switchPlayer(transition)
}
function boarding(dt){
  const {door,approach,out,from}=transition
  const time=transition.time+=dt
  const side=door.side,ground=onStreet(door.x,door.z)?.005:.125
  const u=Math.max(0,Math.min(1,(time-approach)/2.68))
  const t=out?u:1-u,frame=seatFrame(t,side)
  if(time<approach){
    person.lerpVectors(from,look.set(door.x,ground,door.z),time/approach)
    driver.body.rotation.y=Math.atan2(door.x-from.x,door.z-from.z)
    driver.move(dt,2.7)
  }else{
    const c=Math.cos(yaw),s=Math.sin(yaw)
    person.set(x+c*frame.offset-s*frame.back,rideY+(ground-rideY)*t+frame.height,
      z+s*frame.offset+c*frame.back)
    driver.body.rotation.y=frame.yaw-yaw
    driver.board(frame,transition.hinge.swing(frame.open,t))
    if(!transition.unlatched&&frame.open>.015){
      transition.unlatched=true;sound?.door(false)
    }else if(transition.unlatched&&!transition.latched&&frame.open<.015){
      transition.latched=true;sound?.door(true)
    }
  }
  contact.visible=t>.47
  contact.position.set(person.x,ground+.009,person.z)
  center.set(person.x,ground,person.z)
  const view=yaw-side*.98*(1-T.MathUtils.smoothstep(t,.82,1))
  const dx=-Math.sin(view),dz=Math.cos(view)
  const radius=cameraRange(buildings,person.x,person.z,dx,dz,3.42-.65*Math.sin(t*Math.PI))
  const lift=Math.max(0,2.6-radius)
  camera.position.set(person.x+dx*radius,ground+1.53+.15*t+lift,person.z+dz*radius)
  nearWall(.08)
  camera.lookAt(person.x,ground+.84+.19*t,person.z)
  if(u<1)return true
  transition.hinge.close()
  if(!out&&!returnCabin)cameraBlend(.52)
  if(!out)switchPlayer(transition)
  transition=null;clear();resetCamera=true
  document.body.classList.remove('boarding')
  return false
}
enter.onclick=changeSeat
function switchPlayer({out,door}){
  clear();driveLook.reset();resetCamera=true;invalidateView=true
  walking=contact.visible=out
  document.body.classList.toggle('on-foot',out)
  document.querySelector('footer').innerHTML=out?'<kbd>W A S D</kbd> Ходьба <kbd>Shift</kbd> Бег <kbd>Пробел</kbd> Прыжок <kbd>E</kbd> Сесть <kbd>ПКМ</kbd> Обзор':drivingHelp
  if(out){
    returnCabin=cabinView
    if(cabinView)flipCamera()
    scene.add(driver.body)
    person.set(door.x,onStreet(door.x,door.z)?.005:.125,door.z)
    driver.body.rotation.y=Math.PI-yaw-door.side*.55
  }else{
    if(returnCabin)flipCamera()
    driver.sit(0,cabinView)
  }
}
function updateFoot(dt){
  const view=yaw+driveLook.yaw,c=Math.cos(view),s=Math.sin(view)
  const lateral=foot.x+Number(button('right'))-Number(button('left'))
  const forward=foot.y+Number(button('gas'))-Number(button('brake'))
  const amount=Math.hypot(lateral,forward)
  const pace=amount<.1?0:(foot.run||button('run')?(game.account.state.energy>0?4.85:2.8):1.62)/Math.max(1,amount)
  const ease=1-Math.exp(-13*dt)
  vx+=((c*lateral+s*forward)*pace-vx)*ease
  vz+=((s*lateral-c*forward)*pace-vz)*ease
  const px=person.x,pz=person.z
  if(walkable(px+vx*dt,pz,x,z,yaw)&&!game.blockedFoot(px+vx*dt,pz))person.x+=vx*dt
  if(walkable(person.x,pz+vz*dt,x,z,yaw)&&!game.blockedFoot(person.x,pz+vz*dt))person.z+=vz*dt
  const stride=dt?Math.hypot(person.x-px,person.z-pz)/dt:0
  if(stride>.04){
    const delta=Math.atan2(person.x-px,person.z-pz)-driver.body.rotation.y
    driver.body.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-16*dt))
  }
  const ground=onStreet(person.x,person.z)?.005:.125
  contact.position.set(person.x,ground+.009,person.z)
  let rise=0
  if(jumpTime!==null){
    const frame=jumpFrame(jumpTime+=dt)
    driver.jump(frame)
    person.y=ground+frame.height
    rise=frame.air*.38
    if(jumpTime>=.82&&jumpTime-dt<.82)sound?.step(4,wet)
    if(frame.done){jumpTime=null;$('jump').disabled=false}
  }else{
    person.y+=(ground-person.y)*ease
    if(driver.move(dt,stride))sound?.step(stride,wet)
  }
  center.copy(contact.position)
  const range=cameraRange(buildings,person.x,person.z,-s,c,3.42+stride*.09)
  followRange=resetCamera?range:Math.min(range,followRange+dt*4)
  resetCamera=false
  camera.position.set(person.x-s*followRange,ground+rise+1.68+driveLook.tilt*3+Math.max(0,2.5-followRange),person.z+c*followRange)
  nearWall(.08)
  if(game.armed){
    camera.position.x+=c*.55;camera.position.z+=s*.55
    camera.lookAt(person.x+c*.55,ground+rise+1.53,person.z+s*.55)
  }else camera.lookAt(person.x,ground+rise+1.01,person.z)
  sun.target.position.copy(center);sun.position.set(person.x-36,36,person.z+25)
  const nearby=doorAt(x,z,yaw,person,game.blockedFoot)
  enter.disabled=jumpTime!==null||!nearby
  enter.textContent=nearby?'Сесть':'Авто · '+Math.ceil(Math.hypot(person.x-x,person.z-z))+' м'
  $('heading').textContent=compass(view)
  drawMap();$('cityHint').textContent=$('waypoint').textContent
}

function update(dt){
  movePlayer(dt)
  if(blend){
    const amount=1-T.MathUtils.smoothstep(blend.time+=dt,0,blend.duration)
    camera.position.lerp(blend.from,amount)
    camera.quaternion.slerp(blend.orientation,amount)
    if(!amount)blend=null
  }
  game.tick(dt,{x,z,yaw,speed,boarding:!!transition},walking&&!transition?person:null,yaw+driveLook.yaw,jumpTime===null&&!transition)
  const near=atDealer(x,z)
  $('visitDealer').textContent=near&&!game.trip&&!walking&&Math.abs(speed)<.65?'В салон · B':'Автосалон'
  if(selected===CITY.destinations.indexOf(showroom)){
    const angle=Math.atan2(showroom.x-x,z-showroom.z)-yaw-driveLook.yaw
    const arrow=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(angle*4/Math.PI)%8+8)%8]
    $('cityHint').textContent=near?(game.trip?'Завершите заказ':walking?'Сядьте за руль':Math.abs(speed)>.65?'Остановитесь у салона':'Автосалон · B'):arrow+' Автосалон · '+Math.ceil(Math.hypot(x-showroom.x,z-showroom.z))+' м'
  }
  $('customize').disabled=!!game.trip
}
function movePlayer(dt){
  if(transition&&boarding(dt))return
  if(walking)return updateFoot(dt)
  enter.disabled=game.locked||Math.abs(speed)>.65||!doorAt(x,z,yaw,null,game.blockedFoot)
  enter.textContent=Math.abs(speed)>.65?'Остановитесь':enter.disabled?'Нет места':'Выйти'

  if(game.locked)speed=0
  const gas=!game.locked&&button('gas'),brake=!game.locked&&button('brake'),hand=button('hand')
  const turn=-pad.axis||Number(button('right'))-Number(button('left'))
  distance+=Math.abs(speed)*dt/1000
  steer+=(turn-steer)*(1-Math.exp(-8*dt))
  if(gas)speed+=dt*dealer.spec.power*(wet?.84:1)
  if(brake)speed-=dt*(speed>0?(wet?17:22):5)
  const drag=dt*((hand?23:gas||brake?.38:2.1)+speed*speed*.0026)
  speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-drag)
  speed=Math.max(-8,Math.min(dealer.spec.limit/3.6*(wet?.92:1),speed))
  const nextYaw=yaw+steer*speed*dt*.29/(1+Math.abs(speed)*.13)*(hand?1.46:1)
  if(nextYaw!==yaw&&fitsCityCar(x,z,nextYaw)&&!game.blockedCar({x,z,yaw:nextYaw}))yaw=nextYaw
  const moved=advanceCity(x,z,Math.sin(yaw)*speed*dt,-Math.cos(yaw)*speed*dt,yaw)
  const dx=moved.x-x,dz=moved.z-z
  const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.4))
  for(let i=0;i<count;i++){
    const next={x:x+dx/count,z:z+dz/count,yaw}
    if(game.blockedCar(next)){game.impact(speed);speed=0;break}
    x=next.x;z=next.z
  }
  if(moved.blocked){game.impact(speed);speed*=Math.exp(-9*dt)}
  if(atAlpineExit(x,z,yaw,speed)&&!leaving){
    leaving=true;$('cityHint').textContent='Выезд в Альпы…'
    location.assign('./?from=city&weather='+(wet?'rain':'dry'))
    return
  }
  rideY+=((onStreet(x,z)?.005:.125)-rideY)*(1-Math.exp(-14*dt))
  center.set(x,rideY,z);car.position.copy(center);car.rotation.y=-yaw
  spin-=speed*dt/.35
  wheels.forEach((wheel,i)=>{if(wheel)wheel.rotation.set(spin-Math.PI/2,i<2?steer*.28:0,0,'YXZ')})
  if(steering){steering.quaternion.copy(steeringNeutral);steering.rotateY(steer*1.4)}
  const spec=cameraSpec(cabinView,wet,speed)
  driveLook.settle(dt,!!drag,speed)
  if(spec.cabin){
    nearWall(.08)
    eye.fromArray(spec.eye)
    camera.position.copy(car.localToWorld(eye));camera.quaternion.copy(car.quaternion)
    camera.rotateY(-driveLook.yaw);camera.rotateX(spec.tilt-driveLook.tilt)
  }else{
    const dist=spec.distance
    if(resetCamera||reduced.matches)followYaw=yaw
    else followYaw+=(yaw-followYaw)*(1-Math.exp(-8.7*dt))
    const viewYaw=followYaw+driveLook.yaw
    const dx=-Math.sin(viewYaw),dz=Math.cos(viewYaw)
    const limit=cameraRange(buildings,x,z,dx,dz,dist)
    if(resetCamera||reduced.matches||limit<=followRange)followRange=limit
    else followRange+=(limit-followRange)*(1-Math.exp(-6*dt))
    resetCamera=false
    const height=Math.max(.95,spec.height+Math.sin(driveLook.tilt)*Math.min(dist,7))+Math.max(0,5.24-followRange)*1.34
    camera.position.set(x+dx*followRange,rideY+height,z+dz*followRange)
    const lead=Math.min(3.4,.38+followRange*.49)
    look.set(x+Math.sin(viewYaw)*lead,rideY+.97,z-Math.cos(viewYaw)*lead)
    // Keep the rear bumper above the bottom edge when the camera lifts.
    const tight=Math.min(1.48,Math.atan2(height-.16,followRange-2.45)-.37)
    look.y=Math.min(look.y,camera.position.y-Math.tan(tight)*Math.hypot(look.x-camera.position.x,look.z-camera.position.z))
    camera.lookAt(look)
    nearWall(height>3.25?height-2.16:.08)
  }
  sun.target.position.copy(center);sun.position.set(x-36,36,z+25)
  const v=Math.round(Math.abs(speed)*3.6),gear=Math.max(1,Math.ceil(v/44))
  cockpitSpeed=v;cockpitGear=speed<-.25?'R':v?gear:'N'
  cockpitRPM=gear>1?.53+.42*(v-(gear-1)*44)/44:.1+.87*v/44
  drawDial(dial,v,cockpitGear,cockpitRPM)
  $('heading').textContent=compass(yaw)
  drawMap()
  const message=z<zs[0]-2&&Math.abs(x)<9?'Прямо под знаком — выезд в Альпы':$('waypoint').textContent
  if($('cityHint').textContent!==message)$('cityHint').textContent=message
}
let density=1.6,samples=0,totalTime=0
function resize(){
  const {width,height}=gameViewport()
  camera.aspect=width/height;camera.updateProjectionMatrix()
  const ratio=lite?1:Math.min(density,devicePixelRatio,Math.max(.85,Math.sqrt(2400000/(width*height))))
  render.setPixelRatio(ratio);render.setSize(width,height)
}
// Wait for a sustained slowdown before lowering supersampling. A long
// navigation, tab switch or shader compilation is never a reason to downscale.
function updateResolution(seconds){
  if(lite||devicePixelRatio<=1||seconds<=0||seconds>.16)return
  totalTime+=seconds
  if(++samples<120)return
  const fps=samples/totalTime
  samples=totalTime=0
  const next=fps<25?Math.max(1,density-.2):fps>54?Math.min(1.6,density+.1):density
  if(next!==density){density=next;resize();invalidateView=true}
}
window.addEventListener('gameviewportchange',()=>{
  clear();drag=null;resetCamera=true;invalidateView=true;resize()
  if(editing())return editor.draw()
  if(!garage.hidden)garageCamera()
  if(blocked())drawFrame(performance.now(),true)
})
resize()
const planeCenter=new V()
const reflectionHide=[coast.mesh,drops.mesh,shadow,rain.mesh,spray.mesh,streets.paint,steering,
  ...['leather','carbon_fibre_trim','interior_light','steering_column'].map(part)].filter(Boolean)
const lastView={position:new V(),rotation:camera.quaternion.clone(),steer:0,braking:false}
function drawFrame(t,force=false){
  showBuildings(camera.position.x,camera.position.z)
  if(!walking)driver.sit(steer,cabinView&&garage.hidden)
  const braking=!walking&&(button('brake')||button('hand'))
  dealer.model?.update(spin,steer,braking,cabinView&&garage.hidden,false,speed)
  const changed=streets.update(t,wet)
  const still=!walking&&!force&&!invalidateView&&!changed&&lastView.braking===braking&&
    Math.abs(lastView.steer-steer)<.0001&&lastView.position.distanceToSquared(camera.position)<.000001&&
    Math.abs(lastView.rotation.dot(camera.quaternion))>.99999999
  const refresh=force||invalidateView||changed||lastView.braking!==braking
  sky.mesh.position.copy(center)
  coast.update(reduced.matches?0:t,wet)
  lamps.update(x,z,steer,wet,t);drawLampGlow()
  details.update({wet,braking,camera,lightPositions:surface.streetLamps})
  drops.update(t,!dealer.model&&cabinView&&garage.hidden&&wet)
  if(!dealer.model&&cabinView&&garage.hidden)details.updateCabin(t,cockpitSpeed,cockpitGear,cockpitRPM)
  if(wet){
    surface.update(car,camera,braking)
    if(!still)carDetail(true)
  }
  const captured=!wet||road.draw({camera,asphalt:roadMesh,hide:reflectionHide,
    frame:{p:planeCenter.copy(center).setY(0),dir,r:right},time:t,force:refresh,unchanged:still})
  if(captured){
    lastView.position.copy(camera.position);lastView.rotation.copy(camera.quaternion)
    lastView.steer=steer;lastView.braking=braking;invalidateView=false
  }
  carDetail(garage.hidden&&!cabinView)
  render.shadowMap.autoUpdate=!lite
  render.render(scene,camera)
}
function animate(t){
  if(leaving)return
  requestAnimationFrame(animate)
  const seconds=Math.max(0,(t-last)/1000),dt=Math.min(.05,seconds);last=t
  if(document.hidden||blocked()){sound?.update({speed,wet,paused:true});return}
  updateResolution(seconds)
  update(dt)
  rain.update({camera,center,dt})
  spray.update({car,camera,dt,speed,active:!walking&&wet&&onStreet(x,z)})
  sound?.update({speed,wet,paused:false,walking})
  drawFrame(t);$('loading').hidden=true
}
requestAnimationFrame(animate)
