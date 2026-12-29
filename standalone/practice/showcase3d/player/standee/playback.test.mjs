import {test} from 'node:test'
import assert from 'node:assert/strict'
import {clock} from './playback.mjs'

test('同一技能可暂停、拖到空中再续播，连按不能叠加，返回后能从头再放',()=>{
  const p=clock(2.5)
  assert.equal(p.active,false)
  assert.ok(p.start(100))
  assert.equal(p.tick(600),.2)
  assert.equal(p.start(900),false)
  p.pause(1100)
  assert.equal(p.tick(2000),.4)
  p.seek(.72)
  assert.equal(p.tick(2500),.72)
  p.resume(2600)
  assert.equal(p.tick(3000),.88)
  assert.equal(p.tick(3400),1)
  assert.equal(p.playing,false)
  assert.ok(p.start(3500))
  assert.equal(p.tick(3500),0)
  p.stop()
  assert.equal(p.active,false)
})
