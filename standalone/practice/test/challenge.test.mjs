import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import {lineup} from '../rivals.mjs'
import {activeChallenges,challenges,monthlyRule} from '../challenge.mjs'

const open=(level,seed=77)=>step(start('tour-test',seed,'tour',0,level),'pick',0)

test('生涯难度与挑战层分开，第一层点击和拖放签约都加价，解约不退手续费',()=>{
  assert.equal(open(0).challenge,0)
  for(const level of [-1,1.5,21,'5'])assert.throws(()=>open(level))
  for(const mode of ['daily','endless','rush','studio']){
    assert.throws(()=>start('other',1,mode,0,1))
    assert.equal(start('other',1,mode).challenge,0)
  }
  const last=start('last',42,'tour',2,20)
  assert.equal(last.difficulty,2)
  assert.equal(last.challenge,20)
  const s=open(1)
  assert.equal(step(s,'buy',0).gold,8)
  const deployed=step(s,'deploy',[0,3])
  assert.equal(deployed.gold,8)
  assert.equal(step(deployed,'sell',3).gold,9)
  assert.throws(()=>step({...s,gold:1},'buy',0),/金币不足/)
})

test('生涯任一层列出本层与所有前置规则及反制',()=>{
  assert.equal(new Set(challenges.map(c=>c.name)).size,20)
  for(let level=0;level<=20;level++){
    const active=activeChallenges(open(level))
    assert.equal(active.length,level)
    assert.ok(active.every((c,i)=>c.level===i+1&&c.rule&&c.counter))
  }
})

test('第 3 层付费刷新涨价，免费刷新仍可使用',()=>{
  assert.equal(step(open(2),'reroll').gold,8)
  assert.equal(step(open(3),'reroll').gold,7)
  const s=step({...open(3),free:1,gold:0},'reroll')
  assert.equal(s.gold,0)
  assert.equal(s.free,0)
  assert.throws(()=>step(s,'reroll'),/金币不足/)
})

test('第 5 层单装备覆盖候场、换装、卸下合成、升星退回及解约',()=>{
  const s=step(open(5),'buy',0)
  const pos=s.squad[0].pos
  const worn=step(s,'equip',[0,pos])
  assert.throws(()=>step(worn,'equip',[0,pos]),/满/)
  const swap=step(worn,'swapGear',[0,pos,0])
  assert.deepEqual(swap.squad[0].gear,[1])
  assert.deepEqual(swap.bag,[0])
  assert.throws(()=>step(swap,'swapGear',[0,pos,1]))
  const crafted=step(step(swap,'remove',[pos,0]),'craft',[0,1])
  assert.equal(crafted.bag.length,1)
  assert.deepEqual(step(crafted,'equip',[0,pos]).squad[0].gear,[crafted.bag[0]])
  const bench=step(swap,'equip',[0,48])
  assert.deepEqual(step(bench,'sell',48).bag,[0])
  const merged=step({...bench,shop:[0]},'buy',0)
  assert.equal(merged.squad[0].star,2)
  assert.deepEqual(merged.squad[0].gear,[1])
  assert.deepEqual(merged.bag,[0])
  const easier=step(step(open(4),'equip',[0,pos]),'equip',[0,pos])
  assert.deepEqual(easier.squad[0].gear,[0,1])
})

function result(s){
  s=step(s,'fight')
  while(s.phase==='battle')s=step(s,'tick')
  return s
}

test('第 7 层普通利息封顶，钱生钱仍有用',()=>{
  assert.equal(result({...open(6),gold:60}).pay.interest,5)
  assert.equal(result({...open(7),gold:60}).pay.interest,3)
  assert.equal(result({...open(7),gold:60,perks:['saver']}).pay.interest,8)
})

test('第 9 层每月通告在选行程前确定，刷新不重抽且不改变商店和对手',()=>{
  const seen=new Set()
  for(let seed=1;seed<=20;seed++){
    const s=open(9,seed)
    const normal=open(8,seed)
    assert.equal(monthlyRule(normal),null)
    assert.ok(monthlyRule(s).counter)
    assert.deepEqual(s.shop,normal.shop)
    assert.deepEqual(s.rival,normal.rival)
    seen.add(s.embargo)
    assert.equal(step(s,'train').gold,s.embargo===0?4:6)
    const rolled=step(s,'reroll')
    assert.equal(rolled.gold,s.embargo===1?6:7)
    assert.equal(rolled.embargo,s.embargo)
    assert.equal(step(s,'buy',0).gold,s.embargo===2?7:8)
    const next=step(result(s),'next')
    assert.equal(next.phase,'route')
    assert.ok(monthlyRule(next))
    assert.equal(next.embargo,step(result(rolled),'next').embargo)
  }
  assert.deepEqual(seen,new Set([0,1,2]))
})

function loss(level,month=2,streak=0){
  const s=open(level)
  const solo=step(s,'move',[s.squad[1].pos,48])
  solo.month=month
  solo.streak=streak
  solo.rival=lineup({...solo})
  const end=result(step(solo,'challenge'))
  assert.equal(end.fight.won,false)
  return end.pay
}

test('第 11 层保留加演开关，加演失利多扣 10 人气',()=>{
  assert.equal(loss(11).hpLoss,loss(10).hpLoss+5)
})

test('第 13 层偶数月非大考失利不给散件，大考仍给',()=>{
  assert.ok(Number.isInteger(loss(12).loot))
  assert.equal(loss(13).loot,undefined)
  assert.ok(Number.isInteger(loss(13,6).loot))
})

test('第 15 层连败第二场才扣额外人气',()=>{
  assert.equal(loss(15).hpLoss,loss(14).hpLoss)
  assert.equal(loss(15,2,-1).hpLoss,loss(14,2,-1).hpLoss+3)
})

test('第 17 层大考失利另扣 5 人气，可与连败和加演叠加',()=>{
  assert.equal(loss(17).hpLoss,loss(16).hpLoss)
  assert.equal(loss(17,6,-1).hpLoss,loss(16,6,-1).hpLoss+5)
})
