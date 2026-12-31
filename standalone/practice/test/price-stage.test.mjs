import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createStage} from '../live/stage.mjs'
import {createLiveHUD} from '../live/hud.mjs'
import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'
import {vitalTracks} from '../flat.mjs'
import {priceTime,pricePose} from '../price-stage.mjs'

function recorder(){
  const words=[]
  let coins=0
  const c=new Proxy({globalAlpha:1,fillText:s=>words.push(s),arc(x,y,r){if(r===.078)coins++}},
    {get:(o,k)=>o[k]??(()=>{})})
  return {c,read(){
    const result={words:words.splice(0).filter(s=>['3999？','2999？','只要','1999！','1','9'].includes(s)),coins}
    coins=0
    return result
  }}
}

test('只要 1999 双向入口同一合拍，两次划价后才亮屏，碰撞帧出金币，倒拖恢复',async t=>{
  const {before,after}=sample(4,'duet',4)
  const snapshot=structuredClone(after.fight)
  assert.deepEqual(sample(28,'duet',4).after.fight.fx,after.fight.fx)
  const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.phone==='screen')
  const ink={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}
  class Display{setSize(){} setPixelRatio(){} render(){} dispose(){}}
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  const {c,read}=recorder()
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  function draw(time,reduced=false){
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
    const actor=arena.models.get(a.uid),phone=actor.getObjectByName('held-phone')
    assert.ok(phone.visible)
    for(const id of [a.uid,a.target]){
      const base=arena.models.get(id).getObjectByName('court-base')
      assert.ok(new T.Vector3(0,1,0).applyQuaternion(base.getWorldQuaternion(new T.Quaternion())).y>.99999)
    }
    return {...read(),grip:phone.position.toArray()}
  }
  const rest=draw(0),first=draw(.195)
  assert.deepEqual(first.words,['3999？'])
  assert.deepEqual(draw(.344).words,['2999？'])
  assert.deepEqual(draw(.48).words,[])
  assert.deepEqual(draw(.55).words,['只要','1999！'])
  assert.deepEqual(draw(.704).words,['1','9','9','9'])
  assert.equal(pricePose(priceTime(a,.55)).point,1)
  const crashes=a.fx.flatMap((e,i)=>e.type==='burst'?[i]:[])
  assert.equal(crashes.length,2)
  assert.equal(draw(a.at[crashes[0]]-.001).coins,0)
  for(const [j,i] of crashes.entries()){
    assert.equal(draw(a.at[i]+.001).coins,5*(j+1))
    const e=a.fx[i],p=arena.models.get(e.target).position
    assert.ok(p.distanceTo(arena.point(e.to))<.03)
  }
  assert.deepEqual(draw(a.finish).grip,rest.grip)
  assert.deepEqual(draw(.195),first)
  assert.deepEqual(draw(.55,true).words,[])
  assert.deepEqual(after.fight,snapshot)
})

test('只要 1999 平面击退与血条同步，无后排只推最远者，未碰撞不出金币',()=>{
  const {before,after}=sample(4,'duet',4)
  const points=Array.from({length:48},(_,i)=>({x:i%8*80+40,y:Math.floor(i/8)*80+40,w:80,h:80}))
  const {c,read}=recorder()
  const frame=(plan,t)=>{drawBeat(c,plan,points,t);return read()}
  const plan=effectPlan(after.fight,'full'),hits=plan.main.price
  assert.deepEqual(frame(plan,.158).words,['3999？'])
  assert.deepEqual(frame(plan,.285).words,['2999？'])
  assert.deepEqual(frame(plan,.46).words,['只要','1999！'])
  const tracks=vitalTracks(after.fight,hits)
  for(const h of hits){
    const track=tracks.find(v=>v.unit.uid===h.event.target)
    assert.equal(track.value(h.end-.001)-track.value(h.end),h.event.n)
  }
  assert.equal(frame(plan,.717).coins,5)
  assert.equal(frame(plan,.81).coins,10)
  assert.equal(frame(plan,.22).coins,0)
  const red=before.fight.units.filter(u=>u.side)
  red.forEach((u,i)=>u.pos=[12,20,28,21][i])
  const clear=effectPlan(step(before,'tick').fight,'full')
  assert.equal(clear.main.price.length,1)
  assert.equal(clear.main.price[0].event.to,21)
  assert.equal(frame(clear,.79).coins,0)
})
