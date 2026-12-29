import test from 'node:test'
import assert from 'node:assert/strict'
import {buildMatch} from '../match.mjs'
import {readTape,saveTape} from '../tape.mjs'
import {createScore} from './score.mjs'

test('还原十八拍镜像战，开局八对八，最后一拍仅剩 56 血队长和两只援兵',()=>{
  const m=readTape(saveTape(buildMatch(23)))
  const score=createScore(m)
  assert.deepEqual(score.at(0).alive,[8,8])
  assert.equal(score.beats.length,18)
  for(const [index,b] of score.beats.entries()){
    assert.equal(b.start,index?score.beats[index-1].end:0)
    assert.ok(b.end>b.start)
    assert.deepEqual(b.actions.flatMap(a=>a.fx),m.frames[index].fx)
    assert.deepEqual([...score.at(b.end).units.values()],m.frames[index].after.units)
  }
  const end=score.at(score.duration)
  assert.equal(end.ended,true)
  assert.equal(end.units.get(9).hp,56)
  assert.equal([...end.units.values()].filter(u=>u.hp>0&&u.summon).length,2)
  assert.deepEqual(end.alive,[1,0])
  assert.deepEqual(score.at(-2),score.at(0))
  assert.deepEqual(score.at(score.duration+1),end)
})

test('按事件发生时刻结算生命、退场和孵化，回拖不再出现被击倒的模型',()=>{
  const match=buildMatch(23)
  const original=structuredClone(match)
  const s=createScore(match)
  for(const b of s.beats){
    const before=b.frame.before.units,after=b.frame.after.units
    const final=s.at(b.end-.001)
    assert.deepEqual(b.events.map(e=>[e.type,e.n,e.target,e.to]),b.frame.fx.map(e=>[e.type,e.n,e.target,e.to]))
    assert.deepEqual([...final.units.values()].map(u=>[u.uid,u.hp,u.pos,u.mp,u.shield]),after.map(u=>[u.uid,u.hp,u.pos,u.mp,u.shield]))
    const times=b.events.map(e=>e.time)
    assert.deepEqual(times,times.toSorted((a,b)=>a-b))
    for(const e of b.events){
      assert.equal(s.at(e.time).events.includes(e),true)
      if(e.type==='out'){
        assert.equal(s.at(e.time).units.get(e.target).hp,0)
        assert.ok(s.at(e.time-.001).units.get(e.target).hp>0)
      }
      if(e.type==='egg'&&!before.some(u=>u.uid===e.target)){
        assert.equal(s.at(e.time-.001).units.has(e.target),false)
        assert.equal(s.at(e.time).units.get(e.target).pos,e.to)
      }
    }
  }
  const shot=s.beats.at(-1).actions.at(-1)
  assert.equal(s.at(shot.impact-.001).alive[1],1)
  assert.equal(s.at(shot.impact).alive[1],0)
  assert.equal(s.at(shot.impact-.001).alive[1],1)
  assert.deepEqual(match,original)
})

test('同拍施法错开，六次队长暴扣均先转两圈升空再锁定下砸，合拍不变',()=>{
  const score=createScore(buildMatch(23))
  const moves=score.beats.flatMap(b=>b.actions).filter(a=>a.type==='duet'||a.type==='cast')
  assert.equal(moves.length,31)
  const dunks=moves.filter(a=>a.kind==='dunk')
  assert.deepEqual(dunks.map(a=>a.uid),[-1,9,9,-1,9,9])
  assert.equal(moves[1].fx[0].text,'球里怎么有鸡')
  for(const [i,a] of moves.entries()){
    assert.ok(!i||moves[i-1].finish<=a.start)
    const times=[a.start,a.rise,a.peak,a.release,a.impact,a.returnAt,a.finish]
    const phases=['charge','rise','lock','release','impact','return']
    for(const [k,phase] of phases.entries()){
      assert.ok(times[k]<times[k+1])
      const ctx=score.at(times[k])
      assert.equal(ctx.focus,a)
      assert.equal(ctx.phase,phase)
    }
    if(a.dunk)assert.equal(a.fx.find(e=>e.type==='ball').to,a.to)
    assert.equal(a.at.length,a.fx.length)
    assert.ok(a.at.every((n,j)=>n>=a.release&&n<=a.returnAt&&(!j||n>=a.at[j-1])))
  }
  assert.ok(dunks.at(-1).finish-dunks.at(-1).start>2)
  assert.equal(score.at(score.duration).focus,null)
})
