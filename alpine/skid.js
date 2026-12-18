import {BufferGeometry,Float32BufferAttribute,Mesh,MeshBasicMaterial,DoubleSide,Vector3} from './engine.js'

// Each entry in the ring is a pair of short strips under the rear axle.
export function skidMarks(scene){
  const count=256
  const geometry=new BufferGeometry()
  const vertices=new Float32BufferAttribute(new Float32Array(count*8*3),3)
  geometry.setAttribute('position',vertices)
  const indices=[]
  for(let i=0;i<count*8;i+=4)indices.push(i,i+1,i+2,i+2,i+1,i+3)
  geometry.setIndex(indices)
  geometry.setDrawRange(0,0)
  const mesh=new Mesh(geometry,new MeshBasicMaterial({
    color:0x08070a,transparent:true,opacity:.56,side:DoubleSide,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  }))
  mesh.frustumCulled=false
  scene.add(mesh)
  const last=new Vector3(),center=new Vector3(),right=new Vector3(),previous=new Vector3()
  let cursor=0,connected=false
  function update(car,slip){
    if(slip<.18){connected=false;return}
    center.set(0,.012,1.495).applyQuaternion(car.quaternion).add(car.position)
    const distance=last.distanceToSquared(center)
    if(connected&&distance<.09)return
    right.set(1,0,0).applyQuaternion(car.quaternion)
    if(connected&&distance<9){
      let v=cursor%count*8
      for(const side of [-.823,.823]){
        for(const offset of [side-.138,side+.138]){
          vertices.setXYZ(v++,last.x+previous.x*offset,last.y,last.z+previous.z*offset)
          vertices.setXYZ(v++,center.x+right.x*offset,center.y,center.z+right.z*offset)
        }
      }
      vertices.needsUpdate=true
      geometry.setDrawRange(0,Math.min(++cursor,count)*12)
    }
    last.copy(center)
    previous.copy(right)
    connected=true
  }
  function clear(){
    cursor=0
    connected=false
    geometry.setDrawRange(0,0)
  }
  return {update,clear}
}
