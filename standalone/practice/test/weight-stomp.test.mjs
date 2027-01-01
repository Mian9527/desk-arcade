import test from 'node:test'
import assert from 'node:assert/strict'
import {attackPreview,owners} from '../attack-preview.mjs'
import {gesture,accent,bootTuck} from '../attack-art.mjs'
import {weapons} from '../weapons.mjs'
import {step} from '../rules.mjs'

test('重压禁区由百吨王原地重踏，仅一次单体普攻，可还原',()=>{
  assert.deepEqual(owners[49],{name:'禁区百吨王',face:52,boss:7})
  const {before,after}=attackPreview(49)
  assert.deepEqual(after,step(before,'tick'))
  assert.deepEqual(after.fight.fx.map(e=>[e.type,e.from,e.to,e.n]),[['hit',28,27,60]])
  const pose=q=>gesture('weight',q,0)
  assert.ok(pose(.12)[4]>.9)
  assert.ok(pose(.48)[1]>.8)
  assert.deepEqual([.12,.45,.67,1].map(bootTuck),[0,1,0,0])
  assert.equal(pose(.68)[1],0)
  assert.ok(pose(.81)[4]>.8)
  assert.ok(gesture('weight',1,1).every(v=>Math.abs(v)<1e-12))
})

test('重压禁区落地后裂纹才前进，命中波可回拖，闪避无爆发',()=>{
  function rings(q,r=0,miss=false){
    const result=[]
    const c=new Proxy({globalAlpha:1,ellipse:(...args)=>result.push(args),
      lineTo:(x,y)=>result.push([x,y])},{get:(o,k)=>o[k]??(()=>{})})
    accent(c,weapons[49],{x:0,y:0},{x:-1,y:.1},q,r,1,miss)
    return result
  }
  assert.deepEqual(rings(.6),[])
  const midway=rings(.835)
  assert.ok(midway.some(([x,y])=>Math.abs(x+.5)<1e-6&&Math.abs(y-.05)<.01))
  assert.ok(midway.some(e=>e.length>2&&e[2]>.6))
  assert.equal(rings(1,.25).filter(e=>e.length>2).length,5)
  assert.ok(rings(1,.25).some(([x,y])=>x<-.6&&y<-.6))
  assert.ok(!rings(1,.25,true).some(([x,y])=>x<-.6&&y<-.6))
  assert.deepEqual(rings(.835),midway)
  assert.deepEqual(rings(1,1),[])
})
