import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {record,history} from '../archive.mjs'

test('温泉蛋从双方入口走同一合拍，按比例治疗、解晕、转盾，后援回血独立结算',()=>{
  const {before,after}=sample(14,'duet',16)
  assert.deepEqual(sample(31,'duet',16).after,after)
  assert.deepEqual(step(before,'tick'),after)
  const team=before.fight.units.filter(u=>!u.side).sort((a,b)=>a.hp/a.max-b.hp/b.max)
  const score=createLiveScore(before,after)
  const a=score.beats[0].actions.find(a=>a.type==='duet')
  assert.ok(team.some(u=>u.stun))
  assert.equal(a.fx.filter(e=>e.type==='shield').length,1)
  const at=(t,u)=>score.at(t).units.get(u.uid)
  for(const u of team){
    const value=u.max*.25,received=Math.min(u.max-u.hp,Math.round(value))
    const hit=at(a.impact,u)
    assert.equal(hit.hp,u.hp+received)
    assert.equal(hit.stun,0)
    assert.equal(hit.shield,u.shield+Math.max(0,Math.round(value-received)))
    const prev=at(a.impact-.001,u)
    assert.deepEqual([prev.hp,prev.shield,prev.stun],[u.hp,u.shield,u.stun])
  }
  assert.ok(score.events.some(e=>e.type==='heal'&&e.source!==a.uid&&e.time>a.impact))
  const plan=effectPlan(after.fight,'full')
  assert.deepEqual(plan.main.eggGuests.map(v=>v.uid),team.map(v=>v.uid))
  const first={...before,seq:0},last={...after,seq:1}
  const rows=[record(null,first,'start'),record(first,last,'tick')]
  assert.deepEqual(history(JSON.parse(JSON.stringify(rows)),1)[1].fight.fx,after.fight.fx)
})

test('温泉蛋不足三人按实际人数分送，满盾只解晕，旧记录去重并排除后援回血',async()=>{
  const {eggTargets}=await import('../egg-spa.mjs')
  const {before,after}=sample(14,'duet',16)
  const [old,...events]=after.fight.fx
  delete old.eggGuests
  const legacy=eggTargets(old,events)
  assert.equal(legacy.length,3)
  assert.equal(legacy.filter(v=>v.shield).length,1)
  assert.equal(legacy.find(v=>v.uid===events.at(-1).target).heal,86)
  const friends=before.fight.units.filter(u=>!u.side)
  friends[2].hp=0
  for(const u of friends.slice(0,2)){u.hp=u.max;u.shield=u.max*2;u.stun=2}
  const next=step(before,'tick')
  const a=createLiveScore(before,next).beats[0].actions.find(a=>a.eggSpa)
  assert.equal(a.fx.length,1)
  assert.equal(a.fx[0].eggGuests.length,2)
  assert.ok(a.fx[0].eggGuests.every(v=>v.stunned))
})

test('温泉蛋多人时按体力比例选前三，体力较高者不解晕',()=>{
  const {before}=sample(14,'duet',16)
  const u=structuredClone(before.fight.units.find(u=>u.id===29))
  Object.assign(u,{hp:u.max,uid:777,pos:32,stun:4})
  before.fight.units.push(u)
  const after=step(before,'tick')
  const head=after.fight.fx.find(e=>e.type==='duet')
  assert.equal(head.eggGuests.length,3)
  assert.ok(head.eggGuests.every(v=>v.uid!==777))
  assert.ok(after.fight.units.find(v=>v.uid===777).stun>0)
})
