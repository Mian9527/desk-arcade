import { heroes, traits, standing, take, rand, memberTags } from './roster.mjs'
import { labels } from './gear.mjs'

export const perks = {}
const add=(key,name,text,data={})=>{perks[key]={key,name,text,...data}}
function training(key,name,selector,mods){
  const text=Object.entries(mods).map(([k,n])=>labels[k].replace('@',n)).join('，')
  const who=typeof selector==='string'?selector+'成员':heroes[selector].name
  add(key,name,who+'：'+text,{selector,mods})
}
const lessons=[
 ['物理学圣剑',{bounce:2,crit:15}],['全自动孵化',{hatch:1}],['一人一支麦',{charge:16}],
 ['裤子焊死',{thorns:50,armor:10}],['武德充沛',{life:40,drain:12}],['反复横跳',{echo:45}],
 ['核动力电池',{mana:60}],['风吹不乱',{dodge:30}],['股东大会',{attack:38}],
 ['杀时间',{freeze:1,spell:28}],['上班迟到',{speed:55}],['带薪急救',{medic:80}]
]
for(const [i,tag] of traits.entries()){
  add('team'+i,tag+'特招',tag+'人数额外 +1，立得 3 金',{tag,gold:3})
  training('school'+i,lessons[i][0],tag,lessons[i][1])
}
const signatures=[
 ['鸡你太准',{bounce:3,crit:35}],['百鸡朝凤',{egg:3,hatch:1}],['电音过载',{spell:90,charge:10}],
 ['耗子尾汁',{stun:48,drain:30}],['风口上的米',{mana:80,echo:50}],['一句顶三句',{charge:45,speed:35}],
 ['这瓜包甜',{execute:24,spell:45}],['草原合唱团',{medic:160,range:1}],['成吨特效',{life:75,thorns:55}],
 ['判罚套餐',{taunt:5,life:65}],['先有鸡还是蛋',{egg:2,revive:80}],['大鹅锁喉',{stun:45,armor:35}],
 ['太极宗师',{barrier:70,armor:25}],['现场放鸽子',{freeze:3,speed:45}],['豚门永存',{regen:22,immune:1}],
 ['龙虾开趴',{spell:80,drain:35}],['柴门大开',{execute:35,dodge:25}],['钢铁母鸡',{mana:80,life:60}],
 ['一剑开球门',{attack:55,range:3}],['盛世不散场',{charge:50,medic:80}],['门神包年',{thorns:90,regen:18}],
 ['双押到底',{copy:1,speed:32}],['时空折叠',{mana:65,charge:30}],['删减片段',{leap:1,attack:65}],
 ['超远三分',{range:4,crit:60}],['左勾右摆',{speed:70,drain:30}],['满勤三十月',{echo:70,spell:50}],
 ['打满气',{splash:80,life:65}],['雪花重影',{copy:1,spell:40}],['金嗓子',{crit:50,critDmg:110}],
 ['核弹背带',{life:95,taunt:4}],['再来一份',{copy:1,charge:15}],['无限重拍',{mana:80,speed:60}],
 ['关掉闹钟',{freeze:3,spell:60}],['弹幕瀑布',{execute:30,drain:33}],['宇宙共鸣',{spell:85,hatch:1}],
 ['加倍施肥',{mana:80,hatch:1}],['三倍猫猫',{copy:1,dodge:30}],['满电出门',{mana:80,charge:28}],
 ['孜然加倍',{spell:70,range:2}],['高压锅炉',{life:50,stun:20}],['甜梨暴击',{crit:50,drain:30}]
]
for(const [i,[title,mods]] of signatures.entries())training('star'+i,title,i,mods)

const globalMods=[
 ['手感发烫',{attack:18}],['背带批发',{life:28}],['大声点！',{spell:32}],['食堂阿姨的爱',{regen:6}],
 ['你看错人了',{dodge:13}],['剪掉开场白',{mana:38}],['喊破喉咙',{charge:12}],['后期加速',{speed:24}],
 ['子弹时间',{range:1}],['爆梗不断',{crit:24,critDmg:30}],['全员接化发',{thorns:28}],['带壳出道',{barrier:32}],
 ['带薪摸鱼',{drain:16}],['连坐效应',{splash:35}],['手动消音',{stun:12}],['防杠精装甲',{immune:1}],
 ['绝杀时刻',{execute:12}],['安可安可',{echo:22}],['一份分两份',{medic:35}],['破防了',{pierce:50}]
]
for(const [i,[title,mods]] of globalMods.entries())
  add('all'+i,title,'全队：'+Object.entries(mods).map(([k,n])=>labels[k].replace('@',n)).join('，'),{mods})
add('eggBomb','鸡飞蛋打','我方小鸡退场，周围一圈敌人受到 95 点伤害。')
add('brood','只因有你','所有孵鸡数量翻倍，己方召唤上限从 6 提高到 10。')
add('ghost','真假爱坤','阵中攻击最高的选手获得一个半血分身。')
add('encore','再来亿遍','每场可救场两次。')
add('super','独自练习','每比上限少上一人，队长加 45% 体力和攻击。')
add('prime','主角光环','队长最多复活一次，回复 70% 体力。')
add('frenzy','越黑越红','每损失 10 人气，全队获得 6% 攻击。')
add('bench','替补也有梦','每有一名候场，全队开战获得 5% 护盾。')
add('wide','各练各的','与同伴不相邻的队员体力和攻击 +35%。')
add('tight','贴贴战术','每有一位相邻队友，攻击和体力 +9%。')
add('early','开局炸场','前四拍我方伤害提升 50%。')
add('late','压轴登场','第 10 拍起我方伤害提升 65%。')
add('rich','赞助到位','立即获得 20 金。',{gold:20})
add('saver','钱生钱','利息按每 7 金结算，上限 8 金。')
add('free','全民制作人','每月得两次免费刷新，立即生效。')
add('xp','通宵练习','立刻增加 8 经验，满员改为 15 金。')
add('loot','超大行李箱','立刻获得四件随机散件。')
add('gift','带货之王','立刻获得两件随机合成装。')
add('shield','粉丝后援会','立刻回 25 人气，以后每次败场少扣 4 人气。')
add('dividend','胜利红包','每次胜利奖励 2 金。')
export function draft(s){
  const own=standing(s)
  const tags=new Set(own.flatMap(memberTags))
  const ids=new Set(own.map(u=>u.id))
  const pool=Object.values(perks).filter(p=>!s.perks.includes(p.key))
  const specific=pool.filter(p=>Number.isInteger(p.selector)&&ids.has(p.selector))
  const teams=pool.filter(p=>tags.has(p.tag||p.selector))
  const free=pool.filter(p=>p.selector==null&&!p.tag)
  const picks=[]
  for(const options of [specific,teams,free]){
    const list=options.length?options:pool.filter(p=>!picks.includes(p.key)&&p.selector==null)
    if(list.length)picks.push(take(s,list,1)[0].key)
  }
  return [...new Set(picks)]
}
