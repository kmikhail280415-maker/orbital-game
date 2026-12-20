import {progress} from './progress.js'
import {automobile} from './coachwork.js'
import {wallet} from './city-life.js'
import {selectedCar,finish as carFinish} from './fleet.js'
import {loadDriver} from './driver.js'
import {gameViewport,gamePointer,steeringAxis} from './landscape.js'
import {drawDial} from './drive-dial.js'
import {paintOptions} from './drive-paint.js'
import {rainyRoad,puddleSpray} from './rain-drive.js'
import {lakesideDistrict} from './lakeside.js'
import {traction,weatherPreference} from './weather.js'
import {worldRain} from './world-rain.js'
import {findBends,curveSigns} from './roadside.js'
import {routeMap} from './route.js'
import {reverseCamera} from './reverse.js'
import {steeringControl} from './steering.js'
import {skidMarks} from './skid.js'
import {roadAudio} from './roadAudio.js'
import {lighting} from './lighting.js'
import {replay} from './replay.js'
import {trial,clock} from './trial.js'
import {cabin} from './cabin.js'
import * as T from './engine.js'
import {GLTFLoader} from './engine.js'
import {DRACOLoader} from './engine.js'
import {startProgress} from './progress.js'
await startProgress()
const $=id=>document.getElementById(id),V=T.Vector3,pi=Math.PI,{sin,cos,abs,min,max,exp}=Math,clamp=T.MathUtils.clamp
let seed=1981
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true}),scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.08,2400)
const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info')
const software=debug&&/swiftshader|llvmpipe/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
renderer.shadowMap.enabled=!software
renderer.shadowMap.type=T.PCFShadowMap
function resize(){
  const {width,height}=gameViewport()
  renderer.setPixelRatio(software?min(1,1100/width):min(1.6,devicePixelRatio))
  renderer.setSize(width,height)
  camera.aspect=width/height
  camera.updateProjectionMatrix()
}
addEventListener('gameviewportchange',resize)
resize()
const textures=new T.TextureLoader(),draco=new DRACOLoader().setDecoderPath('./')
async function texture(name){let t=await textures.loadAsync('./'+name);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=software?1:4;return t}
const [sky,tar,dirt,grass,rock,ao,gltf]=await Promise.all([...['sky.jpg','asphalt_02.jpg','grass_path_2.jpg','rocky_terrain_02.jpg','rock_face_03.jpg','ao.png'].map(texture),new GLTFLoader().setDRACOLoader(draco).loadAsync('./ferrari.glb')])
scene.environment=await texture('env.jpg')
scene.environment.mapping=T.EquirectangularReflectionMapping
let dome=new T.Mesh(new T.SphereGeometry(1400,96,48),new T.MeshBasicMaterial({map:sky,side:T.BackSide,fog:false}))
dome.scale.x=-1;dome.rotation.y=1.36;scene.add(dome)
scene.backgroundRotation.y=scene.environmentRotation.y=1.36
scene.environmentIntensity=.84
scene.fog=new T.FogExp2(0x728fa0,.00125)
const sun=new T.DirectionalLight(0xffe4c2,2.7)
sun.castShadow=true;sun.shadow.mapSize.set(1024,1024)
Object.assign(sun.shadow.camera,{near:1,far:145,left:-38,right:38,bottom:-38,top:38})
sun.shadow.bias=-.00015;sun.shadow.normalBias=.018
const ambient=new T.HemisphereLight(0xdfefff,0x70645b,.88)
scene.add(sun,sun.target,ambient)
function mesh(g,m,parent=scene){let o=new T.Mesh(g,m);parent.add(o);o.receiveShadow=true;return o}
const mat=(color,map)=>new T.MeshLambertMaterial({color,map:map||null,side:T.DoubleSide})
const car=new T.Group(),model=gltf.scene.children[0];scene.add(car);car.add(model)
let part=n=>model.getObjectByName(n)
const steering=part('steering_wheel'),neutral=steering.quaternion.clone()
// The hub faces local -Y. Keep the column stationary in the cabin.
model.attach(part('steering_column'))
part('steering_leather').material=new T.MeshStandardMaterial({color:0x1a191b,roughness:.72})
part('steering_carbon').material=new T.MeshStandardMaterial({color:0x26272b,roughness:.34,metalness:.4})
part('body').material=new T.MeshPhysicalMaterial({color:0xe80802,metalness:.32,roughness:.17,clearcoat:1,clearcoatRoughness:.08})
part('glass').material=new T.MeshPhysicalMaterial({color:0x162530,roughness:.07,metalness:.36,transparent:true,opacity:.34})
for(let n of ['fl','fr','rl','rr'])part('rim_'+n).material=new T.MeshStandardMaterial({color:0x78787b,metalness:.85,roughness:.25})
let lights
model.traverse(o=>{if(o.isMesh){o.castShadow=true;if(o.material.name==='Taillight_Glass'){lights=o.material;lights.emissive.set(0xff1000)}}})
function decal(draw,w=512,h=512){
let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'))
let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
return new T.MeshBasicMaterial({map:t,alphaTest:.5})
}
const storage=progress
const account=wallet(storage),spec=selectedCar(account.state)
const ownedModel=spec.seats===2?null:automobile(spec)
if(ownedModel){
  car.add(ownedModel.root);model.visible=false
  ownedModel.aero.visible=account.state.wings?.[spec.id]??ownedModel.aero.visible
}
$('vehicleName').textContent=spec.name
const driver=await loadDriver(car)
const updateCabin=cabin({model,part,steering,mesh,decal,renderer,scene,car,software})
model.updateMatrixWorld(true)
let hit=new T.Raycaster(new V(0,.635,4),new V(0,0,-1)).intersectObject(part('body'))[0]
if(hit){
let plate=mesh(new T.PlaneGeometry(.47,.115),decal(b=>{
 b.fillStyle='#11151c';b.fillRect(0,0,512,128);b.strokeStyle='#92969b';b.lineWidth=5;b.strokeRect(5,5,502,118)
 b.fillStyle='#fff';b.font='italic bold 83px Arial';b.textAlign='center';b.fillText('ALPINE',256,94)
},512,128),model)
plate.position.set(0,.635,hit.point.z+.018)
}
let shade=mesh(new T.PlaneGeometry(2.62,5.2),new T.MeshBasicMaterial({map:ao,blending:T.MultiplyBlending,transparent:true,premultipliedAlpha:true,depthWrite:false}),car)
shade.rotation.x=-pi/2;shade.position.y=.024
const path=new T.CatmullRomCurve3([[0,0],[-12,-100],[24,-224],[-14,-355],[-157,-480],[-328,-494],[-500,-437],[-679,-463],[-804,-350],[-854,-133],[-784,24],[-822,195],[-710,359],[-547,407],[-360,339],[-211,390],[-53,281],[26,142]].map(([x,z],i)=>new V(x,5+4*sin(i*1.15)+2*cos(i*2),z)),true)
path.arcLengthDivisions=5000
const L=path.getLength(),N=Math.ceil(L/2),step=L/N,wrap=i=>(i%N+N)%N,P=path.getSpacedPoints(N)
function frame(i){
let p=P[wrap(i)],dir=P[wrap(i+1)].clone().sub(P[wrap(i-1)]).normalize(),r=new V(-dir.z,0,dir.x).normalize()
return {p,dir,r,at:(x,y=0)=>p.clone().addScaledVector(r,x).add(new V(0,y,0))}
}
const F=Array.from({length:N},(_,i)=>frame(i)),f=i=>F[wrap(i)]
const bends=findBends(N,f)
function strip(cols,m,scale=1,across=1){
let v=[],uv=[],idx=[]
for(let i=0;i<=N;i++)cols.forEach(([x,y,u],j)=>{
let k=v.length/3,h=typeof y==='function'?y(wrap(i)):y
v.push(...f(i).at(x,h).toArray());uv.push(u??x/across,i*step/scale)
if(i&&j){let a=k-cols.length;idx.push(a-1,a,k,k,k-1,a-1)}
})
let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return mesh(g,m)
}
const dryRoad=mat(0x858895,tar)
const wetSurface=rainyRoad({T,renderer,scene,map:tar,enabled:!software})
const wetRoad=wetSurface.material
const asphalt=strip([[-5.6,0],[5.6,0]],dryRoad,10,10)
strip([[-10,-.075],[-5.55,-.015],[5.55,-.015],[10,-.075]],mat(0xe0dccf,dirt),6,6)
strip([[-35,-26],[-17,-6],[-11,-1],[-8,-.058]],mat(0xbbc68a,grass),9,9)
function hill(i){return 1.6+1.45*cos(i*.039)+.8*sin(i*.127)}
strip([[7,-.055],[10,i=>hill(i)*.3],[15,i=>hill(i)+1],[23,i=>hill(i)*2+3],[38,i=>hill(i)*4+7],[76,i=>hill(i)*3+3],[90,-12]],mat(0xc0c681,grass),13,13)
const paint=mat(0xfffdf3),rail=mat(0xb2bac1),townPaint=mat(0xf7c977)
for(let s of [-1,1]){
strip([[s*5.02,.009],[s*5.16,.009]],paint)
strip([[s*6.12,.47],[s*6.05,.55],[s*6.13,.63],[s*6.05,.71],[s*6.12,.79],[s*6.27,.795]],rail)
}
const batches=new Map(),cube=new T.BoxGeometry(),dummy=new T.Object3D()
function instance(g,m,p,w,h,d,y=0,x=0,z=0){
if(!batches.has(m))batches.set(m,{g,arr:[]})
dummy.position.copy(p);dummy.rotation.set(x,y,z,'YXZ');dummy.scale.set(w,h,d);dummy.updateMatrix();batches.get(m).arr.push(dummy.matrix.clone())
}
const town=lakesideDistrict(T,{scene,frame:f,count:N,step,instance,box:cube,mesh})
const black=mat(0x222326),red=mat(0xff3816),stone=mat(0xb5b7b5,rock),boulder=new T.DodecahedronGeometry(1,1)
const edgeStud=new T.MeshLambertMaterial({color:0xffd28a,emissive:0xa65b13,emissiveIntensity:.15})
rock.repeat.set(5,3)
function pine(){
let c=document.createElement('canvas');c.width=512;c.height=1024;let b=c.getContext('2d')
b.fillStyle='#443122';b.fillRect(249,130,14,894)
function branch(x,y,a,l,n){
let X=x+cos(a)*l,Y=y+sin(a)*l
b.strokeStyle=['#253424','#354729','#4b592c','#627438','#768843'][Math.floor(rand()*5)]
b.lineWidth=n+1;b.beginPath();b.moveTo(x,y);b.lineTo(X,Y);b.stroke()
if(n)for(let j=0;j<10;j++){let q=rand();branch(x+(X-x)*q,y+(Y-y)*q,a+(j%2?1:-1)*(.35+rand()),l*(.18+.18*rand()),n-1)}
}
for(let j=0;j<320;j++){let t=rand();branch(256,20+t*865,(rand()<.5?0:pi)+(rand()-.5)*.75,(12+170*t**.7)*(.25+.75*rand()),2)}
let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
return new T.MeshLambertMaterial({map:tex,alphaTest:.41,side:T.DoubleSide})
}
let trees=[pine(),pine(),pine()],plane=new T.PlaneGeometry()
const limit=decal(b=>{
b.fillStyle='#ce170e';b.beginPath();b.arc(256,256,255,0,2*pi);b.fill()
b.fillStyle='white';b.beginPath();b.arc(256,256,202,0,2*pi);b.fill()
b.font='bold 254px Arial';b.fillStyle='#14151a';b.textAlign='center';b.fillText('80',256,345)
})
function chevronBoard(left){
  return decal(b=>{
    b.fillStyle='#161f28';b.fillRect(0,0,512,256)
    b.strokeStyle='#ffe1a0';b.lineWidth=12;b.strokeRect(9,9,494,238)
    b.fillStyle='#ffd062'
    if(left){b.translate(512,0);b.scale(-1,1)}
    for(const x of [76,212,348]){
      b.beginPath();b.moveTo(x,54);b.lineTo(x+50,54);b.lineTo(x+105,128)
      b.lineTo(x+50,202);b.lineTo(x,202);b.lineTo(x+55,128);b.closePath();b.fill()
    }
  },512,256)
}
const turnBoard=[chevronBoard(false),chevronBoard(true)]
for(const {index,left,side} of curveSigns(bends,N,step)){
  const {at,dir}=f(index),yaw=Math.atan2(-dir.x,-dir.z),x=side*7
  instance(cube,rail,at(x,.72),.09,1.44,.095,yaw)
  instance(plane,turnBoard[+left],at(x,1.45).addScaledVector(dir,-.07),1.6,.8,1,yaw)
}
for(let i=0;i<N;i++){
let {at,dir,r}=f(i),yaw=Math.atan2(-dir.x,-dir.z)
if(i%145===14){
instance(cube,rail,at(6.65,1.32),.078,2.74,.078,yaw)
instance(plane,limit,at(6.65,2.63).addScaledVector(dir,-.07),1.05,1.05,1,yaw)
}
if(i%5===0){
  if(town(i)){
    for(const side of [-1,1])instance(cube,townPaint,at(side*.115,.011),.09,.008,8.1,yaw,Math.asin(dir.y))
  }else instance(cube,paint,at(0,.009),.15,.008,3.8,yaw,Math.asin(dir.y))
}
if(town(i)&&[Math.round(43/step),Math.round(157/step),Math.round(278/step)].includes(i)){
  for(let j=-5;j<=5;j++)instance(cube,paint,at(j*.82,.017),.46,.013,2.75,yaw,Math.asin(dir.y))
}
for(let s of [-1,1]){
if(i%2===0)instance(cube,rail,at(s*6.23,.35),.13,.84,.13,yaw)
if(i%10===0)instance(cube,edgeStud,at(s*4.94,.011),.11,.022,.22,yaw,Math.asin(dir.y))
if(i%8===0){
instance(cube,black,at(s*6.1,.83),.12,.26,.11,yaw)
instance(cube,s===1?red:paint,at(s*6.1,.866),.1,.11,.13,yaw)
}}
if(i%3===0){
let h=hill(i)*2+rand()*4
instance(boulder,stone,at(15+rand()*3,h*.1),4+3*rand(),h,4+rand()*4,rand(),rand()*.35)
}
for(let j=0;j<2;j++){
let left=j===0;if(left&&(i<95||i>N-40||rand()<.82))continue
let x=left?-10-rand()*4:10+rand()*32,h=5+rand()*14,m=trees[i%3],p=at(x,(left?-4:(x-10)*(.21+hill(i)*.105)-1)+h/2)
if(!town(i)||left)for(let a=0;a<(software?1:2);a++)instance(plane,m,p,h*.48,h,1,yaw+.36+a*pi/2)
}}
for(let i=0;i<N;i+=2){
  let x=19+rand()*17,h=10+rand()*14
  let p=f(i).at(x,(x-10)*(.22+hill(i)*.12)-1+h/2)
  const angle=rand()*pi
  if(!town(i))instance(plane,trees[i%3],p,h*.55,h,1,angle)
}
for(let [m,{g,arr}] of batches){for(let i=0;i<arr.length;i+=64){
let chunk=arr.slice(i,i+64),o=new T.InstancedMesh(g,m,chunk.length)
chunk.forEach((a,j)=>o.setMatrixAt(j,a));o.receiveShadow=true;o.castShadow=m!==paint&&m!==townPaint&&m!==edgeStud&&!turnBoard.includes(m);scene.add(o)
if(software&&m!==paint){
o.computeBoundingSphere()
o.userData.range=m===stone?220:trees.includes(m)?1100:260
}
}}
let lake=mesh(new T.PlaneGeometry(1900,1800),new T.ShaderMaterial({
uniforms:{tint:{value:new V(1,1,1)},sky:{value:sky},time:{value:0}},vertexShader:`varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
fragmentShader:`uniform vec3 tint;uniform sampler2D sky;uniform float time;varying vec3 p;
void main(){vec3 d=normalize(p-cameraPosition);float w=sin(p.x*3.+sin(p.z*4.+time)+time)*sin(p.z*4.+p.x*2.-time);vec3 r=reflect(d,normalize(vec3(.009*w,1.,.011*w)));
vec3 c=texture2D(sky,vec2(.5+(atan(r.z,r.x)+1.36)/6.283,.5+asin(r.y)/3.14159)).rgb;
gl_FragColor=vec4(tint*(mix(vec3(.012,.19,.26),c,.14+.32*pow(1.-abs(d.y),12.))+.009*w),1.);
#include <colorspace_fragment>
}`}))
lake.rotation.x=-pi/2;lake.position.set(-400,-6,0)
let index=0,pos=new V(),yaw=0,speed=0,turn=0,roll=0,km=0,mode=0,orbit=.48,pitch=.17,drag,paused=false,keys={},audio,gain,osc=[],rpm=0,spin=0
const pad=steeringControl($('steerPad'),$('steerMode'),steeringAxis)
const marks=skidMarks(scene)
let surge=0,slip=0,roadSound
function reset(){surge=slip=0;marks.update(car,0);pos.copy(f(index).at(2.38));let {dir}=f(index);yaw=Math.atan2(-dir.x,-dir.z);speed=turn=roll=orbit=0;pitch=.17}
reset();orbit=.54;pitch=.19
const arrival=new URLSearchParams(location.search)
if(arrival.get('from')==='city'){
  speed=12;orbit=0
}
const lap=trial(L)
const recording=replay()
const ghost=new T.Group()
ghost.visible=false
scene.add(ghost)
const ghostPaint=new T.MeshBasicMaterial({color:0x59eaff,transparent:true,depthWrite:false})
const ghostTrim=new T.MeshBasicMaterial({color:0x087bb2,transparent:true,depthWrite:false})
// Reuse exterior geometry only, without the cockpit, sound or collision logic.
for(const name of ['body','glass','wheel_fl','wheel_fr','wheel_rl','wheel_rr']){
  part(name).traverse(source=>{
    if(!source.isMesh)return
    const copy=new T.Mesh(source.geometry,name==='body'?ghostPaint:ghostTrim)
    copy.applyMatrix4(source.matrixWorld)
    ghost.add(copy)
  })
}
let rival=null
function showRival(){
  rival=lap.active&&!garageView?recording.at(lap.elapsed):null
  ghost.visible=false
  $('gap').hidden=!rival||!lap.elapsed
  if(!rival)return
  const delta=Math.round(lap.progress-rival.progress)
  $('gap').textContent=delta===0?'Вровень с рекордом':(delta>0?'Опережение ':'Отставание ')+abs(delta)+' м'
  ghost.position.set(rival.x,rival.y,rival.z)
  const distance=pos.distanceTo(ghost.position)
  if(distance<3||distance>160)return
  ghost.visible=true
  ghost.rotation.set(rival.pitch,rival.yaw,0,'YXZ')
  ghostPaint.opacity=.4*clamp((distance-3)/5,0,1)
  ghostTrim.opacity=ghostPaint.opacity*.7
}

let offset=0
let finished=false
const gate=new T.Group()
scene.add(gate)
gate.visible=false
const banner=mesh(new T.PlaneGeometry(11.6,1.1),null,gate)
banner.position.y=4.95
for(const side of [-1,1]){
  const pole=mesh(new T.BoxGeometry(.23,5.5,.32),mat(0xe33922),gate)
  pole.position.set(side*5.7,2.7,0)
}
const signs=Array.from({length:lap.sectors},(_,i)=>decal(c=>{
  const final=i===lap.sectors-1
  c.fillStyle=final?'#d62c18':'#101c2c'
  c.fillRect(0,0,1024,96)
  c.fillStyle='white'
  c.textAlign='center'
  c.font='italic bold 58px Arial'
  c.fillText(final?'ФИНИШ':'СЕКТОР  0'+(i+1),512,70)
  for(let edge of [0,832])for(let j=0;j<8;j++)for(let k=0;k<4;k++)
    if((j+k)%2===0)c.fillRect(edge+24*j,24*k,24,24)
},1024,96))
function placeGate(){
  const n=lap.splits.length
  const {p,dir}=f(Math.round(N*(n+1)/lap.sectors))
  gate.position.copy(p)
  gate.rotation.y=Math.atan2(-dir.x,-dir.z)
  banner.material=signs[n]
}
function updateTiming(){
  const n=lap.splits.length
  $('time').textContent=clock(lap.elapsed)
  $('sector').textContent=(n+1)+' / '+lap.sectors+' · '+Math.ceil(L*(n+1)/lap.sectors-lap.progress)+' м'
  $('progress').style.transform='scaleX('+clamp(lap.progress/L,0,1)+')'
  let hint=''
  if(!lap.elapsed)hint=lap.best.length?'Лучший '+clock(lap.best.at(-1))+' · Нажми газ':'Нажми газ для старта'
  else if(lap.wrong)hint='Развернись'
  else if(n&&lap.elapsed-lap.splits[n-1]<3){
    const diff=lap.splits[n-1]-lap.best[n-1]
    hint=Number.isFinite(diff)?(diff>0?'+':'')+diff.toFixed(2)+' с к рекорду':'Отсечка  '+clock(lap.splits[n-1])
  }
  $('hint').textContent=hint
}
function setTrial(active){
  if(paused)toggle()
  finished=false
  $('resume').hidden=false
  $('status').textContent='ПАУЗА'
  $('result').hidden=true
  $('trial').hidden=gate.visible=lap.active=active
  $('actions').hidden=$('timing').hidden=!active
  $('trial').title='Круг на время (T)'+(lap.best.length?' · '+clock(lap.best.at(-1)):'')
  keys={}
  pad.reset()
  drag=null
  syncWeather(active)
  if(active){
    index=km=offset=0
    reset()
    marks.clear()
    lap.start()
    recording.start(lap.best.at(-1),pos,yaw)
    placeGate()
    updateTiming()
  }
  dirty=true
}
$('trial').onclick=$('restart').onclick=()=>setTrial(true)
$('leave').onclick=()=>setTrial(false)
function finish(){
  speed=0
  finished=true
  toggle()
  $('resume').hidden=$('timing').hidden=gate.visible=true
  $('status').textContent=lap.record?'НОВЫЙ РЕКОРД':'ФИНИШ'
  $('result').hidden=false
  $('result').textContent=clock(lap.elapsed)+' · Лучший '+clock(lap.best.at(-1))
}
function toggle(){drag=null;paused=!paused;$('overlay').hidden=!paused;$('distance').textContent=km.toFixed(2)+' км';keys={};pad.reset();if(audio){gain.gain.cancelScheduledValues(audio.currentTime);gain.gain.value=0}}
$('pause').onclick=$('resume').onclick=toggle
$('cam').onclick=()=>{mode=(mode+1)%4;orbit=0;pitch=.17}
$('sound').onclick=()=>{
if(!audio){
audio=new AudioContext();gain=audio.createGain();gain.gain.value=0;gain.connect(audio.destination)
roadSound=roadAudio(audio,gain)
let filter=audio.createBiquadFilter();filter.frequency.value=490;filter.connect(gain)
for(let k of [1,2,3,4,4.025,6,8]){let o=audio.createOscillator();o.type=k===2?'triangle':'sine';o.connect(filter);o.start();osc.push([o,k])}}
if(audio.state==='suspended')audio.resume()
let on=$('sound').classList.toggle('on')
$('wave').setAttribute('d',on?'M16 9q3 3 0 6M19 5q7 7 0 14':'m17 10 5 5m0-5-5 5')
}
addEventListener('gameviewportchange',()=>{
  keys={};pad.reset();drag=null;turn=0
  dirty=true;low=false;last=performance.now()
})
const openRoute=routeMap({points:P,length:L,lap,travel:target=>{
  index=target
  reset()
}})
$('map').onclick=()=>{
  if(paused||garageView)return
  keys={}
  pad.reset()
  drag=null
  if(gain){gain.gain.cancelScheduledValues(audio.currentTime);gain.gain.value=0}
  openRoute(index,pos,yaw)
}
$('route').onclose=()=>{last=performance.now();dirty=true}
window.onkeydown=e=>{
if($('route').open){
  if(e.code==='KeyK'&&!e.repeat)$('route').close()
  return
}
if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()
if(e.repeat||finished)return
if(garageView){
  if(e.code==='Escape'||e.code==='KeyG')garage(false)
  return
}
if(e.code==='KeyG'&&!paused){garage(true);return}
if(e.code==='Escape'||e.code==='KeyP')toggle()
if(paused)return
if(e.code==='KeyK'||(e.code==='Enter'&&e.target===$('map'))){$('map').click();return}
if(e.code==='KeyT'&&!lap.active)setTrial(true)
if(e.code==='KeyC')$('cam').click()
if(e.code==='KeyM')$('sound').click()
keys[e.code]=true
}
window.onkeyup=e=>keys[e.code]=false
window.onblur=()=>{drag=null;keys={};pad.reset();if(speed&&!paused&&!garageView&&!$('route').open)toggle()}
for(let b of document.querySelectorAll('[data-code]')){
b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[b.dataset.code]=true}
b.onlostpointercapture=()=>keys[b.dataset.code]=false}
const orbitCanvas=$('world')
orbitCanvas.oncontextmenu=e=>e.preventDefault()
function beginOrbit(e){
  if(drag||paused||$('route').open)return
  if(e.pointerType==='mouse'?e.button!==2:e.button!==0)return
  e.preventDefault()
  if(mode>1)mode=0
  drag={id:e.pointerId,...gamePointer(e)}
  orbitCanvas.setPointerCapture(e.pointerId)
}
orbitCanvas.onpointerdown=beginOrbit
function endOrbit(e){
  if(drag?.id!==e.pointerId)return
  drag=null
  if(orbitCanvas.hasPointerCapture(e.pointerId))orbitCanvas.releasePointerCapture(e.pointerId)
}
orbitCanvas.onpointermove=e=>{
  // With another mouse button held, pressing RMB is a pointermove, not a pointerdown.
  if(!drag&&e.pointerType==='mouse'&&e.button===2&&(e.buttons&2)){beginOrbit(e);return}
  if(drag?.id!==e.pointerId)return
  if(e.pointerType==='mouse'&&!(e.buttons&2)){endOrbit(e);return}
  const point=gamePointer(e)
  dirty=true;orbit-=(point.x-drag.x)*.008
  pitch=clamp(pitch+(point.y-drag.y)*.005,.03,.81)
  drag.x=point.x;drag.y=point.y
}
orbitCanvas.onpointerup=orbitCanvas.onpointercancel=orbitCanvas.onlostpointercapture=endOrbit
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
function drive(dt){
const previousSpeed=speed
let gas=+(!!(keys.KeyW||keys.ArrowUp)),stop=+(!!(keys.KeyS||keys.ArrowDown)),brake=keys.KeyR
const input=pad.axis||((!!(keys.KeyA||keys.ArrowLeft))-(!!(keys.KeyD||keys.ArrowRight)))
turn+=(input-turn)*(1-exp(-7*dt))
let a=gas-stop
const opposing=a*speed<0,grip=traction(wet)
if(a&&!brake)speed+=dt*a*(opposing?18*grip.brake:(a<0?5:spec.power)*grip.accel)
speed=Math.sign(speed)*max(0,abs(speed)-dt*((brake?22*grip.brake:a?.18:1.9)+.00165*speed**2))
speed=clamp(speed,-14,spec.limit/3.6)
const acceleration=clamp((speed-previousSpeed)/dt,-20,10)
surge+=((reduceMotion.matches?0:acceleration*.017)-surge)*(1-exp(-5*dt))
yaw+=dt*turn*speed*(brake?1.6:1)*.29*grip.steer/(1+abs(speed)*.22+speed*speed*.011)
pos.x-=sin(yaw)*speed*dt;pos.z-=cos(yaw)*speed*dt
km+=abs(speed)*dt/1000;spin-=speed*dt/.35
let best=Infinity,k=index
for(let j=index-4;j<=index+4;j++){let d=f(j).p.distanceToSquared(pos);if(d<best){k=j;best=d}}
if(lap.active){
  const before=lap.splits.length
  const forward=-sin(yaw)*f(index).dir.x-cos(yaw)*f(index).dir.z
  const next=speed?pos.clone().sub(f(k).p).dot(f(k).dir):offset
  lap.advance(dt,(k-index)*step+next-offset,forward*speed<-.5)
  offset=next
  if(!lap.active){
    if(lap.record)recording.save(lap.elapsed,pos,yaw,car.rotation.x,L)
    finish()
  }
  else if(before!==lap.splits.length)placeGate()
}
index=wrap(k)
let {p,dir,r}=f(index),delta=pos.clone().sub(p),off=delta.dot(r)
if(abs(off)>4.85){
pos.addScaledVector(r,clamp(off,-4.85,4.85)-off)
let angle=Math.atan2(-dir.x,-dir.z),diff=yaw-angle
speed*=1-.64*abs(sin(diff));yaw=angle+Math.round(diff/pi)*pi
}else if(abs(off)>4.35)speed*=exp(-dt*.9)
pos.y=p.y+dir.y*delta.dot(dir)+.004
car.position.copy(pos);car.rotation.set(Math.asin(dir.y)*cos(yaw-Math.atan2(-dir.x,-dir.z)),yaw,turn*min(.032,abs(speed)*.0015),'YXZ')
const lock=brake?1:a*previousSpeed<0?.55:0
slip=clamp((abs(speed)-4)/12,0,1)*max(lock,clamp((abs(turn*speed)-22)/25,0,1))
marks.update(car,slip)
if(lap.active)recording.record(lap.elapsed,pos,yaw,car.rotation.x,lap.progress)
for(let n of ['fl','fr','rl','rr'])part('wheel_'+n).rotation.set(spin-pi/2,n[0]==='f'?turn*.35:0,0,'YXZ')
steering.quaternion.copy(neutral)
steering.rotateY(-turn*1.4)
if(lights)lights.emissiveIntensity=stop||brake?2:.26
if(!drag&&abs(speed)>.05){orbit*=exp(-dt*3);pitch+=(.17-pitch)*(1-exp(-dt*3))}
}
const rearView=reverseCamera(camera,car,$('guides'))
let reversing=false
function view(){
driver.sit(-turn,mode===2&&!garageView)
ownedModel?.update(spin,-turn,!!(keys.KeyR||keys.KeyS||keys.ArrowDown),mode===2&&!garageView,false,speed)
aimLights(turn)
showRival()
part('glass').visible=mode!==2
document.querySelector('footer').hidden=mode===2
const lowRain=wet&&mode===0&&!garageView
let a=yaw+orbit,d=(mode?10:lowRain?5.9:6.65)+abs(speed)*.024+surge
if(mode<2){
camera.position.copy(pos).add(new V(sin(a)*d*cos(pitch),(lowRain?.66:.9)+d*sin(pitch),cos(a)*d*cos(pitch)))
camera.position.addScaledVector(f(index).r,reduceMotion.matches?0:turn*min(.45,abs(speed)*.009))
if(garageView)camera.lookAt(pos.x,pos.y+.64,pos.z)
else camera.lookAt(pos.x-sin(a)*3,pos.y+(lowRain?.95:1.18),pos.z-cos(a)*3)
}else{
camera.position.copy(car.localToWorld(mode===2?new V(-.346,1.032,.133):new V(0,1.02,-1.21)))
camera.quaternion.copy(car.quaternion);camera.rotateX(mode===2?-.15:-.06)
}
camera.fov=garageView?48:mode===2?74:(camera.aspect<1?69:52)+abs(speed)*.13;camera.updateProjectionMatrix()
if(speed<-.55)reversing=true
if(speed>=0)reversing=false
rearView(reversing&&!garageView,turn,abs(speed),keys.KeyR)
dome.position.copy(pos);dome.position.y-=105;sun.target.position.copy(pos);sun.position.copy(pos).add(new V(-35,51,20))
}
const ctx=$('dial').getContext('2d'),map=$('map').getContext('2d')
const arrow=$('bend').querySelector('svg')
function roadbook(){
  let bend,distance=clamp(speed*4,80,230)
  if(speed>13&&-sin(yaw)*f(index).dir.x-cos(yaw)*f(index).dir.z>.5){
    for(const candidate of bends){
      const d=wrap(candidate.j-index)*step
      if(d>4&&d<distance){bend=candidate;distance=d}
    }
  }
  $('bend').hidden=!bend
  if(bend){
    arrow.style.transform=bend.angle>0?'scaleX(-1)':''
    $('meters').textContent=5*Math.round(distance/5)+' м'
  }
}
function hud(){
roadbook()
if(lap.active)updateTiming()
let v=Math.round(abs(speed)*3.6),gear=min(7,1+Math.floor(v/44))
rpm=.1+.87*v/44
if(gear>1)rpm=.53+.42*(v-(gear-1)*44)/44
if(mode===2&&!reversing)updateCabin(performance.now(),v,speed<0?"R":v?gear:"N",rpm)
if(audio){roadSound(abs(speed),slip,mode===2);gain.gain.setTargetAtTime($('sound').classList.contains('on')?.027:0,audio.currentTime,.06);osc.forEach(([o,k])=>o.frequency.setTargetAtTime(k*(17+rpm*115),audio.currentTime,.04))}
drawDial(ctx,v,speed<0?'R':v?gear:'N',rpm)
let c=map;c.clearRect(0,0,420,420);c.save();c.translate(210,210);c.rotate(yaw)
let scale=2.35,point=p=>[(p.x-pos.x)*scale,(p.z-pos.z)*scale]
c.beginPath()
for(let j=-100;j<=100;j++)c.lineTo(...point(f(index+j).at(-16)))
for(let j=100;j>=-100;j--)c.lineTo(...point(f(index+j).at(-260)))
c.fillStyle='#48809990';c.fill()
c.beginPath();P.forEach(p=>c.lineTo(...point(p)));c.strokeStyle='#ffffffed';c.lineWidth=27;c.stroke();c.strokeStyle='#263542';c.lineWidth=18;c.stroke()
if(rival){
  c.beginPath();c.arc(...point(rival),17,0,2*pi);c.fillStyle='#59eaff';c.fill();c.strokeStyle='#04283c';c.lineWidth=4;c.stroke()
}
if(lap.active){
  c.beginPath();c.arc(...point(gate.position),21,0,2*pi);c.fillStyle='#ffcc49';c.fill();c.strokeStyle='white';c.lineWidth=5;c.stroke()
}
c.restore();c.save();c.translate(210,210);c.beginPath();c.moveTo(0,-34);c.lineTo(23,23);c.lineTo(0,14);c.lineTo(-23,23);c.closePath();c.lineJoin='round';c.lineWidth=6;c.strokeStyle='white';c.stroke();c.fillStyle='#ff402b';c.fill()
c.beginPath();c.arc(0,0,191,0,2*pi);c.strokeStyle='#ffffff40';c.lineWidth=2;c.stroke();c.restore()
}
let last=performance.now()
let dirty=true,low=false; addEventListener("resize",()=>dirty=true);document.addEventListener("click",()=>dirty=true);document.addEventListener("keydown",()=>dirty=true)
let garageView=null
function paintCar(color){
  const option=paintOptions.find(p=>p[1]===color)||paintOptions[0]
  const paint=ownedModel?.coat||part('body').material
  paint.color.set(color)
  $('paintName').textContent=color===option[1]?option[0]:'Заводской цвет'
  for(const b of $('palette').children)b.setAttribute('aria-pressed',String(b.title===option[0]))
  dirty=true
}
for(const [name,color] of paintOptions){
  const b=document.createElement('button')
  b.title=name
  b.setAttribute('aria-label',name)
  b.style.setProperty('--paint',color)
  b.onclick=()=>{
    paintCar(color)
    account.state.finishes??={}
    account.state.finishes[spec.id]=color;account.save()
  }
  $('palette').append(b)
}
const aimLights=lighting({car,model,sun,ambient,scene,dome,lake,red,paint,edgeStud,beamShadows:renderer.shadowMap.enabled,menu:$('lighting')})
const preference=weatherPreference(()=>localStorage)
if(arrival.get('from')==='city'&&['rain','dry'].includes(arrival.get('weather'))){
  if(preference.active(false)!==(arrival.get('weather')==='rain'))preference.toggle(false)
  history.replaceState(history.state,'',location.pathname+location.hash)
}
const rain=worldRain(scene,{lite:software,reduced:reduceMotion,ground:({index},rand)=>{
  const local=f(index+Math.round((rand()*49-16)/step)),offset=(rand()-.5)*23
  const p=local.at(offset,Math.abs(offset)<5.5?0:-.08)
  return {x:p.x,y:p.y,z:p.z,receiver:Math.abs(offset)<5.5}
}})
const spray=puddleSpray(scene,{budget:software?34:92,reduced:reduceMotion})
let wet=false,timedWeather=false
function syncWeather(timed){
  timedWeather=timed
  wet=preference.active(timed)
  asphalt.material=wet?wetRoad:dryRoad
  aimLights.weather(wet)
  rain.set(wet)
  $('wetStatus').hidden=!wet
  const button=$('weather')
  button.hidden=timed
  button.setAttribute('aria-pressed',String(wet))
  button.textContent=wet?'Погода: дождь':'Погода: сухо'
  dirty=true
}
$('weather').onclick=()=>{
  if(timedWeather)return
  preference.toggle(false)
  syncWeather(false)
}
syncWeather(false)
paintCar(carFinish(account.state,spec))
function garage(open){
  if(open){
    garageView={mode,orbit,pitch}
    mode=0
    orbit=.79
    pitch=.19
    keys={}
    pad.reset()
    if(gain){gain.gain.cancelScheduledValues(audio.currentTime);gain.gain.value=0}
  }else{
    ;({mode,orbit,pitch}=garageView)
    garageView=null
  }
  drag=null
  dirty=true
  $('garage').hidden=!open
  document.body.classList.toggle('garage',open)
}
$('customize').onclick=()=>garage(true)
$('done').onclick=()=>garage(false)
function drawScene(time,force=false){
  if(wet)wetSurface.draw({camera,asphalt,hide:[shade,spray.mesh,rain.mesh],frame:f(index),time,force})
  renderer.render(scene,camera)
}
$('photo').onclick=()=>{
  view()
  drawScene(performance.now(),true)
  $('world').toBlob(blob=>{
    if(!blob)return
    const link=document.createElement('a')
    link.href=URL.createObjectURL(blob)
    link.download='Alpine-Run.png'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  })
}
function animate(t){
requestAnimationFrame(animate)
let dt=min(software?.28:.1,(t-last)/1000);last=t
if(paused||$('route').open)return
if(garageView){
  if(dirty){view();drawScene(t,true);dirty=false}
  return
}
if(software&&!wet&&(!lap.active||!lap.elapsed)&&!low&&!dirty&&!drag&&!speed&&!pad.axis&&!Object.values(keys).some(Boolean)&&abs(turn)<.001)return
dirty=false
if(software&&low!==!!speed){low=!!speed;renderer.setPixelRatio(low?.5:min(1,1100/gameViewport().width))}
for(let i=0;i<12&&!paused;i++)drive(dt/12)
view();hud();lake.material.uniforms.time.value=t*.001
if(software)for(let o of scene.children)if(o.userData.range)o.visible=o.boundingSphere.center.distanceTo(pos)<o.userData.range+o.boundingSphere.radius
spray.update({car,camera,dt,speed,active:wet})
rain.update({center:pos,index,camera,dt})
drawScene(t);$('loading').hidden=true
}
requestAnimationFrame(animate)
