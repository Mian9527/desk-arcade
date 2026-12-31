import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'
import {wardPose,wardTime,wardHit,wardTargets} from '../panda-ward.mjs'

test('太极卸力双向扎马、画圆、亮掌、下压复位',()=>{
  for(const dir of [-1,1]){
    const pose=t=>wardPose(t,dir)
    assert.ok(pose(.22).sink>.08&&pose(.22).hands[0].x>0)
    assert.ok(pose(.56).hands.every(h=>h.open===1&&Math.abs(h.x)>.33))
    assert.ok(pose(.86).hands.every(h=>h.y<.48))
    assert.deepEqual(pose(0),pose(1))
  }
})

test('太极卸力的气流只跟随本次加盾，3D 结算、回拖与平面护盾一致',()=>{
  const {before,after}=sample(12)
  const score=createLiveScore(before,after),a=score.at(.2).casts.find(a=>a.ward)
  const i=a.fx.findIndex(e=>e.type==='shield'),hit=a.at[i]
  assert.equal(wardTime(a,hit),wardHit)
  const targets=wardTargets([...a.fx,{...a.fx[i],source:-999},{...a.fx[i],n:0}],a.uid,e=>({uid:e.target}))
  assert.equal(targets.length,2)
  assert.equal(targets.filter(p=>p.self).length,1)
  for(const {uid} of targets){
    assert.ok(score.at(hit+.01).units.get(uid).shield>0)
    assert.equal(score.at(hit-.01).units.get(uid).shield,0)
  }
  const plan=effectPlan(after.fight,'full')
  assert.ok(plan.main.ward)
  const points=Array.from({length:48},(_,i)=>({x:i%8*52,y:Math.floor(i/8)*52,w:52,h:52}))
  function seals(t){
    let count=0
    const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>{
      if(k==='fill'&&o.fillStyle==='rgba(16,151,141,.32)')count++
      assert.ok(!args.some(x=>typeof x==='number'&&!Number.isFinite(x)))
    })})
    drawBeat(c,plan,points,t)
    return count
  }
  assert.deepEqual([.54,.64,.83,1,.54].map(seals),[0,2,2,0,0])
})
