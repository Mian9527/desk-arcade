import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'
import {createStage} from '../live/stage.mjs'
import {effectPlan} from '../effects.mjs'
import {rhythmHits} from '../lobster-deck.mjs'

test('虾仁节拍复读先后发出，两轮各自同拍命中多名对手，仅计一次施法',()=>{
  const {before}=sample(15)
  before.fight.units[0].again=true
  const after=step(before,'tick'),log=structuredClone(after.fight.fx)
  const score=createLiveScore(before,after)
  const rounds=score.beats[0].actions.filter(a=>a.deck)
  assert.equal(rounds.length,2)
  assert.ok(rounds[1].start>=rounds[0].finish)
  const times=score.events.map(e=>e.time)
  assert.deepEqual(times,times.toSorted((a,b)=>a-b))
  for(const a of rounds){
    const waves=score.events.filter(e=>e.action===a&&e.type==='wave')
    assert.equal(waves.length,6)
    assert.equal(new Set(waves.map(e=>e.time)).size,3)
    for(const e of waves){
      const hp=t=>score.at(t).units.get(e.target).hp
      assert.equal(hp(e.time-.001)-hp(e.time),e.n)
      assert.equal(score.at(e.time).units.get(a.uid).casts,1)
    }
  }
  assert.deepEqual(after.fight.fx,log)
})

test('虾仁节拍按目标独立数拍，提前退场不补伤害',()=>{
  const hit=target=>({source:1,type:'wave',target,n:34})
  const fx=[hit(2),{type:'out'},hit(3),{...hit(2),source:3},hit(3),hit(3)]
  assert.deepEqual(rhythmHits(fx,1).map(h=>h.end),[.25,.25,.49,.75])
})

test('虾仁节拍两名对手同时三次受击，双钳轮流下压再合拍，回拖复位',async t=>{
  class Display{setSize(){} setPixelRatio(){} render(){} dispose(){}}
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>({width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}),venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=sample(15)
  const log=structuredClone(after.fight.fx)
  const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.deck)
  await arena.prepare(score)
  const hands=arena.models.get(a.uid).children.filter(m=>m.children[0]?.name==='claw-jaw')
  assert.equal(hands.length,2)
  const hits=effectPlan(after.fight).deck
  assert.equal(hits.length,6)
  assert.deepEqual(hits.map(h=>h.end),[.25,.49,.75,.25,.49,.75])
  function draw(time){
    const ctx=score.at(time)
    arena.draw(ctx,{})
    return hands.map(m=>m.position.y)
  }
  const idle=draw(0),left=draw(a.at[1]),right=draw(a.at[2]),both=draw(a.at[3])
  assert.ok(left[0]<left[1]&&right[1]<right[0]&&both[0]<left[0]&&both[1]<right[1])
  for(const {i,event,end} of hits){
    // 3D 动作首项是施法事件，2D 的 main.events 从首个受击开始。
    const time=a.at[i+1]
    assert.ok(Math.abs((time-a.start)/(a.finish-a.start)-end)<.001)
    const hp=t=>score.at(t).units.get(event.target).hp
    assert.equal(hp(time-.002)-hp(time+.002),event.n)
  }
  assert.deepEqual(draw(a.at[1]),left)
  assert.deepEqual(draw(0),idle)
  assert.deepEqual(after.fight.fx,log)
})

test('电音烧烤按后排实际站位分拍，两个入口、2D、3D 和回放一致',()=>{
  for(const id of [15,29]){
    const {before,after}=sample(id,'duet',17)
    const log=structuredClone(after.fight.fx)
    const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.grill)
    assert.deepEqual(a.grill.map(h=>h.event.to),[14,14,14,38])
    assert.deepEqual(a.grill.map(h=>h.beat),[0,1,2,0])
    assert.deepEqual(effectPlan(after.fight).grill.map(h=>h.end),a.grill.map(h=>h.end))
    for(const {event,i,end} of a.grill){
      const time=a.at[i],hp=t=>score.at(t).units.get(event.target).hp
      assert.ok(Math.abs((time-a.start)/(a.finish-a.start)-end)<.001)
      assert.equal(hp(time-.002)-hp(time+.002),event.n)
      assert.ok(event.n>0)
    }
    assert.deepEqual([...score.at(score.duration).units.values()],after.fight.units)
    assert.deepEqual(after.fight.fx,log)
  }
})

test('电音烧烤后排空时只烤最远目标，不附加燃烧',async()=>{
  const {step}=await import('../rules.mjs')
  const {before}=sample(15,'duet',17)
  for(const u of before.fight.units)if(u.side)u.pos--
  const after=step(before,'tick')
  const a=createLiveScore(before,after).beats[0].actions.find(a=>a.grill)
  assert.deepEqual(a.grill.map(h=>h.event.to),[37])
  assert.ok(after.fight.units.every(u=>!u.burning))
})

test('夜市加班两侧图鉴入口共享三排主击、三次溅射和逐次血量',()=>{
  for(const id of [15,39]){
    const {before,after}=sample(id,'duet',28)
    const log=structuredClone(after.fight.fx)
    const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.night)
    const hits=effectPlan(after.fight).night
    assert.deepEqual(hits.map(h=>h.end),a.night.map(h=>h.end))
    assert.deepEqual(hits.filter(h=>h.direct).map(h=>h.event.to),[12,21,37])
    assert.deepEqual(hits.filter(h=>!h.direct).map(h=>h.event.to),[21,12,22])
    for(const {event,i,end,direct} of a.night){
      assert.equal(event.source,direct?a.uid:a.target)
      const time=a.at[i],hp=t=>score.at(t).units.get(event.target).hp
      assert.ok(Math.abs((time-a.start)/(a.finish-a.start)-end)<.001)
      assert.equal(hp(time-.002)-hp(time+.002),event.n)
    }
    assert.deepEqual([...score.at(score.duration).units.values()],after.fight.units)
    assert.deepEqual(after.fight.fx,log)
  }
})

test('夜市加班双钳扇火、底座复位、回看命中及中断均沿用原记录',async t=>{
  const {nightHits}=await import('../night-market.mjs')
  class Display{setSize(){} setPixelRatio(){} render(){} dispose(){}}
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>({width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}),venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=sample(15,'duet',28)
  const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.night)
  await arena.prepare(score)
  const model=arena.models.get(a.target),hands=model.children.filter(m=>m.children[0]?.name==='claw-jaw')
  assert.equal(hands.length,2)
  const draw=time=>{
    arena.draw(score.at(time),{})
    return hands.map(m=>m.position.y)
  }
  const rest=draw(0),fan=draw(a.at[1])
  assert.notDeepEqual(fan,rest)
  assert.notDeepEqual(draw(a.at[2]),fan)
  assert.deepEqual(draw(a.at[1]),fan)
  assert.deepEqual(draw(0),rest)
  assert.deepEqual(draw(score.duration),rest)
  const partial=a.fx.slice(0,4)
  assert.deepEqual(nightHits(partial,a.uid,a.target).map(h=>h.event),partial.slice(1))
})

test('夜市加班两排相邻时，同一名旁观者能吃到两次溅射',async()=>{
  const {step}=await import('../rules.mjs')
  const {before}=sample(15,'duet',28)
  before.fight.units.find(u=>u.pos===12).pos=13
  const after=step(before,'tick'),score=createLiveScore(before,after)
  const a=score.beats[0].actions.find(a=>a.night)
  const hits=a.night.filter(h=>h.event.to===22)
  assert.equal(hits.length,2)
  assert.ok(hits.every(h=>!h.direct))
  assert.ok(hits[0].end<hits[1].end)
  const hp=t=>score.at(t).units.get(hits[0].event.target).hp
  assert.equal(hp(0)-hp(score.duration),hits[0].damage+hits[1].damage)
})
