'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'../release/public/rally');
const E=require(path.join(root,'engine.js'));

function advance(r,n,input={gas:true}){
  for(let i=0;i<n&&!r.done;i++)E.step(r,input);
}
function finish(r,strategy=()=>({gas:true})){
  for(let i=0;i<10000&&!r.done;i++)E.step(r,strategy(r));
  assert.ok(r.done,'must reach finish');
  return r.cars[0].time;
}
const setup=id=>({tyre:[0,1,2,2][id],gear:2,assist:true});
// Five decisions per second, using only digital steering and signals the
// driver can see. Preserve the current held keys when continuing a replay.
function reference(r){
  const t=E.tracks[r.id],p=r.cars[0],g=t.gates[p.gate],q=E.corner(t,p);
  const line=g&&g.s-p.s<140?Math.sign(g.off-p.off):0;
  const steer=p.draft>.61||p.block||p.wake&&Math.abs(p.off)<20?p.side:line;
  const drift=p.slide?!p.window:E.canSlide(p,q)&&q.dist<=117&&q.dist>30;
  return {gas:true,boost:p.charge>=40&&!p.boost&&p.v>86&&Math.abs(E.bend(t,p).far)<.45,drift,steer};
}
function driver(held){
  return r=>{
    if(!held||r.tick%12===0)held=reference(r);
    return held;
  };
}
test('single-lap gold is attainable by steering toward gates and drifting in bends',()=>{
  for(const t of E.tracks){
    const r=E.race(t.id,setup(t.id));
    r.cars[0].take=t.id!==0;
    const seconds=finish(r,driver());
    assert.ok(seconds<=t.goal);
    assert.equal(r.cars[0].lap,1);
    assert.equal(r.laps,1);
    const record=E.record(JSON.stringify({time:seconds,trace:r.trace}),t.id);
    assert.deepEqual(record.trace,r.trace);
    assert.ok(record.trace.length>150);
    const copy=JSON.stringify(r);
    E.step(r,{brake:true});E.reset(r);
    assert.equal(JSON.stringify(r),copy);
  }
});

test('only a real bend and a deliberate release yield an exit kick, once per apex',()=>{
  function attempt(style){
    const t=E.tracks[0],r=E.race(),p=r.cars[0],apex=t.corners[0][0].apex;
    Object.assign(p,{s:apex-110,v:130});
    let green=false,kick=false;
    for(let i=0;i<120;i++){
      const held=style==='late'||style==='early'&&i<8||style==='release'&&!green;
      E.step(r,{gas:true,drift:held});
      if(p.window){green=true;assert.ok(Math.abs(p.tail)>.08)}
      if(p.kick)kick=true;
    }
    return {r,p,apex,kick};
  }
  const early=attempt('early'),late=attempt('late'),good=attempt('release');
  assert.equal(early.kick,false);assert.equal(late.kick,false);
  assert.ok(late.p.hot);
  assert.ok(good.kick&&good.p.perfects===1&&good.p.s>late.p.s&&good.p.s>early.p.s);
  assert.ok(good.p.charge>late.p.charge);
  good.p.s=good.apex-85;
  E.step(good.r,{gas:true,drift:true});
  assert.equal(good.p.slide,0);
  const straight=E.race();
  straight.cars[0].v=110;advance(straight,30,{gas:true,drift:true,steer:1});
  assert.equal(straight.cars[0].charge,45);
});

test('holding boost fires just once, re-pressing spends the next 40',()=>{
  const r=E.race(),p=r.cars[0];p.charge=100;
  advance(r,125,{gas:true,boost:true});
  assert.equal(p.charge,60);assert.equal(p.boost,0);
  E.step(r,{gas:true});E.step(r,{gas:true,boost:true});
  assert.equal(p.charge,20);assert.ok(p.boost>0);
});

function trafficRace(){
  const season=E.cup();season.job=2;
  const r=E.race(0,E.defaults(),season);
  Object.assign(r.cars[0],{s:85,off:0,v:128});
  Object.assign(r.cars[1],{s:135,off:0,v:112,charge:0,gear:1});
  return r;
}
test('following a rival matches speed, moving into clean air can complete a draft pass',()=>{
  const r=trafficRace(),p=r.cars[0];
  advance(r,32);
  assert.ok(p.block&&p.draft>.62&&!p.wake);
  const copy=E.restore(E.save(r.season,r)).run;
  advance(copy,144);
  assert.ok(copy.cars[1].s-copy.cars[0].s>35);
  assert.equal(copy.cars[0].passes,0);
  advance(r,42,{gas:true,steer:1});
  assert.ok(p.wake>0);
  const replay=E.restore(E.save(r.season,r)).run;
  advance(r,100);advance(replay,100);
  assert.deepEqual(replay,r);
  assert.ok(p.s>r.cars[1].s&&p.paid);
  assert.equal(p.passes,1);assert.equal(p.passed,1<<1);
  assert.equal(E.challenge(p).done,true);
  // Repeating a pass over the same rival on the same lap gives no more energy.
  const last=p.charge;
  Object.assign(r.cars[1],{s:p.s-20,off:p.off-25,v:110});
  E.step(r,{gas:true});
  assert.equal(p.charge,last);assert.equal(p.passes,1);
  finish(r);assert.equal(r.season.cash,2+(r.rank<=2?2:1)+2);
});

test('separate routes never grant a phantom tow, and a parked player cannot trap the AI',()=>{
  const r=trafficRace(),t=E.tracks[0];
  Object.assign(r.cars[0],{s:t.start+280,cut:true,take:true});
  Object.assign(r.cars[1],{s:t.start+334,cut:false});
  advance(r,40);assert.equal(r.cars[0].draft,0);assert.equal(r.cars[0].block,false);
  const parked=E.race(0,E.defaults(),E.cup());
  parked.cars[0].s=560;
  advance(parked,5400,{});
  assert.equal(parked.cars[0].s,560);
  assert.ok(parked.cars.slice(1).every(a=>a.time>0));
});

test('pit plan locks at the lap line, consumes real race time and resumes mid-service',()=>{
  const r=E.race(0,E.defaults(),E.cup()),p=r.cars[0];
  Object.assign(p,{s:E.tracks[0].L-1,v:124,wear:.7});
  assert.equal(E.changePlan(r,3),false);
  assert.ok(E.changePlan(r,2));
  E.step(r,{gas:true});assert.equal(p.lap,1);assert.equal(p.pit,90);
  assert.equal(E.changePlan(r,-1),false);
  const s=p.s;E.reset(r);advance(r,28);
  const resume=E.restore(E.save(r.season,r)).run;
  advance(r,61);assert.equal(p.pit,1);assert.equal(p.tyre,0);assert.equal(p.s,s);
  E.step(r,{gas:true});advance(resume,62);
  assert.deepEqual(r,resume);
  assert.equal(p.pit,0);assert.equal(p.tyre,2);assert.equal(p.gridTyre,0);
  assert.equal(p.wear,0);assert.ok(p.v>0);
  assert.equal(E.weather(r),'阵雨');
  assert.ok(r.cars[1].s>40);
});

test('crew objectives give different, single-use rewards and wear affects pace',()=>{
  const make=job=>{
    const season=E.cup();season.job=job;
    const r=E.race(0,E.defaults(),season);
    Object.assign(r.cars[0],{s:180,v:122,perfects:3,hits:4,charge:0});
    return r;
  };
  const drift=make(0),gates=make(1),normal=make(2);
  advance(drift,40);advance(gates,40);advance(normal,40);
  assert.ok(drift.cars[0].wear<normal.cars[0].wear*.6);
  assert.equal(gates.cars[0].charge,100);assert.ok(!normal.cars[0].paid);
  E.step(gates,{gas:true,boost:true});assert.equal(gates.cars[0].charge,60);
  const worn=make(2);worn.cars[0].wear=.96;advance(worn,40);
  assert.ok(worn.cars[0].s<normal.cars[0].s);
});

test('assisted cruising and blind button cycling cannot clinch the cup even with tuned setups',()=>{
  for(const tactic of ['throttle','fixed rhythm']){
    const cup=E.cup();
    for(const t of E.tracks){
      if(cup.cash>=2)E.tune(cup,t.id%2);
      const r=E.race(t.id,setup(t.id),cup);
      r.cars[0].take=t.id!==0;
      if(!t.id)E.changePlan(r,2);
      finish(r,()=>({gas:true,drift:tactic!=='throttle'&&r.tick%90<51,boost:tactic!=='throttle'}));
      if(tactic==='throttle'){assert.equal(r.cars[0].perfects,0);assert.notEqual(r.rank,1)}
    }
    assert.notEqual(E.standings(cup)[0],0,tactic);
  }
});

test('version-one saves preserve standings, tyres and in-progress positions without inventing rewards',()=>{
  const c=E.cup(),r=E.race(0,E.defaults(),c);
  advance(r,190);
  const old=JSON.parse(E.save(c,r));old.v=1;delete old.season.service;delete old.season.job;
  for(const car of old.run.cars){
    for(const key of Object.keys(car).slice(Object.keys(car).indexOf('wheel')))delete car[key];
  }
  const kept=E.restore(JSON.stringify(old));
  assert.equal(kept.run.tick,190);
  assert.equal(kept.run.cars[0].s,r.cars[0].s);
  assert.equal(kept.run.cars[0].service,-1);
  assert.equal(kept.run.cars[0].perfects,0);
  assert.deepEqual(kept.season.points,c.points);
  assert.ok(E.restore(E.save(kept.season,kept.run)));
  for(const [field,value] of [['draft',1.3],['target',0],['slide',-2],['wear',-1],['service',6],['job',5],['pit',100],['paid',true]]){
    const bad=JSON.parse(E.save(c,r));bad.run.cars[0][field]=value;
    assert.equal(E.restore(JSON.stringify(bad)),null,field);
  }
});
test('throttle alone can finish all courses, holding drift overheats and misses gold',()=>{
  for(const t of E.tracks){
    const r=E.race(t.id);
    assert.ok(finish(r)<75);
    const hot=E.race(t.id);
    assert.ok(finish(hot,()=>({gas:true,drift:true,boost:true}))>t.goal);
    assert.ok(hot.cars[0].hot);
    assert.equal(E.race(t.id).tick,0);
  }
});
test('tyre and route choice affect travel time and the fork joins without a jump',()=>{
  for(const t of E.tracks){
    assert.ok(t.ratio<.85);
    assert.deepEqual(t.point(t.start,true),t.point(t.start));
    const a=t.point(t.end-.1,true),b=t.point(t.end);
    assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<.2);
    assert.deepEqual(t.point(t.L),t.point(0));
  }
  const road=E.race(1,setup(1)),short=E.race(1,setup(1));short.cars[0].take=true;
  assert.ok(finish(short)+2<finish(road));
  assert.ok(E.grip(0,'柏油','晴')>E.grip(2,'柏油','晴'));
  assert.ok(E.grip(2,'柏油','阵雨')>E.grip(0,'柏油','阵雨'));
  assert.ok(E.grip(1,'砂石','晴')>E.grip(0,'砂石','晴'));
});
test('reverse cannot skip start, farm checkpoints or increase lap count',()=>{
  const r=E.race(),p=r.cars[0],gate=E.tracks[0].gates[0];
  advance(r,240,{brake:true});
  assert.equal(p.s,0);assert.equal(p.lap,0);assert.ok(p.v<0);
  p.s=gate.s-1;p.v=96;p.off=gate.off;
  E.step(r,{gas:true});
  assert.equal(p.charge,71);assert.equal(p.gate,1);
  advance(r,200,{brake:true});
  assert.ok(p.s<gate.s);
  advance(r,136);
  assert.ok(p.s>gate.s);assert.equal(p.gate,1);assert.equal(p.charge,71);
  const pos=p.s;E.reset(r);assert.equal(p.s,pos);assert.equal(p.v,0);
  assert.equal(p.off,0);assert.equal(p.lap,0);
});
test('manual steering creates lag, wall contact slows and boost consumes charge',()=>{
  const r=E.race(0,{...E.defaults(),assist:false}),p=r.cars[0];
  advance(r,72);
  E.step(r,{gas:true,steer:1,boost:true});
  assert.ok(p.wheel>0&&p.wheel<.2);assert.ok(p.boost>1);assert.equal(p.charge,5);
  E.step(r,{gas:true,steer:1,boost:true});
  assert.ok(p.yaw>p.slip);assert.ok(p.wheel<.3);assert.equal(p.charge,5);
  advance(r,110,{gas:true,steer:1,boost:true});
  assert.ok(p.edge&&p.v<55);assert.ok(Math.abs(p.off)<=61);
  advance(r,180,{drift:true,gas:true,steer:1});
  assert.ok(p.hot);assert.equal(p.skid,false);
  advance(r,70,{});assert.equal(p.hot,false);
});
test('four-stage championship, changing weather, upgrades, resume and championship win',()=>{
  let season=E.cup();
  for(const t of E.tracks){
    assert.equal(E.tune(season,t.id%3),true);
    assert.equal(E.tune(season,3),false);
    let r=E.race(0,setup(t.id),season);
    assert.equal(r.id,t.id);assert.equal(r.laps,2);
    r.cars[0].take=!!t.id;
    if(t.id===0)assert.ok(E.changePlan(r,2));
    const sky=E.weather(r),pilot=driver();
    let held;
    while(!r.cars[0].lap&&r.tick<6000){
      held=pilot(r);E.step(r,held);
    }
    assert.notEqual(E.weather(r),sky);
    assert.equal(r.done,false);
    const restored=E.restore(E.save(season,r));
    assert.deepEqual(restored.run,r);
    finish(r,driver(held));finish(restored.run,driver(held));
    assert.deepEqual(restored.run,r);
    assert.equal(r.rank,1);
    assert.equal(season.stage,t.id+1);
    const next=E.restore(E.save(season,r));
    assert.equal(next.run,null);season=next.season;
  }
  assert.deepEqual(season.parts,[2,1,1]);assert.equal(season.points[0],40);
  assert.equal(E.standings(season)[0],0);
  assert.equal(E.tune(season,1),false);
  assert.deepEqual(E.cup().history,[]);
});
test('a late starter loses, AI finishes are durable and cannot be awarded twice',()=>{
  const season=E.cup(),r=E.race(0,E.defaults(),season);
  advance(r,6500,{});
  assert.ok(r.cars.slice(1).every(c=>c.time>0));
  assert.ok(E.restore(E.save(season,r)));
  finish(r);assert.equal(r.rank,4);assert.equal(season.cash,3);
  assert.equal(season.points[0],3);assert.notEqual(E.standings(season)[0],0);
  advance(r,50);E.step(r);assert.equal(season.stage,1);
  assert.equal(season.points.reduce((a,b)=>a+b),25);
});
test('storage rejects broken versions, unsafe driver fields, invalid ghost samples',()=>{
  const c=E.cup(),r=E.race(0,E.defaults(),c);
  const raw=E.save(c,r);
  for(const bad of ['{','null','[]','false','{"v":1}',JSON.stringify({...JSON.parse(raw),v:999})]){
    assert.equal(E.restore(bad),null);
  }
  for(const [field,value] of [['s',-1],['assist','yes'],['tyre',4],['lap',5],['off',100],['v',null],['gate',-1],['boost',40],['take',3]]){
    const obj=JSON.parse(raw);obj.run.cars[0][field]=value;
    assert.equal(E.restore(JSON.stringify(obj)),null,field);
  }
  assert.equal(E.record('{"time":-1}',0),null);
  assert.deepEqual(E.record('{"time":30,"trace":[7]}',0).trace,[]);
  assert.equal(E.validSetup({tyre:0,gear:1,assist:'x'}),false);
});
test('entry point uses local assets, shared scripts in order, no inline handlers or external requests',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.match(html,/<title>峡湾拉力<\/title>/);
  const scripts=[...html.matchAll(/<script defer src="([^"]+)"[^>]*><\/script>/g)].map(m=>m[1]);
  assert.deepEqual(scripts,['/chat.js','/solo.js','engine.js','paint.js','game.js']);
  for(const f of scripts.slice(2).concat(['style.css','cover.svg']))assert.ok(fs.existsSync(path.join(root,f)));
  assert.doesNotMatch(html,/\son\w+=|https?:\/\//i);
  assert.match(html,/href="\/"/);
  const source=fs.readFileSync(path.join(root,'game.js'),'utf8');
  for(const [,id] of source.matchAll(/\$\('([a-z]+)'\)/g))assert.ok(html.includes('id="'+id+'"'),id);
});
