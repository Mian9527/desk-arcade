import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../../release/public/office/three.js'
import {buildMatch} from '../match.mjs'
import {createPlateFactory,deploy} from './pieces.mjs'

function art(){
  const width=96,height=120,data=new Uint8Array(width*height*4)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const head=(x-48)**2+(y-37)**2<35**2
    const body=y>55&&x>19&&x<77&&y<96
    const feet=y>=94&&((x>=21&&x<36&&y<113)||(x>=64&&x<86&&y<119))
    if(head||body||feet)data[(y*width+x)*4+3]=255
  }
  return {width,height,data}
}
const match=buildMatch(23)
const prints=new Map([0,1,3,10,37,38,39,40,41].map(id=>[id,art()]))
test('缩小前按墨迹覆盖率预乘，透明空白不染色，非方形印刷稿保留完整细节和连续缩放',()=>{
  const image=art(),source=image.data.slice()
  const model=createPlateFactory(T)({id:8,side:0},image)
  const {material}=model.getObjectByName('uv-print')
  const {map}=material
  assert.equal(map.image.width,image.width)
  assert.equal(map.image.height,image.height)
  assert.equal(map.premultiplyAlpha,true)
  assert.equal(map.generateMipmaps,true)
  assert.equal(map.minFilter,T.LinearMipmapLinearFilter)
  assert.equal(map.magFilter,T.LinearFilter)
  assert.ok(map.anisotropy>=4)
  assert.equal(material.alphaToCoverage,true)
  assert.equal(material.depthWrite,true)
  assert.deepEqual(image.data,source)
})

test('双方以镜像阵型登场，场外援军已备好但不提前亮相',()=>{
  const a=deploy(T,match,prints)
  assert.equal(a.size,match.frames.at(-1).after.units.length)
  assert.equal([...a.values()].filter(token=>token.visible).length,16)
  for(const u of match.initial.units){
    const model=a.get(u.uid)
    assert.equal(model.visible,true)
    assert.equal(model.position.x,u.pos%8-3.5)
    assert.equal(model.position.z,Math.floor(u.pos/8)-2.5)
    assert.equal(Math.sign(model.userData.baseYaw),u.side?-1:1)
    assert.equal(model.userData.radius,.38)
    assert.ok(model.userData.height>1&&model.userData.height<1.15)
  }
  const ball=a.get(9).userData.ball
  assert.equal(ball.length,3)
  assert.ok(ball[0]<-.22&&ball[1]>.28&&ball[1]<.39)
  assert.equal(a.get(1001).userData.radius,.245)
})

test('同图共享切割与印刷资源，板面沿头发和鞋底镂空，球衣正反两面都能看到',()=>{
  const models=deploy(T,match,prints)
  const pawn=models.get(9),rival=models.get(-1)
  pawn.position.set(0,0,0)
  pawn.rotation.set(0,0,0)
  pawn.updateMatrixWorld()
  const ink=pawn.getObjectByName('uv-print'),clear=pawn.getObjectByName('acrylic-cut')
  assert.equal(ink.material.side,T.DoubleSide)
  assert.equal(ink.material.map,rival.getObjectByName('uv-print').material.map)
  assert.equal(clear.geometry,rival.getObjectByName('acrylic-cut').geometry)
  assert.notEqual(ink.material.map,models.get(10).getObjectByName('uv-print').material.map)
  const hit=(x,y)=>new T.Raycaster(new T.Vector3(x,y,1),new T.Vector3(0,0,-1)).intersectObject(clear)
  assert.ok(hit(0,.86).length)
  assert.equal(hit(-.28,1.03).length,0)
  assert.equal(hit(0,.123).length,0)
  assert.ok(hit(-.21,.07).length)
  assert.ok(hit(.225,.07).length)
  const box=new T.Box3().setFromObject(clear,true)
  assert.ok(box.max.x-box.min.x<.96)
  assert.ok(Math.abs(box.max.y-pawn.userData.height)<.02)
  assert.ok(clear.geometry.attributes.position.count<11500)
})

test('立牌正反面都有圆润的双段倒角，透明层对准原稿避开五官，镜像不增加贴图和网格',()=>{
  const make=createPlateFactory(T),image=art()
  const model=make({id:4,side:0},image),other=make({id:4,side:1},image)
  const cut=model.getObjectByName('acrylic-cut'),print=model.getObjectByName('uv-print')
  const {position,uv}=cut.geometry.attributes
  const levels=new Set(),outline=new Map()
  const key=(p,i)=>p.getX(i)+','+p.getY(i)
  for(let i=0;i<position.count;i++){
    levels.add(position.getZ(i).toFixed(5))
    outline.set(key(position,i),i)
  }
  assert.ok([...levels].filter(x=>+x>0).length>=3)
  assert.ok([...levels].filter(x=>+x<0).length>=3)
  assert.equal(cut.material.uniforms.ink.value,print.material.map)
  assert.equal(cut.material,other.getObjectByName('acrylic-cut').material)
  assert.equal(cut.material.depthWrite,false)
  assert.equal(cut.material.forceSinglePass,true)
  assert.equal(model.children[0].children.length,3)
  const {position:face,uv:st}=print.geometry.attributes
  for(let i=0;i<face.count;i++){
    const j=outline.get(key(face,i))
    assert.ok(j!=null)
    assert.ok(Math.abs(uv.getX(j)-st.getX(i))<.00001)
    assert.ok(Math.abs(uv.getY(j)-st.getY(i))<.00001)
  }
})

test('两方有独立的冷暖底座，透明双插脚实际嵌入两道凹槽，旋转时不会超出一格',()=>{
  const models=deploy(T,match,prints),left=models.get(9),right=models.get(-1)
  const base=left.getObjectByName('court-base'),other=right.getObjectByName('court-base')
  assert.equal(base.geometry,other.geometry)
  assert.notEqual(base.material,other.material)
  left.position.set(0,0,0)
  left.rotation.y=0
  left.updateMatrixWorld()
  const box=new T.Box3().setFromObject(base,true)
  assert.ok(Math.abs(box.max.x-left.userData.radius)<.001)
  assert.ok(Math.abs(box.min.y)<.001)
  const down=x=>new T.Raycaster(new T.Vector3(x,1,0),new T.Vector3(0,-1,0)).intersectObject(base)
  assert.ok(down(0).length)
  assert.equal(down(-.18).length,0)
  assert.equal(down(.238).length,0)
})

test('底座刻槽和接触阴影跟随两脚各自的位置，左右镜像保留队色',()=>{
  const make=createPlateFactory(T),image=art()
  const home=make({id:5,side:0},image).getObjectByName('court-base')
  const away=make({id:5,side:1},image).getObjectByName('court-base')
  const left=home.material.uniforms.team.value,right=away.material.uniforms.team.value
  assert.ok(left.g>left.r&&left.b>left.r)
  assert.ok(right.r>right.g&&right.r>right.b)
  const {sockets,position}=home.geometry.attributes
  assert.equal(sockets?.count,position.count)
  const a=sockets.getX(0),b=sockets.getY(0)
  assert.ok(a<0&&b>0&&Math.abs(a+b)>.01)
  for(const x of [a,b]){
    const hit=(dx,dz)=>new T.Raycaster(new T.Vector3(x+dx,1,dz),new T.Vector3(0,-1,0))
      .intersectObject(home).length
    assert.equal(hit(0,0),0)
    assert.ok(hit(-.078,0)&&hit(.078,0))
    assert.ok(hit(0,-.05)&&hit(0,.05))
  }
})

test('鞋底和肩部有对角狭缝时保留完整外轮廓，切线不会断开或退化成内孔',()=>{
  for(const upper of [true,false]){
    const width=96,height=112,data=new Uint8Array(width*height*4)
    for(let y=8;y<=102;y++)for(let x=8;x<=87;x++){
      if(x>=28&&x<=68&&y>=28&&y<=77)continue
      if(x<=29&&(upper?y<=30:y>=75))continue
      data[(y*width+x)*4+3]=255
    }
    const units=[{uid:1,id:41,pos:0,side:0}]
    const game={initial:{units},frames:[{after:{units}}]}
    const token=deploy(T,game,new Map([[41,{width,height,data}]])).get(1)
    const ink=token.getObjectByName('uv-print').geometry
    ink.computeBoundingBox()
    const {min,max}=ink.boundingBox
    assert.ok(max.y-min.y>1&&max.x-min.x>.8)
    assert.ok(ink.index.count>0)
  }
})
