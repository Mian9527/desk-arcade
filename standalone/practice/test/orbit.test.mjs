import test from 'node:test'
import assert from 'node:assert/strict'
import {gesture} from '../attack-art.mjs'
import {attackPreview} from '../attack-preview.mjs'
import {weapons} from '../weapons.mjs'
import {step} from '../rules.mjs'

test('星环投射在双掌推球前浮起，命中后平稳归位，正式回放只有一次单体命中',()=>{
  const pose=(q,r=0)=>gesture('orbit',q,r)
  const wind=pose(.36),push=pose(.55),hit=pose(1)
  assert.ok(wind[1]>.1&&push[1]>=wind[1]&&hit[1]>0)
  assert.ok(push[0]>wind[0]&&push[2]>0)
  assert.ok(pose(1,.5)[1]<hit[1])
  assert.deepEqual(pose(1,1),pose(0))
  assert.match(weapons[26].desc,/蓝金.*篮球.*星轨/)
  const {before,after}=attackPreview(26)
  assert.deepEqual(after.fight.fx.map(e=>[e.type,e.to,e.n]),[['hit',29,76]])
  assert.deepEqual(step(before,'tick'),after)
})

import {drawAttacks} from '../flat.mjs'
test('星环投射依次打开三道金环，命中短停后爆开，闪避无冲击波，回拖一致',()=>{
  for(const [x,y] of [[360,0],[-360,0],[0,360]]){
    const path={weapon:weapons[26],from:0,to:1,start:0,end:1,finish:2}
    const frame=(t,kind='hit')=>{
      const ops=[]
      const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>{
        assert.ok(!args.some(a=>typeof a==='number'&&!Number.isFinite(a)))
        ops.push([k,...args])
        if(k==='createRadialGradient')return {addColorStop(){}}
      })})
      drawAttacks(c,[{...path,kind}],[{x:0,y:0,w:100,h:100},{x,y,w:100,h:100}],t)
      return ops
    }
    const rings=t=>frame(t).filter(([k,,,rx,ry])=>k==='ellipse'&&ry>rx*2).length
    assert.deepEqual([.52,.61,.70,.8].map(rings),[0,1,2,3])
    const burst=frame(1.3)
    assert.deepEqual(frame(1.02),frame(1.09))
    assert.notDeepEqual(burst,frame(1.09))
    assert.ok(!frame(1.3,'miss').some(([k])=>k==='arc'))
    assert.deepEqual(frame(1.3),burst)
  }
})
