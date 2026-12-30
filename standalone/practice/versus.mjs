import { standing } from './roster.mjs'
import { lineup } from './rivals.mjs'
import { begin, playTick, rescue } from './fight.mjs'

function roster(players){
  return players.flatMap(({seat,team})=>standing(team).map(u=>({...u,seat})))
    .map((u,i)=>({...u,uid:i+1}))
}

// 合作每两轮进入下一档大考，实际强度沿用十个月赛程。
export function previewRival(round,seed,left=[]){
  return lineup({seed,initial:seed,mode:'rush',month:2*Math.ceil(round/2),squad:roster(left)})
}

export function createBattle({mode,round,seed,left,right=[]}){
  const squad=roster(left)
  const s={seed,initial:seed,mode:'rush',month:round,difficulty:0,
    squad,perks:[],hp:100,cap:8,serial:8,gold:Math.floor(left.reduce((gold,p)=>gold+p.team.gold,0)/left.length)}
  const duel=mode==='producer'
  if(duel)s.redGold=right[0].team.gold
  const rival=s.rival=duel?opponent(roster(right),-1):previewRival(round,seed,left)
  const state=begin(s)
  const players=[left,right].flatMap((list,side)=>list.map(({seat,team})=>({seat,leader:team.leader,side,cues:seat<0?0:1})))
  state.cues=players.reduce((sum,p)=>sum+p.cues,0)
  return {mode,round,state,rival,players,winner:null,...(duel?{reverse:opponent(squad)}:{})}
}

function opponent(team,sign=1){
  const line=team.map(u=>({...u,pos:u.pos^7,uid:sign*u.uid}))
  return {name:'制作人',boss:-1,spots:[],stage:0,twist:-1,line}
}

function advance(battle,player){
  if(battle.winner!==null)throw Error('本场已结束')
  const fight=battle.state
  const s={fight,rival:battle.rival,mode:battle.mode}
  if(player){
    s.leader=player.leader
    rescue(s,player.side,player.seat)
    player.cues--
  }else playTick(s)
  if(fight.won!=null){
    const alive=[0,1].map(side=>fight.units.some(u=>u.side===side&&u.hp>0))
    battle.winner=alive[0]===alive[1]?'draw':alive[0]?0:1
  }
  return battle
}

export function tickBattle(battle){
  return advance(battle)
}

export function rescueBattle(battle,seat){
  const player=battle.players.find(p=>p.seat===seat)
  if(!player?.cues)throw Error('救场不可用')
  return advance(battle,player)
}

export function battleView(battle,seat){
  const player=battle.players.find(p=>p.seat===seat)
  if(!player)throw Error('无此座位')
  const {seed,gold,serial,perks,...fight}=battle.state
  const view=structuredClone({...fight,cues:player.cues,rival:player.side?battle.reverse:battle.rival})
  if(player.side){
    for(const unit of view.units){
      unit.side^=1
      unit.pos^=7
    }
    for(const fx of view.fx){
      fx.side^=1
      fx.from^=7
      fx.to^=7
    }
    for(const turn of view.turns)if(turn[1]==='advance'){
      turn[3]^=7
      turn[4]^=7
    }
    view.bonds.reverse()
    view.show?.reverse()
    for(const key of ['nests','rage'])if(view[key]){
      const record=view[key]
      view[key]=Object.fromEntries(Object.entries(record).map(([side,value])=>[1-side,value]))
    }
    if(view.won!=null)view.won=battle.winner===1
  }
  return view
}
