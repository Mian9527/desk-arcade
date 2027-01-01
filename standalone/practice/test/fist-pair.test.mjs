import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {fistPair,fistPose,fistScene} from '../fist-pair.mjs'

test('给我一拳两次命中与回血分开计时，回拖和首拳清场不补伤害',()=>{
  const {before,after}=sample(41,'duet',30),score=createLiveScore(before,after)
  const a=score.beats[0].actions[0],pair=a.fistPair
  assert.deepEqual(pair.map(h=>h.event),effectPlan(after.fight).main.fistPair.map(h=>h.event))
  assert.notEqual(pair[0].event.target,pair[1].event.target)
  assert.ok(a.at[pair[0].i]<a.at[pair[1].i])
  for(const h of pair){
    const stamp=a.at[h.i],pre=score.at(stamp-.001).units,post=score.at(stamp).units
    assert.equal(pre.get(h.event.target).hp-post.get(h.event.target).hp,h.event.n)
    assert.equal(post.get(h.uid).hp-pre.get(h.uid).hp,h.heals.reduce((sum,v)=>sum+v.event.n,0))
    assert.ok(h.heals.every(v=>a.at[v.i]===stamp))
    assert.deepEqual(fistPose(1,h),fistPose(0,h))
  }
  const solo=fistPair([pair[0].event],a.uid,a.target,before.fight.units)
  assert.equal(fistPose(.67,solo[1]).strike,0)
  const actors=pair.map((h,k)=>({at:(x,y)=>({x:100*(k+x),y:100*y}),side:1,z:100,
    target:{x:200,y:35},art:{fists:[1,2],gloves:[3,4]}}))
  function draw(t){
    const ops=[]
    const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>ops.push([k,...args]))})
    fistScene(c,t,pair,actors)
    return ops
  }
  const hit=draw(.69)
  assert.equal(hit.filter(([k])=>k==='drawImage').length,4)
  assert.equal(hit.filter(([k])=>k==='bezierCurveTo').length,5)
  assert.equal(draw(.42).filter(([k])=>k==='bezierCurveTo').length,0)
  assert.deepEqual(draw(1),[])
  assert.deepEqual(draw(.69),hit)
})

test('给我一拳双入口一致，出拳者按序各打一次并回复最大体力两成',()=>{
  const left=sample(41,'duet',30)
  const right=sample(25,'duet',30)
  assert.deepEqual(right.after,left.after)
  assert.deepEqual(step(left.before,'tick'),left.after)
  const {before,after}=left
  const fx=after.fight.fx
  const open=fx.find(e=>e.type==='duet')
  const events=fx.slice(fx.indexOf(open)+1,fx.indexOf(open)+1+open.span)
  const pair=before.fight.duets.find(p=>p.id===30)
  const fighters=[pair.first,pair.second].map(uid=>before.fight.units.find(u=>u.uid===uid))
  const bursts=events.filter(e=>e.type==='burst')
  assert.deepEqual(bursts.map(e=>e.source),fighters.map(u=>u.uid))
  for(const [n,u] of fighters.entries()){
    const hp=new Map(before.fight.units.map(v=>[v.uid,v.hp]))
    const apply=e=>{
      if(e.type==='heal')hp.set(e.target,hp.get(e.target)+e.n)
      else if(e.n>0&&e.type!=='shield'&&e.type!=='energy')hp.set(e.target,hp.get(e.target)-e.n)
    }
    const from=events.indexOf(bursts[n])
    const to=n+1<bursts.length?events.indexOf(bursts[n+1]):events.length
    for(const e of events.slice(0,from))apply(e)
    apply(bursts[n])
    const window=events.slice(from+1,to)
    const self=window.filter(e=>e.type==='heal'&&e.source===u.uid&&e.target===u.uid)
    if(self.length){
      for(const e of window){
        if(e===self.at(-1))break
        apply(e)
      }
      const want=Math.min(u.max-hp.get(u.uid),Math.round(u.max*.2))
      if(want>0)assert.equal(self.at(-1).n,want)
    }else{
      assert.equal(Math.min(u.max-hp.get(u.uid),Math.round(u.max*.2)),0)
    }
  }
})
