import test from 'node:test'
import assert from 'node:assert/strict'
import {attackPreview} from '../attack-preview.mjs'
import {gesture,lidLift} from '../attack-art.mjs'

test('壶嘴喷气蓄压跳盖两次，前倾喷气后回弹，只命中一次且不击退',()=>{
  const lean=(q,r=0)=>gesture('teapot',q,r)[2]
  assert.ok(lean(.25)<0&&lean(.61)>0&&lean(1,.42)<0)
  assert.ok(Math.abs(lean(1,1))<1e-8)
  const frames=Array.from({length:101},(_,i)=>lidLift(i/100))
  assert.equal(frames.filter((v,i)=>v>0&&frames[i-1]===0).length,2)
  assert.ok(frames.slice(45).every(v=>v===0))
  const {before,after}=attackPreview(40)
  const [hit]=after.fight.fx
  assert.deepEqual(after.fight.fx.map(e=>e.type),['hit'])
  const victim=s=>s.fight.units.find(u=>u.uid===hit.target)
  assert.equal(victim(before).pos,victim(after).pos)
  assert.equal(victim(before).hp-victim(after).hp,hit.n)
})

import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {effectPlan} from '../effects.mjs'
import {createLiveScore} from '../live/score.mjs'
import {kettlePose} from '../kettle-burst.mjs'

test('退退退逐次换目标，回拖还原位置和姿态，免控时保留碰撞不显示星星',()=>{
  const {before}=sample(40)
  const [,victim,other]=before.fight.units
  other.pos=20
  const score=createLiveScore(before,step(before,'tick'))
  const a=score.beats[0].actions.find(a=>a.kettle)
  assert.deepEqual(a.kettle.map(h=>h.event.target),[victim.uid,other.uid,victim.uid])
  const pos=t=>score.at(t).units.get(victim.uid).pos
  const pose=kettlePose(a.kettle,.22)
  assert.equal(pos(a.at[3]),30)
  assert.equal(pos(a.at[1]),29)
  assert.equal(pos(0),28)
  assert.deepEqual(kettlePose(a.kettle,1),{lean:0,heat:0,lid:0})
  assert.deepEqual(kettlePose(a.kettle,.22),pose)
  other.pos=31
  victim.mods.immune=1
  const last=createLiveScore(before,step(before,'tick')).beats[0].actions[0].kettle.at(-1)
  assert.ok(last.crash&&!last.stun)
})

test('退退退三次命中逐格后退，最后撞人，平面与3D均跟随战报',()=>{
  const {before,after}=sample(40)
  const a=createLiveScore(before,after).beats[0].actions.find(a=>a.moveId===40)
  assert.deepEqual(a.fx.filter(e=>e.type==='steam').map(e=>e.to),[28,29,30])
  assert.deepEqual(Object.values(a.pushed),[29,30])
  for(const hits of [a.kettle,effectPlan(after.fight,'full').main.kettle]){
    assert.deepEqual(hits.map(h=>h.event.type),['steam','steam','steam','burst'])
    assert.ok(hits.at(-1).stun)
    assert.ok(hits.every((h,i)=>!i||h.end>hits[i-1].end))
  }
  assert.ok(a.at[2]-a.at[1]>.16&&a.at[3]-a.at[2]>.16)
  assert.equal(a.at[4],a.at[5])
  assert.deepEqual(step(before,'tick').fight.fx,after.fight.fx)
})

import {drawBeat} from '../bursts.mjs'

test('退退退平面重绘每股只显示一个退字，回拖和收势无残留',()=>{
  const plan=effectPlan(sample(40).after.fight,'full')
  const points=Array.from({length:48},(_,i)=>({x:i%8*90,y:Math.floor(i/8)*90,w:86,h:86}))
  function read(t){
    const words=[]
    const c=new Proxy({globalAlpha:1,fillText:v=>words.push(v)},{get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t)
    return words.filter(v=>v==='退').length
  }
  assert.deepEqual([.1,.3,.4,.53,.77,.91,1,.3].map(read),[0,1,0,1,1,0,0,1])
})

test('划清界限分排退到底线，无路可退才晕两拍，全场不扣血，回拖恢复原位',()=>{
  const {before,after}=sample(40,'cue')
  const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.type==='cue')
  const wall=effectPlan(after.fight,'full').main.boundary
  assert.equal(a.slides.length,3)
  assert.deepEqual(a.boundary.stuns.map(e=>e.to),[31])
  assert.deepEqual(wall.stuns,a.boundary.stuns)
  for(const u of after.fight.units){
    const start=before.fight.units.find(v=>v.uid===u.uid)
    assert.equal(u.hp,start.hp)
    assert.equal(u.stun,u.pos===31?2:0)
    if(u.side)assert.equal(u.pos,Math.floor(start.pos/8)*8+7)
    assert.equal(score.at(a.impact).units.get(u.uid).pos,u.pos)
    assert.equal(score.at(a.peak).units.get(u.uid).pos,start.pos)
  }
  assert.deepEqual(step(before,'cue').fight.fx,after.fight.fx)
})

test('划清界限平面重绘无残留，免控或抵挡不画眩晕星星',()=>{
  const points=Array.from({length:48},(_,i)=>({x:i%8*90,y:Math.floor(i/8)*90,w:86,h:86}))
  for(const block of ['none','immune','guard']){
    const {before}=sample(40,'cue')
    const u=before.fight.units.find(u=>u.pos===31)
    if(block==='immune')u.mods.immune=1
    if(block==='guard')u.stunGuard=true
    const after=step(before,'cue')
    const plan=effectPlan(after.fight,'full')
    assert.equal(createLiveScore(before,after).beats[0].actions[0].boundary.stuns.length,block==='none'?1:0)
    const read=t=>{
      let stamps=0,stars=0
      const c=new Proxy({globalAlpha:1,fillText:v=>{if(v==='退')stamps++},fill(){if(this.fillStyle==='#ffea44')stars++}},{get:(o,k)=>o[k]??(()=>{})})
      drawBeat(c,plan,points,t)
      return [stamps,stars]
    }
    assert.deepEqual(read(.5),[1,0])
    assert.deepEqual(read(.86),[0,block==='none'?3:0])
    assert.deepEqual(read(1),[0,0])
    assert.deepEqual(read(.5),[1,0])
    assert.equal(effectPlan(after.fight,'quiet').main.boundary,undefined)
  }
})
