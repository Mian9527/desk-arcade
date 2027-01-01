import test from 'node:test'
import {overlay} from './overlay.mjs'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {createEffects} from '../showcase3d/arena/effects.mjs'
import {arenaView} from '../showcase3d/arena/scene.mjs'
import {createScore} from '../showcase3d/arena/score.mjs'
import {createLiveScore} from '../live/score.mjs'
import {sample} from '../showcase.mjs'

function stage(t){
  const scene=new T.Scene(),models=new Map()
  const arena={...arenaView(T),scene,models}
  arena.resize(1340,830)
  const effects=createEffects(T,arena)
  t.after(()=>effects.dispose())
  const traces=scene.getObjectByName('fight-traces')
  function draw(ctx){
    // 正式战斗由各自武器负责普攻出手，场地只接收命中事件。
    effects.update({...ctx,actions:ctx.actions.filter(a=>a.type!=='attack')})
    const {attributes,index,drawRange}=traces.geometry
    return Array.from({length:drawRange.count},(_,k)=>{
      const i=index.getX(k)
      const p=new T.Vector3().fromBufferAttribute(attributes.position,i)
      const opacity=attributes.color.getW(i)
      const color=new T.Color().fromBufferAttribute(attributes.color,i).getHex()
      return {p,opacity,color}
    })
  }
  return {arena,draw}
}

function strike(type,from=26,to=29){
  const unit=(uid,pos,side)=>({uid,id:0,pos,side,hp:120,mp:0,damage:0,taken:0,range:3,mods:{}})
  const a=unit(1,from,0),b=unit(2,to,1)
  const n=type==='miss'||type==='block'?0:type==='crit'?40:20
  const fx=[{type:type==='block'?'hit':type,text:type==='block'?'挡':'',source:1,target:2,from,to,n}]
  const actions=[{type:'attack',uid:1,target:2,from,to,fx}]
  const before={units:[a,b]},after={units:[a,{...b,hp:b.hp-n}]}
  const score=createScore({live:true,frames:[{beat:1,actions,before,after}]})
  const hit=score.beats[0].actions[0].impact
  return (age,quiet=false)=>score.at(hit+age,quiet)
}

test('普通、暴击、格挡、闪避各有轮廓，命中前不泄露，极简和收势不留残影',t=>{
  const {arena,draw}=stage(t)
  const shapes=new Set(),palettes=new Set()
  for(const kind of ['hit','crit','block','miss']){
    const at=strike(kind)
    assert.equal(draw(at(-.001)).length,0)
    const marks=draw(at(.031))
    assert.ok(marks.length,kind)
    const points=marks.map(m=>arena.project(m.p))
    const extent=axis=>Math.round(Math.max(...points.map(p=>p[axis]))-Math.min(...points.map(p=>p[axis])))
    shapes.add(extent('x')+'×'+extent('y'))
    palettes.add([...new Set(marks.map(m=>m.color))].sort().join())
    assert.ok(marks.every(({p,opacity})=>p.toArray().every(Number.isFinite)&&opacity>=0&&opacity<=1))
    assert.equal(draw(at(.031,true)).length,0)
    assert.equal(draw(at(.27)).length,0)
    assert.deepEqual(draw(at(.031)),marks)
  }
  assert.equal(shapes.size,4)
  assert.equal(palettes.size,4)
})

test('盾弧迎着来球，击穿的火花顺势飞出，跟随移动中的小个立牌',t=>{
  const {arena,draw}=stage(t)
  const target=new T.Group()
  target.userData.height=.716
  target.position.copy(arena.point(28)).add(new T.Vector3(-.39,.05,.16))
  arena.models.set(2,target)
  const chest=target.position.clone().add(new T.Vector3(0,.31,.11))
  const {x,y}=arena.project(chest)
  const eye=arena.project(target.position.clone().add(new T.Vector3(0,.50,-.10)))
  for(const [from,dir] of [[26,1],[31,-1]]){
    const shield=draw(strike('block',from,28)(.039))
    assert.ok(shield.every(({p})=>(arena.project(p).x-x)*dir<-4))
    const trail=draw(strike('hit',from,28)(.072))
    const marks=trail.map(m=>arena.project(m.p))
    assert.ok(marks.every(p=>p.y>eye.y+3&&Math.hypot(p.x-x,p.y-y)<48))
    const reach=marks.map(p=>dir*(p.x-x))
    assert.ok(Math.max(...reach)>13&&Math.max(...reach)>-Math.min(...reach))
  }
})

function dunk(t){
  const {arena,draw}=stage(t)
  const {before,after}=sample(0,'skill')
  const score=createLiveScore(before,after)
  const action=score.beats[0].actions[0]
  const actor=new T.Group()
  actor.userData={id:0,ball:[-.27,.32,-.02]}
  arena.models.set(action.uid,actor)
  const net=arena.scene.getObjectByName('dunk-net')
  const rim=arena.scene.getObjectByName('dunk-rim')
  const ball=arena.scene.getObjectByName('dunk-ball')
  function land(age){
    draw(score.at(action.impact+age))
    arena.scene.updateMatrixWorld()
  }
  const impact=arena.scene.getObjectByName('court-impact')
  return {net,rim,ball,land,impact}
}

test('暴扣压筐时篮板连接点保持固定，篮沿回弹，倒带能还原同一个受力位置',t=>{
  const {net,rim,land}=dunk(t)
  function pose(age){
    land(age)
    const pivot=net.localToWorld(new T.Vector3(0,0,-.391))
    const lip=rim.localToWorld(new T.Vector3(0,-.307,0))
    return {pivot,lip}
  }
  const atRim=pose(0),low=pose(.058),up=pose(.18)
  assert.ok(low.pivot.distanceTo(atRim.pivot)<.001)
  assert.ok(up.pivot.distanceTo(atRim.pivot)<.001)
  assert.ok(low.lip.y<atRim.lip.y-.075)
  assert.ok(up.lip.y>atRim.lip.y)
  assert.deepEqual(pose(.058),low)
})

test('篮球穿网时绳结和网线避开球面，脱手后复位',t=>{
  const {ball,net,land}=dunk(t)
  land(0)
  const initial=net.instanceMatrix.array.slice()
  const segment=new T.Line3(),center=new T.Vector3(),nearest=new T.Vector3(),m=new T.Matrix4()
  for(let ms=3;ms<=135;ms+=3){
    land(ms/1000)
    ball.getWorldPosition(center)
    for(let i=0;i<net.count;i++){
      net.getMatrixAt(i,m)
      m.premultiply(net.matrixWorld)
      segment.start.set(0,-.5,0).applyMatrix4(m)
      segment.end.set(0,.5,0).applyMatrix4(m)
      segment.closestPointToPoint(center,true,nearest)
      assert.ok(nearest.distanceTo(center)>=ball.scale.x+.003,ms+'ms 第 '+i+' 段网绳穿模')
    }
  }
  land(.21)
  assert.deepEqual(net.instanceMatrix.array,initial)
})

test('扣篮入筐的亮环以运动中的篮圈为中心，压筐时也不飘到棋格中央',t=>{
  const {rim,land,impact}=dunk(t)
  land(-.001)
  assert.equal(impact.visible,false)
  for(const age of [0,.052,.121]){
    land(age)
    const center=rim.getWorldPosition(new T.Vector3())
    const {attributes,index,drawRange}=impact.geometry
    const points=[]
    for(let i=0;i<drawRange.count;i++){
      const v=new T.Vector3().fromBufferAttribute(attributes.position,index.getX(i))
      if(v.y>1)points.push(v)
    }
    // 用最内层亮边估计环心，忽略从环外飞散的不对称火花。
    const radius=Math.min(...points.map(p=>p.distanceTo(center)))
    assert.ok(radius>.27&&radius<.46)
    const ring=new T.Box3().setFromPoints(points.filter(p=>p.distanceTo(center)<radius+.025))
    assert.ok(ring.getSize(new T.Vector3()).x>.54)
    assert.ok(ring.getCenter(new T.Vector3()).distanceTo(center)<.05,age+'s')
  }
})

test('篮球绝招从起跳双色边到弧线拖尾连续过渡，拖尾不跨两格，时钟回退能复原',t=>{
  const {arena,draw}=stage(t)
  const {before,after}=sample(26,'skill')
  const score=createLiveScore(before,after)
  const a=score.beats[0].actions[0]
  const caster=new T.Group()
  caster.userData={height:1.1,id:26}
  caster.position.copy(arena.point(a.from))
  caster.position.y=.78
  arena.models.set(a.uid,caster)
  const coil=arena.scene.getObjectByName('power-lines')
  draw(score.at((a.rise+a.peak)*.5))
  const g=coil.geometry
  const colors=new Set()
  for(let i=0;i<g.drawRange.count;i++){
    const j=g.index.getX(i)
    if(g.attributes.color.getW(j)>.1)colors.add(new T.Color().fromBufferAttribute(g.attributes.color,j).getHex())
  }
  assert.ok(colors.size>=3)
  const time=a.release+.74*(a.impact-a.release)
  // 通用 3D 样板保留网格篮球，正式招式的闪电球由 HUD 绘制。
  const live=overlay(score.at(time),arena)
  assert.ok(live.some(([op,,color])=>op==='stop'&&color==='#42d8ff'))
  assert.ok(live.some(([op,color])=>op==='fillStyle'&&color==='#1b90f6cf'))
  assert.deepEqual(overlay(score.at(time,true),arena),[])
  assert.deepEqual(overlay(score.at(score.duration),arena),[])
  assert.deepEqual(overlay(score.at(time),arena),live)
  const generic=time=>({...score.at(time),match:{...score.match,live:false}})
  const flight=draw(generic(time))
  const balls=arena.scene.getObjectsByProperty('name','assist-ball').filter(b=>b.visible)
  assert.ok(balls.length)
  assert.ok(new Set(flight.map(m=>m.color)).size>=2)
  assert.ok(flight.every(({p})=>balls.some(b=>b.position.distanceTo(p)<1.62)))
  assert.equal(draw(score.at(time,true)).length,0)
  draw(score.at(score.duration))
  assert.deepEqual(draw(generic(time)),flight)
})
