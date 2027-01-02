import test from 'node:test'
import assert from 'node:assert/strict'
import {perks} from '../perks.mjs'
import {trip} from '../ui.mjs'

test('强化三选一按强化编号取图，乱序和跨图集时仍与名称对应',()=>{
  const all=Object.values(perks)
  const ids=Array.from({length:24},(_,i)=>i*7%24)
  for(let i=0;i<ids.length;i+=3){
    const batch=ids.slice(i,i+3)
    const html=trip({phase:'perk',offer:batch.map(id=>all[id].key)})
    const cards=html.match(/<button[^>]*>.*?<\/button>/g)
    assert.equal(cards.length,3)
    batch.forEach((id,j)=>{
      assert.ok(cards[j].includes('data-act="perk:'+j+'"'))
      assert.ok(cards[j].includes('data-perk-icon="'+id+'"'),all[id].name)
      assert.ok(cards[j].includes('art/book-perk-'+Math.floor(id/16)+'.webp'))
      assert.ok(cards[j].includes('<strong>'+all[id].name+'</strong>'))
    })
  }
})
