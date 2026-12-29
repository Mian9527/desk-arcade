import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../../../release/public/office/three.js'
import {assets} from '../../server.cjs'
import {warmCourtAfterPaint} from './room.mjs'

test('首图绘制后才准备棋盘纹理和材质，不切场、不绘制额外帧',async()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),court=new T.Group()
  const map=new T.Texture()
  court.add(new T.Mesh(undefined,new T.MeshStandardMaterial({map})),new T.Mesh())
  court.visible=false
  scene.add(court)
  const next=[],maps=[],compiled=[]
  const renderer={
    initTexture(texture){maps.push(texture)},
    compileAsync(...args){compiled.push(args)}
  }
  warmCourtAfterPaint(renderer,scene,camera,court,fn=>next.push(fn))
  assert.equal(next.length,1)
  assert.equal(maps.length+compiled.length,0)
  await next.shift()()
  assert.equal(next.length,0)
  assert.equal(court.visible,false)
  assert.deepEqual(maps,[map])
  assert.deepEqual(compiled,[[court,camera,scene]])
})

test('首图后立即进入棋盘时，已交给实景渲染的资源不再额外预热',()=>{
  const court=new T.Group(),next=[]
  court.visible=false
  warmCourtAfterPaint({},null,null,court,fn=>next.push(fn))
  court.visible=true
  next.shift()()
})

test('立牌有专门的展示页，旧模型入口和新台面独立',()=>{
  const files=assets()
  const page=files.get('/showcase3d/player/standee/index.html')?.toString()
  assert.ok(page,'立牌首页')
  const choices=[...page.matchAll(/data-angle="(.*?)"/g)].map(m=>m[1])
  assert.deepEqual(choices,['hero','front','edge','back','board'])
  assert.match(page,/试放技能/)
  assert.match(page,/完整动作/)
  assert.match(page,/aria-label="试放完整动作"/)
  assert.match(page,/type="range"/)
  assert.match(page,/standee-print\.png/)
  assert.doesNotMatch(page,/原版|新版|右手|左手/)
  assert.ok(files.has('/showcase3d/player/index.html'))
  assert.ok(!files.has('/showcase3d/player/standee/display.test.mjs'))
})
