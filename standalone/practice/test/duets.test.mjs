import test from 'node:test'
import assert from 'node:assert/strict'
import { start, step } from '../rules.mjs'
import { duets, pairUp, partners } from '../duets.mjs'
import { heroes, piece } from '../roster.mjs'

test('六位嘉宾沿用原棋子编号，五连复读显示两位搭档的艺名',()=>{
  assert.deepEqual(heroes.slice(3,9).map(h=>[h.id,h.name]),[
    [3,'马抱锅'],[4,'雷菌'],[5,'歌瓶'],[6,'瓜保熟'],[7,'藤歌儿'],[8,'橙龙']
  ])
  const replay=duets.find(d=>d.name==='五连复读')
  for(const id of [replay.a,replay.b])assert.ok(replay.text.includes(heroes[id].name))
})

test('合拍覆盖全员。每一招都独立产生战场效果',()=>{
  assert.equal(duets.length,34)
  assert.equal(new Set(duets.map(d=>d.name)).size,duets.length)
  for(const h of heroes)assert.ok(partners(h.id).length,h.name)
  for(const pair of duets){
    const s=step(start('duet',333),'pick',0)
    s.squad=[piece(s,pair.a,18),piece(s,pair.b,19)]
    s.rival.line=[{id:4,uid:-1,pos:20,star:2,gear:[]},{id:0,uid:-2,pos:22,star:1,gear:[]}]
    const b=step(s,'fight')
    b.fight.beat=3
    for(const u of b.fight.units){u.tempo=-100;u.hp-=5}
    const {fight:f}=step(b,'tick')
    assert.equal(f.fx[0].text,pair.name)
    assert.ok(f.fx.some(e=>e.type!=='duet'&&!e.side),pair.name)
    assert.equal(f.duets[0].played,true)
    const living=f.units.filter(u=>u.hp>0)
    assert.equal(living.length,new Set(living.map(u=>u.pos)).size)
  }
})
test('共用搭档时优先配给队长，单人只能参加一招，多组隔两拍登台',()=>{
  const s={serial:0}
  const team=[piece(s,0,9),piece(s,11,10),piece(s,1,17),piece(s,14,16),piece(s,31,24)]
  team[2].captain=true
  const pairs=pairUp(team)
  assert.deepEqual(pairs.map(p=>p.id),[9,16])
  assert.deepEqual(pairs.map(p=>p.beat),[4,6])
  assert.equal(new Set(pairs.flatMap(p=>[p.first,p.second])).size,4)
})
