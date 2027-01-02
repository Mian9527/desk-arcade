import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import {standing,bonds,leaders,heroes} from '../roster.mjs'
import {opponents,bosses,twists,actor} from '../rivals.mjs'
import {pairUp} from '../duets.mjs'
import {record,history} from '../archive.mjs'

const open=(i=0)=>step(start('rehearsal',25,'studio'),'pick',i)
test('旧版试演录像仍可还原，试用队员显示为篮球练习生',()=>{
  let s=open(),replay=open()
  const actions=[['spriteDuel'],['fight']]
  for(const [action,input] of actions)s=step(s,action,input)
  assert.equal(actor(s.fight.units.find(u=>u.spriteRookie)).name,'篮球练习生')
  while(s.phase==='battle'){s=step(s,'tick');actions.push(['tick'])}
  for(const [action,input] of JSON.parse(JSON.stringify(actions)))replay=step(replay,action,input)
  assert.deepEqual(replay,s)
  assert.ok(s.fight.units.find(u=>u.spriteRookie).damage>0)
  assert.throws(()=>step(step(start('normal',25),'pick',0),'spriteDuel'))
})
test('篮球练习生亲自救场，四位搭档逐一合拍，录像保留选择',()=>{
  for(const [id,name] of [[11,'鹅来运转'],[1,'球里怎么有鸡'],[2,'唱跳篮球'],[3,'接化发球']]){
    const actions=[['traineeDuel',id],['fight'],['tick'],['tick'],['tick'],['cue']]
    const replay=logs=>logs.reduce((s,[cmd,arg])=>step(s,cmd,arg),open())
    const s=replay(actions)
    const rookie=s.fight.units.find(u=>!u.side&&u.id===0)
    assert.ok(!s.fight.units.some(u=>u.spriteRookie))
    assert.ok(rookie.captain)
    assert.equal(s.fight.turns[0][0],rookie.uid)
    assert.equal(s.fight.fx[0].text,'只因铁山靠')
    const next=step(s,'tick')
    assert.equal(next.fight.fx[0].text,name)
    assert.deepEqual(next,replay(JSON.parse(JSON.stringify([...actions,['tick']]))))
  }
  assert.throws(()=>step(open(),'traineeDuel',9),/合拍搭档/)
})
function inspect(s){
  assert.equal(standing(s).length,8)
  assert.equal(new Set(s.squad.map(u=>u.id)).size,8)
  assert.equal(new Set(s.squad.map(u=>u.pos)).size,8)
  assert.ok(s.squad.every(u=>u.star===2))
  assert.equal(s.squad.find(u=>u.captain).id,s.leader)
}

test('自由排练直接八人齐上，十五位队长可用，六套阵容都能开启主羁绊和合拍',()=>{
  assert.equal(leaders.length,15)
  for(const i of leaders){
    const initial=open(i)
    inspect(initial)
    for(const [k,tag] of ['鬼畜','球场','鸡群','时空','唱跳','鬼畜'].entries()){
      const s=step(initial,'band',k)
      inspect(s)
      assert.equal(s.leader,i)
      assert.equal(s.cap,8)
      assert.ok(bonds(s.squad)[tag]>=6)
      assert.ok(pairUp(s.squad).length>=2)
    }
  }
})
test('42 位选手、12 名大考首领和读谱人各有独立头像，所有新队长都有排练搭档',()=>{
  const roster=new Set(heroes.map(h=>h.id))
  for(const b of bosses){
    const s=step(open(),'setBoss',b.id)
    const boss=opponents(s).find(u=>u.boss!=null)
    assert.equal(actor(boss).name,b.name)
    assert.ok(!roster.has(actor(boss).id),b.name)
    roster.add(actor(boss).id)
  }
  assert.equal(roster.size,55)
  for(const id of [6,36,37,38,39,40,41]){
    const s=open(id)
    const captain=s.squad.find(u=>u.captain)
    const first=pairUp(s.squad)[0]
    assert.ok([first.first,first.second].includes(captain.uid),heroes[id].name)
  }
})

test('排练可以按座位换同伴，保留装备和格子。换队不能复制装备或带进正式赛程',()=>{
  const first=open()
  const pos=first.squad[1].pos
  const s=step(step(first,'craft',[0,1]),'equip',[8,pos])
  const t=step(s,'recast',[pos,35])
  assert.equal(t.squad[1].id,35)
  assert.deepEqual(t.squad[1].gear,s.squad[1].gear)
  assert.deepEqual(step(t,'band',2).bag,[0,1,2,3,4,5,6,7,8,9])
  assert.throws(()=>step(t,'recast',[t.squad[0].pos,14]))
  assert.throws(()=>step(t,'recast',[pos,0]))
  assert.throws(()=>step(t,'recast',[pos,42]))
  assert.throws(()=>step(t,'band',6))
  assert.throws(()=>step(t,'setBoss',13))
  assert.throws(()=>step(t,'format',11))
  for(const key of ['sell','reroll','train','buy','deploy','challenge','lock'])assert.throws(()=>step(t,key,pos))
  const rush=step(start('rush',2,'rush'),'pick',0)
  for(const key of ['recast','band','setBoss','format','again'])assert.throws(()=>step(rush,key))
})

test('13 名首领和 11 条规则可自由组合，镜像实时跟随换阵，排练不发奖章',()=>{
  let s=open(4)
  for(const [i,b] of bosses.entries()){
    const twist=(i-1)%twists.length
    s=step(s,'format',twist)
    s=step(s,'setBoss',i)
    assert.equal(s.rival.name,b.name)
    assert.equal(s.rival.twist,twist)
    assert.equal(opponents(s).at(-1).boss,i)
    if(i===8){
      const [u]=s.squad
      const alt=step(s,'move',[u.pos,48])
      assert.equal(opponents(alt).length,8)
      assert.ok(!opponents(alt).some(v=>v.id===alt.leader))
    }
    let round=step(s,'fight')
    while(round.phase==='battle'){
      round=step(round,'tick')
      if(i&&round.fight.beat===5)assert.equal(round.fight.fx[0].text,twists[twist][0])
    }
    assert.equal(round.phase,'result')
    assert.deepEqual(round.awards,[])
    assert.equal(round.wins+round.losses,1)
    assert.equal(round.hp,100)
  }
})

test('排练再打保留站位、装备、规则和随机序列，所有局可从单份录像独立还原',()=>{
  let s=start('take',17,'studio')
  const log=[record(null,s,'start')],frames=[s]
  const act=(key,input=0)=>{
    const prev=s
    s=step(s,key,input)
    frames.push(s);log.push(record(prev,s,key,input))
  }
  act('pick',1);act('band',2);act('setBoss',8);act('format',4)
  act('craft',[0,1]);act('equip',[8,s.squad[0].pos]);act('move',[s.squad[0].pos,48])
  const before=s
  function fight(){
    act('fight')
    while(s.phase==='battle')act(s.fight.beat===3&&s.fight.cues?'cue':'tick')
    return s.fight
  }
  const first=fight()
  act('again')
  for(const k of ['squad','bag','rival','seed'])assert.deepEqual(s[k],before[k])
  assert.deepEqual(fight(),first)
  assert.equal(s.wins+s.losses,2)
  act('next')
  assert.equal(s.phase,'end')
  assert.equal(s.reason,'排练完成')
  assert.deepEqual(history(JSON.parse(JSON.stringify(log)),s.seq),JSON.parse(JSON.stringify(frames)))
})
