import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'

import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
test('背带过载开盾后陪练击破，机甲只反击击破者一次',()=>{
  const {before,after}=sample(30)
  assert.deepEqual(step(before,'tick'),after)
  const mech=before.fight.units.find(u=>u.id===30&&!u.side)
  const fx=after.fight.fx
  const shieldAt=fx.findIndex(e=>e.type==='shield'&&e.source===mech.uid&&e.target===mech.uid)
  const hitAt=fx.findIndex(e=>(e.type==='hit'||e.type==='crit')&&e.target===mech.uid)
  const reflectAt=fx.findIndex(e=>e.type==='reflect')
  assert.ok(shieldAt>=0&&hitAt>=0&&reflectAt>=0)
  assert.ok(shieldAt<hitAt&&shieldAt<reflectAt)
  const reflects=fx.filter(e=>e.type==='reflect')
  assert.equal(reflects.length,1)
  assert.equal(reflects[0].source,mech.uid)
  assert.equal(reflects[0].target,fx[hitAt].source)
  const end=after.fight.units.find(u=>u.uid===mech.uid)
  assert.equal(end.shield,0)
  assert.equal(end.overload,false)
  assert.equal(fx[shieldAt].n,Math.round(mech.max*.35))
  assert.equal(reflects[0].overload,true)
  const score=createLiveScore(before,after)
  const shield=score.events[shieldAt],hit=score.events[hitAt],counter=score.events[reflectAt]
  assert.ok(shield.time<hit.time&&hit.time<counter.time)
  const state=t=>score.at(t).units
  assert.equal(state(shield.time).get(mech.uid).shield,shield.n)
  assert.equal(state(hit.time).get(mech.uid).shield,0)
  assert.equal(state(hit.time).get(counter.target).hp-state(counter.time).get(counter.target).hp,counter.n)
  assert.equal(state(shield.time).get(mech.uid).shield,shield.n)
  assert.equal(effectPlan(after.fight).overload.target,counter.target)
})

test('背带过载未破盾时普通反伤不出巨拳',()=>{
  const {before}=sample(30)
  const u=before.fight.units.find(u=>u.id===30)
  u.mods.thorns=50
  before.fight.units.find(v=>v.uid===-3).atk=45
  const {fight}=step(before,'tick')
  const end=fight.units.find(v=>v.uid===u.uid)
  assert.ok(end.shield>0&&end.overload)
  assert.ok(fight.fx.some(e=>e.type==='reflect'))
  assert.ok(!effectPlan(fight).overload)
})
