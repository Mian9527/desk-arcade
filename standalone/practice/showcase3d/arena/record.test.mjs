import assert from 'node:assert/strict'
import {test} from 'node:test'
import {buildMatch} from '../match.mjs'
import {openRecording} from './record.mjs'

function vault(){
  const files=new Map()
  return {getItem:k=>files.get(k)??null,setItem:(k,s)=>files.set(k,s),files}
}

test('独立录像保存完整 8 对 8 对局，刷新只读原步骤，验收隔离空间不会读写主记录',()=>{
  const store=vault()
  const first=openRecording(store)
  const data=JSON.parse(store.getItem(first.key))
  assert.equal(data.mode,'mirror-8v8')
  assert.equal(data.initial.units.length,16)
  assert.equal(data.frames.length,data.result.beat)
  assert.equal(first.match.frames.flatMap(f=>f.actions).filter(a=>a.type==='cast').length,29)
  const restored=openRecording(store)
  assert.equal(restored.saved,true)
  assert.equal(restored.replayed,true)
  assert.deepEqual(restored.match,JSON.parse(JSON.stringify(buildMatch(23))))
  const other=openRecording(store,'qa-stage')
  assert.notEqual(first.key,other.key)
  assert.equal(store.files.size,2)
})

test('损坏或缺拍时明确报错并保留原记录，不能将补演内容算作真实录像',()=>{
  const store=vault()
  const {key}=openRecording(store)
  const original=store.getItem(key)
  for(const edit of [data=>data.frames.splice(2,1),data=>data.rules++,data=>data.frames[0].actions.reverse()]){
    const data=JSON.parse(original)
    edit(data)
    store.setItem(key,JSON.stringify(data))
    assert.throws(()=>openRecording(store),/录像/)
    assert.equal(store.getItem(key),JSON.stringify(data))
  }
  store.setItem(key,'{')
  assert.throws(()=>openRecording(store),/录像/)
})
test('本地存储不可写或不可读时允许临时观战并明确告知未保存',()=>{
  function denied(){throw Error('存储不可用')}
  for(const store of [{getItem:denied},{getItem:()=>null,setItem:denied},null]){
    const rec=openRecording(store)
    assert.equal(rec.saved,false)
    assert.equal(rec.replayed,false)
    assert.equal(rec.match.result.beat,18)
  }
})
