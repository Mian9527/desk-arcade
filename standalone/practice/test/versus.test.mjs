import test from 'node:test'
import assert from 'node:assert/strict'
import * as game from '../versus.mjs'
import { start } from '../rules.mjs'
import { piece } from '../roster.mjs'

function player(seat,leader,offset=0){
  const team=start('private',1)
  team.leader=leader
  team.shop=[1,3,4]
  team.squad=[leader,11,12,13].map((id,i)=>piece(team,id,offset+[2,3,10,11][i]))
  team.squad[0].captain=true
  team.squad.push(piece(team,42,48))
  return {seat,team}
}

const coop=()=>game.createBattle({mode:'coop',round:1,seed:12,left:[player(0,2),player(1,3,24)],right:[]})

test('合作上下各四人，排除替补，两个队长对全队各可救场一次',()=>{
  const battle=coop()
  const own=battle.state.units.filter(u=>!u.side&&!u.summon)
  assert.equal(own.length,8)
  assert.equal(new Set(own.map(u=>u.uid)).size,8)
  assert.ok(battle.state.units.some(u=>u.boss!=null))
  assert.throws(()=>game.rescueBattle(battle,0))
  for(let i=0;i<3;i++)game.tickBattle(battle)
  for(const seat of [1,0]){
    game.rescueBattle(battle,seat)
    const view=game.battleView(battle,seat)
    assert.equal(view.cues,0)
    assert.equal(view.fx[0].source,own.find(u=>u.seat===seat&&u.captain).uid)
    assert.ok(view.fx.some(e=>own.some(u=>u.seat!==seat&&u.uid===e.target)))
    assert.throws(()=>game.rescueBattle(battle,seat))
  }
})

function producer(){
  const red=player(7,0)
  red.team.squad[0].gear=[0,1]
  red.team.squad[0].moveId=3
  return game.createBattle({mode:'producer',round:12,seed:8,left:[{...structuredClone(red),seat:2}],right:[red]})
}

test('对称对战的属性、装备、招式、合拍和救场对等，红方看到自己的半场',()=>{
  const battle=producer()
  const view=seat=>game.battleView(battle,seat)
  const own=seat=>view(seat).units.find(u=>!u.side&&u.captain)
  const a=own(2),b=own(7)
  assert.equal(b.seat,7)
  assert.equal(a.pos,b.pos)
  assert.equal(a.atk,b.atk)
  assert.equal(a.hp,b.hp)
  assert.deepEqual(b.gear,[0,1])
  assert.equal(b.moveId,3)
  assert.ok(b.mods.attack>0)
  assert.equal(view(7).duets.filter(d=>d.beat===4).length,2)
  for(let i=0;i<3;i++)game.tickBattle(battle)
  for(const seat of [7,2]){
    game.rescueBattle(battle,seat)
    assert.equal(view(seat).fx[0].side,0)
    assert.equal(view(seat).fx[0].source,own(seat).uid)
    assert.ok(view(seat).fx.some(e=>e.target===own(seat===2?7:2).uid))
  }
  game.tickBattle(battle)
  assert.equal(view(2).fx.filter(e=>e.type==='duet').length,2)
  assert.deepEqual(view(2).fx.map(e=>e.to^7),view(7).fx.map(e=>e.to))
})

test('合作十轮均有首领，侦察与开战一致；对战逐拍存取后可继续至一致结算',()=>{
  const left=[player(0,0),player(1,1,24)]
  const battles=[producer()]
  for(let round=1;round<=10;round++){
    const seed=round*8
    const battle=game.createBattle({mode:'coop',round,seed,left,right:[]})
    assert.deepEqual(game.previewRival(round,seed,left),battle.rival)
    assert.ok(battle.state.units.some(u=>u.boss!=null))
    battles.push(battle)
  }
  for(const battle of battles){
    let rebuilt=JSON.parse(JSON.stringify(battle))
    while(battle.winner===null){
      assert.ok(battle.state.beat<48)
      game.tickBattle(battle)
      game.tickBattle(rebuilt)
      assert.equal(JSON.stringify(rebuilt),JSON.stringify(battle))
      rebuilt=JSON.parse(JSON.stringify(rebuilt))
    }
    for(const p of battle.players){
      const view=game.battleView(battle,p.seat)
      assert.equal(view.won,battle.winner===p.side)
      for(const key of ['gold','seed','shop','bag','perks'])assert.ok(!(key in view))
    }
    assert.throws(()=>game.tickBattle(battle))
  }
})

test('红方重辣、蒸汽和机甲鸡按己方方向生效',()=>{
  for(const leader of [39,40,1,36]){
    const battle=game.createBattle({mode:'producer',round:1,seed:73,left:[player(2,0)],right:[player(3,leader)]})
    for(let i=0;i<3;i++)game.tickBattle(battle)
    const view=()=>game.battleView(battle,3)
    const before=view()
    game.rescueBattle(battle,3)
    const after=view()
    if(leader===39){
      game.tickBattle(battle)
      assert.ok(view().turns.some(t=>t[1]==='burn'))
    }else if(leader===40){
      assert.ok(after.units.some(u=>u.side&&u.pos>before.units.find(v=>v.uid===u.uid).pos))
    }else if(leader===1){
      assert.ok(after.units.some(u=>!u.side&&u.chick&&u.haste===100))
    }else assert.ok(after.fx.some(e=>e.type==='seed'&&!e.side))
  }
})

test('镜像副本不能额外救场，真实席位用完后总次数归零',()=>{
  const battle=game.createBattle({mode:'producer',round:7,seed:9,left:[player(1,2)],right:[player(-2,3)]})
  for(let i=0;i<3;i++)game.tickBattle(battle)
  assert.throws(()=>game.rescueBattle(battle,-2))
  game.rescueBattle(battle,1)
  assert.equal(battle.state.cues,0)
  assert.equal(game.battleView(battle,1).cues,0)
})
