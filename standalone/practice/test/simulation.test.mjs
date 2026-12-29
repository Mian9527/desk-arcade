import test from 'node:test'
import assert from 'node:assert/strict'
import {heroes, leaders, piece, take, rand, traits, home} from '../roster.mjs'
import {start,step} from '../rules.mjs'
import {lineup} from '../rivals.mjs'
import {perks} from '../perks.mjs'
import {gear} from '../gear.mjs'
import {stories, acts, spots, photos} from '../journey.mjs'
import {medals} from '../honors.mjs'

test('图鉴数量和实际规则一致，所有队伍都能凑齐最高档，奇遇总有一条免费出路',()=>{
  assert.deepEqual([heroes.length,traits.length,gear.length,Object.keys(perks).length,
    stories.length,spots.length,photos.length,Object.keys(medals).length],[42,12,65,106,50,16,3,93])
  for(const t of traits)assert.ok(heroes.filter(h=>h.tags.includes(t)).length>=6,t)
  for(const group of [heroes,gear,Object.values(perks)]){
    assert.equal(new Set(group.map(p=>p.name)).size,group.length)
    for(const p of group)assert.doesNotMatch(p.desc||p.text,/undefined|NaN|@/)
  }
  const base=step(start('events',14),'pick',0)
  for(const [i,row] of stories.entries()){
    assert.ok(acts[row[3]]&&acts[row[5]])
    const s={...base,phase:'event',story:i,month:4}
    assert.equal(step({...s,gold:0,hp:1},'story',0).phase,'plan')
    assert.equal(step(s,'story',1).phase,'plan')
  }
})

test('随机八人阵全场无重叠、无负血与非法数值，召唤封顶，48 拍内结算',()=>{
  const stream={seed:163245}
  const positions=Array.from({length:48},(_,i)=>i).filter(home)
  const all=Array.from({length:65},(_,i)=>i)
  const count=Number(process.env.PRACTICE_SAMPLES||120)
  for(let i=0;i<count;i++){
    const s=step(start('random-'+i,rand(stream,1<<29),['tour','rush','endless'][i%3],i%3),'pick',leaders[i%leaders.length])
    s.month=1+rand(stream,s.mode==='endless'?65:s.mode==='rush'?10:30)
    s.cap=8;s.xp=30;s.gold=rand(stream,60)
    s.hp=1+rand(stream,100)
    const where=take(stream,positions,8)
    s.squad=take(stream,heroes,8).map((h,j)=>({...piece(s,h.id,where[j],1+rand(stream,3)),gear:take(stream,all,2),captain:!j}))
    s.rival=lineup(s)
    s.perks=take(stream,Object.keys(perks),10)
    s.risk=!!rand(stream,2)
    let b=step(s,'fight')
    const track=()=>{
      const live=b.fight.units.filter(u=>u.hp>0)
      assert.equal(live.length,new Set(live.map(u=>u.pos)).size,i+' 位置重叠')
      assert.equal(new Set(b.fight.units.map(u=>u.uid)).size,b.fight.units.length)
      for(const u of b.fight.units){
        assert.ok(Number.isInteger(u.pos)&&u.pos>=0&&u.pos<48)
        assert.ok(u.mp>=0&&u.mp<=100&&u.shield>=0)
        assert.ok(u.hp>=0&&u.hp<=u.max,'异常体力 '+i+' '+u.id+' '+u.hp+'/'+u.max)
        assert.ok([u.atk,u.hp,u.healing,u.mp,u.shield,u.damage].every(Number.isFinite))
      }
      for(const side of [0,1])assert.ok(live.filter(u=>u.side===side&&u.summon).length<=(side||!s.perks.includes('brood')?6:10))
    }
    track()
    while(b.phase==='battle'){
      b=step(b,b.fight.beat>=3&&b.fight.cues?'cue':'tick')
      track()
      assert.ok(b.fight.beat<=48)
    }
    assert.ok(['result','end'].includes(b.phase))
  }
})
