export function fitFigure(T,raw){
  const world=new T.Box3().setFromObject(raw,true)
  const size=3.2/(world.max.y-world.min.y)
  const group=new T.Group()
  group.scale.setScalar(size)
  group.position.y=-world.min.y*size
  group.add(raw)
  group.updateMatrixWorld(true)
  return group
}

export const views={
  front:[0,8],side:[90,8],back:[180,8],board:[-28,47]
}

export const details={face:[0,4],right:[-12,6],left:[15,1]}
const closeups={
  face:[-.025,2.32,.26,1.78],
  right:[-.606,.976,.36,.63],
  left:[1,1.1,.54,.73]
}

// 预留头发、持球手和鞋底的外廓。两个版本始终使用同一台镜头，转过中线也不改变身高比例。
const outline=[]
for(let i=0;i<32;i++){
  const a=i*Math.PI/16,x=Math.cos(a),z=Math.sin(a)
  outline.push([x*1.58,-.15,z*1.58],[x*.81,2.62,z*.8],[x*.78,2.22,z*.85],
    [x*.55,3.06,z*.55],[x*.24,3.2,z*.26],[x*1.47,1.4,z*1.47])
}
export const boardAngle=-.68
export const unitSize=3.2/1.24
const court=[]
for(const sx of [-1,1])for(const sz of [-1,1])for(const y of [-.49,.01]){
  const x=sx*unitSize*2.6,z=sz*unitSize*1.6
  const c=Math.cos(boardAngle),s=Math.sin(boardAngle)
  court.push([c*x+s*z,y,c*z-s*x])
}
export function arrangeCamera(T,camera,{width,height,yaw,pitch,board=false,part=null,zoom=1,clearance=0}){
  const d=T.MathUtils.degToRad
  const area=closeups[part]
  const center=area?new T.Vector3().fromArray(area):new T.Vector3(0,board?.35:1.57,0)
  camera.position.setFromSphericalCoords(board?15.7*unitSize:12,Math.PI/2-d(pitch),d(yaw)).add(center)
  camera.lookAt(center)
  camera.updateMatrixWorld()
  const p=new T.Vector3()
  let top=0,bottom=0,half=0
  for(const v of board?court:outline){
    p.fromArray(v).applyMatrix4(camera.matrixWorldInverse)
    half=Math.max(half,Math.abs(p.x/p.z))
    top=Math.max(top,-p.y/p.z)
    bottom=Math.max(bottom,p.y/p.z)
  }
  const tall=width<height
  const start=tall?78:width<455?64:Math.min(height*(board?.13:.042),board?180:55)
  const end=Math.max(clearance,tall?147:Math.min(Math.max(height*.129,74),145))
  const usable=Math.max(1,height-start-end)
  const span=board&&!tall?Math.min(.402*width,.662*height):width*(tall?.484:.423)
  const focal=(area?12*Math.min(width*.86,usable*.94)/area[3]:Math.min(span/half,usable/(top+bottom)))*zoom
  camera.aspect=width/height
  camera.fov=2*Math.atan(height/(2*focal))*180/Math.PI
  camera.updateProjectionMatrix()
  const offset=(start-end+(area?0:(top-bottom)*focal))/2
  camera.projectionMatrix.elements[9]=offset*2/height
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}
