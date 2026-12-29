import {heroes,roundLimit,standing,rand,bench} from './roster.mjs'

export const finalMove=heroes.find(h=>h.skill==='两年半降临').id
export function moves(u){
  return [u.id,...(u.learned||[]),...(u.captain&&u.months===30?[finalMove]:[])]
}
export function openingEnergy(u){
  if(u.rehearsal)return 0
  return u.months===30?20:Math.floor(((u.months||1)-1)*16/29)
}
export const trainingPace=s=>s.mode==='studio'?30:roundLimit(s)===10?3:1
export function practiceMonth(s){
  for(const u of standing(s)){
    if(s.mode==='studio')u.rehearsal=true
    u.months=Math.min(30,(u.months||0)+trainingPace(s))
  }
}

export function fusionPreview(s,targetPos,donorPos){
  const target=s.squad.find(u=>u.pos===targetPos)
  const donor=s.squad.find(u=>u.pos===donorPos)
  const cost=2,options=[]
  const fail=error=>({cost,options,error})
  if(!target||!donor)return fail('请选择两位队员')
  if(donor.captain)return fail('队长不能被消耗')
  if(target.id===donor.id)return fail('请选择不同角色')
  if(target.learned?.length)return fail('继承位已满')
  if(donor.id===finalMove)return fail('两年半降临不能继承')
  options.push(donor.id)
  // 同职业中找费用最近的一位，避免用廉价棋子稳定跳到高费招。
  const source=heroes[donor.id]
  const twin=heroes.filter(h=>h.id!==target.id&&h.id!==donor.id&&h.id!==finalMove&&h.role===source.role)
    .toSorted((a,b)=>Math.abs(a.cost-source.cost)-Math.abs(b.cost-source.cost))[0]
  if(twin)options.push(twin.id)
  if(s.phase!=='plan')return fail('仅限战前融合')
  if(s.gold<cost)return fail('金币不足')
  return {cost,options,error:''}
}
export function fuse(s,targetPos,donorPos){
  const {cost,options,error}=fusionPreview(s,targetPos,donorPos)
  if(error)throw Error(error)
  const target=s.squad.find(u=>u.pos===targetPos)
  const donor=s.squad.find(u=>u.pos===donorPos)
  const draw={seed:s.fusion?.after??(s.initial^0xf627e181)>>>0}
  const before=draw.seed,move=options[rand(draw,options.length)]
  s.fusion={before,after:draw.seed,options,move,target:target.uid,donor:donor.uid}
  target.learned=[move]
  s.gold-=cost
  s.bag.push(...donor.gear)
  s.squad=s.squad.filter(u=>u!==donor)
  s.notice=heroes[target.id].name+' 学会了「'+heroes[move].skill+'」'
}

export function roomFor(s,id){
  return s.squad.filter(u=>bench(u.pos)).length<8||s.squad.filter(u=>u.id===id&&u.star===1).length>=2
}

// 转队只从对面上场的普通成员中抽取，镜像战也沿用真实参赛名单。
export function scoutFan(s,line){
  const pool=line.filter(u=>u.boss==null&&!u.summon&&heroes[u.id]).map(u=>u.id)
  if(!pool.length)return
  const draw={seed:(s.initial^Math.imul(s.month,0xb3469d51))>>>0}
  const before=draw.seed,id=pool[rand(draw,pool.length)]
  s.fan={id,before,after:draw.seed,pool}
}

export function fanPreview(s){
  if(!s.fan||s.fan.signed)return {id:null,cost:0,error:'暂无可转队的黑粉'}
  const id=s.fan.id,cost=heroes[id].cost+1
  const error=s.phase!=='plan'?'仅限战前转队':!roomFor(s,id)?'候场席已满':s.gold<cost?'金币不足':''
  return {id,cost,error}
}
