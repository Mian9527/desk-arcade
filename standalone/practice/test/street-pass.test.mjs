import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'

test('压哨三分倒数归零才离手，单球命中后显示三分和真实伤害，重绘一致',()=>{
  const plan=effectPlan(sample(24).after.fight,'full')
  const points=Array.from({length:48},(_,i)=>({x:i%8*100+50,y:Math.floor(i/8)*100+50,w:100,h:100}))
  function draw(t){
    const ops=[]
    const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>ops.push([k,...args]))})
    drawBeat(c,plan,points,t)
    assert.equal(ops.filter(([k,,,r])=>k==='arc'&&r===.142).length,t<=.72||t>.9?1:0)
    return ops.filter(([k])=>k==='fillText').map(o=>o[1])
  }
  for(const [t,d] of [[.08,'3'],[.22,'2'],[.41,'1'],[.48,'0']])assert.deepEqual(draw(t),[d])
  assert.deepEqual(draw(.65),[])
  const impact=draw(.73)
  assert.deepEqual(impact,['3分！',plan.labels[0].label])
  draw(.95)
  assert.deepEqual(draw(.73),impact)
})

test('人球合一平面重绘只有一颗球，伤害逐次出现，回程不追加，倒拖轨迹一致',()=>{
  const plan=effectPlan(sample(18,'duet',20).after.fight,'full')
  const points=Array.from({length:48},(_,i)=>({x:i%8*100+50,y:Math.floor(i/8)*100+50,w:100,h:100}))
  function draw(t){
    const ops=[]
    const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>{
      assert.ok(args.every(x=>typeof x!=='number'||Number.isFinite(x)))
      ops.push([k,...args])
    })})
    drawBeat(c,plan,points,t)
    assert.equal(ops.filter(o=>o[0]==='save').length,ops.filter(o=>o[0]==='restore').length)
    assert.equal(ops.filter(([op,,,r])=>op==='arc'&&r===.95).length,1)
    return ops
  }
  const shot=draw(.59)
  for(const [t,n] of [[.38,0],[.66,1],[.73,3],[.81,5],[.94,5]]){
    assert.equal(draw(t).filter(([k])=>k==='fillText').length,n)
  }
  assert.deepEqual(draw(.59),shot)
})

test('人球合一两端试招同一拍，少年投向最远对手，剑仙引球四次，每人只扣血一次',()=>{
  const {before,after}=sample(18,'duet',20)
  assert.deepEqual(sample(24,'duet',20).after,after)
  assert.deepEqual(step(before,'tick'),after)
  const score=createLiveScore(...JSON.parse(JSON.stringify([before,after])))
  const a=score.at(.3).casts.find(a=>a.type==='duet')
  assert.equal(a.streetPass,true)
  const hits=a.fx.filter(e=>e.type==='ball')
  assert.equal(hits.length,5)
  assert.equal(new Set(hits.map(e=>e.target)).size,5)
  assert.equal(hits[0].source,a.target)
  assert.equal(hits[0].to,6)
  for(const [i,e] of hits.entries()){
    if(i){
      assert.equal(e.source,a.uid)
      assert.equal(e.from,hits[i-1].to)
    }
    const time=a.at[a.fx.indexOf(e)],hp=t=>score.at(t).units.get(e.target).hp
    assert.equal(hp(time-.001)-hp(time),e.n)
    assert.equal(hp(a.finish),hp(time))
  }
})

test('人球合一仅剩一名对手时首击后直接收球，不补虚构弹射',()=>{
  const {before}=sample(24,'duet',20)
  for(const u of before.fight.units)if(u.side&&u.pos!==20)u.hp=0
  const after=step(before,'tick')
  const score=createLiveScore(before,after)
  const a=score.at(.32).casts.find(a=>a.streetPass)
  assert.deepEqual(a.fx.filter(e=>e.type==='ball').map(e=>e.to),[20])
  assert.equal(score.events.filter(e=>e.type==='ball').length,1)
})
