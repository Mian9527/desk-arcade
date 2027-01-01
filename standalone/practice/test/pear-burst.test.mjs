import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {pearHit,pearRush,pearTime} from '../pear-burst.mjs'

/** 奥梨给的角色编号，与图鉴及试招 sample 入参一致。取值范围为文档约定的整数 41。 */
const PEAR_ID=41
/** 「干就完了」自盾占已损失体力的比例。取值范围为规则约定的 0.35。 */
const SHIELD_RATIO=.35
/** 碰拳曲线的采样段数，用于统计两次从静止到发力的起跳。取值范围为大于 42 的正整数。 */
const CLAP_SAMPLES=100

/**
 * 在战斗单位列表中查找己方奥梨给。
 * @param {Array<{id:number,side:number,uid:number,hp:number,max:number,shield:number}>} units 当前战斗单位，side 为 0 表示己方。
 * @returns {{id:number,side:number,uid:number,hp:number,max:number,shield:number}} 己方奥梨给单位。
 * @throws {Error} 列表中没有己方奥梨给时抛出。
 */
function pearUnit(units){
  const unit=units.find(u=>u.id===PEAR_ID&&!u.side)
  if(!unit)throw Error('试招缺少奥梨给')
  return unit
}

/**
 * 读取指定编号单位的当前体力。
 * @param {{units:Array<{uid:number,hp:number}>}} fight 战斗局面。
 * @param {number} uid 单位编号。
 * @returns {number} 该单位当前体力。
 * @throws {Error} 找不到该单位时抛出。
 */
function hpOf(fight,uid){
  const unit=fight.units.find(u=>u.uid===uid)
  if(!unit)throw Error('找不到目标单位')
  return unit.hp
}

/**
 * 统计曲线从 0 再次升起的次数，用于核验碰拳段数。
 * @param {number[]} frames 按时间顺序采样的非负曲线值。
 * @returns {number} 从静止进入发力的次数，范围为非负整数。
 * @throws {TypeError} frames 不是数组时抛出。
 */
function riseCount(frames){
  return frames.filter((value,index)=>value>0&&frames[index-1]===0).length
}

/**
 * 核验梨形结算记录保持单次伤害，且自盾与真实护盾增量一致。
 * @param {{hit?:{n:number,target:number,source:number},shield?:{n:number,source:number,target:number}}} pear pearCast 的结算摘要。
 * @param {{uid:number}} caster 出招前的奥梨给。
 * @param {{fight:{units:Array<{uid:number,hp:number,shield:number}>,fx:Array<{type:string,source:number,target:number,n:number}>}}} before 出招前局面。
 * @param {{fight:{units:Array<{uid:number,hp:number,shield:number}>,fx:Array<{type:string,source:number,target:number,n:number}>}}} after 出招后局面。
 * @returns {void} 无返回值。
 * @throws {AssertionError} 伤害次数、扣血量或自盾增量与记录不符时由断言抛出。
 * @throws {Error} pear 缺少命中或自盾记录时抛出。
 */
function assertPearStrike(pear,caster,before,after){
  if(!pear?.hit)throw Error('干就完了缺少命中记录')
  if(!pear.shield)throw Error('干就完了缺少自盾记录')
  const bursts=after.fight.fx.filter(e=>e.type==='burst'&&e.source===caster.uid)
  const wounds=after.fight.fx.filter(e=>e.source===caster.uid&&e.n>0&&!['heal','shield','energy'].includes(e.type))
  const shields=after.fight.fx.filter(e=>e.type==='shield'&&e.source===caster.uid)
  const start=pearUnit(before.fight.units)
  const end=after.fight.units.find(u=>u.uid===caster.uid)
  const missing=start.max-start.hp
  assert.equal(bursts.length,1)
  assert.equal(wounds.length,1)
  assert.equal(wounds[0],bursts[0])
  assert.equal(pear.hit,bursts[0])
  assert.equal(pear.hit.n,bursts[0].n)
  assert.ok(pear.hit.n>0)
  assert.equal(hpOf(before.fight,pear.hit.target)-hpOf(after.fight,pear.hit.target),pear.hit.n)
  assert.equal(shields.length,1)
  assert.equal(pear.shield,shields[0])
  assert.equal(pear.shield.source,caster.uid)
  assert.equal(pear.shield.target,caster.uid)
  assert.equal(pear.shield.n,Math.round(SHIELD_RATIO*missing))
  assert.equal(end.shield-start.shield,pear.shield.n)
}

/**
 * 核验干就完了试招只结算一次伤害，直播分镜和特效计划都引用真实自盾。
 * @returns {void} 无返回值。
 * @throws {AssertionError} 重算结果、单次伤害、自盾或回看扣血与记录不符时由断言抛出。
 */
test('干就完了试招重算后只打一次，直播和特效计划都记下真实自盾',()=>{
  const {before,after}=sample(PEAR_ID)
  assert.deepEqual(step(before,'tick'),after)
  const caster=pearUnit(before.fight.units)
  assert.ok(caster.hp<caster.max)
  const score=createLiveScore(before,after)
  const action=score.beats[0].actions[0]
  const plan=effectPlan(after.fight)
  assert.equal(action.type,'cast')
  assert.equal(action.fx[0].moveId,PEAR_ID)
  assertPearStrike(action.pear,caster,before,after)
  assertPearStrike(plan.main.pear,caster,before,after)
  assert.equal(action.pear.hit.n,plan.main.pear.hit.n)
  assert.equal(action.pear.shield.n,plan.main.pear.shield.n)
  const hp=time=>score.at(time).units.get(action.pear.hit.target).hp
  const shield=time=>score.at(time).units.get(caster.uid).shield
  assert.equal(hp(action.impact-.001)-hp(action.impact),action.pear.hit.n)
  assert.equal(shield(action.impact)-shield(action.impact-.001),action.pear.shield.n)
  assert.equal(hp(action.finish),hpOf(after.fight,action.pear.hit.target))
})

/**
 * 核验把奥梨给改成满血后重算不再加盾，但仍只结算一次伤害。
 * @returns {void} 无返回值。
 * @throws {AssertionError} 满血仍出现自盾、伤害次数变化或分镜仍带盾记录时由断言抛出。
 */
test('干就完了改成满血后重算不加盾，直播和特效计划都不留自盾',()=>{
  const take=structuredClone(sample(PEAR_ID))
  const caster=pearUnit(take.before.fight.units)
  caster.hp=caster.max
  const after=step(take.before,'tick')
  const start=pearUnit(take.before.fight.units)
  const end=after.fight.units.find(u=>u.uid===caster.uid)
  const bursts=after.fight.fx.filter(e=>e.type==='burst'&&e.source===caster.uid)
  const shields=after.fight.fx.filter(e=>e.type==='shield'&&e.source===caster.uid)
  assert.equal(start.hp,start.max)
  assert.equal(bursts.length,1)
  assert.ok(bursts[0].n>0)
  assert.equal(hpOf(take.before.fight,bursts[0].target)-hpOf(after.fight,bursts[0].target),bursts[0].n)
  assert.equal(shields.length,0)
  assert.equal(end.shield,start.shield)
  const score=createLiveScore(take.before,after)
  const action=score.beats[0].actions[0]
  const plan=effectPlan(after.fight)
  assert.equal(action.pear.hit.n,bursts[0].n)
  assert.equal(action.pear.shield,undefined)
  assert.equal(action.pear.power,0)
  assert.equal(plan.main.pear.hit.n,bursts[0].n)
  assert.equal(plan.main.pear.shield,undefined)
  assert.equal(plan.main.pear.power,0)
})

/**
 * 核验 pearRush 两次碰拳、pearTime 在命中时刻落到 pearHit，以及收势姿态可重复计算。
 * @returns {void} 无返回值。
 * @throws {AssertionError} 碰拳次数、命中时点或收势复算结果不符时由断言抛出。
 */
test('干就完了碰拳两次，命中时点对齐直拳，收势可重复回到原姿态',()=>{
  const {before,after}=sample(PEAR_ID)
  const action=createLiveScore(before,after).beats[0].actions[0]
  const claps=Array.from({length:CLAP_SAMPLES+1},(_,i)=>pearRush(i/CLAP_SAMPLES).clap)
  assert.equal(riseCount(claps),2)
  assert.ok(pearRush(.15).clap>pearRush(.06).clap)
  assert.ok(pearRush(.15).clap>pearRush(.24).clap)
  assert.ok(pearRush(.33).clap>pearRush(.24).clap)
  assert.ok(pearRush(.33).clap>pearRush(.42).clap)
  assert.equal(pearTime(action,action.start),0)
  assert.equal(pearTime(action,action.impact),pearHit)
  assert.equal(pearTime(action,action.finish),1)
  assert.ok(pearRush(pearTime(action,action.impact)).punch>0)
  const rest=pearRush(1)
  assert.equal(rest.clap,0)
  assert.equal(rest.punch,0)
  assert.equal(rest.drive,0)
  assert.equal(rest.guard,0)
  assert.equal(rest.load,0)
  assert.deepEqual(pearRush(1),rest)
  assert.deepEqual(pearRush(pearTime(action,action.finish)),rest)
  assert.deepEqual(pearRush(pearTime(action,action.finish)),pearRush(pearTime(action,action.finish)))
})
