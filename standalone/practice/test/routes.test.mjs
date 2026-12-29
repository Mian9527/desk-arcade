import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import * as journey from '../journey.mjs'

function battle(s){
  s=step(s,'fight')
  while(s.phase==='battle')s=step(s,'tick')
  return s
}
function map(s){return step(battle(s),'next')}
function plan(s,i=1){
  s=step(s,'route',i)
  return s.phase==='perk'?step(s,'perk',0):s
}
const first=()=>step(start('salon',7,'rush'),'pick',0)
test('理发绑定选中的队员，外景与稳妥路线保留不同的次月邀约',()=>{
  const s=map(first())
  assert.deepEqual(s.routes.slice(1),[12,11])
  const uid=s.squad[1].uid
  assert.throws(()=>step(s,'route',[1,999]))
  assert.throws(()=>step({...s,gold:1},'route',[1,uid]))
  const cut=step(s,'route',[1,uid])
  assert.equal(cut.gold,s.gold-2)
  assert.equal(cut.bag.at(-1),0)
  assert.ok(cut.squad[1].hair)
  assert.equal(cut.squad[0].hair,undefined)
  assert.equal(map(step(cut,'perk',0)).routes[1],13)
  const photo=step(step(s,'route',2),'spot',1)
  assert.equal(map(step(photo,'perk',0)).routes[1],12)
  assert.ok(map(plan(s,0)).routes[1]<7)
})

test('武馆查原发票，换人须补费。中途拒绝转入失物处',()=>{
  const cut=plan(map(first()),[1,2])
  const s=map(cut)
  assert.equal(journey.routeOptions(s,13)[0].value,2)
  const lesson=plan(s,[1,2])
  assert.equal(lesson.gold,s.gold-3)
  assert.equal(lesson.bag.at(-1),1)
  assert.deepEqual(lesson.squad[1].learned,[2])
  assert.equal(lesson.squad[1].moveId,2)
  assert.equal(map(lesson).routes[1],14)
  const sold=map(step(cut,'sell',cut.squad[1].pos))
  assert.throws(()=>step(sold,'route',[1,2]))
  assert.throws(()=>step({...sold,gold:4},'route',[1,1]))
  assert.equal(plan(sold,1).gold,sold.gold-5)
  assert.equal(map(plan(s,0)).routes[1],15)
})

import {recipe} from '../gear.mjs'
test('两张线索共同解锁一次额外成装，满装备放入背包，合成顺序不限',()=>{
  let s=plan(map(plan(map(first()))))
  assert.match(s.travel.hint,/橙.*裤/)
  s=step(step(s,'equip',[0,17]),'equip',[0,17])
  const made=step(s,'craft',[s.bag.lastIndexOf(1),s.bag.lastIndexOf(0)])
  assert.deepEqual(made.bag.slice(-2),[recipe(0,1),recipe(1,4)])
  assert.deepEqual(made.squad[0].gear,[0,1])
  const more=step(step(made,'remove',[17,0]),'remove',[17,0])
  assert.deepEqual(step(more,'craft',[more.bag.length-2,more.bag.length-1]).bag,[...made.bag,recipe(0,1)])
})

test('精英胜利结清一次，失利重拍保留对手和发票，不能重复领分',()=>{
  const photo=step(step(map(first()),'route',2),'spot',1)
  const offer=map(plan(map(plan(map(step(photo,'perk',0))))))
  assert.equal(offer.routes[1],14)
  const elite=plan(offer)
  assert.equal(elite.elite,true)
  const loss=battle(elite)
  assert.equal(loss.fight.won,false)
  assert.ok(loss.pay.hpLoss>=13)
  assert.match(loss.travel.headline,/失守/)
  const retry=step(loss,'retake')
  assert.deepEqual(retry.travel,elite.travel)
  assert.equal(retry.elite,true)
  assert.deepEqual(retry.rival,elite.rival)
  const win=battle({...retry,squad:retry.squad.map(u=>({...u,star:3,gear:[10,20]}))})
  assert.equal(win.fight.won,true)
  assert.ok(win.pay.extra>=13)
  assert.ok(win.pay.score>=400)
  assert.match(win.travel.headline,/守住/)
  assert.equal(step(win,'next').elite,false)
})

test('同款替补被合星时，队长接过羁绊、招式和发票。终局收回未到期的邀约',()=>{
  const firstCopy=step(first(),'buy',0)
  const extra=firstCopy.squad.at(-1)
  const cut=plan(map(firstCopy),[1,extra.uid])
  const merged=step({...cut,shop:[0],squad:cut.squad.map(u=>u.uid===extra.uid?{...u,learned:[4],moveId:4}:u)},'buy',0)
  assert.equal(merged.squad[0].star,2)
  assert.equal(merged.squad[0].hair,cut.squad.at(-1).hair)
  assert.deepEqual(merged.squad[0].learned,[4])
  assert.equal(merged.squad[0].moveId,4)
  assert.equal(merged.travel.owner,merged.squad[0].uid)
  const end=step(merged,'retire')
  assert.equal(end.travel.next,0)
  assert.match(end.travel.headline,/未赴/)
})
test('免签遇到候场满员改领 6 金，避免卡在不可用的奇遇',()=>{
  const s=map(first())
  const bench=Array.from({length:8},(_,i)=>({...s.squad[0],id:2+i,pos:48+i,uid:i+3,captain:false}))
  s.squad.push(...bench)
  s.routes=[1,6,10];s.guest=0
  assert.match(journey.routeText(s,6),/6 金/)
  const signed=step(s,'route',1)
  assert.equal(signed.gold,s.gold+6)
  assert.deepEqual(signed.squad,s.squad)
})

test('武馆沿用养成继承位，换回原招无需金币，不能重复融合或缴费',()=>{
  const offer=map(plan(map(first())))
  const pupil=plan(offer,[1,1])
  const [lead,mate]=pupil.squad
  assert.equal(lead.moveId,2)
  const restored=step(pupil,'switchMove',[lead.pos,lead.id])
  assert.equal(restored.gold,pupil.gold)
  assert.equal(restored.squad[0].moveId,lead.id)
  assert.throws(()=>step(restored,'fuse',[lead.pos,mate.pos]),/继承位已满/)
  const full={...offer,squad:offer.squad.map(u=>({...u,learned:[4]}))}
  const before=structuredClone(full)
  assert.ok(journey.routeOptions(full,13).every(o=>o.disabled))
  assert.throws(()=>step(full,'route',[1,1]),/继承位已满/)
  assert.deepEqual(full,before)
  assert.equal(plan(full,0).travel.next,15)
})

test('融合消耗持票人后，同名新签成员无法冒用发票',()=>{
  const cut=plan(map(first()),[1,2])
  const [lead,owner]=cut.squad
  const fused=step(cut,'fuse',[lead.pos,owner.pos])
  assert.match(fused.travel.headline,/换人拜师/)
  const offer=map(step({...fused,shop:[owner.id]},'buy',0))
  assert.throws(()=>step(offer,'route',[1,owner.uid]))
  assert.throws(()=>step(offer,'route',[1,lead.uid]),/继承位已满/)
  const guest=offer.squad.find(u=>u.id===owner.id)
  assert.notEqual(guest.uid,owner.uid)
  assert.equal(plan(offer,[1,guest.uid]).gold,offer.gold-5)
})

test('同名合星时持票副卡转移发型，保留主卡的原继承招式与选择',()=>{
  const cut=plan(map(step(first(),'buy',0)),[1,3])
  const squad=cut.squad.map(u=>u.uid===3?{...u,learned:[4],moveId:4}:u.captain?{...u,learned:[7],moveId:7}:u)
  const merged=step({...cut,shop:[0],squad},'buy',0)
  const captain=merged.squad[0]
  assert.equal(merged.travel.owner,captain.uid)
  assert.equal(captain.hair,cut.squad[2].hair)
  assert.deepEqual(captain.learned,[7])
  assert.equal(captain.moveId,7)
  const next=map(merged)
  assert.equal(journey.routeBlock(next,13,captain.uid),'继承位已满')
  assert.equal(plan(next,1).gold,next.gold-5)
})

import {history,record} from '../archive.mjs'
test('每日同赛程在武馆后刷新，第四月保持阵容与救场时机，改走精英会把胜场变败场',()=>{
  let s=start('demo',6,'daily')
  const log=[record(null,s,'start')],frames=[s]
  const reload=()=>history(JSON.parse(JSON.stringify(log)),log.length-1)
  function act(action,input=0){
    const before=s
    s=step(before,action,input)
    log.push(record(before,s,action,input))
    frames.push(s)
  }
  function fight(){
    act('fight')
    while(s.phase==='battle')act(s.fight.beat>=3&&s.fight.cues?'cue':'tick')
  }
  act('pick',0)
  act('deploy',[0,18])
  fight()
  act('next');act('route',[1,1]);act('perk')
  for(let i=0;i<5;i++)if(s.shop[i]===0)act('buy',i)
  fight()
  act('next');act('route',[1,1])
  s=reload().at(-1)
  act('craft',[0,1])
  assert.equal(s.travel.solved,true)
  act('equip',[s.bag.length-1,17]);act('equip',[s.bag.length-1,17])
  for(let i=0;i<5&&s.squad.filter(u=>u.pos<48).length<s.cap;i++)act('deploy',[i,8+i])
  fight()
  act('next')
  const fork=log.length
  act('route',0);act('perk');fight()
  assert.equal(s.fight.won,true)
  assert.equal(s.pay.score,499)
  assert.deepEqual(reload(),JSON.parse(JSON.stringify(frames)))
  log.length=frames.length=fork
  s=reload().at(-1)
  act('route',1);act('perk');fight()
  assert.equal(s.fight.won,false)
  assert.equal(s.pay.hpLoss,28)
  act('retire')
  assert.deepEqual(reload(),JSON.parse(JSON.stringify(frames)))
})
