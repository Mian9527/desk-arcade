import {unitSize,boardAngle} from '../lens.mjs'

export const poses={hero:[18,12],front:[0,3],edge:[76,10],back:[180,6],board:[-28,36],cast:[-28,36]}

export function boardSlots(T){
  const y=new T.Vector3(0,1,0)
  const spot=(x,z)=>new T.Vector3(x,0,z).multiplyScalar(unitSize).applyAxisAngle(y,boardAngle)
  return {unit:unitSize,from:spot(-1,0),to:spot(1,-1)}
}

// 镜头实际包围立牌和椭圆底座。起飞前把空中位置、落点一次性放进取景框，避免追拍时跳动。
function frame(T,board,shot){
  const points=[]
  const add=(x,y,z)=>points.push(new T.Vector3(x,y,z))
  for(const x of [-1.4,1.4])for(const y of [.155,3.24])for(const z of [-.075,.075])add(x,y,z)
  for(let i=0;i<32;i++)add(Math.cos(i*Math.PI/16)*1.19,-.05,Math.sin(i*Math.PI/16)*.91)
  if(!board)return points
  const {from,to,unit}=boardSlots(T)
  points.forEach(v=>v.add(from))
  if(shot)for(const x of [-1.36,1.36])points.push(from.clone().add(new T.Vector3(x,6.41,0)))
  points.push(to)
  const vertical=new T.Vector3(0,1,0)
  for(const x of [-2.65,2.65])for(const z of [-1.65,1.65]){
    points.push(new T.Vector3(x*unit,-.81,z*unit).applyAxisAngle(vertical,boardAngle))
    points.push(new T.Vector3(x*unit,0,z*unit).applyAxisAngle(vertical,boardAngle))
  }
  return points
}

const hull=new Map()
export function setupLens(T,camera,{width,height,yaw,pitch,top,bottom,board=false,shot=false,zoom=1}){
  const d=T.MathUtils.degToRad
  const center=new T.Vector3(0,board?0:1.6,0)
  const distance=board?37:11.8
  camera.position.setFromSphericalCoords(distance,Math.PI/2-d(pitch),d(yaw)).add(center)
  camera.lookAt(center)
  camera.updateMatrixWorld()
  const key=board?(shot?'cast':'board'):'display'
  if(!hull.has(key))hull.set(key,frame(T,board,shot))
  let high=0,low=0,span=board?0:1.53/distance
  const p=new T.Vector3()
  for(const point of hull.get(key)){
    p.copy(point).applyMatrix4(camera.matrixWorldInverse)
    span=Math.max(span,Math.abs(p.x/p.z))
    high=Math.max(high,-p.y/p.z)
    low=Math.max(low,p.y/p.z)
  }
  const open=Math.max(24,height-top-bottom)
  // 竖屏出招只收进双方和落点，不把面积让给左右侧无人站立的外格。
  const framing=shot&&width<height?Math.min(1.62,height/width):1
  const focus=zoom*Math.min(width*(board?.452:.474)*framing/span,open/(high+low))
  camera.aspect=width/height
  camera.fov=2*Math.atan(height/(2*focus))*180/Math.PI
  camera.updateProjectionMatrix()
  camera.projectionMatrix.elements[9]=(top-bottom+(high-low)*focus)/height
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}
