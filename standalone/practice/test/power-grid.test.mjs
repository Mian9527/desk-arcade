import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'

/** 错峰用电每位对手最多被抽走的能量。取值范围为规则约定的正数。 */
const DRAIN_CAP=60
/** 错峰用电平分抽能后给每位接收者额外补充的能量。取值范围为规则约定的正数。 */
const EXTRA_SHARE=20
/** 能量上限。取值范围为规则约定的正数。 */
const ENERGY_CAP=100

/**
 * 判断单位是否仍在场。
 * @param {{hp:number}} unit 战斗单位，hp 为当前体力。
 * @returns {boolean} 体力大于 0 时返回 true。
 */
function alive(unit){
  return unit.hp>0
}

/**
 * 按单位编号建立体力与能量快照。
 * @param {Array<{uid:number,hp:number,mp:number}>} units 战斗单位列表。
 * @returns {Map<number,{hp:number,mp:number}>} 以 uid 为键的快照。
 */
function snapshot(units){
  return new Map(units.map(u=>[u.uid,{hp:u.hp,mp:u.mp}]))
}

/**
 * 取出错峰用电的存活接收者。正式队员优先，没有正式队员时改用全部存活友方。
 * @param {Array<{side:number,hp:number,summon?:boolean}>} units 战斗单位列表。
 * @returns {Array<object>} 存活的我方接收者。
 */
function receiversOf(units){
  const team=units.filter(u=>!u.side&&alive(u))
  const players=team.filter(u=>!u.summon)
  return players.length?players:team
}

/**
 * 取出当前存活的敌方单位。
 * @param {Array<{side:number,hp:number}>} units 战斗单位列表。
 * @returns {Array<object>} 存活对手。
 */
function foesOf(units){
  return units.filter(u=>u.side&&alive(u))
}

/**
 * 读取电瓶侠救场「错峰用电」试招的开场局面。
 * @returns {{before:object,after:object}} 试招开场与结算。
 * @throws {Error} 试招缺少战斗局面或存活双方时抛出。
 */
function cueTake(){
  const {before,after}=sample(38,'cue')
  if(!before?.fight?.units||!after?.fight?.units)throw Error('错峰用电试招缺少战斗局面')
  if(!foesOf(before.fight.units).length||!receiversOf(before.fight.units).length)
    throw Error('错峰用电试招缺少存活双方')
  return {before,after}
}

/**
 * 按错峰用电规则计算抽能总量与每人应得增量。
 * @param {Array<{side:number,hp:number,mp:number,summon?:boolean}>} units 出手前单位列表。
 * @returns {{pool:number,add:number,receivers:Array<object>,foes:Array<object>}} 抽能池、每人增量及双方名单。
 * @throws {Error} 没有存活接收者时抛出。
 */
function sharePlan(units){
  const foes=foesOf(units)
  const receivers=receiversOf(units)
  if(!receivers.length)throw Error('错峰用电没有可接收能量的友方')
  const pool=foes.reduce((n,u)=>n+Math.min(DRAIN_CAP,u.mp),0)
  return {pool,add:EXTRA_SHARE+Math.floor(pool/receivers.length),receivers,foes}
}

/**
 * 用事件记录重放能量变化，核对日志能否还原出手后的余额。
 * @param {Array<{uid:number,mp:number}>} units 出手前单位列表。
 * @param {Array<{type:string,target:number,n:number,mana?:Array<[number,number]>}>} fx 本拍战斗记录。
 * @returns {Map<number,number>} 重放后的能量余额。
 */
function replayMana(units,fx){
  const mp=new Map(units.map(u=>[u.uid,u.mp]))
  for(const event of fx){
    if(event.mana)for(const [uid,value] of event.mana)mp.set(uid,value)
    if(event.type==='energy')mp.set(event.target,(mp.get(event.target)??0)+event.n)
  }
  return mp
}

/**
 * 按规则核对本拍抽能、平分、补能、封顶与体力不变。
 * @param {object} before 出手前局面。
 * @param {object} after 出手后局面。
 * @returns {void} 无返回值。
 * @throws {AssertionError} 结算与规则或记录不符时由断言抛出。
 */
function assertCueResult(before,after){
  const start=snapshot(before.fight.units)
  const {add,receivers,foes}=sharePlan(before.fight.units)
  const receiverIds=new Set(receivers.map(u=>u.uid))
  for(const unit of after.fight.units){
    const prior=start.get(unit.uid)
    assert.equal(unit.hp,prior.hp)
    if(unit.side&&alive(unit)){
      const lost=prior.mp-unit.mp
      assert.ok(lost>=0&&lost<=DRAIN_CAP)
      assert.equal(lost,Math.min(DRAIN_CAP,prior.mp))
      assert.equal(unit.mp,Math.max(0,prior.mp-DRAIN_CAP))
    }else if(receiverIds.has(unit.uid)){
      assert.equal(unit.mp,Math.min(ENERGY_CAP,prior.mp+add))
    }else{
      assert.equal(unit.mp,prior.mp)
    }
  }
  const replayed=replayMana(before.fight.units,after.fight.fx)
  for(const unit of after.fight.units)assert.equal(replayed.get(unit.uid),unit.mp)
  for(const foe of foes){
    const bolt=after.fight.fx.find(e=>e.type==='bolt'&&e.mana?.some(([uid])=>uid===foe.uid))
    assert.ok(bolt)
    assert.equal(bolt.mana.find(([uid])=>uid===foe.uid)[1],after.fight.units.find(u=>u.uid===foe.uid).mp)
  }
  const gifts=after.fight.fx.filter(e=>e.type==='energy')
  assert.deepEqual(new Set(gifts.map(e=>e.target)),receiverIds)
  for(const gift of gifts){
    const prior=start.get(gift.target)
    const ended=after.fight.units.find(u=>u.uid===gift.target)
    assert.equal(gift.n,ended.mp-prior.mp)
  }
}

/**
 * 错峰用电试招按真实记录复现，全场不损体力。
 * @returns {void} 无返回值。
 * @throws {AssertionError} 试招、重算或日志还原与预期不符时由断言抛出。
 */
test('错峰用电按真实记录复现且不损体力',()=>{
  const {before,after}=cueTake()
  assert.equal(before.leader,38)
  assert.equal(before.phase,'battle')
  assert.deepEqual(step(before,'cue'),after)
  assert.deepEqual(step(structuredClone(before),'cue'),after)
  assertCueResult(before,after)
})

/**
 * 错峰用电对每位对手最多抽走 60 点能量，不足则抽到 0。
 * @returns {void} 无返回值。
 * @throws {AssertionError} 抽能上限、体力或记录还原不符时由断言抛出。
 */
test('错峰用电敌方每人最多扣60',()=>{
  const before=structuredClone(cueTake().before)
  const foes=foesOf(before.fight.units)
  const stocks=[100,61,40,0]
  foes.forEach((unit,index)=>{unit.mp=stocks[index%stocks.length]})
  const after=step(before,'cue')
  assert.deepEqual(step(structuredClone(before),'cue'),after)
  for(const foe of foes){
    const ended=after.fight.units.find(u=>u.uid===foe.uid)
    const lost=foe.mp-ended.mp
    assert.ok(lost<=DRAIN_CAP)
    assert.equal(ended.mp,Math.max(0,foe.mp-DRAIN_CAP))
  }
  assert.ok(foes.some(u=>u.mp>DRAIN_CAP))
  assert.ok(foes.some(u=>u.mp>0&&u.mp<DRAIN_CAP))
  assertCueResult(before,after)
})

/**
 * 错峰用电把抽到的能量平分给己方，向下取整后再额外补 20，并封顶 100。
 * @returns {void} 无返回值。
 * @throws {AssertionError} 平分、取整、补能、封顶或体力不符时由断言抛出。
 */
test('错峰用电己方平分向下取整额外20并封顶100',()=>{
  const before=structuredClone(cueTake().before)
  const foes=foesOf(before.fight.units)
  const receivers=receiversOf(before.fight.units)
  assert.ok(receivers.length>=2)
  const poolWanted=receivers.length*7+1
  assert.ok(poolWanted<=foes.length*DRAIN_CAP)
  let left=poolWanted
  foes.forEach(unit=>{
    const take=Math.min(DRAIN_CAP,left)
    unit.mp=take
    left-=take
  })
  assert.equal(left,0)
  receivers.forEach((unit,index)=>{unit.mp=index?12:95})
  const {pool,add}=sharePlan(before.fight.units)
  assert.equal(pool,poolWanted)
  assert.equal(pool%receivers.length,1)
  assert.ok(add>ENERGY_CAP-95)
  const after=step(before,'cue')
  assert.deepEqual(step(structuredClone(before),'cue'),after)
  const capped=after.fight.units.find(u=>u.uid===receivers[0].uid)
  assert.equal(capped.mp,ENERGY_CAP)
  assert.ok(capped.mp-95<add)
  for(const unit of receivers.slice(1)){
    const ended=after.fight.units.find(u=>u.uid===unit.uid)
    assert.equal(ended.mp,Math.min(ENERGY_CAP,unit.mp+add))
    assert.equal(ended.mp-unit.mp,add)
  }
  assertCueResult(before,after)
})

/**
 * 错峰用电在敌方全员零电时，己方仍获得额外 20 点能量。
 * @returns {void} 无返回值。
 * @throws {AssertionError} 零电补能、体力或记录还原不符时由断言抛出。
 */
test('错峰用电敌方零电时仍补20',()=>{
  const before=structuredClone(cueTake().before)
  for(const unit of foesOf(before.fight.units))unit.mp=0
  const receivers=receiversOf(before.fight.units)
  receivers.forEach(unit=>{unit.mp=10})
  const after=step(before,'cue')
  assert.deepEqual(step(structuredClone(before),'cue'),after)
  const {pool,add}=sharePlan(before.fight.units)
  assert.equal(pool,0)
  assert.equal(add,EXTRA_SHARE)
  for(const unit of foesOf(before.fight.units)){
    assert.equal(after.fight.units.find(u=>u.uid===unit.uid).mp,0)
  }
  for(const unit of receivers){
    assert.equal(after.fight.units.find(u=>u.uid===unit.uid).mp,10+EXTRA_SHARE)
  }
  assertCueResult(before,after)
})
