import {progress} from './progress.js'
export const choices=[
  ['Волосы',['#271f1e','#773b24','#ca8135','#ffd795','#963947','#494d99','#c3c5d6']],
  ['Кожа',['#743f27','#48291f','#935638','#b87149','#cb9069','#dfab89','#f2c9ac']],
  ['Топ',['#827471','#fbf7ec','#171e29','#ef473b','#fcaa38','#22bda7','#aa83fa']],
  ['Брюки',['#3d526c','#161b24','#ced2d9','#ad3148','#ffda4c','#517556','#8764da']],
  ['Кроссовки',['#ee3225','#fcfaf5','#252831','#e369a6','#ffb82c','#22ceb7','#646df0']]
]
export const storageKey='alpine.appearance.v1'
export function readStyle(storage){
  let data
  try{data=JSON.parse((storage??progress).getItem(storageKey))}catch{}
  return choices.map(([,colors],i)=>Number.isInteger(data?.[i])&&colors[data[i]]?data[i]:0)
}

export function driverStyle(T){
  const style=readStyle()
  const hues=choices.map(()=>new T.Vector3())
  function apply(next){
    choices.forEach(([,colors],i)=>{
      style[i]=next[i]
      const hex=parseInt(colors[next[i]].slice(1),16)
      hues[i].fromArray([hex>>16,hex>>8&255,hex&255].map(v=>(v/255)**2.2))
    })
  }
  apply(style)
  // Separate UV islands by connected triangles. IDs are the first vertex
  // of each part in driver.glb, independent of the animated pose.
  function bindParts(geometry){
    const parts=geometry.attributes.position.clone()
    const parent=Int32Array.from({length:parts.count},(_,i)=>i)
    function root(i){
      while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}
      return i
    }
    const idx=geometry.index.array
    for(let i=0;i<idx.length;i+=3){
      const a=root(idx[i]),b=root(idx[i+1]),c=root(idx[i+2])
      parent[a]=parent[b]=parent[c]=Math.min(a,b,c)
    }
    const zones=new Uint8Array(parts.count)
    for(const id of [7078,7104,7132,7258,7745,7753,7446,7436,7776,7468,7739,7432,8365,7456,7764,8372,7458,7765])zones[id]=1
    for(const id of [1417,114,2720,2832,2977,3528,3537])zones[id]=2
    for(const id of [2926,2920])zones[id]=3
    for(const id of [2984,2986,3366])zones[id]=4
    for(const id of [11033,11495,11037,11500,11071,11533])zones[id]=5
    for(let i=0;i<parts.count;i++)parts.setX(i,zones[root(i)])
    geometry.setAttribute('outfit',parts)
  }
  function shaderHook(shader){
    shader.uniforms.wardrobe={value:hues}
    shader.vertexShader='attribute vec3 outfit; varying float zone;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n zone=outfit.x;')
    // Select fabric panels in the driver's original UV atlas, before skinning.
    shader.fragmentShader='uniform vec3 wardrobe[5]; varying float zone;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 d=diffuseColor.rgb;
      float lightness=dot(d,vec3(.3,.59,.11));
      if(zone>4.5 && d.r>d.g*1.8)
        diffuseColor.rgb=wardrobe[4]*d.r;
      else if(abs(zone-4.)<.1 && d.r>d.b)
        diffuseColor.rgb=wardrobe[3]*d.r;
      else if(abs(zone-3.)<.1 && d.b<d.r*1.4)
        diffuseColor.rgb=wardrobe[2]*lightness*5.;
      else if(abs(zone-2.)<.1)
        diffuseColor.rgb=wardrobe[1]*min(d.r*5.7,1.36);
      else if(abs(zone-1.)<.1 && d.b<d.r*1.7)
        diffuseColor.rgb=wardrobe[0]*lightness*58.;
    `)
  }
  return {style,apply,bindParts,shaderHook}
}
