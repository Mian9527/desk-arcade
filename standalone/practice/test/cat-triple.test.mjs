import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'

test('影流三连同目标三次斩击，落点一致，起点分身可逐步还原',()=>{
  const {before,after}=sample(37)
  assert.deepEqual(step(before,'tick'),after)
  const origin=before.fight.units.find(u=>u.id===37&&!u.summon)
  const score=createLiveScore(before,after)
  const action=score.beats[0].actions.find(a=>a.type==='cast'&&a.moveId===37)
  const slashes=action.fx.filter(e=>e.type==='slash')
  assert.equal(action.fx[0].text,'影流三连')
  assert.equal(slashes.length,3)
  assert.ok(slashes.every(e=>e.source===action.uid&&e.target===action.target))
  const land=slashes[0].from
  assert.ok(slashes.every(e=>e.from===land&&e.to===slashes[0].to))
  for(const [i,e] of action.fx.entries())if(e.type==='slash'){
    assert.equal(score.at(action.at[i]).units.get(action.uid).pos,land)
  }
  const clones=after.fight.units.filter(u=>u.summon&&!u.chick)
  assert.equal(clones.length,1)
  assert.equal(clones[0].id,37)
  assert.equal(clones[0].pos,origin.pos)
  const egg=action.fx.find(e=>e.type==='egg'&&e.text==='分身')
  assert.equal(egg.to,origin.pos)
  assert.equal(score.at(action.at[action.fx.indexOf(egg)]-.001).units.has(egg.target),false)
  assert.equal(score.at(action.at[action.fx.indexOf(egg)]).units.get(egg.target).pos,origin.pos)
  assert.equal(score.at(action.finish).units.get(egg.target).pos,origin.pos)
})

test('影流三连复读时改落点，只有首轮可留分身，满员和分身施法不再造影',()=>{
  for(const mode of ['repeat','full','clone','later']){
    const {before}=sample(37)
    const units=before.fight.units,cat=units.find(u=>u.id===37)
    if(mode==='repeat')cat.again=true
    if(mode==='clone')cat.summon=true
    if(mode==='later')cat.casts=1
    if(mode==='full')for(let i=0;i<6;i++)units.push({...cat,uid:101+i,pos:i,summon:true,mp:0,tempo:-100})
    const score=createLiveScore(before,step(before,'tick'))
    const action=score.beats[0].actions.find(a=>a.uid===cat.uid&&a.type==='cast')
    assert.equal(action.fx.filter(e=>e.type==='egg').length,mode==='repeat'?1:0)
    assert.deepEqual(action.at,action.at.toSorted((a,b)=>a-b))
    const hits=action.fx.filter(e=>e.type==='slash')
    assert.equal(hits.length,mode==='repeat'?6:3)
    if(mode==='repeat')assert.notEqual(hits[0].from,hits[3].from)
    for(const hit of hits)assert.equal(score.at(action.at[action.fx.indexOf(hit)]).units.get(cat.uid).pos,hit.from)
  }
})
