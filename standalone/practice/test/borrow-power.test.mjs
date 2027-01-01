import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'
import {powerFlow,powerTime} from '../borrow-power.mjs'

test('借点电用按本次闪电和实收能量选人，先击中再回流、送电，回拖一致',()=>{
  const {before,after}=sample(38,'skill')
  assert.deepEqual(after,step(before,'tick'))
  const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.type==='cast')
  const [cast,bolt,energy]=a.fx
  assert.notEqual(cast.target,bolt.target)
  assert.equal(energy.n,60)
  const at=t=>powerFlow(a.fx,a.uid,t)
  assert.equal(at(.38).bolt,bolt)
  assert.equal(at(.38).back,0)
  assert.equal(at(powerTime(a,a.impact)).beam,1)
  assert.equal(at(.57).send,0)
  assert.ok(at(.57).back>0)
  assert.equal(at(.84).gift,energy)
  assert.ok(at(.84).send>0)
  assert.equal(at(1).glow,0)
  assert.deepEqual(at(.57),powerFlow(effectPlan(after.fight).main.events,a.uid,.57))
  const hp=t=>score.at(t).units.get(bolt.target).hp
  assert.equal(hp(a.impact-.001)-hp(a.impact),bolt.n)
})

test('借点电用无电不送电，独自上场充给自己，忽略其他施法者',()=>{
  const {before}=sample(38,'skill')
  const caster=before.fight.units.find(u=>u.id===38)
  before.fight.units=before.fight.units.filter(u=>u.side||u===caster)
  for(const u of before.fight.units)if(u.side)u.mp=0
  const flow=()=>powerFlow(step(before,'tick').fight.fx,caster.uid,.84)
  assert.equal(flow().send,0)
  before.fight.units.find(u=>u.side).mp=24
  const f=flow()
  assert.equal(f.gift.n,24)
  assert.equal(f.gift.target,caster.uid)
  assert.equal(f.send,0)
  assert.ok(f.glow>0)
  assert.equal(powerFlow([f.bolt,f.gift],-999,.84).bolt,undefined)
})

test('借点电用二维画面按蓝、金、绿顺序放电，收势清空',()=>{
  const plan=effectPlan(sample(38,'skill').after.fight)
  const points=Array.from({length:48},(_,i)=>({x:i%8*90,y:Math.floor(i/8)*90,w:80,h:80}))
  function draw(t){
    const colors=[]
    const c=new Proxy({stroke(){colors.push(this.strokeStyle)},measureText(){return {width:24}}},{get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t)
    return colors
  }
  assert.ok(draw(.38).includes('#42dfff'))
  assert.ok(draw(.59).includes('#ffca32'))
  assert.ok(draw(.82).includes('#46ffac'))
  assert.deepEqual(draw(.82),draw(.82))
  assert.ok(!draw(1).includes('#46ffac'))
})
