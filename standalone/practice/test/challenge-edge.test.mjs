import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import {history,record} from '../archive.mjs'

test('轻装上阵：拖入第三张完成升星，异种融合也要退回副本的装备',()=>{
  // 这个赛程首店的第 1、4 张恰好都是队长。
  let s=step(start('light',7,'tour',0,5),'pick',0)
  s=step(s,'buy',0)
  s=step(s,'equip',[0,17])
  s=step(s,'equip',[0,48])
  s=step(s,'deploy',[3,18])
  const captain=()=>s.squad.find(u=>u.captain)
  assert.equal(captain().pos,18)
  assert.equal(captain().star,2)
  assert.deepEqual(captain().gear,[0])
  assert.deepEqual(s.bag,[1])
  s=step(s,'equip',[0,27])
  s=step(s,'fuse',[18,27])
  assert.equal(s.squad.length,1)
  assert.deepEqual(captain().gear,[0])
  assert.deepEqual(s.bag,[1])
  assert.throws(()=>step(s,'equip',[0,18]),/满/)
  s=step(s,'swapGear',[0,18,0])
  assert.deepEqual(captain().gear,[1])
  assert.deepEqual(s.bag,[0])
  s=step(s,'remove',[18,0])
  s=step(s,'craft',[0,1])
  s=step(s,'equip',[0,18])
  assert.equal(s.bag.length,0)
  assert.equal(captain().gear.length,1)
  assert.ok(captain().gear[0]>=10)
})

test('第 20 层外景败场读档重拍，保留通告、装备和对手，换装再战直到人气归零',()=>{
  const notices=new Set()
  for(const seed of [1,2,3]){
    let s=start('retake-'+seed,seed,'tour',0,20)
    const frames=[s],log=[record(null,s,'start')]
    const act=(action,input)=>{
      const prev=s
      s=step(prev,action,input)
      frames.push(s)
      log.push(record(prev,s,action,input))
    }
    const replay=()=>history(JSON.parse(JSON.stringify(log)),log.length-1)
    const play=()=>{
      act('fight')
      while(s.phase==='battle')act('tick')
    }
    act('pick',0)
    play()
    act('next')
    act('route',s.routes.indexOf(11))
    act('spot',1)
    act('move',[17,48])
    act('equip',[0,27])
    act('challenge')
    const before=s
    notices.add(before.embargo)
    play()
    assert.equal(s.fight.won,false)
    s=replay().at(-1)
    act('retake')
    for(const key of ['embargo','gold','hp','score','seed','shop','bag','squad','rival','risk']){
      assert.deepEqual(s[key],before[key],key)
    }
    assert.throws(()=>step(s,'equip',[0,27]),/满/)
    act('swapGear',[0,27,0])
    assert.deepEqual(s.squad.find(u=>u.pos===27).gear,[1])
    assert.equal(s.bag[0],0)
    act('reroll')
    assert.equal(s.embargo,before.embargo)
    assert.equal(before.gold-s.gold,s.embargo===1?4:3)
    play()
    assert.throws(()=>step(s,'retake'))
    while(s.phase!=='end'){
      if(s.phase==='plan')play()
      else if(s.phase==='result')act('next')
      else if(s.phase==='route')act('route',0)
      else if(s.phase==='perk')act('perk',0)
      else assert.fail(s.phase)
    }
    assert.equal(s.hp,0)
    assert.deepEqual(replay(),JSON.parse(JSON.stringify(frames)))
  }
  assert.deepEqual(notices,new Set([0,1,2]))
})
