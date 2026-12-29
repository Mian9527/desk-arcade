import test from 'node:test'
import assert from 'node:assert/strict'
import {piece} from '../roster.mjs'
import {start,step} from '../rules.mjs'

test('同拍两次施法各自只包含本次的效果，普攻不计入施法',()=>{
  const s=step(start('两人开盾',127),'pick',0)
  s.squad=[piece(s,9,19),piece(s,9,27),piece(s,9,11)]
  s.rival.spots=[]
  s.rival.line=[{uid:-1,id:9,pos:20,star:3,gear:[]}]
  const b=step(s,'fight')
  b.fight.units[0].mp=b.fight.units[1].mp=100
  const {fx}=step(b,'tick').fight
  assert.equal(fx.filter(e=>e.type==='skill').length,2)
  assert.equal(fx.filter(e=>['hit','crit'].includes(e.type)).length,2)
  for(const [i,e] of fx.entries())if(e.type==='skill'){
    assert.equal(e.span,1)
    assert.equal(fx[i+1].type,'shield')
    assert.equal(fx[i+1].source,e.source)
  }
})

test('合拍、救场和临时赛制都提供效果范围，包括无人中招的空效果',()=>{
  const s=step(start('切换镜头',2),'pick',0)
  s.squad[0].pos=18
  s.rival.line=[{uid:-1,id:9,pos:20,star:3,gear:[]}]
  s.rival.spots=[]
  s.rival.twist=5
  const b=step(s,'fight')
  b.fight.beat=3
  const cue=step(b,'cue').fight.fx
  assert.equal(cue[0].type,'cue')
  assert.equal(cue[0].span,cue.length-1)
  const pair=step(b,'tick')
  const duo=pair.fight.fx[0]
  assert.equal(duo.type,'duet')
  assert.ok(duo.span>0)
  assert.equal(step(pair,'tick').fight.fx[0].span,0)
})

test('救场充能显示受能量上限限制的实际增量',()=>{
  const s=step(step(start('接近满能',414),'pick',2),'fight')
  s.fight.beat=3
  const [a,b]=s.fight.units
  a.mp=93
  b.mp=100
  const {fx}=step(s,'cue').fight
  assert.equal(fx.find(e=>e.type==='energy'&&e.target===a.uid).n,7)
  assert.equal(fx.find(e=>e.type==='energy'&&e.target===b.uid).n,0)
})
