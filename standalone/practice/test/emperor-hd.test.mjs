import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {kingPoses,kingClips,eggOrigin} from '../live/emperor-sprites.mjs'
import {eggRelease} from '../live/motion.mjs'

test('鸡皇的高清姿势共用原稿，全部帧位有对应裁切区',()=>{
  const assets=JSON.parse(readFileSync(new URL('../manifest.json',import.meta.url)))
  const refs=Object.values(kingClips).flat()
  assert.equal(refs.length,54)
  assert.deepEqual(new Set(refs),new Set(Object.keys(kingPoses)))
  assert.equal(kingClips.attack[0],kingClips.idle[0])
  assert.equal(kingClips.attack[7],kingClips.idle[0])
  const pages=new Map()
  for(const [key,[page,x,y,w,h]] of Object.entries(kingPoses)){
    const path='art/emperor-hd-'+page+'.png'
    assert.ok(assets.includes(path),key)
    if(!pages.has(page)){
      const png=readFileSync(new URL('../'+path,import.meta.url))
      pages.set(page,[png.readUInt32BE(16),png.readUInt32BE(20)])
    }
    const [width,height]=pages.get(page)
    assert.ok(width>=1536&&height>=1024&&h>=750&&w>=600,key)
    assert.ok(x>=0&&y>=0&&x+w<=width&&y+h<=height,key)
  }
})

test('蓄力光圈随挥杖移动，金蛋飞行后出手点不再跟随收杖',()=>{
  const origin=eggOrigin(eggRelease,1)
  assert.ok(origin[0]>.25&&origin[1]>.4)
  assert.notDeepEqual(eggOrigin(0,1),origin)
  assert.deepEqual(eggOrigin(.58,1),origin)
})
