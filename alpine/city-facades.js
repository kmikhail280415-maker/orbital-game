import * as T from './engine.js'
import {generator,tiled} from './city-geometry.js'

const shops=[
  ['CAFFÈ LAGO','#202e31','#ffe49e'],
  ['ALPINA','#181f27','#f1f0da'],
  ['LIBRERIA','#50322a','#ffcd94'],
  ['LUMINÀ','#365461','#fbeed2'],
  ['FORNO','#733d2b','#ffe2ad'],
  ['FIORI','#243e35','#fee4d0'],
  ['RIVIERA','#36404d','#bfe1e3'],
  ['OFFICINA','#35373d','#f9b069'],
  ['MERCATO','#873521','#fff2c2'],
  ['STAZIONE','#184049','#fff7d2'],
]

function fade(g,y,h,...stops){
  const gradient=g.createLinearGradient(0,y,0,y+h)
  stops.forEach((color,i)=>gradient.addColorStop(i/(stops.length-1),color))
  return gradient
}

function painters(g){
  return {
    rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)},
    disc(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill()},
    glow(x,y,r,color){
      const halo=g.createRadialGradient(x,y,0,x,y,r)
      halo.addColorStop(0,color);halo.addColorStop(1,color.slice(0,7)+'00')
      g.fillStyle=halo;g.fillRect(x-r,y-r,r*2,r*2)
    }
  }
}

function textureGrain(g,random){
  const p=g.getImageData(0,0,g.canvas.width,g.canvas.height)
  for(let i=0;i<p.data.length;i+=4){
    const noise=8*random()-4
    p.data[i]+=noise;p.data[i+1]+=noise;p.data[i+2]+=noise
  }
  g.putImageData(p,0,0)
}

function storefront(g,n,random){
  const [name,paint,lamp]=shops[n],{rect,disc,glow}=painters(g)
  const cafe=n===0||n===4||n===6,market=n===2||n===8
  const pale=n===1||n===3||n===9
  const wall=pale?'#898483':n===5?'#495145':'#895735'
  // A deep shop floor, ceiling strips, lit shelves and furniture behind the glazing.
  rect(0,0,768,288,'#292421')
  rect(0,40,768,212,fade(g,40,212,'#201c1c',wall,'#29252a'))
  rect(0,84,768,9,'#392e2a')
  rect(0,93,768,2,lamp)
  rect(0,207,768,68,fade(g,207,68,wall,'#2a2b2e'))
  for(let x=16;x<768;x+=88){
    rect(x,83,3,124,'#251e1c')
    glow(x+44,112,72,lamp+'68')
    if(market||cafe||n===5){
      for(let j=0;j<4;j++){
        const y=125+j*23
        for(let i=0;i<11;i++){
          const h=6+random()*12
          rect(x+6+i*7,y-h,3+random()*4,h,['#392f29','#ceb087','#a14b39','#e8cf9c','#27393e','#718259'][Math.floor(random()*6)])
        }
        rect(x,y,88,5,'#312c29')
        rect(x,y+4,88,1,lamp)
      }
    }else{
      rect(x+6,103,78,81,fade(g,103,81,'#434345','#746056'))
      rect(x+10,106,70,74,fade(g,106,74,lamp,'#95816a'))
      rect(x+19,114,52,56,paint)
      disc(x+44,138,17,lamp+'cc')
    }
  }
  for(let x=27;x<740;x+=72){
    const y=98+random()*35
    rect(x-1,44,2,y-47,'#29221f')
    glow(x,y,41,lamp+'dd')
    disc(x,y,5,'#fff9d6')
    if(cafe||market||n===5){
      rect(x-10,y-6,20,6,paint)
      rect(x-7,y-10,14,6,paint)
    }
  }
  for(let x=24;x<732;x+=126){
    if(cafe){
      rect(x,192,92,6,'#332422');rect(x+43,197,6,47,'#16181c')
      for(const i of [0,74]){
        rect(x+i,182,18,26,'#483125')
        rect(x+i+1,200,3,42,'#21191a');rect(x+i+14,200,3,42,'#221c19')
      }
    }else if(n===5||market){
      rect(x,190,98,39,paint);rect(x,185,98,6,lamp)
      for(let i=0;i<30;i++)disc(x+random()*98,168+random()*18,random()*6+4,n===5?'#416343':i%2?'#d48738':'#c24e23')
    }else{
      rect(x,181,97,39,'#363333')
      rect(x,181,97,5,lamp);rect(x+2,187,93,29,'#696057')
      for(let i=0;i<3;i++)rect(x+14+i*28,164+i*2,16,17-i*2,paint)
    }
  }
  // Uneven reflections of the opposite side of the street.
  rect(0,39,768,222,fade(g,39,222,'#a1c9e03a','#36526824','#16233199'))
  for(let i=0;i<17;i++)rect(random()*768,46,4+random()*50,217,random()>.5?'#bddeee16':'#0c243421')
  for(let x=0;x<=768;x+=96){
    rect(x-5,41,10,230,'#151d24');rect(x+3,41,2,230,'#687177')
  }
  for(let y of [79,251]){
    rect(0,y,768,8,'#151e23');rect(0,y,768,1,'#839196')
  }
  rect(0,256,768,32,paint);rect(0,271,768,17,'#21232a')
  rect(291,82,186,187,'#1b253346')
  for(let x of [296,376,388,468])rect(x,86,4,184,'#29282a')
  for(let x of [370,395])rect(x,166,3,35,'#d9cec0')
  rect(0,0,768,54,paint);rect(0,0,768,14,'#00000036')
  rect(0,50,768,3,lamp);rect(0,55,768,15,fade(g,55,15,'#110b09b4','#08080500'))
  g.textAlign='center';g.font='bold 30px Arial';g.letterSpacing='7px'
  g.shadowColor=lamp;g.shadowBlur=6;g.fillStyle=lamp;g.fillText(name,385,38);g.shadowBlur=0
  for(let x of [48,720]){
    disc(x,27,13,lamp);disc(x,27,10,paint);disc(x,27,4,lamp)
  }
}

export function shopAtlas(makeTexture){
  const random=generator(7307)
  const map=makeTexture(1536,1440,g=>{
    for(let i=0;i<shops.length;i++){
      g.save();g.translate(i%2*768,Math.floor(i/2)*288)
      g.beginPath();g.rect(0,0,768,288);g.clip()
      storefront(g,i,random);g.restore()
    }
    textureGrain(g,random)
  })
  map.anisotropy=4
  return map
}

export function shopUV(i){
  const u=(i%2)/2,v=1-(Math.floor(i/2)+1)/5
  return [u+.001,v+.001,u+.499,v+.199]
}

const wallColors=['#b8bab5','#394650','#ae927d','#aca499','#acab9f']
export function upperFloors(makeTexture,style){
  const random=generator(3197+style),glass=style===1,brick=style===2
  return tiled(makeTexture(640,768,g=>{
    const {rect,glow}=painters(g)
    rect(0,0,640,768,wallColors[style])
    if(brick){
      for(let j=0;j<96;j++)for(let i=-1;i<27;i++)
        rect(i*24+j%2*12,j*8,23,7,['#996454','#a47463','#905d4d','#926759'][Math.floor(random()*4)])
    }else{
      for(let y=0;y<768;y+=32){
        rect(0,y,640,1,'#231c181f')
        for(let x=y%64?0:40;x<640;x+=80){
          rect(x,y,1,32,'#231c181f');rect(x,y,80,32,random()>.5?'#fff3d90a':'#391d1707')
        }
      }
    }
    for(let j=0;j<4;j++)for(let i=0;i<4;i++){
      const bx=i*160,by=j*192
      const inset=[23,4,22,13,29][style],w=160-2*inset,h=[125,148,128,122,119][style]
      const x=bx+inset,y=by+[30,10,34,40,32][style]
      if(!glass){
        rect(bx,by,160,11,fade(g,by,11,'#352c288c','#352c2800'))
        rect(x-6,y-7,w+12,h+14,brick?'#d4c9b6':'#8d8981')
        rect(x-9,y+h+3,w+18,6,'#dbd8cc')
        rect(x-9,y+h+9,w+18,12,fade(g,y+h+9,12,'#221c1b86','#221c1b00'))
      }
      rect(x-3,y-4,w+6,h+7,'#21272a')
      const pieces=glass||style===3?3:2
      const lit=random()<(glass?.145:.21)
      const sky=glass?['#64869e','#95aebb','#3f586c']:['#485c69','#798c9b','#35495c']
      for(let col=0;col<pieces;col++){
        const l=x+col*w/pieces,b=w/pieces-3
        const curtains=random()<.38
        const bright=lit&&random()<.84
        rect(l,y,b,h,bright?fade(g,y,h,'#a18767','#ffdd9b','#987853'):fade(g,y,h,...sky))
        rect(l,y,b,9,'#17171757')
        if(bright){
          glow(l+b*.66,y+h*.26,20,'#ffedb49c')
          rect(l+b*.3,y+h*.21,b*.54,3,'#fff5cf')
          rect(l,y+h*.81,b,h*.19,'#1a161755')
          rect(l+b*.32,y+h*.67,6,h*.29,'#54433799')
        }else{
          for(let k=0;k<3;k++){
            const high=random()*h*.47
            rect(l+k*b/3,y+h-high,b/3,high,'#0d24352d')
          }
        }
        if(curtains){
          const high=h*(.09+random()*.86)
          rect(l,y,b,high,bright?'#ffe9bf63':'#b6c4c74a')
          for(let k=5;k<high;k+=5)rect(l,y+k,b,1,'#1f2d376c')
        }
        rect(l,y,2,h,'#d1dadb67')
      }
      rect(x,y+h*.28,w,glass?2:5,style===0?'#828c91':'#212c36')
      if(glass){
        rect(bx,by+166,160,18,'#556471')
        rect(bx,by+168,160,4,'#899195')
        rect(bx+1,by,4,192,'#afb8ba')
      }
      if(style===3){
        // Steel railing and the cast shadow of a shallow balcony.
        rect(bx,by+107,160,4,'#20292f')
        rect(bx,by+111,160,53,'#19314044')
        for(let k=0;k<160;k+=10)rect(bx+k,by+111,2,54,'#2a3136')
        rect(bx,by+164,160,11,'#d5d0c2')
        rect(bx,by+175,160,17,fade(g,by+175,17,'#302b24a6','#23232113'))
      }
    }
    textureGrain(g,random)
  }))
}

// The cool blue panes reflect a common street panorama. Warm windows and
// illuminated shop displays retain their own light when a block is in shade.
export function facadeMaterial(map,environment,retail=false){
  const m=new T.MeshLambertMaterial({map,vertexColors:true})
  m.onBeforeCompile=shader=>{
    shader.uniforms.streetSky={value:environment}
    shader.vertexShader='varying vec3 buildingP;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n buildingP=position;')
    shader.fragmentShader='varying vec3 buildingP; uniform sampler2D streetSky;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(buildingP-cameraPosition);
      vec3 sideNormal=transformNormalByInverseViewMatrix(normal,viewMatrix);
      vec3 ray=reflect(eye,sideNormal);
      float glancing=1.0-abs(dot(sideNormal,eye));
      vec2 panorama=equirectUv(ray);
      vec3 skyColor=texture2D(streetSky,panorama).rgb;
      float glass=smoothstep(.008,.057,diffuseColor.b-diffuseColor.r);
      float light=smoothstep(.03,.33,diffuseColor.r-diffuseColor.b);
      outgoingLight+=diffuseColor.rgb*(light*.82+${retail?'.47':'.045'});
      outgoingLight=mix(outgoingLight,skyColor*0.72,glass*(.28+.47*glancing));
      #include <opaque_fragment>
    `)
  }
  m.customProgramCacheKey=()=>retail?'city-retail':'city-windows'
  return m
}

export function stationClock(makeTexture){
  return makeTexture(512,512,g=>{
    const {disc,rect}=painters(g)
    rect(0,0,512,512,'#37424c')
    rect(10,10,492,492,'#c7c1ac')
    rect(24,24,464,464,'#36505a')
    g.translate(256,256)
    disc(0,0,218,'#151b24');disc(0,0,211,'#aa8a59')
    disc(0,0,198,'#22272e');disc(0,0,191,'#fff2ca')
    for(let i=0;i<60;i++){
      rect(i%5?-2:-6,-183,i%5?4:12,i%5?12:30,'#151b27')
      g.rotate(Math.PI/30)
    }
    rect(-7,-163,14,199,'#1b2732')
    g.rotate(-Math.PI/3)
    rect(-11,-112,22,133,'#1b2732')
    disc(0,0,17,'#d44023')
  })
}
