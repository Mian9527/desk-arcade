import test from 'node:test'
import assert from 'node:assert/strict'
import {buildMatch} from '../showcase3d/match.mjs'
import {step} from '../rules.mjs'

test('样板战两边各八名队员，留出中线，第四拍合拍，最后一投决胜',()=>{
  const {initial,frames,result,spots}=buildMatch()
  assert.equal(initial.units.length,16)
  assert.deepEqual(spots,[11,35])
  assert.ok(initial.units.every(u=>!spots.includes(u.pos)))
  for(const side of [0,1]){
    const team=initial.units.filter(u=>u.side===side)
    assert.equal(team.length,8)
    assert.equal(new Set(team.map(u=>u.id)).size,8)
    assert.ok(team.every(u=>side?u.pos%8>=5:u.pos%8<=2))
  }
  assert.ok(frames[0].turns.filter(t=>t[1]==='advance'&&t[3]!==t[4]).length>=12)
  assert.equal(frames[3].fx.find(e=>e.type==='duet').text,'球里怎么有鸡')
  assert.ok(frames.every(frame=>frame.after.units.filter(u=>u.hp>0).length<=20))
  assert.ok(result.won&&result.beat>=12&&result.beat<=24)
  const final=frames.at(-1)
  const last=final.after.units.filter(u=>u.hp>0&&!u.summon)
  assert.equal(final.before.units.filter(u=>u.hp>0&&!u.summon).length,2)
  assert.equal(last.length,1)
  assert.equal(last[0].id,0)
  assert.ok(last[0].hp<last[0].max*.25)
  assert.ok(final.fx.some(e=>e.type==='ball'&&e.source===last[0].uid))
})

test('每拍可按原规则核对，走位与出手有落点，合拍、复读和命中都不丢帧',()=>{
  for(const seed of [23,3,85,0]){
    const match=buildMatch(seed)
    const {initial,frames,result}=match
    assert.deepEqual(buildMatch(seed),match)
    let s={mode:'studio',phase:'battle',seq:0,wins:0,losses:0,rival:{twist:-1},fight:initial}
    for(const {beat,before,after,actions,fx} of frames){
      assert.deepEqual(before,s.fight)
      s=step(s,'tick')
      assert.deepEqual(after,s.fight)
      assert.equal(after.beat,beat)
      assert.deepEqual(actions.flatMap(a=>a.fx),fx)
      for(const a of actions){
        assert.ok(after.units.some(u=>u.uid===a.uid))
        assert.ok(a.target===null||after.units.some(u=>u.uid===a.target))
        for(const p of [a.from,a.to,a.end])assert.ok(Number.isInteger(p)&&p>=0&&p<48)
        if(a.type==='advance')assert.deepEqual(after.turns.find(t=>t[0]===a.uid),[a.uid,'advance',a.target,a.from,a.to])
        if(a.type==='cast')assert.equal(a.fx[0].type,'skill')
        if(a.type==='attack')assert.ok(['hit','miss','crit'].includes(a.fx[0].type))
      }
    }
    assert.equal(s.phase,'result')
    assert.equal(result.won,s.victory)
    assert.equal(result.beat,s.fight.beat)
  }
})
