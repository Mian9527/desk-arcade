import test from 'node:test'
import assert from 'node:assert/strict'
import {step,start} from '../rules.mjs'
import {dropPreview} from '../table.mjs'

const open=()=>step(start('test',17,'rush'),'pick',0)

test('落子提示复用实战射程和合拍顺序，不改变随机数、金币或原阵容',()=>{
  const s=open()
  const saved=structuredClone(s)
  const p=dropPreview(s,'move',[17,18])
  assert.match(p.text,/鹅来运转/)
  assert.match(p.text,/4 拍/)
  assert.ok(p.links.includes('<line'))
  assert.ok(p.area.includes(21))
  const trial=step(step(s,'move',[17,18]),'fight')
  assert.deepEqual(p.targets,trial.fight.units.filter(u=>u.side&&p.area.includes(u.pos)).map(u=>u.pos))
  assert.deepEqual(s,saved)
})

test('拖招募卡升星、换下场、拒绝满场空格，取消预览无需回滚',()=>{
  const s=open()
  s.shop=[0,0,1,2,3]
  const full=step(s,'deploy',[0,1])
  assert.throws(()=>dropPreview(full,'deploy',[2,8]),/上场人数/)
  const star=dropPreview(full,'deploy',[1,18])
  assert.match(star.text,/★{2}/)
  const off=dropPreview(full,'move',[1,48])
  assert.match(off.text,/候场/)
  assert.deepEqual(off.targets,[])
  const replace=dropPreview(full,'deploy',[2,1])
  assert.match(replace.text,/鸡皇/)
  assert.equal(full.gold,9)
  assert.equal(full.merges,0)
  assert.equal(full.seq,2)
})
