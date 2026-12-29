import test from 'node:test'
import assert from 'node:assert/strict'
import { start, step } from '../rules.mjs'
import { begin, playTick, rescue, stats } from '../fight.mjs'
import { bosses } from '../rivals.mjs'
import { recipe } from '../gear.mjs'

test('镜像队员不吃敌军、风险或赛程倍率，战斗装备独立于原件',()=>{
  const p={uid:1,id:0,captain:true,star:3,gear:[recipe(0,5),recipe(1,1)]}
  for(const mode of ['tour','studio','daily','rush','endless']){
    const s={mode,month:30,difficulty:2,risk:true,rival:{boss:8}}
    const blue=stats(s,p),red=stats(s,p,1)
    assert.deepEqual(red,{...blue,side:1})
    assert.notEqual(red.gear,p.gear)
    assert.notEqual(red.gear,blue.gear)
  }
})

test('流星雨首领沿用原赛程强度，不为影子另加补偿',()=>{
  const p={uid:-99,id:bosses[8].face,boss:8,star:1,gear:[]}
  const s={mode:'tour',month:30,difficulty:0,rival:{boss:8}}
  assert.equal(stats(s,p,1).max,1729)
  assert.equal(stats({...s,difficulty:2,risk:true},p,1).max,3025)
  assert.equal(stats({...s,mode:'studio'},p,1).max,651)
  assert.equal(stats({...s,mode:'rush',month:10},p,1).max,1296)
})

function duel(boss,style,positions=[19],gear=[]){
  const s=step(start('duel',232,'tour'),'pick',0)
  s.phase='battle'
  s.squad=positions.map((pos,i)=>({uid:1+i,id:0,pos,gear:i?[]:gear,star:1,captain:i===0}))
  s.rival={boss,style,spots:[],twist:-1,line:[{uid:-99,id:bosses[boss].face,boss,pos:20,star:1,gear:[]}]}
  s.fight=begin(s)
  return s
}

test('十二位大考首领的招牌效果逐一落在实战单位上',()=>{
  for(let id=0;id<12;id++){
    const s=duel(id,undefined,[17,19])
    const f=s.fight
    const [lead,front]=f.units
    const boss=f.units.find(u=>u.boss===id)
    for(const v of f.units)if(v!==boss)v.stun=1
    boss.mp=100
    boss.pos=id===8?21:20
    if(id===1)boss.hp-=100
    if(id===11)f.units.push({...front,side:1,uid:-1,hp:0,pos:23})
    playTick(s)
    assert.equal(boss.casts,1,bosses[id].name)
    const effects=type=>f.fx.filter(e=>e.source===boss.uid&&e.type===type)
    switch(id){
      case 0: assert.equal(effects('stun')[0].target,lead.uid);break
      case 1:
        assert.equal(effects('ball').length,2)
        assert.equal(lead.mp,0)
        assert.ok(boss.healing>0);break
      case 2:
        assert.ok(boss.shield>0)
        assert.equal(effects('egg').length,1)
        boss.hp=1
        boss.shield=0
        lead.tempo=100
        playTick(s)
        assert.equal(effects('egg').length,4);break
      case 3: assert.equal(effects('wave').length,2);break
      case 4:
        assert.equal(effects('slash')[0].target,lead.uid)
        assert.notEqual(boss.pos,20);break
      case 5:
        assert.equal(effects('stun').length,2)
        assert.ok(boss.shield>0);break
      case 6: assert.deepEqual(effects('bolt').map(e=>e.target),[1,1,1,1,1,1]);break
      case 7:
        assert.equal(front.pos,18)
        assert.equal(effects('stun')[0].target,front.uid);break
      case 8: assert.equal(effects('ball').length,2);break
      case 9: assert.equal(f.units.filter(v=>v.chick).length,2);break
      case 10: assert.equal(boss.taunt,3);assert.ok(boss.shield>0);break
      case 11:
        assert.equal(effects('revive')[0].target,-1)
        assert.ok(f.units.at(-1).hp>0)
        assert.equal(f.units.at(-1).revived,true);break
    }
  }
})

test('读谱人的常规施法单体命中，不依赖追击',()=>{
  const s=duel(12,'range',[17,19])
  s.fight.units.at(-1).mp=100
  playTick(s)
  const f=s.fight.fx.filter(e=>e.source===-99)
  assert.equal(f[0].type,'skill')
  assert.equal(f[0].text,'点名独奏')
  assert.equal(f.length,2)
  assert.equal(f[1].target,2)
  assert.ok(f[1].n>0)
})

test('健身房教头仅在施法当拍及随后两拍反伤，不永久反伤',()=>{
  const s=duel(10)
  const [hero,boss]=s.fight.units
  boss.mp=100
  playTick(s)
  assert.equal(boss.casts,1)
  for(const beat of [2,3,4]){
    hero.mp=0
    hero.tempo=100
    boss.stun=1
    playTick(s)
    assert.ok(s.fight.fx.some(e=>e.source===hero.uid&&['hit','crit'].includes(e.type)))
    assert.equal(s.fight.fx.some(e=>e.type==='reflect'),beat<=3)
  }
})

function advance(s,beat){
  while(s.phase==='battle'&&s.fight.beat<beat)playTick(s)
  assert.equal(s.fight.beat,beat)
}

test('读谱人第3拍锁定底线，第6拍才打击原目标；改阵前压能提前避开',()=>{
  const s=duel(12,'range',[17,19])
  advance(s,2)
  assert.equal(s.fight.scoreCall,undefined)
  playTick(s)
  const f=s.fight
  assert.deepEqual(f.scoreCall.targets,[1])
  assert.equal(f.scoreCall.due,6)
  assert.equal(f.scoreCall.status,'warning')
  assert.equal(f.fx[0].scoreCall,'warning')
  advance(s,5)
  assert.equal(f.scoreCall.status,'warning')
  playTick(s)
  assert.equal(f.scoreCall.status,'resolved')
  assert.equal(f.fx[0].scoreCall,'resolved')
  assert.equal(f.fx[1].target,1)
  assert.ok(f.fx[1].n>0)
  const moved=duel(12,'range',[18,19])
  advance(moved,3)
  assert.deepEqual(moved.fight.scoreCall.targets,[])
  assert.equal(moved.fight.scoreCall.status,'cancelled')
})

test('读谱人预警期间每一拍都可消耗一次救场打断，过期不追回，读档分支互不污染',()=>{
  const s=duel(12,'range',[17,19])
  advance(s,2)
  assert.throws(()=>rescue(s),/未就绪/)
  advance(s,3)
  for(const beat of [3,4,5]){
    const branch=JSON.parse(JSON.stringify(s))
    advance(branch,beat)
    rescue(branch)
    assert.equal(branch.fight.scoreCall.status,'countered')
    assert.ok(branch.fight.fx.some(e=>e.scoreCall==='countered'))
    assert.equal(branch.fight.cues,0)
    assert.throws(()=>rescue(branch),/未就绪/)
    advance(branch,6)
    assert.equal(branch.fight.scoreCall.status,'countered')
    assert.ok(!branch.fight.fx.some(e=>e.scoreCall==='resolved'))
  }
  advance(s,6)
  rescue(s)
  assert.equal(s.fight.scoreCall.status,'resolved')
})

test('预警期击退读谱人会立刻取消追击',()=>{
  const s=duel(12,'range',[17,19])
  advance(s,3)
  const f=s.fight
  f.units.at(-1).hp=1
  f.units[0].tempo=100
  playTick(s)
  assert.equal(f.won,true)
  assert.equal(f.scoreCall.status,'cancelled')
  assert.ok(f.fx.some(e=>e.scoreCall==='cancelled'))
})

test('同一突袭手换上防风耳罩后能挡住快攻谱，不改变点名',()=>{
  for(const protectedByGear of [false,true]){
    const gear=[recipe(4,5)]
    if(protectedByGear)gear.push(recipe(4,7))
    const s=duel(12,'rush',[17],gear)
    const [player,boss]=s.fight.units
    boss.stun=6
    advance(s,3)
    assert.deepEqual(s.fight.scoreCall.targets,[1])
    advance(s,6)
    assert.equal(player.stun,protectedByGear?0:1)
    assert.equal(player.stopped===6,!protectedByGear)
  }
})

test('五种谱面各有锁定条件，护盾挡冲击，唱跳谱只扣当下剩余能量',()=>{
  for(const [style,targets] of [
    ['swarm',[1,2,4]],['rush',[3]],['chorus',[2]],['range',[1,4]],['guard',[1,2,4]]
  ]){
    const s=duel(12,style,[17,18,19,9])
    const f=s.fight
    // 第 2 拍末局面。第 4 人是召唤物，仅与 1、2 相邻时会触发两人的防守谱。
    const [a,b,c,d,boss]=f.units
    boss.pos=23
    c.pos=20
    d.summon=true
    b.mp=60
    a.mp=59
    f.beat=2
    for(const v of f.units)v.stun=3
    playTick(s)
    assert.deepEqual(f.scoreCall.targets,targets,style)
    advance(s,5)
    a.shield=100
    b.mp=32
    playTick(s)
    assert.equal(f.fx[0].scoreCall,'resolved')
    const events=f.fx.slice(1,1+f.fx[0].span)
    if(style==='rush'){
      assert.equal(events[0].type,'stun')
      assert.equal(c.stun,1)
    }else if(style==='chorus'){
      assert.equal(events[0].n,-32)
    }else assert.ok(events[0].blocked>0)
  }
})
