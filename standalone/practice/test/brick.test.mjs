import test from 'node:test'
import assert from 'node:assert/strict'
import {gesture} from '../attack-art.mjs'
import {attackPreview} from '../attack-preview.mjs'
import {step} from '../rules.mjs'

test('震地飞砖先举镐再压低，底座不平移，首领只普攻一次且可还原',()=>{
  const pose=q=>gesture('bulldozer',q,0)
  assert.ok(pose(.26)[2]<0 && pose(.42)[2]>0)
  for(const q of [.15,.3,.42,.65,1])assert.deepEqual(pose(q).slice(0,2),[0,0])
  assert.ok(gesture('bulldozer',1,1).every(n=>n===0))
  const {before,after}=attackPreview(51)
  const boss=after.fight.units.find(u=>u.boss===9)
  assert.equal(boss.id,42)
  assert.equal(after.fight.turns.filter(([id,k])=>id===boss.uid&&k==='attack').length,1)
  assert.equal(after.fight.fx.filter(e=>e.type==='hit'||e.type==='crit').length,1)
  assert.deepEqual(after,step(before,'tick'))
})
