import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import {history,record} from '../archive.mjs'
import {challengePilot} from './challenge-pilot.mjs'
import {heroes} from '../roster.mjs'
import {challenges} from '../challenge.mjs'

test('第 20 层不招募、不救场会提前淘汰，结算仍保留挑战层数',()=>{
  let s=step(start('双人到底',20261204,'tour',0,20),'pick',0)
  while(s.phase!=='end'){
    const action={plan:'fight',battle:'tick',route:'route',result:'next',perk:'perk'}[s.phase]
    s=step(s,action,0)
  }
  assert.equal(s.challenge,20)
  assert.equal(s.victory,false)
  assert.equal(s.reason,'人气归零')
  assert.ok(s.month<30)
})

function run(level,leader,seed) {
  let end=step(start([level,leader,seed].join('-'),seed,'tour',0,level),'pick',leader)
  const matches=[]
  let whistle=false
  for(const {state:s,action} of challengePilot(end)){
    assert.equal(s.challenge,level)
    if(action==='tick'&&s.fight.fx.some(e=>e.type==='challenge'&&e.text===challenges[19].name))whistle=true
    if(action==='fight'&&s.month%6===0){
      const ids=s.fight.units.filter(u=>u.side&&u.boss!=null).map(u=>u.boss)
      assert.equal(new Set(ids).size,level<10?1:2,'第 '+level+' 层，第 '+s.month+' 月')
    }
    // 有重拍券的终局还会从 result 再走一次 next，只计实际打过的比赛。
    if(end.phase==='battle'&&s.phase!=='battle'){
      matches.push({month:s.month,won:s.fight.won,whistle})
      whistle=false
    }
    end=s
  }
  assert.equal(end.phase,'end')
  assert.equal(matches.length,end.month)
  return {end,matches}
}

test('高难实跑逐层开局至结算，第 10 层起每场大考同时对阵两位首领',()=>{
  for(let level=1;level<=20;level++)assert.ok(run(level,4,20261204).end.month>=6)
})

// 轻松和进阶五次大考全胜，地狱输过大考，靠外景结局通关。只校验路线，不锁死积分。
for(const [name,difficulty,seed,leader,exams,reason] of [
  ['轻松',0,20261204,8,5,'双份录取通知'],
  ['进阶',1,6,8,5,'双份录取通知'],
  ['地狱',2,7,3,3,'原来你也看见了']
])test(name+'第 20 层可通关并从序列化的录像逐步还原直至结局',t=>{
  const first=start('双首领冲关-'+difficulty,seed,'tour',difficulty,20)
  const pick=step(first,'pick',leader)
  const frames=[first,pick]
  const log=[record(null,first,'start'),record(first,pick,'pick',leader)]
  for(const {state,action,input} of challengePilot(pick)){
    log.push(record(frames.at(-1),state,action,input))
    frames.push(state)
  }
  const end=frames.at(-1)
  assert.equal(end.phase,'end')
  assert.equal(end.victory,true)
  assert.equal(end.bosses,exams)
  assert.equal(end.reason,reason)
  const restored=history(JSON.parse(JSON.stringify(log)),log.length-1)
  for(const [i,s] of frames.entries())assert.deepEqual(restored[i],JSON.parse(JSON.stringify(s)),'第 '+i+' 步')
  t.diagnostic(end.wins+' 胜，'+end.score+' 分，'+log.length+' 步')
})

// 在独立游戏目录设 PRACTICE_CHALLENGE_CURVE=1 复测各层。各层用相同种子与策略，不补虚构败场。
if(process.env.PRACTICE_CHALLENGE_CURVE==='1')test('按队长和种子复核 20 层后期难度',t=>{
  const leaders=[0,1,3,4,38,39]
  const seeds=[20261204,20261205,20261206]
  for(let level=1;level<=20;level++){
    const runs=leaders.flatMap(id=>seeds.map(seed=>run(level,id,seed)))
    const matches=runs.flatMap(r=>r.matches)
    const late=matches.filter(m=>m.month>=19)
    const exams=matches.filter(m=>m.month%6===0)
    const finals=matches.filter(m=>m.month===30)
    const results=rows=>rows.filter(m=>m.won).length+'/'+rows.length
    const report={level,runs:runs.length,all:results(matches),late:results(late),exams:results(exams),final:results(finals)}
    if(level===20){
      report.whistle=[matches,late,exams,finals].map(rows=>rows.filter(m=>m.whistle).length)
      for(const leader of leaders){
        report[heroes[leader].name]=runs.filter(r=>r.end.leader===leader)
          .map(({end:s})=>[s.initial,s.month,s.victory,s.wins,s.hp])
      }
    }
    t.diagnostic(JSON.stringify(report))
  }
})
