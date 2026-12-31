import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'

test('两年半降临从远处砸下，按实战逐球折射，最后一击后才定格',()=>{
  const {before,after}=sample(26,'skill')
  assert.deepEqual(after,step(before,'tick'))
  const a=createLiveScore(before,after).beats[0].actions.find(a=>a.moveId===26)
  const hits=a.fx.flatMap((e,i)=>e.type==='ball'?[{...e,at:a.at[i]}]:[])
  assert.ok(hits.length>=4)
  assert.ok(Math.abs(hits[0].from%8-hits[0].to%8)>=2)
  assert.equal(new Set(hits.map(h=>h.target)).size,hits.length)
  for(let i=1;i<hits.length;i++){
    assert.equal(hits[i].from,hits[i-1].to)
    assert.ok(hits[i].at>hits[i-1].at)
  }
  for(const [i,e] of a.fx.entries())if(e.type==='stun')assert.ok(a.at[i]>=hits.at(-1).at)
})

test('两年半降临只给实际定格者画碎钟，回拖重画一致',()=>{
  const {after}=sample(26,'skill')
  const points=Array.from({length:48},(_,i)=>({x:i%8*90,y:Math.floor(i/8)*90,w:90,h:90}))
  const render=(t,f)=>{
    const ops=[]
    const c=new Proxy({globalAlpha:1,canvas:{width:720,height:540}},{get:(o,k)=>o[k]??((...args)=>{
      assert.ok(!args.some(a=>typeof a==='number'&&!Number.isFinite(a)))
      ops.push([k,...args])
      if(k==='createRadialGradient')return {addColorStop(){}}
      if(k==='measureText')return {width:50}
    })})
    drawBeat(c,effectPlan(f,'full',3200,false),points,t)
    return ops
  }
  const f=after.fight,plain={...f,fx:f.fx.filter(e=>e.type!=='stun').map(e=>e.type==='skill'?{...e,span:4}:e)}
  const wind=render(.3,f)
  assert.ok(wind.some(([k,v])=>k==='fillText'&&v==='XII'))
  assert.notDeepEqual(render(.85,f),render(.85,plain))
  assert.deepEqual(render(.3,f),wind)
})

test('两年半降临免疫、抵挡和再次施放不重复定格，弹射仍按记录执行',()=>{
  const {before}=sample(26,'skill')
  const [caster,immune,shield]=before.fight.units
  immune.mods.immune=true
  shield.stunGuard=true
  const first=step(before,'tick').fight.fx
  assert.equal(first.filter(e=>e.type==='ball').length,4)
  assert.deepEqual(first.filter(e=>e.type==='stun').map(e=>e.target).sort(),[-3,-4])
  assert.ok(first.some(e=>e.text==='抵挡眩晕'))
  caster.casts=1
  const second=step(before,'tick').fight.fx
  assert.equal(second.filter(e=>e.type==='ball').length,4)
  assert.ok(!second.some(e=>e.type==='stun'))
})
