import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'

const BOARD_CELLS=48
const SAMPLE_TIMES=[.42,.72,.84,.42]
const ZZZ_COUNTS=[0,1,2,0]
const ZZZ_TEXT='Zzz'

function boardPoints(){
  return Array.from({length:BOARD_CELLS},(_,i)=>({
    x:i%8*100+50,y:Math.floor(i/8)*100+50,w:100,h:100
  }))
}

function snoozeFight(){
  const fight=sample(33).after.fight
  if(!fight)throw Error('再睡五分试招缺少战斗局面')
  return structuredClone(fight)
}

function zzzCount(plan,points,t){
  const words=[]
  const c=new Proxy({fillText:v=>words.push(v)},{get:(o,k)=>o[k]??(()=>{})})
  drawBeat(c,plan,points,t)
  return words.filter(word=>word===ZZZ_TEXT).length
}

test('再睡五分平面 Zzz 跟随实际眩晕，回拖可复现，移除 stun 不显示',()=>{
  const fight=snoozeFight()
  const saved=structuredClone(fight)
  const plan=effectPlan(fight,'full')
  const points=boardPoints()
  const read=t=>zzzCount(plan,points,t)
  assert.deepEqual(SAMPLE_TIMES.map(read),ZZZ_COUNTS)
  assert.deepEqual(fight,saved)
  const events=structuredClone(plan.main.events)
  plan.main.events=plan.main.events.filter(e=>e.type!=='stun')
  assert.equal(read(.84),0)
  plan.main.events=events
  assert.equal(read(.84),2)
})
