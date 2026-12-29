import test from 'node:test'
import assert from 'node:assert/strict'
import { start, step } from '../rules.mjs'
import { bosses, lineup, opponents } from '../rivals.mjs'
import { begin, playTick, rescue } from '../fight.mjs'
import { piece } from '../roster.mjs'
import { beatReport } from '../effects.mjs'
import { createLiveScore } from '../live/score.mjs'
import { record, history } from '../archive.mjs'

function match(challenge,month=6,seed=12) {
  const s=step(start('stage',seed,'tour',0,challenge),'pick',0)
  Object.assign(s,{month,phase:'battle'})
  s.rival=lineup(s)
  return s
}

test('每次大考在第十层加一位不同首领，侦察与战斗同阵，不额外消耗片场随机签',()=>{
  for(const month of [6,12,18,24,30])for(let seed=1;seed<=32;seed++){
    const single=match(9,month,seed),s=match(10,month,seed)
    const r=s.rival
    assert.equal(s.seed,single.seed)
    assert.equal(r.boss,single.rival.boss)
    assert.equal(single.rival.partner,undefined)
    assert.ok(bosses[r.partner]&&r.partner!==r.boss)
    const red=opponents(s)
    assert.ok(red.length<=8)
    assert.equal(new Set(red.map(u=>u.pos)).size,red.length)
    assert.equal(new Set(red.map(u=>u.uid)).size,red.length)
    assert.deepEqual(red.filter(u=>u.boss!=null).map(u=>u.boss),[r.boss,r.partner])
    assert.deepEqual(begin(s).units.filter(u=>u.boss!=null).map(u=>u.boss),[r.boss,r.partner])
  }
  assert.equal(match(20,17).rival.partner,undefined)
})

test('双首领镜像先选上场队长再按入队顺序取六人，换装后侦察与开战同装，不拷贝背包和候场',()=>{
  const s=match(10,30)
  s.squad=[0,1,2,3,4,5,6,7,8].map((id,i)=>piece(s,id,i===8?48:i<4?i:8+i-4))
  s.squad[7].captain=true
  s.squad[7].gear=[12]
  const red=opponents(s)
  assert.deepEqual(red.slice(0,6).map(u=>u.id),[7,0,1,2,3,4])
  assert.equal(red.length,8)
  assert.equal(new Set(red.map(u=>u.pos)).size,8)
  assert.deepEqual(red[0].gear,[12])
  s.squad[7].gear[0]=25
  assert.deepEqual(red[0].gear,[12])
  assert.deepEqual(begin(s).units.find(u=>u.uid===-1).gear,[25])
  assert.deepEqual(opponents(s).slice(-2).map(u=>u.boss),[8,3])
})

test('热身赛按月份加能，护心甲只保护近中线两列，镜像战不吃两项开场红利',()=>{
  for(const month of [2,3,5,30]){
    const s=match(1,month)
    const red=n=>begin({...s,challenge:n}).units.filter(u=>u.side&&!u.summon)
    const base=red(1),warm=red(2),armored=red(4)
    for(const [i,u] of base.entries()){
      assert.equal(warm[i].mp,Math.min(100,u.mp+([3,5].includes(month)?15:0)))
      const extra=month!==30&&u.pos%8<6?15:0
      assert.equal(armored[i].shield,Math.round(u.max*((u.mods.barrier||0)+extra)/100))
    }
  }
})

test('终考两位首领分别施法，任一幸存都不结算，独挑大梁只在首次真实退场时触发',()=>{
  for(const n of [18,19])for(const id of [8,3]){
    const s=match(n,30),f=s.fight=begin(s)
    const pair=f.units.filter(u=>u.boss!=null)
    const fallen=pair.find(u=>u.boss===id),survivor=pair.find(u=>u!==fallen)
    for(const u of f.units){
      if(u.boss!=null){u.mp=100;u.pos=u.boss===8?20:28}
      else if(u.side)u.hp=0
      else {u.stun=1;u.hp=u.max=10000;u.pos=u.captain?19:27}
    }
    playTick(s)
    for(const boss of pair){
      assert.equal(boss.casts,1)
      assert.equal(f.fx.filter(e=>e.source===boss.uid&&e.type===(boss.boss===8?'ball':'wave')).length,2)
    }
    f.cues=3
    f.beat=3
    fallen.hp=1
    fallen.mods.revive=30
    rescue(s)
    assert.equal(fallen.revived,true)
    assert.ok(!f.fx.some(e=>e.type==='shield'))
    fallen.hp=1
    survivor.mp=0
    rescue(s)
    assert.equal(fallen.hp,0)
    assert.equal(s.phase,'battle')
    assert.equal(survivor.mp,n===19?58:8)
    assert.equal(f.fx.find(e=>e.type==='shield')?.n,n===19?Math.round(survivor.max*.25):undefined)
    survivor.shield=0
    survivor.hp=1
    rescue(s)
    assert.equal(s.phase,'result')
    assert.equal(f.won,true)
    assert.ok(!f.fx.some(e=>e.type==='shield'))
  }
})

test('底线、孤立和三人同排按开场站位判定，换位、结伴和耳罩可分别躲过',()=>{
  const s=match(5,1)
  s.rival.spots=[]
  s.squad=[0,1,2,42].map((pos,i)=>piece(s,i,pos))
  s.squad[1].gear=[47]
  const blue=n=>begin({...s,challenge:n}).units.filter(u=>!u.side&&!u.summon)
  const old=blue(5),floor=blue(6),solo=blue(8)
  assert.equal(floor[0].mp,old[0].mp-20)
  assert.equal(floor[1].mp,old[1].mp)
  assert.equal(solo[0].atk,old[0].atk)
  assert.equal(solo[3].atk,Math.round(old[3].atk*.85))
  assert.deepEqual(blue(12).map(u=>u.stun),[1,0,1,0])
  const penalties=beatReport(begin({...s,challenge:12})).filter(m=>m.type==='challenge')
  const targets=title=>penalties.find(m=>m.title===title)?.targets.map(t=>t.uid)
  assert.deepEqual(targets('底线漏电'),[s.squad[0].uid])
  assert.deepEqual(targets('孤掌难鸣'),[s.squad[3].uid])
  assert.deepEqual(targets('分镜'),[s.squad[0].uid,s.squad[2].uid])
  s.squad[0].pos=41
  const moved=blue(12)
  assert.deepEqual(moved.map(u=>u.stun),[0,0,0,0])
  assert.equal(moved[0].mp,old[0].mp)
  assert.equal(moved[3].atk,old[3].atk)
})

function paused(challenge,month=6){
  const s=match(challenge,month)
  s.fight=begin(s)
  s.fight.duets=[]
  for(const u of s.fight.units)u.stun=24
  return s
}

test('赶场只为存活的对手提速第8、9、10拍，终场哨第12拍开始逐拍提高攻击',()=>{
  for(const n of [13,14,19,20]){
    const s=paused(n),f=s.fight
    const [blue]=f.units,red=f.units.find(u=>u.side)
    const original=red.atk
    f.beat=6
    playTick(s)
    assert.equal(red.haste,0)
    playTick(s)
    assert.equal(red.haste,n>=14?10:0)
    assert.equal(blue.haste,0)
    while(f.beat<11)playTick(s)
    assert.equal(red.atk,original)
    playTick(s)
    const first=n===20?Math.round(original*1.1):original
    assert.equal(red.atk,first)
    playTick(s)
    assert.equal(red.atk,n===20?Math.round(first*1.1):original)
  }
})

test('控场失灵每位首领各免一次，第二次群控分别生效',()=>{
  for(const n of [15,16]){
    const s=match(n)
    s.leader=4
    const f=s.fight=begin(s)
    const bosses=f.units.filter(u=>u.boss!=null)
    f.cues=2
    f.beat=3
    rescue(s)
    assert.deepEqual(bosses.map(u=>u.stun),n===16?[0,0]:[1,1])
    rescue(s)
    assert.deepEqual(bosses.map(u=>u.stun),[1,1])
  }
})

test('抽走话筒只扣第四拍开头能量最高的我方在场者，最低扣到零',()=>{
  for(const n of [17,18]){
    for(const amount of [39,92]){
      const s=paused(n),f=s.fight
      const [one,two]=f.units
      f.beat=2
      one.mp=15
      two.mp=amount
      playTick(s)
      assert.equal(two.mp,amount)
      playTick(s)
      assert.equal(two.mp,n===17?amount:Math.max(0,amount-50))
      assert.equal(one.mp,15)
    }
  }
})

test('同一招内两位首领各自抵消眩晕，战报独立说明且回看不改变3D动作次序',()=>{
  const before=match(16)
  before.leader=4
  before.fight=begin(before)
  before.fight.beat=3
  before.seq=0
  const after=step(before,'cue')
  const rows=[record(null,before,'start'),record(before,after,'cue')]
  const [first,last]=history(JSON.parse(JSON.stringify(rows)),1)
  const report=beatReport(last.fight)
  const guards=report.filter(e=>e.type==='challenge')
  assert.equal(guards.length,2)
  assert.deepEqual(guards.map(m=>m.targets[0].uid).sort(),[-98,-99])
  assert.ok(guards.every(m=>m.actor==='规则挑战'&&m.title==='控场失灵'&&m.summary==='抵挡眩晕'))
  assert.equal(report[0].type,'cue')
  assert.ok(report[0].targets.every(t=>![-98,-99].includes(t.uid)))
  assert.deepEqual(report,beatReport(after.fight))
  const score=createLiveScore(first,last)
  assert.deepEqual(score.beats[0].actions.flatMap(a=>a.fx),last.fight.fx)
  assert.deepEqual([...score.at(score.duration).units.values()],last.fight.units)
})
