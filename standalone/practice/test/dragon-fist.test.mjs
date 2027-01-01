import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {step} from '../rules.mjs'
import {sample} from '../showcase.mjs'
import {createLiveScore} from '../live/score.mjs'
import {createStage} from '../live/stage.mjs'
import {createLiveHUD} from '../live/hud.mjs'
import {blastScene} from '../stunt-blast.mjs'
import {drawBeat} from '../bursts.mjs'
import {effectPlan} from '../effects.mjs'

const art={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}
class Display{setSize(){} setPixelRatio(){} render(){} dispose(){}}
const points=Array.from({length:48},(_,i)=>({x:i%8*100,y:Math.floor(i/8)*100,w:100,h:100}))
for(const mode of ['畅通','撞人','撞墙','免晕','首击退场']){
  test('橙龙特效拉满 · '+mode+'的两种视图按日志回放',async t=>{
    const {before}=sample(8)
    const unit=id=>before.fight.units.find(u=>u.uid===id)
    if(mode==='畅通')unit(-4).pos=14
    if(mode==='撞墙'){
      unit(-4).pos=14
      unit(9).pos=21
      unit(-1).pos=22
    }
    if(mode==='免晕')unit(-1).mods.immune=true
    if(mode==='首击退场')unit(-1).hp=1
    const after=step(before,'tick'),log=JSON.stringify(after)
    const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.dragon)
    const crash=['撞墙','撞人','免晕'].includes(mode)
    assert.equal(a.dragon.crash>=0,crash)
    assert.equal(a.dragon.stun,crash&&mode!=='免晕')
    assert.equal(after.fight.units.find(u=>u.uid===-1).pos,
      mode==='畅通'?22:mode==='撞墙'?23:mode==='首击退场'?20:21)
    const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>art,venue:new T.Group()})
    t.after(()=>arena.dispose())
    arena.resize(1200,800)
    await arena.prepare(score)
    const ops=[]
    const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>{
      assert.ok(!args.some(v=>typeof v==='number'&&!Number.isFinite(v)),String(k))
      if(['ellipse','arc','lineTo','bezierCurveTo'].includes(k))ops.push([k,...args])
    })})
    const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
    const model=arena.models.get(a.uid),base=model.getObjectByName('court-base')
    const frame=time=>{
      ops.length=0
      const ctx=score.at(time)
      arena.draw(ctx,{})
      hud.update(ctx,{width:1200,height:800})
      return {ops:ops.slice(),base:base.getWorldPosition(new T.Vector3()).toArray(),swing:model.userData.swing}
    }
    const charge=frame(a.peak),impact=frame(a.impact)
    assert.ok(impact.ops.some(([k])=>k==='bezierCurveTo'))
    assert.ok(impact.swing>.9)
    assert.ok(charge.base.every((v,i)=>Math.abs(v-impact.base[i])<1e-6))
    if(crash){
      const time=a.at[a.dragon.crash]
      assert.ok(time>a.impact)
      assert.equal(score.at(time-.001).units.get(-1).stun||0,0)
      assert.ok(frame(time+.04).ops.length>frame(time-.005).ops.length)
      if(a.dragon.stun){
        const ctx=score.at(time+.04)
        assert.ok(ctx.events.some(e=>e.type==='stun'&&e.target===a.dragon.target))
        const traces=arena.scene.getObjectByName('fight-traces')
        const count=events=>{
          arena.draw({...ctx,events},{})
          return traces.visible?traces.geometry.drawRange.count:0
        }
        assert.equal(count(ctx.events),count(ctx.events.filter(e=>e.type!=='stun')),'头顶已显示星星，不再叠加脚边眩晕标记')
      }
    }
    assert.equal(frame(score.duration).swing,0)
    assert.deepEqual(frame(a.peak),charge)
    const plan=effectPlan(after.fight,'full')
    for(const time of [.2,.6,.79,.93,.2])drawBeat(c,plan,points,time)
    assert.equal(JSON.stringify(after),log)
  })
}

test('加点特效按敌方逐人引爆，撞人和撞墙各有独立伤害，免晕不冒星',()=>{
  for(const mode of ['普通','免晕','退场']){
    const {before}=sample(8,'cue')
    const foe=before.fight.units.find(u=>u.uid===-1)
    if(mode==='免晕')foe.mods.immune=true
    if(mode==='退场')foe.hp=1
    const after=step(before,'cue'),log=JSON.stringify(after)
    const score=createLiveScore(before,after)
    const a=score.beats[0].actions.find(a=>a.blast)
    const plan=effectPlan(after.fight,'full')
    const summarize=hits=>hits.map(h=>[h.event.target,h.event.to,h.crash,h.stun,h.end])
    assert.deepEqual(summarize(a.blast),summarize(plan.main.blast))
    assert.equal(a.blast.filter(h=>!h.crash).length,4)
    const first=a.blast.filter(h=>h.event.target===-1)
    assert.equal(first.length,mode==='退场'?1:2)
    if(first.length>1){
      assert.equal(first[1].event.to,21)
      assert.equal(first[1].stun,mode==='普通')
    }
    assert.ok(!a.blast.some(h=>h.event.target===-2&&h.crash))
    assert.equal(a.blast.find(h=>h.event.target===-4&&h.crash).event.to,23)
    for(const h of a.blast){
      const t=a.at[h.i],uid=h.event.target
      assert.equal(score.at(t-.001).units.get(uid).hp-score.at(t).units.get(uid).hp,h.event.n)
    }
    assert.ok(!effectPlan(after.fight,'quiet').main.blast)
    assert.equal(JSON.stringify(after),log)
  }
})

test('橙龙升星爆破与眩晕星同帧绘制，火焰和玉鳞不串色',()=>{
  for(const star of [1,2,3]){
    const colors=new Set()
    const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>{
      if(k==='fillStyle')colors.add(v)
      o[k]=v
      return true
    }})
    const p={x:210,y:140}
    blastScene(c,{q:.57,foot:{x:80,y:100},z:70,star,beats:[{p,end:.5,crash:true,stun:true,head:{x:210,y:62}}]})
    assert.equal(colors.has('#e71b27'),star===2)
    assert.equal(colors.has('#20ffe1'),star===3)
  }
})

test('加点特效响指、碰撞爆字、抱胸和倒放均由时间驱动，底座固定',async t=>{
  const {before,after}=sample(8,'cue'),score=createLiveScore(before,after)
  const a=score.beats[0].actions.find(a=>a.blast)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>art,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  const words=[]
  const c=new Proxy({globalAlpha:1,fillText:s=>words.push(s)},{get:(o,k)=>o[k]??((...args)=>{
    assert.ok(!args.some(v=>typeof v==='number'&&!Number.isFinite(v)),String(k))
  })})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const model=arena.models.get(a.uid),base=model.getObjectByName('court-base')
  const frame=(time,reduced=false)=>{
    words.length=0
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
    return {words:[...words],pos:base.getWorldPosition(new T.Vector3()).toArray(),lean:model.rotation.z}
  }
  const snap=frame(a.release)
  assert.ok(snap.words.includes('加点特效！'))
  const crash=a.at[a.blast.find(h=>h.crash).i]
  assert.ok(!frame(crash-.002).words.includes('BOOM!'))
  assert.ok(frame(crash+.047).words.includes('BOOM!'))
  const fold=frame(a.finish-.2)
  assert.notEqual(fold.lean,snap.lean)
  assert.ok(fold.pos.every((v,i)=>Math.abs(v-snap.pos[i])<1e-6))
  assert.ok(!frame(crash+.047,true).words.includes('BOOM!'))
  assert.deepEqual(frame(a.release),snap)
  const plan=effectPlan(after.fight,'full')
  for(const q of [.28,.44,.53,.28]){
    words.length=0
    drawBeat(c,plan,points,q)
    assert.equal(words.includes('BOOM!'),q===.53)
  }
})

test('国宝特技队 · 双向合拍、分盾时刻和倒放',async t=>{
  const {record,history}=await import('../archive.mjs')
  const {before,after}=sample(8,'duet',8)
  assert.deepEqual(after.fight.fx,sample(12,'duet',8).after.fight.fx)
  before.seq=0
  const result=step(before,'tick')
  const frames=history(JSON.parse(JSON.stringify([record(null,before,'start'),record(before,result,'tick')])),1)
  assert.deepEqual(frames.at(-1).fight.fx,result.fight.fx)
  const score=createLiveScore(...frames),a=score.beats[0].actions.find(a=>a.nationalTeam)
  for(const u of result.fight.units.slice(0,2)){
    assert.equal(score.at(a.impact-.001).units.get(u.uid).shield,0)
    assert.equal(score.at(a.impact+.001).units.get(u.uid).shield,u.shield)
    assert.equal(u.mods.thorns,50)
  }
  assert.deepEqual(result.fight.units.slice(0,2).map(u=>u.shield),[292,254])
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>art,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  const ops=[]
  const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>{
    assert.ok(!args.some(v=>typeof v==='number'&&!Number.isFinite(v)),String(k))
    if(['ellipse','arc','lineTo','bezierCurveTo'].includes(k))ops.push([k,...args])
  })})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const frame=time=>{
    ops.length=0
    const ctx=score.at(time)
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
    return {ops:[...ops],bases:[9,10].map(id=>arena.models.get(id).getObjectByName('court-base').getWorldPosition(new T.Vector3()))}
  }
  const meet=frame(a.impact*.27/.66),crest=frame(a.impact*.5/.66),guard=frame(a.impact+.12)
  assert.notDeepEqual(meet.ops,crest.ops)
  assert.notDeepEqual(guard.ops,crest.ops)
  assert.ok(guard.bases.every((v,i)=>v.distanceTo(meet.bases[i])<1e-6))
  assert.deepEqual(frame(a.impact*.27/.66),meet)
  const plan=effectPlan(after.fight,'full')
  for(const q of [.27,.5,.75,.27])drawBeat(c,plan,points,q)
})

test('乌黑浓密 · 甩发先于护盾，两端按同一时间倒放',async t=>{
  const {before,after}=sample(8,'duet',34)
  const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.stunt==='foam')
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>art,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  const ops=[]
  const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>{
    assert.ok(!args.some(v=>typeof v==='number'&&!Number.isFinite(v)),String(k))
    if(['arc','bezierCurveTo','fillText'].includes(k))ops.push([k,...args])
  })})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const plan=effectPlan(after.fight,'full')
  const frame=(q,reduced=false)=>{
    ops.length=0
    const ctx=score.at(q<.72?a.impact*q/.72:a.impact+(q-.72)*(a.finish-a.impact)/.28,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
    const bases=[a.uid,a.target].map(id=>{
      const base=arena.models.get(id).getObjectByName('court-base')
      const up=new T.Vector3(0,1,0).applyQuaternion(base.getWorldQuaternion(new T.Quaternion()))
      assert.ok(Math.abs(up.y-1)<1e-6,'搓拳和摇头时底座保持水平')
      return base.getWorldPosition(new T.Vector3())
    })
    const live=ops.slice()
    ops.length=0
    drawBeat(c,plan,points,q)
    return {live,flat:ops.slice(),bases}
  }
  const first=frame(.55)
  for(const q of [.12,.24,.4,.49,.55,.67,.715,.76,.92]){
    const f=frame(q)
    for(const view of [f.live,f.flat]){
      assert.equal(view.some(op=>op[1]==='DUANG!'),q>=.493&&q<.686)
    }
    assert.ok(f.bases.every((v,i)=>v.distanceTo(first.bases[i])<1e-6))
  }
  for(const u of after.fight.units.slice(0,2)){
    assert.equal(score.at(a.impact-.001).units.get(u.uid).shield,0)
    assert.equal(score.at(a.impact+.001).units.get(u.uid).shield,Math.round(u.max*.25))
    assert.equal(u.haste,after.fight.beat+3)
  }
  assert.ok(!frame(.55,true).live.some(op=>op[1]==='DUANG!'))
  assert.deepEqual(frame(.55),first)
})

for(const mode of ['重拍','换目标','免晕','首拳结束']){
  test('橙龙再来一条 · '+mode+'的打板、倒带与收势',async t=>{
    const {takeTime,takePose}=await import('../retake.mjs')
    const {record,history}=await import('../archive.mjs')
    const {before}=sample(8,'duet',35),f=before.fight,foe=f.units.find(u=>u.uid===-1)
    before.seq=0
    if(mode==='换目标'||mode==='首拳结束')foe.hp=1
    if(mode==='首拳结束')f.units=f.units.filter(u=>u.uid>=-1)
    if(mode==='免晕')foe.mods.immune=true
    const after=step(before,'tick')
    const frames=history(JSON.parse(JSON.stringify([record(null,before,'start'),record(before,after,'tick')])),1)
    assert.deepEqual(frames.at(-1).fight.fx,after.fight.fx)
    const score=createLiveScore(...frames),a=score.beats[0].actions.find(a=>a.takes)
    const twice=mode!=='首拳结束'
    assert.deepEqual(a.takes.map(h=>h.event.target),twice?[-1,mode==='换目标'?-2:-1]:[-1])
    assert.deepEqual(a.takes.map(h=>h.stun),twice?[false,mode!=='免晕']:[false])
    const hit=a.at[a.takes[0].i],end=twice?a.at[a.takes[1].i]:a.finish
    assert.equal(takeTime(a,hit),.42)
    assert.equal(takeTime(a,end),twice?.745:1)
    assert.equal(score.at(hit+.001).units.get(-1).hp,score.at((hit+end)/2).units.get(-1).hp)
    assert.equal(takePose(.93,twice).load,0)
    assert.equal(takePose(.93,twice).drive,0)
    const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>art,venue:new T.Group()})
    t.after(()=>arena.dispose())
    arena.resize(1200,800)
    await arena.prepare(score)
    const words=[]
    const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>{
      assert.ok(!args.some(v=>typeof v==='number'&&!Number.isFinite(v)),String(k))
      if(k==='fillText')words.push(args[0])
    })})
    const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
    const plan=effectPlan(after.fight,'full')
    const frame=(time,reduced=false)=>{
      const ctx=score.at(time,reduced)
      words.length=0
      arena.draw(ctx,{})
      hud.update(ctx,{width:1200,height:800})
      const live=words.slice()
      words.length=0
      drawBeat(c,plan,points,takeTime(a,time))
      return {live,flat:words.slice(),bases:[a.uid,a.target].map(id=>arena.models.get(id).getObjectByName('court-base').getWorldPosition(new T.Vector3()))}
    }
    // 检查两拳在途的每一帧。通用 burst 拳套到达时已消失，只测命中会漏掉。
    const props=arena.scene.getObjectByName('impact-props')
    for(const {i} of a.takes){
      for(let k=1;k<=10;k++){
        arena.draw(score.at(a.at[i]-k*.014),{})
        assert.equal(props.count,0,'出拳途中出现额外投射物')
      }
    }
    const first=frame(hit),back=frame(hit+.073),last=frame(a.finish-.061)
    for(const key of ['live','flat']){
      assert.ok(first[key].includes('第 1 条'))
      assert.equal(back[key].includes('卡！再来一条！'),twice)
      if(twice)assert.ok(frame(end+.019)[key].includes('DUANG!'))
      assert.ok(last[key].includes('过！'))
    }
    assert.ok(last.bases.every((v,i)=>v.distanceTo(first.bases[i])<1e-6))
    assert.ok(!frame(hit,true).live.includes('第 1 条'))
    assert.deepEqual(frame(hit),first)
  })
}
