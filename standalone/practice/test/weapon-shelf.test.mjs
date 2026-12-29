import test from 'node:test'
import assert from 'node:assert/strict'
import {album} from '../ui.mjs'
import {owners} from '../attack-preview.mjs'
import {weapons} from '../weapons.mjs'

test('武器图鉴为每位队员、首领和召唤物各显示一件对应武器，试招按钮仍有可访问名称',()=>{
  const shelf=album({tab:6,earned:new Set()})
  const cards=Array.from(shelf.matchAll(/<button\b[^>]*data-act="attack:(\d+)"[^>]*>.*?<\/button>/gs))
  assert.equal(cards.length,58)
  for(const [index,[html,id]] of cards.entries()){
    assert.equal(Number(id),index)
    assert.ok(html.includes('aria-label="'+owners[index].name+' · '+weapons[index].name+' · 试普攻"'))
    assert.ok(html.includes('class="face '))
    assert.ok(html.includes('data-weapon-icon="'+id+'"'),owners[index].name)
    assert.equal((html.match(/<canvas\b/g)||[]).length,1)
    assert.match(html,/<canvas\b[^>]*aria-hidden="true"/)
  }
  assert.ok(!album({tab:1,earned:new Set()}).includes('data-weapon-icon'))
})
