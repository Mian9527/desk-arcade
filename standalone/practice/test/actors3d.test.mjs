import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import { createActors } from '../showcase3d/actors.mjs'

const cast=[0,1,3,37,38,39,40,41,10]
const meshes=model=>{
  const list=[]
  model.traverse(v=>{if(v.isMesh)list.push(v)})
  return list
}

test('八位场上角色和增援鸡都有实体、脚底阵营环、出手点，重复入场复用网格',()=>{
  const factory=createActors(T)
  try{
    for(const id of cast){
      const root=factory.make(id,0)
      const other=factory.make(id,1)
      assert.ok(root.isGroup)
      const parts=meshes(root)
      assert.ok(parts.length>=6&&parts.length<=20,'分件数 '+id+' '+parts.length)
      const shared=meshes(factory.make(id,0))
      assert.ok(parts.every((v,i)=>v.geometry===shared[i].geometry&&v.material===shared[i].material))
      assert.ok(parts.every(v=>v.geometry.index&&v.geometry.hasAttribute('color')&&v.geometry.hasAttribute('normal')))
      assert.ok(parts.some(v=>v.castShadow))
      const size=new T.Box3().setFromObject(root,true)
      assert.ok(size.min.y>-.036&&size.min.y<.04,id+' 脚底 '+size.min.y)
      assert.ok(size.max.y>=(id===10?.44:1)&&size.max.y<=(id===10?.9:1.4),id+' 高度 '+size.max.y)
      assert.ok(size.max.x-size.min.x<1.33,id+' 宽度 '+(size.max.x-size.min.x))
      assert.ok(root.userData.muzzle?.isObject3D)
      assert.ok(root.getObjectByName('side-ring'))
      assert.notEqual(root.getObjectByName('side-ring').geometry,other.getObjectByName('side-ring').geometry)
    }
  }finally{factory.dispose()}
})

test('走路交替抬腿，近战挥击和投射有独立出手点，预备、受击和退场按进度可还原',()=>{
  const factory=createActors(T)
  const model=factory.make(0,0,{seed:2})
  try{
    const snap=state=>{
      model.userData.pose({time:3,...state})
      model.updateMatrixWorld(true)
      return ['muzzle','leg1','leg-1','neck','hips'].map(k=>model.getObjectByName(k).matrixWorld.toArray())
    }
    const idle=snap({})
    const walk=snap({walk:1})
    assert.notEqual(walk[1][6],walk[2][6])
    const close=snap({mode:'melee',attack:.59})
    const long=snap({mode:'ranged',attack:.59})
    assert.notDeepEqual(close[0],long[0])
    assert.notDeepEqual(snap({cast:.2})[0],close[0])
    assert.notDeepEqual(snap({hit:.44})[3],idle[3])
    assert.ok(snap({down:1})[3][13]<.15)
    assert.deepEqual(snap({}),idle)
    assert.deepEqual(model.position.toArray(),[0,0,0])
    assert.equal(model.rotation.y,0)
  }finally{factory.dispose()}
})

test('根节点交给场景，迈步相位独立于计时。双阵营在正面可辨相同角色，召唤鸡体型更小',()=>{
  const factory=createActors(T)
  try{
    const models=cast.map(id=>factory.make(id,0))
    const shapes=new Set()
    for(const model of models){
      const head=model.getObjectByName('sculpt')
      // 正面投影轮廓随角色而异，两个蛋系共享圆脸。
      const box=new T.Box3().setFromObject(head,true)
      shapes.add([box.min.x,box.max.x,box.max.y].map(v=>v.toFixed(2)).join('/'))
      assert.deepEqual(model.scale.toArray(),[1,1,1])
      model.userData.pose({time:1,walk:1,stride:.25})
      const a=model.getObjectByName('leg1').rotation.x
      model.userData.pose({time:1,walk:1,stride:.75})
      assert.ok(a*model.getObjectByName('leg1').rotation.x<0)
    }
    assert.ok(shapes.size>=8,'轮廓相同的头过多')
  }finally{factory.dispose()}
})
