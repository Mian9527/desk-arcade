import test from 'node:test'
import assert from 'node:assert/strict'
import {start, step} from '../rules.mjs'
import {sample} from '../showcase.mjs'
import {heroes,leaders} from '../roster.mjs'
import {duets} from '../duets.mjs'
import {history,record} from '../archive.mjs'
import {pilot} from './pilot.mjs'
import * as T from '../../../release/public/office/three.js'
import {arenaView} from '../showcase3d/arena/scene.mjs'
import {createMotion} from '../showcase3d/arena/motion.mjs'
import {createLiveScore} from '../live/score.mjs'

const startPlan=(seed=23,leader=0,mode='studio')=>step(start('arena-'+seed,seed,mode),'pick',leader)

test('3D 布阵只展示此刻上场的人和橙格，镜像随换位、替补、空场同步',()=>{
  let s=step(startPlan(),'setBoss',8)
  const [captain,mate]=s.squad
  s=step(s,'move',[captain.pos,0])
  s=step(s,'recast',[mate.pos,39])
  function check(){
    const saved=structuredClone(s)
    const score=createLiveScore(null,s)
    assert.equal(score.duration,0)
    assert.deepEqual(score.match.spots,s.rival.spots)
    assert.deepEqual(score.match.rival,s.rival.name)
    const ctx=score.at(0)
    assert.equal(ctx.phase,'plan')
    assert.equal(ctx.ended,false)
    assert.deepEqual(ctx.actions,[])
    assert.deepEqual(ctx.events,[])
    assert.equal(ctx.focus,null)
    assert.equal(score.at(0,true).reduced,true)
    assert.deepEqual(s,saved)
    return ctx
  }
  const ctx=check()
  assert.deepEqual(ctx.alive,[8,9])
  assert.equal(ctx.units.get(captain.uid).pos,0)
  assert.equal(ctx.units.get(mate.uid).id,39)
  assert.equal(ctx.units.get(-1).pos,7)
  assert.equal(ctx.units.get(-2).id,39)
  assert.equal(ctx.units.get(-99).boss,8)
  for(const [i,u] of s.squad.entries())s=step(s,'move',[u.pos,48+i])
  assert.deepEqual(check().alive,[0,1])
})

test('开场从部署位置突袭和孵化，断点续播、跨局和跳拍则直接定位',()=>{
  const plan=step(step(startPlan(23,1),'band',2),'setBoss',4)
  const open=step(plan,'fight')
  const score=createLiveScore(plan,open)
  assert.ok(score.duration>.5&&score.duration<1.2)
  assert.equal(score.at(0).units.get(-1).pos,plan.rival.line[0].pos)
  assert.equal(score.at(0).units.has(1001),false)
  assert.deepEqual(score.events.map(e=>e.target),[1001,1002,1003])
  assert.ok(score.events.every(e=>!e.damage))
  const last=score.at(score.duration)
  assert.equal(last.units.get(-1).pos,16)
  assert.equal(last.units.get(1001).id,17)
  assert.deepEqual([...last.units.values()],open.fight.units)
  assert.equal(last.ended,false)
  const next=step(open,'tick'),two=step(next,'tick')
  for(const prev of [null,two,step(startPlan(24,1),'fight'),open]){
    const seek=createLiveScore(prev,two)
    assert.equal(seek.duration,0)
    assert.equal(seek.at(0).phase,'battle')
    assert.deepEqual(seek.events,[])
    assert.deepEqual([...seek.at(0).units.values()],two.fight.units)
  }
})

function* play(plan){
  let prev=step(plan,'fight')
  while(prev.phase==='battle'){
    const next=step(prev,prev.fight.beat>=3&&prev.fight.cues?'cue':'tick')
    yield createLiveScore(prev,next)
    prev=next
  }
}

test('绝招聚焦时其他人照常普攻、扣血和走位，合拍双方不分身出手',()=>{
  const rounds=[...play(step(startPlan(23),'setBoss',1))]
  let windups=0,recoveries=0,walks=0,pairs=0
  for(const score of rounds){
    const {actions,events,frame}=score.beats[0]
    assert.deepEqual(actions.flatMap(a=>a.fx),frame.after.fx)
    assert.deepEqual(events.map(e=>e.time),events.map(e=>e.time).toSorted((a,b)=>a-b))
    const ordinary=actions.filter(a=>a.type==='attack'||a.type==='advance')
    for(const cast of actions.filter(a=>a.type==='cast'||a.type==='duet')){
      for(const a of ordinary){
        if(a.finish<=cast.start||a.start>=(cast.cutAt??cast.finish))continue
        assert.notEqual(a.uid,cast.uid)
        if(cast.type==='duet'){
          assert.notEqual(a.uid,cast.target)
          pairs++
          continue
        }
        const ctx=score.at(a.impact)
        if(!ctx.casts.includes(cast))continue
        assert.ok(ctx.actions.includes(a))
        const before=score.at(a.impact-.001)
        assert.ok(before.units.get(a.uid)?.hp>0)
        if(a.type==='advance'){
          assert.equal(before.units.get(a.uid).pos,a.from)
          assert.equal(ctx.units.get(a.uid).pos,a.to)
          walks++
        }else if(a.fx[0].n>0){
          const taken=s=>s.units.get(a.target).taken
          const damage=events.filter(e=>e.time===a.impact&&e.target===a.target&&e.damage)
          assert.equal(taken(ctx)-taken(before),damage.reduce((sum,e)=>sum+e.n,0))
          assert.ok(ctx.events.some(e=>e.action===a&&e.i===0))
          assert.equal(taken(score.at(a.impact-.001)),taken(before))
          if(a.impact<cast.impact)windups++
          else recoveries++
        }
      }
    }
  }
  assert.ok(windups>0,'绝招起手期间没有普攻命中')
  assert.ok(recoveries>0,'绝招落地到收招期间没有普攻命中')
  assert.ok(walks>0,'绝招镜头内没有走位抵达')
  assert.ok(pairs>0,'需要覆盖合拍搭档')
})

function checkCasts(score){
  const shots=score.beats[0].actions.filter(a=>a.rise!=null)
  const times=shots.flatMap(a=>[a.start,a.peak,a.release,a.impact,a.cutAt??a.finish,a.finish])
  let peak=0
  for(const t of new Set(times)){
    const active=shots.filter(a=>a.start<=t&&(a.cutAt??a.finish)>t)
    const ctx=score.at(t)
    assert.deepEqual(ctx.casts,active)
    assert.equal(ctx.focus,active[0]??null)
    const actors=active.flatMap(a=>a.type==='twist'?[]:a.type==='duet'?[a.uid,a.target]:[a.uid])
    assert.equal(new Set(actors).size,actors.length,'同一棋子不能同时参与两招')
    for(const uid of actors)assert.ok(ctx.units.get(uid)?.hp>0,'不能让退场棋子继续施法')
    peak=Math.max(peak,active.length)
  }
  return peak
}

test('并发暴扣被破盾反击中断，复活不续播旧动作，金话筒仍按时命中',()=>{
  for(const revive of [0,30]){
    const {before}=sample(0)
    const caster=before.fight.units[0]
    caster.hp=1
    caster.mods.revive=revive
    const partner=before.fight.units.find(u=>u.id===29&&!u.side)
    partner.tempo=partner.mp=100
    Object.assign(before.fight.units.find(u=>u.uid===-1),{shield:1,overload:true})
    const score=createLiveScore(before,step(before,'tick'))
    const [dunk,wave]=score.beats[0].actions
    const stop=score.events.find(e=>e.type===(revive?'revive':'out')&&e.target===caster.uid)
    assert.equal(dunk.cutAt,stop.time)
    assert.ok(dunk.cutAt<dunk.finish)
    assert.deepEqual(score.at(stop.time-.001).casts,[dunk,wave])
    const next=score.at(stop.time)
    assert.deepEqual(next.casts,[wave])
    assert.equal(next.focus,wave)
    assert.equal(next.units.get(caster.uid).hp>0,!!revive)
    assert.ok(score.at(wave.impact).events.some(e=>e.action===wave&&e.damage))
    assert.ok(!score.at(wave.impact).actions.includes(dunk))
    assert.deepEqual(score.at(stop.time-.001).casts,[dunk,wave])
  }
})

test('镜像战逐拍播放，多人并发施法、复读归并，只有决胜一拍才显示胜负',()=>{
  // 镜像继承装备后，旧样本的搭档没能活到合拍。此赛程保留合拍与暴扣两类分镜。
  const plan=step(step(startPlan(1,7),'setBoss',8),'format',4)
  const rounds=[...play(plan)]
  const seen=new Set()
  for(const [i,s] of rounds.entries()){
    const frame=s.match.frames[0]
    const {actions,events}=s.beats[0]
    assert.equal(s.duration>0,true)
    assert.deepEqual([...s.at(0).units.values()],frame.before.units)
    assert.deepEqual([...s.at(s.duration).units.values()],frame.after.units)
    assert.equal(s.at(s.duration).ended,i===rounds.length-1)
    assert.deepEqual(actions.flatMap(a=>a.fx),frame.after.fx)
    assert.deepEqual(events.map(e=>e.time),events.map(e=>e.time).toSorted((a,b)=>a-b))
    assert.deepEqual(actions.filter(a=>a.type==='cast'||a.type==='attack').map(a=>a.uid),
      frame.after.turns.filter(t=>t[1]==='attack'||t[1]==='cast').map(t=>t[0]))
    checkCasts(s)
    for(const a of actions){
      seen.add(a.kind)
      if(a.rise==null)continue
      const ctx=s.at(a.peak)
      assert.ok(ctx.casts.includes(a))
      if(ctx.focus===a)assert.equal(ctx.phase,'lock')
      assert.equal(a.uid,a.fx[0].source)
      assert.equal(a.fx.length,a.at.length)
      assert.ok(a.at.every(t=>t>=a.release&&t<=a.returnAt))
      if(a.dunk){
        assert.equal(a.id,0)
        assert.equal(a.to,a.fx.find(e=>e.type==='ball').to)
        assert.ok(a.finish-a.start>1.35)
      }else assert.ok(a.finish-a.start<=1.3)
    }
  }
  for(const kind of ['advance','attack','cast','duet','dunk','cue','twist'])assert.ok(seen.has(kind),kind)
})

test('命中时扣血、复活和增援，蛋系攻击、空投、断电、灼烧标记各按真实记录显示',()=>{
  const seen=new Set()
  for(const [seed,leader,boss,format] of [[42,7,8,4],[21,36,9,8],[32,39,4,6],[23,38,1,2],[23,40,4,10]]){
    const plan=step(step(startPlan(seed,leader),'setBoss',boss),'format',format)
    for(const score of play(plan)){
      const row=score.match.frames[0]
      const hp=new Map(row.before.units.map(u=>[u.uid,u.hp]))
      for(const [i,e] of score.events.entries()){
        const key=e.type+'/'+(e.text||'')
        seen.add(key)
        const u=e.target
        if(e.type==='revive')hp.set(u,e.n)
        else if(e.type==='heal')hp.set(u,hp.get(u)+e.n)
        else if(e.type==='egg'&&!hp.has(u))hp.set(u,row.after.units.find(v=>v.uid===u).max)
        else if(e.n>0&&e.type!=='energy'&&e.type!=='shield'){
          hp.set(u,hp.get(u)-e.n)
          assert.equal(e.damage,true,key)
        }
        if(!e.n)assert.equal(e.damage,e.text==='挡',key)
        if(score.events[i+1]?.time===e.time)continue
        const ctx=score.at(e.time)
        for(const [uid,value] of hp)assert.equal(ctx.units.get(uid)?.hp,value,key+' '+uid)
      }
    }
  }
  for(const key of ['egg/','egg/破壳','revive/','grill/重辣','bolt/断电','steam/退'])assert.ok(seen.has(key))
})

test('试招原速保留，密集拍压缩普通动作，首领和暴扣留足起手时间',()=>{
  function preview({before,after,title}){
    const s=createLiveScore(before,after)
    const a=s.beats[0].actions.find(a=>a.rise!=null)
    assert.equal(a.fx[0].text,title)
    return a
  }
  for(const {id} of heroes)preview(sample(id))
  for(const id of leaders)preview(sample(id,'cue'))
  for(const {a,id} of duets)preview(sample(a,'duet',id))
  const dunk=preview(sample(0))
  assert.ok(dunk.dunk)
  const before=step(startPlan(5),'fight')
  for(const u of before.fight.units){
    u.mp=u.tempo=100
    u.hp=u.max=5000
    u.range=8
  }
  const score=createLiveScore(before,step(before,'tick'))
  const shots=score.beats[0].actions.filter(a=>a.rise!=null)
  assert.equal(shots.length,15)
  assert.ok(checkCasts(score)>=3,'密集拍应能同时看到多名施法者')
  assert.ok(score.duration<6)
  assert.deepEqual(score.events.map(e=>e.time),score.events.map(e=>e.time).toSorted((a,b)=>a-b))
  for(const a of shots){
    const seconds=a.finish-a.start
    if(a.dunk)assert.ok(Math.abs(seconds-(dunk.finish-dunk.start))<.001)
    else if(a.uid===-99)assert.ok(seconds>.9)
    else assert.ok(seconds>=.58&&seconds<.8)
    assert.ok(a.at.every(t=>t>=a.release&&t<=a.returnAt))
  }
})

test('同拍内的推移、空投和打滑在下一招前落地，可以回拖到移动前的格子',()=>{
  for(const format of [4,6,8]){
    const plan=step(step(startPlan(27,40),'setBoss',7),'format',format)
    for(const score of play(plan)){
      for(const a of score.beats[0].actions){
        if(a.rise==null)continue
        const pos=(t,uid)=>score.at(t).units.get(uid).pos
        if(a.type==='cue'){
          assert.equal(pos(a.impact,-4),47)
          assert.equal(pos(a.start,-4),43)
        }
        if(a.type==='twist'){
          if(format===4){
            assert.equal(pos(a.impact,2),7)
            assert.equal(pos(a.impact,-5),8)
          }
          if(format===6){
            assert.equal(pos(a.impact,4),0)
            assert.equal(pos(a.impact,-1),23)
          }
        }
        assert.equal(pos(a.start,a.uid),a.from,a.fx[0].text)
      }
    }
  }
})

test('同次击退打出装备复活，原格复活后立刻推到真实落点',()=>{
  const {before}=sample(8)
  const foe=uid=>before.fight.units.find(v=>v.uid===uid)
  foe(-1).hp=1
  foe(-1).mods.revive=80
  foe(-3).pos=13
  foe(-4).pos=14
  const after=step(before,'tick')
  const score=createLiveScore(before,after)
  const hit=score.events.find(e=>e.type==='revive')
  assert.equal(score.at(hit.time-.001).units.get(-1).pos,20)
  assert.equal(score.at(hit.time).units.get(-1).hp,hit.n)
  assert.equal(score.at(hit.time).units.get(-1).pos,22)
  assert.equal(score.at(hit.time-.001).units.get(-1).hp,1)
})

test('战斗第一帧即显示羁绊和装备加成后的体力、能量与护盾',()=>{
  const plan=step(startPlan(),'band',0),open=step(plan,'fight')
  const score=createLiveScore(plan,open)
  const units=score.at(0).units
  assert.equal(units.get(10).hp,643)
  for(const v of open.fight.units.filter(u=>!u.summon)){
    const u=units.get(v.uid)
    assert.deepEqual([u.hp,u.mp,u.shield],[v.hp,v.mp,v.shield])
  }
})

function plateMotion(score){
  const {point}=arenaView(T,score)
  const models=new Map()
  for(const u of score.match.frames[0].after.units){
    const model=new T.Group()
    model.userData={id:u.id,side:u.side,baseYaw:u.side?-.2:.2,ball:[-.268,.318,-.026],
      radius:u.summon?.245:.38,height:u.summon?.73:1.14}
    models.set(u.uid,model)
  }
  const motion=createMotion(T,{models,point})
  const draw=t=>motion.update(score.at(t))
  return {point,models,draw}
}

test('后排包邮只移动两名被传送者，受击、孵化和倒地均在本拍结束时复位',()=>{
  for(const [seed,leader,boss,format] of [[27,40,7,4],[0,0,0,0],[2,2,2,2]]){
    const plan=step(step(startPlan(seed,leader),'setBoss',boss),'format',format)
    for(const score of play(plan)){
      const {models,point,draw}=plateMotion(score)
      const twist=score.beats[0].actions.find(a=>a.type==='twist')
      if(twist&&format===4){
        const midpoint=(twist.peak+twist.impact)/2
        draw(midpoint)
        assert.deepEqual(twist.slides.filter(v=>v.air).map(v=>v.uid),[2,-5])
        const actors=score.at(midpoint).casts.filter(a=>a!==twist).flatMap(a=>a.type==='duet'?[a.uid,a.target]:[a.uid])
        const up=[...models].filter(([uid,m])=>m.visible&&m.position.y>1&&!actors.includes(uid)).map(([uid])=>uid)
        assert.deepEqual(up,[2,-5])
        for(const uid of [2,-5])assert.ok(models.get(uid).position.y>1.4)
        assert.ok(models.get(twist.uid).position.y<.1,'主持人不能替占位者起跳')
      }
      draw(score.duration)
      for(const u of score.match.frames[0].after.units){
        const model=models.get(u.uid)
        assert.equal(model.visible,!!u.hp)
        if(u.hp){
          assert.ok(model.position.distanceTo(point(u.pos))<.001)
          assert.equal(model.scale.x,1)
        }
      }
    }
  }
})

test('六种单机模式整局落盘后，从序列化的相邻步骤重建每个动作、命中时刻与拍末局面',()=>{
  function describe(score){
    const end=score.at(score.duration)
    return [score.duration,end.ended,end.alive,end.match.result?.won,
      score.beats[0].actions.map(a=>[a.kind,a.uid,a.target,a.start,a.impact,a.finish]),
      score.events.map(e=>[e.type,e.source,e.target,e.time,e.from,e.to,e.n,e.pushedTo])]
  }
  for(const [mode,id] of [['tour',0],['rush',7],['daily',36],['endless',40],['studio',41],['brawl',1]]){
    const startState=start('recording-'+mode,905,mode)
    let prev=step(startState,'pick',id)
    const log=[record(null,startState,'start'),record(startState,prev,'pick',id)]
    const takes=new Map()
    for(const {state,action,input} of pilot(prev)){
      log.push(record(prev,state,action,input))
      if(['fight','tick','cue'].includes(action)){
        const score=createLiveScore(prev,state)
        assert.ok(score.duration>0)
        takes.set(state.seq,describe(score))
      }
      prev=state
    }
    const frames=history(JSON.parse(JSON.stringify(log)),log.length-1)
    assert.equal(frames.at(-1).phase,'end')
    for(const [i,expected] of takes){
      const score=createLiveScore(frames[i-1],frames[i])
      assert.deepEqual(describe(score),expected)
      assert.deepEqual([...score.at(score.duration).units.values()],frames[i].fight.units)
    }
  }
})
