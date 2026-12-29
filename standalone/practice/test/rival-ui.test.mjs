import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import {table,result,rivalList,scouting} from '../table.mjs'
import {face} from '../ui.mjs'
import {build} from '../portable.cjs'
import {opponents,actor} from '../rivals.mjs'
import {gear} from '../gear.mjs'
import {heroes} from '../roster.mjs'

const open=()=>step(start('rival-ui',25,'studio'),'pick',0)
const ui={view:'3d',speed:1,earned:new Set()}
test('镜像侦察跟随队长战前换招，保留头像并展示实际技能说明',()=>{
  const s=step(open(),'setBoss',8)
  const captain=s.squad.find(u=>u.captain)
  const ultimate=heroes.find(h=>h.skill==='两年半降临')
  const next=step(s,'switchMove',[captain.pos,ultimate.id])
  const owner=state=>scouting(state).split('<article>').find(row=>row.includes('<b>'+heroes[0].name+'</b>'))
  assert.ok(owner(s).includes(heroes[0].skill))
  assert.ok(owner(next).includes(face(0)))
  assert.ok(owner(next).includes(ultimate.skill))
  assert.ok(owner(next).includes(ultimate.desc))
  assert.ok(!owner(next).includes(heroes[0].skill))
})

test('侦察用当前镜像的真实站位、星级与成装，每次打开都与敌方棋盘一致',()=>{
  let s=step(open(),'setBoss',8)
  s=step(s,'craft',[0,1])
  s=step(s,'equip',[8,s.squad[1].pos])
  const target=opponents(s).find(u=>u.gear.length)
  assert.ok(target)
  const before=JSON.stringify(s)
  for(const view of ['2d','3d']){
    assert.match(table(s,{...ui,view,selected:s.squad[1].pos}),/data-act="scoutRival"/)
  }
  const owner=state=>scouting(state).split('<article>').find(row=>row.includes(gear[target.gear[0]].name))
  const card=owner(s)
  assert.ok(card.includes(actor(target).name))
  assert.ok(card.includes(gear[target.gear[0]].text))
  assert.ok(card.includes('★★'))
  const moved=step(s,'move',[s.squad[1].pos,0])
  assert.ok(owner(moved).includes('第 8 列 · 第 1 行'))
  assert.equal(JSON.stringify(s),before)
})

test('读谱人选择卡、棋盘与离线版使用同一张独立印刷面',()=>{
  assert.match(rivalList(open()),/data-act="setBoss:12"[\s\S]*读谱人/)
  assert.match(face(54),/art\/u54\.svg/)
  const html=build()
  const bundle=JSON.parse(html.match(/id="bundle">([\s\S]*?)<\/script>/)[1])
  assert.ok(bundle.images['art/u54.svg'])
})

test('第 3 拍显示点名名单与剩余窗口，录像不诱导操作，救场结果留到结算',()=>{
  let s=step(step(open(),'setBoss',12),'fight')
  while(s.phase==='battle'&&s.fight.beat<3)s=step(s,'tick')
  assert.equal(s.fight.scoreCall.status,'warning')
  const target=s.fight.units.find(u=>u.uid===s.fight.scoreCall.targets[0])
  assert.ok(target)
  for(const view of ['2d','3d']){
    const markup=table(s,{...ui,view})
    assert.match(markup,/按 Q 打断/)
    assert.match(markup,/还剩 3 拍/)
    assert.ok(markup.includes('已锁定'))
    assert.ok(markup.includes('scoreTarget'))
    assert.ok(markup.split('role="status"').at(-1).includes(actor(target).name))
    assert.doesNotMatch(table(s,{...ui,view,watching:true}),/按 Q 打断/)
  }
  assert.match(table(s,{...ui,expanded:true}),/<small>Q 打断 · 3 拍<\/small>/)
  assert.match(table(s,{...ui,expanded:true,watching:true}),/<small>已锁定 · 3 拍<\/small>/)
  s=step(s,'cue')
  assert.match(table(s,ui),/救场打断/)
  while(s.phase==='battle')s=step(s,'tick')
  assert.match(result(s,ui),/救场打断/)
})
