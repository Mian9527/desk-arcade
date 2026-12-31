import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {whipTimes} from '../whip-shot.mjs'
import {snapClock,snapPose,snapSequence,flatSnapEnd,snapDuration} from '../snap-shot.mjs'
import {drawBeat} from '../bursts.mjs'
import {createLiveHUD} from '../live/hud.mjs'
import {createStage} from '../live/stage.mjs'
import * as T from '../../../release/public/office/three.js'

test('五连复读打断后只重放已有出手，反伤与治疗不算下一鞭',()=>{
  const {after}=sample(3,'duet',3)
  const hits=after.fight.fx.filter(e=>e.type==='bolt').slice(0,3)
  const cut=snapSequence([...hits,{...hits[0],type:'reflect'},{...hits[1],type:'heal'}],hits[0].source,hits[1].source)
  assert.equal(cut.voices.length,2)
  assert.equal(cut.whips.length,1)
  assert.equal(snapClock(.98,cut),1)
  assert.equal(snapPose(.98,cut),0)
})

test('五连复读窄屏与 3D 按拍显示啪字、紫电与收势，极简和倒带不留残影',async t=>{
  class Display{setSize(){} setPixelRatio(){} render(){} dispose(){}}
  const ink={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(960,640)
  const {before,after}=sample(5,'duet',3),score=createLiveScore(before,after)
  await arena.prepare(score)
  const plan=effectPlan(after.fight,'full')
  const points=Array.from({length:48},(_,i)=>({x:i%8*42+21,y:Math.floor(i/8)*44+22,w:42,h:44}))
  const marks=[]
  const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>{
    assert.ok(!args.some(x=>typeof x==='number'&&!Number.isFinite(x)),String(k))
    if(k==='fillText'&&args[0]==='啪！')marks.push('snap')
    if(k==='stroke'&&o.strokeStyle==='#420672')marks.push('arc')
    if(k==='createRadialGradient'||k==='createLinearGradient')return {addColorStop(){}}
  })})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  for(const flat of [true,false]){
    const at=(time,reduced=false)=>{
      marks.length=0
      if(flat)drawBeat(c,reduced?effectPlan(after.fight,'quiet'):plan,points,time*flatSnapEnd/snapDuration)
      else{
        const ctx=score.at(time,reduced)
        arena.draw(ctx,{})
        hud.update(ctx,{width:960,height:640})
      }
      return marks.slice()
    }
    for(const {at:time,voice} of plan.snap.hits)assert.ok(at(time).includes(voice?'snap':'arc'))
    assert.deepEqual(at(1.30),[])
    assert.ok(!at(.48,true).includes('snap'))
    assert.ok(at(.48).includes('snap'))
    assert.ok(!at(.22).includes('snap'))
  }
})

test('五连复读双方入口：配音先到、电鞭随后，各自命中日志目标，回拖不增加伤害或眩晕',()=>{
  for(const id of [3,5]){
    const {before,after}=sample(id,'duet',3),original=structuredClone(after)
    const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.dub==='snap')
    const flat=effectPlan(after.fight,'full').snap
    const events=score.events.filter(e=>e.type==='bolt')
    assert.equal(events.length,10)
    assert.equal(a.snap.voices.length,5)
    assert.equal(a.snap.whips.length,5)
    assert.ok(!score.events.some(e=>e.type==='stun'))
    for(const [i,event] of events.entries()){
      const hit=a.snap.hits[i]
      assert.equal(hit.voice,i%2===0)
      assert.equal(hit.event.target,event.target)
      assert.equal(hit.event.source,event.source)
      assert.equal(hit.at,event.time-a.start)
      assert.equal(flat.hits[i].at,hit.at)
      if(!hit.voice)assert.equal(snapClock(hit.at,a.snap),whipTimes[i>>1])
      const hp=t=>score.at(t).units.get(event.target).hp
      assert.equal(hp(event.time-.001)-hp(event.time),event.n)
    }
    const pose=snapPose(.48,a.snap)
    assert.ok(snapPose(1.16,a.snap)>0)
    assert.equal(snapPose(.48,a.snap),pose)
    assert.deepEqual(after,original)
  }
})
