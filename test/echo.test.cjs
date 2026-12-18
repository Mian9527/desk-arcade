
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('../release/public/echo/engine.js');
function step(g,n=1){for(let i=0;i<n;i++)E.step(g)}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} ≠ ${b}`);
const set=(a,x,z,hp=100)=>Object.assign(a,{x,z,hp});
function run(map=0,n=2){
 const g=E.make(918,map,['昼','夜','夏','冬'].slice(0,n),n,1);
 step(g,E.PREP);
 for(const p of g.players)E.input(g,p.id,{manual:true,angle:p.id%2?0:Math.PI,x:0,z:0});
 return g;
}
test('six ten-second tapes share a fixed clock and one immutable result',()=>{
 const g=E.make(5,1,['A','B','C','D']);
 assert.equal(E.HZ,30);assert.equal(E.LENGTH/E.HZ,10);assert.equal(g.phase,'prep');
 for(let n=0;n<6;n++){
  step(g,n?E.GAP:E.PREP);assert.equal(g.phase,'play');assert.equal(g.frame,0);
  assert.equal(g.bodies.length,4*(1+n));assert.equal(new Set(g.bodies.map(a=>a.id)).size,g.bodies.length);
  assert.ok(g.players.every(p=>!p.used&&p.delta===0&&!p.dead&&p.actor.hp===100));
  step(g,E.LENGTH-1);assert.equal(g.phase,'play');step(g);
  for(const p of g.players){assert.equal(p.tapes.length,n+1);assert.equal(p.tapes[n].length,300)}
  if(n<5){
   assert.equal(g.phase,'rewind');assert.equal(g.loop,n+2);
   const s=E.view(g);assert.equal(s.trails.length,4);assert.equal(s.trails[0].length,60);
  }
 }
 assert.equal(g.phase,'end');assert.equal(g.tick,2370);
 const s=E.view(g);E.input(g,0,{x:1,z:-1,gun:0});step(g,300);assert.deepEqual(E.view(g),s);
});
test('a replay repeats aim, weapons, shots, dashes and rewind even when targets change',()=>{
 const g=run();const p=g.players[0];
 for(let i=0;i<300;i++){
  E.input(g,0,{x:i<41?1:0,z:i<24?-1:0,gun:Math.floor(i/100),manual:true,angle:Math.PI*.43+i*.003,dash:i===4,back:i===89});
  E.step(g);
 }
 const tape=p.tapes[0];
 assert.ok(tape.some(s=>s.warp));assert.ok(tape.some(s=>s.dash));assert.ok(tape.filter(s=>s.shot).length>13);
 step(g,E.GAP);
 const clone=g.bodies.find(a=>a.id===4);
 set(g.players[1].actor,8.71,-4.9);
 E.input(g,1,{x:0,z:0,manual:true,angle:-Math.PI*.5});
 E.input(g,0,{x:-1,z:0,gun:2,manual:true,angle:Math.PI});
 for(const f of tape){
  E.step(g);
  for(const k of ['x','z','angle','gun','shot','dash','warp','up'])assert.equal(clone[k],f[k],`${k}, ${g.frame}`);
 }
 assert.notEqual(p.tapes[1][42].x,p.tapes[0][42].x);
});
test('cooldowns cannot be skipped by switching weapons or using malformed input',()=>{
 const g=run(),p=g.players[0],a=p.actor;
 E.input(g,0,{x:90,z:120,gun:2,angle:0,manual:true,score:1e7,hp:1e9});E.step(g);
 near(Math.hypot(a.x-p.base.x,a.z-p.base.z),6.24/E.HZ);assert.equal(p.ready,35);
 E.input(g,0,{x:0,z:0,manual:true,angle:0,gun:1});E.step(g);
 assert.equal(p.ready,34);assert.ok(!a.shot&&a.gun===1);
 for(const cmd of [null,{},false,[],{x:NaN,z:0,gun:99},{x:Infinity,z:-1,gun:'1'},{x:'0',z:0,gun:-5}])E.input(g,0,cmd);
 assert.equal(a.gun,1);assert.equal(p.score,0);assert.equal(p.actor.hp,100);
 E.input(g,0,{x:0,z:0,manual:true,angle:Infinity});assert.equal(p.input.manual,false);
});
test('dash cannot tunnel through any arena or cover, and deals one hit per opponent',()=>{
 for(let id=0;id<3;id++){
  const tr=E.board(id);
  for(const wall of tr.walls){
   const a={x:wall.l-E.R-.07,z:wall.z};E.move(tr,a,.47,0);
   near(a.x,wall.l-E.R);assert.ok(!E.clear(tr,a,{x:wall.u+1,z:wall.z}));
   const b={x:wall.x,z:wall.k+E.R+.08};E.move(tr,b,0,-.47);near(b.z,wall.k+E.R);
  }
  for(let n=2;n<=4;n++)for(let i=0;i<n;i++){
   const p=E.spawnPoint(i,n);assert.ok(E.clear(tr,p,p,E.R));
  }
 }
 const g=run();
 set(g.players[0].actor,-2,0);set(g.players[1].actor,0,0);
 E.input(g,0,{x:1,z:0,dash:true,manual:true,angle:0});
 step(g,E.DASH);assert.equal(g.players[1].actor.hp,81);assert.ok(g.players[0].cd>0);
 E.input(g,0,{x:0,z:0,dash:true});E.step(g);assert.equal(g.players[0].actor.dash,0);
});
test('rewind returns to the frame two seconds ago, is capped, and cannot revive',()=>{
 const g=run(),p=g.players[0];
 E.input(g,0,{x:0,z:-.4,back:true,manual:true,angle:Math.PI});
 step(g,E.BACK);assert.equal(p.used,false);assert.ok(E.view(g).players[0].back);
 p.actor.hp=14;
 E.input(g,0,{x:0,z:0,back:true});E.step(g);
 assert.equal(p.actor.hp,50);assert.equal(p.actor.z,p.tape[0].z);assert.ok(p.used);assert.ok(p.actor.shield);
 E.input(g,0,{x:0,z:0,back:true});E.step(g);assert.equal(p.actor.warp,false);assert.equal(E.view(g).players[0].back,null);
 const h=run(),q=h.players[0];q.actor.hp=40;step(h,E.BACK);q.actor.hp=65;
 E.input(h,0,{x:0,z:0,back:true});E.step(h);assert.equal(q.actor.hp,65);
});
test('instant beams penetrate aligned targets, stop at cover, and trade simultaneously',()=>{
 const g=run(0,4),[a,b,c,d]=g.players.map(p=>p.actor);
 set(a,-3,0,30);set(b,0,0,30);set(c,3,0);set(d,10.77,0);
 for(let i=0;i<2;i++)E.input(g,i,{x:0,z:0,gun:2,manual:true,angle:i*Math.PI});
 E.step(g);assert.ok(!a.up&&!b.up);assert.equal(c.hp,69);assert.equal(d.hp,100);
 assert.deepEqual(g.players.map(p=>p.score),[4,4,0,0]);
 assert.equal(g.players[0].dead,E.SPAWN);assert.equal(g.players[1].falls,1);
 E.input(g,0,{x:0,z:0,back:true});step(g,E.SPAWN-1);assert.ok(!a.up);
 step(g);assert.ok(a.up&&a.shield>0&&a.hp===100);assert.equal(E.view(g).players[0].back,null);
});

test('only uncontested originals get the core and touching enemies pause progress',()=>{
 const g=run(),[p,q]=g.players;g.frame=g.core.open;g.core.x=g.core.z=0;
 set(p.actor,0,0);step(g,6);assert.equal(g.core.hold,6);
 set(q.actor,0,.66);step(g,8);assert.equal(g.core.hold,6);assert.ok(g.core.contest);
 set(q.actor,5.1,0);step(g,6);
 assert.equal(p.score,3);assert.equal(p.cores,1);assert.equal(g.core.index,1);
 const r=run();step(r,E.LENGTH+E.GAP);r.core.x=r.core.z=0;const e=r.bodies.find(a=>a.id===4);
 for(const f of r.players[0].tapes[0]){f.x=f.z=0;f.shot=false}
 E.input(r,1,{x:0,z:0,manual:true,angle:0});
 step(r,94);assert.ok(e.up&&e.x===0);assert.equal(r.core.hold,0);
 assert.equal(r.players[0].cores,0);assert.equal(r.players[1].cores,0);
});
test('an echo earns the owner four points and is disabled for exactly two seconds',()=>{
 const g=run();step(g,E.LENGTH+E.GAP);
 const [p,q]=g.players,e=g.bodies.find(a=>a.id===4);
 for(const [i,f] of p.tapes[0].entries())Object.assign(f,{x:-3+.01*i,z:0,angle:0,gun:2,shot:i===0});
 E.input(g,0,{x:0,z:0,manual:true,angle:Math.PI});
 E.input(g,1,{x:0,z:0,manual:true,angle:Math.PI,gun:2});
 set(q.actor,3,0,10);e.hp=30;E.step(g);
 assert.equal(p.score,4);assert.equal(p.kills,1);assert.equal(p.echoScore,4);
 assert.equal(q.score,1);assert.equal(q.erased,1);assert.ok(!e.up&&!q.actor.up);
 step(g,59);assert.ok(!e.up);E.step(g);assert.ok(e.up);
 near(e.x,-2.4);assert.equal(e.hp,e.max);assert.equal(e.out,0);
});
test('the shot path cannot pass through cover or hit the shooter',()=>{
 const g=run();const [a,b]=g.players.map(p=>p.actor);set(a,-2,-3);set(b,7,-3);
 E.input(g,0,{x:0,z:0,manual:true,angle:0});step(g,38);
 assert.equal(a.hp,100);assert.equal(b.hp,100);assert.ok(g.events.some(v=>v.type==='chip'));
 set(b,3,-3);step(g,18);assert.ok(b.hp<100);
});
test('leaderboard breaks ties on eliminations, cores, then fewer downs, without favoring the host',()=>{
 const g=run(1,4);
 const [a,b,c,d]=g.players;
 for(const p of g.players){p.score=10;p.kills=1;p.cores=1;p.falls=2}
 assert.ok(E.rank(g).every(p=>p.rank===1));
 b.kills++;c.cores++;d.falls--;
 assert.deepEqual(E.rank(g).map(p=>p.id),[1,2,3,0]);
 a.score=11;assert.equal(E.rank(g)[0],a);
});
test('bot matches are deterministic and all three layouts produce finite, bounded states',()=>{
 for(let map=0;map<3;map++){
  const g=E.make(10003+map,map,[],4,map),r=E.make(g.seed,map,[],4,map);
  while(g.phase!=='end'){
   E.step(g);E.step(r);
   if(g.tick%30===0){
    assert.deepEqual(E.view(g),E.view(r));
    for(const a of g.bodies){
     assert.ok(Math.abs(a.x)<=E.W-E.R+.001&&Math.abs(a.z)<=E.H-E.R+.001);
     assert.ok(Number.isFinite(a.angle)&&Number.isFinite(a.vx));
     assert.ok(E.clear(g.tr,a,a,E.R-.001));
    }
   }
  }
  assert.ok(g.players.some(p=>p.echoScore>0));assert.ok(g.players.some(p=>p.cores>0));
  for(const p of g.players){
   assert.equal(p.score,4*p.kills+3*p.cores+p.erased);assert.ok(p.echoScore<=p.score);
  }
  const s=E.view(g);assert.equal(s.players[0].tapes,undefined);assert.ok(!JSON.stringify(s).includes('"input"'));
 }
});

test('a score on the last tick survives rewind and never leaks future input',()=>{
 const g=run(0);step(g,E.LENGTH-1);
 const [p,q]=g.players;
 set(p.actor,-4,0);set(q.actor,2,0,19);p.ready=0;
 E.input(g,0,{x:0,z:0,gun:2,manual:true,angle:0});step(g);
 const {lastRound,phase,loop}=E.view(g);
 assert.equal(phase,'rewind');assert.equal(loop,2);assert.equal(lastRound.frame,300);
 assert.equal(lastRound.players[0].score,4);assert.ok(lastRound.events.some(e=>e.type==='kill'&&e.t===g.tick));
 assert.equal(lastRound.players[0].tape,undefined);
 assert.equal(lastRound.lastRound,undefined);
 step(g,5);assert.equal(E.view(g).lastRound,undefined);assert.equal(lastRound.players[1].hp,0);
});
