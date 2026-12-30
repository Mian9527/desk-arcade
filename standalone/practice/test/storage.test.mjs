import test from 'node:test'
import assert from 'node:assert/strict'
import {createArchive} from '../archive.mjs'
import {start, step} from '../rules.mjs'
import {pilot} from './pilot.mjs'
import {deriveCollection, openingOptions} from '../collection.mjs'

function store() {
  const map=new Map()
  return {
    get length(){return map.size},
    getItem:k=>map.get(k)??null, setItem:(k,v)=>map.set(k,v),
    key:i=>[...map.keys()][i], map
  }
}
const broken=()=>Promise.reject(new Error('backing store'))

test('收藏上线前的 v9 录像续玩至结算，新局携带话筒，反复读档与复盘不重复领奖',async()=>{
  const storage=store()
  const open=()=>createArchive('-legacy',storage,broken)
  // 第八步版本实际写入的开局行。保留原校验值，避免用新规则生成旧档。
  const row={id:'legacy',n:0,v:9,action:'start',input:0,delta:[{
    v:9,game:'practice',sides:['player','cpu'],id:'legacy',seed:321,initial:321,mode:'rush',
    difficulty:0,challenge:0,phase:'pick',month:1,seq:0,serial:0,hp:100,score:0,gold:10,xp:0,
    cap:3,squad:[],bag:[],perks:[],shop:[],locked:false,free:0,streak:0,wins:0,bosses:0,losses:0,
    found:0,retake:false,merges:0,crafts:0,rolls:0,earned:0,awards:[]},[]],check:3870121013}
  storage.setItem('practice-v9-legacy/run/legacy',JSON.stringify({info:{id:'legacy',seq:0},index:0,rows:[row]}))
  async function finish(first,leader){
    const archive=open()
    let prev=step(first,'pick',leader)
    const frames=[first,prev]
    await archive.save(first,prev,'pick',leader)
    for(const {state,action,input} of pilot(prev)){
      await archive.save(prev,state,action,input)
      frames.push(state)
      prev=state
    }
    assert.equal(prev.phase,'end')
    const replay=await open().read(first.id)
    assert.deepEqual(replay.frames,JSON.parse(JSON.stringify(frames)))
    return replay.log[0].input
  }
  assert.equal(await finish((await open().read('legacy')).frames[0],0),0)
  const options=openingOptions(await open().summaries(),1)
  assert.ok(options.buddies.some(b=>b.id===0))
  assert.ok(options.gears.some(g=>g.id===2))
  assert.ok(options.tactics.some(t=>t.id==='audition'))
  const selection={buddy:0,gear:2,tactic:'audition'}
  const next=start('next',321,'rush',0,0,selection)
  await open().save(null,next,'start')
  const resumed=(await open().read('next')).frames[0]
  const picked=step(resumed,'pick',1)
  assert.deepEqual(picked.bag,[0,2])
  assert.equal(picked.squad[1].id,0)
  assert.equal(picked.shop[0],0)
  assert.equal(picked.gold,8)
  assert.equal(picked.free,1)
  assert.deepEqual(await finish(resumed,1),selection)
  const before=deriveCollection(await open().summaries())
  for(const id of ['legacy','next','next'])await open().read(id)
  assert.deepEqual(deriveCollection(await open().summaries()),before)
})

test('IndexedDB 不可用时，刷新后能找到旧局和另开局，恢复跨块录像，重复写不覆盖',async()=>{
  const storage=store()
  const open=()=>createArchive('-test-a',storage,broken)
  const archive=open()
  const first=start('20260101-1',321,'rush')
  let prev=step(first,'pick',0)
  const frames=[first,prev]
  await archive.save(null,first,'start')
  await archive.save(first,prev,'pick',0)
  await assert.rejects(()=>open().save(first,prev,'pick',0),/其他页面/)
  for(const {state,action,input} of pilot(prev)){
    await archive.save(prev,state,action,input)
    prev=state
    frames.push(prev)
  }
  const next=start('20260101-2',1,'tour')
  await open().save(null,next,'start')
  const loaded=await open().read(prev.id)
  assert.equal(loaded.frames.at(-1).phase,'end')
  assert.deepEqual(loaded.frames,JSON.parse(JSON.stringify(frames)))
  assert.equal((await open().summaries()).length,2)
  assert.equal((await createArchive('-test-b',storage,broken).summaries()).length,0)
  storage.map.delete(storage.key(1))
  await assert.rejects(()=>open().read(prev.id),/缺步/)
})

test('数据库仍在启动时也能及时开局，恢复可用后两种本地存档都在',async()=>{
  const storage=store()
  let succeed
  const pending=new Promise(resolve=>{succeed=resolve})
  const old=createArchive('-isolated',storage,()=>pending)
  const first=start('20260101-3',321,'tour')
  const timeout=new Promise(resolve=>setTimeout(()=>resolve('timeout'),650))
  assert.notEqual(await Promise.race([old.save(null,first,'start'),timeout]),'timeout')
  assert.equal((await old.read(first.id)).frames.length,1)
  const info={id:'previous'}
  succeed({transaction:()=>({objectStore:()=>({getAll(){
    const req={result:[info]}
    queueMicrotask(()=>req.onsuccess())
    return req
  }})})})
  assert.deepEqual((await old.summaries()).map(row=>row.id),[info.id,first.id])
  await old.save(first,step(first,'pick',0),'pick',0)
  assert.equal((await old.read(first.id)).frames.length,2)
})
