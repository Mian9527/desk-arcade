import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../../release/public/office/three.js'
import { createPlayer } from './model.mjs'

test('独立试装台仅显示一只完整中分篮球手，站立稳定并能转至背面',()=>{
  const player=createPlayer(T)
  player.updateMatrixWorld()
  const bounds=new T.Box3().setFromObject(player,true)
  assert.ok(bounds.min.y>=-.001&&bounds.min.y<=.005,'鞋底在地面上')
  assert.ok(bounds.max.y>2.94&&bounds.max.y<3.36,'头发在取景框内')
  assert.ok(bounds.max.x<1.55&&bounds.min.x> -1.20,'不剪掉持球手')
  const pivot=new T.Vector3(0,1.52,0)
  let meshes=0
  player.traverse(node=>{
    if(!node.isMesh)return
    meshes++
    for(const attr of Object.values(node.geometry.attributes)){
      assert.ok(attr.array.every(Number.isFinite),node.name+' 不存在无效顶点')
    }
    const box=new T.Box3().setFromObject(node,true)
    assert.ok(box.distanceToPoint(pivot)<2.1)
  })
  assert.ok(meshes>5)
  const shoes=['left-sneaker','right-sneaker'].map(name=>player.getObjectByName(name))
  assert.ok(shoes.every(Boolean))
  for(const shoe of shoes){
    const box=new T.Box3().setFromObject(shoe,true)
    assert.ok(Math.abs(box.min.y)<.005)
  }
})

test('篮球有实体曲面与皮革材质，四指沿下半球接触',()=>{
  const player=createPlayer(T)
  player.updateMatrixWorld()
  const ball=player.getObjectByName('basketball')
  assert.ok(ball?.isMesh)
  const center=ball.getWorldPosition(new T.Vector3())
  assert.ok(center.x>.75&&center.y>1)
  assert.ok(ball.material.map?.isDataTexture)
  const paint=ball.material.map.image.data
  for(let i=0;i<paint.length;i+=4){
    if(paint[i]<paint[i+1])assert.fail('皮革亮部颜色超界')
  }
  const radius=ball.geometry.parameters.radius
  for(let finger=0;finger<4;finger++){
    const tip=player.getObjectByName('grip-'+finger)
    const pos=tip.getWorldPosition(new T.Vector3())
    const distance=pos.distanceTo(center)-radius
    assert.ok(distance>.02&&distance<.052,'指尖贴球 '+distance)
    assert.ok(pos.y<center.y)
  }
})
