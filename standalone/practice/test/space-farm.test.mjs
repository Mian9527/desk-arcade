import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {effectPlan} from '../effects.mjs'
import {createLiveScore} from '../live/score.mjs'
import {farmEvents,farmPose} from '../space-farm.mjs'
import {drawBeat} from '../bursts.mjs'

test('宇宙鸡场平面版三金一白，空投和回拖使用同一份记录',()=>{
  const plan=effectPlan(sample(35).after.fight,'full')
  const points=Array.from({length:48},(_,i)=>({x:i%8*100+50,y:Math.floor(i/8)*100+50,w:100,h:100}))
  const draw=t=>{
    const colors=[]
    const c=new Proxy({canvas:{clientWidth:800},fill(){colors.push(this.fillStyle)},measureText(){return {width:50}}},
      {get:(o,k)=>o[k]??((...args)=>assert.ok(!args.some(v=>typeof v==='number'&&!Number.isFinite(v)),String(k)))})
    drawBeat(c,plan,points,t)
    return colors
  }
  const volley=draw(.55)
  assert.equal(volley.filter(c=>c==='#ffda46').length,3)
  assert.equal(volley.filter(c=>c==='#fff9eb').length,1)
  assert.ok(!draw(.69).includes('#4a3c88'))
  assert.ok(draw(.78).includes('#4a3c88'))
  assert.deepEqual(draw(.55),volley)
})

test('宇宙鸡场按技能原目标分配金蛋，破壳只空投，不二次轰炸',()=>{
  const {before,after}=sample(35)
  const a=createLiveScore(before,after).beats[0].actions.find(a=>a.type==='cast')
  const {main}=effectPlan(after.fight)
  const hits=farmEvents(a.fx,a.uid,a.fx[0].to)
  const cells=list=>list.map(h=>[h.event.to,h.kind])
  assert.deepEqual(cells(hits),[[28,'gold'],[20,'gold'],[21,'gold'],[26,'chick'],[22,'white']])
  assert.deepEqual(cells(farmEvents(main.events,main.source,main.farmCell)),cells(hits))
  assert.equal(hits.filter(h=>h.kind==='chick').length,after.fight.units.filter(u=>u.summon).length)
  const blocked={type:'egg',source:9,to:27,n:0,text:'挡'}
  assert.deepEqual(cells(farmEvents([{...blocked,to:23},blocked,{...blocked,source:4}],9,20)),[[23,'white'],[27,'gold']])
  assert.ok(farmPose(.4).lift>0)
  assert.equal(farmPose(1).lift,0)
})
