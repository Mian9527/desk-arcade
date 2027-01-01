import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {printPath,printTier,printKey} from '../live/prints.mjs'

const ID=10,NEXT=12,W=640,H=848,S1='showcase3d/arena/prints/u10.png',S2='art/shell-2.webp',S3='art/shell-3.webp'
const STARS=[1,2,3],UP=[0,1,2,3,4,5,6,7,8,9,10,11]

/** 读取练习场资源清单。@returns {string[]} 路径列表。JSON 非法时抛出语法错误。 */
function readManifest(){
  return JSON.parse(readFileSync(new URL('../manifest.json',import.meta.url),'utf8'))
}

/**
 * 读取 WebP 画布宽高。
 * @param {string} rel 相对练习场根目录的 WebP 路径。
 * @returns {[number,number]} 宽和高（像素）。文件缺失或头损坏时抛出错误。
 */
function webpSize(rel){
  const b=readFileSync(new URL('../'+rel,import.meta.url)),tag=b.toString('ascii',12,16)
  assert.equal(b.toString('ascii',0,4)+b.toString('ascii',8,12),'RIFFWEBP',rel)
  if(tag==='VP8X')return [1+b.readUIntLE(24,3),1+b.readUIntLE(27,3)]
  if(tag==='VP8 ')return [b.readUInt16LE(26)&0x3fff,b.readUInt16LE(28)&0x3fff]
  if(tag==='VP8L'){const n=b.readUInt32LE(21);return [(n&0x3fff)+1,((n>>14)&0x3fff)+1]}
  assert.fail(rel+' '+tag)
}

test('蛋壳仔路径、一星回落、printTier 与仅 id0..11 切星',()=>{
  assert.equal(printPath(ID),S1)
  assert.equal(printPath(ID,1),S1)
  assert.equal(printPath(ID,2),S2)
  assert.equal(printPath(ID,3),S3)
  for(const star of [0,4,1.5,undefined,null,'2'])assert.equal(printPath(ID,star),S1,String(star))
  assert.equal(printTier({id:ID,star:1}),1)
  assert.equal(printTier({id:ID}),1)
  assert.equal(printTier({id:ID,star:0}),1)
  assert.equal(printTier({id:ID,star:4}),1)
  for(const id of UP){assert.equal(printTier({id,star:2}),2,String(id));assert.equal(printTier({id,star:3}),3,String(id))}
  assert.equal(printTier({id:NEXT,star:2}),1)
  assert.equal(printTier({id:NEXT,star:3}),1)
  for(const u of [{id:ID,star:2,chick:true},{id:ID,star:3,chick:true},{id:ID,star:2,summon:true},{id:ID,star:3,summon:true}])assert.equal(printTier(u),1)
})

test('蛋壳仔 printKey 三档隔离，一星回落键仍为角色编号',()=>{
  const keys=STARS.map(star=>printKey(ID,printTier({id:ID,star})))
  assert.deepEqual(keys,[ID,ID+':2',ID+':3'])
  assert.equal(new Set(keys).size,3)
  assert.equal(printKey(ID,printTier({id:ID,star:4})),ID)
  assert.equal(printKey(NEXT,printTier({id:NEXT,star:3})),NEXT)
})

test('manifest 与 WebP 尺寸覆盖蛋壳仔二三星',()=>{
  assert.deepEqual(webpSize(S2),[W,H])
  assert.deepEqual(webpSize(S3),[W,H])
  const files=readManifest()
  for(const p of [S1,S2,S3])assert.ok(files.includes(p),p)
})
