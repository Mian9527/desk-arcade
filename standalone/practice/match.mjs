import {start, step} from './rules.mjs'
import {leaders, rand, standing,take} from './roster.mjs'
import {createBattle,tickBattle,rescueBattle,battleView,previewRival} from './versus.mjs'

function check(ok, message='当前不能这样操作'){
  if(!ok)throw Error(message)
}

export function createMatch({id,mode,seed,players}){
  const coop=mode==='coop'
  check(Number.isInteger(seed)&&Array.isArray(players))
  check(coop?players.length===2:mode==='producer'&&players.length>=4&&players.length<=8,'人数不符')
  check(new Set(players.map(p=>p.seat)).size===players.length)
  return {id,mode,seed:seed>>>0,seq:0,phase:'prepare',round:1,rounds:coop?10:12,reason:'',battles:[],
    order:take({seed},players.map(p=>p.seat),players.length),
    players:players.map(({seat,name})=>{
      check(Number.isInteger(seat)&&seat>0&&seat<=8&&typeof name==='string')
      return {seat,name,leader:null,hp:100,wins:0,last:null,ready:false,rank:null,team:null}
    })}
}

function player(m,seat){
  const p=m.players.find(p=>p.seat===seat)
  check(p,'无此席位')
  return p
}

function captain(m,p,id){
  check(!p.team&&leaders.includes(id),'请选择一位队长')
  const s=step(start(m.id,(m.seed^Math.imul(p.seat,0x9e3779b9))>>>0),'pick',id)
  p.leader=id
  s.cap=m.mode==='coop'?4:8
  s.gold=16
  if(m.mode==='coop'){
    const offset=p===m.players[0]?-8:8
    for(const u of s.squad)u.pos+=offset
  }
  p.team=s
}

const arity={reroll:0,buy:1,sell:1,move:2,equip:2,remove:2,deploy:2,craft:2,swapGear:3}
function reroll(s,round){
  // 单人商店用人数上限决定费用池。联机只在抽卡期间借用这个参数。
  const team=step({...s,cap:Math.min(6,3+Math.floor(round/2))},'reroll')
  team.cap=s.cap
  return team
}
function prepare(m,p,{type,input,id}){
  check(!p.ready,'已经准备')
  if(type==='captain')return captain(m,p,id)
  check(p.team,'请先选队长')
  check(Object.hasOwn(arity,type))
  const count=arity[type]
  check(count===0?input===undefined:count===1?Number.isInteger(input):
    Array.isArray(input)&&input.length===count&&input.every(Number.isInteger))
  const team=type==='reroll'?reroll(p.team,m.round):step(p.team,type,input)
  if(m.mode==='coop'){
    check(standing(team).every(u=>(u.pos<24)===(p===m.players[0])),'只能调整自己的三排')
  }
  p.team=team
}

const active=m=>m.players.filter(p=>!p.rank)
const findGame=(m,seat)=>m.battles.find(g=>g.left.includes(seat)||g.right.includes(seat))

function pairings(m,live){
  if(m.mode==='coop')return [[live,[]]]
  // 固定一席，其余轮转。奇数时固定空席，遇到它的人挑战另一桌的副本。
  const list=m.order.map(seat=>player(m,seat)).filter(p=>!p.rank)
  const fixed=list.length%2?null:list.shift()
  const offset=(m.round-1)%list.length
  const ring=[fixed,...list.slice(offset),...list.slice(0,offset)]
  const pairs=[]
  for(let i=0;i<ring.length/2;i++){
    const a=ring[i],b=ring.at(-1-i)
    if(!a){
      const copy=ring[1+Math.floor((m.round-1)/list.length)%(list.length-1)]
      pairs.push([[b],[{...copy,seat:-copy.seat}]])
    }else pairs.push((m.round+i)%2?[[a],[b]]:[[b],[a]])
  }
  return pairs
}

function fight(m){
  const live=active(m)
  for(const p of live){
    if(!p.team){
      // 超时补选也要保持已预览的对手和每席商店的随机流不变。
      const auto={seed:m.seed^Math.imul(p.seat,0x85ebca6b)}
      captain(m,p,leaders[rand(auto,leaders.length)])
    }
    if(!standing(p.team).length){
      const u=p.team.squad.find(u=>u.captain)
      u.pos=m.mode==='coop'&&p!==m.players[0]?27:19
    }
    p.ready=true
  }
  m.phase='fight'
  const {mode,round}=m
  m.battles=pairings(m,live).map(([left,right])=>({
    left:left.map(p=>p.seat),right:right.map(p=>p.seat),
    battle:createBattle({mode,round,seed:rand(m,0x100000000),left,right})}))
}

function done(m,reason){
  m.phase='done'
  m.reason=reason
}

function coopResult(m){
  const won=m.battles[0].battle.winner===0
  for(const p of active(m)){
    p.last=won?'win':'lose'
    if(won)p.wins++
    else p.hp=Math.max(0,p.hp-34)
    p.team.hp=p.hp
  }
  if(!m.players[0].hp||m.round===m.rounds){
    for(const p of m.players)p.rank=won?1:2
    return done(m,won?'击败最终首领，双人出道':'首领挑战失败')
  }
}

function producerResult(m){
  const live=active(m)
  for(const p of live){
    const g=findGame(m,p.seat)
    const side=g.left.includes(p.seat)?0:1
    const result=g.battle.winner
    p.last=result===side?'win':result==='draw'?'draw':'lose'
    if(p.last==='win')p.wins++
    else p.hp=Math.max(0,p.hp-(p.last==='draw'?8:16))
    p.team.hp=p.hp
  }
  const end=m.round===m.rounds||live.filter(p=>p.hp>0).length<=1
  for(const p of live)if(end||!p.hp){
    p.rank=1+live.filter(q=>q.hp>p.hp||q.hp===p.hp&&q.wins>p.wins).length
  }
  if(end)done(m,'制作人赛结束，按剩余体力和胜场排名')
}

function settle(m){
  if(m.mode==='coop')coopResult(m)
  else producerResult(m)
  if(m.phase==='done')return
  m.round++
  m.phase='prepare'
  for(const p of active(m)){
    p.ready=false
    const s=p.team
    s.month=m.round
    s.gold+=10
    s.bag.push(rand(s,10))
    s.free++
    p.team=reroll(s,m.round)
  }
}

function forfeit(m,p){
  p.left=true
  if(p.rank)return
  p.rank=active(m).length
  p.hp=0
  if(p.team)p.team.hp=0
  const live=active(m)
  if(m.mode==='coop'){
    live[0].rank=2
    return done(m,'队友离席，合作中止')
  }
  if(live.length===1){
    live[0].rank=1
    return done(m,'仅剩一名制作人')
  }
  if(m.phase==='prepare'){
    if(live.every(p=>p.ready))fight(m)
    return
  }
  const g=findGame(m,p.seat)
  if(g.battle.winner===null)g.battle.winner=g.left.includes(p.seat)?1:0
  if(m.battles.every(g=>g.battle.winner!==null))settle(m)
}

function advance(m,seat,action){
  if(seat===0&&action.type==='forfeit')return forfeit(m,player(m,action.seat))
  if(m.phase==='prepare'){
    m.battles=[]
    if(seat===0){
      check(action.type==='timeout')
      return fight(m)
    }
    const p=player(m,seat)
    check(!p.rank&&!p.ready)
    if(action.type!=='ready')return prepare(m,p,action)
    check(p.team&&standing(p.team).length,'至少派一位队员上场')
    p.ready=true
    if(active(m).every(p=>p.ready))fight(m)
    return
  }
  if(seat===0){
    check(action.type==='tick')
    for(const g of m.battles)if(g.battle.winner===null)tickBattle(g.battle)
  }else{
    const g=findGame(m,seat)
    check(action.type==='cue'&&g&&!player(m,seat).rank)
    rescueBattle(g.battle,seat)
  }
  if(m.battles.every(g=>g.battle.winner!==null))settle(m)
}

export function applyMatch(prev,seat,action){
  check(prev.phase!=='done'&&action&&typeof action.type==='string')
  const {type}=action
  const key=type==='captain'?'id':type==='forfeit'?'seat':
    Object.hasOwn(arity,type)&&arity[type]?'input':null
  check(Object.keys(action).every(k=>k==='type'||k===key))
  const m=structuredClone(prev)
  m.seq++
  advance(m,seat,action)
  return m
}

export function viewMatch(m,seat){
  const own=player(m,seat)
  const {id,mode,seq,phase,round,rounds,reason}=m
  const players=m.players.map(({team,...p})=>({...p,
    squad:team&&(mode==='coop'||seat===p.seat)?standing(team):[]}))
  let team=null
  if(own.team){
    const {initial,seed,rival,...visible}=own.team
    team=visible
  }
  if(team&&mode==='coop'&&phase==='prepare'){
    team.rival=previewRival(round,rand({...m},0x100000000),m.players.filter(p=>p.team))
  }
  const ownGame=findGame(m,seat)
  const g=ownGame??m.battles[0]
  const battle=g?battleView(g.battle,ownGame?seat:g.left[0]):null
  const opponent=g&&mode==='producer'?(g.right.includes(seat)?g.left[0]:g.right[0]):null
  return structuredClone({id,mode,seq,phase,round,rounds,reason,players,seat,team,battle,opponent})
}
