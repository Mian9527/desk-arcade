import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {record,history} from '../archive.mjs'

// 固定试招阵型，只让首个陪练触发一次破盾反击。
function duel(id){
  const {before}=sample(id)
  before.seq=0
  before.fight.units[0].hp=1
  const defender=before.fight.units.find(u=>u.uid===-1)
  Object.assign(defender,{shield:1,overload:true})
  return before
}

test('同拍都已蓄满能量，后手在释放前被击倒就不再出招',()=>{
  const s=duel(0),f=s.fight
  f.seed=1
  const caster=f.units[0],enemy=f.units.find(u=>u.uid===-1)
  Object.assign(enemy,{moveId:15,mp:100,tempo:100,overload:false})
  const {fx,units}=step(s,'tick').fight
  assert.equal(units[0].hp,0)
  assert.ok(fx.some(e=>e.type==='out'&&e.source===enemy.uid&&e.target===caster.uid))
  assert.ok(!fx.some(e=>e.source===caster.uid&&['skill','ball'].includes(e.type)))
})

test('连鞭首击触发致命反击，保留已命中的伤害，取消余鞭与收尾眩晕，录像还原一致',()=>{
  const s=duel(3),after=step(s,'tick'),{fx,units}=after.fight
  const blows=fx.filter(e=>e.type==='bolt')
  assert.ok(blows[0].n>0)
  assert.equal(units[0].hp,0)
  assert.equal(blows.length,1)
  assert.ok(!fx.some(e=>e.type==='stun'))
  const rows=[record(null,s,'start'),record(s,after,'tick')]
  assert.deepEqual(history(JSON.parse(JSON.stringify(rows)),1).at(-1).fight,after.fight)
})

test('反击后即时复活也不能继续旧招的弹射、额外孵鸡或复读',()=>{
  const s=duel(0),caster=s.fight.units[0]
  caster.again=true
  Object.assign(caster.mods,{revive:30,hatch:1})
  const {fx,units}=step(s,'tick').fight
  assert.ok(units[0].revived&&units[0].hp>0)
  assert.equal(fx.filter(e=>e.type==='skill').length,1)
  assert.equal(fx.filter(e=>e.type==='ball').length,1)
  assert.equal(units.length,s.fight.units.length)
  assert.equal(units[0].again,false)
})

test('小鸡退场爆炸击倒施法者，死亡被动仍对邻格生效，施法者不再挥鞭',()=>{
  const {before:s}=sample(0),f=s.fight
  f.seed=1
  f.perks.push('eggBomb')
  const chick=f.units[0],enemy=f.units.find(u=>u.uid===-1)
  Object.assign(chick,{chick:true,hp:1,tempo:-100,mp:0})
  Object.assign(enemy,{moveId:3,mp:100,tempo:100,hp:1})
  const {fx}=step(s,'tick').fight
  assert.equal(fx.filter(e=>e.type==='bolt').length,1)
  assert.deepEqual(fx.filter(e=>e.type==='out').map(e=>e.target),[chick.uid,enemy.uid])
  assert.ok(fx.some(e=>e.type==='burst'&&e.source===chick.uid&&e.target!==enemy.uid&&e.n>0))
})

test('非致命的反击不打断连击和收尾眩晕',()=>{
  const s=duel(3),caster=s.fight.units[0]
  caster.hp=caster.max
  const {fx,units}=step(s,'tick').fight
  assert.ok(units[0].hp>0&&units[0].hp<caster.max)
  assert.equal(fx.filter(e=>e.type==='bolt').length,5)
  assert.ok(fx.some(e=>e.type==='stun'&&e.source===caster.uid))
})

for(const [id,effect] of [[11,'heal'],[41,'shield'],[10,'egg']]){
  test('倒地后即时复活，取消本次绝招后续效果 '+effect,()=>{
    const s=duel(id)
    s.fight.units[0].mods.revive=30
    const {fx,units}=step(s,'tick').fight
    const revived=fx.findIndex(e=>e.type==='revive'&&e.target===units[0].uid)
    assert.ok(revived>=0)
    assert.ok(!fx.slice(revived+1).some(e=>e.type===effect&&e.source===units[0].uid))
    if(effect==='egg')assert.equal(units.length,s.fight.units.length)
  })
}

test('草原拳击赛的搭档在首拳后倒地，停止合拍连拳和治疗',()=>{
  const {before:s}=sample(7,'duet',7)
  s.fight.units[1].hp=1
  Object.assign(s.fight.units.find(u=>u.uid===-2),{shield:1,overload:true})
  const {fx,units}=step(s,'tick').fight
  assert.equal(units[1].hp,0)
  const start=fx.findIndex(e=>e.type==='duet')
  assert.ok(start>=0)
  const duet=fx.slice(start+1,start+1+fx[start].span)
  assert.ok(duet.some(e=>e.type==='out'&&e.target===units[1].uid))
  assert.equal(duet.filter(e=>e.type==='burst').length,1)
  assert.ok(!duet.some(e=>e.type==='heal'&&e.source===units[0].uid))
})
