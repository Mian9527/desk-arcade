import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'
import {createStage} from '../live/stage.mjs'
import {createLiveHUD} from '../live/hud.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'

function take(n){
  const {before}=sample(37,'duet',32)
  before.fight.units.filter(u=>u.side).slice(n).forEach(u=>u.hp=0)
  return {before,after:step(before,'tick')}
}
function capture(){
  const words=[],stack=[]
  const c=new Proxy({globalAlpha:1,fillStyle:'',strokeStyle:'',lineWidth:1,
    save(){stack.push({fillStyle:this.fillStyle,strokeStyle:this.strokeStyle,lineWidth:this.lineWidth,globalAlpha:this.globalAlpha})},
    restore(){Object.assign(this,stack.pop())},
    stroke(){
    if(this.fillStyle==='#a44dff'&&this.strokeStyle==='#fff')assert.ok(this.lineWidth<.05,'爪印描边应小于趾垫半径')
  },fillText(value){if(/^\+\d+$/.test(value))words.push(value)}},
    {get:(o,k)=>o[k]??(()=>{})})
  return {c,read:()=>words.splice(0)}
}
test('带电蹦迪双方入口共用实战，三拍分明，回能封顶，前后拖动可还原',async t=>{
  const {before,after}=sample(37,'duet',32)
  assert.deepEqual(after,step(before,'tick'))
  assert.ok(!after.fight.turns.some(([,kind])=>kind==='advance'))
  assert.deepEqual(sample(38,'duet',32).after.fight.fx,after.fight.fx)
  const score=createLiveScore(before,after),a=score.beats[0].actions.find(a=>a.type==='duet')
  const ink={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}
  class Display{setSize(){} setPixelRatio(){} render(){} dispose(){}}
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  await arena.prepare(score)
  const {c,read}=capture(),hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const draw=time=>{
    const ctx=score.at(time)
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
    const pair=[a.uid,a.target].map(id=>{
      const m=arena.models.get(id),base=m.getObjectByName('court-base')
      assert.ok(base.getWorldPosition(new T.Vector3()).distanceTo(arena.point(id===a.uid?a.from:a.to))<.001)
      return [m.position.x,m.position.y,m.rotation.z]
    })
    return {pair,words:read()}
  }
  const hits=a.at.filter((_,i)=>a.fx[i].type==='bolt')
  assert.equal(hits.length,3)
  assert.ok(hits[1]-hits[0]>.14&&hits[2]-hits[1]>.14)
  const left=draw(hits[0]),right=draw(hits[1])
  assert.ok(left.pair.every((p,i)=>p[2]*right.pair[i][2]<0))
  assert.ok(draw(hits[2]-.13).pair.every(p=>p[1]>.13))
  assert.deepEqual(draw(hits[2]+.09).words,['+15','+15'])
  const [cat,bat]=draw(a.start+(a.finish-a.start)*.92).pair
  assert.ok(Math.abs(cat[0]-bat[0])<.65&&cat[2]*bat[2]<0)
  assert.deepEqual(draw(hits[0]),left)
})

test('带电蹦迪平面按实际目标回电，满能和缺少目标不补数字',()=>{
  const points=Array.from({length:48},(_,i)=>({x:i%8*100+50,y:Math.floor(i/8)*100+50,w:100,h:100}))
  for(const n of [1,2,3]){
    const {before,after}=take(n)
    const plan=effectPlan(after.fight,'full')
    const {c,read}=capture()
    const draw=t=>{drawBeat(c,plan,points,t);return read()}
    assert.equal(plan.main.events.filter(e=>e.type==='bolt').length,n)
    assert.deepEqual(draw(.53),['+25','+25'])
    assert.deepEqual(draw(.86),n===3?['+15','+15']:[])
    assert.deepEqual(draw(.23),[])
    for(const u of before.fight.units)if(!u.side)u.mp=100
    const full=effectPlan(step(before,'tick').fight,'full')
    drawBeat(c,full,points,.53)
    assert.deepEqual(read(),[])
  }
})
