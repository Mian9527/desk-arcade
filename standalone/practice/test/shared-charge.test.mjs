import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {actor} from '../rivals.mjs'
import {createLiveScore} from '../live/score.mjs'

const PAIR_ID=27
const MECH_ID=30
const BATTERY_ID=38
const TEAM_ENERGY=35
const DUET_TITLE='共享充电宝'

function alive(unit){
  return unit.hp>0
}

function livingSide(units,side){
  return units.filter(unit=>unit.side===side&&alive(unit))
}

function isMech(unit){
  return actor(unit).tags.includes('机甲')
}

function mateById(units,id){
  const mate=livingSide(units,0).find(unit=>unit.id===id)
  if(!mate)throw Error('共享充电宝试招缺少指定搭档')
  return mate
}

function assertCharge(before,after){
  assert.deepEqual(step(before,'tick'),after)
  const mates=livingSide(before.fight.units,0)
  const foes=livingSide(before.fight.units,1)
  const mech=mateById(before.fight.units,MECH_ID)
  const battery=mateById(before.fight.units,BATTERY_ID)
  const ward=mech.atk+battery.atk
  const fx=after.fight.fx
  const bolts=fx.filter(event=>event.type==='bolt')
  const gifts=fx.filter(event=>event.type==='energy')
  const wards=fx.filter(event=>event.type==='shield')
  const mechs=mates.filter(isMech)
  if(!foes.length||!mates.length)throw Error('共享充电宝试招缺少存活双方')
  if(!mechs.length||!mates.some(unit=>!isMech(unit)))throw Error('共享充电宝试招缺少机甲或非机甲队友')
  assert.deepEqual(new Set(bolts.map(event=>event.target)),new Set(foes.map(unit=>unit.uid)))
  assert.equal(bolts.length,foes.length)
  const score=createLiveScore(before,after)
  for(const event of score.events.filter(e=>e.type==='bolt')){
    const mp=t=>score.at(t).units.get(event.target).mp
    const start=mp(event.time-.001)
    // 先削减 30，命中回能 8，倒放仍保留原始能量。
    assert.equal(mp(event.time),start-30+8)
    assert.equal(mp(event.time-.001),start)
  }
  assert.deepEqual(new Set(gifts.map(event=>event.target)),new Set(mates.map(unit=>unit.uid)))
  assert.equal(gifts.length,mates.length)
  for(const gift of gifts)assert.equal(gift.n,TEAM_ENERGY)
  assert.deepEqual(new Set(wards.map(event=>event.target)),new Set(mechs.map(unit=>unit.uid)))
  assert.equal(wards.length,mechs.length)
  for(const event of wards)assert.equal(event.n,ward)
}

test('共享充电宝双向试招重放一致，电击全体对手，全队回能35，仅机甲获得两位攻击力和护盾',()=>{
  let shown=null
  for(const id of [MECH_ID,BATTERY_ID]){
    const take=sample(id,'duet',PAIR_ID)
    assert.equal(take.title,DUET_TITLE)
    assert.equal(take.pairId,PAIR_ID)
    assertCharge(take.before,take.after)
    if(shown)assert.deepEqual(take.after.fight.fx,shown)
    else shown=take.after.fight.fx
  }
})
