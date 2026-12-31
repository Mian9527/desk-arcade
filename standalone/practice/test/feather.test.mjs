import test from 'node:test'
import assert from 'node:assert/strict'
import {attackPreview} from '../attack-preview.mjs'
import {accent,gesture} from '../attack-art.mjs'
import {weapon,armId,weapons} from '../weapons.mjs'

test('飞羽突刺只属于分裂鸡，两排飞羽只结算一次',()=>{
  const {before,after}=attackPreview(armId.feather)
  const u=before.fight.units.find(v=>v.child)
  assert.deepEqual([u.id,u.summon,u.chick,u.atk,u.max,u.range],[10,true,true,13,48,1])
  assert.equal(weapon(u).shape,'feather')
  assert.equal(weapon({...u,child:false}).shape,'beak')
  assert.equal(weapon({id:10}).shape,'eggshell')
  const hits=after.fight.fx.filter(f=>f.source===u.uid&&f.n>0)
  assert.equal(hits.length,1)
  assert.equal(Math.abs(hits[0].to-u.pos),1)
})

test('飞羽突刺蹲身后腾空，收势回到原位，回拖结果一致',()=>{
  const pose=(q,r=0)=>gesture('feather',q,r)
  assert.ok(pose(.17)[4]>.9)
  const peak=pose(.65)
  assert.ok(peak[1]>.2)
  assert.ok(pose(1,1).every(x=>Math.abs(x)<1e-8))
  assert.deepEqual(pose(.65),peak)
})

test('飞羽突刺双翼各三羽，闪避不炸羽',()=>{
  function draw(q,r,miss=false){
    const angles=[]
    const c=new Proxy({globalAlpha:1,rotate:a=>angles.push(a)},{get:(o,k)=>o[k]??(()=>{})})
    accent(c,weapons[armId.feather],{x:0,y:0},{x:120,y:12},q,r,100,miss)
    assert.ok(angles.every(Number.isFinite))
    return angles
  }
  assert.equal(draw(.77,0).length,6)
  assert.equal(draw(1,.23).length,9)
  assert.equal(draw(1,.23,true).length,0)
  assert.equal(draw(1,1).length,0)
})
