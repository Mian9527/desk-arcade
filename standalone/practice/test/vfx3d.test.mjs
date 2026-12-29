import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {createActors} from '../showcase3d/actors.mjs'
import {createChoreo} from '../showcase3d/choreo.mjs'
import {buildMatch} from '../showcase3d/match.mjs'
import {createVfx} from '../showcase3d/vfx.mjs'

const point=p=>new T.Vector3(p%8-3.5,0,Math.floor(p/8)-2.5)
function setUp(test,seed=23){
  const match=buildMatch(seed)
  const scene=new T.Scene(),factory=createActors(T)
  const models=new Map(match.frames.at(-1).after.units.map(u=>[u.uid,factory.make(u.id,u.side)]))
  const stage={scene,models,point}
  const choreo=createChoreo(T,stage),vfx=createVfx(T,stage)
  const sample=(beat,t,reduced=false)=>{
    const ctx={frame:match.frames[beat-1],match,index:beat-1,t,time:beat+t,reduced}
    choreo.update(ctx)
    vfx.update(ctx)
    return ctx
  }
  test.after(()=>{vfx.dispose();choreo.dispose();factory.dispose()})
  return {scene,models,sample,vfx,match}
}
function locations(scene,name){
  const result=[]
  scene.traverseVisible(mesh=>{
    if(mesh.name!==name)return
    const m=new T.Matrix4()
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m)
      result.push(new T.Vector3().setFromMatrixPosition(m))
    }
  })
  return result
}

test('制胜球从手里的道具离开，沿弧线飞向真实目标，命中后离场',t=>{
  const {scene,models,sample}=setUp(t)
  const {focus}=sample(18,0)
  const balls=()=>locations(scene,'basketball')
  assert.equal(balls().length,0)
  sample(18,focus.release)
  const hand=models.get(focus.uid).userData.muzzle.getWorldPosition(new T.Vector3())
  assert.ok(balls()[0].distanceTo(hand)<.001)
  sample(18,(focus.release+focus.impact)/2)
  assert.ok(balls()[0].y>1)
  sample(18,focus.impact-.001)
  const target=models.get(focus.target).position.clone()
  assert.ok(balls()[0].setY(0).distanceTo(target.setY(0))<.08)
  sample(18,focus.impact)
  assert.equal(balls().length,0)
})
