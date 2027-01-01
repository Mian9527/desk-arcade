import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'
import {cheerPose,cheerScene,pearHit,pearTime} from '../pear-burst.mjs'

test('还有谁两次捶胸，声浪生效时解晕，治疗光柱只画给实际回血的人',()=>{
  const {before,after}=sample(41,'cue')
  const score=createLiveScore(before,after),a=score.beats[0].actions[0]
  assert.equal(score.beats[0].frame.cheerPreview,true)
  const stunned=a.pearCheer.find(v=>v.stunned)
  assert.ok(score.at(a.impact-.001).units.get(stunned.uid).stun)
  assert.equal(score.at(a.impact).units.get(stunned.uid).stun,0)
  assert.equal(pearTime(a,a.impact),pearHit)
  assert.ok(cheerPose(.15).thump>.99&&cheerPose(.36).thump>.99)
  assert.equal(cheerPose(.255).thump,0)
  const team=a.pearCheer.map(v=>({...v,x:v.uid*100,y:0,h:100}))
  function frame(t){
    const beams=[]
    let x
    const c=new Proxy({globalAlpha:1,translate(u){x=u},createLinearGradient(){
      beams.push(x);return {addColorStop(){}}
    }},{get:(o,k)=>o[k]??(()=>{})})
    cheerScene(c,null,()=>({x:0,y:0}),team,100,t)
    return beams
  }
  const healed=after.fight.fx.filter(e=>e.type==='heal').map(e=>100*e.target)
  assert.deepEqual(frame(.5),[])
  assert.deepEqual(frame(.8),healed)
  assert.deepEqual(frame(1),[])
  assert.deepEqual(frame(.8),healed)
})

/** 奥梨给的队长编号，与试招 sample 入参一致。取值范围为图鉴约定的整数 41。 */
const PEAR_ID=41
/** 「还有谁！」低于半血时回复的最大体力比例。取值范围为规则约定的 0.3。 */
const HEAL_RATIO=.3
/** 「还有谁！」给存活友方写入的加速拍数偏移。取值范围为规则约定的正数 2。 */
const HASTE_OFFSET=2
/** 第二案例写入的眩晕拍数。取值范围为大于 0 的整数。 */
const STUN_BEATS=2

/**
 * 判断单位是否仍在场。
 * @param {{hp:number}|null|undefined} unit 战斗单位，hp 为当前体力。
 * @returns {boolean} 体力大于 0 时返回 true，否则返回 false。
 */
function alive(unit){
  return !!unit&&unit.hp>0
}

/**
 * 取出指定阵营的存活单位。
 * @param {Array<{side:number,hp:number}>} units 战斗单位列表。
 * @param {number} side 阵营，0 为己方，1 为敌方。取值范围为 0 或 1。
 * @returns {Array<object>} 该阵营仍存活的单位。
 * @throws {TypeError} units 不是数组时抛出。
 */
function living(units,side){
  return units.filter(u=>u.side===side&&alive(u))
}

/**
 * 读取「还有谁！」试招局面，不使用初始血量或站位假设。
 * @returns {{before:object,after:object}} 试招开场与预结算。
 * @throws {Error} 试招缺少战斗局面或存活友方时抛出。
 */
function cueTake(){
  const take=sample(PEAR_ID,'cue')
  if(!take?.before?.fight?.units||!take?.after?.fight?.units)throw Error('还有谁试招缺少战斗局面')
  if(!living(take.before.fight.units,0).length)throw Error('还有谁试招缺少存活友方')
  return take
}

/**
 * 判断出手前体力是否低于一半。
 * @param {{hp:number,max:number}} unit 出手前单位，hp 与 max 均为体力点数。
 * @returns {boolean} 当前体力严格低于一半时返回 true。
 */
function belowHalf(unit){
  return unit.hp*2<unit.max
}

/**
 * 按规则计算「还有谁！」的实际回复量。
 * @param {{hp:number,max:number}} unit 出手前单位。
 * @returns {number} 实际回复点数，范围为 0 到当前体力缺口。
 */
function healAmount(unit){
  if(!belowHalf(unit))return 0
  return Math.min(unit.max-unit.hp,Math.round(unit.max*HEAL_RATIO))
}

/**
 * 把单位最大体力调整为至少为下限的偶数，便于设置恰半血。
 * @param {{max:number,hp:number}} unit 待调整单位。
 * @param {number} floor 最大体力下限。取值范围为大于等于 2 的偶数。
 * @returns {void} 无返回值。
 * @throws {RangeError} floor 不是大于等于 2 的偶数时抛出。
 */
function ensureEvenMax(unit,floor){
  if(!Number.isInteger(floor)||floor<2||floor%2)throw RangeError('偶数最大体力下限无效')
  if(unit.max<floor)unit.max=floor
  if(unit.max%2)unit.max+=1
  if(unit.hp>unit.max)unit.hp=unit.max
}

/**
 * 核验「还有谁！」结算：存活友方解晕加速并收到 cheer，低于半血才回复，敌人不受伤。
 * @param {object} before 出手前局面。
 * @param {object} after 出手后局面。
 * @returns {void} 无返回值。
 * @throws {AssertionError} 回放结果、解控、加速、事件、回复或敌方体力与规则不符时由断言抛出。
 * @throws {Error} 局面缺少单位列表时抛出。
 */
function assertCheerResult(before,after){
  if(!before?.fight?.units||!after?.fight?.units)throw Error('还有谁缺少战斗单位')
  const friends=living(before.fight.units,0)
  const haste=before.fight.beat+HASTE_OFFSET
  assert.equal(after.fight.beat,before.fight.beat)
  assert.ok(friends.length)
  for(const unit of friends){
    const ended=after.fight.units.find(u=>u.uid===unit.uid)
    assert.ok(ended)
    assert.equal(ended.stun,0)
    assert.equal(ended.haste,haste)
    assert.equal(ended.hp,unit.hp+healAmount(unit))
    const cheer=after.fight.fx.find(e=>e.type==='cheer'&&e.target===unit.uid)
    assert.ok(cheer)
    assert.equal(cheer.n,0)
  }
  const cheers=after.fight.fx.filter(e=>e.type==='cheer')
  assert.equal(cheers.length,friends.length)
  assert.deepEqual(new Set(cheers.map(e=>e.target)),new Set(friends.map(u=>u.uid)))
  const heals=after.fight.fx.filter(e=>e.type==='heal')
  assert.deepEqual(new Set(heals.map(e=>e.target)),new Set(friends.filter(belowHalf).map(u=>u.uid)))
  for(const event of heals){
    const start=friends.find(u=>u.uid===event.target)
    assert.ok(start)
    assert.equal(event.n,healAmount(start))
  }
  for(const unit of before.fight.units.filter(u=>u.side)){
    const ended=after.fight.units.find(u=>u.uid===unit.uid)
    assert.ok(ended)
    assert.equal(ended.hp,unit.hp)
  }
}

/**
 * 核验「还有谁！」试招与 step 回放一致，并按出手前体力核对解控、加速、cheer 与半血回复。
 * @returns {void} 无返回值。
 * @throws {AssertionError} 回放结果或结算规则与预期不符时由断言抛出。
 * @throws {Error} 试招缺少战斗局面时抛出。
 */
test('还有谁试招回放一致，存活友方解晕加速并按半血回复，敌人不受伤',()=>{
  const {before,after}=cueTake()
  assert.deepEqual(step(before,'cue'),after)
  assert.deepEqual(step(structuredClone(before),'cue'),after)
  assertCheerResult(before,after)
})

/**
 * 核验改成偶数最大体力的恰半血、低于半血并眩晕后重算：恰半血不回血，低于半血回复，眩晕清零。
 * @returns {void} 无返回值。
 * @throws {AssertionError} 半血边界、回复量、解控或回放结果与规则不符时由断言抛出。
 * @throws {Error} 试招缺少两名存活友方时抛出。
 */
test('还有谁改成偶数半血、低于半血并眩晕后重算',()=>{
  const before=structuredClone(cueTake().before)
  const friends=living(before.fight.units,0)
  if(friends.length<2)throw Error('还有谁试招缺少两名存活友方')
  const half=friends[0]
  const hurt=friends[1]
  ensureEvenMax(half,2)
  half.hp=half.max/2
  ensureEvenMax(hurt,4)
  hurt.hp=Math.max(1,hurt.max/2-1)
  assert.equal(half.max%2,0)
  assert.equal(half.hp*2,half.max)
  assert.ok(hurt.hp>=1&&hurt.hp*2<hurt.max)
  for(const unit of friends)unit.stun=STUN_BEATS
  const after=step(before,'cue')
  assert.deepEqual(step(structuredClone(before),'cue'),after)
  assert.equal(after.fight.units.find(u=>u.uid===half.uid).hp,half.hp)
  assert.equal(after.fight.units.find(u=>u.uid===hurt.uid).hp,hurt.hp+healAmount(hurt))
  assert.ok(!after.fight.fx.some(e=>e.type==='heal'&&e.target===half.uid))
  assert.ok(after.fight.fx.some(e=>e.type==='heal'&&e.target===hurt.uid))
  assertCheerResult(before,after)
})
