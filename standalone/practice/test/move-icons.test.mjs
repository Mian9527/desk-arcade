import test from 'node:test'
import assert from 'node:assert/strict'
import {album,samplePanel} from '../ui.mjs'
import {heroes} from '../roster.mjs'
import {owners} from '../attack-preview.mjs'
import {bosses} from '../rivals.mjs'
import {skillData} from '../skill-data.mjs'

test('试招、档案和图谱分开显示每个普攻与绝招，首领招式也有独立格位',()=>{
  const {nodes}=skillData(), used=new Set()
  function check(key){
    const frame=nodes[key].i
    assert.ok(frame && !used.has(frame.join()),key)
    used.add(frame.join())
    return frame
  }
  for(const id of owners.keys()){
    const panel=samplePanel({id,kind:'attack'},'')
    assert.ok(panel.includes('data-weapon-icon="'+id+'"'))
    assert.deepEqual(check('w'+id),['art/book-weapon-'+Math.floor(id/16)+'.webp',4,id%16])
    assert.equal(panel.includes('data-skill-icon='),!!heroes[id])
    if(!heroes[id])continue
    const marker='data-skill-icon="'+id+'"'
    assert.ok(panel.includes(marker))
    assert.ok(album({tab:0,entry:id,earned:new Set()}).includes(marker))
    assert.deepEqual(check('s'+id),['art/book-skill-'+Math.floor(id/16)+'.webp',4,id%16])
  }
  for(const {id} of bosses)check('b'+id)
  assert.equal(used.size,113)
})
