import * as T from './engine.js'
import {generator} from './city-geometry.js'

// Tileable noise. Broad drainage basins, broken edges and surface chop are
// packed into one small data texture, generated only once at load.
export function rainNoise(size=256){
  const random=generator(8421),rgba=new Uint8ClampedArray(size*size*4)
  const mix=(a,b,t)=>a+t*(b-a)
  const smooth=t=>t*t*(3-2*t)
  for(const [channel,grid] of [5,21,79].entries()){
    const field=Float32Array.from({length:grid*grid},random)
    const at=(x,y)=>field[(y%grid)*grid+(x%grid)]
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const x=i*grid/size,y=j*grid/size,a=Math.floor(x),b=Math.floor(y)
      const u=smooth(x-a),v=smooth(y-b)
      const val=mix(mix(at(a,b),at(a+1,b),u),mix(at(a,b+1),at(a+1,b+1),u),v)
      const p=(j*size+i)*4
      rgba[p+channel]=val*255;rgba[p+3]=255
    }
  }
  return rgba
}

const parameters=`
uniform sampler2D relief;
uniform sampler2D waterNoise;
uniform vec3 streetLamps[4];
uniform vec3 rearLeft;
uniform vec3 rearRight;
uniform float stopIntensity;
// Intersection of the eye-to-mirrored-light ray with the horizontal film.
// Stretch along that ray, so reflections follow the view even during a skid.
float lightTrail(vec3 light,vec2 p,float breakup){
  vec2 view=cameraPosition.xz-light.xz;
  float len=max(.01,length(view));
  vec2 axis=view/len;
  vec2 d=p-light.xz;
  float peak=max(.16,len*light.y/(light.y+cameraPosition.y));
  float u=dot(d,axis)/peak;
  float across=dot(d,vec2(-axis.y,axis.x));
  float width=.078+max(0.,u)*.125+.055*breakup;
  float beam=exp(-abs(across)/width*1.45)*exp(-abs(u-1.)*1.65);
  return smoothstep(.02,.40,u)*beam;
}
`

const fragment=`
  vec2 pos=wetWorld.xz;
  vec3 depthMap=texture2D(waterNoise,pos*.057).rgb-.5;
  vec2 rough=texture2D(relief,vMapUv).rg-vec2(.502);
  vec2 broken=texture2D(waterNoise,pos*vec2(.39,.27)).gb-.5;
  float ripple=texture2D(waterNoise,pos*.23+vec2(.021,-.016)*wetTick).b-.5;
  float shallow=depthMap.r*.60+depthMap.g*.36+depthMap.b*.135;
  water=smoothstep(-.27,.39,water*.57+shallow-.04);
  float grain=clamp(rough.x*3.+broken.y*.48+depthMap.b*.32,-.5,.5);
  float facing=clamp(normalize(cameraPosition-wetWorld).y,0.,1.);
  float fresnel=pow(1.0-facing,3.);
  outgoingLight*=mix(1.12,.52,water)*(1.+grain*.52);
  if(wetReady>0.5&&wetClip.w>0.0&&all(greaterThan(wetUV,vec2(0.)))&&all(lessThan(wetUV,vec2(1.)))){
    vec2 warp=(rough*.09+broken*.009+depthMap.gb*.013+vec2(ripple*.001,ripple*.009))*mix(1.25,.43,water);
    vec2 uv=clamp(wetUV+warp,vec2(.004),vec2(.996));
    float spread=(.001+.0045*(1.-water))*(1.+grain*.7);
    vec3 image=texture2D(wetMap,uv).rgb*.46;
    image+=texture2D(wetMap,uv+vec2(spread*.67,spread)).rgb*.18;
    image+=texture2D(wetMap,uv-vec2(spread*.67,spread)).rgb*.18;
    image+=texture2D(wetMap,uv+vec2(0.,spread*3.1)).rgb*.09;
    image+=texture2D(wetMap,uv-vec2(0.,spread*3.1)).rgb*.09;
    float edge=smoothstep(0.,.034,min(min(wetUV.x,1.-wetUV.x),min(wetUV.y,1.-wetUV.y)));
    float fade=1.-smoothstep(24.,92.,distance(wetWorld,cameraPosition));
    float reflectivity=(.17+water*.65)*(.44+fresnel*.56)*edge*fade;
    outgoingLight=mix(outgoingLight,image,reflectivity);
  }
  vec2 reflections=pos+broken*.16+rough*.72+depthMap.gb*.21;
  for(int i=0;i<4;i++){
    vec3 light=streetLamps[i];
    float d=distance(light.xz,cameraPosition.xz);
    if(d>5.5&&d<40.){
      float streak=lightTrail(light,reflections,grain);
      float fade=smoothstep(5.5,13.,d)*(1.-smoothstep(24.,40.,d));
      outgoingLight+=vec3(.49,.339,.177)*streak*fade*(.24+.76*water)*(.88+grain*.7);
    }
  }
  if(stopIntensity>.001&&distance(wetWorld,rearLeft)<12.){
    vec2 scatter=pos+broken*.11+rough*.55+depthMap.gb*.16;
    float red=lightTrail(rearLeft,scatter,grain)+lightTrail(rearRight,scatter,grain);
    outgoingLight+=vec3(1.,.023,.009)*red*stopIntensity*(.46+.54*water)*(.84+grain*.63);
  }
`

export function citySurface({map,relief,makeTexture}){
  const noise=makeTexture(256,256,g=>g.putImageData(new ImageData(rainNoise(),256,256),0,0))
  noise.colorSpace='';noise.wrapS=noise.wrapT=T.RepeatWrapping
  relief.wrapS=relief.wrapT=T.RepeatWrapping
  const material=new T.MeshLambertMaterial({map,color:0x90949a})
  const streetLamps=Array.from({length:4},()=>new T.Vector3())
  const uniforms={streetLamps:{value:streetLamps},relief:{value:relief},waterNoise:{value:noise},rearLeft:{value:new T.Vector3()},
    rearRight:{value:new T.Vector3()},stopIntensity:{value:0}}
  const eye=new T.Vector3()
  return {material,parameters,fragment,uniforms,streetLamps,update(car,camera,braking){
    car.worldToLocal(eye.copy(camera.position))
    const toward=T.MathUtils.clamp((eye.z-1.81)/Math.max(.1,eye.length()*.69),0,1)
    car.localToWorld(uniforms.rearLeft.value.set(-.772,.878,2.10))
    car.localToWorld(uniforms.rearRight.value.set(.764,.878,2.10))
    uniforms.stopIntensity.value=toward*(braking?.63:.19)
  }}
}
