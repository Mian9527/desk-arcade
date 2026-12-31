import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {record,history} from '../archive.mjs'

test('先泡个澡按体力比例选人，解晕、治疗与自身护盾在同一帧生效，倒放还原',()=>{
  const {before,after}=sample(14,'skill')
  const friends=before.fight.units.filter(u=>!u.side)
  const actor=friends.find(u=>u.id===14),guest=friends.sort((a,b)=>a.hp/a.max-b.hp/b.max)[0]
  const score=createLiveScore(before,after)
  const a=score.beats[0].actions.find(v=>v.moveId===14)
  assert.ok(guest.stun>0)
  assert.deepEqual(a.fx.map(e=>[e.type,e.n]),[['skill',0],['heal',118],['shield',84]])
  const check=t=>{
    const units=score.at(t).units,b=units.get(guest.uid)
    return [b.hp,b.stun,units.get(actor.uid).shield]
  }
  assert.deepEqual(check(a.impact),[guest.hp+118,0,actor.shield+84])
  assert.deepEqual(check(a.impact-.001),[guest.hp,guest.stun,actor.shield])
  assert.deepEqual(effectPlan(after.fight,'full').main.bath,{uid:guest.uid,pos:guest.pos,stunned:true})
  assert.deepEqual(step(before,'tick'),after)
  const first={...before,seq:0},last={...after,seq:1}
  const rows=[record(null,first,'start'),record(first,last,'tick')]
  assert.deepEqual(history(JSON.parse(JSON.stringify(rows)),1)[1].fight.fx,after.fight.fx)
})

test('先泡个澡可以自疗，治疗和护盾仍受上限约束',()=>{
  const {before}=sample(14,'skill')
  const friends=before.fight.units.filter(u=>!u.side)
  for(const u of friends){u.hp=u.max;u.stun=0}
  const actor=friends.find(u=>u.id===14)
  actor.hp-=5;actor.shield=actor.max*2-3
  const after=step(before,'tick')
  const a=createLiveScore(before,after).beats[0].actions.find(v=>v.moveId===14)
  assert.deepEqual(a.fx.slice(1).map(e=>[e.type,e.n,e.target]),[['heal',5,actor.uid],['shield',3,actor.uid]])
  assert.equal(a.fx[0].bath.stunned,false)
})

test('先泡个澡满血时只解晕，无治疗事件也能定位目标，满盾不再生成护盾',()=>{
  const {before}=sample(14,'skill')
  const team=before.fight.units.filter(u=>!u.side)
  for(const u of team){u.hp=u.max;u.stun=0}
  const actor=team.find(u=>u.id===14),guest=team.find(u=>u.id===13)
  actor.shield=actor.max*2
  guest.stun=3
  const units=before.fight.units
  units.unshift(...units.splice(units.indexOf(guest),1))
  const after=step(before,'tick')
  const score=createLiveScore(before,after),a=score.beats[0].actions.find(v=>v.moveId===14)
  assert.equal(a.fx.length,1)
  assert.deepEqual(a.fx[0].bath,{uid:guest.uid,pos:guest.pos,stunned:true})
  assert.equal(score.at(a.impact).units.get(guest.uid).stun,0)
  assert.equal(after.fight.units.find(u=>u.uid===guest.uid).stun,0)
})

test('先泡个澡旧录像沿用真实治疗目标，不补造眩晕；图鉴只解释效果',async()=>{
  const {bathResult}=await import('../spring-bath.mjs')
  const {album}=await import('../ui.mjs')
  const {after,desc}=sample(14,'skill')
  const [head,...events]=after.fight.fx
  delete head.bath
  const result=bathResult(head,events)
  assert.deepEqual(result,{guest:{uid:events[0].target,pos:events[0].to},shield:true})
  assert.doesNotMatch(desc,/[0-9０-９%％]/)
  assert.ok(album({tab:0,entry:14,earned:new Set()}).includes('<p>'+desc+'</p>'))
})
