import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {start,step} from '../rules.mjs'
import {sample} from '../showcase.mjs'
import {leaders,heroes} from '../roster.mjs'
import {duets} from '../duets.mjs'
import {bosses,twists} from '../rivals.mjs'
import {createLiveHUD} from '../live/hud.mjs'
import {createLiveScore} from '../live/score.mjs'
import {createScore} from '../showcase3d/arena/score.mjs'
import {arenaView} from '../showcase3d/arena/scene.mjs'
import {createMotion} from '../showcase3d/arena/motion.mjs'
import {overlay} from './overlay.mjs'
import {createEffects} from '../showcase3d/arena/effects.mjs'

function court(score){
  const arena={...arenaView(T,score),scene:new T.Scene(),models:new Map()}
  arena.resize(1010,664)
  for(const {uid,id,side} of score.match.frames[0].after.units){
    const model=new T.Group()
    model.userData={id,side,baseYaw:side?-.2:.2,height:id===10?.716:1.11,
      radius:id===10?.245:.38,ball:[-.268,.318,-.026]}
    const art={naturalWidth:640,naturalHeight:848}
    if(id===41)model.userData.pearHand={side:side?-1:1,art:{fists:[art,art]}}
    if(id===25)model.userData.boxingArt={gloves:[art,art]}
    if(score.beats[0].actions.some(a=>a.mechFusion&&[a.uid,a.target].includes(uid)))
      Object.assign(model.userData,{combined:true,rewindPrint:art})
    arena.models.set(uid,model)
    arena.scene.add(model)
  }
  const motion=createMotion(T,arena),fx=createEffects(T,arena)
  const root=arena.scene.getObjectByName('arena-effects')
  const draw=(t,reduced=false)=>{
    const ctx=score.at(t,reduced)
    motion.update(ctx)
    arena.scene.updateMatrixWorld()
    fx.update(ctx)
    root.updateMatrixWorld()
    return ctx
  }
  return {draw,root,arena,fx,action:score.beats[0].actions.find(a=>a.fx.length)}
}

function twist(id){
  const plan=step(start('effects',23,'studio'),'pick',0)
  let s=step(step(plan,'format',id),'fight')
  while(s.fight.beat<4)s=step(s,'tick')
  return createLiveScore(s,step(s,'tick'))
}

function positions(mesh){
  const points=[]
  const {drawRange,index,attributes}=mesh.geometry
  for(let i=0;i<drawRange.count;i++)points.push(new T.Vector3().fromBufferAttribute(attributes.position,index.getX(i)))
  return points
}

test('临时赛制只预告真实落点，主持人不会替一号队员放招',()=>{
  // 只取主持人的真实动作，避免并行绝招的蓄力线和落点环混入赛制断言。
  const {match}=twist(4),frame=match.frames[0]
  const isolated={...match,frames:[{...frame,actions:frame.actions.filter(a=>a.type==='twist')}]}
  const {draw,root,arena,action:a}=court({...createScore(isolated),match:isolated})
  assert.equal(a.type,'twist')
  const ends=a.slides.map(s=>arena.point(s.to))
  assert.equal(ends.length,2)
  for(const reduced of [false,true]){
    draw((a.rise+a.peak)/2,reduced)
    assert.equal(root.getObjectByName('power-lines').visible,false)
    const rings=positions(root.getObjectByName('target-rings'))
    for(const p of ends)assert.ok(rings.some(q=>q.distanceTo(p)<.5))
    assert.ok(rings.every(q=>ends.some(p=>q.distanceTo(p)<.5)))
  }
})

function trial(id,kind='skill',pair=null){
  const {before,after}=sample(id,kind,pair)
  return createLiveScore(before,after)
}

function colors(mesh){
  const result=new Set()
  const {drawRange,index,attributes}=mesh.geometry
  const color=new T.Color()
  for(let i=0;i<drawRange.count;i++){
    const j=index.getX(i)
    if(attributes.color.getW(j)>.1)result.add(color.fromBufferAttribute(attributes.color,j).getHex())
  }
  return result
}

test('声波、喊话、西瓜、时钟在抬手后才飞出，能从颜色和轮廓区分，暂停和倒带可复现',()=>{
  const palettes=new Set(),shapes=new Set()
  for(const id of [2,4,6,13]){
    const {action:a,root,draw,arena}=court(trial(id))
    const traces=root.getObjectByName('fight-traces')
    draw(a.release-.002)
    assert.equal(traces.visible,false)
    const time=(a.release+a.impact)/2
    if(id===13){
      const letter=t=>overlay(draw(t),arena)
      const shot=letter(time)
      assert.ok(shot.some(op=>op[1]==='#ffb819'))
      assert.ok(!letter(a.start+.01).some(op=>op[1]==='#ffb819'))
      assert.deepEqual(overlay(draw(time,true),arena),[])
      assert.deepEqual(letter(a.finish),[])
      assert.deepEqual(letter(time),shot)
      palettes.add(shot.filter(([k])=>k==='strokeStyle').map(op=>op[1]).join())
      shapes.add(shot.length)
      continue
    }
    draw(time)
    assert.ok(traces.visible,a.fx[0].text)
    const pts=positions(traces)
    assert.ok(pts.every(p=>p.toArray().every(Number.isFinite)))
    palettes.add([...colors(traces)].sort().join())
    shapes.add(pts.length)
    draw(time,true)
    assert.equal(traces.visible,false)
    draw(a.finish)
    draw(time)
    assert.deepEqual(positions(traces),pts)
  }
  assert.equal(palettes.size,4)
  assert.equal(shapes.size,4)
})

test('瓜保熟的瓜从双手离开后留下弧形轨迹，命中清除，倒放还原',()=>{
  const score=trial(6),{action:a,root,draw}=court(score)
  const traces=root.getObjectByName('fight-traces')
  draw(a.release-.001)
  assert.equal(traces.visible,false)
  const t=(a.release+a.impact)/2
  draw(t)
  const pts=positions(traces)
  assert.ok(traces.visible&&pts.length>8)
  assert.ok(colors(traces).has(0x83df36))
  assert.ok(pts.every(p=>p.toArray().every(Number.isFinite)))
  draw(t,true)
  assert.equal(traces.visible,false)
  // 命中后仍有瓜籽和退场特效，只检查整瓜的绿线是否已清除。
  for(const at of [a.impact,a.finish]){
    draw(at)
    assert.ok(!colors(traces).has(0x83df36))
  }
  draw(score.duration)
  assert.equal(traces.visible,false)
  draw(t)
  assert.deepEqual(positions(traces),pts)
})

test('瓜籽从击碎的西瓜向邻格散出，丰收的玉米雨落地后才强化小鸡',()=>{
  for(const [id,kind] of [[6,'skill'],[36,'cue']]){
    const {action:a,root,arena,draw}=court(trial(id,kind))
    const fruit=a.fx.find(e=>e.type==='melon')
    const seeds=a.fx.filter(e=>e.type==='seed')
    const begin=fruit?a.impact:a.release
    const end=a.at[a.fx.indexOf(seeds[0])]
    const particles=root.getObjectByName('impact-props')
    draw(begin-.002)
    assert.equal(particles.count,0)
    if(a.harvest){
      const frame=t=>overlay(draw(t),arena)
      const flames=t=>frame(t).filter(([,v])=>v==='#ffec69e0').length
      assert.ok(frame(a.start+.45*(a.finish-a.start)).some(([,v])=>v==='#ffd24f99'))
      assert.equal(flames(end-.002),0)
      assert.ok(seeds.length>0)
      assert.equal(flames(end+.04),seeds.length*6)
      assert.equal(flames(a.finish),0)
      assert.equal(flames(end-.002),0)
      continue
    }
    draw(begin+.08*(end-begin))
    assert.equal(particles.count,seeds.length)
    const location=new T.Matrix4()
    for(let i=0;i<particles.count;i++){
      particles.getMatrixAt(i,location)
      const p=new T.Vector3().setFromMatrixPosition(location)
      const origin=arena.point(fruit?.to??a.from)
      assert.ok(Math.hypot(p.x-origin.x,p.z-origin.z)<.37)
    }
    draw(a.finish)
    assert.equal(particles.count,0)
  }
})

test('治疗、复活、眩晕、护盾、充能、加速依次落在正确的队员身侧，没有提前生效或遗留到终帧',()=>{
  const palettes=new Set()
  for(const [id,kind] of [[7,'skill'],[22,'skill'],[4,'cue'],[3,'cue'],[2,'cue'],[41,'cue']]){
    const score=trial(id,kind)
    const {action:a,root,arena,draw}=court(score)
    const traces=root.getObjectByName('fight-traces')
    draw(a.impact-.003)
    assert.equal(traces.visible,false)
    if(id===22||a.pearCheer){
      const time=a.impact+.04
      const ctx=draw(time),ops=overlay(ctx,arena)
      const transform=ops.find(([k])=>k==='transform')
      for(const e of a.fx.slice(1)){
        const p=arena.project(arena.point(e.to))
        assert.ok(ops.some(([k,x,y])=>{
          if(k!=='translate')return false
          if(id===22){x=x*transform[1]+transform[5];y=y*transform[4]+transform[6]}
          return Math.hypot(x-p.x,y-p.y)<45
        }),a.fx[0].text+' '+e.to)
      }
      palettes.add(ops.filter(([k])=>k==='fillStyle').map(op=>op[1]).join())
      assert.deepEqual(overlay(draw(time,true),arena),[])
      assert.deepEqual(overlay(draw(score.duration),arena),[])
      continue
    }
    draw(a.impact+.04)
    assert.ok(traces.visible,a.fx[0].text)
    const pts=positions(traces)
    for(const e of a.fx.slice(1)){
      const p=arena.point(e.to)
      assert.ok(pts.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<.52),e.type+' '+e.to)
    }
    palettes.add([...colors(traces)].sort().join())
    draw(a.impact+.04,true)
    assert.equal(traces.visible,false)
    draw(score.duration)
    assert.equal(traces.visible,false)
  }
  assert.equal(palettes.size,6)
})

test('援助只标出施法者与受益队员，不能把用于寻路的对手提示成治疗目标',()=>{
  for(const id of [7,9,12,14,22]){
    const {action:a,arena,draw,root}=court(trial(id))
    draw(a.rise)
    const marks=positions(root.getObjectByName('target-rings'))
    const recipients=[arena.point(a.from),...a.fx.slice(1).map(e=>arena.point(e.to))]
    assert.ok(marks.every(p=>recipients.some(q=>p.distanceTo(q)<.5)),a.fx[0].text)
    assert.ok(recipients.every(p=>marks.some(q=>p.distanceTo(q)<.5)))
  }
})

// 连啄的角色和命中飞羽均绘制在 HUD，场景不重复生成投射物。
function peckFeedback(arena,a,ctx,tier=2){
  const image={naturalWidth:640,naturalHeight:848}
  Object.assign(arena.models.get(a.uid).userData,{rewindPrint:image,printTier:tier})
  let printed=false,feathers=0
  const c=new Proxy({
    globalAlpha:1,
    drawImage(source){if(source===image)printed=true},
    fill(){if(this.fillStyle==='#fffefa')feathers++}
  },{get:(obj,key)=>obj[key]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const native=globalThis.Path2D
  try{
    globalThis.Path2D??=class{rect(){}addPath(){}}
    hud.update(ctx,{width:1010,height:664})
    return printed&&feathers>=3
  }finally{
    if(!native)delete globalThis.Path2D
    hud.dispose()
  }
}

test('禁区拧人二星和三星在实际啄击时绘制角色和飞羽，回拖后消失',()=>{
  const {draw,arena,action:a,fx}=court(trial(11))
  const hit=a.at[a.pecks[0].i]
  for(const tier of [2,3]){
    assert.ok(peckFeedback(arena,a,draw(hit+.056),tier))
    assert.equal(peckFeedback(arena,a,draw(hit-.05),tier),false)
  }
  fx.dispose()
})

function verify(score,a){
  const {draw,root,fx,arena}=court(score)
  let seen=false
  const name=a.fx[0].text
  for(const t of [a.peak,(a.release+a.impact)/2,a.impact,a.impact+.056,a.at.at(-1)+.01]){
    const ctx=draw(t)
    if(a.pecks?.length&&peckFeedback(arena,a,ctx))seen=true
    root.traverseVisible(m=>{
      if(!m.isMesh)return
      if(m.name==='fight-traces'||m.name==='dunk-ball')seen=true
      assert.ok(m.matrixWorld.elements.every(Number.isFinite),name)
      const g=m.geometry
      if(g.drawRange.count===Infinity)return
      assert.ok(g.drawRange.count<g.index.count)
      const end=g.index.getX(g.drawRange.count-1)
      for(const attr of [g.attributes.position,g.attributes.color]){
        for(let j=0;j<(end+1)*attr.itemSize;j++)assert.ok(Number.isFinite(attr.array[j]),name)
      }
    })
  }
  if(a.type!=='twist'&&a.fx.length>1){
    if(!seen)for(const at of [a.peak,(a.release+a.impact)/2,a.impact,...a.at.slice(1)]){
      const ops=overlay(draw(at),arena)
      if(!ops.some(([k])=>['drawImage','stroke','fill','fillRect'].includes(k)))continue
      assert.deepEqual(overlay(draw(at,true),arena),[])
      assert.deepEqual(overlay(draw(at),arena),ops,name+' 回拖时画布一致')
      seen=true
      break
    }
    assert.ok(seen,name+' 应显示飞行或命中反馈')
  }
  draw((a.rise+a.peak)/2,true)
  root.traverseVisible(m=>{if(m.isMesh)assert.equal(m.name,'target-rings')})
  draw(score.duration)
  root.traverseVisible(m=>assert.ok(!m.isMesh,name+' 已结束'))
  fx.dispose()
}

test('全员试招、救场与合拍可以倒带切极简，终帧不留下光带、分身或投射物',()=>{
  const lineup=[...heroes.map(h=>[h.id]),...leaders.map(id=>[id,'cue']),...duets.map(d=>[d.a,'duet',d.id])]
  for(const args of lineup){
    const s=trial(...args)
    verify(s,s.beats[0].actions.find(a=>a.fx.length))
  }
})

test('所有陪练首领和临时赛制在真实八人场可定位，涂层不溢出',()=>{
  const cast=new Set(),formats=new Set()
  for(const boss of bosses){
    const plan=step(start('effects',23,'studio'),'pick',0)
    const id=boss.id%twists.length
    let s=step(step(step(plan,'setBoss',boss.id),'format',id),'fight')
    while(s.phase==='battle'&&(!cast.has(boss.id)||!formats.has(id))){
      const next=step(s,'tick'),clip=createLiveScore(s,next)
      for(const a of clip.beats[0].actions){
        if(a.type==='twist')formats.add(id)
        else if(a.type==='cast'&&a.id===boss.face)cast.add(boss.id)
        else continue
        verify(clip,a)
      }
      s=next
    }
  }
  assert.equal(cast.size,bosses.length)
  assert.equal(formats.size,twists.length)
})

test('温泉蛋从两位搭档试招均可倒带，极简及终帧不残留投射物',()=>{
  for(const id of [14,31]){
    const score=trial(id,'duet',16)
    verify(score,score.beats[0].actions.find(a=>a.eggSpa))
  }
})
