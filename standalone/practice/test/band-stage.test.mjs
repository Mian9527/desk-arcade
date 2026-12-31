import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {sample} from '../showcase.mjs'
import {createStage} from '../live/stage.mjs'
import {createLiveHUD} from '../live/hud.mjs'
import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'
import {bandRoster} from '../band-stage.mjs'

function capture(){
  const words=[],bands=[],stars=[]
  const c=new Proxy({globalAlpha:1,fillText:s=>words.push(s),ellipse(x,y,rx,ry){
    if(rx===.143&&ry===.105)bands.push(rx)
    if(rx===.229&&ry===.053)stars.push(rx)
  }},{get:(o,k)=>o[k]??(()=>{})})
  return {c,read(){
    const labels=words.splice(0).filter(s=>['小米手环','免费送！','已抢完'].includes(s))
    return [labels,bands.splice(0).length/2,stars.splice(0).length]
  }}
}

test('雷菌救场分发手环，3D 同一部手机起手回位，倒拖后无重复领取',async t=>{
  const {before,after}=sample(4,'cue')
  const snapshot=structuredClone(after.fight)
  const score=createLiveScore(before,after),a=score.beats[0].actions[0]
  const ink={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}
  class Display{setSize(){} setPixelRatio(){} render(){} dispose(){}}
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  const {c,read}=capture()
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  function draw(time,reduced=false){
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
    const actor=arena.models.get(a.uid),phone=actor.getObjectByName('held-phone')
    assert.ok(phone.visible)
    for(const m of arena.models.values()){
      const base=m.getObjectByName('court-base')
      assert.ok(new T.Vector3(0,1,0).applyQuaternion(base.getWorldQuaternion(new T.Quaternion())).y>.99999)
    }
    return {grip:phone.position.toArray(),scene:read()}
  }
  assert.equal(a.phone,'band')
  const home=draw(0),rise=draw(.25),flight=draw(.55)
  assert.deepEqual(rise.scene,[['小米手环'],0,0])
  assert.deepEqual(flight.scene,[['免费送！'],3,0])
  assert.ok(flight.grip[1]>home.grip[1])
  assert.deepEqual(draw(a.impact+.03).scene,[['免费送！',...Array(4).fill('已抢完')],3,0])
  assert.deepEqual(draw(a.impact+.24).scene.slice(1),[3,4])
  assert.deepEqual(draw(a.finish).grip,home.grip)
  assert.deepEqual(draw(.55),flight)
  assert.deepEqual(draw(.55,true).scene,[[],0,0])
  assert.deepEqual(after.fight,snapshot)
})

test('人人送手环平面试招对齐眩晕免疫与退场，替补按队长救场技发放',()=>{
  const {before,after}=sample(4,'cue')
  const f=after.fight
  const captain=f.units.find(u=>u.id===4)
  captain.id=14
  before.fight.units.find(u=>u.uid===captain.uid).id=14
  f.units.find(u=>u.uid===11).hp=0
  f.fx=f.fx.filter(e=>e.target!==-1)
  f.fx[0].span=f.fx.length-1
  f.units.find(u=>u.uid===-1).stun=0
  const plan=effectPlan(f,'full')
  assert.equal(createLiveScore(before,after).beats[0].actions[0].phone,'band')
  assert.deepEqual(bandRoster(f.units,0,f.fx).team.map(u=>u.uid),[9,10])
  const points=Array.from({length:48},(_,i)=>({x:i%8*70+35,y:Math.floor(i/8)*70+35,w:70,h:70}))
  const {c,read}=capture()
  const frame=t=>{drawBeat(c,plan,points,t);return read()}
  assert.deepEqual(frame(.21),[['小米手环'],0,0])
  assert.deepEqual(frame(.54),[['免费送！'],2,0])
  assert.deepEqual(frame(.71),[['免费送！',...Array(4).fill('已抢完')],2,0])
  assert.deepEqual(frame(.88).slice(1),[2,3])
  assert.deepEqual(frame(.21),[['小米手环'],0,0])
})
