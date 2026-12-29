import test from 'node:test'
import assert from 'node:assert/strict'
import {createArchive} from '../archive.mjs'
import {start, step} from '../rules.mjs'
import {pilot} from './pilot.mjs'

function store() {
  const map=new Map()
  return {
    get length(){return map.size},
    getItem:k=>map.get(k)??null, setItem:(k,v)=>map.set(k,v),
    key:i=>[...map.keys()][i], map
  }
}
const broken=()=>Promise.reject(new Error('backing store'))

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
