import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'

test('爆米花返场两端试招一致，先炸敌群再治疗三人，溢出转盾',()=>{
  const {before,after}=sample(36,'duet',31)
  assert.deepEqual(sample(39,'duet',31).after,after)
  assert.deepEqual(step(before,'tick'),after)
  const a=createLiveScore(before,after).beats[0].actions.find(a=>a.type==='duet')
  const hits=a.fx.filter(e=>e.type==='seed')
  assert.equal(hits.length,4)
  assert.equal(new Set(a.fx.filter(e=>e.type==='heal').map(e=>e.target)).size,3)
  assert.ok(a.fx.some(e=>e.type==='shield'&&e.n>0))
  assert.ok(a.at[a.fx.indexOf(hits.at(-1))]<=a.at[a.fx.findIndex(e=>e.type==='heal')])
  assert.ok(a.popReturn)
})

test('爆米花返场平面命中才显示伤害，治疗和护盾各自结算，回拖可重绘',()=>{
  const {after}=sample(36,'duet',31)
  const plan=effectPlan(after.fight,'full')
  const points=Array.from({length:48},(_,i)=>({x:i%8*100+50,y:Math.floor(i/8)*100+50,w:100,h:100}))
  function frame(t){
    const ops=[],labels=[]
    const c=new Proxy({globalAlpha:1,fillText:s=>labels.push(s)},{get:(o,k)=>o[k]??((...args)=>{
      assert.ok(!args.some(x=>typeof x==='number'&&!Number.isFinite(x)))
      ops.push([k,...args])
    })})
    drawBeat(c,plan,points,t)
    return {ops,labels}
  }
  const flight=frame(.59)
  assert.deepEqual(flight.labels,[])
  assert.ok(frame(.69).labels.every(s=>s.startsWith('−')))
  assert.deepEqual(frame(.86).labels.filter(s=>!s.startsWith('−')),['+76','+76','+16','盾+60'])
  assert.deepEqual(frame(.59),flight)
  assert.ok(!frame(1).ops.some(([op])=>op==='bezierCurveTo'))
})
