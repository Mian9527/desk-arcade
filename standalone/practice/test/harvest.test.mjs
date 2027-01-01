import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'

test('亩产一千八保留受伤的小鸡，三次落地后全队小鸡丰收，回放与实战一致',()=>{
  const {before,after}=sample(36,'cue')
  assert.deepEqual(step(before,'cue'),after)
  const old=before.fight.units.filter(u=>u.chick&&!u.side)
  assert.equal(old.length,2)
  const birds=after.fight.units.filter(u=>u.chick&&!u.side)
  assert.equal(birds.length,5)
  for(const u of birds){
    const prior=old.find(v=>v.uid===u.uid)
    assert.equal(u.hp,u.max)
    assert.equal(u.atk,2*(prior?.atk??15+5*before.fight.units.find(v=>v.captain&&!v.side).star))
    if(prior)assert.ok(prior.hp<prior.max)
  }
  const a=createLiveScore(before,after).beats[0].actions.find(a=>a.type==='cue')
  const at=kind=>a.fx.flatMap((e,i)=>e.type===kind?[a.at[i]]:[])
  assert.equal(new Set(at('egg')).size,3)
  assert.deepEqual(at('seed'),Array(5).fill(at('egg').at(-1)))
  assert.equal(at('heal').length,2)
})

test('亩产一千八达到召唤上限时没有空投，已有小鸡仍回满并翻倍',()=>{
  const {before}=sample(36,'cue')
  const f=before.fight,old=f.units.find(u=>u.chick)
  for(const pos of [1,10,33,35])f.units.push({...structuredClone(old),uid:++f.serial,pos})
  const after=step(before,'cue')
  assert.equal(after.fight.fx.filter(e=>e.type==='egg').length,0)
  assert.equal(after.fight.fx.filter(e=>e.type==='seed').length,6)
  for(const u of after.fight.units.filter(u=>u.chick)){
    assert.equal(u.atk,old.atk*2)
    assert.equal(u.hp,u.max)
  }
})

test('亩产一千八平面回拖重绘，强化前不显示治疗，结束不残留',()=>{
  const {after}=sample(36,'cue')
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
  const rain=frame(.55)
  assert.deepEqual(rain.labels,[])
  assert.ok(rain.ops.some(([op])=>op==='bezierCurveTo'))
  assert.deepEqual(frame(.89).labels,['+92','+92'])
  assert.deepEqual(frame(.55),rain)
  assert.ok(!frame(1).ops.some(([op])=>op==='bezierCurveTo'))
})
