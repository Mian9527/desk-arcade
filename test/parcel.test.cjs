
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../release/public/parcel/engine.js');
test('怪物快递 · 断线暂停、原席恢复、过期接管与离房回收',t=>{
 const rooms=new (require('../release/parcel-room.cjs').ParcelRooms)();
 t.after(()=>rooms.close());
 t.mock.timers.enable({apis:['setTimeout']});
 const peer=()=>({readyState:1,protocol:'arcade.v2',send(data){const m=JSON.parse(data);if(m.ticket)this.key=m.ticket;if(m.type==='frame')this.last=m}});
 const a=peer(),b=peer(),c=peer(),d=peer();
 rooms.message(a,{op:'create',name:'甲'});
 const r=a.parcel,code=r.code;
 rooms.message(b,{op:'join',name:'乙',code});
 rooms.message(a,{op:'start'});
 const bind=(ws,key)=>rooms.message(ws,{op:'bind',code,ticket:key});
 b.readyState=3;rooms.logout(b);
 r.started-=1000;rooms.step(r);
 assert.equal(r.game.tick,0);
 assert.throws(()=>rooms.message(a,{op:'control',cmd:{op:'build',slot:7,type:0}}),/暂停/);
 assert.throws(()=>bind(c,'bad'),/失效/);
 t.mock.timers.tick(29999);bind(c,b.key);
 assert.equal(c.last.me,1);assert.ok(c.last.snap);assert.equal(r.game.players[1].bot,false);
 assert.throws(()=>bind(d,b.key),/失效/);
 bind(d,c.key);rooms.logout(c);assert.equal(r.clients[1],d);
 a.readyState=3;rooms.logout(a);t.mock.timers.tick(30000);
 assert.equal(d.last.host,true);assert.equal(r.game.players[0].bot,true);
 assert.throws(()=>bind(peer(),a.key),/失效/);
 rooms.message(d,{op:'leave'});assert.equal(rooms.rooms.size,0);
 const x=peer(),y=peer();
 rooms.message(x,{op:'create',name:'甲'});
 const room=x.parcel;
 rooms.message(y,{op:'join',code:room.code,name:'乙'});
 rooms.message(x,{op:'start'});
 x.readyState=3;rooms.logout(x);t.mock.timers.tick(1000);
 y.readyState=3;rooms.logout(y);t.mock.timers.tick(29000);
 assert.equal(room.clients.length,1);assert.ok(room.pausedAt!=null);
 t.mock.timers.tick(1000);assert.equal(rooms.rooms.size,0);
});
const pair=()=>P.make(9143891,0,['甲','乙']);
const advance=(g,n)=>{for(let i=0;i<n;i++)P.step(g);return g};
const post=(g,i,type,to)=>P.issue(g,i,{op:'post',type,to});
const act=(g,i,op,params)=>P.issue(g,i,{op,...params});
function quiet(){
 const g=pair();P.start(g);
 for(const w of g.plan)w.list=[];
 for(const p of g.players)p.towers.fill(null);
 return g;
}
function critter(g,kind,s,extra={}){
 const id=++g.serial;
 const m={id,from:-1,hp:150,max:150,s,kind,wave:1,speed:1,ice:0,slow:0,chill:0,...extra};
 g.players[0].enemies.push(m);return m;
}
test('怪物快递 · 三图坐标、驻地和路程归一化',()=>{
 assert.equal(P.maps.length,3);
 assert.equal(P.board(500),P.board(0));
 for(let i=0;i<3;i++){
  const b=P.board(i);assert.equal(b.slots.length,13);
  assert.equal(new Set(b.slots.map(s=>s.x+':'+s.z)).size,13);
  assert.ok(b.len>41&&b.len<70);
  for(let s=0;s<=b.len;s+=.1){
   const a=b.at(s);
   assert.ok(Math.abs(Math.hypot(a.dx,a.dz)-1)<.001);
   for(const k of b.slots)assert.ok(P.dist(k,a)>1.39,'map '+i+' spot '+k.x+' / '+k.z);
  }
  assert.ok(Math.abs(b.len/b.scale-46)<1e-7);
 }
});
test('怪物快递 · 所有塔都能升级两次、售出、再次建造，拒绝无效扣款',()=>{
 for(let type=0;type<P.towers.length;type++){
  const g=pair(),p=g.players[0];p.cash=1000;
  assert.equal(act(g,0,'build',{slot:3,type}),'');
  assert.ok(act(g,0,'build',{slot:3,type}));
  let cost=P.towers[type].cost;
  for(const lvl of [1,2]){
   cost+=P.statsFor(type,lvl).up;
   assert.equal(act(g,0,'upgrade',{slot:3}),'');
   assert.equal(p.cash,1000-cost);assert.equal(p.towers[3].lvl,lvl+1);
   assert.ok(P.statsFor(type,lvl).range<P.statsFor(type,lvl+1).range);
  }
  assert.ok(act(g,0,'upgrade',{slot:3}));
  assert.equal(act(g,0,'sell',{slot:3}),'');
  assert.equal(p.cash,1000-cost+Math.floor(cost*.75));
  assert.ok(act(g,0,'sell',{slot:3}));assert.equal(act(g,0,'build',{slot:3,type}),'');
 }
 const g=pair(),p=g.players[0];p.cash=0;
 const before=P.view(g);
 for(const slot of [0,-1,21,0.1,{},null,'1','__proto__'])assert.ok(act(g,0,'build',{slot,type:1}));
 for(const type of [-1,12,'0',{},.12,null])assert.ok(act(g,0,'build',{slot:3,type}));
 assert.ok(act(g,0,'upgrade',{slot:1}));assert.ok(P.issue(g,0,null));
 assert.deepEqual(P.view(g),before);
});
test('怪物快递 · 备战、寄件权限、冷却、截止时间、定时结算和收入封顶',()=>{
 const g=pair(),p=g.players[0];
 assert.ok(post(g,0,0,1));assert.ok(act(g,0,'freeze'));
 advance(g,P.PREP/P.DT);assert.equal(g.phase,'play');assert.equal(g.time,0);
 assert.ok(post(g,0,0,0));assert.ok(post(g,0,0,7));assert.ok(post(g,0,0,'1'));
 assert.ok(post(g,0,4,1));assert.ok(post(g,0,3,1));assert.ok(post(g,0,'1',1));
 assert.equal(post(g,0,0,1),'');assert.equal(p.cash,158);assert.equal(p.income,28);
 assert.ok(post(g,0,1,1));assert.equal(g.q.length,1);
 advance(g,32);assert.ok(post(g,0,0,1));assert.equal(post(g,0,1,1),'');
 const after=quiet(),q=after.players[0];
 post(after,0,1,1);advance(after,99);assert.equal(q.cash,134);
 P.step(after);assert.equal(q.cash,165);
 q.income=86;assert.equal(post(after,0,0,1),'');assert.equal(q.income,87);
 after.time=P.LAST;assert.ok(post(after,0,4,1));
});
test('怪物快递 · 拒收优先拦截价值最高的一单，退件无法再次拒收',()=>{
 const g=quiet();
 assert.equal(post(g,0,0,1),'');advance(g,33);
 assert.equal(post(g,0,1,1),'');assert.equal(P.incoming(g,1)[0].pack,1);
 const boxId=P.incoming(g,1)[0].id;
 assert.equal(act(g,1,'return',{boxId}),'');
 assert.ok(act(g,0,'return'));assert.ok(act(g,1,'return',{boxId}));
 assert.equal(g.players[1].cash,167);assert.equal(g.players[0].cash,92);
 assert.equal(g.players[1].returned,1);
 advance(g,55);
 assert.ok(g.players[0].enemies.find(m=>m.kind==='tank'&&m.from===1));
 advance(g,35);assert.equal(g.players[1].enemies.filter(m=>m.kind==='rush').length,5);
 assert.equal(P.incoming(g,0).length,0);
});
test('怪物快递 · 拒收按整单寄件价的一半收费，钱不够或重复操作不扣款',()=>{
 for(const [pack,fee] of [21,33,46,58,110].entries()){
  const g=quiet(),[sender,receiver]=g.players;
  g.wave=3;sender.cash=500;receiver.cash=fee-1;
  assert.equal(post(g,0,pack,1),'');
  const box=P.incoming(g,1)[0],cmd={boxId:box.id,fee:0,pack:0,cash:999};
  const before=structuredClone(P.view(g));
  assert.match(act(g,1,'return',cmd),/还差 1 金币/);
  assert.deepEqual(P.view(g),before);
  receiver.cash=fee;
  assert.equal(act(g,1,'return',cmd),'');
  assert.equal(receiver.cash,0);assert.equal(sender.cash,500-P.cargo[pack].cost);
  assert.equal(receiver.income,23);assert.equal(receiver.trade,0);assert.equal(receiver.sent,0);
  assert.equal(sender.income,23+P.cargo[pack].add);
  assert.equal(receiver.returned,1);
  assert.equal(box.at,g.time+2.6);assert.equal(box.to,0);assert.equal(box.back,true);
  assert.equal(g.events.at(-1).fee,fee);
  const after=structuredClone(P.view(g));
  assert.ok(act(g,1,'return',cmd));assert.ok(act(g,0,'return'));
  assert.deepEqual(P.view(g),after);
 }
});
test('怪物快递 · 刷出更贵的包裹时不按旧提示扣款，金额不足也不替换成便宜单',()=>{
 const g=P.make(22,1,['甲','乙','丙']);P.start(g);g.wave=3;
 const p=g.players[1];p.cash=100;g.players[2].cash=220;
 assert.equal(post(g,0,0,1),'');
 const a=P.incoming(g,1)[0];assert.equal(post(g,2,4,1),'');
 const b=P.incoming(g,1)[0];assert.notEqual(a.id,b.id);
 assert.ok(act(g,1,'return',{boxId:a.id}));
 assert.match(act(g,1,'return',{boxId:b.id}),/还差 10 金币/);
 assert.equal(p.cash,100);assert.equal(p.returned,0);
 assert.ok(!a.back&&!b.back);
 p.cash=115;
 assert.ok(act(g,1,'return',{boxId:a.id}));
 assert.equal(p.cash,115);assert.equal(act(g,1,'return',{boxId:b.id}),'');
 assert.ok(b.back&&!a.back);assert.equal(p.cash,5);
 assert.match(act(g,1,'return',{boxId:a.id}),/还差 16 金币/);
 p.cash=21;assert.equal(act(g,1,'return',{boxId:a.id}),'');
 assert.ok(a.back);assert.equal(p.cash,0);assert.equal(p.returned,2);
});
test('怪物快递 · 同局三个寄件人可连续拒收，旧请求不会退掉下一单',()=>{
 const g=P.make(203,1,['甲','乙','丙','丁']);P.start(g);g.wave=3;
 const p=g.players[0];p.cash=164;
 for(const [sender,pack] of [[1,1],[2,0],[3,4]]){
  g.players[sender].cash=250;assert.equal(post(g,sender,pack,0),'');
 }
 for(const [from,remaining] of [[3,54],[1,21],[2,0]]){
  const box=P.incoming(g,0)[0],id=box.id;
  assert.equal(box.from,from);assert.equal(act(g,0,'return',{boxId:id}),'');
  assert.equal(box.to,from);assert.ok(box.back);assert.equal(p.cash,remaining);
  assert.ok(act(g,0,'return',{boxId:id}));assert.equal(p.cash,remaining);
  assert.ok(act(g,from,'return'));assert.equal(P.incoming(g,from).length,0);
 }
 assert.equal(P.view(g).players[0].returned,3);
 assert.equal(g.events.filter(e=>e.type==='return').length,3);
 assert.equal(P.incoming(g,0).length,0);
});
test('怪物快递 · 机器人也能逐单半价拒收，钱不够时不扣款',()=>{
 const g=P.make(122,0,['寄件人'],2,2);P.start(g);g.roundTick=640;g.time=32;g.wave=3;
 const [p,bot]=g.players;p.cash=220;bot.cash=109;bot.ai.act=0;bot.ai.post=999;
 for(const w of g.plan)w.list=[];
 assert.equal(post(g,0,4,1),'');P.step(g);
 assert.equal(bot.returned,0);assert.equal(g.q[0].back,false);
 bot.cash=110;bot.ai.act=0;P.step(g);
 assert.equal(bot.cash,0);assert.equal(bot.returned,1);assert.equal(g.q[0].back,true);
 g.roundTick=1600;g.time=80;g.wave=6;p.cash=220;bot.cash=110;bot.ai.act=0;
 assert.equal(post(g,0,4,1),'');P.step(g);
 assert.equal(bot.cash,0);assert.equal(bot.returned,2);
});
test('怪物快递 · 急冻持续时间、伤害与首领减免',()=>{
 const g=quiet();assert.ok(act(g,0,'freeze'));
 const a=critter(g,'puff',2),b=critter(g,'boss',4);
 assert.equal(act(g,0,'freeze'),'');assert.ok(act(g,0,'freeze'));
 advance(g,36);assert.equal(a.hp,129);assert.equal(a.s,2);assert.ok(b.s>4);
 advance(g,20);assert.ok(a.s>2);assert.equal(g.players[0].freeze,24);
});
test('怪物快递 · 分裂、冲关、送货奖励及淘汰',()=>{
 const g=quiet(),[p,q]=g.players;
 critter(g,'split',5,{hp:0,from:1});
 P.step(g);assert.equal(p.kills,1);assert.equal(p.enemies.length,3);
 assert.ok(p.enemies.every(m=>m.kind==='mini'&&m.from===1));
 critter(g,'boss',g.tr.len,{from:1});P.step(g);
 assert.equal(p.hp,14);assert.equal(q.cash,230);assert.equal(q.damage,6);
 p.hp=1;critter(g,'boss',g.tr.len,{from:1});P.step(g);
 assert.equal(q.damage,7);assert.equal(q.cash,235);assert.equal(g.winner,1);
 assert.equal(g.phase,'end');assert.equal(g.reason,'survival');assert.ok(act(g,0,'build',{type:0,slot:1}));
 assert.equal(p.enemies.length,0);
});

test('怪物快递 · 速射弩、溅射炮、寒冰、闪电、鹰眼的攻击规则互不混用',()=>{
 for(const type of [0,1,2,3,4]){
  const g=quiet(),p=g.players[0];p.cash=999;
  act(g,0,'build',{slot:0,type});
  const a=critter(g,'puff',1.7),b=critter(g,'tank',2.49,{hp:800,max:800}),c=critter(g,'rush',3.12);
  P.step(g);
  assert.equal(g.events.filter(e=>e.type==='shot').length,1);
  if(type===0){assert.equal(c.hp,139);assert.equal(b.hp,800)}
  if(type===1){assert.equal(c.hp,118);assert.equal(b.hp,787);assert.ok(a.hp<150)}
  if(type===2){assert.equal(c.slow,.4);assert.ok(a.chill>1.6);assert.ok(b.chill>1.6)}
  if(type===3){assert.equal(g.events.at(-1).chain.length,3);assert.equal(b.hp,779)}
  if(type===4){assert.equal(b.hp,704);assert.equal(c.hp,150)}
 }
});
test('怪物快递 · 超时比生命、伤害、投入和消灭，完全相同时平手',()=>{
 const g=quiet();advance(g,P.LAST/P.DT);
 assert.equal(g.phase,'end');assert.equal(g.winner,-1);assert.equal(g.reason,'points');
 const [a,b]=g.players;
 for(const k of ['kills','trade','damage','hp']){
  a[k]+=1;assert.equal(P.rank(g)[0],a);
  b[k]+=2;assert.equal(P.rank(g)[0],b);
 }
 const before=P.view(g);advance(g,12);assert.deepEqual(P.view(g),before);
});
test('怪物快递 · 离席玩家交给机器人，视图不带未来波次明细和 AI 决策',()=>{
 const g=P.make(132,1,['人','乙','丙'],0,1);assert.equal(g.players.length,3);
 g.players[2].bot=true;advance(g,400);
 assert.ok(g.players[2].towers.filter(Boolean).length>1);
 const v=JSON.parse(JSON.stringify(P.view(g)));
 assert.ok(!v.tr&&!v.rnd&&!v.players[2].ai&&!v.plan[1].list);
 assert.deepEqual(v.plan.map(x=>x.name),g.plan.map(x=>x.name));
});
test('怪物快递 · 三个场景、三档难度和两种人数都能正常决胜，重放可复现',()=>{
 let mailed=0,finals=0,bosses=0;
 function simulate(map,n,level){
  const g=P.make(42726+map*11+n*91,map,[],n,level);let last=0;
  while(g.phase!=='end'&&g.tick<4000){
   P.step(g);
   for(const e of g.events)if(e.id>last){last=e.id;if(e.type==='post'&&e.pack===4)bosses++}
  }
  assert.equal(g.phase,'end');assert.ok(g.time<=P.LAST+49);assert.ok(g.wave>=2);
  for(const p of g.players){
   assert.ok(p.cash>=0&&p.income>=23&&p.income<=87&&p.hp>=0&&p.hp<=20);
   assert.ok(p.towers.every(t=>!t||t.lvl<=3));assert.ok(Number.isInteger(p.returned)&&p.returned>=0);
   mailed+=p.sent;
  }
  assert.ok(g.players.reduce((n,p)=>n+p.returned,0)<=g.players.reduce((n,p)=>n+p.sent,0));
  assert.ok(g.players.some(p=>p.rank===1));
  if(g.wave===P.WAVES)finals++;
  return P.view(g);
 }
 for(const n of [2,4])for(const map of [0,1,2])for(const level of [0,1,2])simulate(map,n,level);
 assert.deepEqual(simulate(0,2,1),simulate(0,2,1));
 assert.ok(finals>=5);assert.ok(mailed>75);assert.ok(bosses>0);
});
