/* Pure day simulation. The page keeps undo snapshots outside the saved state. */
(function (root) {
  'use strict'
  const port=typeof module!=='undefined'?require('./harbor.js'):root.MoonHarbor
  const crops = [
    {name:'糖心萝卜', time:2, season:'绒春'},
    {name:'露珠莓', time:3, season:'晴夏'},
    {name:'灯笼瓜', time:4, season:'金秋'},
    {name:'星雪花', time:3, season:'霜冬'}
  ]
  const tools = {
    pump:{name:'喷淋塔', cost:7},
    hive:{name:'蜜蜂屋', cost:9},
    open:{name:'扩建', cost:4},
    feed:{name:'月光肥', cost:5}
  }
  const W = 5, N = 20, WELL = 7, LIMIT = 6
  const bed = () => ({kind:'bed'})
  const season = s => s.mode === 'day' ? s.seed % 4 : Math.floor((s.day - 1) / 3) % 4
  const quota = s => s.mode === 'day' ? 3 : Math.min(8, 6 + Math.floor((s.day - 1) / 6))
  function orders(s) {
    let x = (s.seed + Math.imul(s.day, 2654435761)) >>> 0
    function draw(n) {
      x = (Math.imul(1664525, x) + 1013904223) >>> 0
      return Math.floor((x / 4294967296) * n)
    }
    const fav = season(s)
    const skip = (fav + 1 + draw(3)) % 4
    const level = s.mode === 'day' ? 2 : Math.min(9, Math.floor(s.day / 2))
    return crops.flatMap((crop, id) => {
      if (id === skip) return []
      const units = Math.floor(LIMIT / crop.time)
      const base = units * 2 + 1 + draw(2) + Math.floor(level * (units + 1) / 4) + (id === fav ? units : 0)
      const need = s.port?.route ? Math.ceil(base*(1+port.routes[s.port.route-1].extra/100)) : base
      return [{id, need, reward: 4 + (crop.time - 2) + Math.floor(need / 4), done:false}]
    })
  }
  function start(mode='day', seed=Date.now()) {
    const s = {v:2, mode, seed:seed>>>0, day:1, tick:0, coins:mode==='day'?9:8, points:0, count:0, picked:0,
      phase:'play', stock:[0,0,0,0], grid:Array.from({length:N}, (_,i) =>
        i === WELL ? {kind:'well'} : i % W > 0 && i % W < 4 && i < 15 ? bed() : null)}
    if(mode==='farm'){
      s.port=port.create()
      s.plan=Array(N).fill(null)
    }
    s.orders = orders(s)
    return s
  }
  function near(i, diagonal=false) {
    const out = []
    for(let j=0;j<N;j++){
      const dx = Math.abs(i%W-j%W), dy = Math.abs(Math.floor(i/W)-Math.floor(j/W))
      if(i !== j && (diagonal ? Math.max(dx,dy) : dx+dy) === 1) out.push(j)
    }
    return out
  }
  const growing = c => c?.kind === 'crop' && !c.fruit
  const left = c => crops[c.id].time - c.age
  function forecast(s) {
    const water = [], remote = [], lights=port.lights(s)
    s.grid.forEach((c,i) => {
      if(!growing(c)) return
      if(near(i).includes(WELL) || near(i,true).some(j=>s.grid[j]?.kind==='pump')) water[i]='pipe'
      else remote.push(i)
    })
    remote.sort((a,b) => left(s.grid[a])-left(s.grid[b]) || a-b)
    for (const i of remote.slice(0,2+(s.port?.levels[0]||0))) water[i]='can'
    return s.grid.map((c,i)=>{
      if(c?.kind !== 'crop') return null
      const adjacent=new Set()
      for(const j of near(i)){
        const other=s.grid[j]
        if(other?.kind==='crop'&&other.id!==c.id) adjacent.add(other.id)
      }
      const mix=adjacent.size>0, trio=adjacent.size>1, light=lights.has(i)
      const bee = near(i,true).some(j=>s.grid[j]?.kind==='hive')
      const fav = c.id===season(s)
      return {water:water[i], mix, bee, fav, light, trio, yield:c.fruit || 1+mix+bee+fav+light, left:left(c)}
    })
  }
  function trySeed(s,i,id){
    if(s.phase!=='play'||s.tick===LIMIT||s.grid[i]?.kind!=='bed'||!Number.isInteger(id)||!crops[id]) return null
    // Use the same allocation priority as an actual planting, including
    // a possible change of which two plants receive hand watering.
    const grid=s.grid.slice()
    grid[i]={kind:'crop',id,age:0,fruit:0}
    return forecast({...s,grid})[i]
  }
  function pick(s,i) {
    const c = s.grid[i]
    s.stock[c.id]+=c.fruit
    s.picked+=c.fruit
    s.grid[i]=bed()
  }
  function gather(s,replant=false) {
    s.grid.forEach((c,i)=>{
      if(!c?.fruit) return
      pick(s,i)
      if(replant) s.grid[i]={kind:'crop',id:c.id,age:0,fruit:0}
    })
  }
  // A blueprint stores the role of each seed, not its name. A slow plot
  // follows the slow order tomorrow; a specialty plot stays off the menu.
  function roles(s){
    const ids=s.orders.map(o=>o.id).sort((a,b)=>crops[a].time-crops[b].time||a-b)
    ids.push(crops.findIndex((_,id)=>!ids.includes(id)))
    return ids
  }
  function blueprint(s){
    const ids=roles(s)
    return s.grid.map((c,i)=>c?.kind==='bed'&&s.plan?.[i]!=null ? ids[s.plan[i]] : null)
  }
  function sow(s,i,id){
    s.grid[i]={kind:'crop',id,age:0,fruit:0}
    if(s.plan) s.plan[i]=roles(s).indexOf(id)
  }
  function fill(s,todayOnly=false){
    let planted=0
    blueprint(s).forEach((id,i)=>{
      if(id===null||(todayOnly&&crops[id].time>LIMIT-s.tick)) return
      sow(s,i,id)
      planted++
    })
    return planted
  }
  function grow(s,c,f){
    if(++c.age!==crops[c.id].time) return
    c.fruit=f.yield
    port.ripe(s,c,f)
  }
  function turn(s){
    const plan=forecast(s)
    s.grid.forEach((c,j)=>{if(plan[j]?.water) grow(s,c,plan[j])})
    s.tick++
    if(s.tick===LIMIT) gather(s)
  }
  const completed = s => s.orders.filter(o=>o.done).length
  function deliver(s, o) {
    if(o.done || s.stock[o.id]<o.need) return
    s.stock[o.id]-=o.need
    s.coins+=o.reward
    s.points+=o.reward*10
    s.count++
    o.done=true
  }
  function deliverAll(s){
    for(const o of s.orders) deliver(s,o)
  }
  function ready(s){
    const total=s.stock.slice()
    for(const c of s.grid) if(c?.fruit) total[c.id]+=c.fruit
    return s.orders.every(o=>o.done||total[o.id]>=o.need)
  }
  // The preview and the action share the same simulation. Never purchase,
  // shovel, expand, use fertilizer, cross midnight or make a real-time timer.
  function shift(s){
    if(completed(s)===3) return '今天已经齐单了'
    if(!s.grid.some(c=>c?.kind==='crop')&&!blueprint(s).some(id=>id!==null)){
      if(ready(s)){deliverAll(s);return}
      return '先播种，小满会记住你的布局'
    }
    if(!(s.port.early&&ready(s))) fill(s,true)
    const ids=roles(s)
    while(s.tick<LIMIT){
      if(s.port.early&&ready(s)){
        gather(s)
        deliverAll(s)
        return
      }
      // Keep ripe neighbors for their mixing effect if a second crop
      // wouldn't mature in time. Nothing is replanted on the last tick.
      s.grid.forEach((c,i)=>{
        if(!c?.fruit) return
        // An overnight plant can still be yesterday's variety. Return to
        // today's rotation after harvest rather than overwriting the plan.
        const id=ids[s.plan[i]]??c.id
        if(crops[id].time<=LIMIT-s.tick){
          pick(s,i)
          sow(s,i,id)
        }
      })
      turn(s)
    }
    deliverAll(s)
  }
  function preview(s){
    if(!s.port||s.phase!=='play'||s.tick===LIMIT) return null
    const simulated=JSON.parse(JSON.stringify(s))
    if(shift(simulated)) return null
    return simulated
  }
  function canExpress(s){
    return !!s.port&&s.phase==='play'&&s.day>=13&&s.day%3===1&&s.tick===0&&
      !s.port.route&&s.count===0&&s.port.picked.every(n=>!n)
  }
  function feedTargets(s,id){
    return s.grid.flatMap((c,i)=>growing(c)&&!c.fed&&c.id===id?[i]:[])
  }
  function fertilize(s,indices){
    const cost=tools.feed.cost*indices.length
    if(!indices.length) return '没有能施肥的幼苗'
    if(s.coins<cost) return '月币不足，施肥需要 '+cost+' 月币'
    const plan=forecast(s)
    s.coins-=cost
    for(const i of indices){
      const c=s.grid[i]
      c.fed=true
      grow(s,c,plan[i])
    }
  }
  function settle(s) {
    gather(s)
    deliverAll(s)
    const remaining=LIMIT-s.tick
    const cargo=s.port ? port.pack(s,orders({...s,day:s.day+1})) : {sales:s.stock.reduce((a,b)=>a+b,0)}
    s.coins+=cargo.sales
    if(!s.port) s.stock.fill(0)
    s.points+=cargo.sales*3+remaining*25
    s.bill={...cargo,bonus:remaining*25}
    if(s.mode==='day') s.phase=completed(s)===3?'win':'loss'
    else if(s.day%3!==0) s.phase='night'
    else s.phase=s.count>=quota(s)?'season':'loss'
    if(s.port) port.settle(s,remaining)
  }
  // Return an explanation without changing the state on an invalid action.
  function act(s, action, i) {
    if(action==='next' && ['night','season'].includes(s.phase)){
      if(s.phase==='season'){
        s.count=0
        port.resetSeason(s.port)
      }
      s.day++
      s.phase='play'
      s.tick=0
      delete s.bill
      s.orders=orders(s)
      return
    }
    if(s.phase!=='play') return '今天已打烊'
    if(action==='end'){
      if(s.tick<LIMIT && completed(s)!==3) return '完成三单后才能提前打烊'
      settle(s)
      return
    }
    if(action==='turn') return s.tick===LIMIT?'该打烊了':turn(s)
    if(action==='gather'||action==='repeat'){
      if(!s.grid.some(c=>c?.fruit)) return '还没有成熟的作物'
      gather(s,action==='repeat')
      return
    }
    if(action==='deliver'){
      const o=s.orders.find(o=>o.id===i)
      if(!o || o.done || s.stock[i]<o.need) return '库存还不够'
      deliver(s,o)
      return
    }
    if(s.tick===LIMIT) return '打烊会自动交单、卖出余货'
    if(s.port){
      if(action==='shift') return shift(s)
      if(action==='fill') return fill(s)?undefined:'没有可照图播种的空地'
      if(action==='batch') return fertilize(s,feedTargets(s,i))
      if(action==='upgrade') return port.upgrade(s,i)
      if(action==='pace'){ s.port.early=!s.port.early; return }
      if(action==='express'){
        if(!canExpress(s)) return '第二年起，每季第一天开工前可接远航'
        if(!Number.isInteger(i)||!port.routes[i]||i>s.port.record) return '请先完成上一条航线'
        const cost=port.routes[i].cost
        if(s.coins<cost) return '月币不足'
        s.coins-=cost
        s.port.route=i+1
        s.orders=orders(s)
        return
      }
    }
    if(!Number.isInteger(i)||i<0||i>=N) return '请选择地块'
    const c=s.grid[i]
    if(action==='open'){
      if(c) return '这块地已经建好了'
      if(!near(i).some(j=>s.grid[j])) return '只能扩建相邻土地'
      if(s.coins<tools.open.cost) return '月币不足'
      s.coins-=tools.open.cost
      s.grid[i]=bed()
      return
    }
    if(!c) return '请先扩建'
    if(action==='pick' && c.fruit) return pick(s,i)
    if(action==='feed'){
      if(s.mode!=='farm'||!growing(c)) return '请选择正在生长的作物'
      if(c.fed) return '这一株已经施过肥了'
      return fertilize(s,[i])
    }
    if(action==='clear'){
      if(c.kind==='bed'&&s.plan?.[i]!=null){s.plan[i]=null;return}
      if(c.kind==='well'||c.kind==='bed') return '请选择作物或设备'
      if(c.fruit) return pick(s,i)
      if(tools[c.kind]) s.coins+=Math.floor(tools[c.kind].cost/2)
      s.grid[i]=bed()
      if(s.plan) s.plan[i]=null
      return
    }
    const seed=Number.isInteger(action)&&crops[action]
    if(seed&&s.plan&&c.kind==='crop'&&c.age===0&&action!==c.id) return sow(s,i,action)
    if(c.kind!=='bed') return '请选空地，或用铲子移除'
    if(seed) return sow(s,i,action)
    if(action==='pump'||action==='hive'){
      if(s.coins<tools[action].cost) return '月币不足，可先交单赚月币'
      s.coins-=tools[action].cost
      s.grid[i]={kind:action}
      if(s.plan) s.plan[i]=null
      return
    }
    return '请选择种子或设备'
  }
  function valid(s,mode) {
    const num=n=>Number.isSafeInteger(n)&&n>=0
    if(!s||![1,2].includes(s.v)||s.mode!==mode||!['day','farm'].includes(mode)||
       ![s.seed,s.tick,s.day,s.coins,s.points,s.count,s.picked].every(num)||s.tick>LIMIT||!s.day||s.day>1e7||
       !['play','night','season','win','loss'].includes(s.phase)||
       (s.phase==='play'&&s.bill!==undefined)||
       (s.mode==='day'&&(s.day!==1||['night','season'].includes(s.phase)))||
       (s.mode==='farm'&&s.phase==='win')||
       (s.phase!=='play'&&(!num(s.bill?.sales)||!num(s.bill?.bonus)))||
       !Array.isArray(s.stock)||s.stock.length!==4||!s.stock.every(num)||
       !Array.isArray(s.grid)||s.grid.length!==N||s.grid[WELL]?.kind!=='well'||
       !Array.isArray(s.orders)||s.orders.length!==3) return false
    if(s.v===2&&mode==='farm'){
      if(!port.valid(s.port,s.bill)||(s.port.yearBase!==null&&s.port.yearBase>s.points)||!Array.isArray(s.plan)||s.plan.length!==N||
         !s.plan.every((v,i)=>v===null||(num(v)&&v<4&&['crop','bed'].includes(s.grid[i]?.kind)))||
         (s.bill?.voyage&&(!s.port.route||s.phase!=='season'||s.bill.voyage!==port.routes[s.port.route-1].bonus))) return false
    } else if(s.port!==undefined||s.plan!==undefined) return false
    const expected=orders(s)
    return s.orders.every((o,i)=>o&&typeof o.done==='boolean'&&['id','need','reward'].every(k=>o[k]===expected[i][k])) &&
      s.grid.every((c,i)=>c===null||((i===WELL||['bed','hive','pump'].includes(c?.kind))&&c.fruit===undefined)||
        (c?.kind==='crop'&&num(c.id)&&c.id<4&&num(c.age)&&c.age<=crops[c.id].time&&
         (c.fed===undefined||c.fed===true)&&num(c.fruit)&&c.fruit<=(s.port?5:4)&&(c.age===crops[c.id].time)===!!c.fruit))
  }
  function restore(save,mode){
    if(!valid(save,mode)) return null
    const s=JSON.parse(JSON.stringify(save))
    if(s.v===1&&mode==='farm'){
      s.port=port.create()
      if(s.day>12&&!(s.phase==='season'&&s.day%12===0)) s.port.yearBase=null
      if(s.phase==='season'&&s.day%12===0) s.port.yearBase=s.points
      const ids=roles(s)
      s.plan=s.grid.map(c=>c?.kind==='crop'?ids.indexOf(c.id):null)
      if(s.bill) s.bill={sales:s.bill.sales,bonus:s.bill.bonus,kept:0,jam:0}
    }
    s.v=2
    return s
  }
  const api={crops,tools,W,N,WELL,LIMIT,start,season,quota,completed,near,forecast,act,valid,
    restore,port,blueprint,preview,canExpress,feedTargets,trySeed}
  if(typeof module!=='undefined') module.exports=api
  else root.Harvest=api
})(globalThis)
