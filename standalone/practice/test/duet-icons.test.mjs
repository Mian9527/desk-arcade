import test from 'node:test'
import assert from 'node:assert/strict'
import {album,samplePanel} from '../ui.mjs'
import {duets} from '../duets.mjs'
import {skillData} from '../skill-data.mjs'
import {heroes} from '../roster.mjs'

test('双方试招、图鉴、技能图谱共用同一组双人合拍图标',()=>{
  const {nodes}=skillData()
  const shelf=album({tab:5,earned:new Set()})
  assert.equal(duets.length,38)
  assert.equal(heroes[13].skill,'明天一定')
  assert.equal(duets[15].name,'集体停摆')
  for(const {id,a,b,name} of duets){
    const marker='data-duet-icon="'+id+'"'
    assert.ok(shelf.includes(marker),name)
    assert.deepEqual(nodes['d'+id].i,['art/book-duet-'+Math.floor(id/16)+'.webp',4,id%16])
    for(const [owner,other] of [[a,b],[b,a]]){
      const html=samplePanel({id:owner,kind:'duet',pairId:id},'')
      const button=html.split('data-act="tryDuo:'+id+'"')[1].split('</button>')[0]
      assert.ok(button.includes(marker)&&button.includes(heroes[other].name)&&button.includes(name),name)
    }
  }
})
