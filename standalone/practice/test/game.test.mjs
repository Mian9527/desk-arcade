import test from 'node:test'
import assert from 'node:assert/strict'
import { start, step } from '../rules.mjs'
import { heroes } from '../roster.mjs'
import { lineup, twists, bosses } from '../rivals.mjs'
import { forecast } from '../fight.mjs'

const open = (seed = 77, mode = 'tour', captain = 0) => step(start('test', seed, mode), 'pick', captain)

const captains=[0,1,2,3,4,5,6,7,8,36,37,38,39,40,41]

test('十五种队长开局，左右各四列六行，商店五席，三个初始上场位', () => {
  for (const i of captains) {
    const s = open(77, 'tour', i)
    assert.equal(s.phase, 'plan')
    assert.equal(s.squad.find(u => u.captain).id, i)
    assert.equal(s.squad.length, 2)
    assert.ok(s.squad.every(u => u.pos >= 0 && u.pos < 48 && u.pos % 8 < 4))
    assert.equal(s.cap, 3)
    assert.equal(s.shop.length, 5)
    assert.equal(s.month, 1)
  }
  assert.throws(() => open(1,'tour',9))
  assert.throws(() => open(1,'tour',42))
  assert.throws(() => open(1,'nope'))
})

test('购买进候场席，布阵可换位上阵、撤回、拒绝越界和超额，卖出退金币', () => {
  const before = open()
  let s = step(before,'buy',0)
  assert.equal(s.gold,9)
  assert.equal(before.gold,10)
  assert.equal(s.squad[2].pos,48)
  assert.throws(()=>step(s,'buy',0))
  assert.throws(()=>step(s,'move',[48,4]))
  s = step(s,'move',[48,19])
  s = step(s,'move',[17,19])
  assert.equal(s.squad[0].pos,19)
  s = step(s,'buy',1)
  assert.throws(()=>step(s,'move',[48,0]))
  s = step(s,'move',[19,48])
  assert.equal(s.squad.find(x=>x.captain).pos,48)
  assert.throws(()=>step(s,'sell',48))
  s = step(s,'move',[17,49])
  const gold = s.gold
  assert.equal(step(s,'sell',49).gold,gold+1)
})

test('三张同星自动升星，优先保留队长和装备，满候场仍可直接合成', () => {
  let s=open()
  s.squad.push(...Array.from({length:8},(_,j)=>({uid:3+j,pos:48+j,id:j,gear:[j],star:1})))
  s.serial=10
  s=step(s,'buy',0)
  assert.equal(s.squad.length,9)
  assert.equal(s.squad[0].star,2)
  assert.equal(s.squad[0].captain,true)
  assert.deepEqual(s.squad[0].gear,[0])
  assert.equal(s.merges,1)
  s.shop=[0,0,0,0,0]
  s.squad=s.squad.slice(0,2)
  for(let j=0;j<5;j++)s=step(s,'buy',j)
  s.shop=[0]
  s=step(s,'buy',0)
  assert.equal(s.squad[0].star,3)
  assert.equal(s.merges,4)
  assert.equal(s.squad.length,2)
})

test('锁店、刷新和升级各走各的，训练 4 金换 4 经验，禁止透支', () => {
  let s=step(open(),'lock')
  assert.equal(s.locked,true)
  s=step(s,'reroll')
  assert.equal(s.gold,8)
  assert.equal(s.locked,false)
  s=step(step(s,'train'),'train')
  assert.equal(s.gold,0)
  assert.equal(s.cap,4)
  assert.throws(()=>step(s,'reroll'))
  assert.throws(()=>step(s,'train'))
})

test('任意两件散件可合成，配方顺序无关，穿脱和卖出不吞装备', () => {
  let s=open()
  s.bag=[0,1,3,3]
  const a=step(s,'craft',[0,1])
  assert.equal(a.bag.length,3)
  assert.deepEqual(a.bag,step(s,'craft',[1,0]).bag)
  assert.throws(()=>step(s,'craft',[2,2]))
  assert.throws(()=>step(a,'craft',[0,2]))
  s=step(a,'equip',[2,27])
  assert.deepEqual(s.squad[1].gear,[11])
  s=step(s,'equip',[0,27])
  assert.throws(()=>step(s,'equip',[0,27]))
  s=step(s,'remove',[27,1])
  s=step(s,'sell',27)
  assert.deepEqual(s.bag,[3,3,11])
})

test('全队上阵，候场者不参战，队友同名不重复计羁绊，空场不能开打', () => {
  let s=step(open(),'buy',0)
  const a=step(s,'fight')
  assert.equal(a.phase,'battle')
  assert.equal(a.fight.units.filter(u=>!u.side).length,2)
  assert.equal(a.fight.bonds[0].球场,2)
  assert.deepEqual(a.fight.units.filter(u=>!u.side).map(u=>u.pos),[17,27])
  assert.equal(step(step(s,'move',[48,3]),'fight').fight.bonds[0].球场,2)
  assert.throws(()=>step(a,'reroll'))
  s=step(step(s,'move',[17,49]),'move',[27,50])
  assert.throws(()=>step(s,'fight'))
})

test('近战绕开同伴逐格接敌，远射原地出手，同种子可复现，单场有时限', () => {
  const s=open()
  s.squad[0].pos=2
  s.squad[1].pos=1
  s.rival.line=[{id:11,uid:-1,pos:5,star:1,gear:[]}]
  s.rival.spots=[]
  const f=step(s,'fight')
  const b=step(f,'tick')
  assert.deepEqual(b,step(f,'tick'))
  assert.equal(b.fight.beat,1)
  assert.equal(b.fight.units[0].pos,2)
  assert.equal(b.fight.units[1].pos,10)
  assert.ok(b.fight.units[2].hp < b.fight.units[2].max)
  let c=b
  while(c.phase==='battle'&&c.fight.beat<60){
    c=step(c,'tick')
    const living=c.fight.units.filter(u=>u.hp>0).map(u=>u.pos)
    assert.equal(new Set(living).size,living.length)
  }
  assert.equal(c.phase,'result')
  assert.equal(c.fight.won,true)
  assert.ok(c.fight.beat<=48)
})

test('背带前排会反伤，机甲开盾，球场弹射，站在指定橙格享受加成', () => {
  let s=open()
  s.squad[1].pos=25
  s.squad.push({uid:3,id:9,pos:19,star:1,gear:[10]})
  s.rival.stage=0
  s.rival.spots=[17,19]
  s.rival.line=[{uid:-1,id:11,pos:20,star:1,gear:[]},{uid:-2,id:9,pos:28,star:1,gear:[]}]
  let b=step(s,'fight')
  assert.equal(b.fight.units[0].mp,60)
  b=step(b,'tick')
  assert.ok(b.fight.fx.some(e=>e.type==='ball'))
  for(let i=0;i<3&&!b.fight.fx.some(e=>e.type==='reflect');i++)b=step(b,'tick')
  assert.ok(b.fight.fx.some(e=>e.type==='reflect'))
  const mech=step(open(6,'tour',4),'fight')
  assert.ok(mech.fight.units[0].shield>0)
})

test('鸡群按 2、4、6 人召唤，初生、分裂和投影不会占同一格', () => {
  const s=open(22,'tour',1)
  s.rival.spots=[]
  let f=step(s,'fight').fight
  assert.equal(f.units.filter(u=>!u.side&&u.chick).length,1)
  s.cap=6
  s.squad.push(...[10,17,31,35].map((id,j)=>({id,uid:3+j,star:1,pos:8*j,gear:[]})))
  s.squad[0].gear=[42]
  f=step(s,'fight').fight
  assert.ok(f.units.some(u=>u.chick&&u.id===17))
  assert.equal(f.units.filter(u=>u.chick&&!u.side).length,3)
  assert.ok(f.units.some(u=>u.summon&&u.id===1))
  assert.equal(new Set(f.units.map(u=>u.pos)).size,f.units.length)
})

test('42 种绝招都能实际释放，闪电五连鞭确实命中五次，鸡皇孵出两只', () => {
  const names=new Set()
  for(let id=0;id<42;id++) {
    const s=open()
    s.squad=[{uid:1,id,pos:19,gear:[6,6],star:2}]
    s.rival.line=[{uid:-1,id:9,pos:20,gear:[],star:3},{uid:-2,id:11,pos:28,gear:[],star:3}]
    s.rival.spots=[]
    const state=step(s,'fight')
    state.fight.units[0].mp=100
    const f=step(state,'tick').fight
    const skill=f.fx.find(e=>e.type==='skill'&&e.side===0)
    assert.ok(skill?.text,'棋子 '+id)
    names.add(skill.text)
    if(id===3)assert.equal(f.fx.filter(e=>e.type==='bolt').length,5)
    if(id===1||id===36)assert.equal(f.units.filter(u=>u.chick).length,id===36?1:2)
    const expected={6:'melon',36:'egg',37:'slash',38:'energy',39:'grill',40:'steam',41:'burst'}[id]
    if(expected)assert.ok(f.fx.some(e=>e.type===expected&&e.side===0),heroes[id].name+' 没有打出 '+expected)
    if(id===37)assert.equal(f.units.filter(u=>u.summon&&!u.chick).length,1)
    assert.ok(f.units.every(u=>Number.isFinite(u.hp)&&u.hp>=0&&u.hp<=u.max))
  }
  assert.equal(names.size,42)
})

test('十二位首领各有技能，平行宇宙按最终阵型复制且不拿走装备', () => {
  for(let boss=0;boss<12;boss++){
    const s=open()
    s.rival.line=[{uid:-99,id:bosses[boss].face,boss,pos:20,gear:[],star:1}]
    s.rival.boss=boss
    s.squad[0].pos=19
    s.squad[0].gear=[0]
    s.rival.spots=[]
    const b=step(s,'fight')
    if(boss===8){
      assert.ok(b.fight.units.some(u=>u.side&&u.id===0&&u.pos===20&&u.gear[0]===0))
      assert.deepEqual(s.squad[0].gear,[0])
      b.fight.units.find(u=>u.boss!=null).pos=21
    }
    b.fight.units.find(u=>u.boss!=null).mp=100
    const f=step(b,'tick').fight
    assert.ok(f.fx.some(e=>e.type==='skill'&&e.side),'boss '+boss)
    assert.ok(f.fx.some(e=>e.side===1&&e.type!=='skill'&&e.type!=='hit'&&e.type!=='crit'),'机制 '+boss)
  }
})

test('每场第三拍起可手动救场一次，不消耗战斗拍，十五位队长反应各异', () => {
  const effects=new Set()
  for(const i of captains){
    let s=open(123,'tour',i)
    s=step(s,'fight')
    assert.throws(()=>step(s,'cue'))
    for(let j=0;j<3;j++)s=step(s,'tick')
    const after=step(s,'cue')
    assert.equal(after.fight.beat,3)
    assert.equal(after.fight.cues,0)
    assert.throws(()=>step(after,'cue'))
    effects.add(after.fight.fx[0].text)
    if(i>=36)assert.ok(after.fight.fx.length>1,heroes[i].name+' 只有字幕')
  }
  assert.equal(effects.size,15)
})

test('打完发工资并结算利息，锁店跨月，三个地点只能去一个', () => {
  let s=step(open(),'lock')
  const shop=s.shop.slice()
  s=step(s,'fight')
  while(s.phase==='battle')s=step(s,'tick')
  assert.equal(s.phase,'result')
  assert.equal(s.fight.won,true)
  assert.equal(s.wins,1)
  assert.equal(s.pay.interest,1)
  assert.ok(s.gold>15)
  assert.ok(s.score>0)
  s=step(s,'next')
  assert.equal(s.month,2)
  assert.equal(s.phase,'route')
  assert.equal(new Set(s.routes).size,3)
  assert.throws(()=>step(s,'route',3))
  s=step(s,'route',0)
  assert.deepEqual(s.shop,shop)
  assert.equal(s.locked,false)
  assert.throws(()=>step(s,'route',0))
})

test('第三个月三选一强化，献祭选择、外景线索和奇遇都有记录', () => {
  const s=open()
  s.phase='route';s.routes=[0,10,11];s.month=3
  const a=step(s,'route',0)
  assert.equal(a.phase,'perk')
  assert.equal(new Set(a.offer).size,3)
  assert.equal(step(a,'perk',1).perks[0],a.offer[1])
  const b=step(s,'route',2)
  assert.equal(b.phase,'location')
  assert.equal(step(b,'spot',1).found,1)
  assert.equal(step(b,'spot',0).found,0)
  const c=step(s,'route',1)
  assert.equal(c.phase,'event')
  assert.equal(step(c,'story',0).phase,'perk')
  assert.throws(()=>step(c,'story',9))
})

test('造型专属、队伍羁绊、孤立加成、翻倍孵鸡和双救场确实改变战斗', () => {
  const s=open(35,'tour',1)
  const plain=step(s,'fight').fight
  s.perks=['star1','school1','team1','wide','brood','encore','ghost','super']
  s.squad[0].pos=0
  const f=step(s,'fight').fight
  assert.equal(f.cues,2)
  assert.equal(f.bonds[0].鸡群,3)
  assert.equal(f.units[0].mods.hatch,2)
  assert.ok(f.units[0].atk>plain.units[0].atk*1.7)
  assert.equal(f.units.filter(u=>u.chick&&!u.side).length,8)
  assert.equal(f.units.filter(u=>u.summon&&!u.chick&&!u.side).length,1)
})

test('每月可选加演，敌方更强，获胜才得额外金币和道具；每日对手不受刷新扰动', () => {
  let s=open(200,'daily')
  const hard=step(s,'challenge')
  assert.equal(hard.risk,true)
  // 最后入场的可能是固定体力的召唤物，逐位核对同一批正式对手。
  const rivals=state=>step(state,'fight').fight.units.filter(u=>u.side&&!u.summon)
  const ordinary=rivals(s),extra=rivals(hard)
  assert.ok(ordinary.length>0)
  assert.deepEqual(extra.map(u=>u.uid),ordinary.map(u=>u.uid))
  for(const [i,u] of extra.entries()){
    assert.ok(u.hp>ordinary[i].hp)
    assert.ok(u.atk>ordinary[i].atk)
  }
  assert.equal(step(hard,'challenge').risk,false)
  const finish=p=>{
    let a=step(p,'fight')
    while(a.phase==='battle')a=step(a,'tick')
    return step(a,'next')
  }
  const a=finish(s)
  const b=finish(step(s,'reroll'))
  assert.deepEqual(a.rival,b.rival)
  assert.deepEqual(a.routes,b.routes)
  assert.equal(a.risk,false)
})

test('通关可以解锁队长奖章和特别结局，重复开局从零算，退场与人气耗尽明确区分', () => {
  const old=open()
  const s=open()
  s.month=30
  s.squad[0].star=3
  s.rival.line=[{uid:-1,id:11,pos:20,star:1,gear:[]}]
  let a=step(s,'fight')
  while(a.phase==='battle')a=step(a,'tick')
  assert.equal(a.phase,'end')
  assert.ok(a.victory&&a.reason.length)
  assert.ok(a.awards.includes('lead0'))
  assert.ok(a.awards.includes('cast0'))
  assert.equal(old.awards.length,0)
  assert.equal(step(old,'retire').reason,'主动退赛')
  assert.throws(()=>step(a,'next'))
})

test('站位决定合拍，开场相邻锁定，第 4 拍自动联手，分开或提前退场失效', () => {
  const base=open()
  const alone=step(base,'fight')
  assert.deepEqual(alone.fight.duets,[])
  const together=step(step(base,'move',[17,18]),'fight')
  assert.equal(together.fight.duets.length,1)
  assert.equal(together.fight.duets[0].beat,4)
  together.fight.beat=3
  const f=step(together,'tick').fight
  assert.ok(f.fx.some(e=>e.type==='duet'&&e.text==='鹅来运转'))
  assert.ok(f.fx.some(e=>e.type==='ball'))
  together.fight.units[1].hp=0
  assert.ok(!step(together,'tick').fight.fx.some(e=>e.type==='duet'))
})

test('罚站按实际错过的行动次数算，二拍合招不会因为先手多控一回合', () => {
  const s=step(open(333,'rush',1),'move',[17,18])
  const b=step(s,'fight')
  b.fight.beat=3
  const first=step(b,'tick')
  const target=first.fight.fx.find(e=>e.type==='stun').target
  const victim=s=>s.fight.units.find(u=>u.uid===target)
  assert.equal(victim(first).stun,1)
  assert.equal(victim(step(first,'tick')).stun,0)
})

test('从商店拖入指定格，已有棋子退回候场，非法落点不扣钱；满场允许换人', () => {
  let s=open()
  s=step(s,'deploy',[0,2])
  assert.equal(s.gold,9)
  assert.equal(s.squad.find(u=>u.pos===2).id,0)
  const id=s.shop[1]
  const cost=heroes[id].cost
  assert.throws(()=>step(s,'deploy',[1,6]))
  assert.throws(()=>step(s,'deploy',[1,1]))
  assert.equal(s.gold,9)
  s=step(s,'deploy',[1,27])
  assert.equal(s.gold,9-cost)
  assert.equal(s.squad.find(u=>u.pos===27).id,id)
  assert.equal(s.squad.find(u=>u.pos===48).id,11)
  assert.equal(s.shop[1],null)
})

test('临时赛制会提前预告，普通月按种子轮换，大考不叠加，刷商店不会重抽', () => {
  const s=open()
  assert.equal(s.rival.twist,-1)
  const list=[]
  for(let month=3;month<=23;month+=2){
    const state={...s,initial:8675,seed:8675,month}
    const a=lineup(state)
    list.push(a.twist)
    assert.equal(lineup({...s,initial:8675,month,seed:9999}).twist,a.twist)
  }
  assert.equal(new Set(list).size,11)
  assert.equal(lineup({...s,month:12}).twist,-1)
  assert.equal(lineup({...s,mode:'endless',month:5}).twist,-1)
})

test('第 5 拍双方遵循同一条临时赛制，11 项都有真实效果，下一拍不重复', () => {
  for(const [id,rule] of twists.entries()){
    const s=open()
    s.rival.twist=id
    const b=step(s,'fight')
    b.fight.beat=4
    for(const side of [0,1]){
      const team=b.fight.units.filter(u=>u.side===side)
      team[0].pos=side?7:0
      team[1].pos=(side?6:1)+(id===3?24:0)
      if(id===5)b.fight.units.push({...team[0],pos:side?15:8,uid:300+side,mods:{}})
    }
    for(const u of b.fight.units){u.tempo=-500;u.hp-=10;u.mp=76}
    const f=step(b,'tick')
    assert.equal(f.fight.fx.filter(e=>e.type==='twist'&&e.text===rule[0]).length,1)
    for(const side of [0,1]){
      const team=f.fight.units.filter(u=>u.side===side)
      const changed=[
        ()=>team.some(u=>u.chick), ()=>team.some(u=>u.shield>0), ()=>team.some(u=>u.stun),
        ()=>team.some(u=>u.mp===100), ()=>team.some(u=>u.pos%8===(side?0:7)),
        ()=>team.some(u=>u.stun), ()=>team.some(u=>u.stopped===5&&u.taken),
        ()=>f.fight.fx.some(e=>e.type==='shield'&&e.side===side), ()=>team.every(u=>u.hp===u.max),
        ()=>team.every(u=>u.haste>=7), ()=>team.some(u=>u.again)
      ]
      assert.ok(changed[id](),rule[0])
    }
    assert.ok(!step(f,'tick').fight.fx.some(e=>e.type==='twist'))
  }
})

test('录像记下开局身份和每一拍实际行动顺序，包含移动、追踪目标、施法与停手', () => {
  const s=step(open(14),'fight')
  assert.equal(s.game,'practice')
  assert.deepEqual(s.sides,['player','cpu'])
  const t=step(s,'tick')
  const ids=new Set(s.fight.units.map(v=>v.uid))
  assert.ok(t.fight.turns.length>=2)
  for(const [uid,act,target] of t.fight.turns){
    assert.ok(ids.has(uid))
    assert.ok(['attack','cast','advance','wait','stun','out'].includes(act))
    if(!['out','stun'].includes(act))assert.ok(ids.has(target))
  }
})

test('首张外景解锁一次换阵重拍，败场收益和损失一起撤回，终场失利也能重试，不能反复刷', () => {
  const s=open(53,'rush')
  s.phase='location';s.photo=0;s.month=3
  const ready=step(s,'spot',1)
  assert.ok(ready.retake)
  ready.month=10
  const b=step(ready,'fight')
  for(const u of b.fight.units)if(!u.side)u.hp=0
  const loss=step(b,'tick')
  assert.equal(loss.phase,'result')
  assert.equal(loss.pending,'最终考核失利')
  assert.equal(step(loss,'next').reason,'最终考核失利')
  const again=step(loss,'retake')
  assert.equal(again.seq,loss.seq+1)
  assert.equal(again.phase,'plan')
  assert.equal(again.retake,false)
  for(const key of ['squad','shop','rival','score','hp','losses','gold','bag','earned','awards','seed'])assert.deepEqual(again[key],ready[key],key)
  assert.throws(()=>step(again,'retake'))
  const retry=step(again,'fight')
  assert.deepEqual(retry.fight,beforeLoss(ready))
  function beforeLoss(state){return step(state,'fight').fight}
  for(const u of retry.fight.units)if(!u.side)u.hp=0
  const final=step(retry,'tick')
  assert.equal(final.phase,'end')
  assert.throws(()=>step(final,'retake'))
  for(const mode of ['daily','endless'])assert.ok(!step({...s,mode},'spot',1).retake)
})

test('同一支队伍同一个对手，预览不消耗随机数，前移一格激活合拍并翻盘', () => {
  const before=open(17,'rush')
  before.difficulty=1
  const untouched=structuredClone(before)
  const first=forecast(before,before.squad[0].uid)
  assert.deepEqual(before,untouched)
  assert.equal(first.unit.pos,17)
  assert.equal(first.cells.includes(20),true)
  assert.equal(first.cells.includes(21),false)
  const fight=(s)=>{
    let turn=step(s,'fight')
    while(turn.phase==='battle')turn=step(turn,'tick')
    return turn.fight
  }
  const after=step(before,'move',[17,18])
  assert.deepEqual(after.rival,before.rival)
  assert.equal(fight(before).won,false)
  const rematch=fight(after)
  assert.equal(rematch.duets[0].played,true)
  assert.equal(rematch.won,true)
})

test('两件复活装叠加只触发一次，回复体力不能超过上限', () => {
  const s=open()
  s.squad[0].gear=[57,57]
  let base=step(s,'fight')
  const hero=base.fight.units[0]
  assert.equal(hero.mods.revive,120)
  hero.hp=1
  for(const u of base.fight.units){
    if(u.side){u.atk=250;u.range=9;u.pos=u.uid===-1?20:21}
    else if(!u.captain)u.hp=0
  }
  base.fight.units=base.fight.units.filter(u=>u.side===0||u.uid===-1)
  const f=step(base,'tick').fight
  const unit=f.units[0]
  assert.ok(unit.revived)
  assert.equal(unit.hp,unit.max)
})
