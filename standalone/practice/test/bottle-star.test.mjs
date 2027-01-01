import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {printPath,printTier,printKey,loadPrint} from '../live/prints.mjs'

const BOTTLE_ID=5
const NEXT_ID=12
const STAR1_PATH='art/u5.webp'
const STAR2_PATH='art/bottle-2.webp'
const STAR3_PATH='art/bottle-3.webp'
const STARS=[1,2,3]

function readManifest(){
  return JSON.parse(readFileSync(new URL('../manifest.json',import.meta.url),'utf8'))
}

function makeAsset(){
  return class Asset{
    decode(){
      this.decoded=true
      return Promise.resolve()
    }
  }
}

test('歌瓶一星印刷路径为 art/u5.webp',()=>{
  assert.equal(printPath(BOTTLE_ID),STAR1_PATH)
  assert.equal(printPath(BOTTLE_ID,1),STAR1_PATH)
})

test('歌瓶二三星印刷路径为 art/bottle-2.webp 与 art/bottle-3.webp',()=>{
  assert.equal(printPath(BOTTLE_ID,2),STAR2_PATH)
  assert.equal(printPath(BOTTLE_ID,3),STAR3_PATH)
  assert.notEqual(printPath(BOTTLE_ID,2),printPath(BOTTLE_ID,1))
  assert.notEqual(printPath(BOTTLE_ID,3),printPath(BOTTLE_ID,1))
  assert.notEqual(printPath(BOTTLE_ID,2),printPath(BOTTLE_ID,3))
})

test('歌瓶非二三星印刷路径回落到 art/u5.webp',()=>{
  for(const star of [0,4,1.5,undefined,null,'2'])
    assert.equal(printPath(BOTTLE_ID,star),STAR1_PATH,String(star))
})

test('歌瓶 printTier 保留二三星并在其余星级回落到 1',()=>{
  assert.equal(printTier({id:BOTTLE_ID,star:1}),1)
  assert.equal(printTier({id:BOTTLE_ID,star:2}),2)
  assert.equal(printTier({id:BOTTLE_ID,star:3}),3)
  assert.equal(printTier({id:BOTTLE_ID}),1)
  assert.equal(printTier({id:BOTTLE_ID,star:0}),1)
  assert.equal(printTier({id:BOTTLE_ID,star:4}),1)
  assert.equal(printTier({id:NEXT_ID,star:2}),1)
  assert.equal(printTier({id:NEXT_ID,star:3}),1)
})

test('歌瓶 printKey 三档缓存隔离，一星回落键仍为角色编号',()=>{
  assert.equal(printKey(BOTTLE_ID,1),BOTTLE_ID)
  assert.equal(printKey(BOTTLE_ID,2),BOTTLE_ID+':2')
  assert.equal(printKey(BOTTLE_ID,3),BOTTLE_ID+':3')
  const keys=STARS.map(star=>printKey(BOTTLE_ID,printTier({id:BOTTLE_ID,star})))
  assert.deepEqual(keys,[BOTTLE_ID,BOTTLE_ID+':2',BOTTLE_ID+':3'])
  assert.equal(new Set(keys).size,3)
  assert.equal(printKey(BOTTLE_ID,printTier({id:BOTTLE_ID,star:1})),BOTTLE_ID)
  assert.equal(printKey(BOTTLE_ID,printTier({id:BOTTLE_ID,star:4})),BOTTLE_ID)
  assert.equal(printKey(NEXT_ID,printTier({id:NEXT_ID,star:3})),NEXT_ID)
})

test('manifest.json 含歌瓶二三星资源 art/bottle-2.webp 与 art/bottle-3.webp',()=>{
  const files=readManifest()
  assert.ok(files.includes(STAR1_PATH),STAR1_PATH)
  assert.ok(files.includes(STAR2_PATH),STAR2_PATH)
  assert.ok(files.includes(STAR3_PATH),STAR3_PATH)
})

test('歌瓶 loadPrint 按星级加载三档印刷面',async()=>{
  const Asset=makeAsset()
  const urls={
    [STAR1_PATH]:'blob:bottle-1',
    [STAR2_PATH]:'blob:bottle-2',
    [STAR3_PATH]:'blob:bottle-3'
  }
  const one=await loadPrint(BOTTLE_ID,urls,Asset)
  const two=await loadPrint(BOTTLE_ID,urls,Asset,2)
  const three=await loadPrint(BOTTLE_ID,urls,Asset,3)
  assert.equal(one.src,'blob:bottle-1')
  assert.equal(two.src,'blob:bottle-2')
  assert.equal(three.src,'blob:bottle-3')
  assert.equal(one.decoded,true)
  assert.equal(two.decoded,true)
  assert.equal(three.decoded,true)
})
