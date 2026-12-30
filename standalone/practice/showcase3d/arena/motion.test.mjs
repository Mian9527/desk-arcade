import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../../release/public/office/three.js'
import {buildMatch} from '../match.mjs'
import {createScore} from './score.mjs'
import {createMotion,dunkRim} from './motion.mjs'

function setup(seed=23){
  const match=buildMatch(seed)
  const score=createScore(match)
  const models=new Map()
  const point=p=>new T.Vector3(p%8-3.5,0,Math.floor(p/8)-2.5)
  for(const {id,uid,side} of match.frames.at(-1).after.units){
    const token=new T.Group()
    token.userData={id,side,baseYaw:side?-.2:.2,ball:[-.268,.318,-.026],
      radius:id===10?.245:.38,height:id===10?.73:1.14}
    models.set(uid,token)
  }
  const arena={models,point}
  const motion=createMotion(T,arena)
  const draw=(t,reduced=false)=>{
    const ctx=score.at(t,reduced)
    motion.update(ctx)
    return ctx
  }
  return {match,score,models,point,arena,motion,draw}
}

test('双队长的六次暴扣都蓄力直跳，向首个目标转正定格，垂直扣中篮框后回原格',()=>{
  const {score,models,point,arena,draw}=setup()
  for(const a of score.beats.flatMap(b=>b.actions).filter(a=>a.dunk)){
    const model=models.get(a.uid)
    const center=()=>model.localToWorld(new T.Vector3(...model.userData.ball))
    const rim=dunkRim(arena,a)
    const from=point(a.from),to=point(a.to)
    assert.ok(Math.abs(rim.x-to.x)<1e-7&&Math.abs(rim.z-to.z)<.15)
    draw(a.rise)
    assert.ok(model.scale.y<.9)
    assert.ok(model.position.distanceTo(from)<1e-6)
    const q=model.quaternion.clone()
    let spin=0,drift=0
    for(let j=1;j<=80;j++){
      draw(a.rise+(a.peak-a.rise)*j/80)
      if(j<30)drift=Math.max(drift,Math.hypot(model.position.x-from.x,model.position.z-from.z))
      spin+=q.angleTo(model.quaternion)
      q.copy(model.quaternion)
    }
    assert.ok(spin<Math.PI/2)
    assert.ok(drift>.095)
    assert.equal(model.scale.y,1)
    const apex=center()
    assert.ok(apex.y-rim.y>.8)
    assert.ok(model.getWorldDirection(new T.Vector3()).z>.99)
    draw(a.release)
    assert.ok(center().distanceTo(apex)<1e-6)
    for(let j=1;j<=8;j++){
      draw(a.release+(a.impact-a.release)*j/8)
      assert.ok(Math.hypot(center().x-rim.x,center().z-rim.z)<1e-6)
      assert.ok(model.position.y>1.15)
    }
    assert.ok(center().distanceTo(rim)<1e-6)
    draw(a.finish)
    assert.ok(model.position.distanceTo(from)<1e-6)
  }
})

test('从完整录像倒拖到相同毫秒可复原所有刚体，减少动态时保留占位与结算',()=>{
  const {score,draw,models,point}=setup()
  function capture(t){
    draw(t)
    return [...models.values()].map(m=>[m.visible,...m.position.toArray(),...m.scale.toArray(),...m.quaternion.toArray()])
  }
  const times=score.beats.flatMap(b=>[b.start,...b.actions.filter(a=>a.peak).flatMap(a=>[a.peak,a.impact]),b.end])
  const poses=times.map(capture)
  for(let j=times.length-1;j>=0;j--){
    const ctx=draw(times[j],true)
    for(const [uid,m] of models){
      const u=ctx.units.get(uid)
      assert.equal(m.visible,!!u&&u.hp>0)
      if(!m.visible)continue
      assert.equal(m.rotation.y,m.userData.baseYaw)
      assert.equal(m.scale.x,1)
      assert.equal(m.position.distanceTo(point(u.pos)),0)
    }
    assert.deepEqual(capture(times[j]),poses[j])
  }
})

test('每秒一百二十帧检查整场，穿越同一斜角的立牌、移位和新增召唤物错开底座',()=>{
  for(const seed of [23,4,5,37]){
    const {score,models,draw}=setup(seed)
    for(let step=0;step<=score.duration*120;step++){
      const ctx=draw(step/120)
      const seen=[]
      for(const [uid,m] of models){
        if(!m.visible)continue
        for(const [id,v] of seen){
          const p=m.position,q=v.position
          if(p.y>=q.y+v.scale.y*v.userData.height||q.y>=p.y+m.scale.y*m.userData.height)continue
          const gap=m.scale.x*m.userData.radius+v.scale.x*v.userData.radius
          const separation=Math.hypot(p.x-q.x,p.z-q.z)
          if(separation<gap-.002)assert.fail(`种子 ${seed} 第${ctx.beat}拍 ${ctx.time}s，${id} / ${uid} 间距 ${separation}，要求 ${gap}`)
        }
        seen.push([uid,m])
      }
    }
  }
})

test('推进有中间帧，普攻会前压，击退沿事发格后退，退场收缩且不会在后续再次滑动',()=>{
  const {score,models,point,draw}=setup()
  for(const a of score.beats.flatMap(b=>b.actions)){
    const m=models.get(a.uid),from=point(a.from),to=point(a.to)
    if(a.type==='advance'&&a.to!==a.from){
      draw((a.start+a.impact)/2)
      assert.ok(m.position.distanceTo(from)>.2&&m.position.distanceTo(to)>.2)
      draw(a.finish)
      // 同拍其他人仍在穿越斜角，允许不足十分之一格的短暂侧让，拍末再核对准确格心。
      assert.ok(Math.hypot(m.position.x-to.x,m.position.z-to.z)<.08)
      assert.ok(m.position.y<.04)
      const end=score.beats[a.beat-1].end
      const atRest=draw(end).units.get(a.uid)
      if(atRest.hp>0)assert.ok(m.position.distanceTo(point(atRest.pos))<1e-6)
    }
    if(a.type==='attack'){
      draw(a.release)
      assert.ok(m.visible)
      assert.ok(m.position.distanceTo(from)>.01)
    }
  }
  const hit=score.events.find(e=>e.type==='steam'&&e.target===15)
  draw(hit.time+.145)
  assert.ok(models.get(15).position.x<point(35).x-.5)
  for(const e of score.events.filter(e=>e.type==='out')){
    const m=models.get(e.target)
    draw(e.time+.06)
    assert.ok(m.visible&&m.scale.x>0&&m.scale.x<1)
    assert.ok(m.position.distanceTo(point(e.to))<.15)
    draw(e.time+.22)
    assert.equal(m.visible,false)
    draw(score.duration)
    assert.equal(m.visible,false)
  }
})

test('普通施法和合拍搭档转正后再放招，影流喵按两次斩击的位置依次落点',()=>{
  const {score,models,point,draw}=setup()
  for(const a of score.beats.flatMap(b=>b.actions).filter(a=>a.kind==='cast'||a.kind==='duet')){
    for(const uid of a.kind==='duet'?[a.uid,a.target]:[a.uid]){
      const model=models.get(uid)
      draw(a.rise)
      const previous=model.quaternion.clone()
      let spin=0
      for(let j=1;j<=50;j++){
        draw(a.rise+(a.peak-a.rise)*j/50)
        spin+=model.quaternion.angleTo(previous)
        previous.copy(model.quaternion)
      }
      assert.ok(spin<Math.PI/2)
      assert.ok(model.position.y>1)
      const apex=model.position.clone()
      draw(a.release)
      assert.ok(model.position.distanceTo(apex)<.001)
    }
    for(const [j,e] of a.fx.entries())if(e.type==='slash'){
      draw(a.at[j])
      const {x,z}=models.get(a.uid).position
      assert.ok(Math.hypot(x-point(e.from).x,z-point(e.from).z)<.01)
    }
  }
})
