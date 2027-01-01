import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'
import {createStage} from '../live/stage.mjs'
import {createLiveHUD} from '../live/hud.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'

function take(count){
  const {before}=sample(37,'cue'),units=before.fight.units
  for(let i=0;i<count;i++)units.push({...units[1],uid:101+i,pos:i,summon:true})
  return {before,after:step(before,'cue')}
}
function brush(){
  const shields=[]
  const c=new Proxy({globalAlpha:1,stroke(){if(this.strokeStyle==='#e5bcff')shields.push(1)}},
    {get:(o,k)=>o[k]??(()=>{})})
  return {c,read:()=>shields.splice(0).length}
}
test('全员跟跳只带动己方，分身按出生格跟上末拍，护盾与召唤逐人判定',async t=>{
  const ink={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}
  class Display{setSize(){} setPixelRatio(){} render(){} dispose(){}}
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {c,read}=brush(),hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  for(const count of [0,5,6]){
    const {before,after}=take(count),score=createLiveScore(before,after)
    const a=score.beats[0].actions[0],copies=a.fx.filter(e=>e.type==='egg')
    assert.equal(copies.length,Math.min(2,6-count))
    await arena.prepare(score)
    function draw(q,still=false){
      const ctx=score.at(a.start+q*(a.finish-a.start),still)
      arena.draw(ctx,{})
      hud.update(ctx,{width:1200,height:800})
      return {tilts:before.fight.units.map(u=>arena.models.get(u.uid).rotation.z),shields:read()}
    }
    const left=draw(.18),right=draw(.39)
    before.fight.units.forEach((u,i)=>{
      if(u.side)assert.equal(left.tilts[i],0)
      else assert.ok(left.tilts[i]*right.tilts[i]<0)
    })
    for(const e of copies)assert.equal(arena.models.get(e.target).visible,false)
    assert.equal(draw(.87).shields,2-copies.length)
    for(const e of copies){
      const m=arena.models.get(e.target)
      assert.ok(m.visible&&Math.abs(m.rotation.z)>.02)
      const base=m.getObjectByName('court-base')
      assert.ok(base.getWorldPosition(new T.Vector3()).distanceTo(arena.point(e.to))<.001)
    }
    assert.deepEqual(draw(.18),left)
    assert.ok(draw(.39,true).tilts.every(v=>v===0))
    assert.deepEqual(step(before,'cue'),after)
  }
})

test('全员跟跳平面在实际生效后才显示紫盾，倒拖无残留',()=>{
  const points=Array.from({length:48},(_,i)=>({x:i%8*100+50,y:Math.floor(i/8)*100+50,w:100,h:100}))
  for(const count of [0,5,6]){
    const {after}=take(count),plan=effectPlan(after.fight,'full')
    const {c,read}=brush()
    const draw=t=>{drawBeat(c,plan,points,t);return read()}
    assert.deepEqual([.4,.87,.4].map(draw),[0,Math.max(0,count-4),0])
  }
})
