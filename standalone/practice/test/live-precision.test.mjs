import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {start,step} from '../rules.mjs'
import {leaders} from '../roster.mjs'
import {duets} from '../duets.mjs'
import {createLiveScore} from '../live/score.mjs'

test('暴扣每弹一次才计入伤害与承伤，倒拖再看仍是当刻的排行',()=>{
  const {before,after}=sample(0)
  const score=createLiveScore(before,after)
  const [first,second,last]=score.events.filter(e=>e.type==='ball')
  const totals=t=>{
    const {units}=score.at(t)
    return [units.get(first.source).damage,...[first,second,last].map(e=>units.get(e.target).taken)]
  }
  assert.deepEqual(totals(first.time-.001),[0,0,0,0])
  assert.deepEqual(totals(first.time),[79,79,0,0])
  assert.deepEqual(totals(last.time),[245,79,79,87])
  assert.deepEqual(totals(second.time),[158,79,79,0])
  assert.deepEqual(totals(0),[0,0,0,0])
})

test('弹幕逐段吸收 185 点护盾，到第三次命中才破盾扣血，最后一发只扣剩余体力',()=>{
  const {before}=sample(34)
  before.fight.units.find(u=>u.uid===-1).shield=185
  const after=step(before,'tick')
  const score=createLiveScore(before,after)
  const hits=score.events.filter(e=>e.type==='bolt')
  const gauge=t=>{
    const {units}=score.at(t)
    const u=units.get(-1)
    return [u.shield,u.taken,units.get(hits[0].source).damage]
  }
  assert.deepEqual(gauge(hits[0].time-.001),[185,0,0])
  assert.deepEqual(hits.map(e=>gauge(e.time)),[
    [114,0,0],[43,0,0],[0,28,28],[0,99,99],[0,134,134]
  ])
  assert.deepEqual(gauge(hits[1].time),[43,0,0])
  assert.deepEqual([...score.at(score.duration).units.values()],after.fight.units)
})

test('装备复活只算本次实际扣血，等下一击退场才记击倒',()=>{
  const {before}=sample(34)
  const victim=before.fight.units.find(u=>u.uid===-1)
  victim.hp=31
  victim.mods.revive=10
  const score=createLiveScore(before,step(before,'tick'))
  const [one,two,three]=score.events.filter(e=>e.type==='bolt')
  const stats=t=>{
    const {units}=score.at(t)
    const u=units.get(one.source),v=units.get(one.target)
    return [u.damage,u.kills,v.taken,v.hp]
  }
  assert.deepEqual(stats(one.time),[31,0,31,74])
  assert.deepEqual(stats(two.time),[102,0,102,3])
  assert.deepEqual(stats(three.time),[105,1,105,0])
  assert.deepEqual(stats(one.time),[31,0,31,74])
})

test('草原开嗓默认试招中卡皮巴拉补足 10 点体力，同帧获得 80 点羊角盾',()=>{
  const {before,after}=sample(7)
  const capy=before.fight.units.find(u=>!u.side&&u.id===14)
  assert.equal(capy.max-capy.hp,10)
  const score=createLiveScore(before,after)
  const shields=score.events.filter(e=>e.type==='shield')
  assert.equal(shields.length,1)
  const [{time,target,n}]=shields
  assert.equal(target,capy.uid)
  assert.equal(n,80)
  const read=t=>{
    const u=score.at(t).units.get(target)
    return [u.hp,u.shield]
  }
  assert.deepEqual(read(time-.001),[capy.max-10,0])
  assert.deepEqual(read(time),[capy.max,80])
  assert.deepEqual(read(0),[capy.max-10,0])
})

test('全队治疗同时落下，自己的加血与总治疗量都精确到命中',()=>{
  const {before}=sample(7)
  // 全部重伤时仍要同时收到完整治疗。
  const capy=before.fight.units.find(u=>!u.side&&u.id===14)
  capy.hp=Math.floor(capy.max*.37)
  const score=createLiveScore(before,step(before,'tick'))
  const {time,source}=score.events.find(e=>e.type==='heal')
  const totals=t=>{
    const u=score.at(t).units.get(source)
    return [u.hp,u.healing]
  }
  assert.deepEqual(totals(time-.001),[249,0])
  assert.deepEqual(totals(time),[339,270])
  assert.deepEqual(totals(0),[249,0])
})

test('第五拍新生小鸡从零开始记账，不能先带着拍末战绩再计算一次',()=>{
  const plan=step(step(step(start('qcd',23,'studio'),'pick',0),'setBoss',0),'format',0)
  let before=step(plan,'fight')
  while(before.fight.beat<4)before=step(before,before.fight.beat>=3&&before.fight.cues?'cue':'tick')
  const score=createLiveScore(before,step(before,'tick'))
  const [egg,hit,retaliate,ball]=score.events.filter(e=>e.source===1001||e.target===1001)
  const stats=e=>{
    const u=score.at(e.time).units.get(1001)
    return [u.damage,u.taken,u.kills]
  }
  assert.equal(score.at(egg.time-.001).units.has(1001),false)
  assert.deepEqual(stats(egg),[0,0,0])
  assert.deepEqual(stats(hit),[0,75,0])
  assert.deepEqual(stats(retaliate),[22,75,0])
  assert.deepEqual(stats(ball),[22,98,0])
})

test('额外吸能在命中时即时转移，不能等一拍结束后才刷新',()=>{
  const {before,after}=sample(23)
  const score=createLiveScore(before,after)
  const {source,target,time}=score.events.find(e=>e.type==='slash')
  const energy=t=>{
    const {units}=score.at(t)
    return [units.get(source).mp,units.get(target).mp]
  }
  assert.deepEqual(energy(time-.001),[0,90])
  assert.deepEqual(energy(time),[50,48])
  assert.deepEqual(energy(0),[100,90])
})

test('绝招、救场、合拍和首领战在收势时已经对齐实战数字',()=>{
  function check({before,after}){
    const score=createLiveScore(before,after)
    // 取最后一个动作结束后的画面，避开拍末校准的最后 20 毫秒。
    const {units}=score.at(score.duration-.03)
    for(const u of after.fight.units){
      const shown=units.get(u.uid)
      for(const key of ['mp','hp','shield','damage','taken','healing','kills','casts']){
        assert.equal(shown[key],u[key],[after.leader,after.fight.beat,u.uid,key].join('/'))
      }
    }
  }
  for(const id of [2,16,23,28,38])check(sample(id))
  for(const id of leaders)check(sample(id,'cue'))
  for(const [i,p] of duets.entries())check(sample(p.a,'duet',i))
  for(let i=0;i<12;i++){
    const plan=step(step(step(start('qcd',23+i,'studio'),'pick',leaders[i]),'setBoss',i),'format',i%11)
    let before=step(plan,'fight')
    while(before.phase==='battle'){
      const after=step(before,before.fight.beat>=3&&before.fight.cues?'cue':'tick')
      check({before,after})
      before=after
    }
  }
})

test('双方先后起手又互相闪避，命中时保留已获得的普攻能量',()=>{
  const {before}=sample(4)
  const f=before.fight
  f.seed=24691
  f.units=f.units.filter(u=>u.uid===9||u.uid===-1)
  for(const u of f.units){u.mp=20;u.tempo=100;u.mods={dodge:100,charge:5}}
  const after=step(before,'tick')
  const score=createLiveScore(before,after)
  const [miss]=score.events
  assert.equal(miss.type,'miss')
  assert.equal(score.at(miss.time-.001).units.get(9).mp,55)
  assert.equal(score.at(miss.time).units.get(9).mp,55)
})
