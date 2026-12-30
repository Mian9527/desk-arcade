import test from 'node:test'
import assert from 'node:assert/strict'
import {createArchive, history} from '../archive.mjs'
import {start, step} from '../rules.mjs'
import {opening,play} from './growth-plan.mjs'
import {moves,finalMove} from '../growth.mjs'

const json=value=>JSON.parse(JSON.stringify(value))
function archive(){
  const data=new Map()
  const local={
    get length(){return data.size},
    key:i=>Array.from(data.keys())[i],
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,v)
  }
  return ()=>createArchive('-test-qa-next06',local,async()=>null)
}

test('继承招式后关闭游戏，再开存档依然可以切回本命技',async()=>{
  const open=archive()
  let s=start('resume-1',905,'tour')
  const save=open()
  await save.save(null,s,'start')
  async function act(action,input){
    const prev=s
    s=step(s,action,input)
    await save.save(prev,s,action,input)
  }
  await act('pick',0)
  const [lead,mate]=s.squad
  await act('fuse',[lead.pos,mate.pos])
  const move=s.squad[0].learned[0]
  await act('switchMove',[lead.pos,move])
  s=null
  const {frames,log}=await open().read('resume-1')
  assert.equal(frames.at(-1).squad[0].moveId,move)
  assert.equal(step(frames.at(-1),'switchMove',[lead.pos,lead.id]).squad[0].moveId??lead.id,lead.id)
  assert.throws(()=>history(log.toSpliced(2,1),3),/缺步/)
  assert.throws(()=>history([log[0],log[1],log[3],log[2]],3),/损坏|顺序/)
})

test('极速出道种子 6：练至六个月后继承只因引力，同阵容换招从失利到胜出',()=>{
  function finish(s){
    s=step(s,'fight')
    while(s.phase==='battle')s=step(s,'tick')
    return s
  }
  const first=step(start('turnaround',6,'rush',0),'pick',2)
  assert.equal(first.squad[0].months,3)
  let s=step(finish(first),'next')
  s=step(step(s,'route',0),'perk',0)
  assert.equal(s.squad[0].months,6)
  s=step(s,'fuse',[17,25])
  assert.deepEqual(s.fusion.options,[21,0])
  assert.equal(s.fusion.move,0)
  s=step(step(s,'deploy',[2,27]),'deploy',[1,19])
  const result=({fight,hp,score})=>[fight.won,fight.beat,hp,score]
  assert.deepEqual(result(finish(s)),[false,27,71,50])
  assert.deepEqual(result(finish(step(s,'switchMove',[17,0]))),[true,24,93,497])
})

test('自选行程按 UID 送队友拜师，队长的融合招式保持不变',()=>{
  let s=step(start('lesson',6,'tour'),'pick',0)
  for(const turn of opening(s))s=turn.state
  const lead=s.squad[0]
  const trips=[]
  for(const {action,input,state} of play(s)){
    if(action!=='route')continue
    assert.ok(Array.isArray(input),'理发与拜师均需选择队员')
    const [slot,uid]=input
    assert.equal(slot,1)
    assert.notEqual(uid,lead.uid)
    trips.push(uid)
    const target=state.squad.find(u=>u.uid===uid)
    assert.ok(target.hair)
    if(state.month===3){
      assert.equal(target.moveId,target.learned[0])
      assert.equal(state.squad.find(u=>u.captain).moveId,lead.moveId)
      break
    }
  }
  assert.deepEqual(trips,[3,3])
})

for(const mode of ['tour','rush','daily','endless','studio']){
  test(mode+' 融合、换招、刷新续局到结算，跨块保存的每一步都能恢复',async t=>{
    const open=archive()
    let journal=open(),s=null
    const expected=[]
    async function save({state,action,input}){
      await journal.save(s,state,action,input)
      s=state
      expected.push(json(state))
    }
    // 生涯新赛程中，种子 6 可用同一套无救场操作打到第 30 月。
    const seed=mode==='tour'?6:905
    await save({state:start(mode,seed,mode),action:'start'})
    await save({state:step(s,'pick',0),action:'pick',input:0})
    for(const turn of opening(s))await save(turn)
    journal=open()
    s=(await journal.read(mode)).frames.at(-1)
    assert.deepEqual(s,expected.at(-1))
    for(const turn of play(s))await save(turn)
    s=journal=null
    const {frames,log}=await open().read(mode)
    assert.deepEqual(frames,expected)
    assert.equal(frames.at(-1).phase,'end')
    assert.ok(frames.at(-1).reason)
    const fan=log.findIndex(row=>row.action==='convert')
    assert.ok(fan>0,'至少完成一次黑粉转队')
    const final=frames.at(-1)
    if(['tour','rush','daily'].includes(mode)){
      assert.equal(final.month,mode==='tour'?30:10)
      assert.equal(final.squad.find(u=>u.captain).months,30)
      const plan=frames.findLast(frame=>frame.phase==='plan')
      const captain=plan.squad.find(u=>u.captain)
      assert.ok(moves(captain).includes(finalMove))
      assert.equal(step(plan,'switchMove',[captain.pos,finalMove]).squad.find(u=>u.captain).moveId,finalMove)
    }
    t.diagnostic(JSON.stringify({mode,seed,month:final.month,reason:final.reason,score:final.score,steps:log.length,fan}))
    const newRun=start(mode+'-2',seed,mode)
    await open().save(null,newRun,'start')
    assert.deepEqual((await open().read(mode)).frames.at(-1),final)
    assert.equal((await open().read(newRun.id)).frames.length,1)
  })
}
