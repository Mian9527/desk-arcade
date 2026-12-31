import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {createLiveScore} from '../live/score.mjs'
import {whipHits,whipPose} from '../whip-shot.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'
import {createStage} from '../live/stage.mjs'
import {createLiveHUD} from '../live/hud.mjs'
import * as T from '../../../release/public/office/three.js'

function trace(){
  const marks=[]
  const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>{
    assert.ok(!args.some(v=>typeof v==='number'&&!Number.isFinite(v)),String(k))
    if(k==='fill'&&o.fillStyle==='#ffe572')marks.push('star')
    if(k==='stroke'&&o.strokeStyle==='#420672')marks.push('arc')
    if(k==='stroke'&&['#09286b','#520b72'].includes(o.strokeStyle))marks.push(o.strokeStyle)
    if(k==='fillText'&&String(args[0]).startsWith('−'))marks.push(args[0])
  })})
  return {marks,c}
}

test('窄屏逐鞭显示实际伤害，极简不附加电鞭，收势和倒带清除星星',()=>{
  const {after}=sample(3,'skill')
  const plan=effectPlan(after.fight,'full')
  const points=Array.from({length:48},(_,i)=>({x:i%8*42+21,y:Math.floor(i/8)*44+22,w:42,h:44}))
  const at=t=>{
    const {marks,c}=trace()
    drawBeat(c,plan,points,t*.81)
    return marks
  }
  assert.ok(!effectPlan(after.fight,'quiet').whip)
  for(const {at:t,event} of plan.whip)assert.ok(at(t+.003).includes('−'+event.n))
  assert.equal(at(.85).filter(x=>x==='star').length,3)
  assert.ok(!at(.74).includes('star'))
  assert.deepEqual(at(1),[])
})

test('马抱锅星级改变电鞭轮廓，倒带不串色且五次伤害不变',()=>{
  const {after}=sample(3,'skill')
  const plan=effectPlan(after.fight,'full')
  const points=Array.from({length:48},(_,i)=>({x:i%8*42+21,y:Math.floor(i/8)*44+22,w:42,h:44}))
  for(const [horseStar,ink] of [[2,'#09286b'],[3,'#520b72'],[1,'arc']]){
    points[plan.main.origin].horseStar=horseStar
    for(const {at,event} of plan.whip){
      const {marks,c}=trace()
      drawBeat(c,plan,points,(at+.003)*.81)
      assert.ok(marks.includes(ink))
      assert.ok(marks.includes('−'+event.n))
      assert.ok(!marks.some(m=>m.startsWith('#')&&m!==ink))
    }
  }
})

test('3D 五次电弧从腕点发出，末鞭的眩晕星与日志同帧，后拖不残留',async t=>{
  class Display{setSize(){} setPixelRatio(){} render(){} dispose(){}}
  const ink={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(960,640)
  const {before,after}=sample(3,'skill'),score=createLiveScore(before,after)
  await arena.prepare(score)
  const {marks,c}=trace(),hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const at=(time,reduced=false)=>{
    marks.length=0
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width:960,height:640})
    return marks.slice()
  }
  const hits=score.events.filter(e=>e.type==='bolt')
  for(const hit of hits)assert.ok(at(hit.time).includes('arc'))
  const end=hits[4].time
  assert.equal(at(end).filter(x=>x==='star').length,3)
  assert.ok(!at(end-.001).includes('star'))
  assert.ok(!at(end,true).includes('arc'))
  assert.ok(!at(score.duration).includes('arc'))
})

test('马抱锅双手画圆后左右换手，末鞭双臂高举再下压；打断不补鞭，免晕不冒星',()=>{
  const {after}=sample(3,'skill')
  const events=after.fight.fx,uid=events.find(e=>e.type==='bolt').source
  const hits=whipHits(events,uid)
  assert.ok(hits[4].stun)
  assert.ok(!whipHits(events.filter(e=>e.type!=='stun'),uid)[4].stun)
  const short=whipHits(events.filter(e=>e.type==='bolt').slice(0,2),uid)
  assert.equal(short.length,2)
  for(const side of [-1,1]){
    const at=t=>whipPose(t,side,hits.length)
    const hands=at(.74).hands
    assert.ok(hands.every(h=>h.y>.91))
    assert.ok(at(hits[4].at).hands.every(h=>h.y<.51))
    assert.ok(at(hits[0].at).hands[0].y>at(hits[1].at).hands[0].y)
    assert.deepEqual(at(1),at(0))
    assert.deepEqual(whipPose(.74,side,short.length),at(0))
    assert.deepEqual(at(.74).hands,hands)
  }
})

test('闪电五连鞭前四击加速，蓄势后第五击才眩晕，回拖不提前扣血',()=>{
  const {before,after}=sample(3,'skill')
  const score=createLiveScore(before,after)
  const hits=score.events.filter(e=>e.type==='bolt')
  assert.deepEqual(hits.map(e=>e.target),[-1,-2,-3,-1,-2])
  const [a,b,c,d,e]=hits.map(e=>e.time)
  assert.ok(b-a>c-b&&c-b>d-c&&e-d>b-a)
  assert.equal(score.events.find(e=>e.type==='stun').time,e)
  const hp=t=>score.at(t).units.get(-2).hp
  assert.ok(hp(e)<hp(e-.001))
  assert.equal(hp(b),hp(e-.001))
  assert.ok(hp(a)>hp(b))
  assert.deepEqual([...score.at(score.duration).units.values()],after.fight.units)
})
