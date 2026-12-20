'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const base=path.join(__dirname,'..','release','public','delta');
const D=require(path.join(base,'engine.js'));
const place=(slot,q,r,a=0,park=false)=>({type:'place',slot,q,r,a,park});
const quick=[[0,1,0],[1,0,1],[2,-1,1],[0,-1,0,3],[1,0,-1,1],[2,-1,2],[2,1,-1],[1,2,0],[1,1,-2,3],[1,1,1,2],[2,2,-1,4],[2,-2,1]];
const port=[[0,1,0],[0,-1,0,3],[1,0,1],[1,0,-1,5],[0,-1,1,1],[0,-1,2],"expand",[0,1,-2,2],[0,1,-1],"wild",[0,2,0],[0,2,-3,5],[2,2,-2],[2,1,1,1],[2,1,-3],[2,3,0,1],[2,-2,1,1],[2,-2,2,2],"water",[2,-3,3,2],"expand",[2,-2,3],[2,3,1,1],[2,3,-4],[0,-2,0,2],[0,-3,2,2],[0,-4,3,1],[0,-1,-1,2]];
const vale=[[2,-1,1],[1,0,1],[1,0,-1,1],[0,1,0],[2,-1,0,3],[2,1,-1],"expand",[2,-1,2],[2,-2,1],"wild",[1,1,-2,5],[1,1,1],[1,2,-3,5],[2,-1,3,2],[2,-1,-1],[2,-1,-2,1],[2,2,0],[2,-2,2],"water",[2,0,-2,1],"expand",[2,1,2],[2,1,-3],[2,2,-1],[0,-3,2],[2,3,-3,1],[2,2,1,4],[2,-2,3,2],"wild",[2,-3,3],[2,-2,0],[2,2,-4,2],[2,0,3,2],[2,1,3,2],[0,-1,4,1],[0,-2,-1,2],"expand",[0,2,2],"water",[0,2,3,2],[0,0,-3,4],[0,-1,-3,1],[0,-3,1]];
function run(s,steps){
  for(const item of steps){
    const a=Array.isArray(item)?place(...item):item==='expand'?{type:item}:{type:'policy',id:item};
    const before=D.save(s),next=D.nextCard(s);
    const v=D.step(s,a);
    assert.ok(v,JSON.stringify(a)+' at '+s.turn);
    assert.equal(D.save(s),before);
    if(a.type==='place')assert.equal(v.hand[a.slot],next);
    s=v;
  }
  return s;
}
for(const [mode,steps] of Object.entries({isle:quick,port,vale})){
  test('固定种子胜局，读档重放与重开 · '+mode,()=>{
    const s=D.start(mode,1),n=Math.floor(steps.length/2);
    const mid=run(s,steps.slice(0,n)),end=run(D.load(D.save(mid)),steps.slice(n));
    assert.deepEqual(end,run(s,steps));
    assert.equal(end.turn,D.modes[mode][1]);
    assert.equal(end.end,'win');
    assert.equal(D.step(end,place(0,0,0)),null);
    assert.deepEqual(s,D.start(mode,1));
    assert.ok(D.goals(end).every(([,value,target])=>value>=target));
  });
}
test('旋转、边界、相邻约束和无效输入',()=>{
  const s=D.start();
  assert.equal(D.frontier(s).length,6);
  for(const a of [place(0,2,0),place(0,3,-3),place(0,.5,0),place(0,0,0),place(0,1,0,1),
    place(0,1,0,6),place(1,1,0),place(-1,1,0),place(3,1,0),place(0,1,0,0,1),{type:'finish'},{type:'expand'},null]){
    assert.equal(D.step(s,a),null);
  }
  assert.equal(D.rotate('lane',3),'r-----');
  const extra=run(s,quick.slice(0,1));
  assert.ok(D.fit(extra,'stream',0,1,4));
  assert.ok(D.fit(s,'stream',1,-1,1));
  assert.equal(D.fit(extra,'stream',1,-1,1),null); // New SE neighbor blocks the river.
  assert.equal(D.step(extra,place(0,1,0)),null);
});
test('路水分开统计，支线开放时整网未闭，堤岸沿邻边收口',()=>{
  const s=run(D.start(),quick.slice(0,4));
  assert.equal(D.stats(s).closed,1);
  assert.equal(D.stats(s).wet,1);
  const v=D.step(s,place(0,0,-1,0,true));
  assert.equal(v.logs,s.logs-2);assert.equal(D.stats(v).closed,2);
  assert.equal(D.stats(v).open,0);
  assert.deepEqual(D.load(D.save(v)),v);
  const t={...D.start(),hand:['row','market','pond']};
  const u=run(t,[[0,1,0],[1,2,0,1]]);
  assert.equal(D.stats(u).closed,0);
  assert.equal(D.stats(u).open,5);
});
test('六块弯巷成环及拆开后的端点数',()=>{
  const s=D.start();
  // The ring surrounds an empty cell at (1,1).
  const ring=[[1,0,5],[2,0,0],[2,1,1],[1,2,2],[0,2,3],[0,1,4]];
  s.tiles=ring.map(([q,r,a])=>({q,r,id:'bend',e:D.rotate('bend',(a+1)%6)}));
  assert.equal(D.stats(s).open,0);
  assert.equal(D.stats(s).closed,1);
  s.tiles.pop();assert.equal(D.stats(s).closed,0);
  assert.equal(D.stats(s).open,2);
});
test('收支、旱季、政策与地标组合',()=>{
  const town=run(D.start('port',1),port);
  const m=D.stats(town);
  assert.equal(m.land,2);
  const income=(policy,event)=>D.income({...town,policy,event,logs:50,gold:10},D.stats({...town,policy}));
  assert.equal(income('trade','boat').gold-income('trade','sun').gold,10);
  assert.equal(income('','sun').food-income('','heat').food,m.farm*2);
  assert.equal(income('wild','fair').gold-income('','fair').gold,-2*m.mill);
  assert.equal(income('craft','fair').logs-income('','fair').logs,-m.mill);
  assert.equal(income('water','ice').food-income('','ice').food,2*m.wet);
});
test('季末断粮与补给，届满目标不足',()=>{
  const poor=run(D.start(),[[0,1,0],[0,-1,1],[0,0,1,4],[0,-1,0],[0,1,-1],[2,2,0],[2,1,1],[2,2,-1,3],[2,-1,2],[0,0,-1,0,true],[0,-2,2,0,true]]);
  assert.equal(poor.hunger,1);
  const last=place(0,-1,-1);
  assert.equal(D.step(poor,last).end,'famine');
  const rescued=D.step(poor,{type:'buy'});
  assert.equal(rescued.gold,poor.gold-4);
  assert.equal(D.step(rescued,last).end,'win');
  assert.equal(D.step({...poor,gold:3},{type:'buy'}),null);
  const lose=run(D.start(),[[1,0,1],[2,-1,1],[2,0,-1,1],[0,1,0,0,true],[0,-1,0],[0,1,-1],[0,1,1],[0,0,2],[0,-1,2,0,true],[0,-2,2],[0,-2,1],[0,-1,-1]]);
  assert.equal(lose.end,'miss');
});
test('无尽河湾：跨年、政策互斥、撤销后重放、扩岛、封卷',()=>{
  let s=run(D.start('free',1),quick.slice(0,5));
  for(let i=s.turn;i<50;i++){
    if(s.choice.length){
      const saved=D.load(D.save(s));
      assert.deepEqual(saved,s);
      assert.equal(D.step(saved,place(0,1,0)),null);
      const id=s.choice[0];s=D.step(saved,{type:'policy',id});
      assert.equal(s.policy,id);
      assert.equal(D.step(s,{type:'policy',id:saved.choice[1]}),null);
    }
    if([9,24,39].includes(i))s=D.step(s,{type:'expand'});
    while(s.gold>=4&&s.food<20)s=D.step(s,{type:'buy'});
    let move=null;
    outer:for(const p of D.frontier(s))for(let n=0;n<3;n++)for(let a=0;a<6;a++){
      if(D.fit(s,s.hand[n],p.q,p.r,a)){move=place(n,p.q,p.r,a);break outer}
    }
    assert.ok(move);
    const old=s;
    s=D.step(s,move);assert.deepEqual(s,D.step(old,move));assert.equal(s.end,'');
  }
  assert.equal(s.radius,5);
  assert.ok(s.orders>=1);assert.equal(s.bonus,s.orders*100);
  assert.equal(D.step(s,{type:'finish'}).end,'retire');
});
test('拒绝损坏或几何不一致的存档',()=>{
  for(const x of ['','null','[','{"v":2}','{"v":1,"state":{}}'])assert.equal(D.load(x),null);
  const s=run(D.start(),quick.slice(0,3));
  for(const change of [{last:'<i>test</i>'},{choice:['wild']},{tiles:[...s.tiles.slice(0,3),s.tiles[0]]},{turn:9},{food:-1},{mode:'constructor'},
    {hand:['mill','pond','toString']},{event:'unknown'},{seed:.25},{tiles:s.tiles.map(t=>({...t,e:'------'}))}]){
    assert.equal(D.load(D.save({...s,...change})),null);
  }
});
test('页面依赖、标题、共享脚本次序和独立路径',()=>{
  const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
  assert.match(html,/<title>河湾筑城<\/title>/);
  assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script>\s*<script defer src="\/solo.js"><\/script>/);
  assert.doesNotMatch(html,/\son\w+=|<script(?! defer src=)|https?:/i);
  assert.match(html,/href="\/"/);
  for(const f of fs.readdirSync(base)){
    assert.match(f,/^[a-z]+\.(js|svg|css|html)$/);
    if(f.endsWith('.js'))new vm.Script(fs.readFileSync(path.join(base,f),'utf8'));
  }
  for(const [,f] of html.matchAll(/(?:src|href)="([a-z]+\.\w+)"/g))assert.ok(fs.existsSync(path.join(base,f)));
});

function setupScreen(saved=null){
  const callbacks={},all={},screen=[],memory=new Map();
  let frame,active=false,canSave=!!saved;
  if(saved)memory.set('delta-free',D.save(saved));
  const ctx=new Proxy({}, {get:(t,k)=>t[k]||((...args)=>{
    if(k==='translate')screen.push(args);
    assert.ok(!args.some(x=>typeof x==='number'&&!Number.isFinite(x)));
  })});
  function element(id){
    const kids={};
    return {clientWidth:1920,clientHeight:1080,width:198,height:184,children:[],hidden:false,
      set innerHTML(v){this.html=v;this.children=[]},
      append(child){this.children.push(child)},setAttribute(){},focus(){},
      querySelector(k){return kids[k]??=element(k)},getContext:()=>ctx,
      getBoundingClientRect(){return {top:830,bottom:70,right:320}},
      addEventListener(k,f){callbacks[id+k]=f},
      showModal(){this.open=true},close(){this.open=false},setPointerCapture(){}};
  }
  const cards=[element('a'),element('b'),element('c')];
  const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
  for(const [,id] of html.matchAll(/ id="(\w+)"/g))all[id]=element(id);
  const env={document:{querySelector:()=>null,getElementById:id=>all[id],querySelectorAll:()=>cards,createElement:element,addEventListener(k,f){callbacks[k]=f}},
    OffscreenCanvas:class {getContext(){return ctx}},
    localStorage:{getItem:k=>memory.get(k),setItem(k,v){if(!canSave)throw Error('禁写');memory.set(k,v)}},
    devicePixelRatio:1,requestAnimationFrame:f=>frame=f,addEventListener(k,f){callbacks[k]=f},matchMedia:()=>({matches:false}),
    ArcadeSolo:{active(v){active=v}},setTimeout(){},clearTimeout(){}};
  env.window=env;
  vm.createContext(env);
  for(const f of ['engine','art','play'])vm.runInContext(fs.readFileSync(path.join(base,f+'.js'),'utf8'),env);
  const press=code=>callbacks.keydown({code,target:{},preventDefault(){}});
  const choose=label=>{
    const btn=all.page.children.find(b=>b.html.includes(label));
    assert.ok(btn&&!btn.disabled,'expected button '+label);
    btn.onclick();
  };
  return {env,callbacks,all,screen,memory,frame,cards,press,choose,enable:()=>{canSave=true},active:()=>active};
}
test('无浏览器控制器冒烟：画布投影、操作、暂停、禁写与续玩',()=>{
  const {env,callbacks,all,screen,memory,frame,cards,enable,active}=setupScreen();
  frame(300);assert.ok(screen.length>10);
  for(const id of Object.keys(D.types))env.DeltaArt.card(cards[0],id,0);
  for(const p of [{q:-3,r:4},{q:1,r:0},{q:0,r:-1}]){
    const point=env.DeltaArt.hit(...env.DeltaArt.xy(p));
    assert.equal(point.q,p.q);assert.equal(point.r,p.r);
  }
  all.quick.onclick();assert.ok(active());assert.ok(!all.notice.hidden);
  screen.length=0;frame(500);
  const [cx,cy]=screen[0],e={clientX:cx+128*2.25,clientY:cy,button:0,pointerId:1};
  callbacks.baypointerdown(e);callbacks.baypointerup(e);
  assert.equal(all.build.disabled,false);
  enable();all.build.onclick();
  assert.equal(D.load(memory.get('delta-isle')).turn,1);
  callbacks['arcade-pause']();assert.equal(active(),false);
  all.page.children[0].onclick();assert.ok(active());
  callbacks.keydown({code:'KeyZ',target:{},preventDefault(){}});
  assert.equal(D.load(memory.get('delta-isle')).turn,0);
  callbacks.blur();assert.ok(!active());all.page.children.at(-1).onclick();
  assert.equal(all.home.hidden,false);
  all.resume.onclick();assert.ok(active());
  all.manage.onclick();assert.ok(!active());all.page.children.at(-1).onclick();
  callbacks.keydown({code:'ArrowRight',target:{},preventDefault(){}});
  frame(800);assert.equal(all.build.disabled,false);
  all.pause.onclick();all.page.children.at(-1).onclick();
  all.long.onclick();assert.ok(active());
  assert.equal(D.load(memory.get('delta-free')).mode,'free');
});

test('沙盘派船需地标、备货并受每季一次限制',()=>{
  const init=D.start('free',1),ship={type:'ship'};
  assert.equal(D.step(init,ship),null);
  const s=run(init,port.slice(0,6).concat([port[7]]));
  const cargo=D.shipment(s);
  assert.equal(cargo.ready,true);
  const v=D.step(s,ship);
  assert.equal(v.bonus,cargo.points);
  assert.equal(v.food,s.food-cargo.food);
  assert.equal(v.gold,s.gold-cargo.gold);
  assert.equal(D.step(v,ship),null);
  assert.deepEqual(D.load(D.save(v)),v);
  assert.equal(run(v,[[0,1,-1]]).sailed,false);
  assert.equal(D.step({...s,food:0},ship),null);
});

// Build all late-game boards through the public action API. The control
// strategy picks the first legal hex and never moves a warning by reloading.
function firstMove(s){
  const b=D.index(s),spots=D.frontier(s,b);
  for(const p of spots)for(let slot=0;slot<3;slot++)for(let a=0;a<6;a++){
    if(D.fit(s,s.hand[slot],p.q,p.r,a,b))return place(slot,p.q,p.r,a);
  }
  if(D.step(s,{type:'expand'}))return {type:'expand'};
  assert.ok(spots.length,'stuck at '+s.turn);
  return place(0,spots[0].q,spots[0].r,0,true);
}
function advance(s,turn,guard=false){
  while(!s.end&&(s.turn<turn||s.choice.length)){
    if(s.choice.length){s=D.step(s,{type:'policy',id:s.choice[0]});continue}
    if(guard&&D.established(s)&&s.turn%4===0){
      const r=D.risk(s);
      for(const site of r.exposed){
        const id=site.type==='fire'?'tower':site.type==='snow'?'post':'gate';
        const v=D.step(s,{type:'work',id,i:site.i});
        if(v){s=v;break}
      }
      if(D.risk(s).pending>3-(s.turn%16)/4)s=D.step(s,{type:'relief'})||s;
    }
    const next=D.step(s,firstMove(s));
    assert.ok(next,'stuck at '+s.turn);
    s=next;
  }
  return s;
}
const snapshots=new Map();
function spring(year){
  if(!snapshots.has(year)){
    const s=year===1?D.start('free',1):advance(spring(year-1),16*(year-1));
    assert.equal(s.end,'');snapshots.set(year,s);
  }
  return snapshots.get(year);
}
test('旧档迁移：当年保留旧委托，下一完整年才迎来海潮',()=>{
  const {bay,...legacy}=advance(spring(3),38);
  const v1=JSON.stringify({v:1,state:legacy});
  const s=D.load(v1);
  assert.equal(s.turn,38);
  assert.equal(s.bay.trust,6);
  assert.equal(D.established(s),false);
  assert.equal(D.risk(s).sites.length,0);
  assert.equal(D.goals(s)[0][0],'水陆地标');
  assert.deepEqual(D.load(D.save(s)),s);
  assert.deepEqual(D.fronts(advance(s,48)),['flood']);
  assert.equal(D.load(JSON.stringify({v:2,state:legacy})),null);
  assert.deepEqual(D.load(JSON.stringify({v:1,state:D.start()})).hand,D.start().hand);
});
test('海潮：预告位置不随落子漂移，同一危机可用收口、修闸或望楼解决',()=>{
  const s=spring(2),original=D.save(s);
  const keys=v=>D.risk(v).sites.map(t=>t.i);
  assert.equal(D.risk(s).pending,2);
  assert.deepEqual(keys(advance(s,31)),keys(s));
  const park=D.step(s,place(0,-2,1,0,true));
  assert.equal(D.risk(park).pending,1);
  assert.ok(D.stats(park).closed>D.stats(s).closed);
  const gate=D.step(s,{type:'work',i:6,id:'gate'});
  assert.equal(D.risk(gate).pending,1);
  assert.equal(D.stats(gate).wet,D.stats(s).wet+1);
  assert.equal(gate.turn,s.turn);
  assert.equal(gate.seed,s.seed);
  assert.equal(D.step(gate,{type:'work',i:4,id:'tower'}),null);
  const tower=D.step(s,{type:'work',i:5,id:'tower'});
  assert.equal(D.risk(tower).pending,0);
  assert.equal(D.income(tower).food,D.income(s).food-1);
  assert.equal(D.income(tower).gold,D.income(s).gold-1);
  const summer=advance(tower,20);
  assert.ok(D.step(summer,{type:'work',i:5,id:'gate'}));
  assert.equal(D.save(s),original);
  assert.deepEqual(D.load(D.save(tower)),tower);
});
test('雪阻、山火、久旱各自依赖道路、隔火带与灌溉',()=>{
  const drought=spring(3),snow=spring(4);
  const i=D.risk(drought).exposed.find(x=>drought.tiles[x.i].id==='field').i;
  assert.equal(D.step(drought,{type:'work',i,id:'post'}),null);
  const irrigated=D.step(drought,{type:'work',i,id:'gate'});
  assert.equal(D.risk(irrigated).pending,D.risk(drought).pending-1);
  const road=D.risk(snow).exposed[0].i;
  const post=D.step(snow,{type:'work',i:road,id:'post'});
  assert.ok(D.survey(post).sites[road].trade);
  assert.ok(D.risk(post).pending<D.risk(snow).pending);
  const fire=spring(5),r=D.risk(fire);
  assert.equal(r.waves.length,2);
  const tree=r.exposed.find(x=>x.type==='fire').i;
  const guard=D.step(fire,{type:'work',i:tree,id:'tower'});
  assert.ok(D.risk(guard).sites.find(x=>x.i===tree).reason);
  const safe=D.survey(fire).sites.filter(x=>x.kind==='wood'&&x.water);
  assert.ok(safe.length&&safe.every(x=>x.cool));
});
test('救援与贸易互斥，船次有上限，委托及进货按季结算',()=>{
  const s=spring(4),rep=D.risk(s);
  assert.ok(D.stats(s).land>=2);
  assert.equal(D.contracts(s)[0][1],0);
  const route=D.step(s,{type:'contract',route:1});
  const first=D.step(route,{type:'relief'});
  assert.equal(first.voyages,s.voyages);assert.equal(first.sailed,true);
  assert.equal(D.risk(first).pending,rep.pending-2);
  assert.equal(D.step(first,{type:'ship'}),null);
  const merchant=D.step(route,{type:'ship'});
  assert.equal(D.step(merchant,{type:'relief'}),null);
  assert.equal(D.goals(merchant)[0][1],1);
  const summer=advance(first,52);
  assert.equal(D.step(summer,{type:'contract',route:0}),null);
  const again=D.step(summer,{type:'relief'});
  assert.equal(again.bay.relief,4);assert.equal(D.risk(again).pending,0);
  assert.equal(D.step(advance(again,56),{type:'relief'}),null);
  const buy=D.step(s,{type:'buy'});
  assert.equal(D.importDeal(buy).gold,2*D.importDeal(s).gold);
  assert.deepEqual(D.importDeal(advance(buy,52)),D.importDeal(s));
  assert.equal(D.reliefLimit(D.stats(spring(2))),1);
});
test('工匠：第四年春季独家签约，专属地块跟随邻边，每季限一次',()=>{
  const s=spring(4);
  for(const id of Object.keys(D.guilds)){
    const hire={type:'hire',id};
    assert.equal(D.step(spring(3),hire),null);
    assert.equal(D.step(advance(s,52),hire),null);
    const hired=D.step(s,hire);
    assert.equal(hired.gold,s.gold-D.fee(s,id).gold);
    assert.equal(D.step(hired,{type:'hire',id:id==='bazaar'?'beacon':'bazaar'}),null);
    const b=D.index(s),p=D.frontier(s,b)[0];
    const move={...place(1,p.q,p.r),special:true};
    assert.equal(D.step(s,move),null);
    assert.equal(D.step(hired,{...move,park:true}),null);
    const v=D.step(hired,move);
    assert.equal(v.tiles.at(-1).id,id);
    const site=D.survey(v).sites.at(-1);
    assert.ok(id==='terrace'?site.wet:id==='bazaar'?site.trade:site.sheltered);
    for(let i=0;i<6;i++){
      const near=b.get(D.exitKey(p,i));
      if(near)assert.equal(v.tiles.at(-1).e[i],near.e[(i+3)%6]);
    }
    assert.deepEqual(D.load(D.save(v)),v);
    const next={...move,...D.frontier(v)[0]};
    assert.equal(D.step(v,next),null);
    const summer=advance(v,52);
    assert.equal(summer.bay.issued,false);
    assert.equal(summer.bay.guild,id);
    const fresh=advance(summer,64);
    assert.equal(fresh.bay.guild,'');
    assert.ok(D.load(D.save(fresh)));
  }
});
test('跨年：旧城放任失守，干预策略能经受三险同年并继续经营',()=>{
  const before=advance(spring(5),79);
  const loss=advance(before,96);
  assert.equal(loss.end,'desert');assert.equal(loss.bay.trust,0);
  assert.ok(loss.food>0&&loss.gold>0);
  assert.equal(D.step(loss,{type:'finish'}),null);
  const old=D.save(before);
  assert.deepEqual(D.load(old),before);
  assert.equal(advance(D.step(before,{type:'relief'}),80).end,'');
  const defended=advance(spring(1),112,true);
  assert.equal(D.fronts(defended).length,3);
  assert.ok(D.risk(defended).sites.length>12);
  const long=advance(D.load(D.save(defended)),144,true);
  assert.equal(long.turn,144);assert.equal(long.end,'');
  assert.ok(long.bay.best>=2&&long.bay.clears>=5);
  assert.ok(long.bonus>long.orders*100);
  assert.deepEqual(D.load(D.save(long)),long);
  assert.equal(D.step(long,{type:'finish'}).end,'retire');
});
test('巡防与工匠存档拒绝非法指令、越界、越季和错误设施',()=>{
  const s=spring(2);
  for(const act of [{type:'work',i:0,id:'tower'},{type:'work',i:2.2,id:'gate'},{type:'work',i:500,id:'post'},
    {type:'work',i:6,id:'constructor'},{type:'hire',id:'toString'},{type:'contract',route:-1},
    {...place(0,2,2),special:'true'}])assert.equal(D.step(s,act),null);
  for(const bay of [{trust:7},{trust:0},{route:2},{guild:'beacon'},{relief:3},{best:2},{chart:NaN},{issued:true}]){
    assert.equal(D.load(D.save({...s,bay:{...s.bay,...bay}})),null);
  }
  assert.equal(D.load(D.save({...s,tiles:s.tiles.map((t,i)=>i===2?{...t,work:'post'}:t)})),null);
  for(const mode of ['isle','port','vale']){
    const u=D.start(mode,1);
    assert.equal(D.step(u,{type:'hire',id:'terrace'}),null);
    assert.equal(D.step(u,{type:'relief'}),null);
    assert.equal(D.risk(u),null);
  }
});
test('巡防控制器：续档、寻险、改建与撤销、春招签约、专属落子、暂停',()=>{
  const s=spring(4);
  const {all,memory,frame,press,choose,active,callbacks}=setupScreen(s);
  const read=()=>D.load(memory.get('delta-free'));
  all.resume.onclick();frame(300);
  assert.equal(all.patrol.hidden,false);
  assert.match(all.civic.html,/雪阻/);
  all.civic.onclick();assert.equal(active(),false);
  choose('寻险');frame(500);
  assert.equal(all.look.hidden,false);
  all.detail.onclick();
  assert.match(all.page.html,/雪阻/);
  choose('修驿站');frame(800);
  assert.equal(D.stats(read()).works,1);
  press('KeyZ');assert.deepEqual(read(),s);
  press('KeyF');frame(1000);
  all.overview.onclick();
  all.civic.onclick();choose('改接');
  assert.equal(read().bay.route,1);
  all.craft.onclick();choose('渠师');
  assert.equal(read().bay.guild,'terrace');
  press('ArrowRight');press('KeyR');frame(1200);
  assert.ok(!all.build.disabled);press('Enter');
  assert.equal(read().tiles.at(-1).id,'terrace');
  assert.equal(all.craft.disabled,true);
  callbacks['arcade-pause']();assert.equal(active(),false);choose('继续营造');
  assert.ok(active());
});
test('大地图控制器：多重险情、缩放和手机方向切换均能绘制',()=>{
  const s=advance(spring(1),112,true);
  const {all,callbacks,frame,press}=setupScreen(s);
  all.resume.onclick();frame(1000);
  let tick=1100;
  for(const [w,h] of [[2560,1440],[390,844],[844,390],[360,640]]){
    all.bay.clientWidth=w;all.bay.clientHeight=h;
    const box=(right,bottom,top=0)=>()=>({top,right,bottom});
    all.ledger.getBoundingClientRect=box(Math.min(300,w*.22),Math.min(220,h*.36));
    all.control.getBoundingClientRect=box(w,h,h*.74);
    callbacks.resize();frame(tick+=100);
    press('KeyF');frame(tick+=100);
    all.out.onclick();frame(tick+=100);
    all.overview.onclick();frame(tick+=100);
  }
});
test('危急冬末先给出回退与救援入口，未确认不丢档',()=>{
  const s=advance(spring(5),79);
  const {all,memory,frame,press,choose}=setupScreen(s);
  all.resume.onclick();frame(500);
  const move=firstMove(s);
  press('Digit'+(move.slot+1));
  press('ArrowRight');press('Enter');
  assert.match(all.page.html,/结束本局/);
  choose('查看巡防簿');choose('派救援船');
  assert.equal(D.load(memory.get('delta-free')).bay.relief,2);
  press('Enter');
  assert.equal(D.load(memory.get('delta-free')).turn,80);
  choose('撤销上一块');
  assert.equal(D.load(memory.get('delta-free')).turn,79);
});
