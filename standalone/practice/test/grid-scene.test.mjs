import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {effectPlan} from '../effects.mjs'
import {createLiveScore} from '../live/score.mjs'
import {drawBeat} from '../bursts.mjs'

test('错峰用电的二维和三维回放都按记录从敌方抽电，依次为实际受益者亮灯',()=>{
  const {before,after}=sample(38,'cue')
  const plan=effectPlan(after.fight)
  const score=createLiveScore(before,after)
  const a=score.beats[0].actions.find(a=>a.type==='cue')
  assert.deepEqual(a.grid,plan.main.grid)
  assert.equal(a.grid.out.length,4)
  assert.equal(a.grid.incoming.length,3)
  for(const u of a.grid.out)assert.equal(u.pos,before.fight.units.find(v=>v.uid===u.uid&&v.side).pos)
  for(const u of a.grid.incoming)assert.equal(u.mp,after.fight.units.find(v=>v.uid===u.uid&&!v.side).mp)
  const points=Array.from({length:48},(_,i)=>({x:i%8*90,y:Math.floor(i/8)*90,w:80,h:80}))
  const paint=t=>{
    const colors=[]
    const c=new Proxy({globalAlpha:1,stroke(){colors.push(this.strokeStyle)},measureText(){return {width:20}}},{get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t)
    return colors
  }
  const draw=paint(.44)
  assert.ok(draw.includes('#ffca32'))
  assert.ok(!draw.includes('#47ffab'))
  assert.ok(paint(.78).includes('#47ffab'))
  assert.deepEqual(paint(.44),draw)
  assert.ok(!paint(1).includes('#47ffab'))
  assert.equal(effectPlan(after.fight,'quiet').main.grid,undefined)
  assert.equal(effectPlan(sample(38,'skill').after.fight).main.grid,undefined)
})
