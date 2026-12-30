import test from 'node:test'
import assert from 'node:assert/strict'
import { start, step } from '../rules.mjs'
import { duets, pairUp, partners } from '../duets.mjs'
import { heroes, piece } from '../roster.mjs'
import {sample} from '../showcase.mjs'
import {record,history} from '../archive.mjs'
import {createLiveScore} from '../live/score.mjs'

test('橙龙三组搭档双向可试，洗发护盾与补拍换目标均可回放',()=>{
  assert.deepEqual(partners(8).map(p=>p.other),[12,16,32])
  for(const {id,other} of partners(8)){
    assert.deepEqual(sample(8,'duet',id).after.fight.fx,sample(other,'duet',id).after.fight.fx)
  }
  for(const id of [34,35]){
    const {before}=sample(8,'duet',id)
    before.seq=0
    if(id===35)before.fight.units.find(u=>u.uid===-1).hp=1
    const after=step(before,'tick'),f=after.fight
    const rows=[record(null,before,'start'),record(before,after,'tick')]
    const frames=history(JSON.parse(JSON.stringify(rows)),1)
    assert.deepEqual(frames.at(-1).fight.fx,f.fx)
    const a=createLiveScore(...frames).beats[0].actions[0]
    if(id===34){
      assert.equal(a.stunt,'foam')
      for(const u of f.units.slice(0,2)){
        assert.equal(u.shield,Math.round(u.max*.25))
        assert.equal(u.haste,f.beat+3)
      }
    }else{
      assert.equal(a.stunt,'retake')
      const hits=a.fx.filter(e=>e.type==='burst')
      assert.equal(hits.length,2)
      assert.equal(hits[0].target,-1)
      assert.notEqual(hits[1].target,-1)
      assert.ok(a.at[a.fx.indexOf(hits[1])]>a.impact+.2)
      assert.ok(a.fx.some(e=>e.type==='stun'&&e.target===hits[1].target))
    }
  }
})

test('六位嘉宾沿用原棋子编号，五连复读显示两位搭档的艺名',()=>{
  assert.deepEqual(heroes.slice(3,9).map(h=>[h.id,h.name]),[
    [3,'马抱锅'],[4,'雷菌'],[5,'歌瓶'],[6,'瓜保熟'],[7,'藤歌儿'],[8,'橙龙']
  ])
  const replay=duets.find(d=>d.name==='五连复读')
  for(const id of [replay.a,replay.b])assert.ok(replay.text.includes(heroes[id].name))
})

test('熊猫教头三组搭档双向试招，紫电与温泉按实际目标回放',()=>{
  assert.deepEqual(partners(12).map(p=>p.other),[8,3,14])
  for(const {id,other} of partners(12).slice(1)){
    const {before,after}=sample(12,'duet',id)
    assert.deepEqual(sample(other,'duet',id).after.fight.fx,after.fight.fx)
    before.seq=0
    const battle=step(before,'tick')
    const rows=[record(null,before,'start'),record(before,battle,'tick')]
    const frames=history(JSON.parse(JSON.stringify(rows)),1)
    assert.deepEqual(frames.at(-1).fight.fx,after.fight.fx)
    const a=createLiveScore(...frames).beats[0].actions[0]
    const events=type=>a.fx.filter(e=>e.type===type)
    if(id===36){
      assert.equal(a.taiji,'taiBolt')
      for(const type of ['bolt','stun'])assert.deepEqual(events(type).map(e=>e.target),[-1,-2])
    }else{
      assert.equal(a.taiji,'taiSpring')
      const weakest=before.fight.units.filter(u=>!u.side).sort((a,b)=>a.hp/a.max-b.hp/b.max).slice(0,2)
      for(const [type,fraction] of [['heal',.25],['shield',.15]]){
        assert.deepEqual(events(type).map(e=>[e.target,e.n]),weakest.map(u=>[u.uid,Math.round(u.max*fraction)]))
      }
    }
  }
})

test('合拍覆盖全员。每一招都独立产生战场效果',()=>{
  assert.equal(duets.length,38)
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
