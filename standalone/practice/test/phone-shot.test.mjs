import test from 'node:test'
import assert from 'node:assert/strict'
import {phonePose,phoneLight} from '../phone-shot.mjs'

test('飞来一机在命中点停顿，回旋接稳，倒放无历史残留',()=>{
  const frames=[[0,0],[.22,0],[.36,0],[.74,0],[1,0],[1,.12],[1,.49],[1,.86],[1,1]]
  const poses=frames.map(args=>phonePose(...args))
  assert.equal(poses[1].flip,Math.PI)
  assert.equal(poses[2].travel,0)
  assert.ok(poses[3].arc>0)
  assert.equal(poses[4].travel,1)
  assert.deepEqual(poses[4],poses[5])
  assert.ok(poses[6].arc<0)
  assert.equal(poses[7].travel,0)
  assert.ok(Math.abs(poses[8].lean)<1e-9)
  assert.equal(poses[8].flip,0)
  assert.deepEqual(frames.reverse().map(args=>phonePose(...args)),poses.reverse())
})

test('飞来一机仅命中时迸出三个应用图标，闪避和接回时不触发',()=>{
  function icons(q,r,miss){
    let count=0
    const c=new Proxy({globalAlpha:1,fillRect(x,y,w){if(w===.126)count++}},
      {get:(obj,key)=>obj[key]??(()=>{})})
    const hand={x:10,y:20},end={x:210,y:20}
    phoneLight(c,hand,end,end,q,r,100,miss)
    return count
  }
  assert.equal(icons(.99,0,false),0)
  assert.equal(icons(1,.28,false),3)
  assert.equal(icons(1,.28,true),0)
  assert.equal(icons(1,.9,false),0)
})
