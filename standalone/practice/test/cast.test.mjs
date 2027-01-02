import test from 'node:test'
import assert from 'node:assert/strict'
import {album,choose,homePage,samplePanel} from '../ui.mjs'
import {leaders,cues,heroes} from '../roster.mjs'
import {start,step} from '../rules.mjs'
import {table,sampleArena} from '../table.mjs'
import {partners} from '../duets.mjs'
import {sample} from '../showcase.mjs'

const ui={rows:[],earned:new Set(),mode:'tour',level:0,leader:0,selected:null}
test('选人页有十五个直接入口，英雄资料、开局搭档、试招和图鉴相符',()=>{
  const buttons=[...choose(ui).matchAll(/data-act="leader:(\d+)"/g)].map(m=>Number(m[1]))
  assert.deepEqual(buttons,leaders)
  assert.match(homePage(ui),/0 \/ 93/)
  const gallery=album({...ui,tab:0})
  for(const name of ['队员档案 <small>42','阵容羁绊 <small>12','双人合拍 <small>38'])assert.ok(gallery.includes(name))
  assert.doesNotMatch(gallery+homePage(ui),/连投新秀|新角色试演/)
  for(const leader of buttons){
    const html=choose({...ui,leader})
    assert.ok(html.includes('data-act="sample:'+leader+'"'))
    assert.ok(html.includes(cues[leader][0]))
    const s=step(start('opening',23),'pick',leader)
    const buddy=s.squad.find(v=>!v.captain)
    assert.ok(partners(leader).some(p=>p.other===buddy.id))
    assert.ok(html.includes(heroes[leader].skill))
    assert.equal(s.shop[0],leader)
    assert.ok(table(s,ui).includes(heroes[leader].name))
  }
})

test('十五位队长与图鉴可直接试招，演示棋盘不接管布阵，区分绝招、救场和每一组搭档',()=>{
  const entries=[...album({...ui,tab:0}).matchAll(/data-act="entry:(\d+)".*?<b>(.*?)<\/b>/g)]
  assert.deepEqual(entries.map(m=>m[2]),heroes.map(h=>h.name))
  const detail=album({...ui,tab:0,entry:0}).split('<aside')[1]
  assert.match(detail,/篮球练习生/)
  assert.match(detail,/data-act="sample:0"/)
  assert.doesNotMatch(detail,/data-act="traineeBattle"/)
  for(const [entry,h] of heroes.entries()){
    const card=album({...ui,tab:0,entry}).split('<aside')[1].split('</aside>')[0]
    assert.ok(card.includes('查看大图 · '+h.name))
    assert.deepEqual([...card.matchAll(/data-act="([^"]+)"/g)].map(m=>m[1]),['zoomArt','sample:'+h.id])
    const take=sample(h.id)
    const grid=sampleArena(take.before)
    assert.match(grid,/inert/)
    assert.doesNotMatch(grid,/id="arena"/)
    assert.equal((grid.match(/data-pos="/g)||[]).length,48)
    const html=samplePanel(take,grid)
    assert.match(html,/data-act="trySkill"[^>]*aria-pressed="true"/)
    assert.equal(html.includes('data-act="tryCue"'),leaders.includes(h.id))
    assert.ok(html.includes(h.skill))
    assert.ok(html.includes('data-act="replaySample"'))
    for(const d of partners(h.id)){
      assert.ok(album({...ui,tab:5,entry:d.id}).includes('data-act="pairSample:'+d.id+'"'))
      assert.ok(html.includes('data-act="tryDuo:'+d.id+'"'))
      assert.ok(html.includes(heroes[d.other].name))
    }
  }
})
