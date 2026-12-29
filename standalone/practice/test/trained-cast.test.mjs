import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import {sample} from '../showcase.mjs'
import {effectPlan} from '../effects.mjs'
import {createLiveScore} from '../live/score.mjs'
import {createLiveHUD} from '../live/hud.mjs'
import {onAir} from '../commentary.mjs'
import {pilot} from './pilot.mjs'

function switchCast(id,moveId){
  const {before}=sample(id)
  const caster=before.fight.units[0]
  caster.moveId=moveId
  const after=step(before,'tick')
  return {before,after,caster,fx:after.fight.fx}
}

test('训练只增加开场能量，完全体不叠攻防',()=>{
  const plan=step(start('practice',23,'rush'),'pick',0)
  const captain=plan.squad[0]
  const trained=months=>{
    captain.months=months
    const {mp,atk,max,armor}=step(plan,'fight').fight.units.find(u=>u.uid===captain.uid)
    return {mp,atk,max,armor}
  }
  const freshman=trained(1)
  assert.deepEqual(trained(16),{...freshman,mp:freshman.mp+8})
  assert.deepEqual(trained(30),{...freshman,mp:freshman.mp+20})
})

test('极速第 2 月保持装备、对手与站位，仅把只因引力换成继承的当场罚下即可翻盘',()=>{
  let plan=step(start('lesson',1,'rush',0),'pick',0)
  for(const {state} of pilot(plan)){
    plan=state
    if(state.month===2&&state.phase==='plan')break
  }
  plan=step(plan,'fuse',[17,27])
  assert.equal(plan.squad[0].months,6)
  assert.equal(plan.fusion.move,9)
  function result(lineup){
    let s=step(lineup,'fight')
    const {uid,mp}=s.fight.units[0]
    assert.equal(mp,22)
    let first
    while(s.phase==='battle'){
      s=step(s,'tick')
      first??=s.fight.fx.find(e=>e.type==='skill'&&e.source===uid)
    }
    return [first.text,s.fight.won,s.fight.beat,s.fight.units[0].damage]
  }
  assert.deepEqual(result(plan),['只因引力',false,10,670])
  assert.deepEqual(result(step(plan,'switchMove',[17,9])),['当场罚下',true,33,1556])
})

test('换上召唤招后，孵出的鸡不会套用继承招，独舞分身保留招式与本人立绘',()=>{
  const chicks=switchCast(0,1).after.fight.units.filter(u=>u.chick)
  assert.equal(chicks.length,2)
  assert.ok(chicks.every(u=>u.moveId==null))
  const copy=switchCast(0,37).after.fight.units.find(u=>u.summon&&!u.chick)
  assert.deepEqual([copy.id,copy.moveId],[0,37])
})

test('鸡皇使用只因引力，三次命中全部记入出手人，立绘和羁绊不变',()=>{
  const {before,after,caster,fx}=switchCast(1,0)
  assert.equal(fx[0].text,'只因引力')
  assert.equal(fx[0].moveId,0)
  const hits=fx.filter(e=>e.type==='ball')
  assert.equal(hits.length,3)
  assert.ok(hits.every(e=>e.source===caster.uid&&e.n>0))
  const actor=after.fight.units.find(u=>u.uid===caster.uid)
  assert.equal(actor.id,1)
  assert.equal(actor.damage,hits.reduce((n,e)=>n+e.n,0))
  assert.deepEqual(after.fight.bonds,before.fight.bonds)
})

test('换招后 2D 图案和弹幕、3D 扣篮与提醒均跟随出招记录',()=>{
  for(const [id,moveId,name,title,motif] of [
    [1,0,'鸡皇','只因引力 · 螺旋暴扣','ball'],
    [0,1,'篮球练习生','御鸡出征','chick']
  ]){
    const {before,after}=switchCast(id,moveId)
    const plan=effectPlan(after.fight)
    assert.equal(plan.motif,motif)
    assert.equal(plan.main.face,id)
    assert.equal(onAir(after),onAir(sample(moveId).after))
    const score=createLiveScore(before,after)
    const cast=score.beats[0].actions.find(a=>a.type==='cast')
    assert.equal(cast.dunk,moveId===0)
    assert.equal(cast.id,id)
    const labels=[]
    const ctx=new Proxy({fillText(t){labels.push(t)}},{get:(o,k)=>o[k]??(()=>{})})
    const hud=createLiveHUD({canvas:{getContext:()=>ctx},arena:{models:new Map()}})
    hud.update(score.at(cast.peak),{width:1120,height:670})
    assert.ok(labels.includes(title),labels.join(' '))
    assert.ok(labels.some(t=>String(t).includes('我方绝招 · '+name)))
    hud.dispose()
  }
})
