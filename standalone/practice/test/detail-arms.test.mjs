import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {createWeaponModels} from '../live/models.mjs'
import {weapons} from '../weapons.mjs'

function front(mesh,x,y){
  return new T.Raycaster(new T.Vector3(x,y,2),new T.Vector3(0,0,-1)).intersectObject(mesh)[0]
}

test('全图鉴的武器和飞行物都带有单位表面法线，共用同一份材质并只释放一次',t=>{
  const models=createWeaponModels(T)
  const {material}=models.get(weapons[0])
  let disposed=0
  material.addEventListener('dispose',()=>disposed++)
  t.after(()=>{
    models.dispose()
    assert.equal(disposed,1)
  })
  const vector=new T.Vector3()
  for(const w of weapons){
    for(const airborne of w.shot?[false,true]:[false]){
      const mesh=models.get(w,airborne)
      const {normal,position}=mesh.geometry.attributes
      assert.equal(mesh.material,material,mesh.name)
      assert.equal(normal?.count,position.count,mesh.name)
      for(let i=0;i<normal.count;i++){
        const length=vector.fromBufferAttribute(normal,i).length()
        assert.ok(Math.abs(length-1)<.001,mesh.name+' '+i)
      }
    }
  }
})

test('外接电瓶保留完整的长边，外壳靠边时逐渐收圆，闪电面板凸出壳体',t=>{
  const models=createWeaponModels(T)
  t.after(()=>models.dispose())
  const pack=models.get(weapons.find(w=>w.shape==='battery'))
  const side=front(pack,.79,.16),edge=front(pack,.79,.235)
  assert.ok(side.point.z-edge.point.z>.009)
  assert.ok(edge.normal.y>.3&&edge.normal.z>.1)
  assert.ok(front(pack,.44,0).point.z>side.point.z+.024)
  for(const y of [-.13,.13])assert.ok(front(pack,.9,y).point.z>.11)
})

test('篮球和街球的球缝沿皮面向外弯曲，手中和空中都没有突出的金属环',t=>{
  const models=createWeaponModels(T)
  t.after(()=>models.dispose())
  for(const [id,flying] of [[0,false],[0,true],[24,true]]){
    const ball=models.get(weapons[id],flying)
    if(id===24){
      const rookie=models.get(weapons[0],true)
      assert.equal(ball.material,rookie.material)
      for(const name of ['gloss','color'])assert.deepEqual(ball.geometry.attributes[name].array,rookie.geometry.attributes[name].array)
      assert.ok(Math.abs(new T.Box3().setFromObject(ball).max.x-.272)<.01)
    }
    const r=new T.Box3().setFromObject(ball).max.x
    const seam=(x,y)=>{
      const hit=front(ball,x*r,y*r)
      const red=ball.geometry.attributes.color.getX(hit.face.a)
      return red<.2
    }
    assert.ok(seam(0,.31))
    assert.ok(seam(.49,.24))
    assert.ok(seam(-.58,.46))
    assert.ok(!seam(.31,.34))
    assert.ok(!seam(-.49,.48))
    assert.ok(front(ball,.22*r,.29*r).point.length()>.97*r)
  }
})

test('金边音叉两臂中空、叉端有突出金箍，敌我翻转后叉口和音符仍然清楚',t=>{
  const models=createWeaponModels(T)
  t.after(()=>models.dispose())
  const w=weapons.find(w=>w.shape==='tuningFork')
  const fork=models.get(w),note=models.get(w,true)
  for(const x of [-1,1]){
    for(const mesh of [fork,note]){
      mesh.scale.x=x
      mesh.updateMatrixWorld()
    }
    assert.equal(front(fork,.83*x,0),undefined)
    for(const y of [-.185,.185]){
      const collar=front(fork,.87*x,y)
      assert.ok(collar.point.z>.084)
      assert.ok(collar.point.z>front(fork,.7*x,y).point.z+.01)
    }
    assert.ok(front(note,.106*x,.21)&&front(note,-.05*x,-.145))
    assert.equal(front(note,-.28*x,.07),undefined)
    assert.ok(front(note,-.28*x,.13))
  }
})

test('街头篮圈的网绳围住一周，中心能透球，拳套正面有凸出的护腕',t=>{
  const models=createWeaponModels(T)
  t.after(()=>models.dispose())
  const hoop=models.get(weapons[24])
  const down=new T.Raycaster(new T.Vector3(.67,1,0),new T.Vector3(0,-1,0))
  assert.equal(down.intersectObject(hoop).length,0)
  const behind=new T.Raycaster(new T.Vector3(.67,-.21,-1),new T.Vector3(0,0,1))
  assert.ok(behind.intersectObject(hoop)[0]?.point.z<-.1)
  const glove=models.get(weapons[25])
  assert.ok(front(glove,.08,0).point.z>.2)
})
