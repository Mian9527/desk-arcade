import { leaders, buddies, modes, heroes, rand, take, piece, standing, home, bench, major, roundLimit, num, bonds, traits, eightTraits, dailyPlan } from './roster.mjs'
import { version } from './archive.mjs'
import { challenges, announce, shopPrice, rollPrice, trainPrice, gearLimit, interestCap } from './challenge.mjs'
import { trainingPace, practiceMonth, fuse, moves, roomFor, scoutFan, fanPreview } from './growth.mjs'

import { gear, recipe, tradeable } from './gear.mjs'
import { lineup, stages, opponents } from './rivals.mjs'
import { drawRule } from './brawl.mjs'
import { begin, playTick, rescue } from './fight.mjs'
import { chooseTrip, spots, routeText, acts, stories, photos, travelLog, visit, leaveSalon,
  secretGift, resolveElite, inheritVisit, finishTrip } from './journey.mjs'
import { perks, draft } from './perks.mjs'
import { unlock, ending } from './honors.mjs'
import { allOpenings } from './collection.mjs'
import { openStudio, rehearse, takeResult, closeTake } from './studio.mjs'

const insist = (ok, reason='当前不能这样操作') => { if(!ok)throw Error(reason) }
const at = (s,pos) => s.squad.find(u=>u.pos===pos)
const seats = s => 3 + Math.min(5, Math.floor(s.xp/6))
const benchSlots = [48,49,50,51,52,53,54,55]

export function start(id,seed,mode='tour',difficulty=0,challenge=0,opening) {
  insist(Object.hasOwn(modes,mode) && Number.isInteger(seed) && Number.isInteger(difficulty) && difficulty>=0 && difficulty<=2)
  insist(Number.isInteger(challenge)&&challenge>=0&&challenge<=challenges.length&&(!challenge||mode==='tour'),'仅练习生涯可挑战第 1 至 20 层')
  // 录像沿用 0 表示没有自选，包含固定开局的每日舞台和自由排练。
  if(opening!=null&&opening!==0){
    insist(mode!=='daily'&&mode!=='studio','此模式不支持开局替换')
    insist(typeof opening==='object'&&!Array.isArray(opening)&&Object.keys(opening).length,'开局选项无效')
    const groups={buddy:'buddies',gear:'gears',tactic:'tactics'}
    for(const [key,id] of Object.entries(opening)){
      insist(Object.hasOwn(groups,key)&&allOpenings[groups[key]].some(item=>item.id===id),'开局选项无效')
    }
  }
  // 新日赛把选人范围、规则和目标写入首帧。旧局续玩时不重新抽签。
  const daily=mode==='daily'&&dailyPlan(seed)
  if(daily)insist(difficulty===0,'每日舞台固定轻松难度')
  return {v:version,game:'practice',sides:['player','cpu'],id,seed:seed>>>0,initial:seed>>>0,mode,difficulty,challenge,phase:'pick',month:1,seq:0,serial:0,
    ...(daily?{daily,dailyClaimed:false}:{}),
    ...(opening?{opening:{...opening}}:{}),
    hp:100,score:0,gold:10,xp:0,cap:3,squad:[],bag:[],perks:[],shop:[],locked:false,free:0,
    streak:0,wins:0,bosses:0,losses:0,found:0,retake:false,merges:0,crafts:0,rolls:0,earned:0,awards:[]}
}
function roll(s) {
  const max = Math.min(5, s.cap-1)
  const pool = heroes.filter(h=>h.cost<=max)
  const own = s.squad.map(u=>u.id).filter(id=>heroes[id].cost<=max)
  s.shop = Array.from({length:5},(_,i)=>{
    if(i===0 && own.length && rand(s,100)<50) return own[rand(s,own.length)]
    const cost = [1,1,1,2,2,2,3,3,4,5][rand(s,Math.min(10, max===2?6:max+5))]
    const choices = pool.filter(h=>h.cost===cost)
    return choices[rand(s,choices.length)].id
  })
}
function pick(s,i) {
  insist(leaders.includes(i),'请选择一位队长')
  if(s.daily)insist(s.daily.leaders.includes(i),'请选择今日限定队长')
  s.leader=i
  if(s.mode==='studio'){
    openStudio(s)
    practiceMonth(s)
    scoutFan(s,s.rival.line)
    return
  }
  s.squad.push({...piece(s,i,heroes[i].range===1?19:17),captain:true})
  const buddy=s.opening?.buddy??buddies[i]
  insist(buddy!==i,'搭档与队长不能重复')
  s.squad.push(piece(s,buddy,heroes[buddy].range===1?27:25))
  practiceMonth(s)
  roll(s)
  s.shop[0]=i
  s.bag=[0,s.opening?.gear??1]
  if(s.opening?.tactic==='audition'){
    charge(s,2)
    s.shop[0]=buddy
    s.free++
  }else if(s.opening?.tactic==='bootcamp'){
    charge(s,6)
    train(s,6)
  }
  s.visits=[]
  s.travel=travelLog()
  announce(s)
  drawRule(s)
  s.rival=lineup(schedule(s))
  s.risk=false
  s.risksWon=0
  s.phase='plan'
}

function schedule(s) {
  // 商店与赛程使用不同的随机流。每日挑战中刷新不会换掉对手。
  return {...s,seed:(s.initial^Math.imul(s.month,0x9e3779b9))>>>0}
}

export function refund(u){ return heroes[u.id].cost * 3**(u.star-1) }
function charge(s,cost) {
  insist(s.gold>=cost,'金币不足')
  s.gold-=cost
}
export {roomFor}
function merge(s,id) {
  let merged
  for(let star=1;star<3;star++) {
    const group=s.squad.filter(u=>u.id===id&&u.star===star)
    if(group.length<3)break
    const priority=u=>u.captain?0:home(u.pos)?1:2
    const [lead,b,c]=group.sort((a,b)=>priority(a)-priority(b))
    if(!home(lead.pos)&&home(b.pos))lead.pos=b.pos
    lead.star++
    inheritVisit(s,lead,b,c)
    // 优先保留队长、场上位自己的招式。仅在继承位空缺时带入副本的招式。
    lead.months=Math.max(lead.months||0,b.months||0,c.months||0)
    const trained=[b,c].find(u=>u.learned?.length)
    if(trained&&!lead.learned?.length){
      lead.learned=trained.learned
      if(lead.moveId==null&&trained.moveId!=null)lead.moveId=trained.moveId
    }
    lead.gear.push(...b.gear,...c.gear)
    s.bag.push(...lead.gear.splice(gearLimit(s)))
    s.squad=s.squad.filter(u=>u!==b&&u!==c)
    s.merges++
    merged=lead
  }
  return merged
}
function sign(s,id,pos=null) {
  if(pos!=null)insist(home(pos)||bench(pos),'请拖到青色半场或候场席')
  insist(roomFor(s,id),'候场席已满')
  const slot=benchSlots.find(x=>!at(s,x))
  const recruit=piece(s,id,slot)
  recruit.months=trainingPace(s)
  if(s.mode==='studio')recruit.rehearsal=true
  s.squad.push(recruit)
  const signed=merge(s,id)||recruit
  if(pos!=null&&pos!==signed.pos)place(s,signed.pos,pos)
  return signed
}
function place(s,from,to){
  const a=at(s,from), b=at(s,to)
  insist(a&&from!==to&&(home(to)||bench(to)),'请放在青色半场或候场席')
  a.pos=to
  if(b)b.pos=from
  insist(standing(s).length<=s.cap,'上场人数已满，可换人或训练扩编')
}
// 定向特招只买标签，沿用强化池的去重逻辑，不发放随机抽中时的附赠金币。
export const scoutCost=8
export function canScout(s,tag){
  if(s.phase!=='plan'||s.mode==='studio'||s.scouted||s.gold<scoutCost||!eightTraits.includes(tag))return false
  const count=bonds(standing(s))[tag]
  return count>=6&&count<8&&!s.perks.includes('team'+traits.indexOf(tag))
}
function prepare(s,action,i) {
  if(action==='fuse'){
    const donor=at(s,i[1])
    fuse(s,i[0],i[1])
    leaveSalon(s,donor)
    return
  }
  if(action==='switchMove'){
    const u=at(s,i[0])
    insist(u&&moves(u).includes(i[1]),'尚未学会这招')
    insist((u.moveId??u.id)!==i[1],'已经装备此招')
    u.moveId=i[1]
    s.notice=heroes[u.id].name+' 改用「'+heroes[u.moveId].skill+'」'
    return
  }
  if(action==='convert'){
    const {id,cost,error}=fanPreview(s)
    insist(!error,error)
    charge(s,cost)
    s.transferPos=sign(s,id).pos
    s.fan.signed=true
    s.notice=heroes[id].name+' 转队成功'
    return
  }
  if(s.mode==='studio'&&(action==='band'||action==='eight')){
    rehearse(s,action,i)
    practiceMonth(s)
    s.gold=50
    delete s.transferPos
    delete s.fusion
    delete s.notice
    if(s.fan)delete s.fan.signed
    return
  }
  if(s.mode==='studio'&&!['move','craft','equip','swapGear','remove','fight'].includes(action))return rehearse(s,action,i)
  if(action==='fight'){
    insist(standing(s).length>0,'至少派一位队员上场')
    if(s.retake)s.beforeFight=structuredClone(s)
    s.fight=begin(s)
    s.phase='battle'
  }else if(action==='scout'){
    insist(canScout(s,i),'需六或七位同标签主力、8 金和未使用的特招名额')
    charge(s,scoutCost)
    s.perks.push('team'+traits.indexOf(i))
    s.scouted=i
  }else if(action==='challenge'){
    s.risk=!s.risk
  }else if(action==='buy'||action==='deploy'){
    const [index,pos]=action==='deploy'?i:[i,null]
    if(action==='deploy')insist(Number.isInteger(pos))
    const id=s.shop[index]
    insist(Number.isInteger(index)&&heroes[id],'这个位置已经签走了')
    charge(s,shopPrice(s,id))
    sign(s,id,pos)
    s.shop[index]=null
  }else if(action==='move'){
    place(s,i[0],i[1])
  }else if(action==='sell'){
    const u=at(s,i)
    insist(u&&!u.captain,'队长不能解约，可以换下场')
    s.gold+=refund(u)
    leaveSalon(s,u)
    s.bag.push(...u.gear)
    s.squad.splice(s.squad.indexOf(u),1)
  }else if(action==='train'){
    insist(s.cap<8,'已满员')
    charge(s,trainPrice(s))
    s.xp+=4
    s.cap=seats(s)
  }else if(action==='reroll'){
    if(s.free)s.free--
    else charge(s,rollPrice(s))
    s.rolls++
    roll(s)
    s.locked=false
  }else if(action==='lock'){
    s.locked=!s.locked
  }else if(action==='trade'){
    insist(s.traded==null,'本月已兑换')
    insist(Array.isArray(i))
    const slots=i.slice(0,-1),target=i.at(-1)
    insist(tradeable(s.bag,slots),'需要两件散件或一件成品')
    // 同一个兑换名额。前 10 项是散件，之后依次是各片场的橙格效果。
    insist(Number.isInteger(target)&&target>=0&&target<10+stages.length,'请选择散件或片场')
    insist(target!==10+s.rival.stage,'不能换成当前片场')
    s.bag=s.bag.filter((_,j)=>!slots.includes(j))
    if(target<10)s.bag.push(target)
    else s.rival.stage=target-10
    s.traded=target
  }else if(action==='craft'){
    const [a,b]=i
    const id=recipe(s.bag[a],s.bag[b])
    insist(Number.isInteger(a)&&Number.isInteger(b)&&a!==b&&gear[id],'请选择两件散件')
    s.bag=s.bag.filter((_,j)=>j!==a&&j!==b)
    s.bag.push(id)
    s.crafts++
    secretGift(s,id)
  }else if(action==='equip'||action==='swapGear'){
    const [index,pos,slot]=i,u=at(s,pos)
    insist(u&&Number.isInteger(index)&&gear[s.bag[index]],'请先选择装备和队员')
    if(action==='equip'){
      insist(u.gear.length<gearLimit(s),'装备已满，请先选择要换下的装备')
      u.gear.push(s.bag.splice(index,1)[0])
    }else{
      insist(u.gear.length===gearLimit(s)&&Number.isInteger(slot)&&gear[u.gear[slot]],'请选择要换下的装备')
      insist(u.gear[slot]!==s.bag[index],'已经穿戴同款')
      const old=u.gear[slot]
      u.gear[slot]=s.bag[index]
      s.bag[index]=old
    }
  }else if(action==='remove'){
    const [pos,index]=i,u=at(s,pos)
    insist(u&&Number.isInteger(index)&&gear[u.gear[index]],'没有这件装备')
    s.bag.push(u.gear.splice(index,1)[0])
  }else throw Error('无效的准备操作')
}

// 日赛补贴按本场开战阵容计算。目标奖励只入账一次，与当场奖金和积分一起记入录像。
function settleDaily(s,team){
  const {daily,fight:f}=s
  if(!daily)return {gold:0,score:0}
  let gold=0,extra='',met=false
  switch(daily.key){
    case 'quiet':
      if(f.won&&f.cues===1+num(s,'encore'))gold=4
      met=gold>0&&major(s)
      break
    case 'short':
      if(f.won&&team.length<s.cap)gold=5
      met=gold>0&&major(s)
      break
    case 'broke':
      if(f.gold<5){
        s.free+=2
        extra='免费刷新 ×2'
      }
      met=f.won&&f.gold===0
      break
    case 'bench':
      gold=Math.min(3,s.squad.length-team.length)
      met=f.won&&gold===3
      break
    case 'gear':
      gold=Math.min(4,team.filter(u=>u.gear.some(id=>id>=10)).length)
      met=f.won&&gold>=2
      break
    case 'risk':
      if(f.won&&s.risk)gold=5
      met=gold>0
      break
    case 'solo':
      if(f.won&&!f.duets.length)gold=4
      met=gold>0&&major(s)
      break
  }
  if(gold)extra=gold+' 金'
  if(!met||s.dailyClaimed)return {gold,score:0,extra}
  s.dailyClaimed=true
  return {gold:gold+daily.gold,score:daily.score,extra,reward:daily.reward}
}

function settle(s) {
  if(s.mode==='studio')return takeResult(s)
  const f=s.fight,won=f.won
  const left=f.units.filter(u=>u.side===1&&u.hp>0&&!u.summon).length
  const boss=major(s)
  const team=standing(s)
  const riskLoss=s.risk?(s.challenge>=11?10:5):0
  const streakLoss=s.challenge>=15&&s.streak<0?3:0
  const baseLoss=boss?(s.challenge>=17?21:16):5
  const hpLoss=won?0:baseLoss+Math.min(9,left*2)+(s.boost===8?8:0)+s.difficulty*2-4*num(s,'shield')+riskLoss+streakLoss+(s.elite?8:0)
  s.hp=Math.max(0,s.hp-hpLoss)
  s.streak=won?Math.max(1,s.streak+1):Math.min(-1,s.streak-1)
  if(won){s.wins++;if(boss)s.bosses++}else s.losses++
  const base=roundLimit(s)===10?10:5
  const interest=Math.min(interestCap(s),Math.floor(s.gold/(num(s,'saver')?7:10)))
  const streak=Math.min(3,Math.floor(Math.abs(s.streak)/2))
  const producers=[0,1,2,4][Math.min(3,Math.floor(f.bonds[0].制作人/2))]
  const encore=s.risk?(boss?4:2):0
  const daily=settleDaily(s,team)
  const extra=(won?1+2*num(s,'dividend')+encore:0)+(boss&&won?4:0)+producers+(s.boost===8&&won?15:0)+(s.elite&&won?12:0)+daily.gold
  const total=base+interest+streak+extra
  s.gold+=total
  s.earned+=total
  const score=(won?100+Math.max(0,48-f.beat)*3+(boss?300:0)+(s.risk?150:0)+(s.elite?300:0):25)+daily.score
  resolveElite(s)
  s.score+=score
  s.pay={base,interest,streak,extra,total,hpLoss,score}
  if(daily.extra)s.pay.dailyExtra=daily.extra
  if(daily.reward)s.pay.dailyReward=daily.reward
  if(won&&s.risk){
    s.risksWon++
    if(boss){
      s.pay.gift=rand(s,10)
      s.bag.push(s.pay.gift)
    }
  }
  const evenLoot=s.month%2===0&&(won||s.challenge<13)
  if(boss||roundLimit(s)===10||evenLoot){
    s.pay.loot=rand(s,10)
    s.bag.push(s.pay.loot)
  }
  s.peak=Math.max(s.peak||0,team.length)
  if(won)delete s.beforeFight
  if(!s.hp||s.month===roundLimit(s)){
    s.phase='end'
    s.victory=won&&s.hp>0
    if(s.victory)[s.reason,s.afterword]=ending(s)
    else s.reason=s.hp?'最终考核失利':'人气归零'
    if(!won&&s.beforeFight){
      s.pending=s.reason
      delete s.reason
      s.phase='result'
    }
  }
  unlock(s)
}
function nextMonth(s) {
  delete s.beforeFight
  if(s.pending){
    s.phase='end'
    s.reason=s.pending
    delete s.pending
    return
  }
  delete s.fan
  delete s.transferPos
  if(s.fight?.won)scoutFan(s,opponents(s))
  delete s.fight
  delete s.pay
  delete s.boost
  s.elite=false
  delete s.traded
  s.month++
  announce(s)
  practiceMonth(s)
  s.free+=2*num(s,'free')
  s.xp+=roundLimit(s)===10?3:1
  s.cap=seats(s)
  if(!s.locked)roll(s)
  drawRule(s)
  s.locked=false
  s.risk=false
  const day=schedule(s)
  s.rival=lineup(day)
  chooseTrip(day)
  s.routes=day.routes
  s.parts=day.parts
  s.guest=day.guest
  s.phase='route'
}
function go(s,input) {
  if(Array.isArray(input))insist(input.length===2&&Number.isInteger(input[1]))
  const [i,value]=Array.isArray(input)?input:[input]
  insist(Number.isInteger(i)&&i>=0&&i<3,'请选择一个地点')
  const k=s.routes[i]
  visit(s,k,value)
  s.notice=spots[k][0]+' · '+routeText(s,k)
  if(k===0)s.gold+=6
  if(k===1){
    if(s.cap===8)s.gold+=6
    else{s.xp+=4;s.cap=seats(s)}
  }
  if(k===2)s.free+=3
  if(k===3){
    if(s.hp===100)s.gold+=6
    else s.hp=Math.min(100,s.hp+15)
  }
  if(k===4)s.bag.push(s.parts[0])
  if(k===5){charge(s,4);s.bag.push(...s.parts)}
  if(k===6){
    if(roomFor(s,s.guest))sign(s,s.guest)
    else s.gold+=6
  }
  if(k>=7&&k<=9)s.boost=k
  if(k===10){
    s.phase='event'
    const fresh=stories.map((_,j)=>j).filter(j=>!s.visits.includes(j))
    if(!fresh.length)s.visits=[]
    s.story=fresh.length?take(s,fresh,1)[0]:rand(s,stories.length)
    s.visits.push(s.story)
  }else if(k===11){
    s.phase='location'
    s.photo=Math.floor((s.month-2)/10)%photos.length
  }else afterTrip(s)
}

function afterTrip(s) {
  if(s.month%modes[s.mode].bonus===0){
    s.offer=draft(s)
    if(s.offer.length){s.phase='perk';return}
  }
  s.phase='plan'
}
function train(s,n,refund=6) {
  if(s.cap===8)s.gold+=refund
  else{s.xp+=n;s.cap=seats(s)}
}
function pickPerk(s,i) {
  const key=s.offer[i],p=perks[key]
  insist(Number.isInteger(i)&&p&&!s.perks.includes(key))
  s.perks.push(key)
  if(p.gold)s.gold+=p.gold
  if(key==='free')s.free+=2
  if(key==='xp')train(s,8,15)
  if(key==='shield')s.hp=Math.min(100,s.hp+25)
  if(key==='loot')for(let j=0;j<4;j++)s.bag.push(rand(s,10))
  if(key==='gift')for(let j=0;j<2;j++)s.bag.push(10+rand(s,55))
  s.notice='强化 · '+p.name
  s.phase='plan'
}
function story(s,i) {
  insist(i===0||i===1)
  const key=stories[s.story][3+i*2]
  s.notice=acts[key]
  const spend=n=>{insist(s.hp>n,'人气不够，留点观众吧');s.hp-=n}
  switch(key){
    case 'cash': s.gold+=5;break
    case 'parts': s.bag.push(rand(s,10),rand(s,10));break
    case 'meal': s.hp=Math.min(100,s.hp+12);break
    case 'exp': train(s,4);break
    case 'refresh': s.free+=3; break
    case 'fight': s.boost=7;break
    case 'duel': s.boost=8;break
    case 'life': s.boost=9;break
    case 'advert': spend(6);s.gold+=15;break
    case 'buy': charge(s,5);s.bag.push(10+rand(s,55));break
    case 'repair': charge(s,4);s.hp=Math.min(100,s.hp+24);break
    case 'chance': {
      insist(s.hp>5,'人气不够承担风险')
      if(rand(s,2)){s.gold+=18;s.notice='赌中了，赚了 18 金'}
      else {spend(5);s.notice='翻车了，人气 −5'}
      break
    }
    case 'test': spend(5);train(s,8,12);break
    case 'copy': charge(s,3);sign(s,s.leader);break
    case 'bet': {
      const n=rand(s,10)<3?30:1
      s.gold+=n;s.notice='抽奖获得 '+n+' 金'
      break
    }
    case 'show': s.score+=350;break
    case 'rare': spend(7);s.bag.push(10+rand(s,55));break
    default: throw Error('未知事件')
  }
  afterTrip(s)
}

export function step(prev,action,input=0) {
  if(action==='retake'){
    insist(prev.phase==='result'&&prev.beforeFight&&prev.retake&&!prev.fight.won,'本场不能重拍')
    // 沿用同一局号继续记录。原先的失败和重拍后的过程在录像里都能找回。
    return {...structuredClone(prev.beforeFight),seq:prev.seq+1,retake:false,notice:'最后一次重拍，换个站位再试试'}
  }
  const s=structuredClone(prev)
  if(action==='retire'&&s.phase!=='end'&&s.phase!=='pick'){
    s.phase='end'
    s.reason='主动退赛'
    s.victory=false
    delete s.beforeFight
    delete s.pending
  }
  else if(s.phase==='pick' && action==='pick') pick(s,input)
  else if(s.phase==='plan') prepare(s,action,input)
  else if(s.phase==='battle' && action==='tick') playTick(s)
  else if(s.phase==='battle' && action==='cue') rescue(s)
  else if(s.phase==='result'&&s.mode==='studio')closeTake(s,action)
  else if(s.phase==='result' && action==='next') nextMonth(s)
  else if(s.phase==='route' && action==='route') go(s,input)
  else if(s.phase==='event' && action==='story') story(s,input)
  else if(s.phase==='location' && action==='spot'&&(input===0||input===1)){
    s.found+=input
    s.score+=250*input
    if(input)s.bag.push(rand(s,10))
    s.notice=input?photos[s.photo][4]+' 积分 +250，散件 +1':'赶回摄影棚'
    if(input&&s.found===1&&['rush','tour','brawl'].includes(s.mode)){
      s.retake=true
      s.notice+='，败场可换阵重拍一次'
    }
    afterTrip(s)
  }
  else if(s.phase==='perk' && action==='perk') pickPerk(s,input)
  else throw Error('当前不能这样操作')
  if(prev.phase==='battle'&&s.phase==='result')settle(s)
  if(s.phase==='end')finishTrip(s)
  s.seq++
  return s
}
