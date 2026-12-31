import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { duets } from '../duets.mjs'
import { accent } from '../commentary.mjs'

test('合拍与救场优先触发特定音效，普通篮球不会每拍都响',()=>{
  const cue=(type,text='',n=0)=>({type,text,n})
  const pair=i=>cue('duet',duets[i].name)
  assert.equal(accent([pair(0),cue('ball')]),'goose')
  assert.equal(accent([pair(21),cue('revive')]),'keepTake')
  assert.equal(accent([pair(9),cue('ball'),cue('egg')]),'chickens')
  assert.equal(accent([cue('cue','全鸡出动'),cue('egg')]),'chickens')
  assert.equal(accent([cue('cue','只因铁山靠'),cue('ball')]),'basket')
  assert.equal(accent([cue('ball','',43)]),null)
})

test('游戏音效已登记为单声道 PCM，音量可辨，有干净收尾',()=>{
  const get=name=>readFileSync(new URL('../'+name,import.meta.url))
  const files=JSON.parse(get('manifest.json'))
  for(const name of ['goose','basket','chickens','keep-take']){
    const file='sfx/'+name+'.wav'
    assert.ok(files.includes(file))
    const wav=get(file)
    assert.equal(wav.toString('ascii',0,4),'RIFF')
    assert.equal(wav.toString('ascii',8,12),'WAVE')
    assert.equal(wav.readUInt16LE(20),1)
    assert.equal(wav.readUInt16LE(22),1)
    assert.equal(wav.readUInt32LE(24),24000)
    assert.equal(wav.readUInt16LE(34),16)
    assert.ok(wav.length>18000&&wav.length<74000)
    let peak=0
    for(let p=44;p<wav.length;p+=2)peak=Math.max(peak,Math.abs(wav.readInt16LE(p)))
    assert.ok(peak>8000&&peak<32760)
    assert.equal(wav.readInt16LE(wav.length-2),0)
  }
})
