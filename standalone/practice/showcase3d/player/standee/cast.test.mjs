import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../../../release/public/office/three.js'
import {boardSlots,poses} from './lens.mjs'
import {createCast} from './cast.mjs'

function sample(){
  const scene=new T.Scene(),token=new T.Group(),slots=boardSlots(T)
  token.userData.ball=new T.Vector3(-.795,.936,.047)
  scene.add(token)
  const cast=createCast(T,{scene,token,...slots})
  const visible=name=>{
    let found
    scene.traverseVisible(o=>{if(o.name===name)found=o})
    return found
  }
  return {cast,scene,token,visible,...slots}
}

test('整块立牌在原格旋转升空，到顶后正面朝向镜头，定格再发招',()=>{
  const {cast,token,from}=sample()
  assert.equal(cast.duration,3)
  let spin=0,previous=token.quaternion.clone(),height=0
  for(let i=0;i<=45;i++){
    const phase=cast.update(i/100)
    assert.deepEqual(token.scale.toArray(),[1,1,1])
    assert.equal(token.position.x,from.x)
    assert.equal(token.position.z,from.z)
    assert.ok(token.position.y>=height&&token.position.y<=3)
    if(i<10)assert.equal(token.position.y,0)
    if(i>10&&i<45){
      assert.equal(phase,'旋转升空')
      spin+=previous.angleTo(token.quaternion)
    }
    height=token.position.y
    previous.copy(token.quaternion)
  }
  assert.ok(spin>Math.PI*3.5&&height>2.5)
  const front=new T.Vector3(0,0,1).applyAxisAngle(new T.Vector3(0,1,0),T.MathUtils.degToRad(poses.cast[0]))
  assert.ok(front.distanceTo(token.getWorldDirection(new T.Vector3()))<.001)
  assert.equal(cast.update(.53),'锁定')
  assert.equal(token.position.y,height)
  assert.ok(previous.angleTo(token.quaternion)<.001)
})

test('定格结束才从画面里的篮球放出金球，飞行中避开脸部，命中橙格就收起',()=>{
  const {cast,token,to,visible}=sample()
  const ball=()=>visible('basketball')
  for(const t of [0,.07,.235,.36,.45,.5399]){
    cast.update(t)
    assert.ok(!ball())
  }
  assert.equal(cast.update(.54),'出手')
  const origin=token.localToWorld(token.userData.ball.clone())
  const center=()=>ball().getWorldPosition(new T.Vector3())
  assert.ok(center().distanceTo(origin)<.001)
  const face=token.localToWorld(new T.Vector3(0,2.22,0))
  const view=new T.Vector3().setFromSphericalCoords(1,T.MathUtils.degToRad(90-poses.cast[1]),T.MathUtils.degToRad(poses.cast[0]))
  for(let i=540;i<760;i++){
    cast.update(i/1000)
    assert.ok(center().sub(face).projectOnPlane(view).length()>.86)
  }
  cast.update(.65)
  assert.ok(center().y>origin.y*.75)
  assert.ok(center().x>origin.x&&center().x<to.x)
  cast.update(.7599)
  assert.ok(center().setY(0).distanceTo(to)<.01)
  assert.ok(center().y>.2&&center().y<.45)
  assert.equal(cast.update(.76),'命中')
  assert.ok(!ball())
})

test('出手后随球落下，着地回弹后停在原格。中途退出和播放结束都清空特效',()=>{
  const {cast,scene,token,from}=sample()
  function atRest(){
    assert.deepEqual(token.position.toArray(),from.toArray())
    assert.deepEqual(token.rotation.toArray().slice(0,3),[0,0,0])
    assert.deepEqual(token.scale.toArray(),[1,1,1])
    scene.traverseVisible(o=>assert.ok(!o.isMesh&&!o.isSprite&&!o.isPoints,o.name))
  }
  for(const t of [.07,.26,.5,.64,.79,.87,.95]){
    cast.update(t)
    assert.deepEqual(token.scale.toArray(),[1,1,1])
    cast.reset()
    atRest()
  }
  cast.update(.69)
  const high=token.position.y
  assert.equal(cast.update(.85),'回落')
  assert.ok(token.position.y>0&&token.position.y<high)
  cast.update(.94)
  assert.ok(token.position.y<.05)
  cast.update(.965)
  assert.ok(token.position.y>0&&token.position.y<.1)
  cast.update(1)
  atRest()
})

test('原格留环、出手留尾、橙格命中扩散，倒拖或暂停不丢帧也不叠加',()=>{
  const {cast,visible,scene,from,to}=sample()
  function frame(t){
    const snapshot=[cast.update(t)]
    scene.updateMatrixWorld(true)
    scene.traverseVisible(o=>{
      snapshot.push([o.name,...o.matrixWorld.elements,o.material?.opacity])
      if(o.geometry?.attributes.position.usage===T.DynamicDrawUsage)
        snapshot.push(Array.from(o.geometry.attributes.position.array))
    })
    return snapshot
  }
  const launch=frame(.27)
  assert.ok(visible('launch-ring')?.getWorldPosition(new T.Vector3()).distanceTo(from)<.1)
  assert.ok(!visible('shot-trail')&&!visible('impact-ring'))
  const travel=frame(.65)
  assert.ok(visible('shot-trail')&&!visible('impact-ring'))
  const hit=frame(.79)
  const ring=visible('impact-ring')
  assert.ok(ring?.getWorldPosition(new T.Vector3()).distanceTo(to)<.1)
  const radius=ring.scale.x
  frame(.84)
  assert.ok(ring.scale.x>radius)
  assert.deepEqual(frame(.65),travel)
  assert.deepEqual(frame(.65),travel)
  assert.deepEqual(frame(.27),launch)
  assert.deepEqual(frame(.79),hit)
})

test('顶点只点亮丝印球，出手的能量球独立带光，命中立即离场',()=>{
  const {cast,visible,token}=sample()
  cast.update(.50)
  const origin=token.localToWorld(token.userData.ball.clone())
  assert.ok(visible('print-light')?.position.distanceTo(origin)<.001)
  assert.ok(!visible('shot-light'))
  cast.update(.65)
  assert.ok(visible('shot-light')?.position.distanceTo(visible('basketball').position)<.001)
  cast.update(.76)
  assert.ok(!visible('shot-light')&&!visible('print-light'))
})

test('丝印与飞球的光晕四边全透明，射线与圆弧有逐像素亮度，不能铺出黑色方块',()=>{
  const {cast,visible}=sample()
  for(const [time,name] of [[.52,'print-light'],[.65,'shot-light']]){
    cast.update(time)
    const material=visible(name).material
    assert.ok(material.transparent&&material.map?.image?.data)
    const {width:n,data}=material.map.image
    const alpha=(x,y)=>data[(y*n+x)*4+3]
    for(let q=0;q<n;q++){
      assert.equal(alpha(0,q)+alpha(q,0)+alpha(n-1,q)+alpha(q,n-1),0)
    }
    assert.ok(alpha(n/2,n/2)>220)
    assert.ok(alpha(n/2,n/8)>0&&alpha(n/2,n/8)<60)
    assert.ok(alpha(n/2,Math.round(n*.72))>150)
    assert.ok(material.opacity>.5)
  }
})

test('缩减动态仅在两个格子上显示静态光环，中途切换也不留旋转或投射物',()=>{
  const {cast,visible,token,from}=sample()
  for(const t of [.08,.25,.5,.62,.79,.95]){
    cast.update(.65)
    cast.update(t,true)
    assert.deepEqual(token.position.toArray(),from.toArray())
    assert.equal(token.rotation.y,0)
    assert.ok(!visible('basketball')&&!visible('shot-trail')&&!visible('shot-light'))
    assert.ok(visible(t<.54?'launch-ring':'impact-ring'))
  }
  cast.update(1,true)
  assert.ok(!visible('impact-ring')&&!visible('launch-ring'))
})
