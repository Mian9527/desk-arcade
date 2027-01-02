import test from 'node:test'
import {shooter,release,catchTime} from '../jump-shot.mjs'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {overlay} from './overlay.mjs'
import {sample} from '../showcase.mjs'
import {uppercut,upperPose,upperTime,contact as upperAt} from '../red-uppercut.mjs'
import {effectPlan as upperPlan} from '../effects.mjs'
import {step} from '../rules.mjs'
import {attackPreview} from '../attack-preview.mjs'
import {weapons,wigPose} from '../weapons.mjs'
import {partingFrame} from '../parting.mjs'
import {createLiveScore} from '../live/score.mjs'
import {createStage} from '../live/stage.mjs'
import {createScore} from '../showcase3d/arena/score.mjs'
import {createLiveHUD} from '../live/hud.mjs'

const ink={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}
test('宇宙鸡场母舰扫描后轰炸，飞碟随破壳出现，回拖清除',async t=>{
  const {before,after}=sample(35)
  const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.moveId===35)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(920,590)
  await arena.prepare(score)
  const colors=[]
  const c=new Proxy({globalAlpha:1,fill(){colors.push(this.fillStyle)}},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const i=a.fx.findIndex(e=>e.text==='破壳'),chick=arena.models.get(a.fx[i].target)
  function draw(time){
    colors.length=0
    const ctx=score.at(time)
    arena.draw(ctx,{})
    hud.update(ctx,{width:920,height:590})
    return [colors.includes('#bf50ff5c'),colors.includes('#4a3c88'),chick.visible]
  }
  const scan=draw(a.finish*.41)
  assert.deepEqual(scan,[true,false,false])
  assert.deepEqual(draw(a.at[i]+.02),[false,true,true])
  const high=chick.position.y
  assert.deepEqual(draw(a.finish),[false,false,true])
  assert.ok(high>chick.position.y)
  assert.deepEqual(draw(a.finish*.41),scan)
})
test('加个鸡腿夹取、治疗和两只小鸡加攻同拍，回拖复原',async t=>{
  const {before,after}=sample(31)
  const score=createLiveScore(before,after),a=score.beats[0].actions[0]
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(920,590)
  await arena.prepare(score)
  const colors=[]
  const c=new Proxy({globalAlpha:1,createLinearGradient:()=>({addColorStop(){}}),fill(){colors.push(this.fillStyle)}},
    {get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const draw=time=>{
    colors.length=0
    const ctx=score.at(time)
    arena.draw(ctx,{})
    hud.update(ctx,{width:920,height:590})
    return [!!arena.models.get(a.uid).userData.meal.lunch,ctx.units.get(a.fx[1].target).hp,
      colors.includes('#37ed8d'),colors.filter(v=>v==='#ffcd21').length]
  }
  const start=draw(a.start),lift=draw(a.impact*.46),bite=draw(a.impact+.12)
  assert.deepEqual(lift,[true,start[1],false,0])
  assert.deepEqual(bite,[true,start[1]+a.fx[1].n,true,2])
  assert.equal(draw(a.finish)[0],false)
  assert.deepEqual(draw(a.impact*.46),lift)
  assert.deepEqual(draw(a.start),start)
})
test('探头轻啄只让召唤小鸡缩身前啄一次，回拖复现且底座水平',async t=>{
  const {before,after}=attackPreview(55)
  const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.type==='attack')
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  const draw=(q,r=0)=>{
    const state=score.at(a.start+(a.impact-a.start)*q+(a.finish-a.impact)*r)
    arena.draw(state,{})
    const m=arena.models.get(a.uid),base=m.getObjectByName('court-base')
    assert.ok(state.units.get(a.uid).summon&&state.units.get(a.uid).chick)
    assert.equal(m.userData.strike.shape,'beak')
    assert.ok(new T.Vector3(0,1,0).applyQuaternion(base.getWorldQuaternion(new T.Quaternion())).y>.999)
    return {height:m.scale.y,x:m.position.x,lean:m.rotation.z,hp:state.units.get(a.target).hp}
  }
  const idle=draw(0),load=draw(.44),hit=draw(1)
  assert.ok(load.height<idle.height*.94&&load.x<idle.x)
  assert.ok(hit.x>idle.x+.2&&hit.lean<-.35)
  assert.equal(a.fx.length,1)
  assert.equal(draw(.99).hp,idle.hp)
  assert.equal(draw(1,.5).hp,idle.hp-a.fx[0].n)
  assert.deepEqual(draw(.44),load)
})
class Display{
  setSize(){}
  setPixelRatio(){}
  render(){}
  dispose(){}
}
test('压哨三分瞄准最远陪练，压腕时起跳，单球高抛，命中一次并可回拖',async t=>{
  const {before,after}=sample(24)
  assert.deepEqual(step(before,'tick'),after)
  const score=createLiveScore(before,after),a=score.beats[0].actions[0]
  assert.equal(a.target,-4)
  assert.equal(a.fx.filter(e=>e.type==='ball').length,1)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  const frame=time=>{
    const state=score.at(time)
    arena.draw(state,{})
    const m=arena.models.get(a.uid),ball=m.getObjectByName('held-streetball')
    return {y:m.position.y,pos:ball.getWorldPosition(new T.Vector3()),visible:ball.visible,hp:state.units.get(a.target).hp}
  }
  const low=frame(a.release*.32),up=frame(a.release),flight=frame((a.release+a.impact)/2)
  assert.ok(up.y>low.y+.18&&flight.pos.y>up.pos.y)
  assert.ok(flight.visible&&flight.pos.x>up.pos.x)
  assert.equal(up.hp,flight.hp)
  const hit=frame(a.impact+.01)
  assert.equal(hit.hp,up.hp-a.fx[1].n)
  assert.ok(!hit.visible)
  assert.equal(frame(a.finish-.002).hp,hit.hp)
  assert.deepEqual(frame((a.release+a.impact)/2),flight)
})

function duel(side=0,demoAttack=true,id=0,type='hit',n=20){
  const unit=(uid,id,side,pos)=>({uid,id,side,pos,hp:100,max:100,mods:{},mp:0,range:3,damage:0,taken:0})
  const a=unit(1,id,side,side?29:26),b=unit(2,11,1-side,side?26:29)
  const before={units:[a,b],demoAttack}
  const after={units:[a,{...b,hp:100-n}],demoAttack}
  const fx=[{type,source:1,target:2,from:a.pos,to:b.pos,n,text:n?'':type==='miss'?'闪':'挡'}]
  const actions=[{type:'attack',uid:1,target:2,from:a.pos,to:b.pos,fx}]
  const match={live:true,frames:[{before,after,beat:1,actions}]}
  return {...createScore(match),match}
}

test('机甲合体在双拳落地时分发护盾，回拖、简化演出和解体恢复两名队员',async t=>{
  const {before,after}=sample(17,'duet',19)
  assert.deepEqual(sample(30,'duet',19).after.fight,after.fight)
  const s=createLiveScore(before,after),a=s.beats[0].actions.find(a=>a.type==='duet')
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(920,590)
  await arena.prepare(s)
  const pair=[a.uid,a.target].map(uid=>arena.models.get(uid))
  const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const draw=(time,reduced=false)=>{
    const ctx=s.at(time,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width:920,height:590})
    assert.ok(pair.every(m=>m.getObjectByName('court-base').visible))
    return pair.map(m=>m.getObjectByName('uv-print').visible)
  }
  assert.deepEqual(draw(a.start),[true,true])
  assert.deepEqual(draw(a.peak),[false,false])
  assert.ok(!pair[0].getObjectByName('mech-fist-0').visible)
  const team=before.fight.units.filter(u=>!u.side)
  assert.equal(team.length,3)
  for(const u of team){
    const shield=time=>s.at(time).units.get(u.uid).shield
    const rate=[a.uid,a.target].includes(u.uid)?.30:.15
    assert.equal(shield(a.impact-.001),u.shield)
    assert.equal(shield(a.impact)-u.shield,Math.round(u.max*rate))
    assert.equal(s.at(a.finish).units.get(u.uid).pos,u.pos)
  }
  assert.deepEqual(draw(a.impact),[false,false])
  assert.deepEqual(draw(a.finish),[true,true])
  assert.deepEqual(draw(a.peak),[false,false])
  assert.deepEqual(draw(a.peak,true),[true,true])
  assert.ok(pair[0].getObjectByName('mech-fist-0').visible)
})

test('全自动下蛋弹射后悬停，分批点火，俯冲加速并在各自的记录时刻到达',async()=>{
  const {missilePose}=await import('../mech-salvo.mjs')
  const core={x:320,y:290},pos={x:570,y:320}
  const frame=(q,index=0)=>missilePose(q,100,core,{index,at:1+index*.16,pos},1)
  assert.ok(frame(.46).y<frame(.35).y)
  assert.equal(frame(.5).y,frame(.55).y)
  assert.equal(frame(.55).thrust,0)
  assert.ok(frame(.61).thrust>0&&frame(.61,2).thrust===0)
  for(let i=0;i<3;i++){
    const at=1+i*.16,hit=frame(at,i)
    assert.ok(Math.hypot(hit.x-pos.x,hit.y-pos.y)<1e-6)
    assert.ok(hit.y-frame(at-.05,i).y>frame(at-.05,i).y-frame(at-.1,i).y)
    assert.ok(frame(.77,i).thrust>0)
  }
})

test('全自动下蛋按实际目标发射，满盾不叠盾，格挡和整拍录像可还原',async()=>{
  const {record,history}=await import('../archive.mjs')
  const {effectPlan}=await import('../effects.mjs')
  const {salvoTargets}=await import('../mech-salvo.mjs')
  for(const count of [1,2,4]){
    const {before}=sample(17)
    before.seq=0
    before.fight.units=before.fight.units.filter(u=>u.uid>=-count)
    const actor=before.fight.units[0]
    actor.shield=actor.max*2
    before.fight.units.find(u=>u.uid===-1).shield=500
    const after=step(before,'tick')
    const {main}=effectPlan(after.fight)
    const hits=salvoTargets(main.events,actor.uid,e=>e.to)
    assert.equal(hits.length,Math.min(3,count))
    assert.ok(hits[0].blocked)
    assert.ok(!main.events.some(e=>e.type==='shield'))
    assert.equal(after.fight.units[0].shield,actor.shield)
    const rows=[record(null,before,'start'),record(before,after,'tick')]
    assert.deepEqual(history(JSON.parse(JSON.stringify(rows)),1).at(-1).fight,after.fight)
  }
})

test('全自动下蛋双翼上翻，三枚导弹按实战记录命中，收翼与回拖不残留',async t=>{
  const {before,after}=sample(17,'skill')
  const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.moveId===17)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(920,590)
  await arena.prepare(score)
  const model=arena.models.get(a.uid)
  const wings=[0,1].map(i=>model.getObjectByName('wing-pod-'+i))
  const pen=new Proxy({},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>pen}})
  function draw(time,reduced=false){
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width:920,height:590})
    return wings.map(p=>p.rotation.z)
  }
  const fired=draw(a.release)
  assert.ok(fired[0]<-1.6&&fired[1]>1.6)
  const hits=score.events.filter(e=>e.type==='egg'&&e.source===a.uid)
  assert.equal(hits.length,3)
  assert.equal(score.at(a.impact-.001).units.get(a.uid).shield,0)
  assert.equal(score.at(a.impact).units.get(a.uid).shield,257)
  for(const hit of hits){
    const hp=t=>score.at(t).units.get(hit.target).hp
    draw(hit.time)
    assert.equal(hp(hit.time-.001)-hp(hit.time),hit.n)
  }
  assert.ok(draw(a.finish).every(v=>Math.abs(v)<.001))
  assert.ok(draw(a.release,true).every(v=>Math.abs(v)<.001))
  assert.deepEqual(draw(a.release),fired)
})

test('鸡不可失先爆开再给新旧小鸡披甲充能，召唤满员仍授予增益',async t=>{
  const {before,after}=sample(1,'duet',25)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const move=score.beats[0].actions.find(a=>a.popcorn)
  const c=new Proxy({},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const draw=(time,reduced=false)=>{
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
    return ctx
  }
  draw(0)
  const eggs=move.fx.filter(e=>e.type==='egg')
  assert.equal(eggs.length,2)
  draw(move.impact-.03)
  assert.ok(eggs.every(e=>!arena.models.get(e.target).visible))
  const born=draw(move.impact+.09)
  for(const e of eggs){
    assert.ok(arena.models.get(e.target).visible)
    assert.equal(born.units.get(e.target).shield,0)
  }
  const armed=draw(move.returnAt+.09)
  for(const e of eggs){
    const u=armed.units.get(e.target)
    assert.equal(u.shield,Math.round(u.max*.5))
    assert.equal(u.mp,40)
  }
  draw(.13)
  assert.ok(eggs.every(e=>!arena.models.get(e.target).visible))
  for(const [count,boost,expected] of [[1,true,4],[5,false,1],[6,false,0]]){
    const {before:state}=sample(36,'duet',25)
    const chick=after.fight.units.find(u=>u.chick)
    for(let i=0;i<count;i++)state.fight.units.push({...chick,uid:900+i,pos:32+i,shield:0,mp:0,tempo:-100})
    if(boost)state.fight.perks=['brood']
    const end=step(state,'tick'),s=createLiveScore(state,end)
    const a=s.beats[0].actions.find(v=>v.popcorn)
    assert.equal(a.fx.filter(e=>e.type==='egg').length,expected)
    for(const type of ['shield','energy']){
      const recipients=a.fx.filter(e=>e.type===type)
      assert.equal(recipients.length,count+expected)
      assert.ok(recipients.every(e=>a.at[a.fx.indexOf(e)]===a.returnAt))
    }
    assert.deepEqual([...s.at(s.duration).units.values()],end.fight.units)
  }
})

test('鸡场执法只给实战眩晕目标盖章，先判罚后两侧破壳，免疫仍能召唤',async t=>{
  const {before,after}=sample(1,'duet',1)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const move=score.beats[0].actions.find(a=>a.penalty)
  const c=new Proxy({},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const draw=(time,reduced=false)=>{
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
    return ctx
  }
  draw(0)
  const stun=move.fx.find(e=>e.type==='stun'),eggs=move.fx.filter(e=>e.type==='egg')
  assert.equal(stun.target,-1)
  assert.deepEqual(eggs.map(e=>e.to),[stun.to-1,stun.to+1])
  assert.equal(move.at[move.fx.indexOf(stun)],move.impact)
  draw(move.impact+.08)
  assert.ok(arena.models.get(stun.target).scale.y<.9)
  assert.ok(eggs.every(e=>!arena.models.get(e.target).visible))
  draw(move.returnAt+.10)
  assert.ok(eggs.every(e=>arena.models.get(e.target).visible))
  draw(.18)
  assert.ok(eggs.every(e=>!arena.models.get(e.target).visible))
  assert.equal(arena.models.get(stun.target).scale.y,1)
  const {before:state}=sample(9,'duet',1)
  state.fight.units.find(u=>u.uid===-1).mods.immune=true
  const end=step(state,'tick'),s=createLiveScore(state,end)
  const action=s.beats[0].actions.find(a=>a.penalty)
  assert.equal(action.fx.some(e=>e.type==='stun'),false)
  assert.equal(action.fx.filter(e=>e.type==='egg').length,2)
  assert.deepEqual([...s.at(s.duration).units.values()],end.fight.units)
})

test('全鸡出动按实际召唤记录分批降落，回拖不提前生成单位，简化模式跳过空降',async t=>{
  const {before,after}=sample(1,'cue')
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const move=score.beats[0].actions.find(a=>a.reinforce)
  const c=new Proxy({},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const draw=(time,reduced=false)=>{
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
    return ctx
  }
  draw(0)
  const tip=arena.models.get(move.uid).getObjectByName('held-egg')
  const eggs=move.fx.filter(e=>e.type==='egg')
  assert.equal(eggs.length,3)
  const [mech,first,last]=eggs.map(e=>arena.models.get(e.target))
  const flight=draw(move.impact-.08)
  assert.ok(tip.visible&&mech.visible&&mech.position.y>.1&&!first.visible&&!last.visible)
  assert.ok(!flight.units.has(eggs[0].target))
  draw(move.impact+.14)
  assert.ok(mech.visible&&first.visible&&last.visible&&first.position.y>0&&last.position.y>0)
  const sideways=last.position.x
  draw(move.at[2]+.02)
  assert.ok(first.position.y<.01&&last.position.y>.05)
  assert.ok(Math.abs(last.position.x-sideways)>.05)
  draw(move.returnAt+.06)
  assert.ok([mech,first,last].every(m=>m.visible&&m.position.y<.01))
  draw(.1)
  assert.ok([mech,first,last].every(m=>!m.visible))
  draw(move.impact-.08,true)
  assert.ok(!mech.visible)
  assert.ok(eggs.every(e=>after.fight.units.find(u=>u.uid===e.target).haste===100))
  for(const [count,boost,expected] of [[1,true,6],[5,false,1],[6,false,0]]){
    const {before:state}=sample(1,'cue')
    const chick=after.fight.units.find(u=>u.chick&&u.id===10)
    for(let i=0;i<count;i++)state.fight.units.push({...chick,uid:900+i,pos:32+i,haste:0})
    if(boost)state.fight.perks=['brood']
    const end=step(state,'cue'),s=createLiveScore(state,end)
    const a=s.beats[0].actions.find(v=>v.reinforce)
    assert.equal(a.reinforce.filter(v=>v!=null).length,expected)
    assert.ok(a.at.every((t,i)=>t<=a.returnAt&&(!i||t>=a.at[i-1])))
    const team=end.fight.units.filter(u=>u.chick)
    assert.equal(team.length,count+expected)
    assert.ok(team.every(u=>u.haste===100))
    assert.deepEqual([...s.at(s.duration).units.values()],end.fight.units)
  }
})

test('蛋壳炸弹二维只绘一颗蛋，满员不留待孵的蛋壳',async()=>{
  const {drawBeat}=await import('../bursts.mjs')
  const {effectPlan}=await import('../effects.mjs')
  const {after}=sample(10)
  const plan=effectPlan(after.fight)
  const points=Array.from({length:48},(_,i)=>({x:i%8*100,y:Math.floor(i/8)*100,w:90,h:90}))
  const frame=t=>{
    const fills=[]
    const c=new Proxy({fill(){fills.push(this.fillStyle)}},{get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t)
    return fills
  }
  assert.equal(frame(.43).filter(x=>x==='#fff9db').length,1)
  assert.ok(frame(.68).includes('#fff7ce'))
  plan.main.events=plan.main.events.filter(e=>e.text!=='破壳')
  assert.ok(!frame(.68).includes('#fff7ce'))
  assert.ok(frame(.68).includes('#ffae00'))
})

test('蛋壳炸弹只抛一颗，按破壳记录从落点跳出，满员、双倍和回拖均还原',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const c=new Proxy({},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  for(const [count,boost,expected] of [[0,false,1],[0,true,2],[6,false,0]]){
    const {before,after}=sample(10)
    const chick=after.fight.units.find(u=>u.chick)
    for(let i=0;i<count;i++)before.fight.units.push({...chick,uid:900+i,pos:32+i,tempo:-100})
    if(boost)before.fight.perks=['brood']
    const end=step(before,'tick'),score=createLiveScore(before,end)
    await arena.prepare(score)
    const a=score.beats[0].actions.find(v=>v.moveId===10)
    const draw=(time,reduced=false)=>{
      const ctx=score.at(time,reduced)
      arena.draw(ctx,{})
      hud.update(ctx,{width:1200,height:800})
      return ctx
    }
    const birds=a.fx.filter(e=>e.text==='破壳')
    assert.equal(birds.length,expected)
    assert.ok(a.fx.filter(e=>e.type==='egg'&&e.n).length>1)
    draw(.18)
    assert.ok(arena.models.get(a.uid).scale.y<.94,'下蹲捧蛋')
    draw(.55)
    arena.scene.traverse(m=>{if(m.name==='egg-flight')assert.ok(!m.visible)})
    for(const e of birds){
      const time=a.at[a.fx.indexOf(e)],m=arena.models.get(e.target)
      assert.ok(!draw(time-.001).units.has(e.target))
      draw(time+.001)
      assert.ok(m.position.distanceTo(arena.point(a.fx[0].to))<.55)
      draw(time+.09)
      assert.ok(m.position.y>.32)
      const base=m.getObjectByName('court-base').getWorldPosition(new T.Vector3())
      assert.ok(base.distanceTo(arena.point(e.to))<.001,'底座留在出生格')
      draw(.2)
      assert.ok(!m.visible)
    }
    assert.deepEqual([...draw(score.duration,true).units.values()],end.fight.units)
  }
})

test('御鸡出征先举杖分蛋，破壳后点地同步给新旧小鸡加盾，回拖和简化播放还原',async t=>{
  const {before,after}=sample(1,'skill')
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const move=score.beats[0].actions.find(a=>a.royal)
  const c=new Proxy({},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const draw=(time,reduced=false)=>{
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
    return ctx
  }
  draw(0)
  const tip=arena.models.get(move.uid).getObjectByName('held-egg')
  const home=tip.position.clone(),eggs=move.fx.filter(e=>e.type==='egg')
  assert.equal(eggs.length,2)
  draw(move.peak)
  assert.ok(tip.visible&&tip.position.y>home.y+.10)
  draw(move.release+.1)
  assert.ok(!tip.visible)
  draw(move.impact-.1)
  for(const e of eggs)assert.ok(!arena.models.get(e.target).visible)
  const born=draw(move.impact+.14)
  for(const e of eggs){
    assert.ok(arena.models.get(e.target).position.y>.25)
    assert.equal(born.units.get(e.target).shield,0)
  }
  const guard=draw(move.returnAt)
  for(const e of eggs)assert.equal(guard.units.get(e.target).shield,100)
  assert.ok(tip.position.y<home.y-.10)
  draw(move.peak)
  assert.ok(tip.visible&&tip.position.y>home.y+.10)
  draw(move.impact,true)
  assert.ok(tip.visible&&tip.position.distanceTo(home)<.001)
  for(const [count,boost,expected] of [[1,true,4],[5,false,1],[6,false,0]]){
    const {before:state}=sample(1,'skill')
    const chick=after.fight.units.find(u=>u.chick)
    for(let i=0;i<count;i++)state.fight.units.push({...chick,uid:900+i,pos:32+i,shield:0,tempo:-100})
    if(boost)state.fight.perks=['brood']
    const end=step(state,'tick'),s=createLiveScore(state,end)
    const a=s.beats[0].actions.find(v=>v.royal)
    assert.equal(a.fx.filter(e=>e.type==='egg').length,expected)
    const guards=a.fx.filter(e=>e.type==='shield')
    assert.equal(guards.length,count+expected)
    assert.ok(guards.every(e=>a.at[a.fx.indexOf(e)]===a.returnAt))
    assert.deepEqual([...s.at(s.duration).units.values()],end.fight.units)
  }
})

test('接化发球先卸力画圆再回推，球随双手腾空，最近对手只挨一次，倒放和简化播放复位',async t=>{
  const {before,after}=sample(0,'duet',11)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const move=score.beats[0].actions.find(a=>a.counter)
  const c=new Proxy({},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const draw=(time,reduced=false)=>{
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
    return ctx
  }
  assert.ok(move.finish-move.start<=1.3)
  draw(0)
  const hero=arena.models.get(move.uid),horse=arena.models.get(move.target)
  const ball=hero.getObjectByName('held-ball'),grip=ball.position.clone()
  const ballAt=t=>{draw(t);return ball.getWorldPosition(new T.Vector3())}
  const receive=ballAt(.43/2)
  assert.ok(Math.abs(receive.x-horse.position.x)<.2)
  draw(.565/2)
  assert.ok(horse.scale.y<.93)
  assert.ok(ballAt(.73/2).x>ballAt(1.01/2).x+.18)
  assert.ok(ballAt(.855/2).y<receive.y-.2)
  assert.ok(ballAt(1.28/2).x>receive.x+.12)
  draw(move.peak)
  assert.ok(hero.position.y>1&&ball.position.y>hero.userData.height)
  assert.equal(draw(move.impact-.01).events.filter(e=>e.damage).length,0)
  assert.equal(draw(move.impact).events.filter(e=>e.damage).length,1)
  const target=arena.models.get(move.counter.victim)
  const hit=ballAt(move.impact)
  assert.ok(Math.abs(hit.x-target.position.x)<.01&&Math.abs(hit.y-target.userData.height*.81)<.01)
  assert.equal(move.counter.goal,20)
  draw(move.returnAt)
  assert.ok(!ball.visible)
  assert.ok(ballAt(.43/2).distanceTo(receive)<.001)
  draw(.85/2,true)
  assert.ok(ball.visible&&ball.position.distanceTo(grip)<.001)
  for(const uid of [move.uid,move.target]){
    const unit=after.fight.units.find(u=>u.uid===uid)
    assert.ok(unit.mods.thorns>=60&&unit.taunt===after.fight.beat+1)
  }
})

test('唱跳篮球换手传遍全队，逐人回能后撤步起跳，只命中最远目标，回拖不留残影',async t=>{
  const {before,after}=sample(0,'duet',10)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const move=score.beats[0].actions.find(a=>a.song)
  const c=new Proxy({},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const draw=(time,reduced=false)=>{
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
    return ctx
  }
  draw(0)
  const hero=arena.models.get(move.uid),ball=hero.getObjectByName('held-ball')
  const home=hero.position.clone(),grip=ball.position.clone()
  draw(.1675)
  assert.ok(ball.position.y<grip.y)
  draw(.28)
  assert.ok(ball.position.x>0&&grip.x<0)
  draw(.55)
  assert.ok(ball.position.distanceTo(grip)<.001)
  assert.equal(move.song.passes.length,2)
  for(const e of move.song.passes){
    const time=move.at[move.fx.indexOf(e)]
    const old=draw(time-.01).units.get(e.target).mp
    assert.equal(draw(time).units.get(e.target).mp,old+35)
    const peer=arena.models.get(e.target)
    const pos=peer.worldToLocal(ball.getWorldPosition(new T.Vector3()))
    assert.ok(Math.abs(pos.y/peer.userData.height-.552)<.02)
  }
  draw(move.peak)
  assert.ok(ball.position.distanceTo(grip)<.001)
  draw(move.release)
  assert.ok(hero.position.x<home.x-.25&&ball.position.y>hero.userData.height)
  const ctx=draw(move.impact)
  assert.equal(ctx.events.filter(e=>e.damage).length,1)
  const target=arena.models.get(move.song.victim)
  assert.equal(move.song.goal,22)
  assert.ok(Math.abs(ball.getWorldPosition(new T.Vector3()).x-target.position.x)<.01)
  draw(move.returnAt)
  assert.ok(!ball.visible)
  draw(2.15)
  assert.ok(ball.visible&&ball.position.distanceTo(grip)<.001)
  draw(0)
  assert.ok(ball.visible&&ball.position.distanceTo(grip)<.001&&hero.position.distanceTo(home)<.001)
  draw(.763,true)
  assert.ok(ball.position.distanceTo(grip)<.001)
})

test('球里怎么有鸡逐个砸中头顶后孵化，最后破壳，倒放和简化播放不残留',async t=>{
  const {before,after}=sample(0,'duet',9)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const move=score.beats[0].actions.find(a=>a.hatchShot)
  const c=new Proxy({},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const draw=(time,reduced=false)=>{
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
  }
  draw(.17)
  const hero=arena.models.get(move.uid),ball=hero.getObjectByName('held-ball')
  const grip=ball.position.clone()
  assert.equal(move.hatchShot.length,3)
  draw(move.release)
  assert.ok(ball.position.y>hero.userData.height)
  for(const hit of move.hatchShot){
    const time=move.at[hit.i],chick=arena.models.get(hit.chicks[0])
    draw(time-.01)
    assert.ok(!chick.visible)
    draw(time)
    const p=ball.getWorldPosition(new T.Vector3()),target=arena.models.get(hit.id)
    assert.ok(Math.abs(p.x-target.position.x)<.01)
    assert.ok(Math.abs(p.y-target.userData.height)<.10)
    assert.ok(chick.visible&&chick.position.distanceTo(p)<.2)
    draw(time+.14)
    assert.ok(chick.position.y>.7)
  }
  draw(move.returnAt)
  assert.ok(!ball.visible)
  draw(.17)
  assert.ok(ball.visible&&ball.position.distanceTo(grip)<.001)
  draw(.54,true)
  assert.ok(ball.visible&&ball.position.distanceTo(grip)<.001)
})

test('鹅来运转用同一颗球短传、高抛、空接双击，回拖仍在手中',async t=>{
  const {before,after}=sample(0,'duet',0)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const move=score.beats[0].actions.find(a=>a.alley)
  assert.deepEqual(move.fx.filter(e=>e.target===move.alley.victim).map(e=>e.type),['ball','ball','stun'])
  const actor=arena.models.get(move.uid),goose=arena.models.get(move.target)
  const c=new Proxy({},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const draw=(q,reduced=false)=>{
    const ctx=score.at(move.start+q,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
  }
  draw(0)
  const ball=actor.getObjectByName('held-ball'),home=actor.position.clone()
  const center=q=>{draw(q);assert.ok(ball.visible);return ball.getWorldPosition(new T.Vector3())}
  const bystanders=[...arena.models].filter(([id,m])=>m.visible&&id!==move.uid&&id!==move.alley.victim)
    .map(([id,m])=>[id,m,m.position.clone()])
  assert.ok(bystanders.length>1)
  for(let i=1;i<119;i++){
    draw(i/100)
    for(const [id,m,start] of bystanders)
      assert.ok(m.position.distanceTo(start)<.001,'空接挤动了 '+id+' @ '+i)
  }
  const pass=center(.15)
  assert.ok(pass.distanceTo(goose.localToWorld(new T.Vector3(0,.425*goose.userData.height,.155)))<.001)
  assert.ok(center(.28).y>pass.y)
  const top=center(.535)
  assert.ok(actor.position.y>1.48&&ball.position.y>actor.userData.height)
  const hit=center(.78)
  assert.ok(top.y>hit.y&&center(.837).y>hit.y)
  assert.ok(center(.895).distanceTo(hit)<.05)
  center(1.067)
  assert.ok(actor.position.y>1.25,'收球回位时必须越过人群')
  assert.ok(center(.535).distanceTo(top)<.001)
  draw(.535,true)
  assert.ok(actor.position.distanceTo(home)<.001)
})

test('只因铁山靠拍球、两次耸肩再撞击，四个对手一起离地，回拖后原位复现',async t=>{
  const {before,after,title}=sample(0,'cue')
  assert.equal(title,'只因铁山靠')
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const move=score.beats[0].actions.find(a=>a.shoulder)
  const actor=arena.models.get(move.uid)
  const targets=move.fx.filter(e=>e.type==='ball')
  assert.equal(targets.length,4)
  const draw=(q,reduced=false)=>arena.draw(score.at(move.start+(move.finish-move.start)*q,reduced),{})
  draw(0)
  const home=actor.position.clone(),ball=actor.getObjectByName('held-ball'),y=ball.position.y
  draw(.114)
  assert.ok(ball.position.y<y*.65)
  draw(.26)
  assert.ok(actor.rotation.z>0)
  draw(.42)
  assert.ok(actor.rotation.z<0)
  draw(.66)
  assert.ok(actor.position.x>home.x+.18)
  const check=()=>{
    draw(.8)
    for(const e of targets){
      const model=arena.models.get(e.target)
      assert.ok(model.position.y>.3)
      assert.ok(Math.abs(model.getObjectByName('court-base').getWorldPosition(new T.Vector3()).y)<.001)
    }
  }
  check()
  draw(.8,true)
  for(const e of targets)assert.equal(arena.models.get(e.target).position.y,0)
  check()
  draw(1)
  assert.ok(actor.position.distanceTo(home)<.001)
  for(const e of targets)assert.ok(arena.models.get(e.target).position.distanceTo(arena.point(e.to))<.001)
})

test('点歌飞盘后仰、挥棒和收势时底座都固定在原格',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(820,500)
  const {before,after}=attackPreview(29),score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions[0],base=arena.models.get(a.uid).getObjectByName('court-base')
  for(const time of [a.start+.22*(a.impact-a.start),a.start+.44*(a.impact-a.start),(a.impact+a.finish)/2]){
    arena.draw(score.at(time),{})
    assert.ok(base.getWorldPosition(new T.Vector3()).distanceTo(arena.point(a.from))<.001)
    assert.ok(new T.Vector3(0,1,0).applyQuaternion(base.getWorldQuaternion(new T.Quaternion())).y>.9999)
  }
})

test('暴扣镜头内金话筒的普攻唱片继续飞行，回拖能复现弹道',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before}=sample(0)
  before.fight.units.find(u=>!u.side&&u.id===29).tempo=100
  const score=createLiveScore(before,step(before,'tick'))
  const [cast,shot]=score.beats[0].actions
  assert.ok(cast.dunk)
  assert.equal(shot.type,'attack')
  assert.equal(shot.id,29)
  await arena.prepare(score)
  function flight(q){
    const ctx=score.at(shot.start+q*(shot.impact-shot.start))
    assert.equal(ctx.focus,cast)
    arena.draw(ctx,{})
    const discs=arena.weapons.filter(o=>o.visible&&o.name==='attack-shot')
    assert.equal(discs.length,1)
    return discs[0].position.clone()
  }
  const early=flight(.64),late=flight(.88)
  assert.ok(early.distanceTo(late)>.1)
  assert.deepEqual(flight(.64),early)
})

test('普攻命中前不报结果，命中时区分暴击、闪避、格挡',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const text=[]
  const c=new Proxy({fillText(s){text.push(s)}},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  for(const [type,n,label] of [['crit',36,'暴−36'],['miss',0,'闪'],['hit',0,'挡']]){
    const score=duel(0,true,0,type,n)
    await arena.prepare(score)
    const {impact}=score.beats[0].actions[0]
    const visible=time=>{
      text.length=0
      const ctx=score.at(time)
      arena.draw(ctx,{})
      hud.update(ctx,{width:1200,height:800})
      return text.includes(label)
    }
    assert.equal(visible(impact-.001),false)
    assert.equal(visible(impact),true,label)
  }
})

test('普攻试招贴近两边立牌，返回实战立即恢复共享镜头与棋盘坐标',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  async function project(demo){
    const score=duel(0,demo)
    await arena.prepare(score)
    const cells=arena.draw(score.at(0),{})
    return [cells[26].x,cells[29].x,cells[29].y]
  }
  const regular=await project(false)
  const [left,right,bottom]=await project(true)
  assert.ok(right-left>560&&left>220&&right<980)
  assert.ok(bottom>460&&bottom<650)
  assert.deepEqual(await project(false),regular)
})

test('普攻试招 双方篮球都由持球侧飞出，命中扣血，回拖到同一时刻还原同一投射物',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  for(const side of [0,1]){
    const score=duel(side)
    await arena.prepare(score)
    const {impact}=score.beats[0].actions[0]
    function observe(time){
      const ctx=score.at(time)
      arena.draw(ctx,{})
      const objects=[]
      arena.scene.traverseVisible(o=>{
        if(o.name==='attack-shot')objects.push(o.getWorldPosition(new T.Vector3()))
      })
      return {objects,hp:ctx.units.get(2).hp}
    }
    const flight=observe(impact-.045)
    assert.equal(flight.objects.length,1)
    assert.equal(flight.hp,100)
    const arrival=observe(impact-.001).objects[0]
    const rival=arena.models.get(2),height=rival.userData.height
    const head=rival.localToWorld(new T.Vector3(0,.98*height,-.09*height))
    assert.ok(arrival.distanceTo(head)<.14*height)
    const {finish}=score.beats[0].actions[0]
    assert.ok((arrival.x-flight.objects[0].x)*(side?-1:1)>0)
    assert.equal(observe(impact).hp,80)
    const actor=arena.models.get(1)
    const back=[.15,.45,.67,.82,.98].map(r=>{
      assert.equal(observe(impact+(finish-impact)*r).hp,80)
      const pos=actor.getObjectByName('return-ball').getWorldPosition(new T.Vector3())
      assert.ok(pos.y>actor.position.y+.21)
      return pos
    })
    assert.ok(back[0].y>arrival.y)
    assert.ok(back.slice(0,3).every((p,i)=>!i||(back[i-1].x-p.x)*(side?-1:1)>0))
    const grip=actor.localToWorld(new T.Vector3(...actor.userData.ball))
    assert.ok(back[2].y>back[3].y&&back[3].y>back[4].y)
    assert.ok(back[2].distanceTo(grip)>back[3].distanceTo(grip))
    assert.ok(back[4].distanceTo(grip)<.01)
    assert.equal(observe(score.duration).objects.length,0)
    assert.deepEqual(observe(impact-.045),flight)
  }
})

test('一键三连按点赞投币收藏分轮，三人各中三次，回拖还原且不补打退场者',async t=>{
  const {before,after}=sample(2,'duet',2)
  const score=createLiveScore(before,after)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.triple)
  const waves=a.fx.filter(e=>e.type==='wave')
  assert.equal(waves.length,9)
  assert.deepEqual(waves.map(e=>e.source),[a.uid,a.uid,a.uid,a.target,a.target,a.target,a.uid,a.uid,a.uid])
  const top=before.fight.units.filter(u=>u.side).sort((a,b)=>b.hp-a.hp)[0]
  assert.ok(waves.every(e=>Math.floor(e.to/8)===Math.floor(top.pos/8)))
  const draw=time=>{
    const frame=score.at(time)
    arena.draw(frame,{})
    return frame.units.get(top.uid).hp
  }
  const damage=waves.filter(e=>e.target===top.uid).map(e=>e.n)
  assert.equal(damage.length,3)
  for(const [i,time] of [.25,.47,.82,1.04].entries()){
    assert.equal(draw(time),top.hp-damage.slice(0,i).reduce((x,y)=>x+y,0))
  }
  assert.equal(draw(.2),top.hp)
  assert.deepEqual([...score.at(score.duration).units.values()],after.fight.units)
  const {before:state}=sample(21,'duet',2)
  const fragile=state.fight.units.find(u=>u.pos===21)
  fragile.hp=1
  const end=step(state,'tick'),s=createLiveScore(state,end)
  const act=s.beats[0].actions.find(a=>a.triple)
  assert.equal(act.fx.filter(e=>e.type==='wave'&&e.target===fragile.uid).length,1)
  assert.ok(act.at.every((v,i)=>!i||v>=act.at[i-1]))
  assert.deepEqual([...s.at(s.duration).units.values()],end.fight.units)
})

test('全麦返场同拍回能、满能时仍加速，回拖和简化播放复位',async t=>{
  const {before}=sample(2,'cue')
  const team=before.fight.units.filter(u=>!u.side)
  team[1].mp=95
  team[2].mp=100
  const after=step(before,'cue')
  const score=createLiveScore(before,after)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.encore)
  const actor=arena.models.get(a.uid)
  const draw=(time,reduced=false)=>{
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    return team.map(u=>ctx.units.get(u.uid).mp)
  }
  assert.deepEqual(draw(a.impact-.01),[20,95,100])
  assert.deepEqual(draw(a.impact),[90,100,100])
  assert.deepEqual(draw(.37),[20,95,100])
  assert.ok(actor.rotation.z>.1)
  draw(.37,true)
  assert.equal(actor.rotation.z,0)
  assert.deepEqual(draw(score.duration),[90,100,100])
  assert.equal(actor.rotation.z,0)
  for(const u of after.fight.units)assert.equal(u.haste,u.side?0:after.fight.beat+1)
})

test('全麦开大举麦蓄力、依次震击同排三人，回拖恢复体力和能量',async t=>{
  const {before,after}=sample(2,'skill')
  const score=createLiveScore(before,after)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.concert)
  const waves=a.fx.filter(e=>e.type==='wave')
  assert.equal(waves.length,3)
  const singer=arena.models.get(a.uid)
  const draw=(time,reduced=false)=>{
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    return ctx
  }
  draw(.31)
  assert.ok(singer.rotation.z>.21&&singer.position.y>.11)
  draw(.55)
  assert.ok(singer.rotation.z<-.19)
  const line=before.fight.units.filter(u=>u.side)
  for(const e of waves){
    const time=a.at[a.fx.indexOf(e)]
    const prev=draw(time-.002).units.get(e.target)
    const now=draw(time+.06).units.get(e.target)
    assert.equal(prev.hp-now.hp,e.n)
    assert.equal(now.mp,e.mana[0][1])
    assert.ok(arena.models.get(e.target).rotation.z<-.13)
    assert.equal(Math.floor(e.to/8),Math.floor(waves[0].to/8))
  }
  const other=line.find(u=>!waves.some(e=>e.target===u.uid))
  assert.equal(draw(a.returnAt).units.get(other.uid).hp,other.hp)
  assert.deepEqual(draw(.24).units.get(waves[0].target),line.find(u=>u.uid===waves[0].target))
  draw(.55,true)
  assert.equal(singer.rotation.z,0)
  assert.deepEqual([...draw(score.duration).units.values()],after.fight.units)
})

test('高音破场双向蓄气前倾，底座水平，单次命中后回拖还原',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  for(const side of [0,1]){
    const score=duel(side,true,2)
    await arena.prepare(score)
    const a=score.beats[0].actions[0],src=arena.models.get(1),dst=arena.models.get(2)
    const dir=side?-1:1
    const draw=q=>{
      const frame=score.at(a.start+(a.impact-a.start)*q)
      arena.draw(frame,{})
      for(const m of [src,dst]){
        const up=new T.Vector3(0,1,0).applyQuaternion(m.getObjectByName('court-base').getWorldQuaternion(new T.Quaternion()))
        assert.ok(up.y>.999)
      }
      return frame.units.get(2).hp
    }
    assert.equal(draw(.2),100)
    assert.ok(src.rotation.z*dir>.16)
    assert.equal(draw(.45),100)
    assert.ok(src.rotation.z*dir<-.17)
    const flight=src.userData.flight.position.clone()
    assert.equal(draw(1.26),80)
    assert.ok(dst.rotation.z*dir<-.14)
    assert.equal(draw(1.5),80)
    assert.equal(draw(.45),100)
    assert.ok(src.userData.flight.position.distanceTo(flight)<1e-6)
    assert.equal(dst.rotation.z,0)
    arena.draw(score.at(score.duration),{})
    assert.equal(src.rotation.z,0)
  }
})

test('一刀中分锁定攻击最高者，银发和星刃各自归位，首击击倒时不补刀',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1024,680)
  for(const early of [false,true]){
    const {before}=sample(early?23:16,'duet',18)
    const enemy=before.fight.units.filter(u=>u.side).sort((a,b)=>b.atk-a.atk)[0]
    if(early)enemy.hp=1
    const after=step(before,'tick'),score=createLiveScore(before,after)
    const a=score.beats[0].actions.find(a=>a.type==='duet')
    const cuts=a.fx.filter(e=>e.type==='slash')
    assert.deepEqual(cuts.map(e=>e.source),early?[a.uid]:[a.uid,a.target])
    assert.ok(cuts.every(e=>e.target===enemy.uid))
    assert.equal(enemy.hp-after.fight.units.find(u=>u.uid===enemy.uid).hp,cuts.reduce((n,e)=>n+e.n,0))
    await arena.prepare(score)
    const draw=time=>{
      arena.draw(score.at(time),{})
      return [arena.models.get(a.uid).getObjectByName('held-wig').visible,arena.models.get(a.target).userData.thrown]
    }
    const first=a.at[a.parting.first]
    assert.deepEqual(draw(a.start),[true,false])
    assert.deepEqual(draw(first),[false,!early])
    assert.equal(partingFrame(a,first).hair,1)
    if(!early){
      const second=a.at[a.parting.second]
      assert.ok(second>first)
      assert.equal(partingFrame(a,second).blade,1)
      assert.equal(partingFrame(a,second).hair,1)
    }
    assert.deepEqual(draw(a.finish-.001),[true,false])
    assert.deepEqual(draw(first),[false,!early])
  }
})

test('剪出第三个我逐次落地，分身可当拍出手，首斩击倒不补第二斩，满员不造影',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1024,680)
  for(const mode of ['both','kill','full']){
    const {before}=sample(23,'duet',26)
    const units=before.fight.units
    if(mode==='kill')for(const u of units)if(u.side)u.hp=1
    if(mode==='full')for(let i=0;i<6;i++)units.push({...units[2],uid:101+i,pos:i,summon:true,tempo:-100,range:8})
    const after=step(before,'tick'),score=createLiveScore(before,after)
    const a=score.beats[0].actions.find(v=>v.type==='duet')
    const [cat,editor]=a.shadows
    assert.equal(cat.uid,a.uid)
    assert.equal(editor.uid,a.target)
    assert.equal(!!editor.hit,mode!=='kill')
    if(editor.hit)assert.equal(editor.hit.target,cat.hit.target)
    for(const role of a.shadows){
      assert.equal(!!role.copy,mode!=='full')
      if(!role.copy)continue
      const time=a.at[role.born],id=role.copy.target
      assert.ok(!score.at(time-.001).units.has(id))
      const clone=score.at(time).units.get(id),owner=units.find(u=>u.uid===role.uid)
      assert.equal(clone.pos,role.copy.to)
      assert.equal(clone.atk,Math.round(owner.atk*.6))
      assert.equal(clone.max,Math.round(owner.max*.5))
    }
    await arena.prepare(score)
    const draw=time=>{
      arena.draw(score.at(time),{})
      return a.shadows.map(({uid})=>arena.models.get(uid).position.toArray())
    }
    const contact=draw(a.at[cat.strike])
    if(cat.copy){
      draw(a.at[cat.born])
      assert.equal(arena.models.get(cat.copy.target).scale.y,1)
    }
    assert.notDeepEqual(contact,draw(a.finish))
    assert.deepEqual(draw(a.at[cat.strike]),contact)
  }
})

test('一刀剪掉按高能目标落位，挡伤仍吸能，低能不超取，回拖复原',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1024,680)
  for(const mp of [90,12]){
    const {before}=sample(23)
    const enemy=before.fight.units.find(u=>u.uid===-3)
    for(const u of before.fight.units)if(u.side)u.mp=u===enemy?mp:0
    if(mp===12)enemy.shield=999
    const after=step(before,'tick'),score=createLiveScore(before,after)
    const a=score.beats[0].actions.find(v=>v.type==='cast')
    const [cut]=a.filmCuts
    assert.equal(cut.hit.target,enemy.uid)
    assert.notEqual(cut.hit.target,a.fx[0].target)
    assert.equal(cut.drain,true)
    const time=a.at[cut.i]
    assert.equal(score.at(time-.001).units.get(a.uid).mp,0)
    assert.equal(score.at(time).units.get(a.uid).mp,mp===90?50:20)
    assert.equal(score.at(time).units.get(enemy.uid).mp,mp===90?48:0)
    assert.equal(score.at(time).units.get(a.uid).pos,cut.hit.from)
    await arena.prepare(score)
    const draw=time=>{
      arena.draw(score.at(time),{})
      return arena.models.get(a.uid).position.toArray()
    }
    const contact=draw(time)
    assert.ok(contact[1]<.2)
    draw(a.finish)
    assert.deepEqual(draw(time),contact)
  }
})

test('中分柴发际线突袭按实际目标落位，击倒回能扬发，未击倒不回能，倒放复原',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1024,680)
  for(const kill of [true,false]){
    const {before}=sample(16)
    const enemy=before.fight.units.find(u=>u.uid===-3)
    if(!kill)enemy.hp=Math.floor(enemy.max*.8)
    const after=step(before,'tick'),score=createLiveScore(before,after)
    const a=score.beats[0].actions.find(v=>v.type==='cast')
    const {hit,i,refund}=a.dash
    assert.equal(hit.target,enemy.uid)
    assert.notEqual(hit.target,a.fx[0].target)
    assert.equal(refund,kill)
    assert.equal(a.fx.filter(e=>e.type==='slash').length,1)
    assert.equal(score.at(a.at[i]-.001).units.get(a.uid).mp,0)
    assert.equal(score.at(a.at[i]).units.get(a.uid).mp,kill?80:0)
    assert.equal(score.at(a.at[i]).units.get(a.uid).pos,hit.from)
    await arena.prepare(score)
    const draw=time=>{
      arena.draw(score.at(time),{})
      const m=arena.models.get(a.uid),wig=m.getObjectByName('held-wig')
      return [wig.position.y/m.userData.height,...m.position.toArray(),m.rotation.z]
    }
    const contact=draw(a.at[i])
    const hair=draw(a.at[i]+.54*(a.finish-a.at[i]))[0]
    assert.equal(hair>1,kill)
    assert.deepEqual(draw(a.at[i]),contact)
    assert.ok(draw(a.finish)[0]<1)
  }
})

test('中分柴甩头反击只结算一次，扣额弹回，闪避时掠过，回拖还原',async t=>{
  const {before,after}=attackPreview(16)
  const [hit]=after.fight.fx
  assert.deepEqual(after.fight.fx.map(e=>e.type),['hit'])
  const hp=s=>s.fight.units.find(u=>u.uid===hit.target).hp
  assert.equal(hp(before)-hp(after),hit.n)
  assert.ok(wigPose(.14,0).lean<0&&wigPose(.36,0).lean>0)
  assert.ok(wigPose(1,.115,true).arc>.35)
  assert.equal(wigPose(1,.115,true).press,0)
  assert.equal(wigPose(1,.77).turn,2)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.type==='attack')
  const draw=r=>{
    arena.draw(score.at(a.impact+(a.finish-a.impact)*r),{})
    const model=arena.models.get(a.uid)
    const wig=model.getObjectByName('attack-wig')??model.getObjectByName('held-wig')
    return [wig.name,wig.scale.x/wig.scale.y,...wig.position.toArray(),model.rotation.z]
  }
  const press=draw(.115)
  assert.ok(press[1]>1.2)
  assert.equal(draw(.55)[0],'attack-wig')
  assert.equal(draw(.94)[0],'held-wig')
  assert.deepEqual(draw(.115),press)
})

test('甜心高音先后仰再前倾，单枚音符命中脸部，回拖还原',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=attackPreview(21),score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.type==='attack')
  const draw=q=>arena.draw(score.at(a.start+(a.impact-a.start)*q),{})
  draw(.28)
  const singer=arena.models.get(a.uid),target=arena.models.get(a.target)
  const side=Math.sign(target.position.x-singer.position.x)
  assert.ok(side*singer.rotation.z>.1,'后仰蓄气')
  draw(.54)
  assert.ok(side*singer.rotation.z<-.1,'前倾唱出')
  const base=singer.getObjectByName('court-base')
  assert.ok(new T.Vector3(0,1,0).applyQuaternion(base.getWorldQuaternion(new T.Quaternion())).y>.999)
  const note=()=>arena.weapons.find(v=>v.visible&&v.name==='attack-shot').position.clone()
  draw(.82)
  const mid=note()
  assert.equal(arena.weapons.filter(v=>v.visible&&v.name==='attack-shot').length,1)
  draw(1)
  assert.ok(target.worldToLocal(note()).y>target.userData.height*.68,'音符命中脸部')
  draw(.82)
  assert.deepEqual(note(),mid)
})

test('机甲冲拳蓄势和命中时底座固定，单次扣血，回拖后复现',async t=>{
  const {before,after}=attackPreview(30)
  const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.type==='attack')
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  const draw=q=>{
    const state=score.at(a.start+(a.impact-a.start)*q)
    arena.draw(state,{})
    const model=arena.models.get(a.uid)
    return {pos:model.position.toArray(),turn:model.rotation.y,hp:state.units.get(a.target).hp}
  }
  const idle=draw(0),wind=draw(.43),hit=draw(1)
  assert.deepEqual(wind.pos,idle.pos)
  assert.deepEqual(hit.pos,idle.pos)
  assert.notEqual(wind.turn,hit.turn)
  assert.equal(a.fx.length,1)
  assert.equal(idle.hp,draw(.99).hp)
  assert.equal(draw(1.24).hp,idle.hp-a.fx[0].n)
  assert.deepEqual(draw(.43),wind)
})

test('套圈出手只套一次，白网收紧后回弹，底座固定，倒放可复现',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=attackPreview(43),score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.type==='attack')
  assert.equal(a.fx.filter(e=>e.n>0&&e.target===a.target).length,1)
  const base=arena.models.get(a.uid).getObjectByName('court-base')
  const ring=(q,r=0)=>{
    arena.draw(score.at(a.start+(a.impact-a.start)*q+(a.finish-a.impact)*r),{})
    assert.ok(base.getWorldPosition(new T.Vector3()).distanceTo(arena.point(a.from))<.001)
    const shots=arena.weapons.filter(v=>v.visible&&v.name==='attack-shot')
    assert.equal(shots.length,1)
    return {pos:shots[0].position.clone(),width:shots[0].scale.x}
  }
  const above=ring(.82),hit=ring(1)
  assert.ok(above.pos.y>hit.pos.y+.2)
  assert.ok(ring(1,.16).width<hit.width)
  assert.ok(ring(1,.72).pos.distanceTo(arena.point(a.from))<hit.pos.distanceTo(arena.point(a.from)))
  assert.deepEqual(ring(.82),above)
  arena.draw(score.at(a.start),{})
  assert.ok(!arena.weapons.some(v=>v.visible&&v.name==='attack-shot'))
})

test('彗尾发射绕环后单发，命中一次，回拖恢复飞行位置',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=attackPreview(35),score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.type==='attack')
  assert.equal(a.fx.length,1)
  const draw=q=>{
    const ctx=score.at(a.start+(a.impact-a.start)*q)
    arena.draw(ctx,{})
    const shots=arena.weapons.filter(m=>m.visible&&m.name==='attack-shot')
      assert.equal(shots.length,q>1||q<.55?0:1)
      const body=arena.models.get(a.uid)
      return {hp:ctx.units.get(a.target).hp,pos:shots[0]?.position.clone(),height:body.position.y,
        base:body.getObjectByName('court-base').getWorldPosition(new T.Vector3())}
  }
  const early=draw(.18),late=draw(.37),core=draw(.6),flight=draw(.76)
  assert.ok(late.height>early.height)
  assert.ok(late.base.distanceTo(early.base)<1e-5)
  assert.ok(flight.pos.x>core.pos.x)
  assert.equal(early.hp,draw(.99).hp)
  assert.equal(draw(1.12).hp,early.hp-a.fx[0].n)
  assert.ok(draw(.76).pos.distanceTo(flight.pos)<1e-6)
})

test('活塞猛冲整机推进、底座固定、双拳贴身，单次命中后弹回并可倒放',async t=>{
  const {before,after}=attackPreview(56)
  const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.type==='attack')
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  const m=arena.models.get(a.uid)
  const draw=q=>{
    const state=score.at(a.start+(a.impact-a.start)*q)
    arena.draw(state,{})
    const base=m.getObjectByName('court-base').getWorldPosition(new T.Vector3())
    const hands=m.userData.mechArms.map(({fist,rod})=>{
      assert.equal(rod.visible,false)
      assert.ok(Math.abs(fist.position.x)<.31*m.userData.height)
      return fist.position.toArray()
    })
    return {pos:m.position.clone(),base,hands,wing:m.getObjectByName('wing-pod-0').rotation.z,
      tilt:arena.models.get(a.target).rotation.z,hp:state.units.get(a.target).hp}
  }
  assert.ok(before.fight.units.some(u=>u.id===17&&u.chick&&u.summon))
  const idle=draw(0),load=draw(.34),hit=draw(1),back=draw(1.6)
  assert.ok(load.pos.x<idle.pos.x&&hit.pos.x>idle.pos.x+.25)
  assert.ok(Math.abs(hit.wing)>.45)
  assert.ok(draw(.9).pos.x-draw(.8).pos.x<draw(1).pos.x-draw(.9).pos.x)
  assert.ok(draw(1.08).pos.distanceTo(hit.pos)<1e-6)
  assert.ok(Math.abs(draw(1.13).tilt-idle.tilt)>.2)
  assert.notDeepEqual(load.hands,idle.hands)
  for(const frame of [load,hit,back])assert.ok(frame.base.distanceTo(idle.base)<1e-6)
  assert.ok(back.pos.distanceTo(idle.pos)<1e-6)
  assert.equal(a.fx.length,1)
  assert.equal(draw(.99).hp,idle.hp)
  assert.equal(hit.hp,idle.hp-a.fx[0].n)
  assert.equal(back.hp,hit.hp)
  assert.deepEqual(draw(.34),load)
  a.fx[0]={...a.fx[0],type:'miss',n:0}
  assert.ok(draw(1).pos.x<hit.pos.x)
})

test('58 件普攻按原画出手点取舍手持模型，投射与命中可逐帧回看',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  for(const w of weapons){
    const {before,after}=attackPreview(w.id)
    const score=createLiveScore(before,after)
    await arena.prepare(score)
    const a=score.beats[0].actions.find(a=>a.type==='attack')
    const draw=q=>{
      arena.draw(score.at(a.start+(a.impact-a.start)*q),{})
      return arena.weapons.filter(v=>v.visible).map(v=>v.name)
    }
    const start=draw(.2)
    assert.equal(start.includes('attack-hand'),!w.origin,w.name)
    if(!w.origin)continue
    if(w.id===0){
      assert.ok(arena.models.get(a.uid).getObjectByName('held-ball').visible)
      assert.ok(!start.includes('attack-glow'))
    }else assert.equal(start.includes('attack-glow'),!['piston','melon','bamboo','claw','comb','sword','silk','pan','skewer','pear','bell','weight','mirror','bulldozer','feather'].includes(w.shape),w.name)
    const wig=w.shape==='comb'?arena.models.get(a.uid).getObjectByName('held-wig'):null
    const street=w.shape==='hoop'?arena.models.get(a.uid).getObjectByName('held-streetball'):null
    const scale=street?.scale.clone()
    const flight=draw(.82)
    if(w.shape==='hoop'){
      assert.equal(street.name,'attack-shot')
      assert.ok(street.visible)
      assert.deepEqual(street.scale,scale)
      assert.equal(flight.filter(name=>name==='attack-shot').length,1)
      const position=q=>{draw(q);return street.position.clone()}
      const left=position(.14),right=position(.4),chest=position(.57)
      assert.ok(left.x<0&&right.x>0&&Math.max(left.y,right.y)<chest.y*.6,'左右两次触地后收球')
      const hit=position(1),back=position(1+.4*(a.finish-a.impact)/(a.impact-a.start))
      assert.ok(street.visible&&back.distanceTo(chest)<hit.distanceTo(chest)&&back.distanceTo(hit)>.1)
      const caught=position(1+.96*(a.finish-a.impact)/(a.impact-a.start))
      assert.ok(street.visible&&street.name==='held-streetball'&&caught.distanceTo(chest)<.15)
      assert.equal(a.fx.length,1)
      assert.deepEqual(position(.14),left)
      draw(.2)
      assert.ok(street.visible&&street.name==='held-streetball')
    }
    assert.ok(!flight.includes('attack-hand'),w.name)
    if(w.shape==='eggshell'){
      const model=arena.models.get(a.uid)
      assert.ok(!flight.includes('attack-arc')&&!flight.includes('attack-shot'))
      draw(.42)
      const back=model.position.x
      assert.ok(model.scale.y<.9)
      const hit=draw(1)
      assert.ok(hit.includes('attack-spark'))
      assert.ok(model.position.x>back+.25&&model.rotation.z<-.6)
      const base=model.getObjectByName('court-base')
      const up=new T.Vector3(0,1,0).applyQuaternion(base.getWorldQuaternion(new T.Quaternion()))
      assert.ok(up.y>.999,'头槌底座水平')
      const recover=r=>{
        draw(1+r*(a.finish-a.impact)/(a.impact-a.start))
        return model.rotation.z
      }
      recover(.45)
      assert.ok(arena.models.get(a.target).rotation.z<-.18,'对手顺势后仰')
      const tilt=[.42,.61,.79,.94].map(recover)
      assert.ok(tilt[0]>0&&tilt[1]<0&&tilt[2]>0&&tilt[3]<0&&tilt[0]>tilt[2],'收势轻晃两次')
      assert.equal(recover(.61),tilt[1])
      draw(1+.79*(a.finish-a.impact)/(a.impact-a.start))
      assert.ok(model.rotation.z>0)
    }else if(w.shape==='comb'){
      assert.equal(wig.name,'attack-wig')
      assert.equal(flight.filter(n=>n==='attack-wig').length,1)
      assert.ok(!flight.includes('attack-arc')&&!flight.includes('attack-shot'))
      draw(1)
      const pos=arena.models.get(a.target).worldToLocal(wig.getWorldPosition(new T.Vector3()))
      assert.ok(pos.y>arena.models.get(a.target).userData.height*.62)
      draw(1+.98*(a.finish-a.impact)/(a.impact-a.start))
      assert.equal(wig.name,'held-wig')
      assert.ok(wig.visible)
    }else if(w.shape==='silk'){
      const model=arena.models.get(a.uid),sleeves=[0,1].map(i=>model.getObjectByName('dance-sleeve-'+i))
      assert.ok(!flight.includes('attack-shot'))
      draw(.2)
      assert.ok(sleeves[0].rotation.z<-.45&&sleeves[1].rotation.z>.45,'转身前双袖已打开')
      const up=name=>new T.Vector3(0,1,0).applyQuaternion(model.getObjectByName(name).getWorldQuaternion(new T.Quaternion()))
      const axis=up('uv-print')
      draw(.36)
      assert.ok(axis.distanceTo(up('uv-print'))<.01,'半圈时立牌保持原来的倾角')
      assert.ok(up('court-base').y>.9999,'旋身时底座保持水平')
      draw(.56)
      assert.ok(sleeves[0].rotation.z<-1&&sleeves[1].rotation.z>1)
      const release=sleeves.map(m=>m.rotation.z)
      draw(.84)
      assert.ok(sleeves[1].rotation.z>0&&sleeves[1].rotation.z<.55,'牡丹飞出后收袖')
      draw(1)
      assert.ok(sleeves.every(m=>m.rotation.z===0))
      draw(.56)
      assert.deepEqual(sleeves.map(m=>m.rotation.z),release)
    }else if(w.shape==='sword'){
      assert.ok(!flight.includes('attack-shot'))
      assert.ok(draw(1).includes('attack-spark'))
    }else if(w.shape==='drill'){
      const model=arena.models.get(a.uid),h=model.userData.height
      const pods=[0,1].map(i=>model.getObjectByName('wing-pod-'+i))
      assert.ok(!flight.includes('attack-arc')&&!flight.includes('attack-shot'))
      const hands=[0,1].map(i=>model.getObjectByName('mech-fist-'+i))
      assert.ok(hands.every(Boolean),'使用原画双拳')
      const reach=q=>{
        draw(q)
        assert.ok(pods.every(p=>p.visible&&Math.abs(p.position.y/h-.535)<.001))
        const target=arena.models.get(a.target)
        const chest=target.localToWorld(new T.Vector3(0,.53,-.085).multiplyScalar(target.userData.height))
        const center=arena.project(chest)
        return hands.map(p=>{
          const tip=arena.project(p.getWorldPosition(new T.Vector3()))
          return Math.hypot(tip.x-center.x,tip.y-center.y)
        })
      }
      const hp=q=>score.at(a.start+q*(a.impact-a.start)).units.get(a.target).hp
      assert.equal(a.fx.length,1)
      assert.deepEqual([.28,.48,.68,1,1.25,.28].map(hp),[618,618,618,570,570,618])
      const first=reach(.28)
      for(const [i,q] of [.28,.48,.68,1].entries()){
        const d=reach(q)
        assert.ok(d[i%2]<d[1-i%2], '左右交替 '+q)
      }
      assert.ok(draw(1).includes('attack-spark'))
      assert.deepEqual(reach(.28),first)
      draw(1+.99*(a.finish-a.impact)/(a.impact-a.start))
      assert.ok(hands.every(p=>Math.abs(p.position.y/h-.39)<.02))
    }else if(w.shape==='bamboo'||w.shape==='claw'){
      assert.ok(!flight.includes('attack-arc')&&!flight.includes('attack-shot'))
      assert.ok(draw(1).includes('attack-spark'))
    }else if(w.shape==='pan'){
      const meal=arena.models.get(a.uid).userData.meal
      assert.ok(!meal.visible&&!flight.includes('attack-shot'))
      draw(1+.85*(a.finish-a.impact)/(a.impact-a.start))
      assert.ok(meal.visible)
    }else if(w.shape==='card'){
      const model=arena.models.get(a.uid),base=model.getObjectByName('court-base')
      const pose=()=>[model.rotation.z,...base.getWorldPosition(new T.Vector3()).toArray()]
      assert.ok(!flight.includes('attack-arc')&&!flight.includes('attack-shot'))
      const pointed=pose()
      draw(.36)
      const loaded=pose()
      assert.ok(loaded[0]>.12&&pointed[0]<-.12)
      assert.ok(loaded.slice(1).every((v,i)=>Math.abs(v-pointed[i+1])<1e-6))
      draw(1.12)
      draw(.82)
      assert.deepEqual(pose(),pointed)
    }else if(['weight','mirror','bulldozer','feather'].includes(w.shape)){
      assert.ok(!flight.includes('attack-arc')&&!flight.includes('attack-shot'))
      const trace=q=>{draw(q);return overlay(score.at(a.start+q*(a.impact-a.start)),arena)}
      const contact=trace(1.06)
      assert.ok(contact.some(([k])=>k==='fill'||k==='stroke'||k==='drawImage'),w.name)
      assert.notDeepEqual(trace(.2),contact,w.name)
      assert.deepEqual(trace(1.06),contact,w.name)
    }else if(w.id>=20&&w.melee){
      assert.ok(!flight.includes('attack-arc')&&!flight.includes('attack-shot'))
      assert.ok(draw(1).includes('attack-spark'))
    }else if(w.shape==='bell'){
      const words=[]
      const c=new Proxy({lineTo(x,y){words.push([x,y])},createLinearGradient(){return {addColorStop(){}}},createRadialGradient(){return {addColorStop(){}}}},{get:(o,k)=>o[k]??(()=>{})})
      const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
      hud.update(score.at(a.start+.82*(a.impact-a.start)),{width:1200,height:800})
      // 罗马数字由笔画绘制，确认 X 的两条斜线和 II 的两个竖笔。
      for(const [x,y] of [[-.054,.093],[-.054,-.093],[.035,.093],[.135,.093]])
        assert.ok(words.some(([u,v])=>u===x&&v===y),w.name)
      assert.ok(!flight.includes('attack-shot'))
      hud.dispose()
    }else assert.ok(flight.includes(w.melee?'attack-arc':'attack-shot'),w.name)
    if(w.id===2){
      assert.equal(start.filter(n=>n==='attack-meter').length,5)
      assert.equal(draw(1.05).filter(n=>n==='attack-note').length,3)
    }
    assert.deepEqual(draw(.2),start,w.name)
  }
})

test('鸽子导演合拍用同一封信拍住钟面，双底座平稳，回拖和收势归手',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=sample(33,'duet',15),score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.postpone)
  const draw=q=>arena.draw(score.at(a.start+(a.finish-a.start)*q),{})
  draw(0)
  const source=arena.models.get(a.uid),clock=arena.models.get(a.target)
  const letter=source.getObjectByName('held-letter'),start=letter.position.clone()
  draw(.44)
  const y=.685*clock.userData.height
  const face=arena.project(clock.localToWorld(new T.Vector3(0,y,-.16*y)))
  const point=arena.project(letter.getWorldPosition(new T.Vector3()))
  assert.ok(Math.hypot(point.x-face.x,point.y-face.y)<1)
  for(const m of [source,clock]){
    const base=m.getObjectByName('court-base')
    assert.ok(new T.Vector3(0,1,0).applyQuaternion(base.getWorldQuaternion(new T.Quaternion())).y>.9999)
  }
  for(const q of [.99,.44,0]){
    draw(q)
    assert.equal(source.getObjectByName('held-letter'),letter)
    if(q!==.44)assert.ok(letter.position.distanceTo(start)<.0001)
  }
})

test('鸽子导演把手里的信逐折展开，贴脸停留后复位，倒放不产生副本',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=attackPreview(13),score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.type==='attack')
  const draw=(q,r=0)=>arena.draw(score.at(a.start+(a.impact-a.start)*q+(a.finish-a.impact)*r),{})
  draw(.1)
  const source=arena.models.get(a.uid),target=arena.models.get(a.target)
  const letter=source.getObjectByName('held-letter')
  assert.ok(letter.visible&&letter.children.every(f=>!f.visible))
  const startAngle=letter.rotation.z
  draw(.23)
  assert.ok(letter.rotation.z>startAngle+.15)
  const base=source.getObjectByName('court-base')
  assert.ok(new T.Vector3(0,1,0).applyQuaternion(base.getWorldQuaternion(new T.Quaternion())).y>.99999)
  draw(.52)
  assert.equal(letter.name,'attack-shot')
  assert.deepEqual(letter.children.map(f=>f.visible),[true,false])
  draw(.78)
  assert.ok(letter.children.every(f=>f.visible))
  assert.deepEqual(arena.weapons.filter(m=>m.name==='attack-shot'),[letter])
  draw(1,.32)
  const local=target.worldToLocal(letter.getWorldPosition(new T.Vector3()))
  assert.ok(letter.visible&&local.y>target.userData.height*.6)
  assert.ok(letter.children.every(f=>Math.abs(f.rotation.x)<.001))
  draw(1,.55)
  const sliding=target.worldToLocal(letter.getWorldPosition(new T.Vector3()))
  assert.ok(letter.visible&&sliding.y<local.y-.18*target.userData.height)
  draw(1,.71)
  assert.ok(!letter.visible)
  draw(.1)
  assert.equal(source.getObjectByName('held-letter'),letter)
  assert.ok(letter.visible&&letter.children.every(f=>!f.visible))
})

test('跳投双臂长度固定，肘部连续，投篮手出手后保持随挥',()=>{
  const grip=[-.25,.29,-.03]
  const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
  for(const dir of [-1,1]){
    const prior=new Map()
    for(let i=0;i<=2000;i++){
      const {hands}=shooter(Math.min(1,i/1000),dir,grip,Math.max(0,i/1000-1))
      for(const {s,shoulder,elbow,hand} of hands){
        assert.ok(Math.abs(distance(shoulder,elbow)-.286)<1e-6)
        assert.ok(Math.abs(distance(elbow,hand)-.286)<1e-6)
        if(prior.has(s))assert.ok(distance(prior.get(s),elbow)<.015)
        prior.set(s,elbow)
      }
    }
    const follow=shooter(.46,dir,grip).hands
    const shot=follow.find(h=>h.s===dir),guide=follow.find(h=>h.s!==dir)
    assert.ok(shot.hand[1]>guide.hand[1])
    assert.ok(distance(shot.shoulder,shot.hand)>.54)
  }
})

test('后仰跳投双手举球、最高点伸肘离手，回弹后双手迎接再收回，镜像和回拖一致',()=>{
  const grip=[-.25,.29,-.02]
  for(const dir of [-1,1]){
    const apex=shooter(release,dir,grip)
    assert.ok(apex.lean*dir>.22&&apex.shift*dir<0)
    assert.ok([-.04,.04].every(dt=>shooter(release+dt,dir,grip).jump<apex.jump))
    const receive=shooter(1,dir,grip,catchTime)
    const set=shooter(.27,dir,grip)
    const shot=apex.hands.find(h=>h.s===dir),guide=apex.hands.find(h=>h.s!==dir)
    const reach=h=>Math.hypot(h.hand[0]-h.shoulder[0],h.hand[1]-h.shoulder[1])
    assert.ok(reach(shot)>.55&&reach(set.hands.find(h=>h.s===dir))<.36)
    assert.ok(shot.shoulder[1]<shot.elbow[1]&&shot.elbow[1]<shot.hand[1])
    assert.ok(shot.hand[1]<apex.ball[1]&&Math.abs(shot.hand[0]-apex.ball[0])<.08)
    assert.ok((apex.ball[0]-guide.hand[0])*dir>.24)
    for(const pose of [shooter(.142,dir,grip),receive]){
      const primary=pose.hands.find(h=>h.s===dir),support=pose.hands.find(h=>h.s!==dir)
      assert.ok(primary.hand[1]<pose.ball[1]-.1)
      assert.ok(support.hand[1]<pose.ball[1]&&support.hand[1]>primary.hand[1])
      assert.ok(pose.hands.every(h=>h.elbow[1]<h.hand[1]))
    }
    for(const pose of [set,receive]){
      const [left,right]=pose.hands
      assert.ok(left.hand[0]<pose.ball[0]&&right.hand[0]>pose.ball[0])
      assert.ok(pose.hands.every(h=>h.open===1&&Math.hypot(h.hand[0]-pose.ball[0],h.hand[1]-pose.ball[1])<.23))
    }
    assert.deepEqual(shooter(1,dir,grip,1).ball,grip)
    assert.deepEqual(shooter(release,dir,grip),apex)
  }
})

test('从掌心到飞行共用一只等径篮球，镜像独立，回拖复位',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const score=duel()
  for(const s of [score.match.frames[0].before,score.match.frames[0].after])s.units[1].id=0
  await arena.prepare(score)
  const {start,impact}=score.beats[0].actions[0]
  const draw=t=>arena.draw(score.at(start+t*(impact-start)),{})
  draw(.3499)
  const player=arena.models.get(1),other=arena.models.get(2)
  const ball=player.getObjectByName('held-ball'),mirror=other.getObjectByName('held-ball')
  const origin=ball.getWorldPosition(new T.Vector3()),size=ball.scale.clone()
  assert.notEqual(ball,mirror)
  assert.equal(ball.geometry,mirror.geometry)
  const plate=player.getObjectByName('uv-print'),releaseY=ball.position.y
  assert.ok(releaseY>player.userData.height&&plate.position.y>0)
  draw(.12)
  assert.ok(plate.scale.y<1&&ball.position.y<releaseY)
  draw(.58)
  assert.ok(ball.position.y>releaseY)
  draw(.8)
  assert.ok(Math.abs(plate.position.y)<1e-8)
  for(const t of [.3501,.4,.6,.95,.36]){
    draw(t)
    assert.equal(player.getObjectByName('attack-shot'),ball)
    assert.equal(other.getObjectByName('held-ball'),mirror)
    assert.ok(ball.visible&&mirror.visible)
    assert.ok(size.equals(ball.scale)&&size.x===size.y&&size.x===size.z)
    if(t===.3501)assert.ok(ball.getWorldPosition(new T.Vector3()).distanceTo(origin)<.005)
  }
  arena.draw(score.at(score.duration),{})
  assert.equal(player.getObjectByName('held-ball'),ball)
  assert.deepEqual(ball.position.toArray(),player.userData.ball)
})

test('电音龙虾两只原画钳子先后张开、咬合，右钳命中时只结算一次，回拖复位',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=attackPreview(15),score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.type==='attack')
  assert.equal(a.fx.filter(e=>e.type==='hit'||e.type==='crit').length,1)
  const hands=arena.models.get(a.uid).children.filter(m=>m.children[0]?.name==='claw-jaw')
  assert.equal(hands.length,2)
  function draw(q){
    const ctx=score.at(a.start+(a.impact-a.start)*q)
    arena.draw(ctx,{})
    const pose=hands.map(m=>({x:m.getWorldPosition(new T.Vector3()).x,gap:Math.abs(m.children[0].rotation.z-m.children[1].rotation.z)}))
    return {pose,hp:ctx.units.get(a.target).hp}
  }
  const idle=draw(0),left=draw(.35),first=draw(.49),right=draw(.86),second=draw(1)
  assert.ok(left.pose[0].gap>.7&&first.pose[0].gap<.2)
  assert.ok(right.pose[1].gap>.7&&second.pose[1].gap<.2)
  assert.ok(first.pose[0].x>first.pose[1].x&&second.pose[1].x>idle.pose[1].x)
  assert.equal(first.hp,idle.hp)
  assert.ok(second.hp<first.hp)
  assert.deepEqual(draw(.35),left)
  assert.deepEqual(draw(0),idle)
})

test('关门放球按真实碰撞标星，篮球腾空、夹扁、膨胀和回拖复原',async t=>{
  const {effectPlan}=await import('../effects.mjs')
  const {before,after}=sample(27,'duet',22)
  const plan=effectPlan(after.fight)
  assert.deepEqual(plan.main.gateBall.filter(h=>h.stun).map(h=>h.event.target).sort(),[-1,-3])
  const {drawBeat}=await import('../bursts.mjs')
  const points=Array.from({length:48},(_,i)=>({x:i%8*100,y:Math.floor(i/8)*100,w:90,h:90}))
  const draw=t=>{
    let stars=0,edges=0
    const c=new Proxy({globalAlpha:1,beginPath(){edges=0},lineTo(){edges++},
      fill(){if(edges===10)stars++}},{get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t)
    return stars
  }
  assert.equal(draw(.55),0)
  assert.equal(draw(.83),6)
  assert.equal(plan.main.gateBall.filter(h=>!h.crash).length,3)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.gateBall)
  assert.equal(a.gateBall.length,5)
  const ball=arena.models.get(a.target)
  const pose=q=>{
    arena.draw(score.at(a.start+q*(a.impact-a.start)),{})
    return [ball.position.y,ball.scale.x,ball.scale.y]
  }
  const start=pose(0),jump=pose(.32),flat=pose(.62),full=pose(.95)
  assert.ok(jump[0]>start[0]&&flat[1]<start[1]*.8&&full[1]>start[1]*1.1)
  assert.deepEqual(pose(.62),flat)
  assert.deepEqual(pose(0),start)
  before.fight.units.find(u=>u.uid===-1).stunGuard=true
  const blocked=effectPlan(step(before,'tick').fight).main.gateBall
  assert.equal(blocked.find(h=>h.crash&&h.event.target===-1).stun,false)
})

test('一夫当关二维城楼在踏地前升起，冲击波只给实际眩晕者标星',async()=>{
  const {drawBeat}=await import('../bursts.mjs')
  const {effectPlan}=await import('../effects.mjs')
  const {before}=sample(20)
  const enemy=before.fight.units.find(u=>u.uid===-1)
  enemy.stunGuard=true
  const after=step(before,'tick')
  const plan=effectPlan(after.fight)
  const points=Array.from({length:48},(_,i)=>({x:i%8*100,y:Math.floor(i/8)*100,w:90,h:90}))
  const draw=t=>{
    const text=[],stars=[]
    let edges=0
    const c=new Proxy({globalAlpha:1,fillText(s){text.push(s)},beginPath(){edges=0},lineTo(){edges++},
      fill(){if(edges===10)stars.push(1)}},
      {get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t)
    return [text,stars.length]
  }
  assert.deepEqual(draw(.55),[['虎牢关'],0])
  assert.deepEqual(draw(.81),[['虎牢关'],6])
  assert.deepEqual(draw(.86),[[],6])
  assert.deepEqual(draw(.55),[['虎牢关'],0])
  assert.equal(plan.main.events.filter(e=>e.type==='shield').length,3)
})

test('一夫当关踏地合门，免疫仍增盾，封顶不加墙，回拖与极简清场',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  for(const capped of [false,true]){
    const {before}=sample(20)
    const hero=before.fight.units.find(u=>u.id===20&&!u.side)
    hero.shield=capped?2*hero.max:0
    const immune=before.fight.units.find(u=>u.uid===-1)
    immune.mods={...immune.mods,immune:true}
    const after=step(before,'tick'),score=createLiveScore(before,after)
    await arena.prepare(score)
    const a=score.beats[0].actions.find(a=>a.moveId===20)
    const draw=(time,reduced=false)=>{
      const ctx=score.at(time,reduced)
      arena.draw(ctx,{})
      hud.update(ctx,{width:1200,height:800})
      return ctx.units.get(hero.uid)
    }
    const model=arena.models.get(hero.uid)
    assert.equal(a.fx.filter(e=>e.type==='stun').length,2)
    assert.equal(a.fx.filter(e=>e.type==='shield').length,capped?0:3)
    assert.ok(!a.fx.some(e=>e.type==='stun'&&e.target===immune.uid))
    assert.equal(draw(a.impact-.08).shield,hero.shield)
    assert.ok(model.position.y>.08,'双脚抬起')
    const gate=arena.scene.getObjectByName('tiger-pass')
    assert.ok(gate.visible)
    const door=gate.getObjectByName('pass-left'),angle=door.rotation.y
    assert.ok(Math.abs(angle)>.4)
    const hit=draw(a.impact)
    assert.equal(hit.shield,capped?2*hero.max:3*Math.round(hero.max*.12))
    assert.equal(hit.hp,hero.hp)
    assert.ok(Math.abs(door.rotation.y)<.001)
    assert.ok(Math.abs(model.position.y)<.001)
    const base=model.getObjectByName('court-base')
    assert.ok(base.getWorldPosition(new T.Vector3()).distanceTo(arena.point(a.from))<.001)
    draw(a.impact+.2)
    assert.equal(arena.scene.getObjectByName('pass-wall').visible,!capped)
    draw(a.impact-.08)
    assert.equal(door.rotation.y,angle)
    draw(a.impact,true)
    assert.ok(!gate.visible)
    draw(score.duration)
    assert.ok(!gate.visible)
    assert.deepEqual([...score.at(score.duration).units.values()],after.fight.units)
  }
})

test('节奏上勾拳贴身命中一次，腾空翻转、落地、回拖和减弱动态',async t=>{
  const {before,after}=sample(25)
  const score=createLiveScore(before,after),a=score.beats[0].actions.find(v=>v.upper)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  const box=arena.models.get(a.uid),victim=arena.models.get(a.target)
  const draw=(time,reduced=false)=>{
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    return ctx.units.get(a.target).hp
  }
  assert.equal(upperTime(a,a.impact),upperAt)
  assert.equal(a.at[1],a.impact)
  assert.equal(a.fx.filter(e=>e.type==='burst').length,1)
  const initial=draw(a.impact-.001),home=victim.position.clone()
  assert.equal(initial-draw(a.impact),a.upper.hit.n)
  assert.ok(box.userData.boxing)
  const peak=a.start+.69*(a.finish-a.start)
  assert.equal(draw(peak),initial-a.upper.hit.n)
  assert.ok(victim.position.y>home.y+victim.userData.height)
  assert.ok(Math.cos(victim.rotation.z)<-.95)
  draw(a.finish-.001)
  assert.ok(victim.position.distanceTo(home)<.06)
  draw(peak,true)
  assert.ok(!box.userData.boxing&&victim.position.y<.2)
  assert.equal(draw(a.start+.01),initial)
  assert.ok(victim.position.y<.2)
})

test('节奏上勾拳两种回放共享成长，未命中不击飞',()=>{
  const {before,after}=sample(25)
  const a=createLiveScore(before,after).beats[0].actions.find(v=>v.upper)
  const flat=upperPlan(after.fight,'full',2400,false).main.upper
  assert.deepEqual(flat,a.upper)
  const next=uppercut(a.fx,a.uid,[{uid:a.uid,casts:2}])
  assert.ok(upperPose(.69,next).height>upperPose(.69,flat).height)
  const miss=uppercut([{type:'miss',source:a.uid}],a.uid,[])
  assert.equal(upperPose(.69,miss).height,0)
  assert.equal(upperPose(.49,miss).shake,0)
  assert.equal(upperPose(.9,miss).smash,0)
})

test('节拍冲拳护脸、撤拳蓄力、转肩出拳，双向命中只扣一次，回拖和闪避不仰头',async t=>{
  const {before,after}=attackPreview(25)
  assert.equal(after.fight.units[0].mp,30)
  assert.equal(after.fight.fx.filter(e=>e.type==='hit').length,1)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  for(const side of [0,1])for(const hit of [true,false]){
    const score=duel(side,true,25,hit?'hit':'miss',hit?20:0)
    await arena.prepare(score)
    const a=score.beats[0].actions[0],src=arena.models.get(1),dst=arena.models.get(2)
    const draw=q=>{
      const ctx=score.at(a.start+(a.impact-a.start)*q)
      arena.draw(ctx,{})
      const base=src.getObjectByName('court-base')
      assert.ok(base.getWorldPosition(new T.Vector3()).distanceTo(arena.point(a.from))<.001)
      assert.ok(!arena.weapons.some(v=>v.visible&&['attack-hand','attack-shot'].includes(v.name)))
      return [ctx.units.get(2).hp,src.scale.y,src.rotation.z*(side?-1:1),dst.rotation.x]
    }
    assert.ok(draw(.1)[2]*draw(.29)[2]<0)
    const low=draw(.6)
    assert.ok(low[1]<.91)
    assert.equal(draw(.99)[0],100)
    assert.ok(draw(1)[2]<-.15)
    const strike=draw(1.24)
    assert.equal(strike[0],hit?80:100)
    assert.ok(hit?strike[3]<-.15:strike[3]===0)
    assert.equal(draw(1.53)[0],hit?80:100)
    assert.deepEqual(draw(.6),low)
  }
})

test('双拳封门双向同步蓄力，胸口只受击一次，闪避和回拖复位',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  for(const side of [0,1])for(const hit of [true,false]){
    const score=duel(side,true,20,hit?'hit':'miss',hit?20:0)
    await arena.prepare(score)
    const a=score.beats[0].actions[0],src=arena.models.get(1),dst=arena.models.get(2),dir=side?-1:1
    const draw=q=>{
      const ctx=score.at(a.start+(a.impact-a.start)*q)
      arena.draw(ctx,{})
      const glow=arena.weapons.filter(m=>m.visible&&m.name==='attack-glow')
      const base=src.getObjectByName('court-base')
      assert.ok(base.getWorldPosition(new T.Vector3()).distanceTo(arena.point(a.from))<.001)
      return {hp:ctx.units.get(2).hp,glow:glow.map(m=>m.position.toArray()),lean:dir*src.rotation.z}
    }
    const load=draw(.32)
    assert.equal(load.glow.length,2)
    assert.ok(load.glow[0][0]<load.glow[1][0]&&load.lean>0)
    assert.equal(draw(.98).hp,100)
    assert.ok(draw(1).lean<-.22)
    assert.equal(draw(1.25).hp,hit?80:100)
    if(hit)assert.ok(dst.rotation.z*dir<-.17)
    assert.equal(draw(1.48).hp,hit?80:100)
    assert.deepEqual(draw(.32),load)
    assert.equal(dst.rotation.z,0)
    assert.equal(draw(1.7).glow.length,0)
  }
})

test('马抱锅两拳同时蓄紫电，两道电弧先后伸出，只有一次伤害',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=attackPreview(3)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.type==='attack')
  assert.equal(a.fx.filter(e=>e.type==='hit'||e.type==='crit').length,1)
  function frame(p){
    const ctx=score.at(a.start+(a.impact-a.start)*p/.6)
    arena.draw(ctx,{})
    const meshes=arena.weapons.filter(m=>m.visible)
    assert.ok(!meshes.some(m=>m.name==='attack-hand'))
    const [left,right]=meshes.filter(m=>m.name==='attack-arc')
    assert.ok(left.position.x<right.position.x)
    return [left.scale.x,right.scale.x,ctx.units.get(a.target).hp]
  }
  const load=frame(.11),left=frame(.333),right=frame(.599)
  assert.ok(left[0]>load[0]*3&&right[1]>load[1]*2)
  assert.equal(left[1],load[1])
  assert.equal(right[0],load[0])
  assert.equal(load[2],right[2])
  assert.ok(frame(.601)[2]<load[2])
  assert.deepEqual(frame(.333),left)
})

test('橙龙原画出拳，命中才弹出 DUANG，闪避和倒带不留字',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const words=[]
  const c=new Proxy({fillText(s){words.push(s)}},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  for(const type of ['hit','miss']){
    const score=duel(0,true,8,type,type==='miss'?0:30)
    await arena.prepare(score)
    const {impact}=score.beats[0].actions[0]
    const draw=time=>{
      const ctx=score.at(time)
      words.length=0
      arena.draw(ctx,{})
      hud.update(ctx,{width:1200,height:800})
      assert.ok(!arena.weapons.some(o=>o.visible&&o.name==='attack-hand'))
      return words.includes('DUANG!')
    }
    assert.equal(draw(impact-.01),false)
    assert.equal(draw(impact+.055),type==='hit')
    const dragon=arena.models.get(1),base=dragon.getObjectByName('court-base')
    const pose=()=>[dragon.rotation.z,dragon.userData.bounce,...base.getWorldPosition(new T.Vector3()).toArray()]
    const contact=pose()
    assert.equal(Math.abs(contact[1])>0,type==='hit')
    const {start}=score.beats[0].actions[0]
    draw(start+(impact-start)*.45)
    const loaded=pose()
    assert.ok(loaded[1]<0)
    assert.ok(loaded.slice(2).every((v,i)=>Math.abs(v-contact[i+2])<1e-6))
    draw(impact+.055)
    assert.deepEqual(pose(),contact)
    assert.equal(draw(0),false)
    assert.equal(arena.models.get(1).userData.swing,0)
  }
})

test('再练两年按真实返场格从下往上聚砂，倒放与简化播放不留遮挡',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=sample(22),score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.moveId===22)
  const e=a.fx.find(e=>e.type==='revive'),guest=arena.models.get(e.target)
  const draw=(time,reduced=false)=>{
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    return guest.userData.sandReveal
  }
  draw(a.impact-.01)
  assert.equal(guest.visible,false)
  const mid=a.impact+(a.finish-a.impact)*.31,level=draw(mid)
  assert.ok(level>0&&level<1)
  assert.equal(guest.visible,true)
  assert.equal(guest.scale.y,1)
  assert.equal(draw(a.finish),1)
  assert.equal(draw(mid),level)
  assert.equal(draw(mid,true),1)
  assert.equal(draw(0),1)
})

test('草原拳击赛从双方入口播放三拳，每拳命中同步治疗，末拳击飞后底座复原',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  for(const id of [7,25]){
    const {before,after}=sample(id,'duet',7)
    const score=createLiveScore(before,after)
    await arena.prepare(score)
    const a=score.beats[0].actions.find(a=>a.boxing)
    assert.equal(a.boxing.length,3)
    const ram=arena.models.get(a.uid),box=arena.models.get(a.target)
    const words=[]
    const c=new Proxy({fillText(v){words.push(v)}},{get:(o,k)=>o[k]??(()=>{})})
    const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
    const draw=(time,reduced=false)=>{
      const ctx=score.at(time,reduced)
      words.length=0
      arena.draw(ctx,{})
      hud.update(ctx,{width:1200,height:800})
      return ctx
    }
    for(const h of a.boxing){
      const at=a.at[h.i],prev=draw(at-.001),now=draw(at)
      assert.equal(prev.units.get(h.event.target).hp-now.units.get(h.event.target).hp,h.event.n)
      assert.equal(now.units.get(h.heal.target).hp-prev.units.get(h.heal.target).hp,h.heal.n)
      assert.ok(ram.userData.hornLight>.95)
      assert.ok(words.includes(['哈！','嘿！','嚯！'][h.index]))
      assert.ok(box.userData.boxing)
      const position=box.position.clone()
      draw(at+.084)
      if(h.index===2)assert.ok(arena.models.get(h.event.target).position.y>.23)
      draw(at,true)
      assert.ok(!box.userData.boxing&&!ram.userData.hornLight)
      draw(at)
      assert.deepEqual(box.position,position)
    }
    draw(score.duration)
    assert.ok(!box.userData.boxing&&!ram.userData.hornLight)
  }
})

test('草原拳击赛击倒后重选对手，反击中断时不画虚构的后续治疗',()=>{
  const {before}=sample(7,'duet',7)
  const score=()=>createLiveScore(before,step(before,'tick')).beats[0].actions.find(a=>a.boxing)
  const foe=before.fight.units.find(u=>u.uid===-2)
  foe.hp=1
  const combo=score()
  assert.notEqual(combo.boxing[0].event.target,combo.boxing[1].event.target)
  Object.assign(foe,{hp:foe.max,shield:1,overload:true})
  before.fight.units[1].hp=1
  const interrupted=score()
  assert.equal(interrupted.boxing.length,1)
  assert.ok(!interrupted.boxing[0].heal)
  assert.equal(interrupted.cutAt,interrupted.impact)
})

test('天堂级返场在复活帧展开翅膀，从云端降落后弹起，回拖与极简恢复原位',async t=>{
  const {before,after}=sample(7,'cue'),score=createLiveScore(before,after)
  const a=score.beats[0].actions.find(a=>a.heaven)
  assert.equal(a.returning.n,155)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  const m=arena.models.get(a.returning.target),singer=arena.models.get(a.uid)
  const strokes=[]
  const c=new Proxy({stroke(){strokes.push(this.strokeStyle)}},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  function draw(time,reduced=false){
    strokes.length=0
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
    return {hp:ctx.units.get(a.returning.target).hp,y:m.position.y,shown:m.visible,
      wings:strokes.filter(s=>s==='#deb86a').length,halo:strokes.includes('#ca7416'),
      light:singer.userData.hornLight,sy:m.scale.y}
  }
  const prev=draw(a.impact-.001)
  assert.ok(!prev.shown&&!prev.hp&&!prev.halo&&prev.light>.9)
  const q=u=>a.impact+(a.finish-a.impact)*u
  const air=draw(q(.1))
  assert.equal(air.hp,155)
  assert.ok(air.shown&&air.y>.6*m.userData.height&&air.halo&&air.wings===8)
  assert.equal(draw(q(.49)).wings,0)
  assert.ok(draw(q(.61)).sy<.88)
  assert.ok(draw(q(.8)).y>.08*m.userData.height)
  assert.deepEqual(draw(q(.1),true),draw(score.duration))
  assert.deepEqual(draw(a.impact-.001),prev)
  assert.deepEqual(draw(q(.1)),air)
})

test('天堂级返场无人退场只治疗，两人退场选体力上限最高的队员',()=>{
  const {before}=sample(7,'cue')
  const allies=before.fight.units.filter(u=>!u.side&&!u.captain)
  const cue=()=>createLiveScore(before,step(before,'cue')).beats[0].actions.find(a=>a.heaven)
  for(const u of allies)u.hp=1
  const heal=cue()
  assert.equal(heal.returning,undefined)
  assert.equal(heal.fx.filter(e=>e.type==='heal').length,3)
  for(const u of allies)u.hp=0
  assert.equal(cue().returning.target,allies.sort((a,b)=>b.max-a.max)[0].uid)
})

test('草原开嗓按实战记录同时治疗、溢出转盾，回拖不留花和羊角盾',async t=>{
  const {before}=sample(7,'skill')
  const [ram,light,full]=before.fight.units.filter(u=>!u.side)
  light.hp=light.max-10
  full.hp=full.max
  const after=step(before,'tick'),score=createLiveScore(before,after)
  const a=score.beats[0].actions.find(v=>v.moveId===7)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  await arena.prepare(score)
  const singer=arena.models.get(a.uid)
  const colors=[]
  const c=new Proxy({fill(){colors.push(this.fillStyle)}},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  function frame(time,reduced=false,width=1200,height=800){
    colors.length=0
    arena.resize(width,height)
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width,height})
    return {shield:colors.filter(v=>v==='rgba(22,112,85,.49)').length,
      grass:colors.filter(v=>v==='#199a69').length,hand:singer.userData.meadow,
      lean:singer.rotation.z,hp:ctx.units.get(ram.uid).hp,
      wards:[light,full].map(u=>ctx.units.get(u.uid).shield)}
  }
  const prep=frame(a.start+(a.impact-a.start)*.37)
  assert.ok(prep.lean>0&&prep.grass>0)
  const call=frame(a.impact-.001)
  assert.ok(call.hand>.98&&call.lean<0)
  assert.equal(call.shield,0)
  assert.deepEqual(call.wards,[0,0])
  const time=(a.impact+a.finish)/2,hit=frame(time)
  assert.equal(hit.hp,call.hp+90)
  assert.deepEqual(hit.wards,[80,90])
  assert.equal(hit.shield,2)
  assert.equal(frame(time,false,640,480).shield,2)
  assert.equal(frame(time,false,1920,1080).shield,2)
  const quiet=frame(time,true)
  assert.equal(quiet.hand+quiet.grass+quiet.shield,0)
  assert.equal(frame(score.duration).grass,0)
  assert.deepEqual(frame(a.impact-.001),call)
  assert.deepEqual(frame(time),hit)
})

test('藤歌儿从嘴边吼出金色音符，光角和胡须震动可回拖，收招复原',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=sample(7,'attack'),score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions[0],singer=arena.models.get(a.uid)
  function frame(q,reduced=false){
    arena.draw(score.at(a.start+q*(a.impact-a.start),reduced),{})
    const active=arena.weapons.filter(o=>o.visible)
    assert.ok(!active.some(o=>o.name==='attack-hand'))
    const {hornLight,vibrato}=singer.userData
    return {hornLight,vibrato,shots:active.filter(o=>o.name==='attack-shot').map(o=>o.position.clone())}
  }
  const idle=frame(0)
  assert.equal(idle.hornLight,0)
  const charge=frame(.32)
  assert.ok(charge.hornLight>.9)
  assert.equal(charge.shots.length,0)
  const start=frame(23/60+.0001)
  assert.equal(start.shots.length,1)
  const h=singer.userData.height
  const mouth=arena.project(singer.localToWorld(new T.Vector3(-.041*h,.706*h,-.16*.706*h)))
  const wave=arena.project(start.shots[0])
  assert.ok(Math.hypot(mouth.x-wave.x,mouth.y-wave.y)<4)
  const flight=frame(.72)
  assert.ok(Math.abs(flight.vibrato)>.1)
  const impact=frame(1)
  assert.equal(impact.shots.length,1)
  const compressed=frame(1+.12*(a.finish-a.impact)/(a.impact-a.start))
  assert.equal(compressed.shots.length,1)
  const hit=arena.weapons.find(o=>o.visible&&o.name==='attack-shot')
  assert.ok(hit.scale.x<hit.scale.y*.3)
  assert.equal(frame(1+.3*(a.finish-a.impact)/(a.impact-a.start)).shots.length,0)
  assert.deepEqual(frame(1),impact)
  assert.equal(flight.shots.length,1)
  assert.deepEqual(frame(.72,true),idle)
  assert.deepEqual(frame(1.6),idle)
  assert.deepEqual(frame(.72),flight)
})

test('瓜保熟从嘴边只吐一颗瓜籽，合拍从双方入口播放，回看与结算一致',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const words=[]
  const c=new Proxy({fillText(s){words.push(s)}},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  function draw(ctx){
    words.length=0
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
    return arena.weapons.filter(o=>o.visible&&o.name==='attack-shot')
  }
  const {before,after}=sample(6,'attack')
  const score=createLiveScore(before,after),a=score.beats[0].actions[0]
  await arena.prepare(score)
  assert.equal(weapons[6].shot,'pip')
  const actor=arena.models.get(a.uid),base=actor.getObjectByName('court-base')
  const pose=q=>{
    draw(score.at(a.start+(a.impact-a.start)*q))
    return [actor.rotation.z,...base.getWorldPosition(new T.Vector3()).toArray()]
  }
  const wind=pose(.22),spit=pose(.36)
  assert.ok(wind[0]>.08&&spit[0]<-.13)
  assert.ok(wind.slice(1).every((v,i)=>Math.abs(v-spit[i+1])<1e-6))
  assert.ok(Math.abs(pose(.97)[0])<.01)
  assert.deepEqual(pose(.22),wind)
  assert.equal(draw(score.at(a.release-.004)).length,0)
  const shots=draw(score.at(a.release+.0001))
  assert.equal(shots.length,1)
  assert.ok(words.includes('噗！'))
  const model=arena.models.get(a.uid),h=model.userData.height
  const mouth=arena.project(model.localToWorld(new T.Vector3(-.004*h,.676*h,-.16*.676*h)))
  const shot=arena.project(shots[0].position)
  assert.ok(Math.hypot(shot.x-mouth.x,shot.y-mouth.y)<4)
  assert.equal(draw(score.at(a.impact+.01)).length,0)
  assert.equal(draw(score.at(a.release+.02,true)).length,0)
  for(const [id,kind,pair,market] of [[6,'skill',null,'split'],[6,'cue',null,'share'],
      [6,'duet',6,'tap'],[5,'duet',6,'tap'],[6,'duet',12,'weigh'],[4,'duet',12,'weigh']]){
    const take=sample(id,kind,pair),s=createLiveScore(take.before,take.after)
    await arena.prepare(s)
    const move=s.beats[0].actions[0]
    assert.equal(move.market,market)
    const at=move.impact+.06
    draw(s.at(at))
    const labels=words.slice()
    assert.ok(labels.includes(({split:'保熟！',share:'生瓜蛋子！',tap:'熟了！',weigh:'少秤！'})[market]))
    draw(s.at(s.duration))
    draw(s.at(at))
    assert.deepEqual(words,labels)
  }
})

test('歌瓶七招按实际搭档配音，命中跟读，闪避和倒带不留回声',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const words=[]
  const c=new Proxy({fillText(s){words.push(s)}},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const read=ctx=>{
    words.length=0
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
    return words.slice()
  }
  for(const [kind,pair,label] of [['skill',null,'我来配！'],['cue',null,'◀◀'],['duet',3,'啪！'],
      ['duet',5,'嘀！'],['duet',6,'咚！'],['duet',13,'L 啊']]){
    const {before,after}=sample(5,kind,pair),score=createLiveScore(before,after)
    await arena.prepare(score)
    const a=score.beats[0].actions[0]
    if(kind==='skill'){
      const target=arena.models.get(a.target),singer=arena.models.get(a.uid)
      const frame=q=>{
        const labels=read(score.at(a.rise+q*(a.impact-a.rise)))
        return {labels,height:target.scale.y,lean:target.rotation.z,
          base:singer.getObjectByName('court-base').getWorldPosition(new T.Vector3()).toArray()}
      }
      const high=frame(.57),low=frame(.85),end=frame(1.17)
      assert.ok(high.labels.includes('啊↗')&&high.height>1.09)
      assert.ok(low.labels.includes('啊↘')&&low.height<.9)
      assert.ok(end.labels.includes('啊！！！')&&Math.abs(end.lean)>.1)
      assert.ok(high.base.every((v,i)=>Math.abs(v-end.base[i])<1e-6))
      assert.deepEqual(a.fx.filter(e=>e.type==='energy').map(e=>e.n),[55])
      assert.equal(a.fx.filter(e=>e.type==='wave').length,1)
      assert.deepEqual(frame(.57),high)
      assert.ok(!read(score.at(a.impact,true)).includes('啊！！！'))
    }
    if(kind==='cue'){
      const team=a.fx.filter(e=>e.type==='energy')
      assert.deepEqual(team.map(e=>e.n),[40,40,40])
      const view=t=>{
        const words=read(score.at(t))
        return {words,poses:team.map(e=>{
          const m=arena.models.get(e.target)
          return [m.rotation.z,m.scale.y,...m.getObjectByName('court-base').getWorldPosition(new T.Vector3()).toArray()]
        })}
      }
      const stop=view(.16),scan=view(.43),play=view(a.impact+.065),again=view(a.finish-.075)
      for(const [state,mark] of [[stop,'Ⅱ'],[scan,'◀◀'],[play,'▶'],[again,'×2']]){
        assert.equal(state.words.filter(w=>w===mark).length,team.length)
        assert.ok(state.poses.every((p,i)=>p.slice(2).every((v,j)=>Math.abs(v-stop.poses[i][j+2])<1e-5)))
      }
      assert.ok(stop.words.includes('等等！')&&scan.words.includes('再来一遍！'))
      assert.ok(play.poses.every(p=>p[1]>1))
      assert.deepEqual(view(.43),scan)
      assert.ok(!read(score.at(a.finish-.075,true)).includes('×2'))
    }
    if(pair===5){
      const ref=arena.models.get(a.target),victims=a.fx.filter(e=>e.type==='stun').map(e=>arena.models.get(e.target))
      const frame=t=>{
        const words=read(score.at(t))
        const base=ref.getObjectByName('court-base').getWorldPosition(new T.Vector3()).toArray()
        return {words,base,tilt:victims.map(m=>m.rotation.z)}
      }
      assert.equal(victims.length,2)
      const rec=frame(.24)
      assert.ok(rec.words.includes('● REC'))
      for(const t of [.39,.55,.70])assert.ok(frame(t).words.includes('嘀！'))
      const hit=frame(a.impact+.13)
      assert.ok(hit.words.includes('？'))
      assert.ok(hit.tilt.every(v=>Math.abs(v)>.05))
      assert.ok(hit.base.every((v,i)=>Math.abs(v-rec.base[i])<1e-5))
      assert.deepEqual(frame(.24),rec)
      assert.ok(!read(score.at(.24,true)).includes('● REC'))
    }
    if(pair===6){
      const seller=arena.models.get(a.uid),singer=arena.models.get(a.speaker)
      const at=q=>{
        const words=read(score.at(a.start+(a.impact-a.start)*q))
        return {words,lean:singer.rotation.z,base:[seller,singer].flatMap(m=>
          m.getObjectByName('court-base').getWorldPosition(new T.Vector3()).toArray())}
      }
      const first=at(.18),second=at(.37),call=at(.75),impact=at(1.06)
      assert.ok(first.words.includes('咚！')&&second.words.includes('咚！'))
      assert.ok(Math.abs(second.lean)>.18&&call.lean*second.lean<0)
      assert.ok(call.words.includes('熟了！')&&call.words.includes('保熟'))
      assert.ok(impact.base.every((x,i)=>Math.abs(first.base[i]-x)<1e-5))
      assert.deepEqual(at(.18),first)
      assert.ok(!read(score.at(a.impact,true)).includes('保熟'))
    }
    if(pair===13){
      const ram=arena.models.get(a.target),singer=arena.models.get(a.speaker)
      const frame=t=>{
        const words=read(score.at(t))
        return {words,open:ram.userData.open,lean:singer.rotation.z,
          base:[singer,ram].flatMap(m=>m.getObjectByName('court-base').getWorldPosition(new T.Vector3()).toArray())}
      }
      const left=frame(.21),right=frame(.39),both=frame(.72),chorus=frame(.92)
      assert.ok(left.words.includes('L 啊')&&left.open===0&&left.lean<-.1)
      assert.ok(right.words.includes('R 哈')&&right.open>.9)
      assert.ok(both.words.includes('L 啊')&&both.words.includes('R 哈'))
      assert.ok(chorus.base.every((x,i)=>Math.abs(x-left.base[i])<1e-5))
      assert.deepEqual(frame(.21),left)
      read(score.at(.39,true))
      assert.equal(ram.userData.open,0)
    }
    const time=pair===3?a.impact+.065:a.rise+.18
    assert.ok(read(score.at(time)).includes(label),label)
    assert.ok(!read(score.at(time,true)).includes(label))
  }
  for(const type of ['hit','miss','block']){
    const score=duel(0,true,5,type==='block'?'hit':type,type==='hit'?12:0)
    await arena.prepare(score)
    const {impact}=score.beats[0].actions[0]
    assert.ok(!read(score.at(impact*.18)).includes('啊！'))
    const start=read(score.at(impact*.5))
    assert.ok(start.includes('啊！'))
    assert.equal(arena.weapons.filter(o=>o.visible&&o.name==='attack-ear').length,2)
    assert.ok(!read(score.at(impact+.018)).includes('啊！'))
    assert.equal(read(score.at(impact+.045)).includes('啊！'),type==='hit')
    assert.deepEqual(read(score.at(impact*.5)),start)
  }
})

test('雷菌只扔手中这一台手机，四招举机，回拖复原',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  for(const [kind,pair,motif] of [['attack'],['skill',null,'voice'],['cue',null,'band'],['duet',4,'screen'],['duet',12,'scan']]){
    const {before,after}=sample(4,kind,pair)
    const score=createLiveScore(before,after),a=score.beats[0].actions[0]
    await arena.prepare(score)
    arena.draw(score.at(0),{})
    const player=arena.models.get(a.uid),phone=player.getObjectByName('held-phone')
    const start=phone.position.clone(),size=phone.scale.clone()
    assert.equal(a.phone,motif)
    arena.draw(score.at(motif?a.release:a.impact*.74),{})
    assert.equal(player.getObjectByName(motif?'held-phone':'attack-shot'),phone)
    assert.deepEqual(phone.scale,size)
    assert.ok(phone.position.distanceTo(start)>.1)
    arena.draw(score.at(0),{})
    assert.deepEqual(phone.position,start)
    assert.equal(player.getObjectByName('held-phone'),phone)
  }
})

test('鸡皇只用原画权杖，亮杖、发蛋、碎壳可回拖，闪避不碎壳',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  for(const type of ['hit','miss']){
    const score=duel(0,true,1,type,type==='hit'?20:0)
    await arena.prepare(score)
    const {start,impact,finish}=score.beats[0].actions[0]
    function visible(time,reduced=false){
      arena.draw(score.at(time,reduced),{})
      const names=[]
      arena.scene.traverseVisible(o=>{if(o.name.startsWith('attack-'))names.push(o.name)})
      assert.ok(!names.includes('attack-hand'))
      return names
    }
    const glow=start+.36*(impact-start)
    assert.ok(visible(glow).includes('attack-glow'))
    const model=arena.models.get(1)
    const egg=model.getObjectByName('held-egg')
    const origin=egg.position.clone(),size=egg.scale.clone()
    assert.ok(egg.visible)
    assert.ok(visible(start+.7*(impact-start)).includes('attack-shot'))
    assert.equal(model.getObjectByName('attack-shot'),egg)
    assert.ok(!model.getObjectByName('held-egg'))
    assert.deepEqual(egg.scale,size)
    assert.ok(egg.position.distanceTo(origin)>.1)
    assert.equal(visible(impact+.25*(finish-impact)).includes('attack-shell'),type==='hit')
    assert.equal(egg.visible,false)
    visible(finish)
    assert.equal(egg.visible,true)
    assert.deepEqual(egg.position,origin)
    assert.deepEqual(visible(glow,true),[])
    model.userData.animatedEmperor=true
    visible(glow)
    assert.equal(egg.visible,false)
    assert.ok(visible(start+.7*(impact-start)).includes('attack-shot'))
    visible(finish)
    assert.equal(egg.visible,false)
    model.userData.animatedEmperor=false
    assert.deepEqual(visible(glow),['attack-glow'])
  }
})

test('读谱人从原画的谱本发光，音符朝对手飞出，极简与倒放正确',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=attackPreview(54)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const {start,impact,uid}=score.beats[0].actions.find(a=>a.type==='attack')
  function poses(p,reduced=false){
    const ctx=score.at(start+p*(impact-start),reduced)
    arena.draw(ctx,{})
    const objects={}
    arena.scene.traverseVisible(o=>{
      if(o.name.startsWith('attack-'))objects[o.name]=o.getWorldPosition(new T.Vector3())
    })
    return objects
  }
  const model=arena.models.get(uid)
  assert.ok(!poses(.2)['attack-hand'])
  const handle=model.worldToLocal(poses(.2)['attack-glow']).divideScalar(model.userData.height)
  assert.ok(Math.abs(handle.x)<.01&&handle.y>.28&&handle.y<.38)
  const note=poses(.7)['attack-shot']
  assert.ok(note.x>poses(.85)['attack-shot'].x)
  assert.ok(!poses(.7,true)['attack-shot'])
  assert.deepEqual(poses(.7)['attack-shot'],note)
})

test('实战收手后没有额外手持物，极简模式没有飞行物，不给印刷球叠加第二个球',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const score=duel(0,false,0)
  await arena.prepare(score)
  function observe(time,reduced){
    arena.draw(score.at(time,reduced),{})
    const objects=[]
    arena.scene.traverseVisible(o=>{
      if(o.name.startsWith('attack-'))objects.push(o.name)
    })
    return objects
  }
  assert.deepEqual(observe(score.duration,false),[])
  assert.ok(!observe(.19,true).includes('attack-shot'))
})

test('雷菌抛接同一台手机，底座水平，倒拖还原位置与翻面角度',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=sample(4,'attack')
  const score=createLiveScore(before,after),a=score.beats[0].actions[0]
  await arena.prepare(score)
  arena.draw(score.at(0),{})
  const player=arena.models.get(a.uid),phone=player.getObjectByName('held-phone')
  const base=player.getObjectByName('court-base'),origin=base.getWorldPosition(new T.Vector3())
  function draw(q){
    arena.draw(score.at(a.start+(a.impact-a.start)*q),{})
    assert.ok(base.getWorldPosition(new T.Vector3()).distanceTo(origin)<1e-6)
    assert.ok(new T.Vector3(0,1,0).applyQuaternion(base.getWorldQuaternion(new T.Quaternion())).y>.99999)
    assert.equal(player.getObjectByName('held-phone')??player.getObjectByName('attack-shot'),phone)
    return [...phone.position.toArray(),...phone.quaternion.toArray()]
  }
  const frames=[.21,.53,.76,1,1.27,1.56]
  const poses=frames.map(draw)
  assert.equal(phone.name,'held-phone')
  assert.deepEqual(frames.reverse().map(draw),poses.reverse())
})

test('当场罚下从吹哨到成盾底座不偏转，倒放恢复同一姿态',async t=>{
  const {before,after}=sample(9)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.verdict)
  const pose=time=>{
    arena.draw(score.at(time),{verdictPreview:true})
    const model=arena.models.get(a.uid),base=model.getObjectByName('court-base')
    return [model.rotation.z,...base.getWorldPosition(new T.Vector3()).toArray(),
      ...base.getWorldQuaternion(new T.Quaternion()).toArray()]
  }
  const breath=pose(a.start+.44*(a.impact-a.start)),blast=pose(a.release)
  assert.ok(breath[0]>.12&&blast[0]<-.06)
  assert.ok(breath.slice(1).every((v,i)=>Math.abs(v-blast[i+1])<1e-6))
  pose(a.returnAt)
  assert.deepEqual(pose(a.release),blast)
})

test('先有鸡用真实召唤格破壳，收翼后才接普攻，倒放还原翼片和落点',async t=>{
  const {before,after}=sample(9,'duet',14)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.ruling)
  const [egg]=a.ruling
  assert.equal(egg.text,'机甲鸡')
  const mech=arena.models.get(egg.target)
  const pose=time=>{
    arena.draw(score.at(time),{})
    return [mech.visible,mech.position.y,...[0,1].map(i=>mech.getObjectByName('wing-pod-'+i).rotation.z)]
  }
  assert.equal(pose(a.impact-.01)[0],false)
  const fly=a.impact+(a.finish-a.impact)*.36
  const flight=pose(fly)
  assert.ok(flight[0]&&flight[1]>.15&&flight[2]<-.75&&flight[3]>.75)
  const landed=pose(a.finish-.001)
  assert.ok(landed[0]&&landed.slice(1).every(n=>Math.abs(n)<1e-5))
  assert.ok(mech.position.distanceTo(arena.point(egg.to))<1e-5)
  assert.ok(score.beats[0].actions.find(m=>m.uid===egg.target).start>=a.finish)
  assert.deepEqual(pose(fly),flight)
  assert.equal(pose(a.start)[0],false)
  assert.deepEqual([...score.at(score.duration).units.values()],after.fight.units)
})

test('禁区铁肘压低重心后横顶，单次命中、对手后仰、底座水平，倒放重现',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=attackPreview(11)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.type==='attack')
  assert.equal(a.fx.length,1)
  assert.equal(a.fx[0].type,'hit')
  const actor=arena.models.get(a.uid)
  const frame=(q,r=0)=>{
    arena.draw(score.at(a.start+(a.impact-a.start)*q+(a.finish-a.impact)*r),{})
    const base=actor.getObjectByName('court-base')
    const up=new T.Vector3(0,1,0).applyQuaternion(base.getWorldQuaternion(new T.Quaternion()))
    assert.ok(up.y>.999,'底座水平')
    return [actor.position.x,actor.scale.y,actor.rotation.y,arena.models.get(a.target).rotation.z]
  }
  const load=frame(.4),hit=frame(1)
  assert.ok(load[1]<.95&&hit[0]>load[0]+.3)
  assert.ok(Math.abs(hit[2]-load[2])>.35)
  assert.ok(arena.weapons.some(m=>m.visible&&m.name==='attack-arc'))
  assert.ok(frame(1,.45)[3]<-.16)
  assert.ok(frame(1,.99)[0]<hit[0]-.2)
  assert.deepEqual(frame(1),hit)
})
test('泄压冲撞左右乱飞再撞，底座不动，弹回后瘪下复原，回拖可复现',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=attackPreview(27),score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.type==='attack')
  assert.equal(a.fx.length,1)
  const m=arena.models.get(a.uid),base=m.getObjectByName('court-base')
  const draw=time=>{
    const ctx=score.at(time)
    arena.draw(ctx,{})
    assert.ok(base.getWorldPosition(new T.Vector3()).distanceTo(arena.point(a.from))<1e-5)
    const pressure=['uv-print','acrylic-cut'].map(name=>{
      const mesh=m.getObjectByName(name)
      mesh.onBeforeRender()
      return mesh.material.uniforms.pressure.value
    })
    return {pressure,angle:m.rotation.z,x:m.position.x,y:m.position.y,hp:ctx.units.get(a.target).hp}
  }
  const fly=q=>draw(a.start+q*(a.impact-a.start))
  const home=fly(0),left=fly(.22),right=fly(.48),wind=fly(.69)
  assert.ok(left.x<home.x-.1&&left.angle>.2&&right.x>home.x+.07&&right.angle<-.2)
  assert.ok(wind.x<home.x&&wind.y>.16&&wind.hp===home.hp)
  const hit=draw(a.impact)
  assert.ok(hit.hp<home.hp&&hit.angle<-.45)
  const land=draw(a.impact+.69*(a.finish-a.impact))
  assert.deepEqual(land.pressure,[1,1])
  assert.ok(Math.abs(land.x-home.x)<.01&&land.hp===hit.hp)
  const rest=draw(a.impact+.93*(a.finish-a.impact))
  assert.deepEqual(rest.pressure,[0,0])
  assert.ok(Math.abs(rest.angle)<.01&&rest.hp===hit.hp)
  assert.deepEqual(draw(a.impact),hit)
})

test('杂波插播只干扰被命中的立牌，收势和回拖不残留',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=attackPreview(28)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.type==='attack')
  const draw=time=>{
    arena.draw(score.at(time),{})
    assert.equal(arena.models.get(a.uid).userData.tvNoise,0)
    return arena.models.get(a.target).userData.tvNoise
  }
  assert.equal(draw(a.impact-.01),0)
  const hit=draw(a.impact+.01)
  assert.ok(hit>0)
  assert.equal(draw(a.finish),0)
  assert.equal(draw(a.impact+.01),hit)
  assert.equal(draw(a.start),0)
})

test('信号丢失同步覆盖当前目标和后排，回拖、收招均恢复原画',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=sample(28)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.type==='cast')
  const targets=a.fx.filter(e=>e.type==='bolt').map(e=>e.target)
  assert.ok(targets.includes(a.target)&&targets.length>=2)
  assert.equal(new Set(targets).size,targets.length)
  for(const [i,e] of a.fx.entries())if(e.type==='bolt'){
    assert.equal(a.at[i],a.impact)
    assert.equal(e.mana[0][1],after.fight.units.find(u=>u.uid===e.target).mp)
  }
  const draw=time=>{
    arena.draw(score.at(time),{})
    return [...arena.models].filter(([,m])=>m.userData.signalLoss>0).map(([uid])=>uid).sort()
  }
  assert.deepEqual(draw(a.impact-.01),[])
  assert.deepEqual(draw(a.impact+.05),targets.sort())
  assert.deepEqual(draw(a.finish),[])
  assert.deepEqual(draw(a.impact+.05),targets)
  assert.deepEqual(draw(a.start),[])
})
test('重拍一条场记板开合可回拖，回能队友没有打板动作',async t=>{
  const {before,after}=sample(32)
  const score=createLiveScore(before,after),a=score.beats[0].actions[0]
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  const draw=time=>{
    arena.draw(score.at(time),{})
    assert.ok(!arena.models.get(a.fx.find(e=>e.type==='energy').target).userData.slate)
    return arena.models.get(a.uid).userData.slate
  }
  assert.equal(draw(a.start),0)
  assert.equal(draw(a.start+.56*(a.impact-a.start)),4)
  assert.equal(draw(a.impact),0)
  assert.equal(draw(a.start+.56*(a.impact-a.start)),4)
  assert.equal(draw(a.finish),0)
})

test('开拍甩片合板只命中一次，收势和回拖恢复原画',async t=>{
  const {before,after}=attackPreview(32)
  assert.deepEqual(step(before,'tick'),after)
  const score=createLiveScore(before,after)
  const a=score.beats[0].actions.find(a=>a.type==='attack'&&a.id===32)
  assert.equal(a.fx.length,1)
  assert.ok(a.fx[0].n>0)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  const frame=q=>{
    arena.draw(score.at(a.start+(a.impact-a.start)*q),{})
    return arena.models.get(a.uid).userData.slate
  }
  assert.equal(frame(.4),4)
  frame(.42)
  assert.ok(arena.weapons.some(m=>m.visible&&m.name==='attack-shot'))
  assert.equal(frame(1),0)
  assert.equal(frame(.4),4)
  assert.equal(frame(0),0)
})

test('猫爪回勾压身、扑起、单击和后跃可逐帧还原',async t=>{
  const {before,after}=attackPreview(37)
  const score=createLiveScore(before,after)
  const a=score.beats[0].actions.find(v=>v.type==='attack')
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  function draw(q,r=0){
    arena.draw(score.at(a.start+(a.impact-a.start)*q+(a.finish-a.impact)*r),{})
    const m=arena.models.get(a.uid)
    const base=m.getObjectByName('court-base')
    const up=new T.Vector3(0,1,0).applyQuaternion(base.getWorldQuaternion(new T.Quaternion()))
    assert.ok(up.y>.999)
    assert.ok(!arena.weapons.some(v=>v.visible&&['attack-hand','attack-shot'].includes(v.name)))
    return {x:m.position.x,y:m.position.y,turn:m.rotation.y,h:m.scale.y}
  }
  const home=draw(0),wind=draw(.29),jump=draw(.69),hit=draw(1),back=draw(1,.48)
  assert.ok(wind.h<home.h*.94&&wind.x<home.x)
  assert.ok(jump.y>home.y+.18&&hit.x>home.x+.27)
  assert.ok(Math.abs(hit.turn-jump.turn)>.35)
  assert.ok(back.x<hit.x&&back.y>home.y+.1)
  assert.equal(a.fx.length,1)
  assert.deepEqual(draw(.69),jump)
})

test('原地爆气在原格鼓起、压扁再复原，撞阻与击退沿用实战记录，回拖可重绘',async t=>{
  const {before,after}=sample(27,'skill'),score=createLiveScore(before,after)
  const a=score.beats[0].actions.find(a=>a.moveId===27)
  assert.deepEqual(a.fx.map(e=>e.type),['skill','ball','burst','stun','ball'])
  assert.equal(a.pushed[4],37)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(920,590)
  await arena.prepare(score)
  const m=arena.models.get(a.uid),base=m.getObjectByName('court-base')
  const pen=new Proxy({},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>pen}})
  const draw=(time,quiet=false)=>{
    const ctx=score.at(time,quiet)
    arena.draw(ctx,{})
    hud.update(ctx,{width:920,height:590})
    assert.ok(base.getWorldPosition(new T.Vector3()).distanceTo(arena.point(a.from))<1e-5)
    assert.ok(Math.abs(base.getWorldScale(new T.Vector3()).y-1)<1e-5)
    const ink=m.getObjectByName('uv-print'),rim=m.getObjectByName('acrylic-cut')
    assert.deepEqual(ink.scale,rim.scale)
    return [ink.scale.y,m.userData.pressure,ctx.units.get(a.target).hp]
  }
  const full=draw(a.release),flat=draw(a.impact)
  assert.ok(full[1]<-1&&flat[0]<.32&&flat[2]<full[2])
  assert.ok(draw(a.at[2])[2]<flat[2])
  assert.deepEqual(draw(a.finish).slice(0,2),[1,0])
  assert.deepEqual(draw(a.impact,true).slice(0,2),[1,0])
  assert.deepEqual(draw(a.release),full)
})
test('粒粒开花从头顶弹起一粒玉米，过弧顶后只命中一次，回拖还原',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=attackPreview(36),score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.type==='attack')
  const sample=q=>{
    arena.draw(score.at(a.start+(a.impact-a.start)*q),{})
    const m=arena.models.get(a.uid)
    const shots=arena.weapons.filter(v=>v.visible&&v.name==='attack-shot')
    assert.equal(shots.length,q<.38||q>1?0:1)
    return {top:m.localToWorld(new T.Vector3(0,m.userData.height,-.16*m.userData.height)).y,grain:shots[0]?.position.clone()}
  }
  const low=sample(.23),launch=sample(.39),peak=sample(.65)
  assert.ok(launch.top>low.top+.1)
  assert.ok(launch.grain.y>launch.top-.06)
  assert.ok(peak.grain.y>launch.grain.y&&peak.grain.y>sample(.95).grain.y)
  sample(1.2)
  assert.equal(a.fx.length,1)
  assert.deepEqual(sample(.65),peak)
})

test('碎壳警告单片飞出，命中一次，底座固定，回拖复现',async t=>{
  const {before,after}=attackPreview(44)
  assert.deepEqual(step(before,'tick'),after)
  const score=createLiveScore(before,after),a=score.beats[0].actions[0]
  assert.equal(a.fx.filter(e=>e.n>0&&e.target===a.target).length,1)
  assert.equal(before.fight.units.length,after.fight.units.length)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(820,500)
  await arena.prepare(score)
  const model=arena.models.get(a.uid),base=model.getObjectByName('court-base')
  function frame(q,rest=0){
    arena.draw(score.at(a.start+q*(a.impact-a.start)+rest*(a.finish-a.impact)),{})
    assert.ok(base.getWorldPosition(new T.Vector3()).distanceTo(arena.point(a.from))<.001)
    return arena.weapons.filter(o=>o.visible&&o.name==='attack-shot').map(o=>o.position.clone())
  }
  assert.equal(frame(.2).length,0)
  const flying=frame(.7)
  assert.equal(flying.length,1)
  assert.equal(frame(1,.13).length,0)
  const first=model.rotation.z
  frame(1,.38)
  assert.ok(first*model.rotation.z<0)
  assert.deepEqual(frame(.7),flying)
})

test('影流三连按真实落点交叉挥爪，第三击前腾空，提前击倒不补招',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1024,680)
  for(const kill of [false,true]){
    const {before}=sample(37)
    if(kill)for(const u of before.fight.units)if(u.side)u.hp=1
    const score=createLiveScore(before,step(before,'tick'))
    await arena.prepare(score)
    const a=score.beats[0].actions.find(a=>a.type==='cast')
    const draw=time=>{
      arena.draw(score.at(time),{})
      const m=arena.models.get(a.uid)
      const base=m.getObjectByName('court-base')
      assert.ok(new T.Vector3(0,1,0).applyQuaternion(base.getWorldQuaternion(new T.Quaternion())).y>.999)
      return [m.rotation.z,m.position.y,m.position.x,m.position.z]
    }
    const hits=a.at.filter((_,i)=>a.fx[i].type==='slash')
    assert.equal(hits.length,kill?1:3)
    const first=draw(hits[0])
    if(kill){
      assert.ok(draw(a.start+.65)[1]<.1)
    }else{
      const second=draw(hits[1])
      assert.ok(first[0]*second[0]<0)
      assert.ok(draw((hits[1]+hits[2])/2)[1]>.4)
      assert.ok(draw(hits[2])[1]<.15)
    }
    assert.deepEqual(draw(hits[0]),first)
  }
})

test('一粒顶两袋按两条出生记录分时破壳，回拖还原，底座不跳',async t=>{
  const {before,after}=sample(36,'skill')
  assert.deepEqual(step(before,'tick'),after)
  const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.moveId===36)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(920,590)
  await arena.prepare(score)
  const eggs=a.fx.filter(e=>e.type==='egg')
  const born=eggs.map(e=>a.at[a.fx.indexOf(e)])
  const draw=time=>{
    arena.draw(score.at(time),{})
    const source=arena.models.get(a.uid)
    const base=source.getObjectByName('court-base').getWorldPosition(new T.Vector3())
    return {base,lean:source.rotation.z,chicks:eggs.map(e=>arena.models.get(e.target).visible)}
  }
  const initial=draw(a.start),wind=draw(a.start+.08)
  assert.ok(Math.abs(wind.lean)>.06)
  assert.ok(initial.base.distanceTo(wind.base)<.0001)
  assert.deepEqual(draw(born[0]-.01).chicks,[false,false])
  assert.deepEqual(draw((born[0]+born[1])/2).chicks,[true,false])
  assert.deepEqual(draw(born[1]+.07).chicks,[true,true])
  assert.deepEqual(draw(a.start+.08),wind)
})
