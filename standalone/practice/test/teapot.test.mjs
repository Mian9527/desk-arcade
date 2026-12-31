import test from 'node:test'
import assert from 'node:assert/strict'
import {attackPreview} from '../attack-preview.mjs'
import {gesture,lidLift} from '../attack-art.mjs'

test('壶嘴喷气蓄压跳盖两次，前倾喷气后回弹，只命中一次且不击退',()=>{
  const lean=(q,r=0)=>gesture('teapot',q,r)[2]
  assert.ok(lean(.25)<0&&lean(.61)>0&&lean(1,.42)<0)
  assert.ok(Math.abs(lean(1,1))<1e-8)
  const frames=Array.from({length:101},(_,i)=>lidLift(i/100))
  assert.equal(frames.filter((v,i)=>v>0&&frames[i-1]===0).length,2)
  assert.ok(frames.slice(45).every(v=>v===0))
  const {before,after}=attackPreview(40)
  const [hit]=after.fight.fx
  assert.deepEqual(after.fight.fx.map(e=>e.type),['hit'])
  const victim=s=>s.fight.units.find(u=>u.uid===hit.target)
  assert.equal(victim(before).pos,victim(after).pos)
  assert.equal(victim(before).hp-victim(after).hp,hit.n)
})
