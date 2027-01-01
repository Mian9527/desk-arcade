import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'
import {createLiveScore} from '../live/score.mjs'
import {chickenRain} from '../chicken-rain.mjs'

test('全屏鸡幕双向试招按每次落蛋扣血，只有真实破壳记录才显示小鸡',()=>{
  for(const id of [34,35]){
    const {before,after}=sample(id,'duet',24)
    assert.deepEqual(step(before,'tick'),after)
    const plan=effectPlan(after.fight),rain=plan.main.rain
    assert.equal(rain.hits.length,4)
    assert.equal(new Set(rain.hits.map(h=>h.event.target)).size,4)
    assert.equal(rain.births.length,1)
    const score=createLiveScore(before,after),a=score.at(.3).casts.find(a=>a.rain)
    for(const hit of a.rain.hits){
      const t=a.at[hit.i],hp=time=>score.at(time).units.get(hit.event.target).hp
      assert.ok(Math.abs(t-a.start-hit.end*(a.finish-a.start))<.0011)
      assert.equal(hp(t-.001)-hp(t),hit.damage)
    }
    const birth=a.rain.births[0]
    assert.equal(a.at[birth.i],a.at[birth.hit.i])
    const events=a.fx.filter(e=>e!==birth.event)
    assert.equal(chickenRain(events,a.uid,a.target).births.length,0)
    assert.equal(chickenRain([...a.fx,birth.event],a.uid,a.target).births.length,2)
  }
})

test('全屏鸡幕平面弹幕与破壳分时出现，回拖可重绘',()=>{
  const plan=effectPlan(sample(34,'duet',24).after.fight)
  const points=Array.from({length:48},(_,i)=>({x:i%8*100+50,y:Math.floor(i/8)*100+50,w:100,h:100}))
  const paint=t=>{
    const ops=[]
    const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>{
      assert.ok(args.every(v=>typeof v!=='number'||Number.isFinite(v)))
      ops.push([k,...args])
    })})
    drawBeat(c,plan,points,t)
    assert.equal(ops.filter(a=>a[0]==='save').length,ops.filter(a=>a[0]==='restore').length)
    return ops.filter(a=>a[0]==='fillText').map(a=>a[1])
  }
  const start=paint(.17)
  assert.ok(start.includes('真爱粉集合'))
  assert.ok(paint(.42).includes('鸡你太美'))
  assert.ok(!paint(.55).includes('只因'))
  assert.ok(paint(.74).includes('只因'))
  assert.ok(paint(.88).includes('练习时长两年半'))
  assert.deepEqual(paint(.17),start)
})
