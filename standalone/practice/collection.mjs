import {heroes,buddies} from './roster.mjs'
import {gear} from './gear.mjs'

export const altIds=[0,1,2,3,4,8,37,41,5,6,7,36,38,39,40,9]
export const cardGoals=['上场完成一战','上场获胜','两星以上上场获胜','三星获胜或两星以上赢下大考']
export const secretAchievements=[
  {key:'secret:solo',name:'独角戏',goal:'只上一名队员赢下大考',hint:'大考的舞台只开一盏灯。',when:(s,team)=>s.rival.boss>=0&&team.length===1},
  {key:'secret:bare',name:'徒手出道',goal:'全员不穿装备赢下大考',hint:'大考前，让道具组放一天假。',when:(s,team)=>s.rival.boss>=0&&team.every(u=>!u.gear?.length)},
  {key:'secret:twins',name:'替身穿帮',goal:'三名同名队员同时上场获胜',hint:'同一个名字要在演员表里连读三遍。',when:(_,team)=>team.some(u=>team.filter(t=>t.id===u.id).length>=3)},
  {key:'secret:guest',name:'临时主持',goal:'队长候场时赢下加演',hint:'加演的麦克风交给别人。',when:(s,team)=>s.risk&&!team.some(u=>u.captain)}
]

export function collectBattle(s,team,keys){
  for(const u of team){
    if(!heroes[u.id])continue
    const level=!s.fight.won?1:u.star<2?2:u.star===3||s.rival.boss>=0?4:3
    keys.add('card:'+u.id+':'+level)
  }
  if(s.fight.won)for(const item of secretAchievements)if(item.when(s,team))keys.add(item.key)
}
export function deriveCollection(rows=[]) {
  const keys=new Set()
  for(const row of rows){
    if(row.phase!=='end'||row.mode==='studio')continue
    for(const key of row.awards??[])keys.add(key)
  }
  const levels=heroes.map(({id})=>{
    for(let rank=4;rank>=1;rank--){
      if(keys.has('card:'+id+':'+rank)||rank===3&&keys.has('cast'+id))return rank
    }
    return 0
  })
  const counts=cardGoals.map((_,i)=>levels.filter(level=>level>i).length)
  const secrets=secretAchievements.filter(item=>keys.has(item.key)).map(item=>item.key)
  const ids=list=>list.map(item=>item.id)
  return {levels,counts,secrets,
    buddies:ids(allOpenings.buddies.filter(item=>levels[item.id]>=2)),
    gears:ids(allOpenings.gears.filter(item=>counts[0]>=item.need)),
    tactics:ids(allOpenings.tactics.filter(item=>counts[item.rank]>0))}
}

export const allOpenings={
  buddies:heroes.filter(h=>h.cost===1).map(({id,name})=>({id,name,goal:'获得'+name+'闪卡'})),
  gears:gear.slice(2,10).map(({id,name})=>{
    const need=[2,4,6,8,10,14,18,24][id-2]
    return {id,name,need,goal:'收集 '+need+' 张普卡'}
  }),
  tactics:[
    {id:'audition',name:'搭档试镜',rank:1,goal:'获得任意闪卡',text:'花 2 金，首格改为搭档，送一次免费刷新'},
    {id:'bootcamp',name:'提前集训',rank:2,goal:'获得任意金卡',text:'花 6 金，开局解锁第 4 个上阵位'}
  ]
}

export function openingOptions(rows,leader){
  const collection=deriveCollection(rows)
  return {
    buddies:allOpenings.buddies.filter(({id})=>id!==leader&&id!==buddies[leader]&&collection.buddies.includes(id)),
    gears:allOpenings.gears.filter(({id})=>collection.gears.includes(id)),
    tactics:allOpenings.tactics.filter(({id})=>collection.tactics.includes(id))
  }
}
