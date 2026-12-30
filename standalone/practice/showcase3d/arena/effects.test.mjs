import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../../release/public/office/three.js'
import {buildMatch} from '../match.mjs'
import {createScore} from './score.mjs'
import {createMotion,dunkRim} from './motion.mjs'
import {deploy} from './pieces.mjs'
import {arenaView} from './scene.mjs'
import {createEffects} from './effects.mjs'

function exercise(){
  const match=buildMatch(23),score=createScore(match)
  const ink={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}
  const models=deploy(T,match,new Map(match.frames.at(-1).after.units.map(u=>[u.id,ink])))
  const scene=new T.Scene()
  scene.add(...models.values())
  const arena={...arenaView(T,score),models,scene}
  arena.resize(1920,1080)
  const motion=createMotion(T,arena),fx=createEffects(T,arena)
  const draw=(seconds,reduced=false)=>{
    const ctx=score.at(seconds,reduced)
    motion.update(ctx)
    scene.updateMatrixWorld()
    fx.update(ctx)
    scene.updateMatrixWorld()
    return ctx
  }
  const actions=score.beats.flatMap(b=>b.actions)
  const seen=name=>{
    let found
    scene.traverseVisible(m=>{if(m.name===name)found=m})
    return found
  }
  return {draw,actions,arena,seen,score,fx}
}

test('双方六次暴扣跟随手中篮球旋升，穿框后篮球向下脱手，篮网受力回弹',()=>{
  const {draw,actions,arena,seen}=exercise()
  const dunks=actions.filter(a=>a.dunk)
  assert.equal(dunks.length,6)
  for(const a of dunks){
    const actor=arena.models.get(a.uid)
    const rim=dunkRim(arena,a)
    for(const t of [a.rise,(a.rise+a.peak)/2,a.peak,a.release,a.impact]){
      draw(t)
      const hand=actor.localToWorld(new T.Vector3(...actor.userData.ball))
      const ball=seen('dunk-ball')
      assert.ok(ball&&ball.getWorldPosition(new T.Vector3()).distanceTo(hand)<.001)
    }
    const ring=seen('dunk-rim'),net=seen('dunk-net')
    const position=m=>m.getWorldPosition(new T.Vector3())
    assert.ok(position(ring).distanceTo(rim)<.001)
    assert.ok(position(seen('dunk-ball')).distanceTo(rim)<.001)
    const drop=net.scale.y
    draw(a.impact+.065)
    assert.ok(position(ring).y<rim.y-.04)
    assert.ok(net.scale.y>drop)
    assert.ok(position(seen('dunk-ball')).y<position(ring).y-.19)
    draw(a.impact+.24)
    assert.ok(position(ring).y>rim.y-.03)
    draw(a.finish)
    assert.equal(seen('dunk-rim'),undefined)
    assert.equal(seen('dunk-ball'),undefined)
  }
})

test('蓄力起跳留有速度线，出手前不放冲击波，次级命中只投影冲击并可倒带',()=>{
  const {draw,actions,seen,score}=exercise()
  const dunk=actions.find(a=>a.dunk&&!a.side)
  const sync=(t,layer)=>{
    draw(t)
    const m=seen(layer)
    assert.ok(m&&m.geometry.drawRange.count>0)
    const last=m.geometry.index.array[m.geometry.drawRange.count-1]
    return Array.from(m.geometry.attributes.position.array.slice(0,(last+1)*3))
  }
  const before=sync((dunk.rise+dunk.peak)/2,'power-lines')
  assert.equal(seen('court-impact'),undefined)
  draw(dunk.peak)
  assert.ok(seen('ball-aura'))
  const wave=sync(dunk.at.at(-1)+.015,'court-impact')
  assert.equal(seen('dunk-ball'),undefined)
  draw(score.duration)
  assert.equal(seen('court-impact'),undefined)
  assert.deepEqual(sync((dunk.rise+dunk.peak)/2,'power-lines'),before)
  assert.deepEqual(sync(dunk.at.at(-1)+.015,'court-impact'),wave)
  draw(dunk.peak,true)
  assert.equal(seen('dunk-ball'),undefined)
  assert.equal(seen('power-lines'),undefined)
  assert.ok(seen('target-rings'))
})

test('普攻、合拍和其余七名队员都有出手轨迹，鸡蛋和篮球分开落位',()=>{
  const {draw,actions,seen}=exercise()
  const types=new Set()
  for(const a of actions){
    if(a.dunk||!['attack','cast','duet'].includes(a.type))continue
    draw((a.release+a.impact)*.5)
    assert.ok(seen('fight-traces'),a.type+' '+a.id+' @ '+a.release)
    if(a.type!=='attack')types.add(a.id)
    if(a.type==='duet'&&a.id===0)assert.ok(seen('assist-ball'))
    if(a.type==='cast'&&a.id===1)assert.ok(seen('egg-flight'))
  }
  assert.deepEqual([...types].sort((a,b)=>a-b),[0,1,3,37,38,39,40,41])
})

test('首记蓝队暴扣定格和穿框时网线投影止于受击者眼线之上',()=>{
  const {draw,actions,seen,arena}=exercise()
  const a=actions.find(action=>action.dunk&&!action.side)
  for(const t of [a.peak,a.impact]){
    const ctx=draw(t)
    arena.frame(arena.models,ctx)
    const net=seen('dunk-net'),m=new T.Matrix4(),p=new T.Vector3()
    const eye=arena.models.get(a.target).localToWorld(new T.Vector3(0,.765,-.116))
    const y=arena.project(eye).y
    let bottom=0
    for(let i=0;i<net.count;i++){
      net.getMatrixAt(i,m)
      for(const end of [-.5,.5]){
        p.set(0,end,0).applyMatrix4(m).applyMatrix4(net.matrixWorld)
        bottom=Math.max(bottom,arena.project(p).y)
      }
    }
    assert.ok(bottom<y-9,'网底 '+bottom+'，眼线 '+y)
  }
})

test('逐帧使用同一批几何和材质，切回开场或结算无残留，释放后保留原棋子',()=>{
  const {draw,arena,score,fx}=exercise()
  const root=arena.scene.getObjectByName('arena-effects')
  const owned=new Set()
  root.traverse(m=>{
    if(m.isMesh){
      owned.add(m.geometry)
      owned.add(m.material)
    }
  })
  for(let n=0;n<score.duration*30;n++){
    draw(n/30)
    root.traverseVisible(m=>{
      if(!m.isMesh)return
      assert.ok(owned.has(m.geometry)&&owned.has(m.material))
      assert.ok(m.matrixWorld.elements.every(Number.isFinite))
      if(m.isInstancedMesh)assert.ok(m.count<=m.instanceMatrix.count)
      if(m.geometry.index)assert.ok(m.geometry.drawRange.count===Infinity||
        m.geometry.drawRange.count<=m.geometry.index.count)
    })
  }
  for(const t of [score.duration,0]){
    draw(t)
    root.traverseVisible(m=>assert.ok(!m.isMesh))
  }
  fx.dispose()
  assert.equal(root.parent,null)
  assert.equal(arena.scene.children.length,arena.models.size)
})
