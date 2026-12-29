import * as T from './three.js'

const radians=T.MathUtils.degToRad
const clamp=T.MathUtils.clamp
const poses=[]
for(const sx of [-1,1])for(const sz of [-1,1]){
  poses.push(new T.Vector3(sx*4.42,-.53,sz*3.46),new T.Vector3(sx*3.94,1.35,sz*2.81))
  poses.push(new T.Vector3(sx*4.76,1.8,sz*.75),new T.Vector3(sx*2.24,1.51,-4.25))
}

// 用球场四角、篮架和计分牌计算投影边界，手机竖屏和旋转时仍保留两侧底线。
export function createCamera(canvas,onChange){
  const camera=new T.PerspectiveCamera(32,1,.3,60)
  const aim=new T.Vector3()
  const origin={yaw:.052,pitch:radians(48)}
  let yaw=origin.yaw,pitch=origin.pitch
  let w=0,h=0,pointer=null
  function frame(width=w,height=h){
    w=width;h=height
    const length=15.7
    camera.position.setFromSphericalCoords(length,Math.PI/2-pitch,yaw)
    camera.lookAt(0,0,0)
    camera.updateMatrixWorld()
    let left=0,right=0,up=0,down=0
    for(const p of poses){
      aim.copy(p).applyMatrix4(camera.matrixWorldInverse)
      left=Math.max(left,aim.x/aim.z)
      right=Math.max(right,-aim.x/aim.z)
      up=Math.max(up,-aim.y/aim.z)
      down=Math.max(down,aim.y/aim.z)
    }
    const portrait=h>w
    const reserve=portrait?.22:.113
    const upper=portrait?.1:.027
    const usable=(1-reserve-upper)*h
    const lengthPx=Math.min(w*(portrait?.99:.95)/(left+right),usable/(up+down))
    camera.fov=2*Math.atan(h/(2*lengthPx))*180/Math.PI
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    const dx=lengthPx*(left-right)*.5
    const dy=(upper-reserve)*h*.5+lengthPx*(up-down)*.5
    camera.projectionMatrix.elements[8]=-2*dx/w
    camera.projectionMatrix.elements[9]=2*dy/h
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }
  function direct(horizontal,vertical){
    yaw=clamp(horizontal,-.41,.41)
    pitch=clamp(vertical,radians(38),radians(61))
    frame()
    onChange()
  }
  canvas.addEventListener('pointerdown',e=>{
    if(pointer||e.button!==0||!e.isPrimary)return
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch}
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove',e=>{
    if(pointer?.id!==e.pointerId)return
    direct(pointer.yaw+(pointer.x-e.clientX)/Math.min(760,w*.87),
      pointer.pitch+(e.clientY-pointer.y)/Math.min(1000,h*1.3))
  })
  canvas.addEventListener('lostpointercapture',()=>{pointer=null})
  return {
    camera,frame,
    rotate(degrees){if(Number.isFinite(degrees))direct(yaw+radians(degrees),pitch)},
    reset(){direct(origin.yaw,origin.pitch)}
  }
}
