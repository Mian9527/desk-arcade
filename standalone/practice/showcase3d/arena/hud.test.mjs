import test from 'node:test'
import assert from 'node:assert/strict'
import {buildMatch} from '../match.mjs'
import {createScore} from './score.mjs'
import {callout,createHUD,markers,feedback} from './hud.mjs'
import * as THREE from '../../../../release/public/office/three.js'
import {arenaView} from './scene.mjs'
import {createMotion,dunkRim} from './motion.mjs'

const match=buildMatch(23),score=createScore(match)

test('起旋时预告施法阵营与第一受击者，区分二人合拍、暴扣和后援',()=>{
  assert.deepEqual(callout(score.at(6.7)),{
    side:0,source:'中分篮球手 × 鸡皇',skill:'球里怎么有鸡',target:'奥梨给',victim:-8
  })
  assert.deepEqual(callout(score.at(26.08)),{
    side:0,source:'中分篮球手',skill:'蓄力爆扣',target:'马抱锅',victim:-3
  })
  assert.equal(callout(score.at(14.8)).side,1)
  assert.equal(callout(score.at(28.3)).target,'召唤蛋壳仔')
  assert.equal(callout(score.at(0)),null)
  assert.equal(callout(score.at(score.duration)),null)
})

function drawing(){
  const labels=[]
  const context=new Proxy({
    fillText:text=>labels.push(String(text)),
    createLinearGradient:()=>({addColorStop(){}})
  },{get:(obj,key)=>obj[key]??(()=>{})})
  const canvas={clientWidth:1920,clientHeight:1080,getContext:()=>context}
  const arena={models:new Map(),point:()=>({clone:()=>({})}),project:()=>({x:850,y:300})}
  const hud=createHUD({canvas,arena,match,score})
  return t=>{
    labels.length=0
    hud.update(score.at(t))
    return labels.slice()
  }
}

test('开场只显示双方主力人数，胜负须到录像结束才出现，回拖立即清除',()=>{
  const draw=drawing()
  assert.equal(draw(0).filter(x=>x==='8').length,2)
  assert.equal(draw(0).filter(x=>x==='主力').length,2)
  const cast=draw(26.852)
  assert.ok(cast.includes('蓄力爆扣'))
  assert.ok(!draw(score.duration-.01).join('').includes('胜出'))
  const ending=draw(score.duration)
  assert.ok(ending.includes('中分队胜出'))
  assert.ok(ending.includes('1')&&ending.includes('0'))
  assert.deepEqual(draw(26.852),cast)
})

function positionAt(){
  const arena=arenaView(THREE,score)
  arena.resize(1920,1080)
  const models=arena.models=new Map()
  for(const {uid,id,side} of match.frames.at(-1).after.units){
    const m=new THREE.Group()
    m.userData={id,side,baseYaw:side?-.2:.2,height:id===10?.716:1.11,
      radius:id===10?.245:.38,ball:[-.268,.318,-.026]}
    models.set(uid,m)
  }
  const motion=createMotion(THREE,arena)
  return time=>{
    const ctx=score.at(time)
    motion.update(ctx)
    arena.frame(models,ctx)
    return {ctx,view:arena,marks:markers(ctx,arena,1920,1080)}
  }
}

test('主力开局各有满血条，援军不会重复计入，末拍胜方剩 56 体力，回看能还原',()=>{
  const seek=positionAt(),open=seek(0).marks
  assert.equal(open.length,16)
  assert.ok(open.every(m=>m.hp===1))
  const final=seek(score.duration).marks
  assert.equal(final.length,1)
  assert.equal(final[0].hp,56/348)
  assert.deepEqual(seek(0).marks,open)
})

test('全场六次暴扣时，所有血条均避开篮圈范围，倒拖到同一帧状态相同',()=>{
  const seek=positionAt()
  for(const t of [15.938,27.232,43.208,47.288,63.81,72.659]){
    const {marks,ctx,view}=seek(t)
    const rim=view.project(dunkRim(view,ctx.focus))
    for(const m of marks){
      if(m.bar)assert.ok(Math.abs(m.x-rim.x)>90||Math.abs(m.y-rim.y)>55)
      assert.ok(m.y>110)
    }
    seek(0)
    assert.deepEqual(seek(t).marks,marks)
  }
})

test('命中前不预扣血，连击对同一个目标合并，护盾吸收只报挡，遮挡位置不刷屏',()=>{
  const seek=positionAt()
  const pop=t=>{
    const {ctx,view,marks}=seek(t)
    return feedback(ctx,view,1920,1080,marks)
  }
  assert.equal(pop(27.231).length,0)
  const hit=pop(27.232)
  assert.equal(hit[0].text,'−78')
  assert.equal(hit[0].target,-3)
  assert.ok(pop(23.64).some(p=>p.text==='挡'))
  assert.ok(pop(25.13).some(p=>p.target===-8&&p.text==='−170'))
  for(let t=0;t<score.duration;t+=.05){
    const {view,ctx,marks}=seek(t)
    const numbers=feedback(ctx,view,1920,1080,marks)
    for(const n of numbers)for(const u of ctx.units.values()){
      const m=view.models.get(u.uid)
      if(!u.summon||!u.hp||!m.visible)continue
      const p=m.position.clone()
      p.y+=m.userData.height*.72*m.scale.y
      p.z-=m.userData.height*.13*m.scale.y
      const face=view.project(p)
      assert.ok(Math.abs(face.x-n.x)>64||Math.abs(face.y-n.y)>37,'遮挡召唤物 '+t)
    }
    assert.ok(numbers.length<=2)
    assert.equal(new Set(numbers.map(n=>n.target)).size,numbers.length)
    assert.ok(numbers.every(n=>n.y>=125&&n.y<965))
  }
})
