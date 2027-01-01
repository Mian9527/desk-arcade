import { printPath } from '../live/prints.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { skillData } from '../skill-data.mjs'
import { heroes, leaders, traits, eightTraits } from '../roster.mjs'
import { duets } from '../duets.mjs'
import { gear } from '../gear.mjs'
import { perks } from '../perks.mjs'
import { weapons } from '../weapons.mjs'
import { bosses } from '../rivals.mjs'
import { readFileSync } from 'node:fs'

test('技能图谱覆盖游戏名录、合拍双方、装备属性与离线素材', () => {
  const { nodes, edges, counts, paths } = skillData()
  for (const {id} of heroes) assert.deepEqual(nodes['h'+id].i, [printPath(id), 1, 0])
  const files = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url)))
  for (const file of [...paths, 'skill-map.mjs', 'skill-data.mjs']) assert.ok(files.includes(file), file)
  assert.deepEqual(counts.slice(0, 11), [
    heroes.length,
    heroes.length,
    leaders.length,
    duets.length,
    traits.length,
    eightTraits.length,
    weapons.length,
    bosses.length,
    4,
    gear.length,
    Object.keys(perks).length,
  ])
  leaders.forEach((id, slot) => {
    assert.deepEqual(nodes['q' + id].i, ['art/cues.png', 3, slot])
  })
  const links = new Set(edges.map(([a, b]) => a + '>' + b))
  assert.equal(links.size, edges.length)
  for (const [a, b] of edges) assert.ok(nodes[a] && nodes[b], a + '>' + b)
  for (const { id, a, b } of duets) for (const member of [a, b]) assert.ok(links.has('h' + member + '>d' + id))
  for (const { id, mods, text } of gear) {
    assert.equal(nodes['g' + id].d, text)
    for (const key of Object.keys(mods)) assert.ok(links.has('g' + id + '>' + key))
  }
  assert.ok(links.has('bounce>s0') && links.has('bounce>s26'))
  assert.ok(!links.has('bounce>d9'))
})

test('图谱模拟融合，不允许同名供招或继承终招', () => {
  const { combos } = skillData()
  assert.deepEqual(combos[0][1], [1, 7])
  for (const h of heroes) {
    assert.deepEqual(combos[h.id][26], [])
    assert.deepEqual(combos[h.id][h.id], [])
  }
})
