import test from 'node:test'
import assert from 'node:assert/strict'
import {redCard,refereeLean} from '../red-card.mjs'

function frame(q,r,miss=false){
  const calls=[]
  const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>calls.push([k,...args]))})
  redCard(c,{x:35,y:50},{x:170,y:80},q,r,100,miss)
  return calls
}

test('黑哨鸡先蓄光再翻牌，拍实后震出红圈，闪避不触发冲击',()=>{
  assert.ok(refereeLean(.35,0)<0&&refereeLean(.62,0)>0)
  assert.equal(Math.abs(refereeLean(1,1)),0)
  assert.ok(frame(.4,0).some(a=>a[0]==='arc'))
  assert.ok(!frame(.4,0).some(a=>a[0]==='strokeRect'))
  assert.ok(frame(.85,0).some(a=>a[0]==='strokeRect'))
  assert.ok(frame(1,.12).some(a=>a[0]==='ellipse'))
  assert.ok(!frame(1,.12,true).some(a=>a[0]==='ellipse'))
})

test('罚下红牌收势无残影，回拖复现光片',()=>{
  const burst=frame(1,.49)
  assert.ok(burst.filter(a=>a[0]==='rotate').length>=18)
  assert.deepEqual(frame(1,1),[])
  assert.deepEqual(frame(1,.49),burst)
})

import {sample} from '../showcase.mjs'
import {effectPlan} from '../effects.mjs'
import {createLiveScore} from '../live/score.mjs'
import {verdictPose,verdictTime,verdictScene} from '../red-card.mjs'

test('当场罚下只标记两格内敌人，护盾落在自己身上，借招不套用裁判立绘',()=>{
  const {before,after}=sample(9)
  const state=structuredClone(after)
  const action=()=>createLiveScore(before,after).beats[0].actions.find(a=>a.type==='cast')
  const a=action()
  assert.deepEqual(a.verdict,[-1,-2,-3])
  assert.deepEqual(effectPlan(after.fight).main.verdict,after.fight.units.filter(u=>a.verdict.includes(u.uid)).map(u=>u.pos))
  assert.equal(effectPlan(after.fight,'quiet').main.verdict,undefined)
  const ref=after.fight.units.find(u=>u.uid===a.uid)
  assert.equal(ref.tauntRange,2)
  assert.equal(ref.taunt,after.fight.beat+3)
  assert.equal(ref.shield,210)
  assert.deepEqual(after.fight.fx.map(e=>e.type),['skill','shield'])
  assert.equal(verdictTime(a,a.impact),.65)
  assert.deepEqual(state,after)
  ref.id=17
  assert.equal(action().verdict,undefined)
  assert.equal(effectPlan(after.fight).main.verdict,undefined)
})

test('当场罚下吹哨、红牌合盾和收势均可倒放',()=>{
  const draw=t=>{
    const calls=[]
    const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>calls.push([k,...args]))})
    verdictScene(c,t,120,{x:100,y:190},{x:100,y:110},{x:100,y:142},[{x:230,y:50}],1)
    assert.equal(calls.filter(a=>a[0]==='save').length,calls.filter(a=>a[0]==='restore').length)
    return calls
  }
  assert.equal(verdictPose(.32).lift,1)
  assert.equal(verdictPose(.86).lift,0)
  const wave=draw(.42)
  assert.ok(wave.some(a=>a[0]==='ellipse'))
  const shield=draw(.66)
  assert.equal(shield.filter(a=>a[0]==='fillRect').length,5)
  assert.deepEqual(draw(1),[])
  assert.deepEqual(draw(.66),shield)
  assert.deepEqual(draw(.42),wave)
})

test('先有鸡从两名搭档进入一致，满员不虚构召唤，双倍只加普通小鸡',async()=>{
  const {step}=await import('../rules.mjs')
  const {before,after}=sample(9,'duet',14)
  assert.deepEqual(sample(10,'duet',14).after.fight.fx,after.fight.fx)
  for(const [count,boost,expected] of [[0,false,[17]],[0,true,[17,10]],[6,false,[]]]){
    const state=structuredClone(before)
    if(boost)state.fight.perks=['brood']
    for(let i=0;i<count;i++)state.fight.units.push({...state.fight.units[1],uid:800+i,pos:i,tempo:-100,summon:true,chick:true})
    const end=step(state,'tick')
    const clone=structuredClone(end)
    const s=createLiveScore(state,end)
    const a=s.beats[0].actions.find(m=>m.ruling)
    assert.deepEqual(a.ruling.map(e=>end.fight.units.find(u=>u.uid===e.target).id),expected)
    assert.deepEqual(effectPlan(end.fight).main.ruling,a.ruling)
    assert.deepEqual([...s.at(s.duration).units.values()],end.fight.units)
    assert.deepEqual(end,clone)
  }
})

test('先有鸡平面演出只在真实落点盖印破壳，回拖不累积前一帧',async()=>{
  const {drawBeat}=await import('../bursts.mjs')
  const {after}=sample(9,'duet',14)
  const plan=effectPlan(after.fight,'full',3600)
  // 同拍的其他普攻也绘制闭合路径，单独断言巨蛋的落点和破壳。
  plan.attacks=[]
  const points=Array.from({length:48},(_,i)=>({x:50+i%8*100,y:50+Math.floor(i/8)*100,w:100,h:100}))
  const paint=t=>{
    const calls=[]
    const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>calls.push([k,...args]))})
    drawBeat(c,plan,points,t)
    assert.equal(calls.filter(a=>a[0]==='save').length,calls.filter(a=>a[0]==='restore').length)
    return calls
  }
  const stamp=paint(.505)
  assert.ok(stamp.some(([op,word])=>op==='fillText'&&word==='先有鸡'))
  const p=points[plan.main.ruling[0].to]
  assert.ok(stamp.some(([op,x,y])=>op==='translate'&&x===p.x&&y===p.y+.42*86))
  assert.ok(paint(.71).some(([op])=>op==='closePath'))
  assert.deepEqual(paint(.505),stamp)
  plan.main.ruling=[]
  assert.ok(!paint(.71).some(([op])=>op==='closePath'))
})
