import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'

/**
 * 核验金牌场记绝招「重拍一条」：同一拍重算结果一致，目标只受到一次 clock 伤害，
 * 攻击力最高的其他非小鸡队友按实际增量充至 100 点能量，且不产生眩晕和额外出手。
 * @returns {void} 无返回值。
 * @throws {AssertionError} 试招、重算或直播计分与预期不符时由断言抛出。
 */
test('金牌场记重拍一条同一拍重算一致，目标只受一次clock伤害，最高攻非小鸡队友按增量充至100，无眩晕无额外出手',()=>{
  const {before,after}=sample(32)
  assert.deepEqual(step(before,'tick'),after)
  const units=before.fight.units
  const caster=units.find(u=>u.id===32&&!u.side)
  const mates=units.filter(u=>!u.side&&u.uid!==caster.uid&&!u.chick&&u.hp>0)
  const gift=[...mates].sort((a,b)=>b.atk-a.atk)[0]
  const score=createLiveScore(before,after)
  const a=score.beats[0].actions.find(v=>v.type==='cast')
  const clocks=a.fx.filter(e=>e.type==='clock')
  const energy=a.fx.find(e=>e.type==='energy')
  assert.equal(a.moveId,32)
  assert.equal(clocks.length,1)
  assert.equal(clocks[0].target,a.target)
  assert.equal(energy.target,gift.uid)
  assert.equal(energy.n,100-gift.mp)
  assert.ok(energy.n>0)
  const hitAt=a.at[a.fx.findIndex(e=>e.type==='clock')]
  const chargeAt=a.at[a.fx.findIndex(e=>e.type==='energy')]
  const hp=t=>score.at(t).units.get(clocks[0].target).hp
  const mp=t=>score.at(t).units.get(gift.uid).mp
  assert.equal(hp(hitAt-.001)-hp(hitAt),clocks[0].n)
  assert.equal(hp(a.finish),hp(hitAt))
  assert.equal(mp(chargeAt-.001),gift.mp)
  assert.equal(mp(chargeAt),100)
  assert.equal(mp(chargeAt)-mp(chargeAt-.001),energy.n)
  assert.equal(after.fight.units.find(u=>u.uid===gift.uid).mp,100)
  for(const mate of mates)if(mate.uid!==gift.uid)
    assert.equal(after.fight.units.find(u=>u.uid===mate.uid).mp,mate.mp)
  assert.ok(!after.fight.fx.some(e=>e.type==='stun'))
  assert.ok(after.fight.units.every(u=>!u.stun))
  assert.ok(!score.events.some(e=>e.type==='stun'))
  assert.deepEqual(after.fight.turns.filter(([,type])=>type==='cast'||type==='attack'),
    [[caster.uid,'cast',a.fx[0].target]])
  assert.equal(score.beats[0].actions.filter(v=>v.type==='cast'||v.type==='attack').length,1)
})
