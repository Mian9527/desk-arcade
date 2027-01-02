import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {horseFrame,horsePoses,horseClips} from '../live/horse-sprites.mjs'
import {sample} from '../showcase.mjs'
import {createLiveScore} from '../live/score.mjs'
import {partners} from '../duets.mjs'

function action(kind,pair){
  const {before,after}=sample(3,kind,pair)
  return createLiveScore(before,after).beats[0].actions[0]
}

test('马抱锅六招共用高清原稿，每个腕点位于本帧内部',()=>{
  const files=JSON.parse(readFileSync(new URL('../manifest.json',import.meta.url)))
  const used=new Set(Object.values(horseClips).flat().map(([,key])=>key))
  assert.deepEqual(used,new Set(Object.keys(horsePoses)))
  assert.deepEqual(partners(3).map(p=>p.id),[3,11,36])
  const seen=new Set()
  for(const [key,[page,x,y,w,h,target,lx,ly,rx,ry]] of Object.entries(horsePoses)){
    const file='art/horse-hd-'+page+'.png'
    assert.ok(files.includes(file))
    if(!seen.has(page)){
      const png=readFileSync(new URL('../'+file,import.meta.url))
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1536,1024])
      seen.add(page)
    }
    assert.ok(x>=0&&y>=0&&x+w<=1536&&y+h<=1024&&h>=900&&target*w/h<1152,key)
    for(const [cx,cy] of [[lx,ly],[rx,ry]])assert.ok(cx>x&&cx<x+w&&cy>y&&cy<y+h,key)
  }
})

test('复读只改变五鞭的节奏，回拖和截断不增加出手',()=>{
  const whip=action('skill'),snap=action('duet',3)
  const hits=['high','punch','sweep','split','slam']
  assert.deepEqual(whip.whip.map(h=>horseFrame(whip,whip.start+h.at*(whip.finish-whip.start))),hits)
  assert.deepEqual(snap.snap.whips.map(h=>horseFrame(snap,snap.start+h.at)),hits)
  assert.equal(horseFrame(whip,.75*whip.finish),'lift')
  for(const n of [1,2,3,4]){
    const cut={...whip,whip:whip.whip.slice(0,n)}
    for(let t=cut.whip.at(-1).at+.03;t<1;t+=.01)
      assert.ok(['guard','ready'].includes(horseFrame(cut,t*cut.finish)))
  }
})

test('普攻双拳交替，救场与两组合拍复用推掌，简化表现回到站姿',()=>{
  const attack=action('attack')
  assert.equal(horseFrame(attack,.333*attack.impact/.6),'jab')
  assert.equal(horseFrame(attack,attack.impact),'punch')
  for(const [a,t] of [[action('cue'),.78],[action('duet',11),.64],[action('duet',36),.26]]){
    assert.equal(horseFrame(a,t),'push')
    assert.equal(horseFrame(a,t,true),'ready')
  }
})
