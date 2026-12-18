import * as T from './engine.js'

export function generator(seed){
  let value=seed>>>0
  return ()=>((value=(Math.imul(1664525,value)+1013904223)>>>0)/4294967296)
}
const colors=new Map()
function linear(hex){
  if(!colors.has(hex)){
    const c=[hex>>16,(hex>>8)&255,hex&255].map(x=>x<11?x/3294.6:((x/255+.055)/1.055)**2.4)
    colors.set(hex,c)
  }
  return colors.get(hex)
}

// Combine static street details by material. Each face keeps its own normal,
// scale in metres and colour so the renderer never needs a mesh per window.
export class Surfaces {
  constructor(){
    this.positions=[];this.uv=[];this.colors=[];this.indices=[]
  }
  quad(a,b,c,d,tint=0xffffff,u=0,v=0,s=1,t=1){
    const i=this.positions.length/3
    this.positions.push(...a,...b,...c,...d)
    this.uv.push(u,v,s,v,s,t,u,t)
    const rgb=linear(tint)
    this.colors.push(...rgb,...rgb,...rgb,...rgb)
    this.indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  ground(x0,z0,x1,z1,y,...rest){
    this.quad([x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],...rest)
  }
  wall(x0,z0,x1,z1,y0,y1,...rest){
    this.quad([x0,y0,z0],[x1,y0,z1],[x1,y1,z1],[x0,y1,z0],...rest)
  }
  // A horizontal solid, with local +X pointing along (dx,dz).
  block(x,y,z,w,h,d,tint,dx=1,dz=0){
    const a=dx*w/2,b=dz*w/2,c=-dz*d/2,e=dx*d/2
    const y0=y-h/2,y1=y+h/2
    const x0=x-a+c,z0=z-b+e,x1=x+a+c,z1=z+b+e
    const x2=x+a-c,z2=z+b-e,x3=x-a-c,z3=z-b-e
    this.wall(x0,z0,x1,z1,y0,y1,tint)
    this.wall(x1,z1,x2,z2,y0,y1,tint)
    this.wall(x2,z2,x3,z3,y0,y1,tint)
    this.wall(x3,z3,x0,z0,y0,y1,tint)
    this.quad([x0,y1,z0],[x1,y1,z1],[x2,y1,z2],[x3,y1,z3],tint)
    this.quad([x3,y0,z3],[x2,y0,z2],[x1,y0,z1],[x0,y0,z0],tint)
  }
  // Tapered poles and branches. Avoid degenerate cross products on verticals.
  tube(x,y,z,tx,ty,tz,base,top,tint,count=6){
    const axis=new T.Vector3(tx-x,ty-y,tz-z).normalize()
    const a=new T.Vector3(0,0,1)
    if(Math.abs(axis.z)>.92)a.set(1,0,0)
    a.cross(axis).normalize()
    const b=new T.Vector3().crossVectors(axis,a)
    const i=this.positions.length/3,col=linear(tint)
    for(let j=0;j<count;j++){
      const angle=j*Math.PI*2/count,c=Math.cos(angle),s=Math.sin(angle)
      const dx=c*a.x+s*b.x,dy=c*a.y+s*b.y,dz=c*a.z+s*b.z
      this.positions.push(x+dx*base,y+dy*base,z+dz*base,tx+dx*top,ty+dy*top,tz+dz*top)
      this.uv.push(j/count,0,j/count,1);this.colors.push(...col,...col)
      const m=i+j*2,n=i+(j+1)%count*2
      this.indices.push(m,n,m+1,m+1,n,n+1)
    }
  }
  build(scene,material,cast=false,receive=true){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.setIndex(this.indices);g.computeVertexNormals()
    const mesh=new T.Mesh(g,material)
    mesh.castShadow=cast;mesh.receiveShadow=receive
    scene.add(mesh)
    return mesh
  }
}

export function tiled(texture){
  texture.colorSpace=T.SRGBColorSpace
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.anisotropy=4
  return texture
}
