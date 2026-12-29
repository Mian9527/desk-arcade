import test from 'node:test'
import assert from 'node:assert/strict'
import { start, step } from '../rules.mjs'
import { heroes, bonds, piece } from '../roster.mjs'
import { actor, opponents } from '../rivals.mjs'
import { begin, stats } from '../fight.mjs'
import { createLiveScore } from '../live/score.mjs'
import { effectPlan } from '../effects.mjs'
import { sample } from '../showcase.mjs'
import { draft, perks } from '../perks.mjs'

const plan=()=>step(start('route-combat',80,'rush'),'pick',0)

test('理发仅改本人末项，同名上场优先计理发者一次，个人吸血按新羁绊触发',()=>{
  const s=plan()
  const copy=piece(s,0,2)
  copy.hair='功夫'
  s.squad.push(copy)
  assert.deepEqual(actor(copy).tags,['球场','背带','功夫'])
  assert.equal(actor(s.squad[0]).tags.at(-1),'中分')
  const f=begin(s)
  assert.equal(f.bonds[0].功夫,2)
  assert.equal(f.bonds[0].中分,0)
  assert.equal(f.units.find(u=>u.uid===copy.uid).mods.drain,10)
  assert.equal(f.units[0].mods.drain,undefined)
  assert.deepEqual(bonds(s.squad.toReversed(),s),f.bonds[0])
})

test('学习孵鸡后，篮球练习生保留身份和肖像，实战、2D、3D 同步换招；小鸡不继承改造',()=>{
  const {before}=sample(0)
  Object.assign(before.fight.units[0],{learned:[1],moveId:1,hair:'功夫'})
  const after=step(before,'tick')
  const f=after.fight
  assert.equal(actor(f.units[0]).name,'篮球练习生')
  assert.equal(f.units.filter(u=>u.chick).length,2)
  for(const u of f.units.filter(u=>u.chick)){
    assert.deepEqual(actor(u),heroes[10])
    assert.equal(u.learned,undefined)
    assert.equal(u.moveId,undefined)
  }
  assert.equal(effectPlan(f).main.face,0)
  assert.equal(effectPlan(f).main.title,'御鸡出征')
  assert.equal(effectPlan(f).motif,'chick')
  const cast=createLiveScore(before,after).beats[0].actions.find(a=>a.type==='cast')
  assert.equal(cast.dunk,false)
  assert.equal(cast.moveId,1)
})

test('精英增幅仅作用于敌方，预览与开战一致，叠加加演',()=>{
  const s=plan()
  s.risk=true
  const elite={...s,elite:true}
  const enemy=s.rival.line[0]
  const opponent=stats(s,enemy,1)
  const harder=stats(elite,enemy,1)
  assert.equal(harder.max,Math.round(opponent.max*1.3))
  assert.equal(harder.atk,Math.round(opponent.atk*1.2))
  assert.deepEqual(stats(s,s.squad[0]),stats(elite,s.squad[0]))
  const actual=begin(elite).units.find(u=>u.uid===enemy.uid)
  assert.equal(actual.max,harder.max)
  assert.equal(actual.atk,harder.atk)
})

test('镜像跟随学员上场、下场，复制新羁绊、当前招式与独立装备副本',()=>{
  const s=plan()
  s.rival.boss=8
  const student=s.squad[1]
  Object.assign(student,{hair:'唱跳',learned:[2],moveId:2,gear:[11]})
  const mirror=opponents(s).find(u=>u.id===student.id)
  assert.equal(mirror.moveId,2)
  assert.deepEqual(actor(mirror).tags,['球场','唱跳'])
  assert.deepEqual(mirror.gear,[11])
  assert.notEqual(mirror.gear,student.gear)
  student.pos=48
  assert.equal(opponents(s).some(u=>u.id===student.id),false)
})

test('理发能补足第八位唱跳主力，剪掉后失效。强化候选跟随当前羁绊',()=>{
  const s=plan()
  const singers=heroes.filter(h=>h.tags.includes('唱跳')).slice(0,7)
  s.squad=singers.map((h,i)=>piece(s,h.id,i*8%48+Math.floor(i/6)))
  const u=piece(s,0,11)
  u.hair='唱跳'
  s.squad.push(u)
  assert.equal(bonds(s.squad).唱跳,8)
  u.hair='功夫'
  assert.equal(bonds(s.squad).唱跳,7)
  s.squad=[u]
  const offered=new Set()
  for(let seed=1;seed<=80;seed++){
    const option=perks[draft({...s,seed})[1]]
    offered.add(option.tag||option.selector)
  }
  assert.ok(offered.has('功夫'))
  assert.ok(!offered.has('中分'))
})
