'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/switchyard/engine.js');
function run(s,seconds){
  for(let i=0;i<Math.round(seconds/E.DT);i++)E.tick(s);
}
function set(s,k,dir){
  if(s.switches[k]!==dir)assert.ok(E.toggle(s,k));
}
// Play through the public inputs. Give the south train a head start when
// it has an express deadline, otherwise dispatch north first.
function operate(s,seconds,through=false,bypass=true){
  for(let i=0;i<seconds/E.DT;i++){
    if(through&&s.status==='station')assert.ok(E.travel.proceed(s,0));
    if(s.status!=='running')return;
    for(const lane of [0,1]){
      const job=s.queues[lane][0];
      if(!job)continue;
      const other=s.queues[1-lane][0];
      if(other?.ready===job.ready && (lane===1?!job.fast:other.fast&&!job.fast))continue;
      const gate=s.tour?.lock;
      if(gate&&gate.to-job.ready<=3.01&&s.time<gate.to-278/s.speed)continue;
      const lead=s.trains.find(t=>t.ready===job.ready);
      const skip=t=>bypass&&s.level>=3&&!t.mail&&E.platform(s,t.dest)===(t.lane?'D':'A')&&E.travel.blocked(s.tour)!==(t.lane?'5':'4');
      if(lead&&!skip(lead)&&!skip(job)&&lead.total<(lead.freight?178:142))continue;
      if(E.ready(s,lane))E.send(s,lane);
    }
    for(const t of s.trains){
      const k=t.path.at(-1),n=k[1];
      if(E.edges[k].length-t.d>12)continue;
      if(n===E.travel.blocked(s.tour))continue;
      const slot='ABCD'.indexOf(E.platform(s,t.dest));
      if(bypass&&s.level>=3 && n==='4')set(s,n,Number(slot!==0||t.mail===true));
      if(bypass&&s.level>=3 && n==='5')set(s,n,Number(slot===3&&!t.mail));
      if(n==='1')set(s,n,Number(slot>=2));
      if(n==='2'||n==='3')set(s,n,slot%2);
    }
    E.tick(s);
  }
}
for(let i=0;i<E.ENDLESS;i++){
  test('可满星通关 · '+E.levels[i][0],()=>{
    const s=E.create(i);
    operate(s,65);
    assert.equal(s.status,'won');
    assert.equal(s.delivered,s.serial);
    assert.equal(E.stars(s),3);
    assert.equal(s.best,s.serial);
    assert.ok(s.score>s.serial*100);
    const copy=structuredClone(s);
    assert.equal(E.toggle(s,1),false);
    assert.equal(E.send(s,0),false);
    run(s,1);
    assert.deepEqual(s,copy);
  });
}
test('路网连续，曲线端点与站点一致',()=>{
  for(const [key,e] of Object.entries(E.edges)){
    for(const [d,node] of [[0,e.a],[e.length,e.b]]){
      const {x,y}=E.locate(key,d);
      assert.deepEqual([x,y],E.nodes[node]);
    }
  }
  const s=E.create(3);
  assert.equal(E.route(s,'N').at(-1),'UA');
  E.toggle(s,1);E.toggle(s,3);
  assert.equal(E.route(s,'S').at(-1),'VD');
  E.toggle(s,4);E.toggle(s,5);
  assert.deepEqual(E.route(s,'N'),['N4','4U','UA']);
  assert.deepEqual(E.route(s,'S'),['S5','5V','VD']);
});
test('车头过岔后不改道，车尾连续跟随',()=>{
  const s=E.create();
  assert.equal(E.toggle(s,4),false);
  assert.ok(E.send(s,0));
  assert.equal(E.send(s,0),false);
  run(s,6.6);
  const t=s.trains[0];
  assert.equal(t.path.at(-1),'12');
  const before=E.position(t,77);
  E.toggle(s,1);
  E.tick(s);
  const after=E.position(t,77);
  assert.ok(Math.hypot(after.x-before.x,after.y-before.y)<2);
  run(s,6);
  assert.equal(s.delivered,1);
});
test('同刻发车会抢桥，急刹只扣一次',()=>{
  const s=E.create(2);
  E.send(s,0);E.send(s,1);
  run(s,2);assert.ok(E.warning(s));
  run(s,4);assert.equal(s.lives,2);
  assert.equal(s.trains.filter(t=>t.braked).length,1);
});
test('自动发车，红灯拦车，放行后安全通过',()=>{
  const s=E.create(2);
  E.toggle(s,'Q');
  run(s,3.9);assert.equal(s.trains.length,0);
  run(s,3.1);
  assert.equal(s.trains.length,2);
  assert.equal(s.trains[0].wait,'red');
  run(s,.75);E.toggle(s,'Q');run(s,3);
  assert.equal(s.lives,3);
  assert.equal(s.trains[0].path.at(-1),'M1');
});
test('超时、错站、三次失误失败，重开重置所有状态',()=>{
  const s=E.create();
  const initial=structuredClone(s);
  E.toggle(s,'Q');run(s,23.4);
  assert.equal(s.lives,2);
  assert.equal(s.missed,1);
  run(s,20);assert.equal(s.status,'lost');
  const retry=E.create(s.level,s.seed);
  assert.deepEqual(retry,initial);
  run(retry,40);
  assert.equal(retry.status,'lost');
  assert.equal(retry.delivered,1);
  assert.equal(retry.lives,0);
  assert.match(retry.events.at(-1).msg,/误入/);
});
test('长途班次可序列化并确定性续玩，连续送达补心并提速',()=>{
  const s=E.create(E.ENDLESS,534);
  s.lives=2;
  operate(s,20);
  const restored=JSON.parse(JSON.stringify(s));
  for(const state of [s,restored])operate(state,110,true);
  assert.equal(s.status,'running');
  assert.equal(s.lives,3);
  assert.ok(s.delivered>=25);
  assert.ok(s.speed>117);
  assert.deepEqual(restored,s);
});
test('车头刚到信号前仍可拦停，越过信号后不再受控',()=>{
  const s=E.create(0);
  E.send(s,0);run(s,2.82);
  const t=s.trains[0],x=E.position(t).x;
  assert.ok(x>320&&x<345);
  E.toggle(s,'Q');run(s,.2);
  assert.equal(t.wait,'red');
  assert.equal(E.position(t).x,x);
  E.toggle(s,'Q');run(s,.2);
  E.toggle(s,'Q');run(s,.2);
  assert.equal(t.path.at(-1),'QM');
  assert.equal(t.wait,'');
});
test('捷径绕过红灯，汇入时与主线列车自动错开',()=>{
  const s=E.create(3);
  E.send(s,1);
  run(s,.9);
  E.toggle(s,'4');E.toggle(s,'Q');E.send(s,0);
  let held=false;
  for(let i=0;i<600;i++){
    E.tick(s);
    if(s.trains.some(t=>t.wait==='queue'&&t.path.at(-1).endsWith('U')))held=true;
  }
  assert.ok(held);
  assert.equal(s.lives,2); // 南库的 D 车故意送往 A，只扣错站的一颗心。
  assert.equal(s.delivered,1);
  assert.equal(s.missed,1);
});
test('错站一次仍可两星收班',()=>{
  const s=E.create();
  E.toggle(s,2);
  E.send(s,0);
  run(s,12);
  assert.equal(s.missed,1);
  operate(s,40);
  assert.equal(s.status,'won');
  assert.equal(E.stars(s),2);
  assert.equal(s.delivered,3);
});

const T=E.travel;
test('长途换班站暂停时钟，可读档分岔，宽裕与加班的代价不同',()=>{
  const s=E.create(E.ENDLESS,701);
  operate(s,55);
  assert.equal(s.status,'station');
  assert.equal(s.tour.award,2);
  assert.equal(s.tour.bonus,500);
  assert.equal(s.tour.passes,3);
  assert.equal(s.tour.choices.length,2);
  assert.notEqual(s.tour.choices[0].key,s.tour.choices[1].key);
  const saved=JSON.parse(JSON.stringify(s));
  assert.equal(E.toggle(s,'1'),false);
  assert.equal(E.send(s,1),false);
  assert.equal(T.proceed(s,2),false);
  run(s,5);
  assert.deepEqual(s,saved);
  assert.ok(T.proceed(s,0));
  assert.ok(T.proceed(saved,1));
  assert.equal(T.proceed(saved,0),false);
  assert.equal(s.tour.number,2);
  assert.equal(s.tour.pace,'easy');
  assert.equal(saved.tour.pace,'rush');
  assert.ok(saved.tour.count>s.tour.count);
  assert.ok(saved.speed>s.speed);
  assert.equal(saved.score,s.score);
  for(const t of s.queues.flat())assert.ok(Math.abs(t.due-t.ready-(t.fast?14:22))<1e-6);
});

test('完成投送但未达成任务可继续，不给章和回退票',()=>{
  const s=E.create(E.ENDLESS,14);
  operate(s,55,false,false);
  assert.equal(s.status,'station');
  assert.equal(s.delivered,s.serial);
  assert.equal(s.tour.done,0);
  assert.equal(s.tour.award,0);
  assert.equal(s.tour.passes,2);
  assert.equal(s.tour.bonus,0);
  assert.ok(T.proceed(s,1));
});

test('八种线路、组合班和高车速均可正常调度，不依赖回退或额外生命',()=>{
  const lines=new Set(),extras=new Set();
  for(const seed of [1,78234]){
    const s=E.create(E.ENDLESS,seed);
    for(let leg=1;leg<=9;leg++){
      const v=s.tour;
      lines.add(v.key);
      if(leg>=4){
        assert.ok(T.extras[v.extra]);
        extras.add(v.extra);
        if(T.blocked(v))assert.equal(E.toggle(s,T.blocked(v)),false);
      }
      if(v.key==='garden'||v.extra==='garden'){
        assert.ok(v.order.every((d,i)=>d!==i));
        for(let i=0;i<4;i++)assert.equal(E.platform(s,E.destination(s,i)),E.letter(i));
      }
      operate(s,60);
      assert.equal(s.status,'station');
      assert.equal(v.faults,0);
      assert.equal(v.gold,leg);
      assert.equal(v.passes,T.TICKETS);
      assert.equal(s.missed,0);
      assert.equal(s.delivered,s.serial);
      assert.ok(v.choices.every(c=>c.key!==v.key));
      assert.ok(T.proceed(s,1));
    }
    assert.equal(s.speed,165);
    assert.ok(s.delivered>100);
  }
  assert.deepEqual(lines,new Set(T.keys));
  assert.deepEqual(extras,new Set(Object.keys(T.extras)));
});

test('今日三段按本地日期固定，只有一条路径，收班后不再发车',()=>{
  const day=T.dateSeed(new Date(2026,11,19,23,59));
  assert.equal(day,20261219);
  assert.notDeepEqual(T.dailyLines(day),T.dailyLines(day+1));
  const s=E.create(E.DAILY,day);
  assert.deepEqual(s,E.create(E.DAILY,day));
  const itinerary=T.dailyLines(day);
  for(let i=0;i<3;i++){
    assert.equal(s.tour.key,itinerary[i]);
    operate(s,55);
    if(i<2){
      assert.equal(s.status,'station');
      assert.equal(s.tour.choices.length,1);
      assert.equal(T.proceed(s,1),false);
      assert.ok(T.proceed(s,0));
    }
  }
  assert.equal(s.status,'won');
  assert.equal(s.tour.gold,3);
  assert.equal(E.stars(s),0);
  assert.equal(T.proceed(s,0),false);
  const copy=structuredClone(s);
  run(s,1);
  assert.deepEqual(s,copy);
});

// Isolate a timetable by injecting its selection at an otherwise empty stop.
function line(key,pace='normal',extra=''){
  const s=E.create(E.ENDLESS,73);
  s.queues=[[],[]];s.serial=0;
  s.status='station';
  s.tour.choices=[{key,pace,extra}];
  assert.ok(T.proceed(s,0));
  return s;
}
test('双星只有同组且间隔不超过两秒才算一次，邮车必须过木桥',()=>{
  const s=line('twin');
  assert.equal(T.award(s,{twin:1}),0);
  s.time=1.5;
  assert.equal(T.award(s,{twin:2}),0);
  s.time=2;
  assert.equal(T.award(s,{twin:1}),180);
  s.time=3.51;
  assert.equal(T.award(s,{twin:2}),0);
  assert.equal(s.tour.done,1);
  const p=line('post');
  assert.equal(T.award(p,{mail:true,path:['N4','4U','UA']}),0);
  assert.equal(T.award(p,{mail:true,path:['N4','4Q','QM','M1','12','2U','UA']}),90);
  assert.equal(p.tour.done,1);
});
test('发条道岔在车头过岔后翻转，不能影响已经进入的支线',()=>{
  const s=line('clock'),lane=s.queues.findIndex(q=>q[0].ready===0);
  E.send(s,lane);
  run(s,5.8);
  assert.equal(s.trains[0].path.at(-1),'12');
  assert.equal(s.switches[1],1);
  assert.ok(s.events.some(e=>e.type==='spring'));
  E.toggle(s,1);
  assert.equal(s.trains[0].path.at(-1),'12');
});
test('过渡船时拦车，信号红灯在重新通行后依然有效',()=>{
  const s=line('port');
  const gate=s.tour.lock;
  assert.equal(T.lock(s).closed,false);
  run(s,gate.from+4.4);
  assert.equal(T.lock(s).closed,true);
  const held=s.trains.find(t=>t.wait==='gate');
  assert.ok(held);
  const pos=E.position(held);
  E.toggle(s,held.lane?'W':'Q');
  run(s,gate.to-s.time+.1);
  assert.equal(T.lock(s),null);
  assert.equal(held.wait,'red');
  assert.deepEqual(E.position(held),pos);
  E.toggle(s,held.lane?'W':'Q');
  run(s,.2);
  assert.ok(E.position(held).x>pos.x);
});
test('货车多一节，普通间隔能通过的情况会触发长车预警',()=>{
  const s=E.create(2);
  E.send(s,0);
  run(s,1.1);
  E.send(s,1);
  assert.equal(E.warning(s),false);
  s.trains[0].freight=true;
  assert.equal(E.warning(s),true);
  run(s,5);
  assert.equal(s.lives,2);
  assert.equal(s.trains[0].hit,true);
  assert.equal(s.trains[1].braked,true);
});
test('回退能越过五秒前的错误外线选择，票数不会随快照复原',()=>{
  let s=E.create(E.ENDLESS,18);
  const frames=[];
  s.queues[0][0].dest=1;
  s.lives=1;
  E.remember(frames,s);
  E.toggle(s,4);E.send(s,0);
  assert.equal(E.alerts(s)['4'],'turn');
  for(let i=0;i<25&&s.status==='running';i++){
    run(s,.5);
    E.remember(frames,s);
  }
  assert.equal(s.status,'lost');
  assert.ok(s.time>9);
  s=E.rewind(frames,s);
  assert.ok(s.time<1.2);
  assert.equal(s.tour.passes,1);
  assert.equal(s.tour.used,1);
  run(s,2);
  s=E.rewind(frames,s);
  assert.equal(s.tour.passes,0);
  run(s,.1);
  assert.equal(E.canRewind(frames,s),false);
  assert.equal(E.rewind(frames,s),null);
  operate(s,55);
  assert.equal(s.status,'station');
  assert.equal(s.tour.award,1);
  assert.equal(s.tour.passes,1);
  assert.equal(s.tour.bonus,250);
});
test('旧长途存档保留在途列车和队列，在全部到站后接入选线',()=>{
  const s=E.create(E.ENDLESS,123);
  delete s.tour;
  E.send(s,0);run(s,.6);
  const before=structuredClone(s);
  T.migrate(s);
  assert.deepEqual(s.trains,before.trains);
  assert.deepEqual(s.queues,before.queues);
  assert.equal(s.time,before.time);
  assert.equal(s.speed,before.speed);
  assert.ok(s.tour.legacy);
  operate(s,60);
  assert.equal(s.status,'station');
  assert.equal(s.delivered,s.serial);
  assert.ok(T.proceed(s,0));
  assert.equal(s.tour.legacy,false);
});

test('信号提示从风险切换到让车、可放行，过灯后不能再误报保护',()=>{
  const s=E.create(2);
  E.send(s,0);E.send(s,1);
  assert.equal(E.traffic(s).state,'risk');
  E.toggle(s,'Q');E.toggle(s,'W');
  assert.equal(E.traffic(s).state,'both');
  run(s,3);
  E.toggle(s,'W');
  assert.deepEqual(E.traffic(s),{state:'hold',lane:0,caution:true});
  run(s,1.05);
  assert.equal(E.traffic(s).state,'clear');
  E.toggle(s,'Q');
  run(s,2.4);
  assert.equal(s.lives,3);
  const late=E.create(2);
  E.send(late,0);E.send(late,1);
  run(late,3);
  E.toggle(late,'Q');
  assert.equal(E.traffic(late).state,'late');
});

test('集章解锁的八个长途起点都能完成首班，起点选择不影响今日班表',()=>{
  for(const origin of T.keys){
    const s=E.create(E.ENDLESS,73,origin);
    assert.equal(s.tour.key,origin);
    operate(s,55);
    assert.equal(s.status,'station');
    assert.equal(s.tour.award,2);
  }
  assert.deepEqual(E.create(E.DAILY,20261219,'post'),E.create(E.DAILY,20261219,'clock'));
  assert.equal(E.create(E.ENDLESS,534,'missing').tour.key,'mill');
});

test('今日班表跨年、跨闰日连续两天没有重复线路，三天可见全部八站',()=>{
  for(const from of [new Date(2026,11,15),new Date(2028,1,26)]){
    const days=[];
    for(let i=0;i<38;i++){
      const lines=T.dailyLines(T.dateSeed(from));
      assert.equal(new Set(lines).size,3);
      if(days.length)assert.equal(new Set([...days.at(-1),...lines]).size,6);
      if(days.length>1)assert.deepEqual(new Set([...days.at(-2),...days.at(-1),...lines]),new Set(T.keys));
      days.push(lines);
      from.setDate(from.getDate()+1);
    }
  }
});

function twoTrains(){
  const s=line('clock');
  s.queues=[0,1].map(lane=>[{id:lane+1,lane,ready:0,due:19,dest:lane?2:0}]);
  s.serial=2;s.tour.count=2;
  return s;
}
test('发车接力需安全跟车且后车送对站，晚发仍可正常得分',()=>{
  for(const delay of [0,1.2,2.5]){
    const s=twoTrains();
    E.send(s,0);run(s,delay);
    assert.equal(E.opportunity(s,1),delay===1.2);
    E.send(s,1);run(s,14);
    assert.equal(s.status,'station');
    assert.equal(s.delivered,2);
    assert.equal(s.lives,delay===0?2:3);
    assert.equal(s.tour.relays,delay===1.2?1:0);
  }
  const wrong=twoTrains();
  wrong.queues[1][0].dest=3;
  E.send(wrong,0);run(wrong,1.2);E.send(wrong,1);run(wrong,14);
  assert.equal(wrong.missed,1);
  assert.equal(wrong.tour.relays,0);
});
test('信号放行也能获得接力，每次只奖励 80 分',()=>{
  const s=twoTrains();
  E.toggle(s,'W');E.send(s,0);E.send(s,1);run(s,3.55);
  assert.equal(E.traffic(s).state,'clear');
  assert.ok(E.opportunity(s,1,true));
  E.toggle(s,'W');
  run(s,4);
  assert.ok(s.trains[1].relay);
  const regular=structuredClone(s);
  delete regular.trains[1].relay;
  for(const state of [s,regular])run(state,6);
  assert.equal(s.tour.relays,1);
  assert.equal(s.score-regular.score,80);
});

test('等待余量扣除了行程，错过捷径或红灯停车都会减少余量',()=>{
  const s=E.create(E.ENDLESS);
  const job=s.queues[0][0];
  const shortcut=E.slack(s,job);
  E.toggle(s,'Q');
  E.send(s,0);
  run(s,1.4);
  const main=E.slack(s,s.trains[0]);
  assert.ok(main<shortcut-1);
  run(s,2);
  const held=E.slack(s,s.trains[0]);
  assert.equal(s.trains[0].wait,'red');
  run(s,1);
  assert.ok(Math.abs(E.slack(s,s.trains[0])-held+1)<.001);
  E.toggle(s,'Q');
  const arrival=job.due-E.slack(s,s.trains[0]);
  run(s,arrival-s.time+.04);
  const event=s.events.find(e=>e.type==='arrive'&&e.id===job.id);
  assert.ok(event&&Math.abs(event.time-arrival)<.02);
  const works=line('mine','rush','north');
  const candidate={lane:0,dest:0,due:20};
  const unavailable=E.slack(works,candidate);
  works.tour.extra='';
  assert.ok(E.slack(works,candidate)>unavailable);
});

// Minimal event targets, not a layout emulator. Execute the actual game
// scripts in document order without a server, WebSocket or browser.
function page(store){
  const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
  const read=name=>fs.readFileSync(path.join(__dirname,'../release/public/switchyard',name),'utf8');
  const html=read('index.html');
  const scripts=Array.from(html.matchAll(/<script defer src="([^"]+)"/g),m=>m[1]);
  assert.deepEqual(scripts.slice(0,2),['/chat.js','/solo.js']);
  assert.equal((html.match(/<script\b/g)||[]).length,scripts.length);
  const ids={},events={};
  let frame,playing,now=0;
  function element(id){
    return {
      id,dataset:{},style:{},children:[],classList:{toggle(){}},lastChild:{},
      close(){this.open=false},showModal(){this.open=true},setAttribute(){},focus(){},
      append(child){this.children.push(child);if(child.id)ids[child.id]=child},
      replaceChildren(){this.children=[]},addEventListener(){}
    };
  }
  for(const [,id] of html.matchAll(/id="([^"]+)"/g))ids[id]=element(id);
  for(const id of ['north','south'])ids[id].children=[{},{},{}];
  const listen=(name,fn)=>{events[name]=fn};
  const canvas={clientWidth:1000};
  const context=vm.createContext({
    devicePixelRatio:1,matchMedia:()=>({matches:false}),ResizeObserver:class{observe(){}},
    addEventListener:listen,performance:{now:()=>now},requestAnimationFrame:fn=>{frame=fn},
    localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
    ArcadeSolo:{active:value=>{playing=value}},
    document:{
      addEventListener:listen,createElement:()=>element(),getElementById:id=>ids[id],
      querySelector:key=>key==='canvas'?canvas:Object.values(ids).find(e=>e.open)
    }
  });
  context.window=context;
  for(const name of scripts.slice(2)){
    assert.match(name,/^[a-z]+\.js$/);
    vm.runInContext(read(name),context,{filename:name});
    if(name==='paint.js')context.YardArt.painter=()=>()=>{};
  }
  function key(key,typing=false){
    let caught=false;
    events.keydown({key,code:key===' '?'Space':'Key'+key,target:{closest:()=>typing},preventDefault:()=>{caught=true}});
    return caught;
  }
  return {ids,events,key,active:()=>playing,step:n=>{for(let i=0;i<n;i++)frame(now+=100)}};
}
test('页面事件接入单人活动状态，保护输入框和 B 键，失焦暂停，读档保留回退票',()=>{
  const store=new Map();
  const first=page(store);
  assert.equal(first.active(),false);
  assert.equal(first.ids.list.children.length,6);
  first.ids.endless.onclick();
  assert.equal(first.active(),true);
  assert.equal(first.key('B'),false);
  assert.equal(first.key('4',true),false);
  assert.equal(first.key('4'),true);
  first.ids.depot0.onclick();
  first.step(26);
  first.events['arcade-pause']();
  assert.equal(first.active(),false);
  const stop=first.ids.clock.textContent;
  first.step(30);
  assert.equal(first.ids.clock.textContent,stop);
  first.key(' ');
  assert.ok(first.active());
  first.events.blur();
  assert.equal(first.active(),false);
  const second=page(store);
  second.ids.endless.onclick();
  assert.equal(second.active(),false);
  assert.equal(second.ids.clock.textContent,stop);
  second.key('Z');
  assert.equal(second.ids.undo.textContent,'↶ 回退 ×1');
  second.ids.mission.onclick();
  assert.ok(second.ids.manifest.open);
  assert.equal(second.key(' '),false);
  second.ids.closeManifest.onclick();
  second.ids.back.onclick();
  second.ids.daily.onclick();
  assert.ok(second.active());
  second.events.pagehide();
  assert.equal(second.active(),false);
  assert.ok(store.has('switchyard:v1:save6')&&store.has('switchyard:v1:save7'));
  assert.ok([...store.keys()].every(k=>k.startsWith('switchyard:')));
});
test('换班中途关闭页面，恢复时保持两个选项，选路后才重启时钟',()=>{
  const s=E.create(E.ENDLESS,5);
  operate(s,60);
  const store=new Map([['switchyard:v1:save6',JSON.stringify(s)]]);
  const view=page(store);
  view.ids.endless.onclick();
  assert.equal(view.active(),false);
  assert.equal(view.ids.station.open,true);
  assert.equal(view.ids.offers.children.length,2);
  const stop=view.ids.clock.textContent;
  view.step(20);
  assert.equal(view.ids.clock.textContent,stop);
  view.ids.offers.children[1].onclick();
  assert.equal(view.active(),true);
  assert.equal(view.ids.station.open,false);
  const current=JSON.parse(store.get('switchyard:v1:save6'));
  assert.equal(current.tour.key,s.tour.choices[1].key);
  assert.equal(current.tour.number,2);
  assert.equal(current.score,s.score);
});

test('封桥绕行按车头跨越各自外线河心的时刻判定，错站不发成功提示',()=>{
  for(const key of ['4U','5V']){
    for(const timing of ['before','closed','after','wrong']){
      const s=line('port'),gate=s.tour.lock;
      const lane=Number(key==='5V'),entry=lane?'S5':'N4';
      s.time=timing==='before'?gate.from-.1:timing==='after'?gate.to:gate.from;
      const d=E.spans[key]-s.speed*E.DT*1.5;
      const t={id:1,ready:0,due:50,lane,dest:timing==='wrong'?1:lane*3,
        path:[entry,key],d,total:E.edges[entry].length+d};
      s.trains=[t];s.queues=[[],[]];s.serial=1;
      E.tick(s);
      assert.ok(!t.ferry);
      E.tick(s);
      assert.equal(!!t.ferry,timing==='closed');
      assert.equal(s.events.some(e=>e.type==='bypass'),timing==='closed');
      run(s,6);
      assert.equal(s.tour.done,Number(timing==='closed'));
    }
  }
});
