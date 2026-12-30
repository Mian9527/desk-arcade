import test from 'node:test'
import assert from 'node:assert/strict'
import {step} from '../rules.mjs'
import {attackPreview} from '../attack-preview.mjs'
import {bosses} from '../rivals.mjs'
import {sample} from '../showcase.mjs'
import {album,samplePanel} from '../ui.mjs'
import {weapons,weapon} from '../weapons.mjs'

test('武器试招从队员、首领和召唤物本人打出独立的一拍普攻',()=>{
  for(let id=0;id<weapons.length;id++){
    const {before,after}=attackPreview(id)
    const {turns,units}=after.fight
    assert.deepEqual(turns.map(t=>t[1]).sort(),['attack','wait'],String(id))
    const [from,,to]=turns.find(t=>t[1]==='attack')
    const u=units.find(v=>v.uid===from)
    if(id<42)assert.equal(u.id,id)
    else if(id<42+bosses.length){
      assert.equal(u.boss,id-42)
      assert.equal(u.id,bosses[id-42].face)
      assert.equal(u.side,1)
    }else{
      assert.ok(u.summon&&u.chick)
      assert.equal(u.id,id===56?17:10)
      assert.equal(!!u.child,id===57)
      assert.deepEqual([u.max,u.atk],[[135,25],[400,48],[48,13]][id-55])
    }
    assert.ok(units.find(v=>v.uid===to).hp<before.fight.units.find(v=>v.uid===to).hp)
    assert.deepEqual(after,step(before,'tick'))
  }
  for(const id of [-1,58,1.2,'1'])assert.throws(()=>attackPreview(id))
})

test('图鉴中的每件武器都能直接试招，队员还能在普攻与绝招间切换',()=>{
  const page=album({tab:6,earned:new Set()})
  assert.equal(page.match(/data-act="entry:/g)?.length,58)
  for(const {id,name} of weapons){
    assert.ok(album({tab:6,entry:id,earned:new Set()}).includes('data-act="attack:'+id+'"'))
    assert.ok(page.includes(name))
    const take=sample(id,'attack')
    const {units,fx}=take.after.fight
    assert.equal(weapon(units.find(u=>u.uid===fx[0].source)).id,id)
    const panel=samplePanel(take,'')
    assert.doesNotMatch(panel,/sampleClarity|>极简<|>聚焦</)
    assert.match(panel,/data-act="replaySample"/)
    assert.match(panel,/data-act="fullSample"/)
    assert.ok(panel.includes(name))
    assert.ok(panel.includes('data-act="nextAttack"'))
    assert.equal(panel.includes('data-act="trySkill"'),id<42)
    if(id<42)assert.ok(samplePanel(sample(id),'').includes('data-act="tryAttack"'))
  }
})
