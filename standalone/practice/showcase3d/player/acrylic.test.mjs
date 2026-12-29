import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../../release/public/office/three.js'
import {createAcrylic} from './acrylic.mjs'

// Two feet, open space between the legs, a ball touching the left margin
// and a single stray pixel outside the figure.
function proof(){
  const width=200,height=240,data=new Uint8Array(width*height*4)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const head=(x-100)**2+(y-68)**2<68**2
    const body=y>=96&&y<184&&x>=45&&x<148
    const feet=y>=168&&((x>=40&&x<88)||(x>=130&&x<190))
    const ball=(x-35)**2+(y-165)**2<=35**2
    if(head||body||feet||ball||(!x&&!y))data[(y*width+x)*4+3]=255
  }
  const player=createAcrylic(T,{width,height,data})
  player.updateMatrixWorld()
  return player
}

function through(object,x,y){
  return new T.Raycaster(new T.Vector3(x,y,1),new T.Vector3(0,0,-1)).intersectObject(object)
}

test('异形切割保留篮球与发梢的透明包边，放开头顶两角和两脚间的负形',()=>{
  const plate=proof().getObjectByName('acrylic-cut')
  const bounds=new T.Box3().setFromObject(plate,true)
  assert.ok(bounds.max.y>3.16&&bounds.max.y<3.23)
  assert.ok(bounds.max.z-bounds.min.z>.075&&bounds.max.z-bounds.min.z<.115)
  assert.ok(through(plate,-1.15,1.11).length)
  assert.ok(through(plate,0,3.14).length)
  assert.equal(through(plate,-1.05,3).length,0)
  assert.equal(through(plate,.15,.38).length,0)
})

test('双鞋插脚分别嵌入两处贯通的狭槽，底座落在旋转原点',()=>{
  const stand=proof(),cut=stand.getObjectByName('acrylic-cut')
  const base=stand.getObjectByName('crystal-base')
  const down=x=>new T.Raycaster(new T.Vector3(x,1,0),new T.Vector3(0,-1,0)).intersectObject(base)
  assert.ok(down(0).length)
  for(const shoe of [-.445,.775]){
    assert.equal(down(shoe).length,0)
    assert.ok(through(cut,shoe,.086).length)
    assert.ok(through(cut,shoe,.161).length)
  }
  const box=new T.Box3().setFromObject(stand,true)
  assert.ok(Math.abs(box.min.y)<.001)
  assert.ok(box.max.z>.7&&box.min.z<-.7)
})

test('同一张全分辨率原稿双面衬印，保证正反面同色并随棋子转换出球点',()=>{
  const stand=proof(),print=stand.getObjectByName('uv-print')
  assert.equal(print.material.map.image.width,200)
  assert.equal(print.material.map.image.height,240)
  assert.equal(print.material.map.colorSpace,T.SRGBColorSpace)
  assert.equal(print.material.toneMapped,false)
  assert.equal(print.material.side,T.DoubleSide)
  assert.ok(print.material.alphaTest>.1)
  assert.ok(stand.userData.ball.isVector3)
  assert.ok(stand.userData.ball.x<-.6&&stand.userData.ball.y<1.05)
  stand.rotation.y=Math.PI
  stand.updateMatrixWorld()
  assert.ok(stand.localToWorld(stand.userData.ball.clone()).x>.6)
})

test('印刷层之外的透明板面与抛光切边独立，不遮挡背面或争写深度',()=>{
  const stand=proof()
  for(const name of ['acrylic-cut','crystal-base']){
    const mesh=stand.getObjectByName(name)
    assert.equal(mesh.material.length,2)
    const [surface,edge]=mesh.material
    assert.notEqual(surface,edge)
    for(const mat of [surface,edge]){
      assert.equal(mat.transparent,true)
      assert.equal(mat.depthWrite,false)
      assert.equal(mat.side,T.DoubleSide)
    }
    assert.ok(mesh.geometry.groups.every(g=>g.count>0))
  }
  stand.traverse(node=>{
    if(node.isMesh)for(const attr of Object.values(node.geometry.attributes))
      assert.ok(attr.array.every(Number.isFinite),node.name)
  })
})

test('篮球场丝印嵌入透明底座，正面保留暖色球纹和冷色分区',()=>{
  const inlay=proof().getObjectByName('court-inlay')
  const {position,color}=inlay.geometry.attributes
  assert.equal(position.count,color.count)
  const box=new T.Box3().setFromObject(inlay,true)
  assert.ok(box.min.y>.034&&box.max.y<.155)
  let orange=false,cool=false
  for(let i=0;i<color.count;i++){
    orange||=color.getX(i)>.9&&color.getZ(i)<.18
    cool||=color.getZ(i)>.84&&color.getX(i)<.45
  }
  assert.ok(orange&&cool)
})

test('镜头旋转时底盘外壁高光连续，透明内层与蓝色衬片不共面',()=>{
  const stand=proof(),base=stand.getObjectByName('crystal-base')
  const upper=new T.Box3().setFromObject(base,true)
  const lower=new T.Box3().setFromObject(stand.getObjectByName('crystal-foot'),true)
  assert.ok(upper.min.y-lower.max.y>.001)
  const {position:p,normal:n}=base.geometry.attributes
  const seen=new Map()
  for(let i=0;i<p.count;i++){
    if(p.getZ(i)<.81||Math.abs(n.getY(i))>.001)continue
    const key=[p.getX(i),p.getY(i),p.getZ(i)].join(',')
    const here=new T.Vector3().fromBufferAttribute(n,i)
    if(seen.has(key))assert.ok(here.distanceTo(seen.get(key))<1e-4,'相邻切面反光应连续')
    seen.set(key,here)
  }
  assert.ok(seen.size>12)
})
