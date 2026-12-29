import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../../release/public/office/three.js'
import {createPlayer} from './model.mjs'

const player=createPlayer(T)
player.updateMatrixWorld(true)

// Use the actual indexed world-space surfaces. A fingertip centre outside a ball
// says nothing about its inner surface or the relation between two knuckles.
function triangles(roots,filter=()=>true){
  const faces=[]
  for(const root of roots)player.getObjectByName(root).traverse(m=>{
    if(!m.isMesh||!filter(m))return
    const {attributes:{position},index}=m.geometry
    const vertices=Array.from({length:position.count},(_,i)=>
      new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(m.matrixWorld))
    for(let i=0;i<index.count;i+=3){
      const a=vertices[index.getX(i)],b=vertices[index.getX(i+1)],c=vertices[index.getX(i+2)]
      const tri=new T.Triangle(a,b,c)
      tri.bounds=new T.Box3().setFromPoints([a,b,c])
      faces.push(tri)
    }
  })
  return faces
}
const gloves=triangles(['arms'],m=>m.material.color.getHex()===0xfff9e9)
const freeHand=gloves.filter(f=>f.a.x<0),grip=gloves.filter(f=>f.a.x>0)
const tmp=new T.Vector3(),ray=new T.Ray()
function pierces(edgeA,edgeB,tri){
  ray.origin.copy(edgeA)
  const len=ray.direction.subVectors(edgeB,edgeA).length()
  if(len<1e-9)return false
  ray.direction.divideScalar(len)
  if(!ray.intersectTriangle(tri.a,tri.b,tri.c,false,tmp))return false
  const d=tmp.distanceTo(edgeA)
  return d>1e-7&&d<len-1e-7
}
function intersects(a,b){
  return pierces(a.a,a.b,b)||pierces(a.b,a.c,b)||pierces(a.c,a.a,b)
      || pierces(b.a,b.b,a)||pierces(b.b,b.c,a)||pierces(b.c,b.a,a)
}
function crossings(faces){
  const sorted=faces.slice().sort((a,b)=>a.bounds.min.x-b.bounds.min.x)
  let count=0
  for(let i=0;i<sorted.length;i++){
    const a=sorted[i]
    for(let j=i+1;j<sorted.length;j++){
      const b=sorted[j]
      if(b.bounds.min.x>a.bounds.max.x)break
      if(!a.bounds.intersectsBox(b.bounds))continue
      if(a.a===b.a||a.a===b.b||a.a===b.c||a.b===b.a||a.b===b.b||a.b===b.c||
         a.c===b.a||a.c===b.b||a.c===b.c)continue
      if(intersects(a,b))count++
    }
  }
  return count
}

test('角色右手从腕口、掌心到五指之间没有三角面穿插',()=>{
  assert.ok(freeHand.length>0)
  assert.equal(crossings(freeHand),0)
})

function closed(faces){
  const points=new Map(),edges=new Map()
  function id(p){
    if(!points.has(p))points.set(p,points.size)
    return points.get(p)
  }
  for(const {a,b,c} of faces){
    const ids=[id(a),id(b),id(c)]
    for(let i=0;i<3;i++){
      const x=ids[i],y=ids[(i+1)%3],key=Math.min(x,y)*1e6+Math.max(x,y)
      const old=edges.get(key)??[0,0]
      old[0]+=1
      old[1]+=Math.sign(x-y)
      edges.set(key,old)
    }
  }
  let invalidEdges=0
  for(const [n,sum] of edges.values())if(n!==2||sum!==0)invalidEdges++
  return {invalidEdges,euler:points.size-edges.size+faces.length}
}
test('右手掌到拳面连续封闭，没有内部套壳和裂口',()=>{
  assert.deepEqual(closed(freeHand),{invalidEdges:0,euler:2})
})
test('托球掌心、拇指及其余手指整体不钻进球皮，不只测指尖中心',()=>{
  const ball=player.getObjectByName('basketball')
  const center=ball.getWorldPosition(new T.Vector3()),r=ball.geometry.parameters.radius
  let clearance=Infinity
  for(const tri of grip){
    const d=tri.closestPointToPoint(center,tmp).distanceTo(center)-r
    clearance=Math.min(clearance,d)
  }
  assert.ok(clearance>=0&&clearance<.002,'球面最小有符号间隙 '+clearance)
})
test('托球手所有指节、掌、指缝、腕口均在同一张闭合曲面上且无交叉',()=>{
  assert.ok(grip.length>0)
  assert.equal(crossings(grip),0)
  assert.deepEqual(closed(grip),{invalidEdges:0,euler:2})
})

test('右手与裤缝、衣摆和腰扣之间保持明显间隔',()=>{
  // A strict separating plane bounds the minimum distance of every pair of
  // points on the surfaces, including the interiors of all triangles.
  const n=new T.Vector3(-.8,0,.6)
  let palm=Infinity,outfit=-Infinity
  for(const {a,b,c} of freeHand)palm=Math.min(palm,n.dot(a),n.dot(b),n.dot(c))
  for(const {a,b,c} of triangles(['overalls','shirt']))outfit=Math.max(outfit,n.dot(a),n.dot(b),n.dot(c))
  assert.ok(palm-outfit>.055,'右手与服装最小间隙下界 '+(palm-outfit))
})
test('分开检验五根指腹和掌托，防止只一指接触或整只手套浮空',()=>{
  const ball=player.getObjectByName('basketball')
  const center=ball.getWorldPosition(new T.Vector3()),r=ball.geometry.parameters.radius
  const contacts=new Set()
  for(const tri of grip){
    const p=tri.closestPointToPoint(center,tmp).sub(center)
    if(p.length()-r>.0015)continue
    if(p.x<-.27)contacts.add('拇')
    else if(p.z>.28)contacts.add(p.x<-.09?'食':p.x<.015?'中':p.x<.118?'环':'小')
    else if(p.z<.10&&Math.abs(p.x)<.09)contacts.add('掌')
  }
  assert.deepEqual([...contacts].sort(),[...'拇食中环小掌'].sort())
})
