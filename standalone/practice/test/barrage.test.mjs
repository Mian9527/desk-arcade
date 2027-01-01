import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'

test('弹幕护体逐发重选，击倒才回盾，清场后停发，重播扣血与记录一致',()=>{
  for(const scene of ['demo','survive','clear','cap']){
    const {before,after}=structuredClone(sample(34))
    const [actor,first,next]=before.fight.units
    if(scene==='survive')first.hp=first.max
    if(scene==='clear')first.hp=next.hp=1
    if(scene==='cap')actor.shield=actor.max*2
    const result=step(before,'tick')
    if(scene==='demo')assert.deepEqual(result,after)
    const hits=effectPlan(result.fight).main.barrage
    assert.deepEqual(hits.map(h=>h.event.target),scene==='clear'?[-1,-2]:
      scene==='survive'?[-1,-1,-1,-1,-1]:[-1,-1,-2,-2,-2])
    assert.equal(hits.filter(h=>h.shield).length,scene==='clear'?2:scene==='demo'?1:0)
    const score=createLiveScore(before,result)
    const a=score.at(.2).casts.find(a=>a.moveId===34)
    for(const h of hits){
      // 3D 事件包含施法起手，平面事件只包含后续效果。
      const time=a.at[h.i+1]
      assert.ok(Math.abs(time-a.start-h.end*(a.finish-a.start))<.001)
      const hp=t=>score.at(t).units.get(h.event.target).hp
      assert.equal(hp(time-.001)-hp(time),h.damage)
      const shield=t=>score.at(t).units.get(actor.uid).shield
      assert.equal(shield(time)-shield(time-.001),h.shield??0)
    }
  }
})

test('弹幕护体五句正读，碎片随击倒回流，回拖不残留',()=>{
  const plan=effectPlan(sample(34).after.fight)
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
  const first=render(.18)
  assert.deepEqual(first.filter(op=>op[0]==='fillText').map(op=>op[1]),['666','牛啊','秀翻了','太强了','封神'])
  assert.ok(!render(.4).some(op=>op[0]==='ellipse'))
  assert.ok(render(.55).some(op=>op[0]==='ellipse'))
  assert.deepEqual(render(.18),first)
})
