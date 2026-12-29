// 每份配方保留两件材料的属性，额外效果随成品生效。
const base = [
  ['篮球','attack',15],['背带','life',24],['话筒','spell',25],['鸡蛋','regen',5],
  ['发胶','dodge',10],['球鞋','speed',16],['怀表','mana',22],['耳机','armor',12],
  ['相机','crit',18],['饭盒','drain',12]
]
const bonus = [
  [['无限篮球','bounce',2],['篮球战甲','thorns',35],['声波篮球','splash',35],['鸡飞蛋打','egg',2],['掌上旋风','crit',30],['飞人战靴','range',2],['压哨绝杀','execute',25],['重低音炮','pierce',35],['慢镜三分','critDmg',85],['暴扣鸡腿','drain',22]],
  [['黄金背带','barrier',45],['领夹麦','mana',45],['蛋壳战甲','thorns',44],['不倒发型','revive',40],['铁山靠','stun',20],['迟到保险','barrier',38],['降噪护甲','armor',25],['聚光灯','taunt',3],['自热饭盒','regen',11]],
  [['百万调音师','spell',55],['孵化电台','hatch',1],['定型喷麦','stun',16],['巡演音箱','speed',32],['时间回响','echo',32],['监听返送','charge',13],['全景直播','range',1],['开饭广播','medic',35]],
  [['双黄蛋','egg',3],['防水蛋壳','barrier',40],['走地鸡','speed',30],['明日之鸡','revive',50],['摇滚母鸡','hatch',1],['孵化快照','copy',1],['蛋炒饭','feast',18]],
  [['永恒中分','dodge',18],['脚底抹油','leap',1],['时停喷雾','freeze',2],['防风耳罩','immune',1],['隐形发网','dodge',14],['丝滑拌饭','drain',23]],
  [['风火轮','speed',45],['快进鞋','mana',55],['踩点王','stun',18],['跨屏上篮','range',2],['外卖到了','medic',40]],
  [['两年半怀表','echo',45],['节拍器','charge',16],['时光倒带','revive',60],['隔夜饭','feast',24]],
  [['铁耳朵','immune',1],['监控死角','pierce',50],['钢铁饭盆','thorns',35]],
  [['神秘录像带','copy',1],['探店博主','execute',22]],
  [['自助餐之王','life',55]]
]
export const labels = {
  attack:'攻击 +@%', life:'体力 +@%', spell:'技能 +@%', regen:'每拍回复 @', dodge:'闪避 +@%',
  speed:'攻速 +@%',mana:'初始能量 +@', armor:'护甲 +@',crit:'暴击 +@%',drain:'吸血 +@%',
  bounce:'普攻多弹 @ 人', thorns:'反伤 @%',splash:'普攻溅射 @%',egg:'开局孵 @ 只鸡',range:'射程 +@',
  execute:'攻击斩杀低于 @% 体力的非首领',pierce:'无视 @% 护甲',critDmg:'暴击伤害 +@%',barrier:'开场护盾 @%',
  revive:'一次 @% 体力复活',stun:'普攻 @% 晕一拍',taunt:'开场嘲讽 @ 拍',hatch:'放技能孵鸡',echo:'技能 @% 复读',
  charge:'普攻回能 +@',medic:'普攻为最伤队友治疗攻击的 @%',copy:'开场投影半血分身',feast:'击倒回复 @% 体力',
  leap:'开场跳向后排',freeze:'开场冻结对位目标 @ 拍',immune:'免疫眩晕'
}
export const gear = base.map(([name,k,n],id)=>({id,name,parts:[id],mods:{[k]:n}}))
const recipes = new Map()
for(let a=0;a<10;a++)for(let b=a;b<10;b++){
  const [name,k,n]=bonus[a][b-a]
  const id=gear.length,mods={}
  for(const [key,value] of [Object.entries(gear[a].mods)[0],Object.entries(gear[b].mods)[0],[k,n]])
    mods[key]=(mods[key]||0)+value
  gear.push({id,name,parts:[a,b],mods})
  recipes.set(a*10+b,id)
}
for(const item of gear)item.text=Object.entries(item.mods).map(([k,n])=>labels[k].replace('@',n)).join(' · ')
export const recipe=(a,b)=>a<10&&b<10?recipes.get(Math.min(a,b)*10+Math.max(a,b)):undefined

export function tradeable(bag,slots){
  const [a,b]=slots
  if(!Number.isInteger(a)||!gear[bag[a]])return false
  if(slots.length===1)return bag[a]>=10
  return slots.length===2&&Number.isInteger(b)&&b!==a&&recipe(bag[a],bag[b])!=null
}

export function recipeOptions(bag,part){
  return gear.slice(10).filter(g=>part==null||g.parts.includes(part)).map(g=>{
    const [a,b]=g.parts
    const first=bag.indexOf(a)
    const second=bag.findIndex((v,j)=>v===b&&j!==first)
    return {...g,slots:first>=0&&second>=0?[first,second]:null}
  }).sort((a,b)=>Number(!!b.slots)-Number(!!a.slots))
}
