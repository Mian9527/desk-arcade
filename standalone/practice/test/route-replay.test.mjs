import test from 'node:test'
import assert from 'node:assert/strict'
import {createArchive} from '../archive.mjs'
import {start,step} from '../rules.mjs'
import {pilot} from './pilot.mjs'

for(const mode of ['rush','daily','tour','endless','studio']){
  const path=mode==='studio'?'两场排练':'第三月刷新沿用理发预约，拜师、解谜、守擂'
  test(mode+' · 持久化后逐步还原 · '+path,async t=>{
    const data=new Map()
    const open=()=>createArchive('-test-route',{
      get length(){return data.size},
      key:i=>[...data.keys()][i],
      getItem:key=>data.get(key)??null,
      setItem:(k,v)=>data.set(k,v)
    },async()=>null)
    let save=open()
    const id='route-'+mode
    const initial=start(id,905,mode)
    let s=step(initial,'pick',0)
    await save.save(null,initial,'start')
    await save.save(initial,s,'pick',0)
    const frames=[initial,s]
    const options={talent:'route'}
    let moves=pilot(s,options)
    while(s.phase!=='end'){
      const {action,input,state}=moves.next().value
      await save.save(s,state,action,input)
      frames.push(state)
      s=state
      if(s.month===3&&s.phase==='route'){
        save=open()
        s=(await save.read(id)).frames.at(-1)
        assert.equal(s.travel.next,13)
        assert.equal(s.travel.owner,s.squad[0].uid)
        moves=pilot(s,options)
      }
    }
    const {frames:restored,log}=await open().read(id)
    assert.deepEqual(restored,JSON.parse(JSON.stringify(frames)))
    if(mode!=='studio'){
      assert.deepEqual(log.filter(r=>r.action==='route').slice(0,3).map(r=>r.input),[[1,s.squad[0].uid],[1,s.squad[0].uid],1])
      const trained=restored.find(r=>r.month===3&&r.travel?.solved)?.squad[0]
      assert.ok(trained?.hair&&Number.isInteger(trained.moveId)&&trained.moveId!==trained.id)
      assert.deepEqual(trained.learned,[trained.moveId])
      assert.ok(restored.some(r=>r.month===4&&r.phase==='battle'&&r.elite))
    }else assert.equal(s.wins+s.losses,2)
    t.diagnostic(`${log.length} 步，${s.month} 月，${s.reason}，${s.score} 分`)
  })
}
