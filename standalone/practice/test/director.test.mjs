import test from 'node:test'
import assert from 'node:assert/strict'
import {attackPreview,owners} from '../attack-preview.mjs'
import {gesture,accent} from '../attack-art.mjs'
import {weapons} from '../weapons.mjs'
import {createLiveScore} from '../live/score.mjs'
import {step} from '../rules.mjs'

test('咔！停机由恶剪总导演后仰再前倾，命中一次且可还原',()=>{
  assert.deepEqual(owners[46],{name:'恶剪总导演',face:49,boss:4})
  const {before,after}=attackPreview(46)
  assert.deepEqual(step(before,'tick'),after)
  const score=createLiveScore(before,after)
  const a=score.beats[0].actions.find(v=>v.type==='attack')
  assert.equal(a.id,49)
  assert.deepEqual(a.fx.map(v=>[v.type,v.target]),[['hit',a.target]])
  const hp=t=>score.at(t).units.get(a.target).hp
  assert.equal(hp(a.impact-.001)-hp(a.impact),a.fx[0].n)
  assert.equal(hp(a.finish),hp(a.impact))
  const lean=(q,r=0)=>gesture(weapons[46].shape,q,r)[2]
  assert.ok(lean(.29)<0&&lean(.54)>0)
  assert.equal(lean(1,1),0)
})

test('咔！停机声波先行，胶片定格后散开，回拖可重绘，闪避不合拢',()=>{
  function frame(q,r=0,miss=false){
    const calls=[]
    const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>calls.push([k,...args]))})
    accent(c,weapons[46],{x:150,y:70},{x:30,y:90},q,r,140,miss)
    return calls
  }
  const wave=frame(.65),hit=frame(1),pieces=frame(1,.5)
  assert.ok(wave.some(([k,s])=>k==='fillText'&&s==='咔！'))
  const strips=calls=>calls.filter(([k])=>k==='fillRect')
  assert.equal(strips(wave).length,0)
  assert.ok(strips(hit).length>0)
  const positions=calls=>calls.filter(([k])=>k==='translate')
  assert.deepEqual(positions(hit),positions(frame(1,.1)))
  assert.notDeepEqual(hit,pieces)
  assert.deepEqual(frame(1),hit)
  assert.equal(strips(frame(.94,0,true)).length,0)
  assert.equal(strips(frame(1,.5,true)).length,0)
  assert.deepEqual(frame(1,1),[])
})
