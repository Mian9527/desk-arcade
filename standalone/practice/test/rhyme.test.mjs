import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'
import {createLiveScore} from '../live/score.mjs'

test('双倍押韵平面逐击显示伤害，尾拍才扩开心形音浪，回拖不累积',()=>{
  const plan=effectPlan(sample(21).after.fight)
  const points=Array.from({length:48},(_,i)=>({x:i%8*100,y:Math.floor(i/8)*100,w:100,h:100}))
  const render=t=>{
    const ops=[]
    const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>{
      assert.ok(args.every(v=>typeof v!=='number'||Number.isFinite(v)))
      ops.push([k,...args])
    })})
    drawBeat(c,plan,points,t)
    return ops
  }
  const labels=t=>render(t).filter(([key])=>key==='fillText').map(([,value])=>value)
  const start=render(.23)
  assert.deepEqual(labels(.23),[])
  for(const h of plan.rhyme)assert.deepEqual(labels(h.end+.01),['−'+h.damage])
  assert.ok(render(.88).filter(([op])=>op==='bezierCurveTo').length>=4)
  assert.deepEqual(render(.23),start)
})

test('双倍押韵按每个目标实际命中配色，首击击倒不补发，重放逐击扣血',()=>{
  for(const fragile of [false,true]){
    const {before,after}=JSON.parse(JSON.stringify(sample(21)))
    if(fragile)before.fight.units.find(u=>u.uid===after.fight.fx[1].target).hp=1
    const result=step(before,'tick')
    if(!fragile)assert.deepEqual(result,after)
    const score=createLiveScore(before,result)
    const a=score.at(.2).casts.find(a=>a.moveId===21)
    const hits=a.fx.filter(e=>e.type==='wave')
    assert.equal(hits.length,fragile?3:4)
    assert.equal(new Set(hits.map(e=>e.target)).size,2)
    const plan=effectPlan(result.fight)
    assert.deepEqual(plan.rhyme.map(h=>h.blue),fragile?[false,false,true]:[false,true,false,true])
    for(const [i,h] of plan.rhyme.entries()){
      const time=a.at[a.fx.indexOf(hits[i])]
      assert.ok(Math.abs(time-a.start-(a.finish-a.start)*h.end)<.0011)
      const hp=t=>score.at(t).units.get(h.event.target).hp
      assert.equal(hp(time-.001)-hp(time),h.event.n)
    }
  }
})
