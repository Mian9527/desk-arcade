import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sample} from '../showcase.mjs'
import {createLiveScore} from '../live/score.mjs'
import {vocalFrame,vocalPoses,vocalClips} from '../live/vocal-sprites.mjs'
import {partners} from '../duets.mjs'

test('赛博主唱高清姿势覆盖全部帧位，裁切区域与麦头不越界',()=>{
  const files=JSON.parse(readFileSync(new URL('../manifest.json',import.meta.url)))
  const poses=Object.values(vocalClips).flat()
  assert.equal(poses.length,46)
  assert.deepEqual(new Set(poses),new Set(Object.keys(vocalPoses)))
  assert.equal(vocalClips.encore[4],vocalClips.triple[6])
  const seen=new Set()
  for(const [name,[page,x,y,w,h,target,mx,my]] of Object.entries(vocalPoses)){
    const path='art/vocal-hd-'+page+'.png'
    assert.ok(files.includes(path))
    if(!seen.has(page)){
      const png=readFileSync(new URL('../'+path,import.meta.url))
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1536,1024])
      seen.add(page)
    }
    assert.ok(x>=0&&y>=0&&x+w<=1536&&y+h<=1024&&h>=800&&w*target/h<1152,name)
    assert.ok(mx>x&&my>y&&mx<x+w&&my<y+h,name)
  }
})

test('赛博主唱按战报定位举麦、递麦和两组合拍，回拖及简化模式不串帧',()=>{
  assert.deepEqual(partners(2).map(p=>p.id),[2,10])
  for(const [kind,pair,name] of [['attack',null,'attack'],['skill',null,'concert'],['cue',null,'encore'],['duet',2,'triple'],['duet',10,'song']]){
    const {before,after}=sample(2,kind,pair)
    const a=createLiveScore(before,after).beats[0].actions[0]
    const frames=new Set()
    for(let t=a.start;t<a.finish;t+=.005){
      const [clip,index]=vocalFrame(a,t)
      assert.equal(clip,name)
      frames.add(index)
    }
    assert.equal(frames.size,8,name)
    assert.equal(vocalFrame(a,a.finish)[0],'idle')
    assert.deepEqual(vocalFrame(a,a.start),[name,0])
    assert.deepEqual(vocalFrame(a,a.impact,true),['idle',0])
  }
})
