import * as T from './engine.js'

// Both halves sample the same body panels in closed-car coordinates.
// This keeps the paint, trim, glass and mirror aligned on every model.
export function hingedDoor(car,model,spec,side){
  const w=spec.width/2,fast=spec.roof<1.4,convertible=spec.seats===2
  const belt=spec.roof>1.57?.964:fast?.815:.86
  const front=convertible?-.83:-.72,end=convertible?.65:fast?.55:.27
  const hinge=new T.Group(),panel=new T.Group(),restore=[],temporary=[]
  hinge.position.set(side*(w-.052),0,front)
  panel.position.copy(hinge.position).negate()
  hinge.add(panel)
  car.updateWorldMatrix(true,true)
  const inverse=car.matrixWorld.clone().invert()
  model.traverse(mesh=>{
    if(!mesh.isMesh||Array.isArray(mesh.material))return
    if(convertible&&!/^(body|trim|leather|glass|metal|plastic_gray|carbon_fibre_trim|chrome|interior_dark|interior_light)$/.test(mesh.name))return
    if(!convertible&&mesh.parent!==model&&mesh.parent.parent!==model)return
    if(mesh.parent.name==='axle'||mesh.material.isMeshBasicMaterial)return
    const matrix=inverse.clone().multiply(mesh.matrixWorld)
    const original=mesh.material
    function split(moving){
      const mat=original.clone()
      mat.onBeforeCompile=shader=>{
        shader.uniforms.toVehicle={value:matrix}
        shader.uniforms.cut={value:[side,w,belt,spec.roof]}
        shader.uniforms.ends={value:[front,end,convertible?1:0,moving?1:0]}
        shader.vertexShader='uniform mat4 toVehicle; varying vec3 vehiclePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nvehiclePoint=(toVehicle*vec4(position,1.)).xyz;')
        shader.fragmentShader='varying vec3 vehiclePoint; uniform vec4 cut,ends;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
          #include <clipping_planes_fragment>
          vec3 p=vehiclePoint;
          float rise=max(0.,p.y-cut.z);
          bool door=p.x*cut.x>cut.y-.21 && p.y>.245 && p.y<cut.w-.08
            && p.z>ends.x+rise*(ends.z>.5?.22:.84) && p.z<ends.y;
          if(door != (ends.w>.5))discard;`)
      }
      temporary.push(mat)
      return mat
    }
    const piece=new T.Mesh(mesh.geometry,split(true))
    piece.matrixAutoUpdate=false;piece.matrix.copy(matrix)
    panel.add(piece)
    mesh.material=split(false)
    restore.push(()=>{mesh.material=original})
  })
  car.add(hinge)
  const trim=new T.MeshStandardMaterial({color:0x222630,roughness:.72})
  const chrome=new T.MeshStandardMaterial({color:0xaeb4bf,metalness:.76,roughness:.27})
  temporary.push(trim,chrome)
  function strip(x,y,z,b,h,l,material){
    const geometry=new T.BoxGeometry(b,h,l)
    temporary.push(geometry)
    const mesh=new T.Mesh(geometry,material)
    mesh.position.set(side*x,y,z);panel.add(mesh)
    return mesh
  }
  strip(w-.085,(belt+.239)/2,(front+end)/2,.092,belt-.245,end-front-.012,trim)
  strip(w-.15,belt-.235,(front+end)/2,.11,.07,.69,trim)
  strip(w-.14,belt-.108,-.29,.034,.028,.18,chrome)
  strip(w-.134,belt-.055,(front+end)/2,.012,.012,end-front-.1,chrome)
  if(!convertible){
    const rise=spec.roof-.08-belt,inset=spec.roof>1.57?.069:.111
    const length=end-front-.84*rise
    strip(w-.055-inset,belt+rise,end-length/2,.028,.028,length,trim)
    strip(w-.055-inset/2,belt+rise/2,end,.035,Math.hypot(inset,rise),.022,trim).rotation.z=side*Math.atan2(inset,rise)
  }
  return {
    swing(open,t){
      hinge.rotation.y=side*open*1.13
      return hinge.localToWorld(new T.Vector3(side*(t>.55?.055:-.09),belt-(t>.55?.025:.108),t>.55?end-front-.04:.42+.28*open))
    },
    close(){
      hinge.removeFromParent()
      for(const fn of restore)fn()
      for(const item of temporary)item.dispose()
    }
  }
}
