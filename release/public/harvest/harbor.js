/* Optional goals and permanent improvements for a farm. No timers, DOM or I/O. */
(function(root){
  'use strict'
  const projects=[
    {name:'云朵水塔', effect:n=>'小满每回合多浇 '+n+' 格'},
    {name:'引星灯塔', effect:n=>'每天多照亮 '+n+' 块星光田'},
    {name:'果酱风车', effect:n=>'不同余货配对，每对另加 '+n*3+' 分'},
    {name:'保鲜车站', effect:n=>'为明日订单每种留 '+n+' 份余货'}
  ]
  const costs=[48,115,235], gates=[1,4,9]
  const routes=[
    {name:'近月',extra:25,cost:90,bonus:450},
    {name:'环星',extra:50,cost:120,bonus:800},
    {name:'深空',extra:75,cost:150,bonus:1200},
    {name:'彗星',extra:100,cost:180,bonus:1800}
  ]
  const letters=[
    {name:'团团',place:'面包星',title:'邻居的早餐',goal:'混种成熟',unit:'株',targets:[12,32,50],
      note:'把不同作物种在上下左右相邻的地块。',reply:[
        '第一炉面包刚出炉。我给你留了两只兔耳朵，最脆的那对。',
        '两家面包店的烟囱挨得很近。今天我们决定，明天起一起揉面。',
        '来尝尝新口味吧。每一片都有两种颜色，我们管它叫邻居面包。']},
    {name:'小萤',place:'花灯谷',title:'一篮星光',goal:'星光田产出',unit:'份',targets:[10,36,65],
      note:'星光每天移动。金星标记的田地每株多产一份。',reply:[
        '果篮里漏出几颗星，滚到了河里。今晚整条河都亮了。',
        '我把河水盛进玻璃罐，给赶夜路的朋友做了十盏小灯。',
        '河上的灯一盏接着一盏。小满问我尽头是哪儿，我说是你们家。']},
    {name:'泡泡',place:'潮汐湾',title:'菜单之外',goal:'非订单作物',unit:'份',targets:[5,12,21],
      note:'种下当天三单都没有的那种作物。留一块这样的田，代班时会跟着菜单换种。',reply:[
        '鲸鱼船长终于吃到了菜单外的菜。他一高兴，喷出了一道彩虹。',
        '船长把菜单翻到了背面。那儿只写着「今天听农夫的」。',
        '现在整支船队都把周三留给惊喜。谁也猜不到这次篮子里有什么。']},
    {name:'蜜朵',place:'金蜜园',title:'蜜蜂舞会',goal:'蜂屋授粉',unit:'株',targets:[9,24,42],
      note:'蜜蜂屋周围八格的作物成熟时计入。',reply:[
        '小蜜蜂把温室的位置跳给我看了。往左转三圈，再朝月亮飞。',
        '我也学着转了三圈。摔进了花丛，还好花粉比枕头软。',
        '蜂后送来一罐春天。打开盖子，就能听到你家温室里的嗡嗡声。']},
    {name:'风铃',place:'风筝岭',title:'追上晚风',goal:'提前打烊',unit:'回合',targets:[1,3,5],
      note:'齐单后提前打烊，累计省下的回合。可以让小满齐单即停。',reply:[
        '月车赶上了最后一阵风。等你下班，也来山坡上放一会儿风筝吧。',
        '早到的空纸箱被我剪成了两只风筝。一只小兔，一只胡萝卜。',
        '今天风筝飞得特别远。要是窗外有只兔子朝你挥手，那就是我在拉线。']},
    {name:'汤圆',place:'星夜食堂',title:'四色便当',goal:'四色拼盘',unit:'套',targets:[5,13,23],
      note:'当季每种作物各产出一份算一套，可跨天凑齐。',reply:[
        '今天的小客人们把便当排成了彩虹，后来又一格一格吃掉了。',
        '有人问我最喜欢哪一格。我说，四种味道碰到一起的正中间。',
        '食堂添了一张大圆桌。等你来，正中间的四拼小碟就归你了。']},
    {name:'雪团',place:'极光坡',title:'雪夜珍果',goal:'单株五份',unit:'株',targets:[2,5,10],
      note:'把应季作物种进星光田，同时满足混种和蜂屋授粉。',reply:[
        '五颗果子埋进雪里，第二天挖出来，像挖到一串小太阳。',
        '最小的那颗藏在了雪人手里。直到晚上我才看见它悄悄发光。',
        '极夜快结束了。这些天，大家都靠窗台上那五颗小太阳认路。']},
    {name:'阿笛',place:'月牙剧场',title:'三重奏',goal:'两种异邻',unit:'株',targets:[4,13,25],
      note:'一株成熟时，上下左右有至少两种与它不同的作物。',reply:[
        '听见了吗？三种果实摇一摇，刚好能奏出月车进站的旋律。',
        '排练时有个小家伙偷偷咬了一口乐器。少掉的那个音，我们用口哨补上了。',
        '首演那晚，月车正好进站。全场观众都跟着汽笛唱了起来。']}
  ]
  const sum=values=>values.reduce((a,b)=>a+b,0)
  const stars=p=>sum(p.stars)
  const year=s=>Math.floor((s.day-1)/12)+1
  function resetSeason(p){
    p.progress=Array(letters.length).fill(0)
    p.picked=[0,0,0,0]
    p.route=0
  }
  function create(){
    const p={levels:projects.map(()=>0), stars:letters.map(()=>0), early:false, voyages:0, record:0, yearBase:0, festival:false}
    resetSeason(p)
    return p
  }
  // One visit per friend per year. Pair different neighbors each year.
  function visits(s){
    const season=Math.floor((s.day-1)/3)%4, y=year(s)-1
    return [2*((season+y)%4),2*((season+2*y)%4)+1]
  }
  function goals(s){
    if(s.bill?.mail) return s.bill.mail
    const p=s.port
    return visits(s).map(id=>({
      id, need:letters[id].targets[Math.min(2,p.stars[id])], have:p.progress[id], tier:p.stars[id]
    }))
  }
  function upgrade(s,i){
    const p=s.port
    if(!Number.isInteger(i)||!projects[i]) return '请选择建筑'
    const lv=p.levels[i]
    if(lv===3) return '已经满级'
    if(stars(p)<gates[lv]) return '先完成本季委托，收集更多邮星'
    if(s.coins<costs[lv]) return '月币不足'
    s.coins-=costs[lv]
    p.levels[i]++
  }
  // Rotate a beam across all four rows. Its footprint does not change on
  // building, planting, clearing, undo or reload. Extra lights fill gaps.
  function lights(s){
    const spots=new Set()
    if(!s.port) return spots
    const offset=(s.day-1+s.seed%4)%4
    for(let x=0;x<5;x++){
      const y=(offset+x*3)%4
      const i=x+y*5
      spots.add(i===7?17:i)
    }
    for(let j=0;spots.size<5+s.port.levels[1];j++){
      const i=(s.seed%20+s.day*3+j*7)%20
      if(i!==7) spots.add(i)
    }
    return spots
  }
  // Called once at maturity, before gathering. Adjacent plants may be
  // removed later; the saved fruit and commission credit stay unchanged.
  function ripe(s,c,f){
    const p=s.port
    if(!p) return
    const stats=p.progress
    if(f.mix) stats[0]++
    if(f.light) stats[1]+=c.fruit
    if(!s.orders.some(o=>o.id===c.id)) stats[2]+=c.fruit
    if(f.bee) stats[3]++
    p.picked[c.id]+=c.fruit
    stats[5]=Math.min(...p.picked)
    if(c.fruit===5) stats[6]++
    if(f.trio) stats[7]++
  }
  function pack(s,tomorrow){
    const p=s.port
    const keep=s.stock.map((n,id)=>tomorrow.some(o=>o.id===id)?Math.min(n,p.levels[3]):0)
    const sale=s.stock.map((n,id)=>n-keep[id])
    const sales=sum(sale)
    // Pair dissimilar fruits without consuming an item twice.
    const pairs=Math.min(Math.floor(sales/2),sales-Math.max(...sale))
    const jam=pairs*3*p.levels[2]
    s.stock=keep
    s.points+=jam
    return {sales,kept:sum(keep),jam}
  }
  function settle(s,remaining){
    const p=s.port
    p.progress[4]+=remaining
    if(s.day%3) return
    const mail=goals(s)
    s.bill.mail=mail
    if(s.phase!=='season') return
    for(const m of mail){
      if(m.have<m.need) continue
      p.stars[m.id]=Math.min(3,p.stars[m.id]+1)
      s.points+=100*p.stars[m.id]
    }
    if(p.route&&s.count===9){
      p.voyages++
      p.record=Math.max(p.record,p.route)
      s.bill.voyage=routes[p.route-1].bonus
      s.points+=s.bill.voyage
    }
    if(!p.festival&&stars(p)===24&&p.levels.every(l=>l===3)&&p.record===routes.length){
      p.festival=true
      s.bill.festival=true
    }
    if(s.day%12===0){
      if(p.yearBase!==null) s.bill.yearScore=s.points-p.yearBase
      p.yearBase=s.points
    }
  }
  function valid(p,bill){
    const vector=(a,n,max=100000)=>Array.isArray(a)&&a.length===n&&a.every(v=>Number.isInteger(v)&&v>=0&&v<=max)
    if(!p||!vector(p.levels,4,3)||!vector(p.stars,8,3)||!vector(p.progress,8)||!vector(p.picked,4)||
       typeof p.early!=='boolean'||!vector([p.route,p.record],2,routes.length)||p.route>p.record+1||
       !Number.isSafeInteger(p.voyages)||p.voyages<p.record||typeof p.festival!=='boolean'||
       (p.yearBase!==null&&(!Number.isSafeInteger(p.yearBase)||p.yearBase<0))) return false
    if(!bill) return true
    if(!vector([bill.kept,bill.jam,bill.voyage??0],3)||
       (bill.yearScore!==undefined&&(!Number.isSafeInteger(bill.yearScore)||bill.yearScore<0))) return false
    return !bill.mail||(Array.isArray(bill.mail)&&bill.mail.length===2&&bill.mail.every(m=>
      m&&Number.isInteger(m.id)&&letters[m.id]?.targets.includes(m.need)&&Number.isSafeInteger(m.have)&&vector([m.tier],1,3)))
  }
  const api={projects,costs,gates,routes,letters,stars,year,resetSeason,create,goals,upgrade,lights,ripe,pack,settle,valid}
  if(typeof module!=='undefined') module.exports=api
  else root.MoonHarbor=api
})(globalThis)
