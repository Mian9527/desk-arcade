import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {printPath,printTier,printKey} from '../live/prints.mjs'

const MELON_ID=6
const NEXT_ID=12
const STAR1_PATH='art/u6.webp'
const STAR2_PATH='art/melon-2.webp'
const STAR3_PATH='art/melon-3.webp'
const STARS=[1,2,3]

/**
 * 读取练习场资源清单。
 * @returns {string[]} 资源相对路径列表。清单不是合法 JSON 时抛出语法错误。
 */
function readManifest(){
  return JSON.parse(readFileSync(new URL('../manifest.json',import.meta.url),'utf8'))
}

test('瓜保熟一星印刷路径为 art/u6.webp',()=>{
  assert.equal(printPath(MELON_ID),STAR1_PATH)
  assert.equal(printPath(MELON_ID,1),STAR1_PATH)
})

test('瓜保熟二三星印刷路径为 art/melon-2.webp 与 art/melon-3.webp',()=>{
  assert.equal(printPath(MELON_ID,2),STAR2_PATH)
  assert.equal(printPath(MELON_ID,3),STAR3_PATH)
  assert.notEqual(printPath(MELON_ID,2),printPath(MELON_ID,1))
  assert.notEqual(printPath(MELON_ID,3),printPath(MELON_ID,1))
  assert.notEqual(printPath(MELON_ID,2),printPath(MELON_ID,3))
})

test('瓜保熟非二三星印刷路径回落到 art/u6.webp',()=>{
  for(const star of [0,4,1.5,undefined,null,'2'])
    assert.equal(printPath(MELON_ID,star),STAR1_PATH,String(star))
})

test('瓜保熟 printTier 保留二三星并在其余星级回落到 1',()=>{
  assert.equal(printTier({id:MELON_ID,star:1}),1)
  assert.equal(printTier({id:MELON_ID,star:2}),2)
  assert.equal(printTier({id:MELON_ID,star:3}),3)
  assert.equal(printTier({id:MELON_ID}),1)
  assert.equal(printTier({id:MELON_ID,star:0}),1)
  assert.equal(printTier({id:MELON_ID,star:4}),1)
  assert.equal(printTier({id:NEXT_ID,star:2}),1)
  assert.equal(printTier({id:NEXT_ID,star:3}),1)
})

test('瓜保熟 printKey 三档缓存隔离，一星回落键仍为角色编号',()=>{
  assert.equal(printKey(MELON_ID,1),MELON_ID)
  assert.equal(printKey(MELON_ID,2),MELON_ID+':2')
  assert.equal(printKey(MELON_ID,3),MELON_ID+':3')
  const keys=STARS.map(star=>printKey(MELON_ID,printTier({id:MELON_ID,star})))
  assert.deepEqual(keys,[MELON_ID,MELON_ID+':2',MELON_ID+':3'])
  assert.equal(new Set(keys).size,3)
  assert.equal(printKey(MELON_ID,printTier({id:MELON_ID,star:1})),MELON_ID)
  assert.equal(printKey(MELON_ID,printTier({id:MELON_ID,star:4})),MELON_ID)
  assert.equal(printKey(NEXT_ID,printTier({id:NEXT_ID,star:3})),NEXT_ID)
})

test('manifest.json 含瓜保熟二三星资源 art/melon-2.webp 与 art/melon-3.webp',()=>{
  const files=readManifest()
  assert.ok(files.includes(STAR1_PATH),STAR1_PATH)
  assert.ok(files.includes(STAR2_PATH),STAR2_PATH)
  assert.ok(files.includes(STAR3_PATH),STAR3_PATH)
})
