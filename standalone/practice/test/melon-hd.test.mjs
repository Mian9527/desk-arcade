import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {melonFrame,melonPoses,melonClips} from '../live/melon-sprites.mjs'
import {sample} from '../showcase.mjs'
import {createLiveScore} from '../live/score.mjs'
import {partners} from '../duets.mjs'

function action(kind,pair){
  const {before,after}=sample(6,kind,pair)
  return createLiveScore(before,after).beats[0].actions[0]
}

test('瓜保熟五招共用高清原稿，所有姿势均参与播放',()=>{
  const files=JSON.parse(readFileSync(new URL('../manifest.json',import.meta.url)))
  const used=new Set(Object.values(melonClips).flat().map(([,key])=>key))
  assert.deepEqual(used,new Set(Object.keys(melonPoses)))
  assert.deepEqual(partners(6).map(p=>p.id),[6,12])
  const seen=new Set()
  for(const [key,[page,x,y,w,h,target]] of Object.entries(melonPoses)){
    const file='art/melon-hd-'+page+'.png'
    assert.ok(files.includes(file))
    if(!seen.has(page)){
      const png=readFileSync(new URL('../'+file,import.meta.url))
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1536,1024])
      seen.add(page)
    }
    assert.ok(x>=0&&y>=0&&x+w<=1536&&y+h<=1024&&h>=target*.88&&h>=860&&target*w/h<1152,key)
  }
})

test('吐籽、抛瓜、滚瓜与拍秤逐一对齐战报，听声辨瓜只敲不抛',()=>{
  const attack=action('attack'),split=action('skill'),share=action('cue')
  const tap=action('duet',6),weigh=action('duet',12)
  assert.equal(melonFrame(attack,attack.release-.001),'puff')
  assert.equal(melonFrame(attack,attack.release),'spit')
  for(const t of [.21,.44]){
    assert.equal(melonFrame(split,t*split.release),'knock')
    assert.equal(melonFrame(tap,t*.78*tap.impact),'knock')
  }
  assert.equal(melonFrame(tap,tap.impact),'hold')
  assert.equal(melonFrame(split,split.release-.001),'send')
  assert.equal(melonFrame(split,split.release),'release')
  assert.equal(melonFrame(share,.4*share.finish),'roll')
  assert.equal(melonFrame(share,.91*share.finish),'eat')
  assert.equal(melonFrame(weigh,.80*weigh.impact),'slap')
  assert.equal(melonFrame(weigh,.80*weigh.impact,true),'ready')
})
