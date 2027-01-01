import test from 'node:test'
import assert from 'node:assert/strict'
import { heroes, leaders, cues } from '../roster.mjs'
import { duets } from '../duets.mjs'
import { step } from '../rules.mjs'
import { sample } from '../showcase.mjs'
import {lunchGuests} from '../lunch.mjs'
import {effectPlan} from '../effects.mjs'

test('加个鸡腿按体力比例选人，区分两格内外，只记录实际受益者',()=>{
  const {before,after}=sample(31)
  const [caster,guest]=before.fight.units
  const [near,far]=before.fight.units.filter(u=>u.chick)
  const [head,heal]=after.fight.fx
  assert.equal(heal.target,guest.uid)
  assert.equal(heal.n,Math.round(caster.atk*2.4))
  assert.deepEqual(head.lunch.chicks.map(v=>v.uid),[near.uid,far.uid])
  assert.deepEqual(effectPlan(after.fight).main.lunch,head.lunch)
  assert.deepEqual(lunchGuests({source:caster.uid},[heal]),{guest:{uid:guest.uid,pos:guest.pos},chicks:[],healed:true})
  far.pos=39
  caster.hp=1
  const next=step(before,'tick').fight
  assert.equal(next.fx[1].target,caster.uid)
  assert.deepEqual(next.fx[0].lunch.chicks,[{uid:near.uid,pos:near.pos}])
  assert.equal(next.units.find(v=>v.uid===near.uid).atk,Math.round(near.atk*1.25))
  assert.equal(next.units.find(v=>v.uid===far.uid).atk,far.atk)
  caster.hp=caster.max
  guest.hp=guest.max
  const full=step(before,'tick').fight
  assert.equal(lunchGuests(full.fx[0],full.fx).healed,false)
  assert.equal(full.fx[0].lunch.chicks.length,1)
})

test('点图鉴试招，42 名队员各自打出一次真实绝招，切换演示互不影响',()=>{
  for(const h of heroes){
    const { before, after, title, desc }=sample(h.id)
    assert.equal(before.phase,'battle')
    assert.equal(title,h.skill)
    assert.equal(desc,h.desc)
    const cast=after.fight.fx.filter(e=>e.type==='skill')
    assert.deepEqual(cast.map(e=>e.text),[h.skill])
    assert.equal(after.fight.units.find(u=>u.uid===cast[0].source).id,h.id)
    assert.deepEqual(after,step(before,'tick'),h.name)
    after.fight.units[0].hp=0
    assert.deepEqual(sample(h.id).before,before)
  }
})

test('15 名队长使用相应的救场，练习不会消耗正式局的机会',()=>{
  for(const id of leaders){
    const { before, after, title, desc }=sample(id,'cue')
    assert.equal(before.fight.cues,1)
    assert.equal(after.fight.cues,0)
    assert.deepEqual([title,desc],cues[id].slice(0,2))
    assert.equal(after.fight.fx[0].type,'cue')
    assert.equal(after.fight.fx[0].text,title)
    assert.deepEqual(after,step(before,'cue'))
  }
  assert.throws(()=>sample(10,'cue'))
})

test('再练两年半从两个入口合拍，满能量也锁定实际队友并在下一次绝招复读',async()=>{
  const {createLiveScore}=await import('../live/score.mjs')
  for(const id of [22,26]){
    const {before,after}=sample(id,'duet',23)
    const score=createLiveScore(before,after)
    const a=score.beats[0].actions.find(a=>a.type==='duet')
    assert.equal(a.timeDuet.target,a.target)
    assert.equal(score.at(a.impact-.01).units.get(a.target).mp,35)
    assert.equal(score.at(a.impact).units.get(a.target).mp,100)
    assert.deepEqual(after.fight.fx.map(e=>e.type),['duet','energy'])
    const ally=before.fight.units.find(u=>u.id===14&&!u.side)
    ally.atk=122
    ally.mp=100
    const full=step(before,'tick')
    const act=createLiveScore(before,full).beats[0].actions.find(a=>a.type==='duet')
    assert.equal(act.timeDuet.target,ally.uid)
    assert.equal(act.timeDuet.n,0)
    const recipient=full.fight.units.find(u=>u.uid===ally.uid)
    assert.equal(recipient.again,true)
    recipient.tempo=100
    const next=step(full,'tick').fight
    assert.deepEqual(next.fx.filter(e=>e.type==='skill'&&e.source===ally.uid).map(e=>e.text),
      ['先泡个澡','复读·先泡个澡'])
    assert.equal(next.units.find(u=>u.uid===ally.uid).again,false)
  }
})

test('从任一搭档或合拍图鉴都能看到指定合拍，不夹带其他技能',()=>{
  for(const d of duets){
    for(const id of [d.a,d.b]){
      const {before,after,title,desc}=sample(id,'duet',d.id)
      assert.equal(title,d.name)
      assert.equal(desc,d.text)
      assert.equal(before.fight.beat,3)
      assert.equal(after.fight.beat,4)
      assert.deepEqual(after.fight.fx.filter(e=>['duet','skill'].includes(e.type)).map(e=>e.text),[d.name])
      assert.deepEqual(after,step(before,'tick'))
    }
  }
  assert.throws(()=>sample(14,'duet',0))
  assert.throws(()=>sample(0,'duet',999))
  assert.throws(()=>sample(0,'bogus'))
  assert.throws(()=>sample(-1))
})
