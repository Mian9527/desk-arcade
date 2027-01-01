import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'
import {createLiveScore} from '../live/score.mjs'

test('一粒顶两袋按两个队友的真实回复量显示治疗，重绘不重复孵鸡',()=>{
  const {before,after}=sample(36,'skill')
  const plan=effectPlan(after.fight,'full')
  const saved=structuredClone(after.fight)
  const a=createLiveScore(before,after).beats[0].actions.find(a=>a.type==='cast')
  const heals=a.fx.filter(e=>e.type==='heal'),eggs=a.fx.filter(e=>e.type==='egg')
  assert.deepEqual(heals.map(e=>e.target),[10,11])
  assert.equal(new Set(eggs.map(e=>e.target)).size,2)
  const points=Array.from({length:48},(_,i)=>({x:i%8*100+50,y:Math.floor(i/8)*100+50,w:100,h:100}))
  function frame(t){
    const ops=[],labels=[]
    const c=new Proxy({globalAlpha:1,createLinearGradient:()=>({addColorStop(){}}),fillText:s=>labels.push(s)},{get:(o,k)=>o[k]??((...args)=>{
      assert.ok(!args.some(x=>typeof x==='number'&&!Number.isFinite(x)))
      ops.push([k,...args])
    })})
    drawBeat(c,plan,points,t)
    return {ops,labels}
  }
  const flight=frame(.46)
  assert.deepEqual(flight.labels,[])
  assert.deepEqual(frame(.81).labels,heals.map(e=>'+'+e.n))
  assert.deepEqual(frame(.46),flight)
  assert.deepEqual(after.fight,saved)
})
