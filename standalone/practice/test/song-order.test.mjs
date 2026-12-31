import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'

test('加钱点歌只命中当前体力最高者，平面与三维按同一条伤害记录落点，回拖不重复结算',()=>{
  const {before,after}=sample(29)
  assert.deepEqual(step(before,'tick'),after)
  const units=before.fight.units
  const top=units.filter(u=>u.side).sort((a,b)=>b.hp-a.hp)[0]
  const score=createLiveScore(before,after),a=score.beats[0].actions[0]
  assert.equal(a.moveId,29)
  assert.deepEqual(a.fx.filter(e=>e.type==='wave').map(e=>e.target),[top.uid])
  assert.equal(a.at[a.fx.findIndex(e=>e.type==='wave')],a.impact)
  assert.equal(score.at(a.impact-.001).units.get(top.uid).hp,top.hp)
  assert.equal(score.at(a.impact).units.get(top.uid).hp,top.hp-a.fx[1].n)
  const plan=effectPlan(after.fight,'full',3000)
  const points=Array.from({length:48},(_,i)=>({x:i%8*100,y:Math.floor(i/8)*100,w:100,h:100}))
  function frame(t){
    const ops=[]
    const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>{
      assert.ok(!args.some(v=>typeof v==='number'&&!Number.isFinite(v)))
      ops.push([k,...args])
    })})
    drawBeat(c,plan,points,t)
    return ops
  }
  const coins=frame(.17),wave=frame(.54)
  assert.ok(coins.some(([k])=>k==='ellipse'))
  assert.ok(!wave.some(([k])=>k==='fillText'))
  assert.equal(frame(.72).filter(([k])=>k==='fillText').length,1)
  assert.deepEqual(frame(.54),wave)
  assert.deepEqual(frame(.17),coins)
})

test('加钱点歌按当前体力换目标，不扣金币，不把起手指向当作命中',()=>{
  const {before,after}=sample(29)
  const [large,small]=before.fight.units.filter(u=>u.side).sort((a,b)=>b.max-a.max)
  const hit=state=>state.fight.fx.find(e=>e.type==='wave').target
  assert.equal(hit(after),large.uid)
  assert.notEqual(after.fight.fx[0].target,hit(after))
  large.hp=small.hp-1
  const next=step(before,'tick')
  assert.equal(hit(next),small.uid)
  assert.equal(next.gold,before.gold)
  assert.equal(after.gold,before.gold)
})
