import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'
import {teacherPose,masterPose,flatStormEnd,stormDuration} from '../storm-pass.mjs'
import {createLiveHUD} from '../live/hud.mjs'
import {createStage} from '../live/stage.mjs'
import * as T from '../../../release/public/office/three.js'

test('马抱锅送电后背手，熊猫画圆再推出，镜像和回拖复位',()=>{
  for(const side of [-1,1]){
    const at=t=>teacherPose(t,side)
    const push=at(.62)
    assert.ok(push.hands.every(h=>h.x*side>0))
    assert.ok(at(.40).hands[0].x>at(.40).hands[1].x)
    assert.ok(masterPose(.8,side).hands.every(h=>h.behind))
    assert.deepEqual(masterPose(0,side),masterPose(stormDuration,side))
    assert.deepEqual(at(0),at(stormDuration))
    assert.deepEqual(at(.62),push)
  }
})

test('平面与 3D 在各次命中前后分开绘制阴阳鱼、雷光与眩晕，极简和回拖无残影',async t=>{
  class Display{setSize(){} setPixelRatio(){} render(){} dispose(){}}
  const ink={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(960,640)
  const {before,after}=sample(3,'duet',36),score=createLiveScore(before,after)
  await arena.prepare(score)
  const plan=effectPlan(after.fight,'full'),points=Array.from({length:48},(_,i)=>({x:i%8*42+21,y:Math.floor(i/8)*44+22,w:42,h:44}))
  const marks=[]
  const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>{
    assert.ok(!args.some(x=>typeof x==='number'&&!Number.isFinite(x)),String(k))
    if(k==='fill'&&['#ffe572','#aa5dff','#fff8ff','#650cac'].includes(o.fillStyle))marks.push(o.fillStyle)
    if(k==='createRadialGradient'||k==='createLinearGradient')return {addColorStop(){}}
  })})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  for(const flat of [true,false]){
    const at=(time,reduced=false)=>{
      marks.length=0
      if(flat)drawBeat(c,reduced?effectPlan(after.fight,'quiet'):plan,points,time*flatStormEnd/stormDuration)
      else{
        const ctx=score.at(time,reduced)
        arena.draw(ctx,{})
        hud.update(ctx,{width:960,height:640})
      }
      return marks.slice()
    }
    assert.ok(at(.44).includes('#650cac'))
    assert.deepEqual(at(.71),['#aa5dff','#fff8ff'])
    assert.equal(at(.80).filter(x=>x==='#ffe572').length,3)
    assert.equal(at(.918).filter(x=>x==='#ffe572').length,6)
    assert.deepEqual(at(.71,true),[])
    assert.deepEqual(at(.71),['#aa5dff','#fff8ff'])
    assert.deepEqual(at(stormDuration),[])
  }
})

test('闪电接化发双向试招按日志分鱼，单人只发一尾，击倒不虚报眩晕',()=>{
  for(const id of [3,12])for(const count of [1,2]){
    const {before}=sample(id,'duet',36)
    for(const u of before.fight.units)if(u.side&&u.uid< -count)u.hp=0
    before.fight.units.find(u=>u.uid===-1).hp=1
    const after=step(before,'tick'),saved=structuredClone(after)
    const score=createLiveScore(before,after)
    const move=score.beats[0].actions.find(a=>a.taiji==='taiBolt')
    const plan=effectPlan(after.fight,'full')
    assert.equal(move.storm.length,count)
    assert.deepEqual(move.storm,plan.storm)
    assert.equal(move.storm[0].stun,false)
    if(count===2)assert.ok(move.storm[1].stun)
    for(const {event,at} of move.storm){
      const hp=t=>score.at(t).units.get(event.target).hp
      assert.equal(hp(move.start+at-.001)-hp(move.start+at),event.n)
    }
    assert.deepEqual(after,saved)
    assert.ok(!effectPlan(after.fight,'quiet').storm)
  }
  assert.ok(!effectPlan(sample(12,'duet',37).after.fight,'full').storm)
})
