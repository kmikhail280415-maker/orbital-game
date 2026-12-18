// Cache the nebula and fine stars at the canvas resolution.
let skyLayer
function orbitSky(){
  if(!skyLayer||skyLayer.width!==cv.width||skyLayer.height!==cv.height){
    skyLayer=document.createElement('canvas')
    skyLayer.width=cv.width;skyLayer.height=cv.height
    const ctx=skyLayer.getContext('2d')
    ctx.scale(dpr,dpr)
    ctx.fillStyle='#06081e';ctx.fillRect(0,0,W,H)
    for(const [x,y,r,col] of [[.12,.17,.61,'#462279'],[.91,.8,.62,'#143972'],[.5,.5,.45,'#24144f']]){
      const a=ctx.createRadialGradient(x*W,y*H,0,x*W,y*H,r*Math.max(W,H))
      a.addColorStop(0,col);a.addColorStop(1,col+'00')
      ctx.fillStyle=a;ctx.fillRect(0,0,W,H)
    }
    let seed=37
    const rng=()=>((seed=seed*16807%2147483647)/2147483647)
    for(let i=0;i<Math.min(1900,W*H/850);i++){
      const x=rng()*W,y=rng()*H,r=.3+rng()**4*1.35
      ctx.globalAlpha=.2+.72*rng()
      ctx.fillStyle=i%3?'#dfedff':'#9e98ff'
      ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill()
      if(i%39===0){ctx.fillRect(x-4,y-.4,8,.8);ctx.fillRect(x-.4,y-4,.8,8)}
    }
  }
  g.drawImage(skyLayer,0,0,W,H)
}
function orbitPlanet(r){
  g.save();g.translate(cx,cy);g.rotate(-.36)
  g.shadowColor='#946aff';g.shadowBlur=35
  const sphere=g.createRadialGradient(-r*.4,-r*.62,0,0,0,r)
  ;['#ffbdfa','#ac61ff','#5523ae','#1c1058','#543bc0'].forEach((c,i)=>sphere.addColorStop([0,.31,.63,.93,1][i],c))
  g.fillStyle=sphere;g.beginPath();g.arc(0,0,r,0,7);g.fill()
  g.shadowBlur=0;g.save();g.clip()
  for(let i=-8;i<9;i++){
    g.strokeStyle=i%3?'#e8d6ff24':'#33177944';g.lineWidth=r*(i%2?.04:.1)
    g.beginPath();g.ellipse(0,r*(i*.12-.27),1.3*r,.32*r,0,0,Math.PI);g.stroke()
  }
  g.restore();g.shadowColor='#38cdff';g.shadowBlur=9
  for(let i=0;i<3;i++){
    g.strokeStyle=['#a1f5ff','#56bcff88','#baa5ff60'][i];g.lineWidth=r*.035
    g.beginPath();g.ellipse(0,0,r*(1.55+i*.14),r*(.34+i*.04),0,-.82,Math.PI+.82);g.stroke()
  }
  g.restore()
}
function orbitCrystal(x,y,s){
  g.save();g.translate(x,y);g.shadowColor=C.gem;g.shadowBlur=10
  g.fillStyle=C.gem;g.beginPath();g.moveTo(0,-s);g.lineTo(s*.74,0);g.lineTo(0,s);g.lineTo(-s*.74,0);g.closePath();g.fill()
  g.shadowBlur=0;g.strokeStyle='#fff9';g.lineWidth=1;g.stroke()
  g.fillStyle='#ffffffad';g.beginPath();g.moveTo(0,-s);g.lineTo(0,0);g.lineTo(-s*.74,0);g.fill()
  g.fillStyle='#121e6566';g.beginPath();g.moveTo(0,s);g.lineTo(0,0);g.lineTo(s*.74,0);g.fill()
  g.restore()
}
function orbitArc(){
  const now=performance.now()*.00034
  g.save()
  g.strokeStyle='#6baaff66';g.lineWidth=1.3;g.beginPath();g.arc(cx,cy,R,0,7);g.stroke()
  g.setLineDash([2,9]);g.strokeStyle='#a3dcff6b';g.beginPath();g.arc(cx,cy,R+8,0,7);g.stroke()
  g.setLineDash([])
  for(let j=0;j<3;j++){
    const a=now+j*Math.PI*2/3
    g.strokeStyle='#82dfff';g.shadowColor='#1bbdff';g.shadowBlur=10;g.lineWidth=2
    g.beginPath();g.arc(cx,cy,R,a,a+.48);g.stroke()
    if(mode==='menu')orbitCrystal(cx+Math.cos(a+.48)*R,cy+Math.sin(a+.48)*R,9)
  }
  g.restore()
}
