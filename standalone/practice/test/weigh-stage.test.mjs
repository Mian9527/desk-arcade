import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createStage} from '../live/stage.mjs'
import {createLiveHUD} from '../live/hud.mjs'
import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'
import {vitalTracks} from '../flat.mjs'
import {weighActor,weighPose} from '../melon-shot.mjs'
import {slapAt,weighTime,weighHits} from '../weigh-stage.mjs'

function recorder(){
  let fruit=0,seeds=0,boxes=0
  const words=[]
  const c=new Proxy({globalAlpha:1,fillText:s=>words.push(s),strokeRect(){boxes++},ellipse(x,y,w,h){
    if(w===83&&h===77)fruit++
    if(w===5&&h===11)seeds++
  }},{get:(o,k)=>o[k]??((...args)=>assert.ok(!args.some(v=>typeof v==='number'&&!Number.isFinite(v)),String(k)))})
  return {c,read(){
    const result={words:words.splice(0),fruit,seeds,boxes}
    fruit=seeds=boxes=0
    return result
  }}
}

test('这秤有问题双入口按实战索敌与碰撞时钟弹瓜，倒拖不多算伤害',async t=>{
  const {before,after}=sample(4,'duet',12)
  assert.deepEqual(sample(6,'duet',12).after.fight.fx,after.fight.fx)
  const original=structuredClone(after.fight)
  const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.phone==='scan')
  const hits=weighHits(a.fx,a.uid,i=>weighTime(a,a.at[i]))
  assert.equal(hits.filter(h=>!h.crash).length,3)
  assert.equal(hits.filter(h=>h.crash).length,2)
  const ink={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}
  class Display{setSize(){} setPixelRatio(){} render(){} dispose(){}}
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  const {c,read}=recorder()
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  function draw(time,reduced=false){
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
    for(const uid of [a.uid,a.target]){
      const base=arena.models.get(uid).getObjectByName('court-base')
      assert.ok(new T.Vector3(0,1,0).applyQuaternion(base.getWorldQuaternion(new T.Quaternion())).y>.99999)
    }
    return read()
  }
  const scan=draw(.438)
  assert.ok(scan.words.includes('这秤有问题！'))
  assert.equal(scan.boxes,1)
  assert.equal(scan.fruit,1)
  assert.equal(draw(.69).fruit,3)
  const crash=a.fx.flatMap((e,i)=>e.type==='burst'?[a.at[i]]:[])
  assert.equal(draw(crash[0]-.001).seeds,0)
  assert.equal(draw(crash[0]+.001).seeds,9)
  assert.equal(draw(crash[1]+.001).seeds,18)
  assert.ok(draw(1.062).words.includes('0.00'))
  assert.deepEqual(draw(.438),scan)
  assert.equal(draw(.69,true).fruit,0)
  assert.deepEqual(after.fight,original)
})

test('这秤有问题平面按体力比例选三人，血条逐段结算，空位击退不碎瓜',()=>{
  const {before}=sample(4,'duet',12)
  const red=before.fight.units.filter(u=>u.side)
  red.forEach((u,i)=>{
    u.pos=[20,12,28,36][i]
    u.max=1000+i*150
    u.hp=Math.round(u.max*[.72,.85,.63,.68][i])
  })
  const f=step(before,'tick').fight,plan=effectPlan(f,'full'),hits=plan.main.weigh
  assert.deepEqual(hits.map(h=>h.event.target),[red[2].uid,red[3].uid,red[0].uid])
  assert.ok(hits.every(h=>!h.crash))
  const tracks=vitalTracks(f,hits)
  for(const h of hits){
    const bar=tracks.find(v=>v.unit.uid===h.event.target)
    assert.equal(bar.value(h.end-.001)-bar.value(h.end),h.damage)
  }
  const points=Array.from({length:48},(_,i)=>({x:i%8*80+40,y:Math.floor(i/8)*80+40,w:80,h:80}))
  const {c,read}=recorder()
  points[plan.main.partner].seller={}
  const draw=t=>{drawBeat(c,plan,points,t);return read()}
  assert.equal(draw(.185).fruit,1)
  assert.equal(draw(.61).fruit,3)
  assert.equal(draw(.79).seeds,0)
  assert.equal(draw(.61).fruit,3)
  for(const dir of [-1,1])for(const q of [0,.2,.47,slapAt,.96,1.77,2])weighActor(c,{},q,dir)
  assert.ok(weighPose(slapAt).press>.8)
})
