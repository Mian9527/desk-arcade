import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import {header,dossier,teamInfo} from '../table.mjs'
import {heroes} from '../roster.mjs'
import {growthPanel} from '../growth-panel.mjs'

const opening=()=>step(start('qa-grow',123,'tour'),'pick',0)

test('养成入口仅在战前出现，复盘禁用养成',()=>{
  const s=opening()
  assert.match(header(s,{}),/data-act="growth"/)
  assert.doesNotMatch(header(s,{watching:true}),/data-act="growth"/)
  assert.doesNotMatch(header(step(s,'fight'),{}),/data-act="growth"/)
})

test('战场人物资料展示新招和实际持有人，保留原本职业',()=>{
  const s=opening()
  const u={...s.squad[0],moveId:1}
  const html=dossier(s,u)
  assert.ok(html.includes(heroes[0].name)&&html.includes(heroes[0].role))
  assert.ok(html.includes(heroes[1].skill)&&html.includes(heroes[1].desc))
  assert.ok(!html.includes(heroes[0].skill))
})

test('战前显示队长练习进度，满两年半可自行选择终招',()=>{
  const s=opening()
  const early=growthPanel(s,{})
  assert.match(early,/1 \/ 30 月/)
  assert.ok(early.includes('两年半降临'))
  const ultimate=heroes.find(h=>h.skill==='两年半降临')
  assert.ok(!early.includes('data-act="switchMove:'+ultimate.id+'"'))
  const studio=step(start('qa-studio',123,'studio'),'pick',0)
  const full=growthPanel(studio,{})
  assert.match(full,/完全体/)
  assert.ok(full.includes('data-act="switchMove:'+ultimate.id+'"'))
})

test('异种融合预览告知退场、费用、装备和概率；切换目标不可牺牲队长',()=>{
  const s=opening()
  const [lead,donor]=s.squad
  const html=growthPanel(s,{tab:1,target:lead.pos,donor:donor.pos})
  assert.ok(html.includes(heroes[donor.id].skill))
  assert.match(html,/50%/)
  assert.match(html,/退场/)
  assert.match(html,/装备/)
  assert.match(html,/2 金/)
  assert.match(html,/data-act="fuse"/)
  assert.doesNotMatch(growthPanel(s,{tab:1,target:donor.pos}),/data-act="fuse"/)
})

test('转队面板列出对手、费用和技能；签约后不能重复签约',()=>{
  const s=step(start('qa-fan',123,'studio'),'pick',0)
  const fan=heroes[s.fan.id]
  const html=growthPanel(s,{tab:2})
  assert.ok(html.includes(fan.name)&&html.includes(fan.skill)&&html.includes((fan.cost+1)+' 金'))
  assert.match(html,/data-act="convert"/)
  assert.doesNotMatch(growthPanel(step(s,'convert'),{tab:2}),/data-act="convert"/)
})

test('排练支付融合费用后阵容页同步余额，不能重复融合',()=>{
  const s=step(start('qa-money',123,'studio'),'pick',0)
  const [lead,buddy]=s.squad
  const fused=step(s,'fuse',[lead.pos,buddy.pos])
  assert.match(teamInfo(fused,{}),/48 金/)
  assert.doesNotMatch(growthPanel(fused,{target:lead.pos,tab:1}),/data-act="fuse"/)
})
