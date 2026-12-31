import test from 'node:test'
import assert from 'node:assert/strict'
import {fistFrame} from '../counter-pass.mjs'

test('紫电双拳先收肘，左右拳依次前送，反向进攻和回拖都从当前帧复原',()=>{
  for(const side of [1,-1]){
    const at=t=>fistFrame(t,side)
    const idle=at(0),load=at(.13),left=at(.333),right=at(.6)
    assert.ok(load.hands[0].x>idle.hands[0].x&&load.hands[1].x<idle.hands[1].x)
    assert.ok(side*(left.hands[0].x-idle.hands[0].x)>.13)
    assert.ok(side*(right.hands[1].x-idle.hands[1].x)>.18)
    assert.ok(left.hands[0].y>right.hands[1].y)
    assert.deepEqual(at(1),idle)
    assert.deepEqual(at(.333),left)
  }
})
