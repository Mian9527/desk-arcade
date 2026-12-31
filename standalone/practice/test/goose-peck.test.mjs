import test from 'node:test'
import assert from 'node:assert/strict'
import {step} from '../rules.mjs'
import {peckHits,peckPose} from '../goose-peck.mjs'
import {sample} from '../showcase.mjs'
import {effectPlan} from '../effects.mjs'
import {createLiveScore} from '../live/score.mjs'
import {vitalTracks} from '../flat.mjs'

test('禁区拧人按战斗记录逐个啄击，伤害与实际回血同时显示，回拖重现',()=>{
  const {before,after}=sample(11,'skill')
  const score=createLiveScore(before,after),a=score.beats[0].actions[0]
  const hits=a.pecks
  assert.deepEqual(hits.map(h=>[h.event.to,h.event.n,h.heals.map(e=>e.n)]),[[20,64,[42]],[28,64,[42]]])
  assert.deepEqual(hits.map(h=>a.at[h.i]),[.63,.735])
  const plan=effectPlan(after.fight,'full'),flat=plan.main.pecks
  const tracks=vitalTracks(after.fight,flat.flatMap(h=>h.impacts))
  assert.equal(tracks.length,3)
  for(const [i,h] of flat.entries()){
    const hp=id=>tracks.find(t=>t.unit.uid===id).value
    const target=hp(h.event.target),self=hp(a.uid)
    assert.equal(target(h.end-.001)-target(h.end),64)
    assert.equal(self(h.end)-self(h.end-.001),42)
    const time=a.at[hits[i].i]
    const state=t=>score.at(t).units.get(h.event.target).hp
    assert.equal(state(time-.001)-state(time),64)
    assert.equal(state(time),target(h.end))
  }
  assert.equal(effectPlan(after.fight,'full',690,true).main.pecks,undefined)
})

test('禁区拧人不凭空补回血或追加啄击，两次接触之间松口再发力',()=>{
  const {before,after}=sample(11,'skill')
  const a=createLiveScore(before,after).beats[0].actions[0]
  const hits=peckHits(a.fx.slice(0,2),a.uid)
  assert.equal(hits.length,1)
  assert.equal(hits[0].heals.length,0)
  const pose=t=>peckPose([.63,.735],t,.94)
  assert.ok(pose(.59).open>.5)
  assert.equal(pose(.63).reach,1)
  assert.equal(pose(.63).open,0)
  assert.ok(pose(.685).reach<.25)
  assert.equal(pose(.735).index,1)
  assert.equal(pose(.735).reach,1)
  assert.equal(pose(.94).spread,0)
  assert.equal(pose(.94).reach,0)
  const first=pose(.63)
  pose(.83)
  assert.deepEqual(pose(.63),first)
})

test('禁区拧人满血不回流，护盾挡住伤害仍按日志回复，过载反击打断后停止',()=>{
  for(const mode of ['full','blocked','interrupted','four']){
    const {before}=sample(11,'skill')
    const [goose,,,first,,third,fourth]=before.fight.units
    if(mode==='full')goose.hp=goose.max
    if(mode==='blocked')first.shield=200
    if(mode==='interrupted'){goose.hp=1;first.overload=true}
    if(mode==='four'){third.pos=10;fourth.pos=12}
    const after=step(before,'tick')
    const a=createLiveScore(before,after).beats[0].actions.find(a=>a.pecks)
    const flat=effectPlan(after.fight,'full').main.pecks
    const cells=mode==='four'?[20,28,10,12]:mode==='interrupted'?[20]:[20,28]
    for(const list of [a.pecks,flat]){
      assert.deepEqual(list.map(h=>h.event.to),cells)
      assert.equal(list.flatMap(h=>h.heals).length,['full','interrupted'].includes(mode)?0:cells.length)
      if(mode==='blocked')assert.equal(list[0].event.n,0)
    }
    assert.ok(a.pecks.every((h,i)=>!i||a.at[h.i]>a.at[a.pecks[i-1].i]))
    assert.deepEqual(step(before,'tick').fight.fx,after.fight.fx)
  }
})
