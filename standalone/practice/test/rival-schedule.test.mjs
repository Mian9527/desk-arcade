import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import {lineup,opponents} from '../rivals.mjs'
import {heroes,standing} from '../roster.mjs'

const open=()=>step(start('排练',72,'studio'),'pick',0)

test('镜像侦察和开战均采用当下继承招式与实练月数，不搬走可切换招式库',()=>{
  const s=step(open(),'setBoss',8)
  const u=s.squad[0]
  Object.assign(u,{months:12,learned:[12],moveId:12})
  s.rival.spots=[]
  const shadow=opponents(s).find(v=>v.id===u.id)
  assert.equal(shadow.moveId,12)
  assert.equal(shadow.months,12)
  assert.equal(shadow.learned,undefined)
  const units=step(s,'fight').fight.units
  const copy=units.find(v=>v.uid===shadow.uid)
  assert.equal(copy.moveId,12)
  assert.equal(copy.mp,units.find(v=>v.uid===u.uid).mp)
})

test('镜像只取上场阵容，星级、队长与两件装备跟随本人，复制品与原件相互独立',()=>{
  const s=step(open(),'setBoss',8)
  const [leader,mate]=s.squad
  leader.star=3
  leader.gear=[15,32]
  mate.star=1
  mate.gear=[1]
  const plan=step(s,'move',[mate.pos,48])
  const copies=opponents(plan)
  assert.equal(copies.length,standing(plan).length+1)
  assert.ok(!copies.some(u=>u.id===mate.id))
  const copy=copies.find(u=>u.id===leader.id)
  assert.equal(copy.pos,21)
  assert.equal(copy.star,3)
  assert.equal(copy.captain,true)
  assert.deepEqual(copy.gear,[15,32])
  copy.gear.pop()
  assert.deepEqual(plan.squad[0].gear,[15,32])
  const next=step(plan,'swapGear',[1,leader.pos,0])
  assert.deepEqual(opponents(next).find(u=>u.id===leader.id).gear,[1,32])
  assert.deepEqual(opponents(plan).find(u=>u.id===leader.id).gear,[15,32])
})

test('每轮第四次大考有固定隐藏签，整支队伍换人不会偷偷改签',()=>{
  for(const [mode,month] of [['tour',24],['rush',8],['daily',8],['endless',20],['endless',45]]){
    const day={...start('赛程',72,mode),month}
    const hidden=lineup({...day})
    assert.equal(hidden.boss,12)
    assert.equal(hidden.line.at(-1).id,54)
    assert.ok([4,5,7].includes(lineup({...day,initial:73}).boss))
    assert.equal(lineup({...day,squad:open().squad}).boss,12)
    assert.equal(lineup({...day,month:month-1}).boss,-1)
  }
})

test('读谱在侦察时锁定场上流派；重排后重新点名才重读，不读取候场席',()=>{
  const checkTip=({rival})=>{
    assert.match(rival.tip,/锁定后.*追击前.*Q.*打断/)
    assert.doesNotMatch(rival.tip,/[0-9%％]|[一二两三四五六七八九十](拍|秒|列|名|格)/)
  }
  const chicken=step(step(open(),'band',2),'setBoss',12)
  assert.equal(chicken.rival.style,'swarm')
  assert.match(chicken.rival.tip,/召唤/)
  checkTip(chicken)
  const singing=step(chicken,'band',4)
  assert.deepEqual(singing.rival,chicken.rival)
  const chorus=step(singing,'setBoss',12)
  assert.equal(chorus.rival.style,'chorus')
  checkTip(chorus)
  for(const [style,ids] of [['rush',[8,15,16,24]],['guard',[3,11,12,20]],['range',[0,6,18,26]]]){
    const s=open()
    s.squad=s.squad.map((u,i)=>({...u,id:ids[i]??[1,9,10,31][i-4],pos:i<4?u.pos:44+i}))
    const plan=step(s,'setBoss',12)
    assert.equal(plan.rival.style,style)
    checkTip(plan)
  }
})

test('连续 28 个日签，四种正式模式的满编普通赛都能遇齐 13 支队和全部 42 人',()=>{
  for(const [mode,month] of [['tour',15],['rush',9],['daily',9],['endless',13]]){
    const clubs=new Set(),roster=new Set()
    for(let seed=20261101;seed<=20261128;seed++){
      const initial=start('轮换',seed,mode)
      const first=step(initial,'pick',initial.daily?.leaders[0]??0)
      const s={...first,phase:'result',month:month-1}
      const {rival}=step(s,'next')
      assert.deepEqual(step({...s,seed:41,hp:1,gold:100,squad:s.squad.slice(1)},'next').rival,rival)
      assert.equal(rival.boss,-1)
      clubs.add(rival.name)
      for(const u of rival.line)roster.add(u.id)
    }
    assert.equal(clubs.size,13,mode)
    assert.deepEqual([...roster].toSorted((a,b)=>a-b),heroes.map(h=>h.id),mode)
  }
})

test('满编普通队也会变阵：每队有两套持装方案，侦察点明变招者与反制，预算不变',()=>{
  const tactics=new Map()
  for(let seed=0;seed<52;seed++){
    const {line,name,tip}=lineup({...start('变阵',seed),month:15})
    const worn=line.filter(u=>u.gear.length)
    assert.equal(worn.length,2)
    if(!tactics.has(name))tactics.set(name,new Set())
    tactics.get(name).add(worn.map(u=>u.id+'-'+u.gear[0]).join('/'))
    for(const u of worn)if([45,46,27].includes(u.gear[0])){
      assert.ok(tip.includes(heroes[u.id].name),tip)
      assert.match(tip,/后排|耳罩|嘲讽/)
    }
  }
  assert.equal(tactics.size,13)
  for(const [name,variants] of tactics)assert.equal(variants.size,2,name)
})
