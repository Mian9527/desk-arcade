import test from 'node:test'
import assert from 'node:assert/strict'
import { sample } from '../showcase.mjs'
import { focusBeat, beatReport, effectPlan } from '../effects.mjs'
import { heroes, leaders } from '../roster.mjs'
import { duets } from '../duets.mjs'

test('合拍战报只归并该次出手，十段伤害只给目标记一笔，后续普攻不串入',()=>{
  const f=sample(3,'duet',3).after.fight
  const whip=f.fx.filter(e=>e.type==='bolt')
  assert.equal(whip.length,10)
  const impact=whip.reduce((n,v)=>n+v.n,0)
  const extra={...whip[0],type:'hit',n:93}
  f.fx.push(extra)
  const previous=structuredClone(f)
  const moment=focusBeat(f)
  assert.equal(moment.type,'duet')
  assert.equal(moment.actor,'马抱锅 ＋ 歌瓶')
  assert.equal(moment.title,'五连复读')
  assert.equal(moment.beat,4)
  assert.match(moment.summary,new RegExp(impact+' 伤害'))
  assert.equal(moment.targets.length,2)
  for(const t of moment.targets)
    assert.equal(t.damage,whip.filter(e=>e.target===t.uid).reduce((n,v)=>n+v.n,0))
  assert.deepEqual(f,previous)
})

test('试招与战报共用真实命中名单，治疗、护盾和回能不会当成伤害',()=>{
  const moves=[...heroes.map(h=>[h.id]),...leaders.map(id=>[id,'cue']),...duets.map(d=>[d.a,'duet',d.id])]
  for(const args of moves){
    const {title,after}=sample(...args)
    const m=focusBeat(after.fight)
    assert.equal(m.title,title)
    assert.ok(m.summary.length>0)
    assert.equal(new Set(m.targets.map(t=>t.uid)).size,m.targets.length)
    assert.ok(m.targets.length>0,title)
    for(const t of m.targets){
      const u=after.fight.units.find(v=>v.uid===t.uid)
      assert.equal(t.side,u.side)
      assert.equal(t.pos,u.pos)
      assert.ok(t.text.length>0,title)
    }
  }
  const heal=focusBeat(sample(7).after.fight)
  assert.ok(heal.targets.every(t=>t.heal>0&&t.damage===0))
  const shield=focusBeat(sample(3,'cue').after.fight)
  assert.ok(shield.targets.every(t=>t.shield>0&&t.damage===0))
  const battery=focusBeat(sample(38,'cue').after.fight)
  assert.equal(battery.targets.filter(t=>t.side).length,4)
  assert.equal(battery.targets.filter(t=>t.energy>0).length,3)
  const hatch=focusBeat(sample(0,'duet',9).after.fight)
  assert.match(hatch.summary,/召唤 3/)
  assert.equal(hatch.targets.filter(t=>t.damage>0).length,3)
  assert.equal(hatch.targets.filter(t=>t.summon).length,3)
})

test('同一拍 7 次绝招与 22 次命中，只播一条提醒，暂停可读每次实际结果',()=>{
  const f=sample(0).after.fight
  const hero=f.units[0],foe=f.units.find(u=>u.side)
  const hit={type:'hit',side:1,from:foe.pos,to:hero.pos,source:foe.uid,target:hero.uid,text:'',n:12}
  f.fx=Array.from({length:22},()=>hit)
  for(let i=0;i<6;i++)f.fx.push({...hit,type:'skill',text:'绝招'+i,span:1},{...hit,type:'ball'})
  f.fx.push({...hit,type:'skill',text:'终结一投',span:2},{...hit,type:'ball',n:98},{...hit,type:'out',n:0})
  const report=beatReport(f)
  const m=focusBeat(f)
  assert.deepEqual(m,report[0])
  assert.equal(m.title,'终结一投')
  assert.equal(m.targets[0].damage,98)
  assert.ok(m.targets[0].out)
  assert.equal(report.filter(r=>r.type==='skill').length,7)
  assert.equal(report.filter(r=>r.type==='hit').length,1)
  assert.equal(report.find(r=>r.type==='hit').targets[0].damage,264)
  assert.equal(focusBeat({...f,fx:[]}),null)
})

test('实战同拍只追一条路线，至多 3 个数字，快放再减量，极简和减少动态模式保留静态主招',()=>{
  const f=sample(0,'duet',9).after.fight
  const focused=effectPlan(f)
  const quiet=effectPlan(f,'quiet')
  const slow=effectPlan(f,'full',1550)
  const reduced=effectPlan(f,'full',1550,true)
  assert.equal(focused.main.title,'球里怎么有鸡')
  assert.equal(focused.trails.length,1)
  assert.ok(focused.labels.length<=3)
  assert.equal(quiet.trails.length,0)
  assert.equal(reduced.trails.length,0)
  assert.equal(reduced.main.title,quiet.main.title)
  assert.ok(slow.trails.length>1)
  assert.ok(effectPlan(f,'focus',245).labels.length<=1)
  const motifs=new Set(leaders.map(id=>effectPlan(sample(id).after.fight).motif))
  assert.equal(motifs.size,15)
  assert.equal(effectPlan({...f,fx:[]}).main,null)
})
