import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {createStage} from '../live/stage.mjs'
import {createLiveHUD} from '../live/hud.mjs'
import {createLiveScore} from '../live/score.mjs'
import {sample} from '../showcase.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'
import {voiceHits,voicePose,voiceTime} from '../voice-stage.mjs'
import {vitalTracks} from '../flat.mjs'

function canvas(){
  const text=[]
  const c=new Proxy({globalAlpha:1,fillText:s=>text.push(s)},{
    get:(o,k)=>o[k]??(()=>{})
  })
  return {c,text,words:()=>[...new Set(text.filter(s=>['ARE','U','OK!'].includes(s)))]}
}

test('雷菌 ARE U OK 三声分拍，结算前不掉血，回拖恢复手机、姿势和底座',async t=>{
  const {before,after}=sample(4,'skill')
  const original=structuredClone(after.fight.fx)
  const score=createLiveScore(before,after),a=score.beats[0].actions[0]
  const ink={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}
  class Display{setSize(){} setPixelRatio(){} render(){} dispose(){}}
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  const {c,text,words}=canvas()
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  function draw(time,reduced=false){
    text.length=0
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
    const actor=arena.models.get(a.uid),base=actor.getObjectByName('court-base')
    assert.ok(new T.Vector3(0,1,0).applyQuaternion(base.getWorldQuaternion(new T.Quaternion())).y>.99999)
    const phone=actor.getObjectByName('held-phone')
    assert.ok(phone.visible)
    return {words:words(),lean:actor.rotation.z,grip:phone.position.toArray(),hp:ctx.units.get(a.target).hp}
  }
  const rest=draw(0),are=draw(.16),u=draw(.32),ok=draw(.55)
  assert.deepEqual(are.words,['ARE'])
  assert.deepEqual(u.words,['ARE','U'])
  assert.deepEqual(ok.words,['ARE','U','OK!'])
  assert.ok(are.lean>0&&u.lean<0&&ok.lean<u.lean)
  assert.ok(are.grip[1]>rest.grip[1])
  assert.equal(ok.hp,rest.hp)
  assert.equal(voiceTime(a,a.impact),1)
  assert.ok(draw(a.impact+.001).hp<rest.hp)
  assert.ok(voicePose(voiceTime(a,.87)).nod>0)
  assert.deepEqual(draw(a.finish).grip,rest.grip)
  assert.deepEqual(draw(.32),u)
  assert.deepEqual(draw(.55,true).words,[])
  assert.deepEqual(after.fight.fx,original)
})

test('雷菌平面绝招按原目标格汇合，邻格伤害、数字与各自的到达时间同步',()=>{
  const f=sample(4,'skill').after.fight
  const plan=effectPlan(f,'full'),hits=voiceHits(plan.main)
  assert.equal(plan.main.voiceCell,f.fx[0].to)
  assert.equal(hits.length,3)
  const points=Array.from({length:48},(_,i)=>({x:i%8*100+50,y:Math.floor(i/8)*100+50,w:100,h:100}))
  const read=t=>{
    const {c,text,words}=canvas()
    drawBeat(c,plan,points,t)
    return [words(),text.filter(s=>s.startsWith('−')).length]
  }
  assert.deepEqual(read(.17),[['ARE'],0])
  assert.deepEqual(read(.36),[['ARE','U'],0])
  assert.deepEqual(read(.56),[['ARE','U','OK!'],0])
  const tracks=vitalTracks(f,hits)
  for(const [i,{event,end}] of hits.entries()){
    const track=tracks.find(v=>v.unit.uid===event.target)
    assert.equal(track.value(end-.001)-track.value(end),event.n)
    assert.equal(read(end)[1],i+1)
  }
  assert.deepEqual(read(.17),[['ARE'],0])
})
