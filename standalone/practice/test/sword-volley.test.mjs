import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'
import {createLiveScore} from '../live/score.mjs'

const cells=Array.from({length:48},(_,i)=>({x:i%8*100+50,y:Math.floor(i/8)*100+50,w:100,h:100}))
function render(plan,t){
  const ops=[]
  const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>{
    assert.ok(args.every(x=>typeof x!=='number'||Number.isFinite(x)),String(k))
    ops.push([k,...args])
  })})
  drawBeat(c,plan,cells,t)
  assert.equal(ops.filter(o=>o[0]==='save').length,ops.filter(o=>o[0]==='restore').length)
  return ops
}

test('万球归宗凝成十三颗篮球，穿过同排三人，各受击一次，回放可倒查',()=>{
  const {before,after}=sample(18)
  assert.deepEqual(step(before,'tick'),after)
  const score=createLiveScore(before,after),a=score.at(.3).actions.find(a=>a.moveId===18)
  const hits=a.fx.filter(e=>e.type==='ball')
  assert.deepEqual(hits.map(e=>e.to),[20,21,22])
  const plan=effectPlan(after.fight)
  const fan=render(plan,.38)
  assert.equal(fan.filter(([op,,,r])=>op==='arc'&&r===.95).length,13)
  const labels=t=>new Set(render(plan,t).filter(([op])=>op==='fillText').map(([,s])=>s))
  assert.equal(labels(.48).size,0)
  assert.equal(labels(.68).size,1)
  assert.deepEqual(labels(.84),new Set(hits.map(e=>'−'+e.n)))
  assert.deepEqual(render(plan,.38),fan)
})

test('万球归宗从序列化战斗记录重建，剑光逐人对齐扣血，邻排无伤',()=>{
  const {before,after}=JSON.parse(JSON.stringify(sample(18)))
  const score=createLiveScore(before,after)
  const a=score.at(.35).casts.find(a=>a.swordVolley)
  const targets=before.fight.units.filter(u=>u.side)
  assert.equal(a.at.length,4)
  for(const [i,e] of a.fx.entries()){
    if(!i)continue
    assert.equal(e.type,'ball')
    assert.ok(a.at[i]>a.at[i-1])
    const hp=t=>score.at(t).units.get(e.target).hp
    assert.equal(hp(a.at[i]-.001)-hp(a.at[i]),e.n)
    assert.equal(hp(a.finish),hp(a.at[i]))
  }
  const other=targets.find(u=>u.pos===28)
  assert.equal(score.at(a.finish).units.get(other.uid).hp,other.hp)
})
