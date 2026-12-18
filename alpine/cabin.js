import * as T from './engine.js'

export function cabin({model,part,steering,mesh,decal,renderer,scene,car,software}){
  const leather=decal(b=>{
    const a=b.createImageData(512,512)
    for(let i=0;i<a.data.length;i+=4){
      const l=95+Math.random()*145
      a.data.set([l,l,l,255],i)
    }
    b.putImageData(a,0,0)
  }).map
  leather.wrapS=leather.wrapT=T.RepeatWrapping
  leather.repeat.set(5,5)
  for(const name of ['steering_leather','leather','interior_light','steering_column','interior_dark','plastic_gray']){
    const dark=name==='interior_dark'||name==='steering_column'
    part(name).material=new T.MeshStandardMaterial({
      color:dark?0x12161b:name==='steering_leather'?0x352f2a:0x393b40,
      map:leather,bumpMap:leather,bumpScale:.00018,roughness:.76,envMapIntensity:.22
    })
  }
  part('trim').material=new T.MeshStandardMaterial({color:0x9c1212,roughness:.55})
  part('steering_carbon').material.envMapIntensity=.42
  part('steering_trim').material=new T.MeshStandardMaterial({color:0xc22016,roughness:.35})
  const badge=mesh(new T.CircleGeometry(.021,48),decal(b=>{
    b.translate(256,256)
    const g=b.createLinearGradient(0,-256,0,256)
    g.addColorStop(0,'#fff482');g.addColorStop(1,'#f39900')
    b.fillStyle=g;b.fillRect(-256,-256,512,512)
    b.strokeStyle='#241a12';b.lineWidth=35;b.beginPath();b.arc(0,0,239,0,7);b.stroke()
    b.fillStyle='#171413';b.textAlign='center';b.font='italic 265px Race';b.fillText('A',-9,89)
    ;['#009143','#fff','#e31517'].forEach((c,i)=>{b.fillStyle=c;b.fillRect(-90+i*60,122,60,22)})
  }),steering)
  badge.rotation.x=Math.PI/2;badge.position.y=-.002
  const panel=mesh(new T.PlaneGeometry(.294,.103),decal(()=>{},1024,360),model)
  panel.position.set(-.346,.820,-.663);panel.rotation.x=-.18
  const tex=panel.material.map,b=tex.image.getContext('2d')
  const text=(t,x,y,size,color='white')=>{
    b.fillStyle=color;b.font='bold '+size+'px Arial';b.textAlign='center';b.fillText(t,x,y)
  }
  let last=''
  function instruments(v,gear,rpm){
    const key=v+':'+gear
    if(key===last)return
    last=key
    b.clearRect(0,0,1024,360)
    for(const x of [0,714]){
      b.fillStyle='#070b12';b.beginPath();b.roundRect(x,100,310,191,29);b.fill()
      b.fillStyle='#fd3b20';b.fillRect(x+26,116,258,7)
    }
    text('SPORT',155,164,36,'#ff4726')
    text(gear,155,266,105)
    text(v,869,220,93);text('KM/H',869,266,31,'#cadbe9')
    b.save();b.translate(512,180)
    const gold=b.createRadialGradient(-25,-36,30,0,0,180)
    gold.addColorStop(0,'#ffec88');gold.addColorStop(1,'#eea608')
    b.fillStyle=gold;b.beginPath();b.arc(0,0,180,0,7);b.fill()
    for(let i=0;i<=50;i++){
      const a=2.35+i*.094
      b.save();b.rotate(a);b.fillStyle=i>=40?'#c41106':'#181616'
      b.fillRect(i%5?156:144,-3,i%5?16:29,6);b.restore()
      if(i%5===0)text(i/5,119*Math.cos(a),119*Math.sin(a)+14,42,'#181616')
    }
    text('RPM',0,87,28,'#312114')
    b.rotate(2.35+rpm*4.7);b.fillStyle='#b20501';b.fillRect(-28,-7,190,14)
    b.fillStyle='#19191b';b.beginPath();b.arc(0,0,25,0,7);b.fill()
    b.restore();tex.needsUpdate=true
  }
  const target=new T.WebGLRenderTarget(384,96)
  target.texture.repeat.x=-1;target.texture.offset.x=1
  const rear=new T.PerspectiveCamera(25,4,.3,2200)
  const mirror=mesh(new T.PlaneGeometry(.238,.056),new T.MeshBasicMaterial({map:target.texture,color:0xb8c9db}),model)
  mirror.position.set(-.007,1.091,-.283);mirror.rotation.y=-.134
  const mask=decal(b=>{
    b.fillStyle='white';b.beginPath();b.roundRect(0,0,512,128,40);b.fill()
  },512,128)
  mirror.material.alphaMap=mask.map;mirror.material.alphaTest=.5
  // Use the original glass outlines and crop the wide rear view for each side.
  const chrome=part('chrome')
  chrome.updateWorldMatrix(true,false)
  const vertices=chrome.geometry.attributes.position,indices=chrome.geometry.index
  for(const side of [-1,1]){
    const xyz=[],uv=[]
    for(let i=0;i<indices.count;i+=3){
      const tri=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(vertices,indices.getX(i+k)).applyMatrix4(chrome.matrixWorld))
      if(!tri.every(p=>p.x*side>.92&&p.y>.79&&p.z>-.49&&p.z<-.35))continue
      for(const p of tri){
        xyz.push(p.x,p.y,p.z+.002)
        uv.push(.5+side*.235+(p.x-side*1.032)*2.7,(p.y-.806)*8.8)
      }
    }
    const geom=new T.BufferGeometry()
    geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    mesh(geom,new T.MeshBasicMaterial({map:target.texture,side:T.DoubleSide,color:0xc0d3e4}),model)
  }
  let prev=-Infinity
  return function update(t,v,gear,rpm){
    instruments(v,gear,rpm)
    if(t-prev<(software?400:70))return
    prev=t
    rear.position.copy(car.localToWorld(new T.Vector3(0,1.27,1.8)))
    rear.quaternion.copy(car.quaternion);rear.rotateY(Math.PI);rear.rotateX(-.064)
    car.visible=false
    renderer.shadowMap.autoUpdate=false
    renderer.setRenderTarget(target);renderer.render(scene,rear);renderer.setRenderTarget(null)
    renderer.shadowMap.autoUpdate=true
    car.visible=true
  }
}
