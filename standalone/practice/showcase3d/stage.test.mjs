import test from 'node:test'
import assert from 'node:assert/strict'
import {buildMatch} from './match.mjs'
import {createTimeline} from './timeline.mjs'
import {saveTape,readTape} from './tape.mjs'

test('首场镜像战留足出手节拍，暂停逐拍仅推进一拍，回看从相同行动重放',()=>{
  const m=buildMatch()
  const timer=createTimeline(m)
  const open=timer.read()
  assert.equal(open.frame,m.frames[0])
  assert.equal(open.t,0)
  assert.ok(open.playing)
  assert.ok(open.total>=25&&open.total<=35)
  timer.toggle()
  timer.advance(100)
  assert.equal(timer.read().time,0)
  timer.step()
  assert.deepEqual([timer.read().index,timer.read().t,timer.read().playing],[0,1,false])
  timer.step()
  assert.equal(timer.read().frame,m.frames[1])
  timer.rate(.5)
  timer.toggle()
  const wall=timer.read().time
  timer.advance(.2)
  assert.ok(Math.abs(timer.read().time-wall-.1)<1e-6)
  timer.rate(2)
  timer.advance(100)
  assert.ok(timer.read().ended)
  assert.equal(timer.read().t,1)
  timer.restart()
  assert.equal(timer.read().frame,m.frames[0])
  assert.equal(timer.read().t,0)
})

test('样板战录像保留所有动作、结果及每拍状态，打乱、缺帧或错版本时拒绝播放',()=>{
  const m=buildMatch()
  const source=saveTape(m)
  const copy=readTape(source)
  assert.deepEqual(copy,JSON.parse(JSON.stringify(m)))
  for(const edit of [o=>o.frames.splice(2,1),o=>o.frames.reverse(),o=>o.frames[3].after.units[0].hp++,o=>o.v++]){
    const data=JSON.parse(source)
    edit(data)
    assert.throws(()=>readTape(JSON.stringify(data)),/录像/)
  }
})
