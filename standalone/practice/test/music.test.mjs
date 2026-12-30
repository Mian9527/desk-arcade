import {test} from 'node:test'
import assert from 'node:assert/strict'
import {music} from '../music.mjs'

const tracks=[]
globalThis.Audio=class {
  paused=true
  plays=0
  constructor(src){this.src=src;tracks.push(this)}
  async play(){this.paused=false;this.plays++}
  pause(){this.paused=true}
}

test('静音开场不加载，音量变化不重播，暂停后从原处继续循环',()=>{
  music({mute:true})
  assert.equal(tracks.length,0)
  music({})
  const [loop]=tracks
  assert.equal(loop.loop,true)
  loop.currentTime=7
  const initial=loop.volume
  music({volume:.25})
  assert.equal(loop.volume,initial/2)
  assert.equal(loop.plays,1)
  music({paused:true})
  assert.ok(loop.paused)
  music({paused:false})
  assert.equal(loop.currentTime,7)
  assert.equal(loop.plays,2)
  music({mute:true})
  assert.ok(loop.paused)
})

test('三星和神话使用不同声调，静音立刻截断，暂停期间不积压音效',async()=>{
  const {flourish}=await import('../music.mjs')
  music({})
  flourish('star')
  const cue=tracks.at(-1),rate=cue.playbackRate
  assert.equal(cue.src,'sfx/spark.wav')
  music({mute:true})
  assert.ok(cue.paused)
  music({paused:true})
  flourish('myth')
  assert.equal(cue.plays,1)
  music({})
  assert.ok(cue.paused)
  flourish('myth')
  assert.notEqual(cue.playbackRate,rate)
  assert.equal(cue.plays,2)
})

test('切歌先停旧曲，连点同一首不中断，暂停和静音仍然生效',async()=>{
  const {selectSong}=await import('../music.mjs')
  music()
  let old=tracks.find(t=>t.loop&&!t.paused)
  for(const [i,id] of ['dribble','thunder','kungfu','circus','cancan','bee','king','groove'].entries()){
    const index=(i+1)%8
    selectSong(index)
    assert.ok(old.paused)
    music()
    old=tracks.at(-1)
    assert.equal(old.src,'sfx/'+id+'.wav')
    assert.equal(old.loop,true)
    selectSong(index)
    music()
    assert.equal(old.plays,1)
    music({paused:true})
    assert.ok(old.paused)
    music({mute:true})
    assert.ok(old.paused)
    music()
    assert.equal(old.plays,2)
  }
})
