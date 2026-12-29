import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildMatch} from '../match.mjs'
import {createScore} from './score.mjs'
import {createPlayback} from './playback.mjs'

const score=createScore(buildMatch(23))
test('首帧静候开场，暂停不消耗比赛时间，倍速、定位及重播只移动同一场时间轴',()=>{
  const play=createPlayback(score)
  play.advance(11)
  assert.equal(play.time,0)
  play.toggle()
  play.advance(1)
  play.rate(2)
  play.advance(.25)
  assert.equal(play.time,1.5)
  play.toggle()
  play.advance(1)
  assert.equal(play.time,1.5)
  play.seek(99)
  assert.equal(play.time,score.duration)
  assert.ok(!play.playing)
  play.toggle()
  assert.equal(play.time,0)
  assert.ok(play.playing)
  play.advance(score.duration)
  assert.equal(play.time,score.duration)
  assert.ok(!play.playing)
  play.seek(-1)
  assert.equal(play.time,0)
})

test('精确定位同步完成模型、特效、相机与比分，逆向拖回后暴扣时点与首次一致',async()=>{
  const {renderReplay}=await import('./replay.mjs')
  const tracker=[]
  const pass=label=>({update:ctx=>tracker.push([label,ctx.time])})
  const arena={scene:{updateMatrixWorld:()=>tracker.push(['坐标'])},render:ctx=>tracker.push(['球场',ctx.time])}
  const paint=ctx=>renderReplay(ctx,arena,pass('模型'),pass('特效'),pass('比分'))
  const dunk=score.beats.flatMap(b=>b.actions).find(a=>a.dunk&&a.side===0)
  const first=paint(score.at(dunk.impact))
  assert.deepEqual(tracker.map(i=>i[0]),['模型','坐标','特效','球场','比分'])
  assert.equal(first.phase,'impact')
  assert.ok(paint(score.at(score.duration)).ended)
  assert.deepEqual(paint(score.at(dunk.impact)),first)
})

test('蓝方暴扣回看可暂停，播完停驻，还能返回原来的播放位置和速度',()=>{
  const play=createPlayback(score)
  const dunk=score.beats.flatMap(b=>b.actions).find(a=>a.dunk&&a.side===0)
  play.seek(5)
  play.rate(2)
  play.toggle()
  play.highlight()
  assert.ok(play.preview)
  assert.ok(play.time<dunk.start&&dunk.start-play.time<=.5)
  assert.equal(play.speed,.75)
  assert.ok(play.playing)
  play.toggle()
  const t=play.time
  play.advance(7)
  assert.equal(play.time,t)
  play.toggle()
  play.advance(9)
  assert.ok(play.time>dunk.finish&&play.time-dunk.finish<=.5)
  assert.ok(!play.playing)
  play.highlight()
  assert.deepEqual([play.time,play.speed,play.playing,play.preview],[5,2,true,false])
})
