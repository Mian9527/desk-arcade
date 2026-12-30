import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import {piece} from '../roster.mjs'
import {begin,playTick} from '../fight.mjs'
import {record,history} from '../archive.mjs'

function match(){
  const s=start('panda',1,'studio')
  s.redGold=10
  s.squad=[piece(s,12,27,2),piece(s,0,19,2),piece(s,2,9,2)]
  s.rival={stage:0,spots:[],boss:-1,twist:-1,line:[piece(s,8,28,2)]}
  s.phase='battle'
  s.fight=begin(s)
  return s
}

function castOnce(s){
  const [actor,...others]=s.fight.units
  for(const u of others)u.stun=1
  actor.mp=100
  actor.tempo=100
  playTick(s)
}

test('二星太极卸力只给教头本人五倍攻击护盾，前排四倍，后排不加盾',()=>{
  const s=match()
  castOnce(s)
  const [coach,front,back]=s.fight.units
  assert.equal(coach.atk,47)
  assert.equal(coach.shield,235)
  assert.equal(front.shield,188)
  assert.equal(back.shield,0)
})

test('教头多次开盾最多保留八成体力，战报仅记录有效增量，已超限的旧盾不倒扣',()=>{
  const s=match(), [coach]=s.fight.units
  assert.equal(coach.max,606)
  for(let i=0;i<3;i++)castOnce(s)
  assert.equal(coach.shield,484)
  assert.equal(s.fight.fx.find(e=>e.type==='shield'&&e.target===coach.uid).n,14)
  coach.shield=500
  castOnce(s)
  assert.ok(!s.fight.fx.some(e=>e.type==='shield'&&e.target===coach.uid))
  assert.equal(coach.shield,500)
})

test('太极宗师和全员开场盾同时生效时只限制熊猫教头',()=>{
  const s=match()
  s.perks=['star12','all11']
  const [coach,front]=begin(s).units
  assert.equal(coach.shield,484)
  assert.equal(front.shield,97)
})

test('继承太极卸力的橙龙使用五倍攻击力，仍能超过八成并封顶于两倍体力',()=>{
  const s=match()
  Object.assign(s.squad[0],{id:8,moveId:12})
  s.fight=begin(s)
  const [caster]=s.fight.units
  castOnce(s)
  assert.equal(caster.shield,235)
  for(let i=0;i<5;i++)castOnce(s)
  assert.equal(caster.shield,1212)
})

test('首领即使共用熊猫编号，也能继续叠加护盾',()=>{
  const s=match()
  const [coach,front]=s.fight.units
  Object.assign(front,{id:12,boss:0,shield:front.max})
  castOnce(s)
  assert.equal(front.shield,front.max+188)
  assert.equal(coach.shield,235)
})

test('自由排练换上熊猫教头后可从首条记录逐拍还原护盾直至结算',()=>{
  let s=start('panda-replay',1,'studio')
  const states=[s],rows=[record(null,s,'start')]
  function act(action,input=0){
    const prev=s
    s=step(prev,action,input)
    states.push(s)
    rows.push(record(prev,s,action,input))
  }
  act('pick',0)
  act('recast',[19,12])
  act('fight')
  while(s.phase==='battle')act('tick')
  act('next')
  assert.equal(s.phase,'end')
  const replay=history(JSON.parse(JSON.stringify(rows)),s.seq)
  assert.ok(replay.some(frame=>frame.fight?.units.some(u=>!u.side&&u.id===12&&u.casts&&u.shield)))
  assert.deepEqual(replay,JSON.parse(JSON.stringify(states)))
})
