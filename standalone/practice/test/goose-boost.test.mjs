import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {effectPlan} from '../effects.mjs'
import {createLiveScore} from '../live/score.mjs'

test('鹅壶相争两边入口一致，壶在鹅后方，击退两格后撞人，只有前排加速',()=>{
  const {before,after}=sample(11,'duet',29)
  assert.deepEqual(sample(40,'duet',29).after.fight.fx,after.fight.fx)
  const [pot,goose]=before.fight.units
  assert.deepEqual([pot.id,goose.id,pot.pos,goose.pos],[40,11,26,27])
  const score=createLiveScore(before,after)
  const a=score.beats[0].actions.find(a=>a.type==='duet')
  const flat=effectPlan(after.fight,'full').main.boost
  for(const data of [a.boost,flat]){
    assert.deepEqual(data.hits.map(h=>[h.event.type,h.event.to]),[['steam',28],['burst',30]])
    assert.deepEqual(data.front.map(u=>u.uid),[pot.uid,goose.uid])
    assert.equal(data.stun,true)
  }
  assert.equal(a.pushed[a.boost.first],30)
  assert.ok(a.at[a.boost.crash]>a.at[a.boost.first])
  assert.deepEqual(step(before,'tick').fight.fx,after.fight.fx)
})

test('鹅壶相争空路退三格不撞击，碰墙追加一击，免控不画眩晕，回拖时刻一致',async()=>{
  const {boostTime,boostPose}=await import('../goose-boost.mjs')
  for(const wall of [false,true]){
    const {before}=sample(11,'duet',29)
    const [pot,goose,,victim,,blocker]=before.fight.units
    blocker.pos=7
    if(wall){pot.pos=27;goose.pos=26;victim.pos=29;victim.mods.immune=1}
    const after=step(before,'tick')
    const a=createLiveScore(before,after).beats[0].actions.find(a=>a.boost)
    assert.equal(a.pushed[a.boost.first],31)
    assert.equal(a.boost.crash>=0,wall)
    assert.equal(a.boost.stun,false)
    const at=time=>boostPose(boostTime(a,time))
    const hit=at(a.impact)
    assert.equal(hit.drive,1)
    assert.ok(at(a.release).jet>0)
    assert.equal(at(a.finish).drive,0)
    assert.equal(at(a.finish).jet,0)
    assert.deepEqual(at(a.impact),hit)
  }
})

test('鹅壶相争紧贴障碍也能碰撞，格挡不伪造伤害，过载打断不补碰撞和加速',()=>{
  for(const mode of ['blocked','adjacent','overload']){
    const {before}=sample(11,'duet',29)
    const [pot,,,victim,,blocker]=before.fight.units
    if(mode==='blocked')victim.shield=500
    if(mode==='adjacent')blocker.pos=29
    if(mode==='overload'){pot.hp=1;victim.overload=true}
    const after=step(before,'tick')
    const score=createLiveScore(before,after)
    const a=score.beats[0].actions.find(a=>a.boost)
    const flat=effectPlan(after.fight,'full').main.boost
    for(const data of [a.boost,flat]){
      if(mode==='adjacent')assert.deepEqual(data.hits.map(h=>h.event.to),[28,28])
      if(mode==='blocked')assert.deepEqual(data.hits.map(h=>h.damage),[0,0])
      if(mode==='overload'){
        assert.deepEqual(data.front,[])
        assert.equal(data.stun,false)
        assert.equal(data.crash,-1)
      }
    }
    if(mode==='blocked'){
      const shield=t=>score.at(t).units.get(victim.uid).shield
      const initial=shield(a.impact-.001)
      assert.equal(initial,500)
      assert.ok(shield(a.impact)<initial)
      assert.ok(shield(a.at[a.boost.crash])<shield(a.impact))
      assert.equal(shield(a.impact-.001),initial)
    }
  }
})
