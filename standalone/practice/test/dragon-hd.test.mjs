import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {dragonFrame,dragonPoses,dragonClips} from '../live/dragon-sprites.mjs'
import {sample} from '../showcase.mjs'
import {createLiveScore} from '../live/score.mjs'
import {partners} from '../duets.mjs'

function action(kind,pair){
  const {before,after}=sample(8,kind,pair)
  return createLiveScore(before,after).beats[0].actions[0]
}

test('橙龙六招共用高清原稿，所有姿势均参与播放',()=>{
  const files=JSON.parse(readFileSync(new URL('../manifest.json',import.meta.url)))
  const used=new Set(Object.values(dragonClips).flat().map(([,key])=>key))
  assert.deepEqual(used,new Set(Object.keys(dragonPoses)))
  assert.deepEqual(partners(8).map(p=>p.id),[8,34,35])
  const seen=new Set()
  for(const [key,[page,x,y,w,h,target]] of Object.entries(dragonPoses)){
    const file='art/dragon-hd-'+page+'.png'
    assert.ok(files.includes(file))
    if(!seen.has(page)){
      const png=readFileSync(new URL('../'+file,import.meta.url))
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1536,1024])
      seen.add(page)
    }
    assert.ok(x>=0&&y>=0&&x+w<=1536&&y+h<=1024&&h>=target*.75&&h>=720&&target*w/h<1152,key)
  }
})

test('直拳、响指和三组合拍以实际战报为准，单次重拍不补上勾拳',()=>{
  for(const kind of ['attack','skill']){
    const a=action(kind)
    assert.equal(dragonFrame(a,a.impact),'strike')
    assert.equal(dragonFrame(a,a.impact,true),'ready')
  }
  const cue=action('cue'),team=action('duet',8),foam=action('duet',34),film=action('duet',35)
  assert.equal(dragonFrame(cue,cue.release+.001),'snap')
  assert.equal(dragonFrame(team,team.impact),'cross')
  assert.equal(dragonFrame(foam,foam.impact*.35),'offer')
  assert.deepEqual(film.takes.map(h=>dragonFrame(film,film.at[h.i])),['strike','uppercut'])
  const once={...film,takes:film.takes.slice(0,1)}
  for(let t=0;t<once.finish;t+=.01)assert.notEqual(dragonFrame(once,t),'uppercut')
})
