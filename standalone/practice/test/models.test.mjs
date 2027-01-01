import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {createWeaponModels} from '../live/models.mjs'

test('两名练习生各自运球，手中与空中篮球同心且不会重复上传几何',()=>{
  const models=createWeaponModels(T)
  const ball={id:0,name:'篮球',shape:'basketball',shot:'basketball'}
  const left=models.get(ball), right=models.get(ball), airborne=models.get(ball,true)
  left.position.x=1
  assert.equal(right.position.x,0)
  assert.equal(left.geometry,right.geometry)
  assert.equal(left.geometry,airborne.geometry)
  const bounds=new T.Box3().setFromObject(airborne)
  assert.ok(bounds.getCenter(new T.Vector3()).length()<.015)
  assert.ok(bounds.max.x>.31&&bounds.max.x<.36)
  let released=0
  left.geometry.addEventListener('dispose',()=>released++)
  models.dispose()
  assert.equal(released,1)
})

test('每位队员、首领与援军具有独立立体轮廓，握点贴手，飞行物以中心回转',async()=>{
  const {weapons}=await import('../weapons.mjs')
  const models=createWeaponModels(T),shapes=new Set()
  assert.equal(weapons.length,58)
  for(const w of weapons){
    for(const shot of w.shot?[false,true]:[false]){
      const mesh=models.get(w,shot),g=mesh.geometry
      const label=w.name+' '+(shot?w.shot:'')
      const bounds=new T.Box3().setFromObject(mesh)
      const size=bounds.getSize(new T.Vector3())
      assert.ok(g.attributes.position.array.every(Number.isFinite),label)
      assert.ok(g.attributes.color.array.every(Number.isFinite),label)
      assert.ok(Math.min(size.x,size.y,size.z)>.025,label)
      assert.ok(Math.max(size.x,size.y,size.z)<1.55,label)
      assert.ok(g.index.count<15000,label)
      assert.ok(!Array.isArray(mesh.material)&&!mesh.children.length,label)
      if(shot){
        // 混音器的波柱以底部为缩放原点，随节拍向上伸长。
        const center=bounds.getCenter(new T.Vector3())
        if(w.shot==='pulse'){
          assert.ok(Math.abs(bounds.min.y)<.001&&Math.abs(size.y-.625)<.001,label)
          assert.ok(Math.hypot(center.x,center.z)<.001,label)
        }else assert.ok(center.length()<.15,label)
        assert.ok(Math.max(size.x,size.y,size.z)>.37,label)
        if(w.shot==='staffNote')assert.ok(size.x>size.y&&size.x>.66,label)
      }else{
        assert.ok(bounds.distanceToPoint(new T.Vector3())<.1,label)
        const signature=g.attributes.position.array.join(',')
        assert.ok(!shapes.has(signature),label)
        shapes.add(signature)
      }
    }
  }
  models.dispose()
})
