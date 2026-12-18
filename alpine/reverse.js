import {gameViewport} from './landscape.js'
import {Vector3} from './engine.js'

// Plot the rear bumper's path in car coordinates, using the steering law in drive().
export function reverseCamera(camera,car,overlay){
  const c=overlay.getContext('2d')
  const point=new Vector3()
  let active=false
  return function update(enabled,turn,speed,brake){
    if(active!==enabled){
      active=enabled
      overlay.hidden=!active
      document.body.classList.toggle('reverse',active)
    }
    if(!active)return
    camera.position.copy(car.localToWorld(point.set(0,1.05,2.48)))
    camera.quaternion.copy(car.quaternion)
    camera.rotateY(Math.PI)
    camera.rotateX(-.27)
    camera.fov=69
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const {width:w,height:h}=gameViewport(),ratio=Math.min(devicePixelRatio,1.5)
    if(overlay.width!==Math.round(w*ratio)||overlay.height!==Math.round(h*ratio)){
      overlay.width=Math.round(w*ratio)
      overlay.height=Math.round(h*ratio)
    }
    c.setTransform(ratio,0,0,ratio,0,0)
    c.clearRect(0,0,w,h)
    const k=-turn*(brake?1.6:1)*.29/(1+speed*.22+speed*speed*.011)
    function project(d,x){
      const angle=d*k,a=Math.sin(angle),b=Math.cos(angle)
      const dx=Math.abs(k)<1e-5?0:(1-b)/k
      const dz=Math.abs(k)<1e-5?d:a/k
      point.set(dx+x*b+2.48*a,.04,dz+2.48*b-x*a)
      point.applyMatrix4(car.matrixWorld).project(camera)
      return [(1-point.x)*w/2,(1-point.y)*h/2]
    }
    c.lineWidth=Math.max(2,h*.005)
    c.lineCap='round'
    c.shadowBlur=3
    c.shadowColor='#09121d'
    for(const [start,limit,color] of [[1,2,'#ff5340'],[2,4,'#ffd447'],[4,7,'#61f3af']]){
      // Stop the guidelines before a tight turn takes them behind the lens.
      const end=Math.min(limit,1.15/Math.abs(k))
      if(end<=start)break
      c.beginPath()
      c.strokeStyle=color
      for(const side of [-1,1]){
        c.moveTo(...project(start,side))
        for(let j=1;j<=16;j++)c.lineTo(...project(start+(end-start)*j/16,side))
        c.lineTo(...project(end,side*.73))
      }
      c.stroke()
    }
  }
}
