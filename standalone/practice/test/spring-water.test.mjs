import test from 'node:test'
import assert from 'node:assert/strict'
import {attackPreview} from '../attack-preview.mjs'
import {weapons} from '../weapons.mjs'
import {step} from '../rules.mjs'

test('温水送客从双掌推出水球，试招仍按实战只结算一次命中',()=>{
  const {before,after}=attackPreview(14)
  assert.deepEqual(after,step(before,'tick'))
  assert.deepEqual(after.fight.fx.map(e=>[e.type,e.n]),[['hit',32]])
  assert.match(weapons[14].desc,/双掌.*水球.*水花.*热气/)
})
