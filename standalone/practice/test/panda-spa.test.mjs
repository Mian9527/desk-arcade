import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'
import {spaTargets,spaPose,spaTime,spaHit} from '../panda-spa.mjs'

test('太极养生局合并同一目标的两种增益，满血满盾不虚报',()=>{
  const heal={type:'heal',source:2,target:3,n:20},shield={type:'shield',source:1,target:3,n:10}
  const group=events=>spaTargets(events,1,2,e=>({id:e.target}))
  assert.deepEqual(group([heal,shield,{...heal,target:4},{...shield,target:5,n:0},{...heal,source:9}]),
    [{id:3,heal:20,shield:10},{id:4,heal:20,shield:0}])
  assert.deepEqual(group([shield]),[{id:3,heal:0,shield:10}])
  assert.deepEqual(group([]),[])
  assert.ok(Math.abs(spaPose(1).tilt)<1e-9&&Math.abs(spaPose(1).nod)<1e-9)
})

test('太极养生局双向试招水鱼化盾与实际结算同步，回拖不留盾',()=>{
  for(const id of [12,14]){
    const {before,after}=sample(id,'duet',37)
    const score=createLiveScore(before,after),a=score.beats[0].actions[0]
    assert.equal(spaTime(a,a.at[1]),spaHit)
    const plan=effectPlan(after.fight,'full')
    assert.equal(plan.motif,'taiSpring')
    const points=Array.from({length:48},(_,i)=>({x:i%8*60,y:Math.floor(i/8)*60,w:60,h:60}))
    const draw=t=>{
      const marks=[]
      const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>{
        assert.ok(!args.some(x=>typeof x==='number'&&!Number.isFinite(x)))
        if(k==='arc'&&args[2]===.042)marks.push('鱼')
        if(k==='arc'&&args[2]===.35)marks.push('盾')
        if(k==='fillText')marks.push(args[0])
      })})
      drawBeat(c,plan,points,t)
      return marks
    }
    assert.deepEqual(draw(.51),['鱼','鱼'])
    assert.deepEqual(draw(.81),['盾','盾',...a.fx.filter(e=>e.type==='heal').map(e=>'+'+e.n)])
    assert.deepEqual(draw(.51),['鱼','鱼'])
    assert.deepEqual(draw(1),[])
  }
})
