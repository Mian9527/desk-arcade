const test = require('node:test')
const assert = require('node:assert/strict')
const E = require('../release/public/harvest/engine.js')

function action(s, name, index){
  assert.equal(E.act(s,name,index),undefined, String(name)+' at '+index)
}
function rounds(s,n){
  for(let i=0;i<n;i++) action(s,'turn')
}
function denied(s,name,index){
  const before=structuredClone(s)
  assert.ok(E.act(s,name,index))
  assert.deepEqual(s,before)
}

test('well, two manual waterings, pump and no wrapping across rows',()=>{
  const s=E.start('farm',0)
  assert.deepEqual(E.near(7),[2,6,8,12])
  assert.deepEqual(E.near(5),[0,6,10])
  for(const i of [1,2,3,6,8,11,12,13]) action(s,i===11?0:2,i)
  const water=()=>E.forecast(s).map(c=>c?.water)
  assert.equal(water()[11],'can')
  assert.equal(water()[1],'can')
  assert.equal(water()[3],undefined)
  assert.equal(water()[8],'pipe')
  rounds(s,1)
  assert.equal(s.grid[3].age,0)
  assert.equal(s.grid[11].age,1)
  action(s,'clear',2)
  action(s,'pump',2)
  assert.equal(water()[1],'pipe')
  assert.equal(water()[3],'pipe')
  assert.equal(water()[13],'can')
  rounds(s,1)
  assert.equal(s.grid[3].age,1)
})

test('simultaneous mixed harvest locks in season, hive and neighbor yields only once',()=>{
  const s=E.start('day',1)
  action(s,'hive',3)
  for(const [i,id] of [[2,1],[1,3],[6,1],[8,1]]) action(s,id,i)
  const f=E.forecast(s)
  assert.equal(f[2].yield,4)
  assert.equal(f[1].yield,2)
  assert.equal(f[8].yield,3)
  rounds(s,3)
  action(s,'pick',1)
  action(s,'clear',3)
  assert.equal(E.forecast(s)[2].yield,4)
  action(s,'gather')
  assert.deepEqual(s.stock,[0,10,0,2])
  assert.equal(s.picked,12)
  denied(s,'gather')
  denied(s,'pick',2)
})

test('expansion, half-price salvage, impossible actions are atomic',()=>{
  const s=E.start('farm',0)
  denied(s,'open',19)
  denied(s,'clear',7)
  denied(s,'hive',3)
  denied(s,'pump',0)
  action(s,'pump',6)
  denied(s,'open',5)
  action(s,'clear',6)
  assert.equal(s.coins,4)
  action(s,'open',5)
  assert.equal(s.coins,0)
  denied(s,'open',5)
  action(s,0,5)
  action(s,1,5)
  assert.equal(s.grid[5].id,1)
  action(s,'turn')
  denied(s,0,5)
  denied(s,'end')
  denied(s,'deliver',s.orders[0].id)
  denied(s,'next')
})

// Two L-shaped beds at first, later two planted rows along the sides.
function plantLayout(s,expanded=false){
  const [a,b,c]=s.orders.map(o=>o.id).sort((i,j)=>E.crops[i].time-E.crops[j].time)
  const layout=expanded?
    [[0,a],[5,b],[10,c],[15,a],[4,b],[9,c],[14,a],[19,b],[12,c],[17,a]]:
    [[1,a],[2,c],[6,b],[13,b],[12,a],[8,c]]
  for(const [i,id] of layout) action(s,id,i)
  return layout
}
function expand(s){
  for(const i of [0,4,5,9,10,14,15,16,17,18,19]) action(s,'open',i)
  for(const i of [6,8,16,18]) action(s,'pump',i)
  for(const i of [1,11,13]) action(s,'hive',i)
  // The 10-bed layout intentionally leaves the old top-center bed fallow.
  if(s.plan[2]!==null) action(s,'clear',2)
}
function playDay(s,expanded=false){
  const layout=plantLayout(s,expanded)
  // Count game actions, excluding seed selection and any construction.
  let actions=layout.length
  for(let t=0;t<6;t++){
    if(s.grid.some(tile=>tile?.fruit)){
      if(t<4){action(s,'repeat');actions++}
      else for(const [i,id] of layout){
        // Leave ripe pumpkins in place for the adjacency bonus until closing.
        if(s.grid[i].fruit&&E.crops[id].time<=6-t){
          action(s,'pick',i)
          action(s,id,i)
          actions+=2
        }
      }
    }
    action(s,'turn')
    actions++
  }
  action(s,'end')
  return actions+1
}
test('a legal winning route for every distinct short order combination',()=>{
  const combinations=new Map()
  for(let seed=0;seed<5000;seed++){
    const s=E.start('day',seed)
    combinations.set(E.season(s)+JSON.stringify(s.orders),s)
  }
  assert.equal(combinations.size,4*3*8)
  for(const s of combinations.values()){
    action(s,'hive',3)
    playDay(s)
    assert.equal(s.phase,'win')
    assert.equal(s.count,3)
    assert.ok(s.points>0)
    assert.ok(E.valid(s,'day'))
    denied(s,'next')
  }
})

test('sixth round auto-gathers, settlement sells leftovers, failure and clean restart',()=>{
  const s=E.start('day',123)
  rounds(s,4)
  action(s,0,6)
  rounds(s,2)
  assert.equal(s.stock[0],1)
  denied(s,'turn')
  denied(s,1,6)
  action(s,'end')
  assert.equal(s.phase,'loss')
  assert.equal(s.coins,10)
  assert.deepEqual(s.stock,[0,0,0,0])
  denied(s,'end')
  const again=E.start('day',s.seed)
  assert.equal(again.phase,'play')
  assert.equal(again.tick,0)
  assert.equal(again.points,0)
  assert.equal(again.coins,9)
  assert.deepEqual(s.orders,again.orders)
})

test('delivery spends goods once, early finish grants time bonus',()=>{
  const s=E.start('day',8)
  for(const o of s.orders){
    s.stock[o.id]=o.need+1
    action(s,'deliver',o.id)
    assert.equal(s.stock[o.id],1)
    denied(s,'deliver',o.id)
  }
  const before=s.points
  action(s,'end')
  assert.equal(s.points,before+150+9)
  assert.equal(s.phase,'win')
})

test('campaign retains crops, structures and currency, then fails below seasonal quota',()=>{
  const s=E.start('farm',67)
  action(s,'pump',1)
  rounds(s,5)
  action(s,2,8)
  rounds(s,1)
  action(s,'end')
  assert.equal(s.phase,'night')
  action(s,'next')
  assert.equal(s.grid[8].age,1)
  assert.equal(s.grid[1].kind,'pump')
  assert.equal(s.coins,1)
  for(let d=2;d<=3;d++){
    rounds(s,6)
    action(s,'end')
    if(d===2) action(s,'next')
  }
  assert.equal(s.phase,'loss')
  denied(s,'next')
})
test('two years of legal farm actions, self-funded expansion and quota cap',()=>{
  const s=E.start('farm',65)
  let expanded=false
  for(let day=1;day<=28;day++){
    if(day>1) action(s,'next')
    assert.equal(E.season(s),Math.floor((day-1)/3)%4)
    assert.equal(E.quota(s),Math.min(8,6+Math.floor((day-1)/6)))
    if(day%3===1) assert.equal(s.count,0)
    if(day===2) action(s,'hive',3)
    if(!expanded&&s.coins>=99){
      expanded=true
      expand(s)
    }
    playDay(s,expanded)
    assert.equal(s.phase,day%3===0?'season':'night')
    assert.ok(E.valid(s,'farm'))
  }
  assert.ok(expanded)
})

test('save round trip, mode isolation, corrupt and mismatched saves rejected',()=>{
  const s=E.start('farm',20)
  action(s,2,2)
  rounds(s,2)
  const recovered=JSON.parse(JSON.stringify(s))
  assert.ok(E.valid(recovered,'farm'))
  assert.equal(E.valid(s,'day'),false)
  rounds(s,2)
  rounds(recovered,2)
  assert.deepEqual(recovered,s)
  for(const bad of [null,{}, {...s,grid:[]},{...s,tick:7},{...s,orders:[null,null,null]},
    {...s,stock:[0,1,-1,0]},{...s,orders:E.start('day',31).orders}]){
    assert.equal(E.valid(bad,'farm'),false)
  }
})

test('moon fertilizer advances one crop only once, harvest clears the limit',()=>{
  const s=E.start('farm',30)
  action(s,0,1)
  action(s,'feed',1)
  assert.equal(s.grid[1].age,1)
  assert.equal(s.coins,3)
  assert.ok(E.valid(s,'farm'))
  s.coins+=7
  denied(s,'feed',1)
  rounds(s,1)
  assert.equal(s.grid[1].fruit,2)
  denied(s,'feed',1)
  action(s,'pick',1)
  action(s,0,1)
  rounds(s,1)
  action(s,'feed',1)
  assert.equal(s.grid[1].fruit,2)
  const quick=E.start('day',30)
  action(quick,0,1)
  denied(quick,'feed',1)
})

// No browser or server needed. Exercise the shipped click handlers and the
// persistence / shared pause contract with minimal event and storage doubles.
function pageHarness(store=new Map()){
  const vm=require('node:vm'), fs=require('node:fs')
  const source=name=>fs.readFileSync(require.resolve('../release/public/harvest/'+name),'utf8')
  const scripts=Array.from(source('index.html').matchAll(/<script defer src="([a-z]+\.js)"/g),
    ([,name])=>new vm.Script(source(name),{filename:name}))
  const symbols=new Set(['cover.svg','harbor.svg'].flatMap(file=>
    Array.from(source(file).matchAll(/ id="([\w-]+)"/g),m=>file+'#'+m[1])))
  function startPage(){
    const events={}, nodes={}, classes=new Set()
    let playing=false
    const el=id=>nodes[id]??={
      addEventListener(k,fn){ events[id+k]=fn },
      setAttribute(k,v){if(k==='open') this.open=true},
      removeAttribute(k){if(k==='open') this.open=false},
      classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c)},
      showModal(){this.open=true},
      close(){this.open=false},
      querySelector:el, focus(){}, appendChild(){}
    }
    const window=Object.assign(el('window'),{ArcadeSolo:{active(on){playing=on}}})
    const document=Object.assign(el('document'),{getElementById:el,createElement:el,body:{closest:()=>null}})
    el('farm').contains=()=>false
    const context=vm.createContext(Object.assign(window,{window,document,localStorage:{
      getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)
    }}))
    for(const script of scripts) script.runInContext(context)
    const click=cmd=>{
      const body=el('overlay').open?el('overlay').innerHTML:el('view').innerHTML
      assert.doesNotMatch(body,/\b(?:undefined|NaN)\b/)
      for(const [,href] of body.matchAll(/<use href="([^"]+)"/g)) assert.ok(symbols.has(href),href)
      if(!['rules','pause','sound'].includes(cmd)){
        const opening=body.match(new RegExp('<button[^>]*data-do="'+cmd+'"[^>]*>'))?.[0]
        assert.ok(opening,'missing button '+cmd)
        assert.doesNotMatch(opening,/\bdisabled\b/,'disabled button '+cmd)
      }
      events.farmclick({detail:1,target:{closest:()=>({dataset:{do:cmd}})}})
    }
    const key=(key,target=document.body)=>events.windowkeydown({key,target,preventDefault(){}})
    return {click,events,el,key,active:()=>playing}
  }
  const get=mode=>JSON.parse(store.get('harvest.'+mode))
  return {get,startPage}
}
test('page actions save separately, undo, pause for chat, resume after reload and restart',()=>{
  const {get,startPage}=pageHarness()
  const page=startPage(), click=page.click
  assert.equal(page.active(),false)
  click('newfarm')
  assert.equal(page.active(),true)
  click('tool0')
  click('cell2')
  click('turn')
  assert.equal(get('farm').tick,1)
  click('undo')
  assert.equal(get('farm').tick,0)
  click('turn')
  page.events['windowarcade-pause']()
  assert.equal(page.active(),false)
  assert.equal(page.el('view').inert,true)
  click('back')
  assert.equal(page.el('view').inert,false)
  assert.equal(page.active(),true)
  click('pause')
  click('menu')
  click('newday')
  click('turn')
  click('skip')
  assert.equal(get('day').tick,1)
  assert.equal(get('farm').grid[2].age,1)
  const reloaded=startPage()
  assert.match(reloaded.el('view').innerHTML,/loadfarm/)
  assert.match(reloaded.el('view').innerHTML,/loadday/)
  reloaded.click('loadfarm')
  reloaded.click('turn')
  reloaded.click('gather')
  assert.equal(get('farm').stock[0],2+Number(E.port.lights(get('farm')).has(2)))
  reloaded.click('pause')
  reloaded.click('resetfarm')
  reloaded.click('newfarm')
  assert.equal(get('farm').stock[0],0)
  assert.equal(get('day').tick,1)
  for(let i=0;i<6;i++){
    reloaded.click('turn')
    reloaded.click('skip')
  }
  reloaded.click('end')
  assert.equal(reloaded.active(),false)
  assert.equal(get('farm').phase,'night')
  reloaded.click('next')
  assert.equal(get('farm').day,2)
  assert.equal(reloaded.active(),true)
})

test('farm assistant matches hand-play including income, watering and seasonal mail for 28 days',()=>{
  const manual=E.start('farm',65), assisted=structuredClone(manual)
  let expanded=false, managed=0
  for(let day=1;day<=28;day++){
    if(day>1) for(const s of [manual,assisted]) action(s,'next')
    if(day===2) for(const s of [manual,assisted]) action(s,'hive',3)
    const renovate=!expanded&&manual.coins>=99
    if(renovate){
      expanded=true
      for(const s of [manual,assisted]) expand(s)
    }
    playDay(manual,expanded)
    if(renovate||day===1) plantLayout(assisted,expanded)
    else managed++
    const before=structuredClone(assisted), prediction=E.preview(assisted)
    assert.deepEqual(assisted,before)
    action(assisted,'shift')
    assert.deepEqual(assisted,prediction)
    assert.equal(assisted.tick,6)
    assert.equal(assisted.phase,'play')
    assert.equal(assisted.coins,before.coins+before.orders.reduce((total,o)=>total+o.reward,0))
    denied(assisted,'shift')
    action(assisted,'end')
    assert.deepEqual(assisted,manual)
    assert.ok(E.valid(assisted,'farm'))
  }
  assert.equal(managed,26)
})

test('rotation follows demand roles, preserves unripe crops and never purchases upgrades or land',()=>{
  const s=E.start('farm',88)
  denied(s,'shift')
  denied(s,'fill')
  const other=g=>E.crops.findIndex((_,i)=>!g.orders.some(o=>o.id===i))
  action(s,other(s),1)
  action(s,'pump',6)
  rounds(s,5)
  action(s,2,2)
  action(s,'turn')
  action(s,'end')
  action(s,'next')
  assert.equal(E.blueprint(s)[1],other(s))
  const before=structuredClone(s)
  action(s,'fill')
  assert.equal(s.grid[1].id,other(s))
  assert.deepEqual(s.grid[2],before.grid[2])
  assert.equal(s.tick,0)
  assert.equal(s.coins,before.coins)
  action(s,'shift')
  assert.deepEqual(s.grid[6],before.grid[6])
  assert.equal(s.grid[0],null)
  assert.deepEqual(s.port.levels,[0,0,0,0])
  assert.equal(s.coins,before.coins+s.orders.reduce((total,o)=>total+(o.done?o.reward:0),0))
  action(s,'end')
  action(s,'next')
  action(s,'clear',1)
  assert.equal(E.blueprint(s)[1],null)
  assert.equal(s.plan[1],null)
})

test('no late auto-planting; free seed replacement stops once growth begins',()=>{
  const s=E.start('farm',15)
  action(s,1,2)
  action(s,0,2)
  rounds(s,1)
  denied(s,1,2)
  rounds(s,1)
  action(s,'pick',2)
  rounds(s,3)
  action(s,'shift')
  assert.equal(s.grid[2].kind,'bed')
  const single=E.start('day',5)
  action(single,0,2)
  for(const key of [1,'fill','pace','shift','batch','express','upgrade']) denied(single,key,2)
  assert.equal(E.preview(single),null)
  assert.equal(E.port.lights(single).size,0)
})

test('assistant can stop at first complete shipment; no bonus until closing',()=>{
  const s=E.start('farm',2)
  action(s,'pace')
  const o=s.orders[0]
  for(const order of s.orders) s.stock[order.id]=order.need
  s.stock[o.id]-=1
  action(s,o.id,6)
  action(s,'shift')
  assert.equal(s.tick,E.crops[o.id].time)
  assert.equal(E.completed(s),3)
  assert.equal(s.port.progress[4],0)
  denied(s,'shift')
  action(s,'end')
  assert.equal(s.bill.bonus,(6-s.tick)*25)
  assert.equal(s.port.progress[4],6-s.tick)
  action(s,'next')
  assert.equal(s.port.early,true)
})

test('batch fertilizer is atomic and identical to fertilizing each eligible plant once',()=>{
  const s=E.start('farm',7)
  for(const i of [1,3,6]) action(s,0,i)
  action(s,1,2)
  denied(s,'batch',0)
  s.coins=30
  action(s,'feed',6)
  action(s,'turn')
  assert.deepEqual(E.feedTargets(s,0),[1,3])
  const hand=structuredClone(s)
  action(hand,'feed',1)
  action(hand,'feed',3)
  action(s,'batch',0)
  assert.deepEqual(s,hand)
  assert.equal(s.coins,15)
  assert.equal(s.grid[2].fed,undefined)
  denied(s,'batch',0)
  denied(s,'batch',99)
  action(s,'gather')
  denied(s,'batch',0)
})

test('all four harbor sites: gates, water, light, blended surplus and refrigeration',()=>{
  const s=E.start('farm',41)
  s.coins=2500
  denied(s,'upgrade',0)
  denied(s,'upgrade',4)
  s.port.stars[0]=1
  action(s,'upgrade',0)
  denied(s,'upgrade',0)
  for(const i of [1,3,11,13]) action(s,0,i)
  const hand=()=>E.forecast(s).filter(f=>f?.water==='can').length
  assert.equal(hand(),3)
  s.port.stars.fill(3)
  const initial=E.port.lights(s)
  assert.equal(initial.size,5)
  for(let id=0;id<4;id++){
    while(s.port.levels[id]<3) action(s,'upgrade',id)
    denied(s,'upgrade',id)
  }
  assert.equal(hand(),4)
  assert.equal(s.coins,2500-4*E.port.costs.reduce((a,b)=>a+b))
  assert.equal(E.port.lights(s).size,8)
  assert.ok([...initial].every(i=>E.port.lights(s).has(i)))
  assert.ok(!E.port.lights(s).has(7))
  const cargo=E.start('farm',44)
  cargo.port.levels=[0,0,3,3]
  cargo.stock=[14,4,2,1]
  const bill=E.port.pack(cargo,[{id:0},{id:1},{id:3}])
  assert.deepEqual(cargo.stock,[3,3,0,1])
  assert.deepEqual(bill,{sales:14,kept:7,jam:27})
  assert.equal(cargo.points,27)
  assert.ok(E.valid(s,'farm'))
})

test('five-unit star harvest and two distinct neighbors counted once at maturity',()=>{
  const s=E.start('farm',2)
  s.coins=9
  const i=2
  assert.ok(E.port.lights(s).has(i))
  const neighbors=E.near(i).filter(j=>s.grid[j]?.kind==='bed')
  const hive=E.near(i,true).find(j=>!neighbors.includes(j)&&s.grid[j]?.kind==='bed')
  action(s,'hive',hive)
  action(s,0,i)
  action(s,1,neighbors[0])
  action(s,2,neighbors[1])
  rounds(s,2)
  assert.equal(s.grid[i].fruit,5)
  assert.equal(s.port.progress[6],1)
  assert.equal(s.port.progress[7],1)
  const stats=structuredClone(s.port.progress)
  action(s,'gather')
  assert.deepEqual(s.port.progress,stats)
  assert.ok(E.valid(s,'farm'))
})

test('visit calendar gives each friend one turn yearly; unfulfilled season never awards mail',()=>{
  const s=E.start('farm',11)
  for(let year=0;year<6;year++){
    const ids=[]
    for(let season=0;season<4;season++){
      s.day=year*12+season*3+1
      ids.push(...E.port.goals(s).map(g=>g.id))
    }
    assert.deepEqual(ids.sort(),[0,1,2,3,4,5,6,7])
  }
  const failed=E.start('farm',1)
  for(let day=1;day<=3;day++){
    if(day>1) action(failed,'next')
    failed.port.progress.fill(100)
    rounds(failed,6)
    action(failed,'end')
  }
  assert.equal(failed.phase,'loss')
  assert.equal(E.port.stars(failed.port),0)
  assert.equal(failed.points,0)
  denied(failed,'next')
})

test('version one saves migrate without changing an existing crop, orders, coins or daily result',()=>{
  for(const mode of ['day','farm']){
    const g=E.start(mode,43)
    action(g,0,6)
    action(g,'turn')
    for(const phase of ['play','bill']){
      if(phase==='bill'){rounds(g,5);action(g,'end')}
      const old=structuredClone(g)
      old.v=1
      delete old.plan
      delete old.port
      if(old.bill) old.bill={sales:old.bill.sales,bonus:old.bill.bonus}
      const before=structuredClone(old)
      const migrated=E.restore(old,mode)
      assert.deepEqual(old,before)
      assert.ok(E.valid(migrated,mode))
      assert.equal(migrated.v,2)
      for(const key of ['grid','orders','coins','tick','stock','phase','day','points']) assert.deepEqual(migrated[key],old[key])
      if(mode==='farm'&&phase==='play') assert.notEqual(migrated.plan[6],null)
      if(mode==='farm'&&phase==='bill') action(migrated,'next')
    }
  }
  for(const mutate of [
    g=>g.port.levels[1]=1000,
    g=>g.port.stars[3]=-1,
    g=>g.port.route=4,
    g=>g.port.picked[0]='0',
    g=>g.plan[1]=5,
    g=>g.plan[7]=1,
    g=>g.grid[6].fruit=1
  ]){
    const g=E.start('farm',0)
    mutate(g)
    assert.equal(E.restore(g,'farm'),null)
  }
})

test('five farm years: earn every letter, build all sites and sail all four routes on earned income',()=>{
  const s=E.start('farm',1)
  let full=false, total=0, festivals=0
  for(let d=1;d<=60;d++){
    if(d>1) action(s,'next')
    const guests=E.port.goals(s).map(m=>m.id)
    const specialty=E.crops.findIndex((_,id)=>!s.orders.some(o=>o.id===id))
    if(d===1) plantLayout(s)
    if(d===2) action(s,'hive',3)
    if(!full&&s.coins>=99){
      full=true
      expand(s)
      plantLayout(s,true)
    }
    if(full){
      for(const i of [3,1,0,2]){
        const lv=s.port.levels[i]
        if(lv<3&&s.coins>=E.port.costs[lv]&&E.port.stars(s.port)>=E.port.gates[lv]) action(s,'upgrade',i)
      }
      const slow=s.orders.map(o=>o.id).sort((a,b)=>E.crops[a].time-E.crops[b].time||a-b)[2]
      if(s.grid[2].kind==='bed') action(s,guests.includes(2)||guests.includes(5)?specialty:slow,2)
    }
    // A maxed water tower frees two former irrigation plots for specialty crops.
    if(d===49){
      for(const i of [6,8]){
        action(s,'clear',i)
        action(s,specialty,i)
      }
    }
    if(E.canExpress(s)&&d>=37&&s.port.record<4){
      const tier=s.port.record, route=E.port.routes[tier]
      const before=structuredClone(s)
      denied(s,'express',tier+1)
      action(s,'express',tier)
      assert.equal(s.coins,before.coins-route.cost)
      for(const [j,o] of s.orders.entries()){
        assert.equal(o.need,Math.ceil(before.orders[j].need*(1+route.extra/100)))
      }
      denied(s,'express',tier)
    }
    // Two three-turn pumpkin harvests make the remote routes viable.
    if(s.port.route>=2&&s.orders.some(o=>o.id===2)){
      action(s,'fill')
      action(s,'batch',2)
      rounds(s,3)
      action(s,'repeat')
      action(s,'batch',2)
    }
    const speed=guests.includes(4)&&!s.port.route
    if(speed!==s.port.early) action(s,'pace')
    action(s,'shift')
    assert.equal(E.completed(s),3)
    action(s,'end')
    assert.ok(E.valid(s,'farm'))
    assert.notEqual(s.phase,'loss')
    if(d%3===0&&s.port.route) assert.equal(s.bill.voyage,E.port.routes[s.port.route-1].bonus)
    if(d%12===0){
      total+=s.bill.yearScore
      assert.equal(total,s.points)
    }
    if(s.bill.festival) festivals++
  }
  assert.equal(s.port.record,4)
  assert.equal(s.port.voyages,4)
  assert.equal(E.port.stars(s.port),24)
  assert.deepEqual(s.port.levels,[3,3,3,3])
  assert.equal(festivals,1)
  assert.equal(s.port.festival,true)
  const {get,startPage}=pageHarness(new Map([['harvest.farm',JSON.stringify(s)]]))
  const {click,el}=startPage()
  click('loadfarm')
  assert.equal(get('year.best'),s.bill.yearScore)
  click('menu')
  click('album')
  click('letter0')
  for(const text of E.port.letters[0].reply) assert.ok(el('overlay').innerHTML.includes(text))
  click('album')
  click('festival')
  assert.match(el('overlay').innerHTML,/小满的信/)
})

test('an incomplete voyage does not grant the bonus, lock future orders or waive the season quota',()=>{
  const s=E.start('farm',31)
  denied(s,'express',0)
  // Isolate the voyage gates from the farming route exercised above.
  function closeDay(n){
    for(const o of s.orders.slice(0,n)) s.stock[o.id]=o.need
    rounds(s,6)
    action(s,'end')
  }
  for(let day=1;day<=12;day++){
    closeDay(3)
    action(s,'next')
  }
  const original=structuredClone(s)
  action(s,'turn')
  denied(s,'express',0)
  const g=original
  action(g,'express',0)
  for(let i=0;i<3;i++){
    for(const o of g.orders.slice(0,i===2?2:3)) g.stock[o.id]=o.need
    rounds(g,6)
    action(g,'end')
    if(i<2) action(g,'next')
  }
  assert.equal(g.phase,'season')
  assert.equal(g.port.record,0)
  assert.equal(g.bill.voyage,undefined)
  action(g,'next')
  assert.equal(g.port.route,0)
  denied(g,'express',1)
  action(g,'express',0)
  for(let i=0;i<3;i++){
    rounds(g,6)
    action(g,'end')
    if(i<2) action(g,'next')
  }
  assert.equal(g.phase,'loss')
  assert.equal(g.port.voyages,0)
})

test('actual handlers restore an undoable shift, navigate the port and retain the album after restart',()=>{
  const s=E.start('farm',65)
  plantLayout(s)
  const store=new Map([['harvest.farm',JSON.stringify(s)]])
  const {startPage,get}=pageHarness(store)
  const page=startPage()
  page.click('loadfarm')
  assert.match(page.el('view').innerHTML,/data-do="shift"/)
  page.key('b')
  page.key('f',{}) // target outside the game
  assert.deepEqual(get('farm'),s)
  page.key('f')
  assert.equal(get('farm').tick,6)
  const replay=startPage()
  const {click,key,el}=replay
  click('loadfarm')
  key('z')
  assert.deepEqual(get('farm'),s)
  click('tabjobs')
  assert.equal(replay.active(),false)
  assert.match(el('overlay').innerHTML,/邻居的早餐/)
  click('tabstaff')
  click('pace')
  assert.equal(get('farm').port.early,true)
  click('pace')
  click('back')
  assert.equal(replay.active(),true)
  for(let day=1;day<=3;day++){
    click('shift')
    click('end')
    assert.equal(replay.active(),false)
    if(day<3) click('next')
  }
  assert.match(el('overlay').innerHTML,/回信/)
  assert.ok(get('album')[0])
  click('next')
  click('tabbuildings')
  click('build0')
  assert.equal(get('farm').port.levels[0],1)
  click('tabroutes')
  assert.match(el('overlay').innerHTML,/彗星/)
  click('back')
  key('z')
  assert.equal(get('farm').port.levels[0],0)
  key('p')
  assert.ok(get('farm').grid.some(c=>c?.kind==='crop'))
  click('toolfeed')
  assert.match(el('view').innerHTML,/data-do="batch0"/)
  const id=get('farm').grid.find(c=>c?.kind==='crop').id
  click('batch'+id)
  assert.ok(get('farm').grid.some(c=>c?.fed))
  click('pause')
  click('resetfarm')
  click('newfarm')
  assert.equal(E.port.stars(get('farm').port),0)
  click('pause')
  click('menu')
  click('album')
  click('letter0')
  assert.match(el('overlay').innerHTML,/第一炉面包/)
})

test('20 late days: 47 visible actions match 542 manual actions, first morning to next morning',()=>{
  const reference=E.start('farm',65)
  let full=false
  for(let i=1;i<=8;i++){
    if(i===2) action(reference,'hive',3)
    if(!full&&reference.coins>=99){
      expand(reference)
      full=true
    }
    playDay(reference,full)
    action(reference,'next')
  }
  assert.ok(full)
  const {get,startPage}=pageHarness(new Map([['harvest.farm',JSON.stringify(reference)]]))
  const {click,el,active}=startPage()
  click('loadfarm')
  let byHand=0, assisted=0
  for(let day=9;day<=28;day++){
    byHand+=playDay(reference,true)
    action(reference,'next')
    byHand++
    click('shift')
    assisted++
    if(day%3===0){
      assert.doesNotMatch(el('view').innerHTML,/data-do="overnight"/)
      click('end')
      assert.equal(active(),false)
      click('next')
      assisted+=2
    }else{
      click('overnight')
      assisted++
    }
    assert.equal(active(),true)
    assert.deepEqual(get('farm'),reference)
  }
  assert.equal(assisted,47)
  assert.equal(byHand,542)
})

test('an overnight crop finishes before switching back to the new order in its assigned slot',()=>{
  const s=E.start('farm',175)
  rounds(s,5)
  action(s,3,2)
  action(s,'turn')
  assert.equal(s.plan[2],1)
  action(s,'end')
  action(s,'next')
  assert.equal(s.grid[2].age,1)
  assert.equal(s.grid[2].id,3)
  action(s,'shift')
  assert.equal(s.plan[2],1)
  assert.ok(s.stock[3]>0)
  assert.ok(s.stock[1]>0)
})

test('a failed season can still undo a shift until the player explicitly ends the run',()=>{
  const s=E.start('farm',29)
  for(let day=1;day<3;day++){
    rounds(s,6)
    action(s,'end')
    action(s,'next')
  }
  action(s,2,6)
  const {get,startPage}=pageHarness(new Map([['harvest.farm',JSON.stringify(s)]]))
  const {click,el,active}=startPage()
  click('loadfarm')
  click('shift')
  click('end')
  assert.equal(get('farm').phase,'play')
  assert.match(el('overlay').innerHTML,/回去调整/)
  click('back')
  click('undo')
  assert.deepEqual(get('farm'),s)
  click('shift')
  click('end')
  click('acceptloss')
  assert.equal(get('farm').phase,'loss')
  assert.equal(active(),false)
})

test('entry, visual assets and all game data stay local',()=>{
  const fs=require('node:fs')
  const read=name=>fs.readFileSync(require.resolve('../release/public/harvest/'+name),'utf8')
  const html=read('index.html')
  assert.match(html,/<title>月兔农场<\/title>/)
  assert.deepEqual(Array.from(html.matchAll(/<script defer src="([^"]+)"/g),m=>m[1]),
    ['/chat.js','/solo.js','harbor.js','engine.js','app.js'])
  const art=read('harbor.svg'), cover=read('cover.svg')
  const ids=svg=>new Set(Array.from(svg.matchAll(/ id="([\w-]+)"/g),m=>m[1]))
  for(const svg of [art,cover]){
    const names=ids(svg)
    for(const m of svg.matchAll(/(?:href="#|url\(#)([\w-]+)/g)) assert.ok(names.has(m[1]),m[1])
    assert.doesNotMatch(svg,/<script|<foreignObject|href="(?!#)/i)
  }
  for(const id of ['star','glow','mail','soil','shore','festival','lamps','sparkles',
    ...E.port.letters.map((_,i)=>'friend'+i),
    ...E.crops.flatMap((_,i)=>['edge'+i,'season'+i,'house'+i])]){
    assert.ok(ids(art).has(id),id)
  }
  for(const file of ['app.js','harbor.js','engine.js','farm.css']) assert.doesNotMatch(read(file),/https?:\/\/|\bfetch\s*\(/)
})

test('season retry survives reloads, rolls back expenses and keeps the old harbor and planting plan',()=>{
  const s=E.start('farm',65)
  for(let d=1;d<=3;d++){
    if(d===2) action(s,'hive',3)
    playDay(s)
    if(d<3) action(s,'next')
  }
  assert.equal(s.phase,'season')
  const {get,startPage}=pageHarness(new Map([['harvest.farm',JSON.stringify(s)]]))
  const start=startPage()
  start.click('loadfarm')
  start.click('next')
  const dawn=get('farm')
  assert.equal(dawn.day,4)
  assert.deepEqual(get('farm.season'),dawn)
  start.click('tabbuildings')
  start.click('build0')
  start.click('back')
  assert.ok(get('farm').coins<dawn.coins)
  const midway=startPage()
  midway.click('loadfarm')
  assert.deepEqual(get('farm.season'),dawn)
  for(let day=4;day<=6;day++){
    for(let t=0;t<6;t++){
      midway.click('turn')
      midway.click('skip')
    }
    if(day!==6) midway.click('overnight')
  }
  midway.click('end')
  midway.click('acceptloss')
  assert.equal(get('farm').phase,'loss')
  const reloaded=startPage()
  reloaded.click('loadfarm')
  reloaded.click('retry')
  assert.deepEqual(get('farm'),dawn)
  assert.ok(reloaded.active())
  assert.deepEqual(get('album'),s.port.stars)
  reloaded.click('shift')
  assert.equal(E.completed(get('farm')),3)
})

test('hover forecast matches actually planting even with competing water and does not mutate a save',()=>{
  const s=E.start('farm',41)
  action(s,2,1)
  action(s,0,3)
  const original=structuredClone(s)
  for(const i of [2,6,8,11,12,13]) for(let id=0;id<4;id++){
    const candidate=structuredClone(s)
    action(candidate,id,i)
    assert.deepEqual(E.trySeed(s,i,id),E.forecast(candidate)[i])
  }
  assert.equal(E.trySeed(s,7,1),null)
  assert.equal(E.trySeed(s,2,'pump'),null)
  assert.deepEqual(s,original)
})
