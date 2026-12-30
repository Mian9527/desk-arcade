import test from 'node:test'
import assert from 'node:assert/strict'
import { step, start } from '../rules.mjs'
import { record, history } from '../archive.mjs'
import { pilot } from './pilot.mjs'

test('再来亿遍的两次救场分到第 4、5 拍，记录能沿同一赛程复盘',()=>{
  const first=start('双救场',1,'rush',0)
  const captain=step(first,'pick',0)
  const log=[record(null,first,'start'),record(first,captain,'pick',0)]
  let current=captain
  const accept=({state,action,input})=>{
    log.push(record(current,state,action,input))
    current=state
  }
  const cues=[]
  for(const row of pilot(captain,{limit:2,perkSlot:2})){
    accept(row)
    if(current.month!==2)continue
    if(row.action==='cue')cues.push([current.fight.beat,current.fight.cues])
    if(current.phase==='result')break
  }
  assert.ok(current.perks.includes('encore'))
  assert.deepEqual(cues,[[4,1],[5,0]])
  assert.deepEqual(history(log,current.seq).at(-1),JSON.parse(JSON.stringify(current)))
})

test('每日第三项强化可获得再来亿遍，后五场各按两次救场',()=>{
  const first=step(start('每日双救场',20261229,'daily',0),'pick',1)
  const cueBeats=Array.from({length:10},()=>[])
  for(const {state,action} of pilot(first,{perkSlot:2})){
    if(action==='cue')cueBeats[state.month-1].push(state.fight.beat)
  }
  assert.deepEqual(cueBeats,Array.from({length:10},(_,i)=>i<5?[4]:[4,5]))
})

test('六种单机模式清空运行状态后逐步还原，包括电脑走位、救场、触发和结算',()=>{
  for(const mode of ['rush','daily','tour','endless','studio','brawl']){
    const first=start('unique',905,mode)
    const second=step(first,'pick',1)
    const frames=[first,second]
    const log=[record(null,first,'start'),record(first,second,'pick',1)]
    for(const {state,action,input} of pilot(second)){
      log.push(record(frames.at(-1),state,action,input))
      frames.push(state)
    }
    assert.equal(frames.at(-1).phase,'end')
    const records=JSON.parse(JSON.stringify(log))
    assert.deepEqual(history(records,log.length-1),JSON.parse(JSON.stringify(frames)))
    assert.throws(()=>history(records.slice(1),log.length-1))
    assert.throws(()=>history(records.slice(0,-1),log.length-1))
    records[4].action='sell'
    assert.throws(()=>history(records,log.length-1))
  }
})

test('实战失利后重拍，前一条录像和换阵后的第一拍都能独立还原',()=>{
  let s=start('second-take',2570664812,'rush',2)
  const frames=[s],log=[record(null,s,'start')]
  const run=(action,input=0)=>{
    const prev=s
    s=step(prev,action,input)
    frames.push(s);log.push(record(prev,s,action,input))
  }
  const fight=()=>{
    run('fight')
    while(s.phase==='battle')run('tick')
  }
  run('pick',2)
  fight()
  run('next');run('route',2);run('spot',1);run('perk',1)
  const saved=s
  fight()
  assert.ok(!s.fight.won&&s.beforeFight)
  run('retake')
  assert.equal(s.hp,saved.hp)
  assert.equal(s.gold,saved.gold)
  run('train');run('deploy',[2,19]);run('fight');run('tick')
  const restored=history(JSON.parse(JSON.stringify(log)),s.seq)
  assert.deepEqual(restored,JSON.parse(JSON.stringify(frames)))
  const index=log.findIndex(entry=>entry.action==='retake')
  assert.equal(restored[index-1].phase,'result')
  assert.equal(restored[index].phase,'plan')
  assert.equal(restored[index].retake,false)
})
