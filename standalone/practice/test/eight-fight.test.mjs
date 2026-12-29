import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bonds,rank} from '../roster.mjs'
import {begin,playTick} from '../fight.mjs'
import {beatReport,effectPlan} from '../effects.mjs'

const pool={
  球场:[0,10,11,18,24,26,27,35],
  鸡群:[1,9,10,17,31,35,36,14],
  唱跳:[2,5,7,15,19,21,25,29],
  背带:[0,9,12,17,20,30,40,11]
}
const team=t=>pool[t].map((id,i)=>({id,uid:i+1,pos:[3,11,19,27,35,43,2,10][i],gear:[],star:2}))
test('八人特招只补八名不同的上场主力，旧羁绊保持三档',()=>{
  for(const [i,t] of Object.keys(pool).entries()){
    const s={perks:['team'+i]},seven=team(t).slice(0,7)
    assert.equal(bonds(seven,s)[t],7)
    for(const extra of [seven[0],{id:14,summon:true},{id:14,pos:48},{id:14,boss:0}]){
      assert.equal(bonds([...seven,extra],s)[t],7)
    }
    assert.equal(bonds(team(t),s)[t],8)
    assert.equal(rank(7,t),3)
    assert.equal(rank(8,t),4)
  }
  assert.equal(rank(8,'鬼畜'),3)
  assert.equal(rank(8),3)
})

function game(t,count=8,extra=[]){
  const s={squad:team(t).slice(0,count),perks:[...extra,...({鸡群:['team1'],背带:['team3']}[t]||[])],
    seed:42,serial:8,difficulty:0,mode:'studio',month:1,gold:0,hp:100,phase:'fight',
    rival:{boss:-1,spots:[],twist:-1,line:team('背带').map(u=>({...u,pos:u.pos+2,uid:-u.uid}))}}
  s.fight=begin(s)
  for(const u of s.fight.units)if(u.side){u.hp=u.max=9999;u.stun=20}
  return s
}
const special=f=>beatReport(f).filter(v=>v.type==='eight'&&!v.side)
test('篮球风暴仅第三拍，三名清醒主力各有去向，七人或缺射手无风暴',()=>{
  for(const [count,stun,expected] of [[7,0,0],[8,6,0],[8,0,1]]){
    const s=game('球场',count),f=s.fight
    for(const u of f.units.slice(0,stun))u.stun=4
    assert.equal(f.units[0].mods.bounce,4)
    for(let i=1;i<=5;i++){
      playTick(s)
      const storms=special(f).filter(m=>m.title==='篮球风暴')
      assert.equal(storms.length,i===3?expected:0)
      if(storms.length){
        const hits=storms[0].events.filter(e=>e.type==='ball'&&e.n>0)
        assert.equal(new Set(hits.map(e=>e.source)).size,3)
        assert.equal(new Set(hits.map(e=>e.target)).size,3)
        assert.equal(effectPlan(f).motif,'ball')
      }
    }
  }
})

test('连续演出只在首次唱跳主力施法起的三拍交棒，每拍一次，分身不能接棒',()=>{
  for(const count of [7,8]){
    const s=game('唱跳',count,['ghost']),f=s.fight
    f.duets=[]
    for(let i=1;i<=5;i++){
      for(const u of f.units.filter(u=>!u.side)){
        u.mp=u.uid===1||u.uid===3?100:u.summon?99:30
        u.tempo=100
      }
      playTick(s)
      const relay=special(f)
      assert.equal(relay.length,count===8&&i<=3?1:0)
      if(relay.length){
        const [e]=relay[0].events
        assert.equal(e.type,'energy')
        assert.ok(e.n>0)
        assert.ok(e.target<=8&&e.target!==e.source)
      }
    }
  }
})

test('六人机甲鸡照常分裂，八人开场机甲独享一次继承和再孵化，不受双倍孵化影响',()=>{
  for(const count of [6,7,8]){
    const s=game('鸡群',count,['brood']),f=s.fight
    const birds=()=>f.units.filter(u=>u.chick&&!u.side&&u.hp>0)
    assert.equal(birds().length,6)
    const mech=birds()[0],chick=birds()[1]
    assert.equal(mech.id,17)
    const attacker=f.units.find(u=>u.side)
    f.duets=[]
    function strike(target){
      for(const u of f.units)u.stun=3
      target.hp=1;target.shield=0;target.taunt=100
      // 第四拍还有后援回血，最后一击需要穿过这次治疗。
      Object.assign(attacker,{stun:0,mp:100,id:35,range:10,tempo:100,atk:f.beat===3?100:5})
      playTick(s)
      assert.equal(target.hp,0)
      assert.ok(birds().length<=10)
      return special(f)
    }
    const inherit=strike(chick)
    assert.equal(inherit.length,count===8?1:0)
    if(count===8){
      assert.equal(inherit[0].title,'机甲继承')
      assert.equal(inherit[0].events[0].n,chick.max)
      assert.ok(!beatReport(f).find(m=>m.type==='skill').events.some(e=>e.type==='shield'))
    }
    assert.equal(strike(birds()[1]).length,0)
    const hatch=strike(mech)
    assert.equal(hatch.length,count===8?1:0)
    const heirs=birds().filter(u=>u.id===17)
    assert.equal(heirs.length,count===8?1:0)
    if(count===8){
      assert.equal(hatch[0].title,'再孵化')
      assert.equal(heirs[0].hp,200)
      assert.equal(strike(heirs[0]).length,0)
      assert.equal(birds().filter(u=>u.id===17).length,0)
    }
  }
})

test('断带由主力触发，三拍后仍无羁绊减伤与反弹，保留原有装备和其他主力减伤',()=>{
  for(const count of [7,8]){
    const s=game('背带',count,['ghost']),f=s.fight
    const attacker=f.units.find(u=>u.side),target=f.units[0],copy=f.units.find(u=>u.summon)
    f.duets=[]
    target.mods.thorns+=20
    for(const u of f.units){u.stun=20;u.shield=0}
    for(const v of [copy,target]){
      v.hp=Math.ceil(v.max/2)+1;v.taunt=100
      Object.assign(attacker,{stun:0,id:35,mp:100,tempo:100,range:10,atk:10})
      playTick(s)
      v.taunt=0
      assert.equal(special(f).length,count===8&&v===target?1:0)
    }
    if(count===8){
      assert.equal(special(f)[0].title,'断带狂暴')
      assert.equal(target.mods.resist,0)
      assert.equal(target.mods.thorns,20)
      assert.equal(f.units[1].mods.thorns,65)
      assert.equal(f.units[1].mods.resist,25)
      assert.equal(f.units[1].haste,4)
      assert.equal(f.units[7].mods.resist,25)
      assert.equal(copy.haste,0)
      assert.equal(target.haste,4)
      attacker.stun=20
      for(const u of f.units)if(u.side)u.mods.thorns=0
      for(let i=3;i<=5;i++){
        Object.assign(target,{stun:0,tempo:100,mp:0,range:10,hp:100})
        playTick(s)
        assert.equal(target.hp>100,i<5)
        assert.equal(special(f).length,0)
      }
      assert.equal(target.mods.thorns,20)
    }else assert.equal(target.mods.thorns,85)
  }
})

test('首领沿用原阵容的常驻羁绊，但不能补八人席位',()=>{
  const squad=team('球场')
  squad[7].boss=8
  assert.equal(bonds(squad).球场,7)
  assert.equal(bonds([squad[0],squad[7]]).球场,2)
})

// EIGHT_SEEDS=20 时对每种阵容做 240 组配对。开局后仅关掉我方额外机制，
// 保持相同对手、站位、队长、种子、装备和六档属性；双方不使用救场。
test('四套排练逐一挑战十二位首领，额外机制均有触发也有败场',async()=>{
  const {start,step}=await import('../rules.mjs')
  const seeds=Number(process.env.EIGHT_SEEDS||8)
  for(const t of Object.keys(pool)){
    const stats={pairs:0,on:0,off:0,gain:0,loss:0,triggered:0}
    for(let boss=0;boss<12;boss++)for(let seed=1;seed<=seeds;seed++){
      const initial=step(step(step(start('cmp',seed,'studio'),'pick',0),'eight',t),'setBoss',boss)
      const [on,off]=[true,false].map(enabled=>{
        const s={...initial,phase:'fight'}
        const f=s.fight=begin(s)
        assert.equal(f.bonds[0][t],8)
        if(!enabled){
          f.bonds[0][t]=7
          if(f.nests)delete f.nests[0]
        }
        let triggered=false
        while(s.phase==='fight'){
          playTick(s)
          if(f.fx.some(e=>!e.side&&e.type==='eight'))triggered=true
          assert.ok(f.beat<=48)
        }
        if(triggered)stats.triggered++
        if(!enabled)assert.equal(triggered,false)
        return f.won
      })
      stats.pairs++
      if(on)stats.on++
      if(off)stats.off++
      if(on&&!off)stats.gain++
      if(!on&&off)stats.loss++
    }
    console.log(t,JSON.stringify(stats))
    assert.ok(stats.triggered>0&&stats.on>0&&stats.on<stats.pairs)
  }
})

test('连续演出优先补满最缺能量的唱跳主力',()=>{
  const s=game('唱跳'),f=s.fight
  for(const u of f.units.filter(u=>!u.side)){
    u.mp=u.uid===1?100:u.uid===4?0:50
    if(u.uid!==1)u.stun=2
  }
  playTick(s)
  const [event]=special(f)[0].events
  assert.equal(event.target,4)
  assert.equal(event.n,100)
})
