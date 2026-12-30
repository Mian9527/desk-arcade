import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import {createArchive,history} from '../archive.mjs'
import {modes} from '../roster.mjs'
import {twists} from '../rivals.mjs'
import {pilot} from './pilot.mjs'

const open=seed=>step(start('test',seed,'brawl'),'pick',0)

test('大乱斗十个月不重复，每月公布赛制，商店刷新、重开同赛程均不换签',()=>{
  assert.equal(modes.brawl?.months,10)
  const s=open(42)
  const draw=s=>[s,...Array.from(pilot(s,{talent:'strong'}),x=>x.state).filter(x=>x.phase==='route')]
  const months=draw(s)
  assert.equal(months.length,10)
  assert.equal(new Set(months.map(x=>x.brawl.name)).size,10)
  for(const x of months){
    assert.equal(twists[x.rival.twist][0],x.brawl.name)
    assert.ok(x.brawl.text.includes(twists[x.rival.twist][1]))
    assert.equal(x.rival.boss>=0,x.month%2===0)
  }
  assert.deepEqual(draw(step(open(42),'reroll')).map(x=>x.brawl),months.map(x=>x.brawl))
  assert.notDeepEqual(open(43).brawl,s.brawl)
  assert.throws(()=>start('test',42,'brawl',0,1),/练习生涯/)
  assert.equal(step(start('other',42,'rush'),'pick',0).brawl,undefined)
})

test('十一种赛制能抽到，按提示在月初招募，锁店优先保留原阵容',()=>{
  const seen=new Set()
  for(let i=0;i<100&&seen.size<11;i++){
    const s=open(i)
    if(seen.has(s.brawl.twist))continue
    seen.add(s.brawl.twist)
    assert.equal(s.shop[4],s.brawl.hero)
    assert.equal(step(s,'buy',4).squad.at(-1).id,s.brawl.hero)
    assert.ok(s.brawl.text.length>twists[s.brawl.twist][1].length+6)
    const locked=step(s,'lock')
    let result=step(locked,'fight')
    while(result.phase==='battle'&&result.fight.beat<5)result=step(result,'tick')
    assert.ok(result.fight.fx.some(e=>e.type==='twist'&&e.text===s.brawl.name))
    while(result.phase==='battle')result=step(result,'tick')
    assert.deepEqual(step(result,'next').shop,s.shop)
    assert.notEqual(step(result,'next').brawl.name,s.brawl.name)
  }
  assert.equal(seen.size,11)
})

test('外景重拍从持久化败场恢复，战斗同签，完整新旧记录逐步还原至终考胜出',async()=>{
  const map=new Map()
  const storage={get length(){return map.size},getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}
  const load=()=>createArchive('-brawl',storage,async()=>{throw Error('offline')})
  let archive=load()
  // 种子 3 在第 6 月大考首次落败，此时仍有外景重拍券，重拍后能赢下终考。
  let s=start('record',3,'brawl')
  const frames=[s]
  await archive.save(null,s,'start')
  async function save(action,input,state=step(s,action,input)){
    await archive.save(s,state,action,input)
    frames.push(state)
    s=state
  }
  await save('pick',0)
  const strategy={talent:'strong'}
  for(const {state,action,input} of pilot(s,strategy)){
    await save(action,input,state)
    if(s.phase==='result'&&!s.fight.won)break
  }
  assert.equal(s.month,6)
  assert.equal(s.fight.won,false)
  assert.ok(s.retake)
  archive=load()
  const defeat=(await archive.read(s.id)).frames.at(-1)
  s=defeat
  await save('retake')
  assert.equal(s.phase,'plan')
  assert.deepEqual(s.brawl,defeat.brawl)
  assert.deepEqual(s.rival,defeat.rival)
  assert.deepEqual(s.shop,defeat.shop)
  assert.throws(()=>step(s,'retake'))
  await save('fight')
  for(const {state,action,input} of pilot(s,strategy))await save(action,input,state)
  assert.equal(s.phase,'end')
  assert.equal(s.month,10)
  assert.equal(s.victory,true)
  assert.ok(s.score>0&&s.reason)
  const replay=await load().read(s.id)
  assert.deepEqual(replay.frames,JSON.parse(JSON.stringify(frames)))
  assert.throws(()=>history(replay.log.toSpliced(5,1),s.seq),/缺步/)
  const turns=replay.frames.filter(x=>x.fight?.beat===5)
  assert.ok(turns.some(x=>x.rival.boss>=0))
  for(const x of turns)assert.ok(x.fight.fx.some(e=>e.type==='twist'&&e.text===x.brawl.name))
})

test('同难度同赛程下，大乱斗沿用十个月的对手成长速度',()=>{
  const opponent=mode=>{
    const plan=step(start('quick',1,mode),'pick',0)
    return step(plan,'fight').fight.units.filter(x=>x.side===1).map(x=>[x.id,x.max,x.atk])
  }
  assert.deepEqual(opponent('brawl'),opponent('rush'))
})
