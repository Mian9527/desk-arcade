import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import {lineup,opponents,bosses} from '../rivals.mjs'
import {home,piece,heroes} from '../roster.mjs'
import {gear} from '../gear.mjs'
import {table} from '../table.mjs'
import {pilot} from './pilot.mjs'

test('生涯前两次大考前逐月补足对手，养成差异不会改变赛程',()=>{
  const s=step(start('赛程',73425),'pick',0)
  const expected=[2,3,4,5,6,7,7,7,7,7,7,8]
  for(const [i,n] of expected.entries()){
    const month=i+1
    const rival=lineup({...s,month})
    const side=opponents({...s,rival})
    assert.equal(side.length,n,'第 '+month+' 月')
    assert.ok(side.every(v=>!home(v.pos)&&v.pos>=0&&v.pos<48))
    assert.equal(new Set(side.map(v=>v.pos)).size,side.length)
    assert.deepEqual(lineup({...s,month,squad:[],gold:0,hp:1,streak:-4}),rival)
  }
})

test('生涯前两月留出练手机会，第三月起每支队都亮出一件能在场上生效的招牌装备',()=>{
  const s=step(start('侦察',3852),'pick',0)
  const teams=new Set(), shapes=new Set()
  for(let i=0;i<40;i++){
    const day={...s,seed:1234567*i}
    for(const month of [1,2]){
      const {line,tip}=lineup({...day,month})
      assert.ok(line.every(u=>u.star===1&&!u.gear.length))
      assert.equal(tip,'')
    }
    const {line,name,tip}=lineup({...day,month:3})
    teams.add(name)
    shapes.add(Math.floor(line[0].pos/8))
    const worn=line.flatMap(u=>u.gear)
    assert.equal(worn.length,1,name)
    assert.equal(gear[worn[0]].parts.length,2)
    assert.ok(tip)
    assert.ok(line.every(u=>u.star===1))
    for(const hero of heroes)if(tip.includes(hero.name))assert.ok(line.some(u=>u.id===hero.id),tip)
  }
  assert.equal(teams.size,13)
  assert.ok(shapes.size>2)
})

test('首考前亮出二星主力，第二次大考前分批补上二星队友，其它赛程仍按原速升星',()=>{
  const stars=(mode,months)=>months.map(month=>{
    const {line}=lineup({...start('养成',92328,mode),month})
    return line.filter(u=>u.star>=2).length
  })
  assert.deepEqual(stars('tour',[3,4,5,6,7,9,10,12,13,15]),[0,1,2,2,2,2,3,3,3,4])
  assert.deepEqual(stars('endless',[3,4,6,7,9,10,12,13,15]),[0,0,1,1,2,2,3,3,4])
  for(const mode of ['rush','daily'])assert.deepEqual(stars(mode,[2,3,4]),[0,1,2])
})

test('前两次大考前优先培养佩戴招牌装备的队员，首领单算',()=>{
  const day=start('主力',341)
  for(let i=0;i<40;i++){
    for(const month of [4,5,6,7,10,12,13]){
      const {line}=lineup({...day,seed:1234567*i,month})
      const equipped=line.filter(u=>u.boss==null&&u.gear.length)
      assert.equal(equipped.length,1)
      if(month<=12)assert.equal(equipped[0].star,2)
      assert.ok(line.every(u=>u.boss==null||u.star===1))
    }
  }
})

test('进阶第四月重拍，队长换上橙格能翻盘，卸下压哨绝杀或错过救场都会落败',()=>{
  // 第二月找梗后，第三月的理发邀约占用原本的免签位。以新路线下的败局验证翻盘条件。
  const first=step(start('换位重拍',559,'tour',1),'pick',2)
  let lost
  for(const {state} of pilot(first,{limit:4})){
    if(state.month===4&&state.phase==='result')lost=state
  }
  assert.equal(lost.fight.won,false)
  const retake=step(lost,'retake')
  assert.deepEqual(retake.rival,lost.rival)
  assert.deepEqual(retake.shop,lost.shop)
  assert.equal(retake.seed,lost.beforeFight.seed)
  // 对面二星熊猫教头削盾后，原阵容换位就能赢。四组对照统一让双马尾下移一格。
  const plan=step(retake,'move',[25,33])
  const captain=plan.squad.find(u=>u.captain)
  const spot=plan.rival.spots[0]
  const swapped=step(plan,'move',[captain.pos,spot])
  const play=(state,rescue)=>{
    let b=step(state,'fight')
    while(b.phase==='battle')b=step(b,rescue&&b.fight.beat===4&&b.fight.cues?'cue':'tick')
    return b.fight.won
  }
  assert.equal(play(retake,true),false)
  assert.equal(play(plan,true),false)
  assert.equal(play(swapped,true),true)
  assert.equal(play(swapped,false),false)
  assert.equal(gear[captain.gear[1]].name,'压哨绝杀')
  assert.equal(play(step(swapped,'remove',[spot,1]),true),false)
})

// 只让一名投手行动。相同体力和护甲的六位对手分别列在球场中线，便于比较站位影响。
function volley(id,{basic=false}={}){
  const s=step(start('试射',123),'pick',0)
  s.squad=[piece(s,id,19,2)]
  s.rival.spots=[]
  s.rival.line=[20,28,36,44,12,4].map((pos,i)=>({uid:-1-i,id:9,pos,star:3,gear:[]}))
  const b=step(s,'fight')
  for(const u of b.fight.units){
    if(u.side)u.stun=1
    else if(basic)u.mods.bounce=5
    else u.mp=100
  }
  return step(b,'tick').fight.fx.filter(e=>e.n>0)
}

test('宇宙鸡场集中砸落点和邻格，隔开站位可避开一半伤害',()=>{
  const shots=volley(35)
  assert.equal(shots.length,6)
  const direct=shots.find(e=>e.to===20)
  assert.ok(direct.n>0)
  for(const e of shots){
    if([12,20,28].includes(e.to))assert.equal(e.n,direct.n)
    else assert.ok(Math.abs(e.n*2-direct.n)<=1)
  }
})

test('完全体的绝招从第三人起递减，普通弹射保留前两跳，队长招牌三投威力一致',()=>{
  const full=volley(26).map(e=>e.n)
  assert.equal(full.length,6)
  assert.equal(full[1],full[0])
  for(let i=2;i<full.length;i++)assert.ok(full[i]<full[i-1]&&full[i]>=full[0]*.5)
  const jumps=volley(0,{basic:true}).filter(e=>e.type==='ball').map(e=>e.n)
  assert.equal(jumps.length,5)
  assert.equal(jumps[0],jumps[1])
  assert.ok(jumps[2]<jumps[1]&&jumps[4]<jumps[2])
  const captain=volley(0)
  assert.equal(captain.length,3)
  assert.ok(captain.every(e=>e.n===captain[0].n))
})

test('中期主题阵容带装备入场，布阵时能看到可操作的反制提示',()=>{
  const s=step(start('对手预告',3852),'pick',0)
  const teams=new Set(), shapes=new Set()
  for(let i=0;i<40;i++){
    s.month=15
    s.rival=lineup({...s,seed:1234567*i})
    const {name,line,tip}=s.rival
    teams.add(name)
    assert.ok(tip&&table(s,{selected:null,earned:new Set()}).includes(tip))
    const worn=line.flatMap(u=>u.gear)
    assert.equal(worn.length,2)
    assert.ok(worn.every(id=>gear[id]?.parts.length===2))
    const back=line.find(u=>heroes[u.id].range>1)
    if(back)shapes.add(back.pos)
    assert.equal(new Set(line.map(u=>u.pos)).size,8)
  }
  assert.equal(teams.size,13)
  assert.ok(shapes.size>2)
})

test('十月短赛第三至五月就有成型阵容，不与长赛前两次大考共用同一人口曲线',()=>{
  for(const mode of ['rush','daily']){
    const s=step(start('短赛',182,mode),'pick',2)
    const seats=Array.from({length:9},(_,i)=>lineup({...s,month:i+1}).line.length)
    assert.deepEqual(seats,[2,4,5,6,6,7,7,8,8])
    // 短赛第四月鸡场少一位队员，首件装备仍留给未上场的机甲战鸡。
    const {line}=lineup({...s,seed:0,month:4})
    assert.deepEqual(line.filter(u=>u.boss==null).map(u=>u.id),[10,9,1,31,11])
    assert.deepEqual(line.filter(u=>u.boss==null).flatMap(u=>u.gear),[])
  }
})

test('两档加演均有额外积分，只有大考加演掉散件，胜利红包不与加演乘算',()=>{
  function finish(month,risk,bonus,win=true){
    const s=step(start('加演奖励',61),'pick',0)
    s.month=month
    if(bonus)s.perks.push('dividend')
    let b=step(risk?step(s,'challenge'):s,'fight')
    for(const u of b.fight.units)if(!!u.side===win)u.hp=0
    return step(b,'tick')
  }
  for(const month of [3,6]){
    const plain=finish(month,false,false)
    const risk=finish(month,true,false)
    const plus=finish(month,true,true)
    assert.equal(risk.gold-plain.gold,month===6?4:2)
    assert.equal(plus.gold-risk.gold,2)
    assert.equal(risk.score-plain.score,150)
    assert.equal(risk.bag.length-plain.bag.length,month===6?1:0)
    const miss=finish(month,true,true,false)
    const loss=finish(month,false,false,false)
    assert.equal(miss.gold,loss.gold)
    assert.equal(miss.hp,loss.hp-5)
    assert.equal(miss.pay.gift,undefined)
  }
})

test('正式生涯能排到十二位首领和读谱人，逐一击败后授予对应奖章',()=>{
  const seen=new Set()
  for(const month of [6,12,18,24,30]){
    for(let i=0;i<20;i++){
      const s=step(start('正式大考',13249*i),'pick',4)
      const exam=step({...s,phase:'result',month:month-1},'next')
      const id=exam.rival.boss
      if(seen.has(id))continue
      const b=step({...exam,phase:'plan'},'fight')
      assert.ok(b.fight.units.some(u=>u.boss===id))
      for(const u of b.fight.units)if(u.side)u.hp=0
      assert.ok(step(b,'tick').awards.includes('boss'+id))
      seen.add(id)
    }
  }
  assert.deepEqual([...seen].sort((a,b)=>a-b),bosses.map(b=>b.id))
})

test('键盘大魔王亮出快进鞋，进射程就点名正式主力，召唤物不能顶替',()=>{
  const s=step(start('开场抢麦',2325),'pick',0)
  s.month=18
  const candidates=Array.from({length:12},(_,i)=>lineup({...s,seed:734576*i}))
  s.rival=candidates.find(r=>r.boss===6)
  assert.match(s.rival.tip,/快进鞋/)
  assert.ok(table(s,{selected:null,earned:new Set()}).includes(s.rival.tip))
  s.squad=[piece(s,9,19),piece(s,26,27,3)]
  s.rival.spots=[]
  const b=step(s,'fight')
  const boss=b.fight.units.find(u=>u.boss===6)
  const front=b.fight.units[0]
  b.fight.units.push({...front,uid:999,summon:true,hp:1,pos:11,atk:999})
  assert.equal(boss.mp,100)
  const {fx}=step(b,'tick').fight
  const shots=fx.filter(e=>e.source===boss.uid&&e.type==='bolt')
  assert.ok(shots.length)
  assert.ok(shots.every(e=>e.target===s.squad[1].uid))
})
