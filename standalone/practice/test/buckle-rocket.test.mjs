import test from 'node:test'
import assert from 'node:assert/strict'
import {bucklePose} from '../attack-art.mjs'

test('机甲冲拳先蓄力，命中伸拳，回弹后仰，收招归位且倒序重采一致',()=>{
  const pose=bucklePose
  const wind=pose(.5,0)
  assert.ok(wind.load>.85)
  assert.equal(wind.reach,0)
  assert.equal(pose(1,0).reach,1)
  assert.equal(pose(1,.14).reach,1)
  assert.ok(pose(1,.82).recoil>.5)
  const rest=pose(1,1)
  assert.equal(rest.reach,0)
  assert.equal(rest.recoil,0)
  const frames=[[.5,0],[1,0],[1,.14],[1,.82],[1,1]]
  const poses=frames.map(([q,r])=>pose(q,r))
  assert.deepEqual(frames.reverse().map(([q,r])=>pose(q,r)),poses.reverse())
})
