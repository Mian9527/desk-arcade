import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import {createArchive} from '../archive.mjs'
import {leaders} from '../roster.mjs'
import {pilot} from './pilot.mjs'

test('无尽获得额外救场后，按界面限制在第四拍和第五拍各按一次',()=>{
  const plan=step(start('encore',3,'endless'),'pick',0)
  const beats=[]
  for(const {state,action} of pilot(plan,{limit:33})){
    if(state.month===33&&action==='cue')beats.push(state.fight.beat)
  }
  assert.deepEqual(beats,[4,5])
})

// 不改月份、人气、战斗单位或抽签结果。每日舞台沿用 UTC+8 日期种子。
test('四种正式赛程只凭有效操作可遇到十二首领及读谱人',t=>{
  for(const [mode,interval] of Object.entries({tour:6,rush:2,daily:2,endless:5})){
    const reached=new Map()
    for(let seed=20261201;seed<=20261224&&reached.size<13;seed++){
      const first=start(mode+seed,seed,mode)
      const plan=step(first,'pick',first.daily?.leaders[0]??0)
      for(const {state:s,action} of pilot(plan,{talent:'strong',limit:interval*5})){
        if(action!=='fight')continue
        const id=s.rival.boss
        if(s.month%interval){
          assert.equal(id,-1)
          continue
        }
        assert.ok(s.fight.units.some(u=>u.side===1&&u.boss===id))
        if(!reached.has(id))reached.set(id,[seed,s.month])
        if(id===12){
          assert.equal(s.month,interval*4)
          assert.equal(seed%4,0)
        }
      }
    }
    t.diagnostic(mode+' '+JSON.stringify(Object.fromEntries(reached)))
    assert.deepEqual([...reached.keys()].sort((a,b)=>a-b),[0,1,2,3,4,5,6,7,8,9,10,11,12])
  }
})

test('六种单机模式在大考中途重开存储续局，直到结算后仅靠步骤还原每一帧',async t=>{
  const data=new Map()
  const storage={
    get length(){return data.size},
    key:i=>[...data.keys()][i],
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,v)
  }
  const open=()=>createArchive('-audit',storage,async()=>null)
  const plain=value=>JSON.parse(JSON.stringify(value))
  for(const mode of ['studio','tour','rush','daily','endless','brawl']){
    const id='run-'+mode
    let archive=open(),current=start(id,20261204,mode)
    await archive.save(null,current,'start')
    const expected=[plain(current)]
    const leader=current.daily?.leaders[0]??0
    const pick=step(current,'pick',leader)
    await archive.save(current,pick,'pick',leader)
    expected.push(plain(pick))
    current=pick
    let checkpoint
    for(const {state,action,input} of pilot(pick,{talent:'strong'})){
      const after=checkpoint?step(current,action,input):state
      await archive.save(current,after,action,input)
      expected.push(plain(state))
      current=after
      if(!checkpoint&&state.phase==='battle'&&state.rival.boss===(mode==='studio'?8:12)&&state.fight.beat===3){
        checkpoint=state.seq
        archive=open()
        current=(await archive.read(id)).frames.at(-1)
        assert.deepEqual(current,expected.at(-1))
      }
    }
    assert.ok(checkpoint,mode+' 未在第三拍恢复')
    assert.equal(current.phase,'end')
    const {frames,log}=await open().read(id)
    assert.equal(log.length,expected.length)
    for(const [i,frame] of frames.entries())assert.deepEqual(frame,expected[i],mode+' 步骤 '+i)
    t.diagnostic(mode+' 第 '+checkpoint+' 步续局，'+log.length+' 步，'+current.reason+' '+current.score+' 分')
  }
  assert.equal((await open().summaries()).length,6)
})

// 批量平衡复核时设置 PRACTICE_RIVAL_CURVE=1。固定队长与种子，按六个月分组，早退后不补虚构败场。
if(process.env.PRACTICE_RIVAL_CURVE==='1')test('十五位队长在三档难度各打完整生涯，记录实际参赛数与胜场',t=>{
  const arrivals=[]
  for(const difficulty of [0,1,2]){
    let finalists=0,victories=0
    const groups=Array.from({length:5},()=>({wins:0,games:0}))
    for(const [index,id] of leaders.entries()){
      const seed=20261201+index
      let last=step(start('curve-'+difficulty+'-'+id,seed,'tour',difficulty),'pick',id)
      for(const {state:s,action} of pilot(last,{talent:'strong'})){
        if((s.phase==='result'||s.phase==='end')&&action!=='next'){
          const row=groups[Math.floor((s.month-1)/6)]
          row.wins+=Number(s.fight.won)
          row.games++
        }
        last=s
      }
      assert.equal(last.phase,'end')
      finalists+=Number(last.month===30)
      victories+=Number(last.victory)
    }
    arrivals.push(finalists)
    t.diagnostic(JSON.stringify({difficulty,finalists,victories,groups}))
  }
  assert.ok(arrivals[0]>arrivals[1]&&arrivals[1]>arrivals[2])
})
