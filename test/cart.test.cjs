'use strict';

const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../release/public/cart/engine.js');
const {CartRooms}=require('../release/cart-room.cjs');
const seats=Array.from({length:8},(_,i)=>'车手'+i);
function playground(map=0){
 const g=C.make(8812,map,seats);g.phase='play';g.tick=300;g.time=7;
 for(const c of g.cars){c.v=32;c.s=-15-c.id*9;c.x=0}
 Object.assign(g.cars[0],{s:23,x:0,trap:0});
 return g;
}
function run(g,n){for(let i=0;i<n;i++)C.step(g)}
function finish(g){
 for(let i=0;i<5000&&g.phase!=='end';i++)C.step(g);
 assert.equal(g.phase,'end');return g.cars.find(c=>c.rank===1);
}
test('three closed circuits, arc length, safe fork endpoints and distinct shortcuts',()=>{
 const lengths=new Set();
 for(let i=0;i<C.maps.length;i++){
  const tr=C.course(i);lengths.add(tr.L);
  assert.equal(tr.total,tr.L*2);assert.ok(tr.gates.length>=2);
  assert.deepEqual(tr.world(0),tr.world(tr.L));
  for(let s=0;s<tr.L;s+=.75){
   const p=tr.frame(s),n=tr.frame(s+.75);
   assert.ok(Math.abs(Math.hypot(p.tx,p.tz)-1)<1e-5);
   assert.ok(Math.hypot(n.x-p.x,n.z-p.z)<.76);
  }
  for(const t of tr.gates){
   assert.ok(t.ratio>1&&t.ratio<=1.34);
   for(const s of [t.start,t.end]){
    const a=tr.world(s,t.shift),b=tr.world(s,0,t.id);
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.01&&Math.abs(a.y-b.y)<.09);
   }
  }
  assert.ok(tr.props.some(p=>p.type==='gem'&&p.s>tr.L-100));
 }
 assert.equal(lengths.size,3);
});
test('countdown holds all cars, clients send controls only, no speed or ranking override',()=>{
 const g=C.make(22991),p=g.cars[0],s=p.s;
 C.input(g,0,{s:8173,v:Infinity,steer:7,rank:1,gear:'jet',use:'true',drift:1});
 assert.deepEqual(p.control,{steer:0,brake:false,drift:false,use:false,trap:false});
 run(g,90);assert.equal(p.s,s);assert.equal(p.v,0);assert.equal(g.phase,'play');
 C.input(g,0,{steer:1});run(g,20);assert.ok(p.v>0&&p.v<10&&p.x>-2.2);
});
test('drift requires direction and stores a bounded charge, release boosts once',()=>{
 const g=playground(),p=g.cars[0];p.s=166;p.x=-4;
 C.input(g,0,{drift:true});run(g,4);assert.equal(p.drift,0);
 C.input(g,0,{drift:true,steer:1});run(g,22);assert.ok(p.drift>=.32&&p.drift<=1);
 const before=p.v;C.input(g,0,{});C.step(g);
 assert.ok(p.boost>0&&p.v>before);assert.equal(p.stats.drifts,1);assert.equal(p.drift,0);
 run(g,4);assert.equal(p.stats.drifts,1);
});
test('the gate accepts the inside line on both laps, rejoins without jumping to another lap',()=>{
 for(let i=0;i<3;i++)for(const gate of C.course(i).gates)for(let lap=0;lap<2;lap++){
  const g=playground(i),p=g.cars[0],a=g.tr.L*lap;
  p.s=a+gate.start-.2;p.x=gate.shift;C.step(g);
  assert.equal(p.route,gate.id);assert.ok(Math.abs(p.x)<.2);
  assert.equal(p.stats.cuts,1);
  p.s=a+gate.end-.2;C.step(g);assert.equal(p.route,-1);
  assert.ok(Math.abs(p.x-gate.shift)<.25);assert.ok(p.s<a+gate.end+2);
  const q=g.cars[1];q.s=a+gate.start-.2;q.x=-gate.shift;
  C.step(g);assert.equal(q.route,-1);
 }
});
test('pickup consumes one crystal, inventory and item use are authoritative',()=>{
 const g=playground(),p=g.cars[0],a=g.tr.props.find(a=>a.type==='gem'&&a.x===0);
 p.s=a.s-.2;C.step(g);assert.ok(C.items[p.gear]);assert.ok(g.spent[a.id]>g.time);
 const q=g.cars[1];q.x=a.x;q.s=a.s-.2;C.step(g);assert.equal(q.gear,'');
 p.gear='jet';C.input(g,0,{use:true});C.input(g,0,{steer:-1});C.step(g);
 assert.equal(p.gear,'');assert.ok(p.boost>2&&p.v>40);
});
test('TNT arming, ownership, charge cooldown, hit credit and one-shot shield',()=>{
 for(const shield of [0,4]){
  const g=playground(),p=g.cars[0],q=g.cars[1];
  q.s=p.s-13;q.shield=shield;C.input(g,0,{trap:true});C.step(g);
  assert.equal(g.mines.length,1);assert.equal(p.trap,9);assert.equal(q.spin,0);
  C.input(g,0,{trap:true});run(g,13);
  assert.equal(g.mines.length,0);assert.equal(p.stats.hits,shield?0:1);assert.equal(p.spin,0);
  assert.equal(q.shield,0);assert.ok(q.armor>0&&p.trap>8);assert.equal(q.spin>0,!shield);
 }
});
test('warning allows a shield counter, unprotected target spins, no target gives boost',()=>{
 for(const counter of [false,true]){
  const g=playground(),p=g.cars[0],q=g.cars[1];
  p.gear='bolt';q.s=p.s+20;C.input(g,0,{use:true});C.step(g);
  assert.ok(q.alert>1&&q.spin===0);run(g,26);
  if(counter){q.gear='shield';C.input(g,1,{use:true})}
  run(g,15);assert.equal(q.alert,0);assert.equal(q.spin>0,!counter);assert.equal(p.stats.hits,counter?0:1);
 }
 const g=playground(),p=g.cars[0];p.gear='bolt';C.input(g,0,{use:true});C.step(g);assert.ok(p.boost>0);
});
test('pulse only affects nearby opponents on the same route and ground',()=>{
 const g=playground(),[p,q,r,s]=g.cars;
 p.gear='pulse';q.s=p.s+7;r.s=p.s+11;r.air=.8;s.s=p.s+21;
 C.input(g,0,{use:true});C.step(g);
 assert.ok(q.spin>0&&p.boost>0);assert.equal(r.spin,0);assert.equal(s.spin,0);
});
test('jump clears hazards and a landing can take damage after the grace period',()=>{
 const g=playground(),p=g.cars[0],ramp=g.tr.props.find(a=>a.type==='ramp'),rock=g.tr.props.find(a=>a.type==='rock');
 p.s=ramp.s-.52;p.x=ramp.x;C.step(g);assert.ok(p.air>0);
 p.s=rock.s-.1;p.x=rock.x;C.step(g);assert.equal(p.spin,0);
 p.air=0;p.s=rock.s-.1;C.step(g);assert.ok(p.spin>0);assert.ok(g.spent[rock.id]>g.time);
});
test('two drivers can swap rank on the last tick, after finish the race is frozen',()=>{
 const g=playground(),[p,q]=g.cars;
 p.s=g.tr.total-.92;p.x=-3;p.v=30;
 q.s=g.tr.total-1.05;q.x=3;q.v=44;q.boost=1;
 C.step(g);assert.equal(q.rank,1);assert.equal(p.rank,2);assert.ok(q.finish<p.finish);
 run(g,361);assert.equal(g.phase,'end');const snapshot=JSON.stringify(C.view(g));
 run(g,30);assert.equal(JSON.stringify(C.view(g)),snapshot);
});
test('stable seeded AI runs and a complete field in every map and difficulty',()=>{
 for(let i=0;i<3;i++)for(let n=0;n<3;n++){
  const g=C.make(982127+i,i,[],n),winner=finish(g);
  assert.ok(winner.finish>41&&winner.finish<105);assert.equal(winner.s,g.tr.total);
  assert.deepEqual(g.cars.map(a=>a.rank).sort(),[1,2,3,4,5,6,7,8]);
  for(const a of g.cars){assert.ok(Number.isFinite(a.x+a.v+a.s+a.finish));assert.ok(Math.abs(a.x)<C.WIDTH)}
  if(i===n)assert.equal(finish(C.make(982127+i,i,[],n)).finish,winner.finish);
 }
});
test('room state, takeover, replay and teardown work past the finish line',()=>{
 const rooms=new CartRooms(),mock=()=>({readyState:1,bufferedAmount:0,send(s){this.last=JSON.parse(s)}});
 const a=mock(),b=mock(),c=mock();
 try{
  rooms.message(a,{op:'state',active:true});assert.ok(rooms.rooms.get(a).solo);
  rooms.message(a,{op:'create',name:'带头',map:77});
  const code=a.last.code;assert.equal(a.last.map,0);assert.equal(rooms.rooms.size,1);
  for(const [name,ws] of [['同伴',b],['队友',c]])rooms.message(ws,{op:'join',name,code});
  rooms.message(b,{op:'start'});assert.ok(!a.cart.game);
  rooms.message(a,{op:'start'});const room=a.cart;
  rooms.message(a,{op:'leave'});assert.equal(b.last.host,true);assert.ok(room.game.cars[0].bot);
  room.started=performance.now()-200000;
  for(let i=0;i<850&&room.game.phase!=='end';i++)rooms.step(room);
  assert.equal(room.timer,null);assert.equal(c.last.view.phase,'end');assert.deepEqual(b.last.view,c.last.view);
  rooms.message(b,{op:'again'});assert.equal(b.last.type,'lobby');assert.equal(b.last.me,0);
  rooms.message(b,{op:'map',map:2});rooms.message(b,{op:'start'});
  assert.equal(c.last.turn,2);assert.equal(c.last.view.map,2);assert.equal(c.last.me,1);
  rooms.message(b,{op:'leave'});rooms.message(c,{op:'leave'});assert.equal(rooms.rooms.size,0);
 }finally{rooms.close()}
});

test('lining up behind an opponent boosts speed in the final 260 metres',()=>{
 function trial(x,distance){
  const g=playground(),[a,b]=g.cars;
  a.s=g.tr.total-distance;a.x=0;a.gear='shield';
  b.s=a.s+46;b.x=x;b.gear='shield';run(g,14);return a;
 }
 const far=trial(0,390),close=trial(0,239),miss=trial(5,239);
 assert.equal(far.draft,0);assert.equal(miss.draft,0);assert.equal(close.draft,1);
 assert.ok(close.v>miss.v+3);
});
test('race grids are randomized with unique slots, and AI cannot reassign user cars',()=>{
 const ranks=new Set();
 for(let k=1;k<=18;k++){
  const g=C.make(454179*k,1,['甲','乙']);
  ranks.add(g.cars[0].rank);
  assert.equal(new Set(g.cars.map(a=>a.s+','+a.x)).size,C.GRID);
  assert.deepEqual(g.cars.filter(c=>!c.bot).map(c=>c.name),['甲','乙']);
  C.input(g,2,{steer:1});assert.equal(g.cars[2].control.steer,0);
 }
 assert.ok(ranks.size>2);
});

test('cart reserves disconnected seats, freezes inputs and expires after 30 seconds',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const rooms=new CartRooms(),peer=()=>({readyState:1,send(s){this.last=JSON.parse(s)}});
 t.after(()=>rooms.close());
 const a=peer(),b=peer(),back=peer(),other=peer();
 rooms.message(a,{op:'create',name:'甲'});
 const {code}=a.last;
 rooms.message(b,{op:'join',code,name:'乙'});
 const ticket=b.last.ticket,hostTicket=a.last.ticket;
 assert.ok(ticket&&ticket!==a.last.ticket);
 rooms.message(a,{op:'start'});
 const r=a.cart;
 rooms.message(a,{op:'control',cmd:{steer:1,trap:true}});
 rooms.logout(b);
 r.started-=1000;rooms.step(r);
 assert.equal(r.game.tick,0);
 rooms.message(a,{op:'control',cmd:{steer:1}});
 assert.deepEqual(r.game.cars[0].control,{steer:0});
 assert.throws(()=>rooms.message(other,{op:'resume',code,ticket:'wrong'}));
 assert.throws(()=>rooms.message(other,{op:'join',code,name:'乙'}));
 t.mock.timers.tick(29999);
 rooms.message(back,{op:'resume',code,ticket});
 assert.equal(back.last.me,1);assert.equal(back.last.view.cars[1].bot,false);
 assert.throws(()=>rooms.message(other,{op:'resume',code,ticket}));
 rooms.step(r);assert.ok(r.game.tick>0);
 rooms.logout(a);rooms.logout(back);
 t.mock.timers.tick(30000);
 assert.equal(rooms.rooms.size,0);
 assert.throws(()=>rooms.message(other,{op:'resume',code,ticket:hostTicket}));
});

test('cart refresh before close invalidates old host and migrates only on timeout',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const rooms=new CartRooms(),peer=()=>({readyState:1,send(s){this.last=JSON.parse(s)}});
 t.after(()=>rooms.close());
 const a=peer(),b=peer(),back=peer();
 rooms.message(a,{op:'create',name:'甲'});
 const {code,ticket}=a.last;
 rooms.message(b,{op:'join',code,name:'乙'});
 rooms.message(a,{op:'start'});
 rooms.message(a,{op:'control',cmd:{steer:1}});
 rooms.message(back,{op:'resume',code,ticket});
 rooms.logout(a);
 rooms.message(a,{op:'control',cmd:{steer:1}});
 assert.equal(back.cart.game.cars[0].control.steer,0);
 assert.equal(back.last.host,true);
 rooms.logout(back);
 t.mock.timers.tick(29999);assert.equal(b.last.paused,true);
 t.mock.timers.tick(1);assert.equal(b.last.host,true);
 assert.equal(b.last.view.cars[0].bot,true);
 rooms.message(b,{op:'leave'});assert.equal(rooms.rooms.size,0);
});
