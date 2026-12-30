import { heroes, traits, standing, leaders } from './roster.mjs'
import { bosses } from './rivals.mjs'
import { collectBattle } from './collection.mjs'

export const medals = {}
function add(key,name,goal,group,face) {
  medals[key]={key,name,goal,group,face}
}
for(const h of heroes){
  add('cast'+h.id,h.name,'以两星或三星上场赢一场','金卡',h.id)
  if(leaders.includes(h.id))add('lead'+h.id,h.name,'以这位队长通关','队长',h.id)
}
for(const [i,t] of traits.entries())add('tag'+i,t,'用四人羁绊获胜','羁绊')
for(const b of bosses)add('boss'+b.id,b.name,'大考中击败这位首领','首领',b.face)
const feats=[
  ['第一次上镜','赢下一场',s=>s.wins>0],
  ['头号巨星','合出三星',s=>s.squad.some(u=>u.star===3)],
  ['节目组破产','同时持有 50 金',s=>s.gold>=50],
  ['慧眼识梗','找到三个外景彩蛋',s=>s.found>=3],
  ['全员到齐','八人上场',s=>s.peak===8],
  ['过度剪辑','单场释放 12 个技能',s=>s.fight.units.reduce((n,u)=>n+(!u.side?u.casts:0),0)>=12],
  ['谁在养鸡','单场召出 8 只鸡',s=>s.fight.units.filter(u=>!u.side&&u.chick).length>=8],
  ['不怕翻车','赢下 5 次加演',s=>s.risksWon>=5],
  ['满勤出道','生涯全胜',s=>s.wins===30&&s.mode==='tour'],
  ['金牌道具组','合出 6 件成品',s=>s.crafts>=6],
  ['返场四十次','无尽模式坚持 40 个月',s=>s.mode==='endless'&&s.month>=40]
]
for(const [i,[name,goal]] of feats.entries())add('feat'+i,name,goal,'挑战')
export const medalCount=Object.keys(medals).length
export function unlock(s) {
  const keys=new Set(s.awards)
  const team=standing(s)
  collectBattle(s,team,keys)
  if(s.fight.won){
    for(const u of team)if(u.star>=2)keys.add('cast'+u.id)
    traits.forEach((tag,i)=>{if(s.fight.bonds[0][tag]>=4)keys.add('tag'+i)})
    for(const id of [s.rival.boss,s.rival.partner])if(bosses[id])keys.add('boss'+id)
    if(s.victory)keys.add('lead'+s.leader)
  }
  feats.forEach(([, ,fn],i)=>{if(fn(s))keys.add('feat'+i)})
  s.awards=[...keys]
}

// 从上到下只放一幕。图鉴与结算共用顺序，普通谢幕不占秘密席位。
export const secretEndings=[
  {key:'duo',name:'双份录取通知',face:21,
   hint:'第十层起，五张大考成绩单上都要有两位首领的签名。',goal:'第 10 层起赢下全部 5 场双首领大考',
   afterword:'两位首领各递来一份合同。平行宇宙的你抢着签了第二份。',encore:'工资打到同一张卡上。',
   when:s=>s.challenge>=10&&s.bosses===5&&s.fight.units.filter(u=>u.side===1&&u.boss!=null&&u.hp<=0).length>=2},
  {key:'river',name:'原来你也看见了',face:16,
   hint:'沿江走完两年半，三张外景照里都藏着东西。',goal:'找到全部 3 个外景彩蛋',
   afterword:'首场巡演定在河心岛。台下的竹林，整齐地从中间分开。',encore:'摄影师收起了梳子。',
   when:s=>s.found>=3},
  {key:'risk',name:'收视率怪物',face:13,
   hint:'加演票背后，有五个等着盖胜章的空格。',goal:'赢下至少 5 次加演',
   afterword:'观众投票要求再加演一个月。你把投票箱做成了篮球架。',encore:'三分线外一票算三票。',
   when:s=>s.risksWon>=5},
  {key:'perfect',name:'全勤全胜',face:8,
   hint:'把整张成绩单上的红叉都擦掉。',goal:'全程没有败场',
   afterword:'全队第一次迟到，原因是奖杯太多，电梯上不去。',encore:'奖杯先走了楼梯。',
   when:s=>s.losses===0},
  {key:'hp',name:'丝血出道',face:0,
   hint:'散场前数数观众，十六个座位还坐不满。',goal:'通关时仅剩 1 至 15 人气',
   afterword:'最后一个观众一直没走。颁完奖才知道他在等你还球。',encore:'球上还写着他的班级。',
   when:s=>s.hp>0&&s.hp<16},
  {key:'gold',name:'收购节目组',face:4,
   hint:'算上最后一笔工资，够换五袋十枚装的金币吗？',goal:'结算后至少持有 50 金',
   afterword:'你拿奖金买下了节目组。第一件事是给替补席装空调。',encore:'全队申请坐替补。',
   when:s=>s.gold>=50},
  {key:'chick',name:'鸡场上市',face:1,
   hint:'决赛的鸡群要凑够四位，刚孵出来的不算。',goal:'终场鸡群羁绊达到 4 人或以上',
   afterword:'开盘一分钟，所有股票被换成了鸡蛋。',encore:'收盘时已孵出下一届董事会。',
   when:s=>s.fight.bonds[0].鸡群>=4},
  {key:'star',name:'一人成团',face:2,
   hint:'三颗星挤在一人头顶，别让这位坐替补。',goal:'终场有三星队员上场',
   afterword:'聚光灯打得太多，连你的影子也拿到了一份合同。',encore:'影子只接夜场。',
   when:s=>standing(s).some(u=>u.star===3)}
]
export function ending(s) {
  const scene=secretEndings.find(item=>item.when(s))
  return scene?[scene.name,scene.afterword]:['全宇宙出道','宇宙巡演正式开票。第一排的外星人也穿了背带裤。']
}

// 复盘使用当局已记下的结局，绝不根据回看时的条件再判一次。
export function endingShow(s) {
  if(s.phase!=='end'||!s.victory||s.mode==='studio')return null
  return secretEndings.find(item=>item.name===s.reason)??null
}
