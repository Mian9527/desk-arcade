import test from 'node:test'
import assert from 'node:assert/strict'
import { createMatch, applyMatch, viewMatch } from '../match.mjs'
import { leaders, standing } from '../roster.mjs'

function open(n=2, seed=42) {
  return createMatch({id:'a',mode:n===2?'coop':'producer',seed,
    players:Array.from({length:n},(_,i)=>({seat:i+1,name:'选手'+(i+1)}))})
}
const act=(s,seat,type,input)=>applyMatch(s,seat,input===undefined?{type}:{type,input})
const pick=(s,seat,id=0)=>applyMatch(s,seat,{type:'captain',id})

test('合作分区选队，商店、背包、候场和种子不会发送给队友',()=>{
  for(const id of leaders){
    const s=open()
    const a=pick(s,1,id)
    assert.equal(viewMatch(s,1).team,null)
    assert.equal(viewMatch(a,1).team.shop[0],id)
    const b=act(pick(a,2,3),1,'buy',0)
    const v=viewMatch(b,2)
    assert.equal(v.players[0].squad.length,2)
    assert.ok(v.players[0].squad.every(u=>u.pos<24))
    assert.ok(v.team.squad.every(u=>u.pos>=24))
    assert.doesNotMatch(JSON.stringify(v),/"seed"|"initial"/)
    for(const key of ['bag','shop','team','gold'])assert.ok(!(key in v.players[0]))
    assert.throws(()=>act(b,1,'move',[v.players[0].squad[0].pos,27]))
    assert.throws(()=>pick(b,2,0))
  }
})

test('合作主动准备与超时开战，逐拍到结算，不能冒用时钟和越位救场',()=>{
  let m=pick(pick(open(),1),2,7)
  m=act(m,1,'craft',[0,1])
  m=act(m,1,'equip',[0,m.players[0].team.squad[0].pos])
  m=act(m,1,'ready')
  assert.throws(()=>act(m,1,'reroll'))
  assert.throws(()=>act(m,2,'timeout'))
  m=act(m,2,'ready')
  assert.equal(m.phase,'fight')
  assert.throws(()=>act(m,1,'tick'))
  assert.throws(()=>act(m,2,'cue'))
  for(let i=0;i<3;i++)m=act(m,0,'tick')
  m=act(m,1,'cue')
  assert.equal(viewMatch(m,1).battle.cues,0)
  assert.equal(viewMatch(m,2).battle.cues,1)
  assert.throws(()=>act(m,1,'cue'))
  while(m.phase!=='done'&&m.seq<900){
    const next=act(m,0,m.phase==='fight'?'tick':'timeout')
    assert.equal(next.seq,m.seq+1)
    if(m.round!==next.round){
      assert.equal(next.players[0].team.gold,m.players[0].team.gold+10)
      assert.equal(next.players[1].team.bag.length,m.players[1].team.bag.length+1)
    }
    m=next
  }
  assert.equal(m.phase,'done')
  assert.ok(m.reason)
  assert.equal(m.players[0].hp,m.players[1].hp)
  assert.ok(viewMatch(m,2).battle)
  assert.throws(()=>act(m,0,'tick'))
})

import { heroes } from '../roster.mjs'
test('合作商店分轮解锁高费卡，上场限制始终独立',()=>{
  const seen=new Set()
  for(let seed=1;seed<=20;seed++){
    let m=pick(open(2,seed),1)
    // 分别验证不同赛段、不同种子的付费刷新。
    for(let round=1;round<=6;round++){
      m.round=round
      m=act(m,1,'reroll')
      const team=viewMatch(m,1).team
      assert.equal(team.cap,4)
      for(const id of team.shop){
        const cost=heroes[id].cost
        assert.ok(cost<=2+Math.floor(round/2))
        seen.add(cost)
      }
    }
  }
  assert.ok(seen.has(5))
})

test('4到8人独立对战，奇数轮空打镜像，胜场和血量逐轮追至唯一终局',()=>{
  for(let n=4;n<=8;n++){
    let m=open(n)
    while(m.phase!=='done'){
      assert.ok(m.round<=12)
      const before=m.players.filter(p=>!p.rank)
      m=act(m,0,'timeout')
      const games=before.map(p=>viewMatch(m,p.seat))
      assert.equal(games.filter(v=>v.opponent<0).length,before.length%2)
      for(const v of games){
        assert.ok(v.opponent&&Math.abs(v.opponent)!==v.seat)
        assert.ok(v.battle.units.length>=4)
        assert.ok(v.players.filter(p=>p.seat!==v.seat).every(p=>!p.squad.length))
        if(v.opponent>0)assert.equal(viewMatch(m,v.opponent).opponent,v.seat)
      }
      while(m.phase==='fight'&&m.seq<1000)m=act(m,0,'tick')
      assert.ok(m.seq<1000)
      for(const p of before){
        const next=m.players.find(v=>v.seat===p.seat)
        assert.equal(next.hp,Math.max(0,p.hp-({win:0,draw:8,lose:16})[next.last]))
      }
    }
    assert.ok(m.players.every(p=>p.rank>0))
    assert.ok(m.players.some(p=>p.rank===1))
  }
})

test('离席按模式裁决，淘汰者不得操作，候场玩家离席不改变已有名次',()=>{
  const out=(m,seat)=>applyMatch(m,0,{type:'forfeit',seat})
  assert.equal(out(open(),1).phase,'done')
  let m=act(open(4),0,'timeout')
  assert.throws(()=>applyMatch(m,3,{type:'forfeit',seat:2}))
  m=out(m,1)
  assert.equal(m.players[0].rank,4)
  assert.throws(()=>act(m,1,'cue'))
  m=out(out(m,3),2)
  assert.equal(m.phase,'done')
  assert.equal(m.players[3].rank,1)
  assert.deepEqual(m.players.map(p=>p.rank),[4,2,3,1])
})

test('未选队长超时也不会重抽已展示的首领，动作不可捎带身份字段',()=>{
  const s=pick(open(),1)
  assert.throws(()=>applyMatch(s,1,{type:'ready',seat:2}))
  const preview=viewMatch(s,1).team.rival
  const m=act(s,0,'timeout')
  const actual=viewMatch(m,1).battle.rival
  assert.deepEqual(actual.line,preview.line)
  assert.equal(actual.stage,preview.stage)
})

function coop(seed,play){
  let m=pick(pick(open(2,seed),1,0),2,7)
  const rounds=[]
  while(m.phase!=='done'&&m.seq<1200){
    if(m.phase==='prepare'){
      for(const seat of [1,2]){
        const team=()=>m.players[seat-1].team
        const tryAct=(type,input)=>{
          try{m=act(m,seat,type,input)}catch{return false}
          return true
        }
        if(play){
          while(team().bag.length>=2&&tryAct('craft',[0,1])){}
          if(team().bag.length)tryAct('equip',[0,team().squad[0].pos])
          for(let rolls=0;rolls<6;rolls++){
            for(const [i,id] of team().shop.entries()){
              if(id==null)continue
              if(team().squad.some(u=>u.id===id&&u.star<3))tryAct('buy',i)
              else if(standing(team()).length<4){
                const pos=[3,11,19,10,2].map(p=>p+24*(seat-1)).find(p=>!team().squad.some(u=>u.pos===p))
                tryAct('deploy',[i,pos])
              }
            }
            if(team().gold<5||!tryAct('reroll'))break
          }
        }
        m=act(m,seat,'ready')
      }
    }
    let ticks=0
    while(m.phase==='fight'&&ticks++<120){
      m=act(m,0,'tick')
      if(play&&ticks===3)for(const seat of [1,2])if(m.phase==='fight')m=act(m,seat,'cue')
    }
    rounds.push(m.players[0].last)
  }
  return {rounds,rank:m.players[0].rank}
}
test('相同首领赛程，放置会提前出局，追星满编且双救场可完整通关',()=>{
  const idle=coop(1,false),played=coop(1,true)
  assert.equal(idle.rank,2)
  assert.ok(idle.rounds.length<10)
  assert.equal(played.rounds.length,10)
  assert.equal(played.rank,1)
})
