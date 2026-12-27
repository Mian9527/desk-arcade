'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test');
const O=require('../release/public/office/logic.js');
const {OfficeRooms}=require('../release/office-room.cjs');
const steps=(g,n)=>{for(let i=0;i<n;i++)O.step(g)};
const actor=(g,i=0)=>g.actors[g.seats[i]];
const point=([x,y])=>({x,y});
const walk=(g,i,p)=>O.input(g,i,{type:'walk',x:p[0],y:p[1]});
test('office has clear paths between every desk and post in either direction',()=>{
 for(const p of [...O.seats,...O.posts])for(const q of [...O.seats,...O.posts]){
  let from=point(p);
  assert.ok(O.clear(from.x,from.y));
  for(const to of O.path(from,point(q))){
   assert.ok(O.line(from,to));assert.ok(O.clear(to.x,to.y));from=to;
  }
  assert.ok(O.dist(from,point(q))<.01);
 }
 const g=O.make(1234,['chief','staff','staff','staff']);g.events=[];
 for(const q of O.posts){
  walk(g,0,q);steps(g,210);assert.ok(O.dist(g.actors[0],point(q))<.03);
 }
});
test('office can play either side and 3 distinct tasks always finish for a successful route',()=>{
 for(let seed=1;seed<=16;seed++){
  const g=O.make(3233*seed,['chief','staff','staff','staff']),a=actor(g,1);
  assert.equal(g.total,3);assert.equal(g.actors.length,25);assert.equal(new Set(a.task).size,3);
  assert.equal(a.task[0]%2,a.task[2]%2);assert.notEqual(a.task[0]%2,a.task[1]%2);
  for(let n=0;n<3;n++){
   walk(g,1,O.posts[a.task[n]]);
   for(let i=0;i<410&&a.done===n;i++)O.step(g);
   assert.equal(a.done,n+1,'seed '+seed+' task '+n);
  }
  assert.equal(g.winner,'staff');assert.equal(g.first,a.id);assert.equal(g.round,'end');
  const time=g.t;O.step(g);assert.equal(time,g.t);
 }
});
test('a desk blocks the supervisor, reading hides suspicion, movement cancels the pose',()=>{
 const g=O.make(17),a=actor(g),boss=g.actors[0];
 Object.assign(boss,{x:9.35,y:2.95,dir:0,wait:90});
 Object.assign(a,{x:9.35,y:6.85});assert.ok(!O.sees(g,a));
 a.x=boss.x=15;assert.ok(O.sees(g,a));steps(g,42);
 assert.ok(a.heat>31);O.input(g,0,{type:'use'});steps(g,6);assert.equal(a.heat,0);
 assert.ok(a.acting>2);assert.ok(a.cd>7);
 O.input(g,0,{type:'axis',x:1,y:0});steps(g,2);assert.equal(a.acting,0);
 assert.ok(a.x>15);O.input(g,0,{type:'use'});assert.equal(a.acting,0);
 steps(g,5);O.input(g,0,{type:'axis',x:0,y:0});steps(g,155);assert.equal(g.winner,'chief');
});
test('wrong check locks only the inspector, a correct check cannot be counted twice',()=>{
 const g=O.make(76,['chief']),b=actor(g),ok=g.actors.find(a=>a.sneak),normal=g.actors.find(a=>a.id&&!a.sneak);
 const check=a=>{Object.assign(a,{x:15,y:9,wait:1});O.input(g,0,{type:'use',id:a.id})};
 check(normal);assert.equal(b.cd,3);assert.equal(g.left,90);assert.equal(g.missed,1);assert.ok(normal.checked);
 check(ok);assert.equal(g.caught,0);steps(g,89);check(ok);assert.equal(g.caught,0);steps(g,1);check(ok);assert.equal(g.caught,1);assert.ok(ok.stopped);
 steps(g,34);check(ok);assert.equal(g.caught,1);
 for(const a of g.actors.filter(a=>a.sneak&&!a.stopped)){check(a);steps(g,35)}
 assert.equal(g.winner,'chief');assert.equal(g.caught,3);
});
test('private routes, interrupted pursuit and blackout visibility',()=>{
 const g=O.make(108,['chief','staff']),a=actor(g,1);
 Object.assign(a,{x:4,y:3,work:.8});const view=O.view(g,0);
 assert.equal(view.goal,-1);assert.equal(view.people[a.id].clue,'fish');
 assert.ok(!view.people.some(v=>v.secret||v.sneak||v.seat!=null||v.task));
 O.input(g,0,{type:'use',id:a.id});assert.ok(O.view(g,1).pursued);
 O.input(g,1,{type:'use'});assert.equal(actor(g).watch,-1);assert.equal(O.view(g,0).people[a.id].clue,'');
 g.special='dark';g.ends=15;const p=O.view(g,0).people[a.id];
 assert.ok(p.out);assert.ok(!('x' in p));assert.ok(!('clue' in p));
 steps(g,61);O.input(g,0,{type:'use',id:a.id});assert.equal(actor(g).watch,-1);
});
test('90 seconds, 3 events and deterministic solo opponents',()=>{
 const g=O.make(91,['chief','staff','staff','staff']),events=new Set();
 for(let i=0;i<2700;i++){O.step(g);if(g.special)events.add(g.special)}
 assert.deepEqual([...events].sort(),['dark','freeze','meeting']);assert.equal(g.winner,'chief');assert.equal(g.left,0);
 for(let seed=1;seed<=10;seed++){
  const run=O.make(1617*seed,['chief']);steps(run,2700);
  assert.equal(run.winner,'staff');assert.ok(run.t>25&&run.t<90);
  for(const a of run.actors)assert.ok(Number.isFinite(a.x)&&Number.isFinite(a.y)&&O.clear(a.x,a.y));
 }
});
test('room host migration, rematch rotation, AI takeover and teardown',t=>{
 const s=new OfficeRooms();t.after(()=>s.close());
 const peer=()=>({readyState:1,send(x){this.last=JSON.parse(x)}});
 const a=peer(),b=peer(),c=peer();s.message(a,{op:'create',name:'甲'});
 const code=a.last.code;
 s.message(b,{op:'join',name:'乙',code});s.message(c,{op:'join',name:'丙',code});
 const r=s.rooms.get(code);
 s.message(b,{op:'start'});assert.equal(r.game,null);
 s.message(a,{op:'start'});assert.equal(actor(r.game).id,0);
 s.message(a,{op:'leave'});assert.equal(r.game.actors[0].seat,-1);assert.equal(r.clients[0],b);
 r.started-=91000;for(let i=0;i<460;i++)s.step(r);
 assert.equal(b.last.view.round,'end');assert.equal(r.timer,null);assert.equal(b.last.host,true);
 s.message(b,{op:'again'});assert.equal(r.game,null);assert.equal(r.chief,c);
 s.message(b,{op:'start'});assert.equal(actor(r.game,1).id,0);assert.equal(b.last.turn,2);
 s.message(b,{op:'leave'});assert.equal(actor(r.game,0).seat,-1);s.message(c,{op:'leave'});assert.equal(s.rooms.size,0);
});

test('office sweep is limited to the supervisor, marks recent evidence but never an idle employee or someone behind a partition',()=>{
 const g=O.make(544,['chief','staff','staff','staff']),b=actor(g),a=actor(g,1),other=actor(g,2),behind=actor(g,3);
 Object.assign(b,{x:9.35,y:2.95,dir:Math.PI});Object.assign(a,{x:12,y:2.95,trail:4});
 Object.assign(other,{x:7,y:2.95});Object.assign(behind,{x:9.35,y:6.85,trail:4});
 g.events=[];
 O.input(g,1,{type:'scan'});assert.equal(g.scanCd,0);
 O.input(g,0,{type:'scan'});assert.equal(g.scanCd,12);
 steps(g,8);const v=O.view(g,0);assert.equal(v.people[a.id].clue,'fish');assert.equal(v.people[other.id].clue,'');
 assert.equal(v.people[behind.id].clue,'');assert.equal(behind.mark,0);assert.ok(!O.view(g,2).people[a.id].clue);
 const left=g.scanCd;O.input(g,0,{type:'scan'});assert.equal(g.scanCd,left);
 steps(g,352);assert.equal(g.scanCd,0);assert.equal(g.scanLeft,0);assert.equal(O.view(g,0).people[a.id].clue,'');
});
test('an observed task cannot be canceled by a last-second disguise, cover restores it',()=>{
 const g=O.make(54,['chief','staff']),p=actor(g,1),b=actor(g);
 const [x,y]=O.posts[p.task[0]],dir=x<15?1:-1;
 Object.assign(p,{x,y});Object.assign(b,{x:x+dir*4,y,dir:-dir*Math.PI/2});
 steps(g,36);assert.ok(p.work>.40);assert.equal(O.view(g,0).people[p.id].clue,'fish');
 assert.ok(O.view(g,1).exposed);O.input(g,0,{type:'use',id:p.id});
 O.input(g,1,{type:'use'});assert.equal(p.acting,0);assert.equal(b.watch,p.id);assert.equal(p.cd,0);
 Object.assign(p,{x:9.35,y:6.85});Object.assign(b,{x:9.35,y:2.95,dir:0});
 assert.ok(!O.view(g,1).exposed);O.input(g,1,{type:'use'});assert.ok(p.acting>0);assert.equal(p.work,0);
 assert.equal(p.cd,9);assert.equal(b.watch,-1);assert.equal(O.view(g,0).people[p.id].clue,'');
});
test('Space pursues known evidence before a nearby worker, including among overlapping employees',()=>{
 const g=O.make(2425,['chief','staff']),b=actor(g),p=actor(g,1),innocent=g.actors.find(a=>a.id&&!a.sneak);
 Object.assign(innocent,{x:b.x+.08,y:b.y+.1,wait:90});
 Object.assign(p,{x:b.x+4,y:b.y,sus:2.75});
 O.input(g,0,{type:'use'});assert.equal(b.watch,p.id);assert.equal(g.missed,0);
 steps(g,23);assert.ok(p.stopped);assert.equal(g.caught,1);assert.ok(!innocent.checked);
 assert.equal(O.view(g,0).people[p.id].clue,'');
});
test('a blackout cancels an out-of-range pursuit with no identifying clues or coordinates',()=>{
 const g=O.make(998,['chief','staff']),p=actor(g,1),b=actor(g);
 Object.assign(p,{x:3.62,y:8,sus:2.75,trail:5});
 O.input(g,0,{type:'use'});assert.equal(b.watch,p.id);g.special='dark';g.ends=7;
 O.input(g,0,{type:'scan'});steps(g,2);assert.equal(b.watch,-1);
 const v=O.view(g,0).people[p.id];assert.ok(v.out);assert.ok(!('x' in v||'y' in v||'clue' in v));
 O.input(g,0,{type:'use',id:p.id});assert.equal(b.watch,-1);
});
test('all room sizes have distinct outfits, staggered routes, valid task counts and legal wins',()=>{
 for(let n=1;n<=7;n++){
  const g=O.make(4192*n,['chief',...Array(n).fill('staff')]),p=actor(g,1);
  const jobs=n>=5?4:3;
  assert.equal(g.tasks,jobs);assert.equal(O.view(g,1).tasks,jobs);assert.equal(O.view(g,0).tasks,jobs);
  const people=O.view(g,0).people.slice(1);
  assert.equal(new Set(people.map(a=>a.skin+'-'+Math.floor((a.id-1)/5))).size,24);
  for(const a of g.actors.filter(a=>a.sneak)){
   assert.equal(a.task.length,jobs);assert.equal(new Set(a.task).size,jobs);
   for(let i=1;i<jobs;i++)assert.notEqual(a.task[i-1]%2,a.task[i]%2);
  }
  for(let i=0;i<jobs;i++){
   assert.equal(g.round,'play');walk(g,1,O.posts[p.task[i]]);
   for(let j=0;j<430&&p.done===i;j++)O.step(g);
   assert.equal(p.done,i+1);
  }
  assert.equal(g.winner,'staff');assert.equal(g.first,p.id);
 }
});
test('a final direct check in a room broadcasts the result before the next timer tick and allows a rematch',t=>{
 const service=new OfficeRooms();t.after(()=>service.close());
 const user=()=>({readyState:1,events:[],send(s){this.events.push(JSON.parse(s))}});
 const a=user(),b=user();service.message(a,{op:'create',name:'leader'});const room=a.office;
 service.message(b,{op:'join',code:room.code,name:'player'});service.message(a,{op:'start'});
 const g=room.game,chief=actor(g);let ends=0;
 service.onActivity=()=>{if(room.game?.phase==='end')ends++};
 for(const p of g.actors.filter(v=>v.sneak)){
  Object.assign(p,{x:chief.x+.55,y:chief.y});chief.cd=0;
  service.message(a,{op:'control',cmd:{type:'use',id:p.id}});
 }
 assert.equal(g.winner,'chief');assert.equal(room.timer,null);assert.equal(g.phase,'end');
 for(const u of [a,b])assert.equal(u.events.at(-1).view.round,'end');
 service.step(room);assert.equal(ends,1);
 service.message(a,{op:'again'});assert.equal(a.events.at(-1).type,'lobby');
 service.message(a,{op:'start'});assert.equal(room.turn,2);assert.equal(b.events.at(-1).view.id,0);
});
test('office reserves a disconnected seat, freezes inputs and rejects stale tickets',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const s=new OfficeRooms();t.after(()=>s.close());
 const peer=()=>({readyState:1,send(x){this.last=JSON.parse(x)},close(){this.readyState=3}});
 const a=peer(),b=peer(),c=peer(),d=peer();
 s.message(a,{op:'create',name:'A'});const r=a.office,{code}=r;
 s.message(b,{op:'join',name:'B',code});const {ticket}=b.last;
 assert.ok(ticket&&ticket!==a.last.ticket);
 s.message(a,{op:'start'});const id=b.last.view.id;
 s.message(a,{op:'control',cmd:{type:'axis',x:1,y:0}});
 s.logout(b);r.started-=1000;s.step(r);
 assert.equal(r.game.tick,0);assert.equal(actor(r.game).moveX,0);
 s.message(a,{op:'control',cmd:{type:'scan'}});assert.equal(r.game.scanCd,0);
 assert.throws(()=>s.message(c,{op:'join',code,name:'B'}));
 assert.throws(()=>s.message(c,{op:'resume',code,ticket:'bad'}));
 t.mock.timers.tick(29999);
 s.message(c,{op:'resume',code,ticket});assert.equal(c.last.view.id,id);
 assert.throws(()=>s.message(d,{op:'resume',code,ticket}));
 s.step(r);assert.ok(r.game.tick>0);
 s.message(d,{op:'resume',code,ticket:c.ticket});assert.equal(c.office,null);assert.equal(c.readyState,3);
 const expired=d.ticket;s.logout(d);t.mock.timers.tick(30000);
 assert.throws(()=>s.message(peer(),{op:'resume',code,ticket:expired}));
 assert.equal(actor(r.game,1).seat,-1);
 s.message(a,{op:'leave'});assert.equal(s.rooms.size,0);
});
