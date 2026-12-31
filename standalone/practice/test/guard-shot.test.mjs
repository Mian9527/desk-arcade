import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {guardPose,guardRoster,guardReturns} from '../guard-shot.mjs'
import {step} from '../rules.mjs'
import {drawBeat} from '../bursts.mjs'
import {createLiveHUD} from '../live/hud.mjs'
import {createStage} from '../live/stage.mjs'
import * as T from '../../../release/public/office/three.js'

function canvas(shieldTint='#a458ff31'){
  const marks=[]
  const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>{
    assert.ok(!args.some(x=>typeof x==='number'&&!Number.isFinite(x)),String(k))
    if(k==='fill'&&o.fillStyle===shieldTint)marks.push('shield')
    if(k==='fill'&&o.fillStyle==='#491082')marks.push('disc')
    if(k==='createRadialGradient'||k==='createLinearGradient')return {addColorStop(){}}
  })})
  return {c,marks}
}

test('平面试招接化发只给有加盾事件的队员亮护盾，替补代放保留原角色',()=>{
  const {before}=sample(3,'cue')
  const [horse,ally]=before.fight.units
  horse.hp=0
  ally.shield=ally.max*2
  const after=step(before,'cue')
  const plan=effectPlan(after.fight,'full')
  assert.ok(plan.guard&&!plan.guard.horse)
  assert.equal(plan.guard.team.length,2)
  const pts=Array.from({length:48},(_,i)=>({x:i%8*40+20,y:Math.floor(i/8)*45+22,w:40,h:45}))
  const at=t=>{
    const {c,marks}=canvas()
    drawBeat(c,plan,pts,t)
    return marks
  }
  assert.equal(at(.64).filter(x=>x==='shield').length,1)
  assert.ok(!at(.42).includes('shield'))
  assert.deepEqual(at(.81),[])
})

test('3D 逐帧上盾、收势、回拖；从相邻日志还原反伤与平面路径一一对应',async t=>{
  class Display{setSize(){} setPixelRatio(){} render(){} dispose(){}}
  const ink={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(960,640)
  const {before,after}=sample(3,'cue'),score=createLiveScore(before,after)
  await arena.prepare(score)
  assert.equal(before.fight.units.find(u=>u.id===3).star,2)
  const {marks,c}=canvas('#34d7ff31'),hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const at=(time,reduced=false)=>{
    marks.length=0
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width:960,height:640})
    return marks.slice()
  }
  const cast=score.beats[0].actions.find(a=>a.guard)
  assert.equal(at(cast.impact).filter(x=>x==='shield').length,3)
  assert.ok(at(cast.impact-.01).includes('disc'))
  assert.ok(!at(cast.impact-.01).includes('shield'))
  assert.ok(!at(cast.impact,true).includes('shield'))
  assert.ok(!at(cast.finish).includes('shield'))
  let prev=after,count=0
  for(let i=0;i<5&&prev.phase==='battle';i++){
    const next=step(prev,'tick')
    const live=createLiveScore(structuredClone(prev),structuredClone(next))
    const flat=effectPlan(next.fight,'full',690,false,guardRoster(next.fight,next.leader))
    const reflected=next.fight.fx.filter(e=>e.type==='reflect').map(e=>[e.source,e.target])
    assert.deepEqual(live.beats[0].actions.filter(a=>a.guardReturn).map(a=>[a.target,a.uid]),reflected)
    assert.deepEqual((flat.attacks??[]).filter(p=>p.guardReturn).map(p=>[p.target,p.source]),reflected)
    count+=reflected.length
    prev=next
  }
  assert.ok(count>0)
})

test('接化发破盾后仍会反弹普攻，装备单独反伤、过载和闪避不冒紫电',()=>{
  const {after}=sample(3,'cue'),f=after.fight
  const member=f.units.find(u=>!u.side&&!u.captain)
  member.shield=0
  const strike={source:-1,target:member.uid,type:'crit',n:14}
  const reflect={source:member.uid,target:-1,type:'reflect',n:7}
  f.turns=[]
  f.fx=[strike,{type:'heal',source:-1,target:-1},reflect,{...reflect,n:40}]
  const marked=guardRoster(f,3)
  assert.equal(guardReturns(f,marked).get(strike),reflect)
  assert.equal(guardReturns(f,guardRoster(f,1)).size,0)
  assert.equal(guardReturns({...f,cues:1},guardRoster({...f,cues:1},3)).size,0)
  for(const type of ['miss','burst','wave'])assert.equal(guardReturns({...f,fx:[{...strike,type},reflect]},marked).size,0)
})

test('接、化、发双手上下换位再同向推出，镜像和倒拖后复位',()=>{
  for(const dir of [-1,1]){
    const at=t=>guardPose(t,dir)
    const a=at(.28),b=at(.45),push=at(.66)
    assert.ok((a.hands[0].y-a.hands[1].y)*(b.hands[0].y-b.hands[1].y)<0)
    assert.ok(push.hands.every(h=>h.x*dir>0))
    assert.deepEqual(at(1),at(0))
    assert.deepEqual(at(.66),push)
  }
})

test('接化发在推出时同步上盾，回拖复原；不增加攻击或反伤事件',()=>{
  const {before,after}=sample(3,'cue'),copy=structuredClone(after)
  const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.type==='cue')
  assert.ok(a.guard)
  assert.ok(effectPlan(after.fight,'full').guard)
  assert.ok(!effectPlan(after.fight,'quiet').guard)
  assert.ok(!effectPlan(sample(3,'skill').after.fight,'full').guard)
  const fx=a.fx.filter(e=>e.type==='shield')
  assert.equal(fx.length,3)
  for(const e of fx){
    const shield=t=>score.at(t).units.get(e.target).shield
    assert.equal(shield(a.impact)-shield(a.impact-.001),e.n)
    assert.equal(shield(a.start),shield(a.impact-.001))
  }
  assert.ok(!score.events.some(e=>e.type==='reflect'||e.damage))
  assert.deepEqual(after,copy)
})
