import {heroes, piece, traits} from './roster.mjs'
import {lineup, bosses, twists} from './rivals.mjs'
import {partners} from './duets.mjs'

// 八人排练不走经济流程。每套先保证六人羁绊，再按队长与搭档排练。
export const bands=[
  ['鬼畜全明星','鬼畜',[3,5,4,6,7,8,0,11]],
  ['全场篮球','球场',[0,11,18,24,26,35,22,10]],
  ['鸡场上市','鸡群',[1,9,10,17,31,35,30,14]],
  ['时间管理局','时空',[13,33,22,26,14,23,16,32]],
  ['全员开麦','唱跳',[2,21,7,25,15,29,19,32]],
  ['夜市天团','鬼畜',[36,39,37,38,40,41,6,5]]
]
// 首位是本次排练队长。鸡群、背带各七名原生，带一位外援主力并借用对应特招。
const showcases={
  球场:[0,11,18,24,26,35,27,10],
  鸡群:[1,9,10,17,31,35,36,30],
  唱跳:[2,21,7,25,15,29,19,35],
  背带:[40,11,0,9,12,17,20,30]
}
const pairedSlots=[[18,19],[2,3],[34,35],[24,25]]
const bag=()=>Array.from({length:10},(_,i)=>i)
function arrange(s,index,tag=null){
  s.perks=[]
  if(tag!==null){
    if(typeof tag!=='string'||!Object.hasOwn(showcases,tag))throw Error('没有这套八人阵')
    s.leader=showcases[tag][0]
    s.eight=tag
    if(tag==='鸡群'||tag==='背带')s.perks.push('team'+traits.indexOf(tag))
  }else{
    if(!Number.isInteger(index)||!bands[index])throw Error('没有这套阵容')
    s.leader=s.originalLeader
    delete s.eight
  }
  const pending=tag?[...showcases[tag]]:[...new Set([s.leader,...bands[index][2]])].slice(0,8)
  s.squad=[]
  for(const [back,front] of pairedSlots){
    const id=pending.shift()
    const partner=partners(id).find(p=>pending.includes(p.other))
    const mate=partner?.other??pending.find(v=>!partners(v).some(p=>pending.includes(p.other)))??pending.at(-1)
    pending.splice(pending.indexOf(mate),1)
    const melee=heroes[id].range<heroes[mate].range
    const u=piece(s,id,melee?front:back,2)
    if(id===s.leader)u.captain=true
    s.squad.push(u,piece(s,mate,melee?back:front,2))
  }
  s.band=index
  s.crafts=0
  s.bag=bag()
}
function enemy(s,id){
  if(!Number.isInteger(id)||!bosses[id])throw Error('没有这位首领')
  const twist=s.rival?.twist??-1
  s.rival=lineup({...s,seed:s.initial},id)
  s.rival.twist=twist
}
export function openStudio(s){
  s.originalLeader=s.leader
  s.cap=8
  s.xp=30
  s.gold=50
  s.phase='plan'
  arrange(s,s.leader>=36?5:0)
  enemy(s,0)
}
export function rehearse(s,action,input){
  switch(action){
    case 'spriteDuel': // 旧版试演录像
    case 'traineeDuel':{
      // 旧录像没有搭档参数，保留当时的双投手站位与队长。
      if(action==='spriteDuel'&&(input==null||input===0)){
        s.squad=[{...piece(s,0,18),captain:true},{...piece(s,0,26,2),spriteRookie:true}]
      }else{
        if(!partners(0).some(p=>p.other===input))throw Error('请选择篮球练习生的合拍搭档')
        s.squad=[{...piece(s,0,18,2),captain:true},piece(s,input,26,2)]
        if(action==='spriteDuel')s.squad[0].spriteRookie=true
      }
      s.rival={name:action==='spriteDuel'?'新秀实战陪练':'篮球实战陪练',stage:0,spots:[],boss:-1,twist:-1,line:[
        {uid:-1,id:9,star:2,pos:29,gear:[]},
        {uid:-2,id:12,star:2,pos:21,gear:[]}
      ]}
      s.band=null
      return
    }
    case 'eight':return arrange(s,null,input)
    case 'band':return arrange(s,input)
    case 'setBoss':return enemy(s,input)
    case 'format':
      if(!Number.isInteger(input)||input < -1||input>=twists.length)throw Error('没有这条赛制')
      s.rival.twist=input
      return
    case 'recast':{
      const [pos,id]=input
      const seat=s.squad.find(u=>u.pos===pos)
      if(!seat||seat.captain||!Number.isInteger(id)||!heroes[id])throw Error('请选择一位搭档')
      if(s.squad.some(u=>u.id===id))throw Error('这位队员已经在队里了')
      seat.id=id
      delete seat.learned
      delete seat.moveId
      s.band=null
      delete s.eight
      return
    }
    default:throw Error('排练不需要经营')
  }
}
export function takeResult(s){
  const won=s.fight.won
  if(won)s.wins++
  else s.losses++
  s.victory=won
}
export function closeTake(s,action){
  if(action==='next'){
    s.phase='end'
    s.reason='排练完成'
    return
  }
  if(action!=='again')throw Error('排练已结算')
  s.lastTake={boss:s.rival.boss,twist:s.rival.twist,won:s.fight.won,beat:s.fight.beat}
  delete s.fight
  delete s.victory
  // 同一组对手、站位和操作应得到相同表现，方便控制变量逐拍比较。
  s.seed=s.initial
  s.phase='plan'
}
