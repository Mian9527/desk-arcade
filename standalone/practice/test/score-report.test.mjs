import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import {beatDetails} from '../broadcast.mjs'
import {beatReport,effectPlan} from '../effects.mjs'

// 自由排练实录 4039655719。唱跳谱点名七人，第六拍仍有六人在场。
function rehearsal(tag='唱跳'){
  let s=start('score-report',4039655719,'studio')
  for(const [action,input] of [['pick',0],['eight',tag],['switchMove',[18,26]],['setBoss',12]])
    s=step(s,action,input)
  if(tag==='球场')s=step(s,'move',[18,11])
  return step(s,'fight')
}
function until(s,n){
  while(s.phase==='battle'&&s.fight.beat<n)s=step(s,'tick')
  assert.equal(s.fight.beat,n)
  return s
}

test('第六拍唱跳谱的扣能与队长回能在战报、单人明细和飘字中使用各自的正负号',()=>{
  const third=until(rehearsal(),3)
  const sixth=until(third,6).fight
  const log=beatDetails(sixth)
  assert.ok(log.includes('能量 −360'))
  assert.equal(log.match(/能量 −60/g)?.length,6)
  const drain=effectPlan({...sixth,fx:sixth.fx.filter(e=>e.type==='energy')})
  assert.equal(drain.labels[0].label,'能−60')
  const cue=effectPlan(step(third,'cue').fight)
  assert.match(cue.main.summary,/能量 \+\d+/)
  assert.match(cue.labels[0].label,/^能\+\d+$/)
})

test('唱跳谱和读谱人同拍的普攻各记一笔，播放到一半只报告已经命中的目标',()=>{
  const sixth=until(rehearsal(),6).fight
  const rows=beatReport(sixth).filter(r=>r.actor==='读谱人')
  assert.deepEqual(rows.map(r=>[r.title,r.summary,r.targets.length]),[
    ['唱跳谱','能量 −360',6],['普攻','65 伤害',1]
  ])
  const partial=effectPlan({...sixth,fx:sixth.fx.slice(0,3)})
  assert.equal(partial.main.summary,'能量 −120')
  assert.deepEqual(partial.labels.map(t=>t.label),['能−60','能−60'])
})

test('第三拍篮球风暴和换招同屏，Q 与击倒读谱人都单独记录追击中断',()=>{
  const third=until(rehearsal('球场'),3)
  const report=beatReport(third.fight)
  assert.deepEqual(report.slice(0,2).map(r=>[r.actor,r.title,r.summary]),[
    ['篮球练习生','篮球风暴','240 伤害 · 回复 6'],
    ['篮球练习生','两年半降临','292 伤害 · 退场 1 人']
  ])
  const cue=beatReport(step(third,'cue').fight)
  assert.equal(cue[0].title,'只因铁山靠')
  const knockout=beatReport(until(third,5).fight)
  const finisher=knockout.find(r=>r.title==='万球归宗')
  assert.equal(finisher.targets[0].text,'−28 · 退场')
  const calls=[report,cue,knockout].map(rows=>rows.find(r=>r.type==='scoreCall'))
  assert.deepEqual(calls.map(r=>[r.actor,r.title,r.summary,r.targets.length]),[
    ['读谱人','远射谱 · 第6拍落下','锁定 1 人',0],
    ['读谱人','远射谱 · 救场打断','第 6 拍不再追击',0],
    ['读谱人','读谱人退场 · 追击中断','第 6 拍不再追击',0]
  ])
})
