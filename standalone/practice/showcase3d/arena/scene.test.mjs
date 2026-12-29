import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../../release/public/office/three.js'
import {buildMatch} from '../match.mjs'
import {arenaView} from './scene.mjs'

test('球场四角和中线落在 8×6 棋格中心，镜头投影在桌面上与观战层使用同一单位',()=>{
  const view=arenaView(T)
  view.resize(1920,1080)
  assert.deepEqual(view.point(0).toArray(),[-3.5,0,-2.5])
  assert.deepEqual(view.point(47).toArray(),[3.5,0,2.5])
  assert.deepEqual(view.point(19).toArray(),[-.5,0,-.5])
  const grid=Array.from({length:48},(_,p)=>view.project(view.point(p)))
  for(const [i,pos] of grid.entries()){
    assert.ok(pos.visible)
    if(i%8!==0)assert.ok(pos.x>grid[i-1].x+125)
    if(i>=8)assert.ok(pos.y>grid[i-8].y+90)
  }
  const corner=grid[47]
  view.resize(2560,1440)
  const updated=view.project(view.point(47))
  assert.ok(Math.abs(updated.x-4*corner.x/3)<.01)
  assert.ok(Math.abs(updated.y-4*corner.y/3)<.01)
})

test('顶格立牌螺旋到最高点时头顶和篮筐避开转播栏，返场后无镜头漂移',()=>{
  const view=arenaView(T)
  view.resize(1920,1080)
  const corner=new T.Vector3(4.25,-.25,3.27)
  const before=view.project(corner)
  assert.ok(before.y<1000&&before.y>925)
  const token=new T.Group()
  token.userData.height=1.14
  const models=new Map([[1,token]])
  for(const pos of [6,11,46]){
    for(const altitude of [0,.3,.71,1.04,1.65,2.15]){
      token.position.copy(view.point(pos))
      token.position.y=altitude
      token.scale.setScalar(1.05)
      view.frame(models)
      const top=token.position.clone().add(new T.Vector3(0,1.2,-.22))
      assert.ok(view.project(top).y>=131)
      assert.ok(view.project(corner).y<1000)
      for(const s of [-1,1])assert.ok(view.project(new T.Vector3(s*5.07,1.4,.71)).visible)
    }
  }
  token.visible=false
  view.frame(models)
  assert.deepEqual(view.project(corner),before)
})

test('只请求片中出现的九张原稿，与原中分篮球手共用原文件，双方及增援不重复下载',async()=>{
  const {loadPrints}=await import('./pieces.mjs')
  const requested=[]
  class ImageAsset{
    decode(){requested.push(this.src);return Promise.resolve()}
  }
  const prints=await loadPrints(buildMatch(23),'https://local.invalid/showcase3d/arena/',ImageAsset)
  assert.equal(requested.length,9)
  assert.equal(prints.size,9)
  assert.equal(prints.get(0).src,'https://local.invalid/showcase3d/player/standee-print.png')
  assert.equal(prints.get(41).src,'https://local.invalid/showcase3d/arena/prints/u41.png')
  assert.equal(prints.get(10).src,'https://local.invalid/showcase3d/arena/prints/u10.png')
})

test('两侧球架位于边线外，48 个棋格的接触平面均为高度零，场馆不随人数重建',async()=>{
  const {createVenue}=await import('./venue.mjs')
  const group=createVenue(T,new T.Texture(),new T.Texture())
  group.updateMatrixWorld()
  for(let pos=0;pos<48;pos++){
    const v=new T.Vector3(pos%8-3.5,2,Math.floor(pos/8)-2.5)
    const ray=new T.Raycaster(v,new T.Vector3(0,-1,0)).intersectObject(group)
    assert.ok(Math.abs(ray[0].point.y)<.001)
  }
  const rims=[]
  group.traverse(node=>{if(node.name==='goal')rims.push(new T.Box3().setFromObject(node,true))})
  assert.equal(rims.length,2)
  assert.ok(rims[0].max.x< -4&&rims[1].min.x>4)
  assert.ok(rims.every(b=>b.min.y>1))
})

test('升空时投影留在地面并变淡，出局后不保留残余投影',async()=>{
  const {contactShadows}=await import('./scene.mjs')
  const token=new T.Group()
  token.userData.radius=.38
  token.position.set(2,0,-1)
  const models=new Map([[35,token]])
  const shade=contactShadows(T,models),m=new T.Matrix4()
  shade.update()
  assert.equal(shade.mesh.count,1)
  const first=shade.mesh.instanceColor.getX(0)
  token.position.y=1.2
  shade.update()
  shade.mesh.getMatrixAt(0,m)
  assert.ok(shade.mesh.instanceColor.getX(0)<first)
  assert.equal(m.elements[12],2)
  assert.ok(m.elements[13]>.001&&m.elements[13]<.01)
  assert.equal(m.elements[14],-1)
  token.visible=false
  shade.update()
  assert.equal(shade.mesh.count,0)
})

test('总装层支持桌面重设尺寸，整局退出释放复用资源，调用方添加的特效由其自行释放',async()=>{
  const {createArena}=await import('./scene.mjs')
  const ids=[0,1,3,10,37,38,39,40,41]
  const data=new Uint8Array(48*64*4).fill(255)
  const prints=new Map(ids.map(id=>[id,{width:48,height:64,data}]))
  const canvas={clientWidth:1920,clientHeight:1080}
  class Display{
    outputColorSpace=''
    setPixelRatio(){}
    setSize(w,h){this.size=[w,h]}
    render(){}
    dispose(){this.disposed=true}
  }
  const arena=await createArena({...T,WebGLRenderer:Display},{canvas,match:buildMatch(23),prints,venue:new T.Group()})
  assert.deepEqual(arena.renderer.size,[1920,1080])
  assert.equal(arena.models.size,28)
  canvas.clientWidth=2560
  canvas.clientHeight=1440
  arena.resize()
  arena.render({})
  assert.deepEqual(arena.renderer.size,[2560,1440])
  const foreign=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial())
  arena.scene.add(foreign)
  let ownCount=0,externalCount=0
  const shared=arena.models.get(9).getObjectByName('uv-print').material.map
  shared.addEventListener('dispose',()=>ownCount++)
  foreign.geometry.addEventListener('dispose',()=>externalCount++)
  arena.dispose()
  assert.equal(ownCount,1)
  assert.equal(externalCount,0)
  assert.equal(arena.renderer.disposed,true)
})

test('整场每一帧都能看清起跳和归位，影流喵横穿两端时镜头连续，倒拖与顺播构图相同',async()=>{
  const {createScore}=await import('./score.mjs')
  const {createMotion}=await import('./motion.mjs')
  const match=buildMatch(23),score=createScore(match)
  const view=arenaView(T,score)
  view.resize(1920,1080)
  const models=new Map()
  for(const u of match.frames.at(-1).after.units){
    const token=new T.Group()
    token.userData={height:u.id===10?.71:1.12,side:u.side,ball:[-.279,.318,-.032],
      radius:u.id===10?.245:.38,baseYaw:u.side?-.2:.2}
    models.set(u.uid,token)
  }
  const motion=createMotion(T,{...view,models})
  const v=new T.Vector3()
  const history=[]
  function shot(i){
    const ctx=score.at(i/60)
    motion.update(ctx)
    view.frame(models,ctx)
    for(const m of models.values())if(m.visible){
      const p=m.position
      v.set(p.x,p.y+m.userData.height*m.scale.y,p.z-.208*m.scale.z)
      const top=view.project(v)
      assert.ok(top.visible&&top.y>124,'头顶保留 '+top.y+' px')
      assert.ok(view.project(p).y<994)
    }
    return view.camera.fov
  }
  for(let i=0;i<=Math.ceil(score.duration*60);i++){
    const fov=shot(i)
    if(i)assert.ok(Math.abs(fov-history[i-1])<.093,'变焦过快 '+i/60)
    history.push(fov)
  }
  for(let i=history.length-1;i>=0;i-=23)assert.equal(shot(i),history[i])
})
