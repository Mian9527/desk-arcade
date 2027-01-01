import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'

/**
 * 判断单位是否仍在场。
 * @param {{hp:number}} unit 战斗单位，hp 为当前体力。
 * @returns {boolean} 体力大于 0 时返回 true，否则返回 false。
 * @throws {TypeError} unit 为空时抛出。
 */
function alive(unit){
  return unit.hp>0
}

/**
 * 取出指定阵营的存活单位。
 * @param {{units:Array<{side:number,hp:number}>}} fight 当前战斗局面。
 * @param {number} side 阵营，0 为己方，1 为敌方。取值范围为 0 或 1。
 * @returns {Array<object>} 该阵营仍存活的单位。
 * @throws {TypeError} fight 缺少 units 时抛出。
 */
function living(fight,side){
  return fight.units.filter(u=>u.side===side&&alive(u))
}

/**
 * 按单位编号读取当前体力。
 * @param {{units:Array<{uid:number,hp:number}>}} fight 当前战斗局面。
 * @returns {Map<number,number>} 单位编号到体力的对照表。
 * @throws {TypeError} fight 缺少 units 时抛出。
 */
function hpOf(fight){
  return new Map(fight.units.map(u=>[u.uid,u.hp]))
}

/**
 * 核验重辣加签释放当拍：全体存活敌人被点燃，没有即时伤害，己方不被误伤。
 * @returns {void} 无返回值。
 * @throws {AssertionError} 点燃范围、即时伤害或己方状态与预期不符时由断言抛出。
 */
test('重辣加签释放当拍点燃全体存活敌人，没有即时伤害且不误伤己方',()=>{
  const {before,after}=sample(39,'cue')
  assert.deepEqual(step(before,'cue'),after)
  const foes=living(before.fight,1)
  const allies=living(before.fight,0)
  assert.ok(foes.length)
  const startHp=hpOf(before.fight)
  for(const u of after.fight.units)assert.equal(u.hp,startHp.get(u.uid))
  const captain=allies.find(u=>u.captain)
  for(const u of foes){
    const now=after.fight.units.find(v=>v.uid===u.uid)
    assert.ok(now.burning)
    assert.equal(now.burning.from,captain.uid)
    assert.ok(now.burning.until>=after.fight.beat)
  }
  for(const u of allies){
    const now=after.fight.units.find(v=>v.uid===u.uid)
    assert.ok(!now.burning)
  }
  const grills=after.fight.fx.filter(e=>e.type==='grill')
  assert.deepEqual(new Set(grills.map(e=>e.target)),new Set(foes.map(u=>u.uid)))
  assert.ok(grills.every(e=>e.n===0))
  assert.ok(!after.fight.turns.some(([,type])=>type==='burn'))
})

/**
 * 核验重辣加签释放后连续三拍产生真实 burn，第四拍停止，且全程不误伤己方。
 * @returns {void} 无返回值。
 * @throws {AssertionError} burn 伤害、持续拍数或己方状态与预期不符时由断言抛出。
 */
test('重辣加签之后三拍产生真实burn，第四拍停止且不误伤己方',()=>{
  let state=sample(39,'cue').after
  const allyIds=new Set(living(state.fight,0).map(u=>u.uid))
  for(let i=0;i<3;i++){
    const foes=living(state.fight,1)
    const startHp=hpOf(state.fight)
    state=step(state,'tick')
    const burns=state.fight.turns.filter(([,type])=>type==='burn')
    assert.deepEqual(new Set(burns.map(([, ,uid])=>uid)),new Set(foes.map(u=>u.uid)))
    assert.ok(burns.every(([, ,uid])=>!allyIds.has(uid)))
    for(const u of foes){
      const hit=state.fight.fx.find(e=>e.type==='grill'&&e.target===u.uid)
      const now=state.fight.units.find(v=>v.uid===u.uid)
      assert.ok(hit&&hit.n>0)
      assert.ok(now.hp<=startHp.get(u.uid)-hit.n)
    }
    for(const uid of allyIds){
      assert.ok(!state.fight.fx.some(e=>e.type==='grill'&&e.target===uid))
      assert.ok(!state.fight.units.find(u=>u.uid===uid).burning)
    }
  }
  const fourth=step(state,'tick')
  assert.ok(!fourth.fight.turns.some(([,type])=>type==='burn'))
  for(const uid of allyIds){
    assert.ok(!fourth.fight.fx.some(e=>e.type==='grill'&&e.target===uid))
    assert.ok(!fourth.fight.units.find(u=>u.uid===uid).burning)
  }
})
