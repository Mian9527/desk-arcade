import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {effectPlan} from '../effects.mjs'
import {createLiveScore} from '../live/score.mjs'
import {createStage} from '../live/stage.mjs'
import {createLiveHUD} from '../live/hud.mjs'
import * as T from '../../../release/public/office/three.js'

test('这条保了按日志落点复活一次，无人退场时转为三人回血，不重复显示',async t=>{
  class Display{setSize(){} setPixelRatio(){} render(){} dispose(){}}
  const ink={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}
  const stage=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>stage.dispose())
  stage.resize(1200,800)
  const labels=[]
  const pen=new Proxy({fillText(s){if(/^\+\d+$/.test(s))labels.push(s)}},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena:stage,canvas:{getContext:()=>pen}})
  for(const revive of [true,false]){
    const {before}=sample(revive?19:32,'duet',21)
    const guest=before.fight.units.find(u=>!u.hp)
    if(!revive)guest.hp=45
    const after=step(before,'tick'),f=after.fight,log=structuredClone(f)
    const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.type==='duet')
    const targets=f.fx.slice(1).filter(e=>e.type==='heal'||e.type==='revive')
    assert.deepEqual(targets.map(e=>e.type),revive?['revive']:['heal','heal','heal'])
    assert.deepEqual(targets.map(e=>e.n),targets.map(e=>Math.round(before.fight.units.find(u=>u.uid===e.target).max*(revive?.45:.15))))
    assert.deepEqual(effectPlan(f).main.keepTake,targets)
    assert.deepEqual(a.keepTake,targets)
    await stage.prepare(score)
    const draw=time=>{
      const ctx=score.at(time)
      stage.draw(ctx,{})
      labels.length=0
      hud.update(ctx,{width:1200,height:800})
      return [stage.models.get(a.target).userData.slate,stage.models.get(a.uid).getObjectByName('dance-sleeve-1').rotation.z]
    }
    const clap=draw(a.impact*.4)
    assert.equal(clap[0],4)
    assert.ok(draw(a.impact*.64)[1]>1)
    draw(a.impact-.001)
    assert.deepEqual(labels,[])
    if(revive)assert.ok(!stage.models.get(guest.uid)?.visible)
    draw(a.impact+.05)
    assert.deepEqual(labels.sort(),targets.map(e=>'+'+e.n).sort())
    if(revive)assert.ok(stage.models.get(guest.uid).visible)
    assert.deepEqual(draw(a.finish),[0,0])
    assert.deepEqual(draw(a.impact*.4),clap)
    assert.deepEqual(f,log)
  }
})

test('满堂喝彩展袖旋身、原地谢幕，倒放恢复，血条在结算点变化',async t=>{
  class Display{setSize(){} setPixelRatio(){} render(){} dispose(){}}
  const ink={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}
  const stage=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>stage.dispose())
  const {before,after}=sample(19),score=createLiveScore(before,after)
  stage.resize(1200,800)
  await stage.prepare(score)
  const a=score.beats[0].actions[0],m=stage.models.get(a.uid)
  const labels=[]
  const pen=new Proxy({fillText(s){if(/^\+\d+$/.test(s))labels.push(s)}},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena:stage,canvas:{getContext:()=>pen}})
  const draw=time=>{
    const ctx=score.at(time)
    stage.draw(ctx,{})
    const base=m.getObjectByName('court-base')
    assert.ok(new T.Vector3(0,1,0).applyQuaternion(base.getWorldQuaternion(new T.Quaternion())).y>.999)
    return [m.getObjectByName('dance-sleeve-1').rotation.z,...m.quaternion.toArray()]
  }
  const raised=draw(a.impact*.55)
  assert.ok(raised[0]>1.15)
  for(const e of a.fx.slice(1)){
    const hp=time=>score.at(time).units.get(e.target).hp
    assert.equal(hp(a.impact+.001)-hp(a.impact-.001),e.n)
  }
  draw(a.impact+.56*(a.finish-a.impact))
  assert.ok(m.rotation.x>.14)
  assert.equal(draw(a.finish)[0],0)
  assert.deepEqual(draw(a.impact*.55),raised)
  draw(a.impact)
  hud.update(score.at(a.impact),{width:1200,height:800})
  assert.deepEqual(labels.sort(),a.fx.slice(1).map(e=>'+'+e.n).sort())
})

test('满堂喝彩只给己方开花，满血加速不虚报回复，平面与三维读取同一日志',()=>{
  const {before,after}=sample(19),f=after.fight
  const team=f.units.filter(u=>!u.side)
  assert.equal(team.length,3)
  assert.ok(team.every(u=>u.haste===f.beat+2))
  assert.deepEqual(f.fx.map(e=>e.type),['skill','heal','heal','heal'])
  // 模拟首个队友原本满血，没有回复事件。
  const [hit]=f.fx.splice(1,1)
  f.fx[0].span--
  for(const state of [before,after]){
    const u=state.fight.units.find(u=>u.uid===hit.target)
    u.hp=u.max
  }
  const original=structuredClone(f)
  const [a]=createLiveScore(before,after).beats[0].actions
  assert.deepEqual(a.peonies,team.map(u=>u.uid))
  assert.deepEqual(effectPlan(f).main.peonies,team.map(u=>u.pos))
  assert.equal(a.fx.filter(e=>e.type==='heal').length,2)
  assert.equal(effectPlan(f,'quiet').main.peonies,undefined)
  assert.deepEqual(f,original)
})
