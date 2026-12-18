import * as T from './engine.js'
import {CITY} from './city-map.js'
import {Surfaces,generator} from './city-geometry.js'

const [west,east,,south]=CITY.bounds,north=CITY.z[0]-CITY.half
const steel=0x3b474b,stone=0x888e90,oak=0x905d3c,ivory=0xe6e2d5

function lake(scene,sky,normal){
  const g=new T.PlaneGeometry(1190,1190)
  const material=new T.MeshBasicMaterial()
  const time={value:0},overcast={value:1}
  material.onBeforeCompile=shader=>{
    shader.uniforms.clockWater=time;shader.uniforms.cloudy=overcast
    shader.uniforms.ripples={value:normal};shader.uniforms.horizon={value:sky}
    shader.vertexShader='varying vec3 lakeP;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n lakeP=(modelMatrix*vec4(position,1.)).xyz;')
    shader.fragmentShader=`
      uniform sampler2D ripples;
      uniform sampler2D horizon;
      uniform float clockWater;
      uniform float cloudy;
      varying vec3 lakeP;
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 view=normalize(lakeP-cameraPosition);
      vec2 p=lakeP.xz;
      vec2 ripple=texture2D(ripples,p*vec2(.08,.04)+vec2(.015,.008)*clockWater).rg-.5;
      ripple+=texture2D(ripples,p.yx*vec2(.031,.063)-vec2(.011,.002)*clockWater).rg-.5;
      vec3 n=normalize(vec3(ripple.x*.34,1.,ripple.y*.27));
      vec3 skyRay=reflect(view,n);
      vec2 uv=equirectUv(skyRay);
      uv.x=fract(uv.x+.216);
      uv.y=(clamp(((uv.y-.5)*1024.+72.+cloudy*47.)/584.,.004,.996)+cloudy)*.5;
      vec3 reflection=texture2D(horizon,uv,1.5).rgb;
      float fresnel=pow(1.-abs(dot(view,n)),3.0);
      vec3 deep=mix(vec3(.018,.16,.22),vec3(.027,.075,.094),cloudy);
      outgoingLight=mix(deep,reflection,(.14+.48*fresnel)*(1.-cloudy*.32));
      float swell=sin(p.x*.85+p.y*1.95+sin(p.x+clockWater)*1.1+clockWater*.4);
      float streak=sin(p.y*.9+p.x*2.18+ripple.g*9.-clockWater);
      float range=1.-smoothstep(14.,79.,length(p-cameraPosition.xz));
      outgoingLight=mix(mix(vec3(.094,.206,.257),vec3(.151,.189,.222),cloudy),outgoingLight,range);
      outgoingLight+=.016*swell*streak*range;
      #include <opaque_fragment>
    `)
  }
  const mesh=new T.Mesh(g,material)
  mesh.rotation.x=-Math.PI/2;mesh.position.set(0,-1.18,-60)
  scene.add(mesh)
  return {mesh,update(t,wet){overcast.value=wet?1:0;time.value=t*.001}}
}

function sailboat(hulls,sails,x,z,s,accent){
  const pt=(right,h,along)=>[x+right*s,-1.18+h*s,z+along*s]
  const rim=[[-.7,-2.8],[-.97,-.73],[-.71,1.61],[0,3.76],[.71,1.61],[.97,-.73],[.7,-2.8]]
  for(let i=0;i<rim.length;i++){
    const [a,b]=rim[i],[c,d]=rim[(i+1)%rim.length]
    hulls.quad(pt(a*.7,-.05,b*.91),pt(c*.7,-.05,d*.91),pt(c,.62,d),pt(a,.62,b),ivory)
    hulls.quad(pt(a,.62,b),pt(c,.62,d),pt(c,.71,d),pt(a,.71,b),accent)
    hulls.quad(pt(a,.69,b),pt(c,.69,d),pt(0,.69,0),pt(0,.69,0),0xd1caba)
  }
  hulls.block(x,-1.18+.9*s,z-.7*s,1.22*s,.41*s,2.31*s,0x263845)
  hulls.block(x,-1.18+1.12*s,z-.7*s,1.33*s,.09*s,2.41*s,ivory)
  hulls.tube(...pt(0,.5,.3),...pt(0,7.35,.3),.048*s,.03*s,ivory,4)
  hulls.tube(...pt(0,1.56,.3),...pt(0,1.56,-2.72),.043*s,.043*s,steel,4)
  sails.quad(pt(0,1.65,-2.68),pt(.07,1.65,.21),pt(.04,7.21,.21),pt(.21,4.13,-1.61),0xfff9e5)
  sails.quad(pt(0,1.3,.46),pt(0,.96,3.29),pt(.14,3.3,2.15),pt(0,6.67,.46),0xebece6)
  sails.quad(pt(-.02,6.95,.32),pt(-.02,7.38,.32),pt(-.02,7.35,1.39),pt(-.02,7.22,.86),accent)
}

export function waterfront({scene,paving,grassTex,sky,normal}){
  const terrain=new Surfaces(),walk=new Surfaces(),rails=new Surfaces()
  const hulls=new Surfaces(),sails=new Surfaces(),bulbs=new Surfaces()
  const random=generator(2383)
  function sidewalk(x0,z0,x1,z1){
    walk.ground(x0,z0,x1,z1,.11,0xc4c7c9,x0/3.6,-z1/3.6,x1/3.6,-z0/3.6)
    rails.block((x0+x1)/2,-.58,(z0+z1)/2,x1-x0,1.35,z1-z0,stone)
  }
  function guard(x0,z0,x1,z1){
    const length=Math.hypot(x1-x0,z1-z0),n=Math.ceil(length/3.42)
    const dx=(x1-x0)/length,dz=(z1-z0)/length
    for(const y of [.48,1.03])rails.block((x0+x1)/2,y,(z0+z1)/2,length,.074,.064,steel,dx,dz)
    for(let i=0;i<=n;i++){
      const x=x0+(x1-x0)*i/n,z=z0+(z1-z0)*i/n
      rails.tube(x,.04,z,x,1.06,z,.059,.048,steel,5)
      if(i%4===0)bulbs.block(x,1.12,z,.152,.14,.152,0xfbe5b6)
    }
  }
  sidewalk(west-5,north-3,west,south+3)
  sidewalk(east,north-3,east+3,south+3)
  sidewalk(west,south,east,south+3)
  for(const x of [west,CITY.half]){
    const end=x===west?-CITY.half:east
    sidewalk(x,north-3,end,north)
    guard(x,north-2.78,end,north-2.78)
  }
  guard(west-4.61,north-3,west-4.61,south+3)
  guard(east+2.61,north-3,east+2.61,south+3)
  guard(west,south+2.55,east,south+2.55)
  // Continue the road beyond the actual transition, including its barriers.
  for(const side of [-1,1]){
    const x=side*(CITY.half+.72)
    sidewalk(x-.72,north-136,x+.72,north-3)
    guard(side*6.8,north-136,side*6.8,north-2.9)
    for(let z=north-20;z>north-133;z-=18){
      rails.block(x,.71,z,.24,1.8,.3,steel)
      bulbs.block(x,1.65,z,.27,.17,.31,0xffd089)
    }
  }
  for(let i=0;i<9;i++){
    const z=41-45*(i-3)
    if(z>south)continue
    const end=west-20-random()*10
    rails.block((end+west-5)/2,-.51,z,west-5-end,.25,2.42,oak)
    for(let x=west-5.6;x>end;x-=4.5)for(const k of [-1,1])
      rails.tube(x,-1.53,z+k,x,-.06,z+k,.12,.12,0x624737)
    sailboat(hulls,sails,end+4,z-4,.81+random()*.48,i%2?0xba503f:0x365377)
    sailboat(hulls,sails,end+11,z+4,.69+random()*.28,0x254b68)
  }
  // Keep the city edges finite even in clear weather.
  for(const [a,b,c,d] of [[east+3,north-3,east+260,south+3],[west-5,south+3,east+260,south+240]])
    terrain.ground(a,b,c,d,0,0x8eaf75,a/5,-d/5,c/5,-b/5)
  terrain.build(scene,new T.MeshLambertMaterial({map:grassTex,vertexColors:true}))
  walk.build(scene,new T.MeshLambertMaterial({map:paving,vertexColors:true}))
  const stoneMaterial=new T.MeshLambertMaterial({vertexColors:true})
  rails.build(scene,stoneMaterial,true)
  hulls.build(scene,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  sails.build(scene,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),false,false)
  bulbs.build(scene,new T.MeshBasicMaterial({vertexColors:true}),false,false)
  return lake(scene,sky,normal)
}
