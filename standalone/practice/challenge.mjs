import {heroes,rand} from './roster.mjs'

export const challenges=[
  ['签约费','商店签约每人多花 1 金，解约不退差价','先凑主力，再用行程补人'],
  ['热身赛','第 3 月起非镜像对手开场多 15 能量','带怀表抢先放招'],
  ['护盘费','付费刷新涨到 3 金','锁住好牌，争取免费刷新'],
  ['护心甲','非镜像对手靠中线两列开场加 15% 体力盾','派快攻队员绕后'],
  ['轻装上阵','每名队员限穿一件，升星多出的装备退回','先合成再分给不同队员'],
  ['底线漏电','我方最左列开场扣 20 能量','主力前移一格'],
  ['利息缩水','每月利息最多 3 金，钱生钱仍可拿 8 金','存够 30 金就花余钱扩编'],
  ['孤掌难鸣','开场周围一格没有队友，我方该队员攻击降 15%','两两结伴，兼顾合拍'],
  ['临时通告','每月随机提高训练、刷新或低费签约价格','先看当月通告，再选行程'],
  ['双首领','每次大考两位首领同时登场','先侦察两套招式，集中火力击倒一位'],
  ['票房对赌','加演失利额外扣 10 人气，原为 5','大考前留足人气，弱队再加演'],
  ['分镜','我方同一横排站满三人或以上，全排开场晕一拍','分排站位或戴防风耳罩'],
  ['赢球有奖','非大考的偶数月赢了才发散件','抢下偶数月，或去外景补散件'],
  ['赶场','第 8 拍起对手连续加速三拍','提前控场或抢杀输出位'],
  ['掉粉潮','从连败第二场起每败多扣 3 人气','输一场就调整，别靠连败攒钱'],
  ['控场失灵','每位首领免疫第一次眩晕','先用小控破防，再接群控'],
  ['大考加压','大考失利再扣 5 人气','提前补人气，留好重拍券'],
  ['抽走话筒','第 4 拍开始时我方能量最高者扣 50 能量','让主力提前满能放招'],
  ['独挑大梁','双首领只剩一位时，幸存者获得一次 25% 体力盾和 50 能量','用范围伤害同时压低两人血线'],
  ['终场哨','从第 12 拍起，敌方每拍按当前攻击再涨 10%','优先打掉治疗，速战速决']
].map(([name,rule,counter],i)=>({level:i+1,name,rule,counter}))

export const activeChallenges=s=>challenges.slice(0,s.challenge??0)

const notices=[
  {name:'场租上涨',rule:'训练每次多花 2 金',counter:'去排练厅或等下月再扩编'},
  {name:'加急选角',rule:'付费刷新再加 1 金',counter:'先用免费次数，锁住好牌'},
  {name:'新人抢手',rule:'原价 1、2 金的招募再加 1 金',counter:'锁店等下月，或签高费队员'}
]

// 通告只抽一次，独立于商店、赛程和战斗。保存抽中编号，重拍也沿用。
export function announce(s){
  if(s.challenge>=9){
    const draw={seed:Math.imul(s.initial,0x9e3779b9)^Math.imul(s.month,0x85ebca6b)}
    s.embargo=rand(draw,notices.length)
  }
}
export const monthlyRule=s=>notices[s.embargo]??null
export const trainPrice=s=>s.embargo===0?6:4
export const shopPrice=(s,id)=>heroes[id].cost+(s.challenge>=1?1:0)+(s.embargo===2&&heroes[id].cost<=2?1:0)
export const rollPrice=s=>s.free?0:(s.challenge>=3?3:2)+(s.embargo===1?1:0)
export const gearLimit=s=>s.challenge>=5?1:2
export const interestCap=s=>s.perks.includes('saver')?8:s.challenge>=7?3:5
