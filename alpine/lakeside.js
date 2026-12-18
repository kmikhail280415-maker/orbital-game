// The lakeside village occupies the opening straight. Assets are procedural,
// so the facades and lamps don't add separate downloads.
export function lakesideDistrict(T,{scene,frame,count,step,instance,box,mesh}){
  const metres=360
  const end=Math.min(count-1,Math.floor(metres/step))
  const within=i=>i>=0&&i<=end
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=320
  const g=canvas.getContext('2d')
  if(!g)return ()=>false
  g.fillStyle='#8a8d90';g.fillRect(0,0,256,320)
  for(let row=0;row<5;row++){
    const top=11+61*row
    g.fillStyle='#b6b5ae';g.fillRect(0,top-5,256,5)
    g.fillStyle='#656b71';g.fillRect(0,top,256,2)
    for(let col=0;col<4;col++){
      const left=14+61*col,on=(row*5+col*3)%7===2
      g.fillStyle='#454c53';g.fillRect(left-2,top+5,48,37)
      g.fillStyle=on?'#bda984':'#42515d';g.fillRect(left,top+8,44,31)
      g.fillStyle=on?'#ddc9a2':'#71838f';g.fillRect(left+2,top+9,41,9)
      g.fillStyle='#a7aaa9';g.fillRect(left,top+38,44,3);g.fillRect(left+20,top+8,3,31)
    }
  }
  const walltex=new T.CanvasTexture(canvas);walltex.colorSpace=T.SRGBColorSpace
  const wall=new T.MeshLambertMaterial({map:walltex,color:0xbabfc2})
  const stone=new T.MeshLambertMaterial({color:0x777e82,side:T.DoubleSide})
  const metal=new T.MeshLambertMaterial({color:0x323b40})
  const glass=new T.MeshBasicMaterial({color:0xffdfad})
  const roof=new T.MeshLambertMaterial({color:0x4a5259})
  const p=[],uv=[],ix=[]
  for(let i=0;i<=end;i++){
    const f=frame(i)
    p.push(...f.at(6.43,.03).toArray(),...f.at(9.4,.085).toArray())
    uv.push(0,i*step*.23,1,i*step*.23)
    if(i){const a=2*i;ix.push(a-2,a-1,a,a-1,a+1,a)}
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(ix);geometry.computeVertexNormals();mesh(geometry,stone,scene)
  for(let d=13,k=0;d<metres-12;d+=27,k++){
    const f=frame(Math.floor(d/step)),yaw=Math.atan2(-f.dir.x,-f.dir.z)
    const h=13+(k*37%11),width=11+(k*7%5),depth=14+(k*13%8)
    instance(box,wall,f.at(10.1+width*.5,h*.5-1.2),width,h,depth,yaw)
    instance(box,roof,f.at(10.1+width*.5,h-1.0),width+.48,.42,depth+.44,yaw)
    if(k%3===1)instance(box,metal,f.at(10.1,1.7),.3,2.5,5.2,yaw)
  }
  for(let d=9,k=0;d<metres;d+=29,k++){
    const side=k%2===0?1:-1,f=frame(Math.floor(d/step)),yaw=Math.atan2(-f.dir.x,-f.dir.z)
    instance(box,metal,f.at(side*6.77,2.7),.095,5.4,.095,yaw)
    instance(box,metal,f.at(side*5.97,5.3),1.64,.085,.10,yaw)
    instance(box,glass,f.at(side*5.17,5.23),.34,.105,.21,yaw)
  }
  return within
}
