import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import * as growth from '../growth.mjs'

const open=(mode='tour',leader=0,seed=92)=>step(start('growth',seed,mode),'pick',leader)
test('按赛程分配首月训练进度，开场两名都受训',()=>{
  for(const [mode,months] of Object.entries({tour:1,endless:1,rush:3,daily:3,studio:30})){
    const s=open(mode)
    assert.ok(s.squad.every(u=>u.months===months),mode)
  }
})
test('预览不抽签，融合退回供体装备、保留站位与本命并记录抽签结果',()=>{
  const s=step(open(),'equip',[0,27])
  const before=structuredClone(s)
  const result=growth.fusionPreview(s,17,27)
  assert.deepEqual(s,before)
  assert.equal(result.options[0],11)
  assert.equal(result.options.length,2)
  const fused=step(s,'fuse',[17,27])
  assert.deepEqual(fused,step(s,'fuse',[17,27]))
  assert.equal(fused.gold,8)
  assert.deepEqual(fused.bag,[1,0])
  assert.equal(fused.squad.length,1)
  assert.equal(fused.squad[0].pos,17)
  assert.ok(result.options.includes(fused.fusion.move))
  const u=fused.squad[0]
  assert.deepEqual(growth.moves(u),[0,fused.fusion.move])
  assert.equal(u.moveId??u.id,0)
  assert.throws(()=>step(s,'fuse',[27,17]),/队长/)
  assert.throws(()=>step(s,'fuse',[17,17]))
  assert.throws(()=>step(step(s,'buy',0),'fuse',[17,48]),/不同/)
  assert.throws(()=>step({...s,gold:1},'fuse',[17,27]),/金币/)
})
test('仅能在战前切换已学招式，完全体为队长增加一个可选终招',()=>{
  const s=step(open(),'fuse',[17,27])
  const id=s.fusion.move
  const changed=step(s,'switchMove',[17,id])
  assert.equal(changed.squad[0].moveId,id)
  assert.equal(step(changed,'switchMove',[17,0]).squad[0].moveId,0)
  assert.throws(()=>step(s,'switchMove',[17,growth.finalMove]))
  assert.throws(()=>step(step(s,'fight'),'switchMove',[17,id]))
  const studio=open('studio')
  const [captain,mate]=studio.squad
  assert.ok(growth.moves(captain).includes(growth.finalMove))
  assert.equal(growth.moves(mate).length,1)
  assert.equal(growth.openingEnergy(mate),0)
  assert.equal(growth.openingEnergy({months:30}),20)
  assert.equal(growth.openingEnergy({}),0)
})
test('排练黑粉按种子抽取，仅可付费转队一次，重选搭档不会继承旧招',()=>{
  const s=open('studio')
  const offer=growth.fanPreview(s)
  assert.ok(s.rival.line.some(u=>u.id===offer.id&&u.boss==null))
  const joined=step(s,'convert')
  assert.equal(joined.gold,s.gold-offer.cost)
  assert.equal(joined.transferPos,48)
  assert.throws(()=>step(joined,'convert'))
  const t=step(joined,'fuse',[48,s.squad.find(u=>!u.captain&&u.id!==offer.id).pos])
  const u=step(t,'switchMove',[48,t.fusion.move])
  const recast=step(u,'recast',[48,34])
  assert.deepEqual(growth.moves(recast.squad.at(-1)),[34])
  assert.equal(recast.squad.at(-1).moveId,undefined)
  const reset=step(u,'band',1)
  assert.equal(reset.gold,50)
  assert.equal(growth.fanPreview(reset).id,offer.id)
  assert.ok(reset.squad.every(u=>u.months===30))
  const showcase=step(u,'eight','鸡群')
  assert.equal(showcase.gold,50)
  assert.equal(growth.fanPreview(showcase).id,offer.id)
  assert.ok(showcase.squad.every(u=>u.months===30&&u.rehearsal&&!u.learned))
  assert.equal(showcase.squad.find(u=>u.captain).id,1)
  assert.deepEqual(showcase.perks,['team1'])
})
test('满员黑粉若能直接升星则准入，并保留队长招式、站位、月数与归还多余装备',()=>{
  const s=step(open(),'fuse',[17,27])
  const t=step(s,'switchMove',[17,s.fusion.move])
  t.squad[0].months=6
  t.squad[0].gear=[7,8]
  t.fan={id:0}
  for(let i=0;i<8;i++)t.squad.push({uid:++t.serial,id:10+i,star:1,pos:i+48,gear:[9],months:1})
  assert.throws(()=>step(t,'convert'),/已满/)
  t.squad[1].id=0
  const joined=step(t,'convert')
  assert.deepEqual(joined.squad[0],{...t.squad[0],star:2})
  assert.equal(joined.transferPos,17)
  assert.equal(joined.bag.at(-1),9)
  assert.equal(new Set(joined.squad.map(u=>u.pos)).size,8)
})
test('同角色合并不丢失候场练习进度与已装备招式',()=>{
  const s=open()
  s.squad.push({uid:++s.serial,id:11,pos:48,months:12,learned:[12],moveId:12,star:1,gear:[]})
  s.shop[0]=11
  const u=step(s,'buy',0).squad[1]
  assert.equal(u.pos,27)
  assert.equal(u.months,12)
  assert.equal(u.moveId,12)
  assert.deepEqual(u.learned,[12])
})
test('跨月只训练上场队员，黑粉从胜场名单抽取，签约为裸装一星',()=>{
  let s=step(open('tour',0,0),'buy',0)
  assert.equal(growth.fanPreview(s).id,null)
  s=step(s,'fight')
  while(s.phase==='battle')s=step(s,s.fight.beat===3&&s.fight.cues?'cue':'tick')
  assert.ok(s.fight.won)
  const next=step(s,'next')
  assert.deepEqual(next.squad.map(u=>u.months),[2,2,1])
  assert.deepEqual(next.fan,{id:9,before:3007749457,after:3600561788,pool:[10,9]})
  const plan=step(next,'route',next.routes.findIndex(k=>k<10))
  const signed=step(plan,'convert')
  const fan=signed.squad.find(u=>u.pos===signed.transferPos)
  assert.deepEqual([fan.id,fan.star,fan.gear],[9,1,[]])
  assert.equal(signed.gold,plan.gold-2)
  assert.equal(signed.seed,plan.seed)
  assert.throws(()=>step(signed,'convert'))
})
