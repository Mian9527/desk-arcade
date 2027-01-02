import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ramFrame,ramPoses,ramClips} from '../live/ram-sprites.mjs'
import {sample} from '../showcase.mjs'
import {createLiveScore} from '../live/score.mjs'
import {partners} from '../duets.mjs'

function action(kind,pair){
  const {before,after}=sample(7,kind,pair)
  return createLiveScore(before,after).beats[0].actions[0]
}

test('藤歌儿五招共用高清原稿，所有姿势均参与播放',()=>{
  const files=JSON.parse(readFileSync(new URL('../manifest.json',import.meta.url)))
  const used=new Set(Object.values(ramClips).flat().map(([,key])=>key))
  used.add('beat')
  assert.deepEqual(used,new Set(Object.keys(ramPoses)))
  assert.deepEqual(partners(7).map(p=>p.id),[7,13])
  const seen=new Set()
  for(const [key,[page,x,y,w,h,target,mx,my]] of Object.entries(ramPoses)){
    const file='art/ram-hd-'+page+'.png'
    assert.ok(files.includes(file))
    if(!seen.has(page)){
      const png=readFileSync(new URL('../'+file,import.meta.url))
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1536,1024])
      seen.add(page)
    }
    assert.ok(x>=0&&y>=0&&x+w<=1536&&y+h<=1024&&h>=target*.75&&h>=720&&target*w/h<1152,key)
    assert.ok(mx>x&&mx<x+w&&my>y&&my<y+h,key)
  }
})

test('金角歌喉对齐出手，草浪与白翼对齐命中，三次喊拍跟随拳击，左右声道轮唱',()=>{
  const attack=action('attack'),skill=action('skill'),cue=action('cue')
  const boxing=action('duet',7),stereo=action('duet',13)
  assert.equal(ramFrame(attack,attack.release*.6),'inhale')
  assert.equal(ramFrame(attack,attack.release),'roar')
  assert.equal(ramFrame(skill,skill.impact),'spread')
  assert.equal(ramFrame(cue,cue.impact),'high')
  assert.equal(boxing.boxing.length,3)
  for(const h of boxing.boxing)assert.equal(ramFrame(boxing,boxing.start+h.at),'beat')
  for(const [t,key] of [[.15,'listen'],[.33,'call'],[.44,'listen'],[.52,'call'],[.60,'sing'],[.65,'spread']])
    assert.equal(ramFrame(stereo,t*stereo.impact/.65),key)
  assert.equal(ramFrame(cue,cue.impact,true),'ready')
})
