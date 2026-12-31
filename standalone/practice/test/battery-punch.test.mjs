import test from 'node:test'
import assert from 'node:assert/strict'
import {gesture,accent} from '../attack-art.mjs'
import {weapons} from '../weapons.mjs'
import {attackPreview} from '../attack-preview.mjs'
import {step} from '../rules.mjs'
import * as T from '../../../release/public/office/three.js'
import {createLiveScore} from '../live/score.mjs'
import {createStage} from '../live/stage.mjs'

test('拳端放电只命中一次，转肩和收势时底座固定且回拖一致',async t=>{
  class Display{setSize(){} setPixelRatio(){} render(){} dispose(){}}
  const ink={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(960,620)
  const {before,after}=attackPreview(38),score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.type==='attack')
  assert.equal(a.fx.length,1)
  const model=arena.models.get(a.uid),base=model.getObjectByName('court-base')
  function draw(q){
    const state=score.at(a.start+(a.impact-a.start)*q)
    arena.draw(state,{})
    base.updateWorldMatrix(true,false)
    return {matrix:base.matrixWorld.toArray(),turn:model.rotation.y,hp:state.units.get(a.target).hp}
  }
  const start=draw(0),load=draw(.32),fire=draw(.85),hit=draw(1.15),end=draw(1.54)
  for(const f of [load,fire,hit,end])assert.ok(f.matrix.every((x,i)=>Math.abs(x-start.matrix[i])<1e-6))
  assert.notEqual(load.turn,fire.turn)
  assert.equal(fire.hp,start.hp)
  assert.equal(hit.hp,start.hp-a.fx[0].n)
  assert.equal(end.hp,hit.hp)
  assert.deepEqual(draw(.85),fire)
})

test('电瓶侠拳端放电先收拳，放电时保持前倾，收势归位，整拍可还原',()=>{
  const {before,after}=attackPreview(38)
  assert.deepEqual(after,step(before,'tick'))
  assert.equal(after.fight.turns.filter(t=>t[1]==='attack').length,1)
  assert.ok(gesture('battery',.32,0)[0]<0)
  assert.ok(gesture('battery',.85,0)[2]>.1)
  assert.ok(gesture('battery',1,1).every(n=>n===0))
})

test('拳端放电只在命中帧接触目标，闪避无命中火花，重绘一致',()=>{
  function frame(q,r,miss=false){
    const lines=[]
    const c=new Proxy({globalAlpha:1,lineTo(x,y){lines.push([x,y])}},{get:(o,k)=>o[k]??(()=>{})})
    accent(c,weapons[38],{x:0,y:0},{x:2,y:0},q,r,1,miss)
    return lines
  }
  const hits=lines=>lines.some(([x,y])=>x===2&&y===0)
  assert.ok(!hits(frame(.8,0)))
  assert.ok(hits(frame(1,0)))
  assert.deepEqual(frame(1,.4,true),[])
  assert.deepEqual(frame(1,1),[])
  assert.deepEqual(frame(1,0),frame(1,0))
})
