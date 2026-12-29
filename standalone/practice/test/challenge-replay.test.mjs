import test from 'node:test'
import assert from 'node:assert/strict'
import {createArchive,history,record} from '../archive.mjs'
import {start,step} from '../rules.mjs'
import {readAssets} from '../assets.cjs'
import {challengePilot} from './challenge-pilot.mjs'

function vault(){
  const data=new Map()
  const storage={
    get length(){return data.size},
    getItem:key=>data.get(key)??null,
    setItem:(key,value)=>data.set(key,value),
    key:i=>[...data.keys()][i]
  }
  return {data,open:()=>createArchive('-test-challenge',storage,async()=>null)}
}

test('挑战版与第八版同局号分区存储，旧版原样保留且拒绝按新规则复盘',async()=>{
  const {data,open}=vault()
  const current=start('same-id',123)
  const legacy={...current,v:8}
  delete legacy.challenge
  const key='practice-v8-test-challenge/run/'+legacy.id
  const rows=[record(null,legacy,'start')]
  const saved=JSON.stringify({info:legacy,index:0,rows})
  data.set(key,saved)
  assert.deepEqual(await open().summaries(),[])
  assert.throws(()=>history(rows,0),/版本/)
  await open().save(null,current,'start')
  assert.equal(data.get(key),saved)
  assert.deepEqual((await open().read(current.id)).frames,[current])
})

test('录像厅区分相同种子、难度下的普通与挑战局',async()=>{
  const {open}=vault()
  for(const challenge of [0,20]){
    const current=start('run-'+challenge,123,'tour',1,challenge)
    await open().save(null,current,'start')
    const info=(await open().summaries()).find(row=>row.id===current.id)
    assert.equal(info.challenge,challenge)
    assert.equal(info.difficulty,1)
  }
  assert.equal((await open().summaries()).length,2)
})

test('拒绝写入旧版或跨局拼接的步骤，最后可恢复步不前移',async()=>{
  const {open}=vault()
  const a=start('run-a',123)
  const b=start('run-b',123)
  await assert.rejects(open().save(null,{...a,v:8},'start'),/版本/)
  await open().save(null,a,'start')
  const next=step(a,'pick',0)
  await assert.rejects(open().save(b,next,'pick',0),/顺序/)
  await assert.rejects(open().save(a,{...next,seq:2},'pick',0),/顺序/)
  assert.deepEqual((await open().read(a.id)).frames,[a])
})

test('服务与单文件共用的资源清单同时带上挑战规则、选层与结局演出',()=>{
  const assets=readAssets()
  for(const file of ['challenge.mjs','challenge-ui.mjs','challenge.css']){
    assert.ok(assets.get(file)?.length,file+' 未登记')
  }
})

test('第 20 层双首领第三拍恢复，跨月通告和结算逐步一致，缺步与错序报错',async t=>{
  const {open}=vault()
  const id='tour-20'
  let archive=open(),current=start(id,20261204,'tour',0,20)
  const expected=[JSON.stringify(current)]
  await archive.save(null,current,'start')
  const pick=step(current,'pick',4)
  await archive.save(current,pick,'pick',4)
  expected.push(JSON.stringify(pick))
  current=pick
  const notices=new Set()
  let checkpoint
  for(const {action,input,state} of challengePilot(pick)){
    const next=checkpoint?step(current,action,input):state
    await archive.save(current,next,action,input)
    expected.push(JSON.stringify(state))
    current=next
    if(action==='fight')notices.add(current.embargo)
    if(!checkpoint&&current.rival.boss>=0&&current.fight?.beat===3){
      checkpoint=current.seq
      archive=open()
      current=(await archive.read(id)).frames.at(-1)
      assert.deepEqual(current,JSON.parse(expected[checkpoint]))
      const bosses=current.fight.units.filter(u=>u.side&&u.boss!=null)
      assert.equal(new Set(bosses.map(u=>u.boss)).size,2)
    }
  }
  assert.ok(checkpoint)
  assert.ok(notices.size>1)
  assert.equal(current.phase,'end')
  archive=current=null
  const {log,frames}=await open().read(id)
  assert.equal(log.length,expected.length)
  for(const [i,frame] of frames.entries())assert.deepEqual(frame,JSON.parse(expected[i]),'步骤 '+i)
  const last=frames.at(-1)
  const [info]=await open().summaries()
  assert.equal(info.challenge,20)
  assert.equal(info.reason,last.reason)
  assert.equal(info.score,last.score)
  assert.throws(()=>history(log.toSpliced(checkpoint,1),last.seq),/缺步/)
  assert.throws(()=>history(log.toSpliced(checkpoint,2,log[checkpoint+1],log[checkpoint]),last.seq),/损坏|顺序/)
  assert.throws(()=>history(log.with(checkpoint,null),last.seq),/缺步/)
  t.diagnostic('第 '+checkpoint+' 步续局，共 '+log.length+' 步，'+last.reason+' '+last.score+' 分')
})
