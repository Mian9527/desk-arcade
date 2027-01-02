import test from 'node:test'
import assert from 'node:assert/strict'
import {album} from '../ui.mjs'
import {owners} from '../attack-preview.mjs'
import {weapons} from '../weapons.mjs'

test('武器图鉴为每位队员、首领和召唤物各显示一件对应武器，试招按钮仍有可访问名称',()=>{
  const shelf=album({tab:6,earned:new Set()})
  const cards=Array.from(shelf.matchAll(/<button\b[^>]*data-act="entry:(\d+)"[^>]*>.*?<\/button>/gs))
  assert.equal(cards.length,58)
  for(const [index,[card,id]] of cards.entries()){
    assert.equal(Number(id),index)
    assert.ok(card.includes('data-weapon-icon="'+id+'"'))
    const html=album({tab:6,entry:index,earned:new Set()}).split('<aside')[1]
    assert.ok(html.includes('data-act="attack:'+id+'"'))
    assert.ok(html.includes('aria-label="'+owners[index].name+' · '+weapons[index].name+' · 试普攻"'))
    const face=owners[index].face
    const portrait=face>=0&&face<42
    assert.ok(html.includes('data-act="zoomArt"'))
    assert.ok(html.includes(portrait?'data-profile="'+face+'"':'data-print="'+face+'"'))
    assert.ok(html.includes('data-weapon-icon="'+id+'"'),owners[index].name)
    assert.equal((html.match(/class="bookSprite"/g)||[]).length,portrait?2:1)
    assert.match(html,/<span class="bookSprite" aria-hidden="true"/)
  }
  assert.ok(!album({tab:1,earned:new Set()}).includes('data-weapon-icon'))
})
