import {floorPaint} from '../surfaces.mjs'
import {boardAngle,unitSize} from './lens.mjs'

// 照片里的棋子高 3.2，场上模型高 1.24 格。放大场地而非改变人物比例。
export function createCourt(T,home=0){
  const group=new T.Group()
  group.scale.setScalar(unitSize)
  group.rotation.y=boardAngle
  function add(geo,mat,x,y,z){
    const m=new T.Mesh(geo,mat)
    m.position.set(x,y,z)
    group.add(m)
    return m
  }
  function body(w,d,h,r){
    const path=new T.Shape()
    const l=-w/2,t=-d/2,b=d/2,k=w/2
    path.moveTo(l+r,t)
    path.lineTo(k-r,t);path.quadraticCurveTo(k,t,k,t+r)
    path.lineTo(k,b-r);path.quadraticCurveTo(k,b,k-r,b)
    path.lineTo(l+r,b);path.quadraticCurveTo(l,b,l,b-r)
    path.lineTo(l,t+r);path.quadraticCurveTo(l,t,l+r,t)
    const shape=new T.ExtrudeGeometry(path,{depth:h,bevelSegments:3,steps:1,curveSegments:4,bevelSize:.016,bevelThickness:.016})
    return shape.rotateX(-Math.PI*.5)
  }
  const solid=color=>new T.MeshStandardMaterial({color,roughness:.62})
  const neon=color=>new T.MeshBasicMaterial({color,toneMapped:false})
  add(body(5.19,3.19,.125,.12),solid(0x252549),0,-.283,0)
  add(body(5.198,3.198,.02,.114),neon(0x6ce9ff),0,-.17,0)
  add(body(5.2,3.2,.08,.11),solid(0x28213d),0,-.15,0)
  const tile=body(.932,.932,.075,.038)
  const blue=solid(0x246791),red=solid(0xa13657),orange=solid(0xee8d32)
  for(let j=0;j<3;j++)for(let i=0;i<5;i++){
    const mat=i===4?red:i===3&&!j?orange:blue
    add(tile,mat,i-2,-.094,j-1)
  }
  const map=floorPaint([11,35])
  map.repeat.set(5/8,3/6)
  map.offset.set(0,2/6)
  const floor=add(new T.PlaneGeometry(5,3),new T.MeshStandardMaterial({map,color:0xbbbed6,alphaTest:.45,roughness:.8}),0,0,0)
  floor.rotation.x=-Math.PI*.5
  floor.receiveShadow=true
  const rim=add(new T.RingGeometry(.353,.387,96),neon(0x58ffe6),home,.008,0)
  rim.rotation.x=-Math.PI*.5
  const outer=add(new T.RingGeometry(.333,.404,96),solid(0x164559),home,.006,0)
  outer.rotation.x=-Math.PI*.5
  return group
}
