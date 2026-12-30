import {rand,take} from './roster.mjs'
import {twists} from './rivals.mjs'

// 按临时赛制编号给出一、二费应对人选，首月也能招到。
const counters=[
  [1,'鸡皇能给小鸡套盾。'],
  [39,'让面筋鸽在后排吃加成。'],
  [14,'卡皮巴拉能解晕。'],
  [24,'街球少年独守底角。'],
  [9,'把黑哨鸡放到底线去嘲讽。'],
  [37,'影流喵绕后，队友分两翼。'],
  [8,'前压两格，橙龙把对面顶回墙边。'],
  [4,'抱团拿盾，雷菌震晕对面人群。'],
  [41,'奥梨给残血时出拳更重。'],
  [16,'中分柴空手切后排。'],
  [25,'给红拳领舞堆攻击，连放两拳。']
]

export function drawRule(s){
  if(s.mode!=='brawl')return
  // 用单独的月签序列，商店、对手、外景和重拍都不消耗它。
  const deck={seed:Math.imul(s.initial,0x9e3779b9)>>>0}
  rand(deck,twists.length) // 跳过相邻种子高位接近的首抽
  const twist=take(deck,twists.map((_,i)=>i),s.month).at(-1)
  const [name,effect]=twists[twist]
  const [hero,tip]=counters[twist]
  s.brawl={twist,name,hero,text:'第 5 拍，'+effect+tip}
  if(!s.locked)s.shop[4]=hero
}
