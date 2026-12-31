import test from 'node:test'
import assert from 'node:assert/strict'
import {dailyPlan,leaders,standing,bench} from '../roster.mjs'
import {dailyRank,dailyTickets,createArchive,history} from '../archive.mjs'
import {start,step} from '../rules.mjs'
import {pilot} from './pilot.mjs'

test('一周轮换七种规则，日签限定三名队长，难度和开局不能自选',()=>{
  const rules=new Set(),roster=new Set()
  for(let seed=20261224;seed<=20261230;seed++){
    const daily=dailyPlan(seed)
    rules.add(daily.key)
    assert.equal(new Set(daily.leaders).size,3)
    const first=start('daily',seed,'daily')
    assert.deepEqual(first.daily,daily)
    assert.deepEqual(start('again',seed,'daily').daily,daily)
    for(const id of daily.leaders){
      roster.add(id)
      assert.equal(step(first,'pick',id).leader,id)
    }
    assert.throws(()=>step(first,'pick',leaders.find(id=>!daily.leaders.includes(id))),/队长/)
    assert.throws(()=>start('hard',seed,'daily',1),/难度/)
    assert.throws(()=>start('custom',seed,'daily',0,0,{gear:1}),/开局/)
    assert.equal(start('normal',seed,'tour').daily,undefined)
  }
  assert.equal(rules.size,7)
  assert.deepEqual(roster,new Set(leaders))
  assert.equal(dailyPlan(20260229),null)
  assert.equal(dailyPlan(20261301),null)
})

test('七份日签都能通过正常布阵同时触发赛制补贴和当局目标',()=>{
  const subsidy={quiet:4,short:5,broke:0,bench:3,gear:2,risk:5,solo:4}
  for(let seed=20261224;seed<=20261230;seed++){
    const first=start('goal',seed,'daily')
    const {key,leaders}=first.daily
    let s=step(first,'pick',leaders[0])
    const play=(action,input)=>{s=step(s,action,input)}
    if(key==='broke')while(s.gold)play('reroll')
    if(key==='bench')for(let i=1;i<5&&s.squad.filter(u=>bench(u.pos)).length<3;i++)play('buy',i)
    if(key==='risk')play('challenge')
    if(key==='short')play('train')
    const firstMonth=['broke','bench','risk'].includes(key)
    for(let month=1;month<=(firstMonth?1:2);month++){
      if(!firstMonth){
        for(const {state,action} of pilot(s,{talent:'strong'})){
          if(action==='fight')break
          s=state
        }
      }
      const team=standing(s)
      if(key==='short'&&team.length===s.cap)play('move',[team.at(-1).pos,55])
      if(key==='solo'){
        const cells=[0,16,32,2,18,34]
        for(const [i,u] of team.entries())if(u.pos!==cells[i])play('move',[u.pos,cells[i]])
      }
      if(key==='gear'&&month===2){
        play('remove',[team.find(u=>u.gear.length===2).pos,1])
        play('equip',[s.bag.length-1,team.find(u=>!u.gear.length).pos])
      }
      play('fight')
      while(s.phase==='battle')play(s.fight.beat===4&&s.fight.cues&&key!=='quiet'?'cue':'tick')
      if(!firstMonth&&month===1)assert.equal(s.dailyClaimed,false,key)
    }
    assert.equal(s.pay.dailyReward,s.daily.reward,key)
    assert.equal(s.pay.dailyExtra,key==='broke'?'免费刷新 ×2':subsidy[key]+' 金',key)
    if(key==='broke')assert.equal(s.free,2)
  }
})

test('每日局连续两月加演获胜，领奖后重开存储，通关整局逐步回放不重复发奖',async t=>{
  const data=new Map()
  const storage={get length(){return data.size},key:i=>[...data.keys()][i],
    getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}
  const open=()=>createArchive('-daily',storage,async()=>null)
  const plain=value=>JSON.parse(JSON.stringify(value))
  const id='daily-risk',seed=20261229
  let archive=open(),s=start(id,seed,'daily')
  assert.equal(s.daily.key,'risk')
  await archive.save(null,s,'start')
  const expected=[plain(s)]
  async function play(action,input=0){
    const previous=s
    s=step(previous,action,input)
    await archive.save(previous,s,action,input)
    expected.push(plain(s))
  }
  await play('pick',1)
  for(let month=1;month<=2;month++){
    await play('challenge')
    for(const {state,action,input} of pilot(s,{talent:'strong'})){
      const previous=s
      await play(action,input)
      assert.deepEqual(plain(s),plain(state))
      if(previous.phase==='battle'&&s.phase==='result'&&s.month<=2){
        assert.ok(s.fight.won&&s.risk&&s.dailyClaimed)
        const first=s.month===1
        assert.equal(s.pay.dailyReward,first?s.daily.reward:undefined)
        const points=100+(48-s.fight.beat)*3+150+(first?200:300)
        assert.equal(s.pay.score,points)
        assert.equal(s.score-previous.score,points)
        assert.equal(s.gold-previous.gold,s.pay.total)
        assert.equal(s.pay.extra,1+5+(first?2+8:4+4))
      }
      if(month===1&&s.phase==='plan'&&s.month===2){
        archive=open()
        s=(await archive.read(id)).frames.at(-1)
        assert.equal(s.dailyClaimed,true)
        assert.deepEqual(dailyRank(await archive.summaries(),seed),[])
        break
      }
    }
  }
  assert.equal(s.phase,'end')
  assert.equal(s.month,10)
  assert.equal(s.victory,true)
  assert.equal(s.risksWon,2)
  const {frames,log}=await open().read(id)
  assert.deepEqual(frames,expected)
  assert.throws(()=>history(log.toSpliced(3,1),s.seq))
  const rows=await open().summaries()
  assert.deepEqual(dailyTickets(rows),[seed])
  assert.deepEqual(dailyRank(rows,seed).map(r=>[r.id,r.score]),[[id,s.score]])
  t.diagnostic('每日通关共 '+log.length+' 步，'+s.score+' 分')
})

test('本机日榜按开局日期取前五，同日重复通关只收一张票，退赛、旧局、未结算均不计入',()=>{
  const seed=20261230
  const row={mode:'daily',phase:'end',initial:seed,daily:true,victory:true,score:999}
  const rows=[
    {...row,id:'退赛',reason:'主动退赛'},{...row,id:'旧局',daily:undefined},
    {...row,id:'生涯',mode:'tour'},{...row,id:'未结算',phase:'result'},
    {...row,id:'昨天',initial:seed-1},{...row,id:'失利',victory:false,score:180},
    ...[140,150,175,160,160].map((score,i)=>({...row,score,id:'run'+i}))
  ]
  const original=structuredClone(rows)
  assert.deepEqual(dailyRank(rows,seed).map(r=>r.id),['失利','run2','run3','run4','run1'])
  assert.deepEqual(dailyTickets(rows),[seed,seed-1])
  assert.deepEqual(rows,original)
})
