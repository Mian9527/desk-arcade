'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const E = require('../release/public/orbit/engine.js');
const file = name=>readFileSync(path.resolve(__dirname,'../release/public/orbit',name),'utf8');

test('orbit · entry, local scripts and no inline code',()=>{
  const html=file('index.html');
  assert.match(html,/<title>星环突围<\/title>/);
  assert.match(html,/data-chat="public"/);
  assert.match(html,/href="\/"/);
  assert.deepEqual(Array.from(html.matchAll(/<script defer src="([^"]+)"[^>]*><\/script>/g),m=>m[1]),
    ['/chat.js','/solo.js','engine.js','flight.js','orbit.js']);
  assert.equal(html.match(/<script/g).length,5);
  assert.doesNotMatch(file('cover.svg'),/<text|<script|<image/);
  for(const script of ['engine.js','flight.js','orbit.js']) new vm.Script(file(script));
});

test('orbit · approach markers give a safe window before automatic fire',()=>{
  const s=E.create('short',4);
  E.step(s);
  assert.ok(s.enemies.length>0);
  assert.ok(s.enemies.every(e=>e.warn>0 && Math.hypot(e.x-s.p.x,e.y-s.p.y)>250));
  for(let i=0;i<40;i++) E.step(s);
  assert.equal(s.shots.length,0);
  for(let i=0;i<20;i++) E.step(s);
  assert.ok(s.shots.length);
  assert.equal(s.p.hp,6);
});

test('orbit · diagonal speed, boundaries, dash costs, bullet conversion and overdrive',()=>{
  const s=E.create('short',1);
  const {x,y}=s.p;
  E.step(s,{x:1,y:1});
  assert.ok(Math.abs(Math.hypot(s.p.x-x,s.p.y-y)-305*E.DT)<1e-6);
  s.p.inv=0;
  s.p.charge=94;
  s.bullets.push({x:s.p.x+20,y:s.p.y,a:0,speed:220,life:1});
  E.step(s,{x:1,dash:true});
  assert.equal(s.bullets.length,0);
  assert.equal(s.p.hp,6);
  assert.equal(s.p.boost,5);
  assert.equal(s.p.charge,0);
  assert.equal(s.p.cd,E.dashDelay(s));
  for(let i=0;i<100;i++) E.step(s,{x:1,dash:true});
  assert.equal(s.dashId,1);
  assert.equal(s.p.x,E.W-22);
  assert.equal(s.p.y,y+305*E.DT/Math.SQRT2);
});

test('orbit · one collision per dash and invulnerability after damage',()=>{
  const s=E.create('short',2);
  s.sector=2;s.clock=E.WAVE;
  E.step(s);
  const boss=s.enemies[0];
  boss.warn=0;
  s.p.x=boss.x-60;s.p.y=boss.y;s.p.gun=s.p.rocket=10;
  for(let i=0;i<6;i++) E.step(s,{x:1,dash:true});
  assert.equal(boss.max-boss.hp,40);
  assert.equal(s.p.hp,6);
  s.p.inv=0;s.p.dash=0;
  for(let i=0;i<6;i++) E.step(s);
  assert.equal(s.p.hp,5);
});

test('orbit · crystals suspend time for a unique, persistent and single-use choice',()=>{
  const s=E.create('short',10);
  s.p.hp=1;
  s.gems.push({x:s.p.x+5,y:s.p.y,xp:6,life:14});
  E.step(s);
  assert.equal(s.status,'pick');
  assert.equal(new Set(s.choices).size,3);
  assert.ok(s.choices.includes('heal'));
  const snap=E.snapshot(s);
  E.step(s,{dash:true});
  assert.equal(E.snapshot(s),snap);
  const copy=E.restore(snap,'short');
  assert.deepEqual(copy.choices,s.choices);
  assert.equal(E.choose(copy,'cell'),false);
  assert.equal(E.choose(copy,'heal'),true);
  assert.equal(copy.p.hp,4);
  assert.equal(E.choose(copy,'heal'),false);
  assert.equal(copy.status,'run');
  assert.equal(E.restore(snap,'endless'),null);
  assert.equal(E.restore(E.snapshot({...s,gems:[null]}),'short'),null);
  assert.equal(E.restore('{"schema":1}','short'),null);
  assert.equal(E.restore('bad data','short'),null);
});

test('orbit · combinations affect actual weapons, fully upgraded ships still draft consumables',()=>{
  const s=E.create('endless',91);
  s.build.wing=1;
  assert.equal(E.linked(s,'dash')[0][2],'星芒');
  s.build.dash=1;
  E.step(s,{dash:true});
  assert.equal(s.shots.length,16);
  E.step(s);
  assert.equal(s.shots.length,16);
  for(const [k,[,,limit]] of Object.entries(E.gear)) {
    if(Number.isFinite(limit) && (!E.bays.includes(k) || ['rocket','drone','frost'].includes(k))) s.build[k]=limit;
  }
  s.p.max=s.p.hp=10;
  s.xp=s.need;s.level=40;
  E.step(s);
  assert.equal(s.choices.length,3);
  assert.ok(s.choices.every(k=>['cell','shield','contract','focus'].includes(k)));
  assert.equal(E.linked(s).length,5);
  if (!s.choices.includes('shield')) assert.ok(E.reroll(s));
  assert.equal(E.choose(s,'shield'),true);
  assert.equal(s.p.inv,4);
  s.xp=s.need;E.step(s);
  if (!s.choices.includes('shield')) assert.ok(E.reroll(s));
  assert.ok(E.choose(s,'shield'));
  assert.equal(s.p.inv,4);
  assert.ok(E.restore(E.snapshot(s),'endless'));
});

test('orbit · save and resume reproduce wave, drop and projectile state',()=>{
  const s=E.create('short',8);
  for(let i=0;i<240;i++) E.step(s);
  const other=E.restore(E.snapshot(s),'short');
  assert.ok(other);
  for(let i=0;i<240;i++) {
    E.step(s,{x:-1,y:1});E.step(other,{x:-1,y:1});
  }
  assert.deepEqual(s,other);
});

test('orbit · boss telegraphs a locked beam, then hits along the shown path',()=>{
  const s=E.create('short',14);
  s.sector=2;s.clock=E.WAVE;E.step(s);
  const boss=s.enemies[0];
  boss.warn=0;boss.hp=boss.max*.6;
  s.p.gun=10;
  for(let i=0;i<40;i++) E.step(s);
  assert.equal(boss.pattern,'beam');
  assert.ok(boss.wind>0);
  assert.ok(boss.guard>0);
  const locked=boss.a;
  s.p.x+=125;
  for(let i=0;i<15;i++) E.step(s);
  assert.equal(locked,boss.a);
  s.p.x=boss.x+Math.cos(locked)*180;
  s.p.y=boss.y+Math.sin(locked)*180;
  s.p.inv=0;
  while(boss.wind>0) E.step(s);
  assert.equal(s.p.hp,6);
  E.step(s);
  assert.equal(s.p.hp,5);
  assert.equal(E.beamAngles({...boss,phase:3}).length,3);
});

// Fly an ellipse using only public controls. No enemy, damage or timing overrides.
function fly(mode) {
  const s=E.create(mode,2), stages=new Set(), phases=new Set(), seen=new Set();
  for(let i=0;i<60*170;i++) {
    if(s.cycle>1 || ['won','lost'].includes(s.status)) break;
    if(s.status==='pick') E.choose(s,s.choices[0]);
    const t=i/60*.92;
    E.step(s,{x:(640+415*Math.sin(t)-s.p.x)/45,y:(360+265*Math.cos(t)-s.p.y)/45,dash:i%175===0});
    stages.add(s.sector);
    for(const e of s.enemies) {
      seen.add(e.kind);
      if(e.kind==='boss') phases.add(e.phase);
    }
  }
  assert.deepEqual([...stages],[0,1,2,3]);
  assert.deepEqual([...phases],[1,2,3]);
  assert.deepEqual([...seen].sort(),['boss','elite','miner','mite','nest','ram','rock','scout','shield','sniper','wasp']);
  assert.ok(s.score>10000 && s.kills>70);
  return s;
}

test('orbit · short flight clears all three sectors and boss phases',()=>{
  const s=fly('short');
  assert.equal(s.status,'won');
  assert.equal(E.restore(E.snapshot(s),'short'),null);
  const time=s.time; E.step(s);
  assert.equal(s.time,time);
});

test('orbit · endless kill advances cycle, clears hazards and restores armor',()=>{
  const s=fly('endless');
  assert.equal(s.cycle,2);
  assert.equal(s.sector,0);
  assert.equal(s.status,'pick');
  assert.ok(E.isRoute(s));
  assert.equal(new Set(s.choices).size,3);
  assert.ok(s.choices.every(k=>E.routes[k]));
  assert.equal(s.bullets.length,0);
  assert.equal(s.p.hp,s.p.max);
  E.choose(s,s.choices[0]);E.step(s);
  assert.ok(s.enemies.length);
});

test('orbit · idle defeat is terminal and restart has no retained build or enemies',()=>{
  const s=E.create('short',1);
  for(let i=0;i<60*120&&s.status!=='lost';i++) {
    if(s.status==='pick') E.choose(s,s.choices[0]);
    E.step(s);
  }
  assert.equal(s.status,'lost');
  assert.equal(s.p.hp,0);
  assert.equal(E.restore(E.snapshot(s),'short'),null);
  const restart=E.create('short',1);
  assert.equal(restart.status,'run');
  assert.equal(restart.score,0);
  assert.equal(restart.p.hp,6);
  assert.ok(!restart.enemies.length && !restart.bullets.length && !restart.shots.length);
  assert.deepEqual(E.arsenal(restart),['rocket']);
  assert.equal(Object.values(restart.build).reduce((a,b)=>a+b,0),1);
});

// Small, isolated encounters. Natural, unmodified flights are covered by fly().
function arena(starter='rocket') {
  const s=E.create('endless',23,starter);
  s.next=99;s.elite=true;
  s.p.x=110;s.p.y=360;s.p.gun=30;s.p.inv=0;
  return s;
}
function enemy(s,kind,x,y=360,extra={}) {
  const e={kind,x,y,id:++s.id,hp:500,max:500,r:16,a:0,warn:0,age:0,cooldown:9,wind:0,
    fire:0,phase:1,attack:0,flash:0,speed:0,slow:0,face:Math.PI,bladeHit:0,...extra};
  s.enemies.push(e);
  return e;
}
function shot(s,x,y,kind='gun') {
  s.shots.push({x,y,a:0,kind,speed:600,damage:25,pass:0,life:2,hit:[]});
}
function run(s,ticks) {
  for(let i=0;i<ticks;i++) E.step(s);
}
function gate(cycle=2,route='') {
  const s=arena();
  s.cycle=cycle-1;s.route=route;s.sector=3;s.p.hp=2;
  enemy(s,'boss',360,360,{phase:3,hp:1});
  enemy(s,'scout',690);
  shot(s,350,360);
  E.step(s);
  assert.ok(E.isRoute(s));
  return s;
}

test('orbit · every starting weapon has a build path and legal starter draft',()=>{
  assert.equal(E.bays.length,12);
  assert.equal(E.links.length,24);
  for(const starter of E.bays) {
    const s=arena(starter);
    assert.deepEqual(E.arsenal(s),[starter]);
    s.xp=s.need;
    E.step(s);
    assert.ok(s.choices.some(k=>E.linked(s,k).length));
    assert.ok(s.choices.some(k=>E.bays.includes(k)));
    const prior=[...s.choices];
    assert.ok(E.reroll(s));
    assert.ok(s.choices.every(k=>!prior.includes(k)));
    assert.equal(s.rerolls,1);
    const resumed=E.restore(E.snapshot(s),'endless');
    assert.equal(resumed.rerolls,1);
    assert.ok(E.reroll(resumed));
    assert.equal(E.reroll(resumed),false);
  }
  assert.deepEqual(E.arsenal(arena('not-in-hangar')),['rocket']);
});

test('orbit · each starter can evolve through legal drafts, in either acquisition order',()=>{
  for(const w of E.bays) {
    const [partner]=E.evolutions[w];
    assert.ok(E.links.some(([a,b])=>a===w && b===partner));
    for(const path of [[partner,w,w,w],[w,w,w,partner]]) {
      const s=arena(w);
      for(const [i,k] of path.entries()) {
        s.xp=s.need; E.step(s);
        assert.ok(s.choices.includes(k),w+' '+k);
        assert.deepEqual(E.advances(s,k),i===3?[w]:[]);
        assert.ok(E.choose(s,k));
        assert.equal(E.evolved(s,w),i===3);
      }
      assert.ok(E.evolved(E.restore(E.snapshot(s),'endless'),w));
    }
  }
});

test('orbit · schema 2 upgrades preserve a pending draft, damage and flight timers',()=>{
  const s=arena('rail');
  s.xp=6; E.step(s);
  s.schema=2;s.choices=['rail','power','armor'];s.report.damage.rail=57;s.p.rail=.53;
  delete s.zones;delete s.xpFifths;
  for(const k of E.bays.slice(6)) {
    delete s.p[k];delete s.build[k];delete s.report.damage[k];
    delete s.build[E.evolutions[k][0]];
  }
  const saved=E.restore(E.snapshot(s),'endless');
  assert.equal(saved.schema,3);
  assert.deepEqual(saved.choices,s.choices);
  assert.equal(saved.report.damage.rail,57);
  assert.equal(saved.p.rail,.53);
  assert.ok(E.choose(saved,'power'));
  assert.deepEqual(E.arsenal(saved),['rail']);
  assert.equal(E.restore(E.snapshot({...saved,zones:[null]}),'endless'),null);
  assert.equal(E.restore(E.snapshot({...saved,xpFifths:5}),'endless'),null);
});

test('orbit · evolved halo clears one shot, edge bonus and armor retaliation deal real damage',()=>{
  const s=arena('halo');
  Object.assign(s.build,{halo:4,lens:1,armor:1});
  const center=enemy(s,'rock',175),edge=enemy(s,'rock',285),outside=enemy(s,'rock',400);
  for(let i=0;i<2;i++) s.bullets.push({x:180,y:360,a:0,life:3,speed:0});
  E.step(s);
  assert.deepEqual([center.hp,edge.hp,outside.hp],[472,444,500]);
  assert.equal(s.report.clears,1);
  assert.equal(s.p.charge,3);
  s.bullets[0].x=s.p.x;
  E.step(s);
  assert.equal(s.p.hp,5);
  assert.equal(center.hp,416);
});

test('orbit · ricochet re-arms after a wall, homes and scales with piercing',()=>{
  const s=arena('bounce');
  Object.assign(s.build,{bounce:4,drive:1,piercing:1});
  const e=enemy(s,'rock',320);
  E.step(s);
  assert.equal(s.shots.length,4);
  const b=s.shots[0];
  assert.ok(b.life>3 && b.speed>900);
  s.shots=[b]; b.hit.push(e.id);
  b.x=2;b.y=310;b.a=Math.PI;
  E.step(s);
  assert.equal(b.walls,1);
  assert.ok(b.a>0 && b.a<.3);
  assert.deepEqual(b.hit,[]);
  run(s,23);
  assert.equal(e.hp,500-39*1.25);
});

test('orbit · comet picks a cluster, drops late, scatters shards and triggers a second shock',()=>{
  const s=arena('comet');
  Object.assign(s.build,{comet:4,hunt:1,wing:1});
  const first=enemy(s,'rock',235);
  const group=enemy(s,'rock',700);
  enemy(s,'rock',730);
  const elite=enemy(s,'elite',1140);
  E.step(s);
  assert.deepEqual(s.zones.map(z=>z.x),[group.x,elite.x]);
  assert.equal(group.hp,500);
  run(s,26);
  assert.ok(s.shots.some(b=>b.kind==='comet' && b.fragment));
  assert.equal(first.hp,500);
  const hp=group.hp;
  assert.ok(s.zones[0].echo && hp<500);
  run(s,38);
  assert.ok(group.hp<hp && elite.hp<500);
  assert.equal(s.zones.length,0);
});

test('orbit · vortex pulls small ships, recovers gems, slows bullets and collapses',()=>{
  const s=arena('well');
  Object.assign(s.build,{well:4,study:1,frost:1});
  s.p.frost=20;
  enemy(s,'scout',570);
  const e=enemy(s,'scout',685);
  s.gems.push({x:610,y:360,xp:5,life:12});
  s.bullets.push({x:645,y:360,a:0,speed:0,life:5});
  E.step(s);
  assert.ok(s.gems[0].pull && s.bullets[0].slow);
  assert.ok(e.x<684 && e.hp<500);
  const resumed=E.restore(E.snapshot(s),'endless');
  for(const game of [s,resumed]) {
    for(let i=0;i<60 && game.status==='run';i++) E.step(game);
    assert.equal(game.status,'pick');
    assert.ok(E.choose(game,game.choices[0]));
    run(game,82);
  }
  assert.deepEqual(s,resumed);
  assert.equal(s.report.clears,1);
  assert.equal(s.zones.length,0);
  assert.equal(s.level,2);
});

test('orbit · overlapping fire has a single tick and evolved wake ignites the nearest ship',()=>{
  const s=arena('wake');
  Object.assign(s.build,{wake:4,reserve:1,dash:1});
  const e=enemy(s,'rock',640);
  E.step(s,{x:1,dash:true});
  assert.equal(e.hp,477);
  assert.equal(s.zones[0].r,142);
  assert.ok(s.zones[0].life>2 && s.zones[1].x>630);
  run(s,10);
  assert.equal(e.hp,477);
  assert.ok(s.zones.length>=11);
  const copy=E.restore(E.snapshot(s),'endless');
  run(s,45);run(copy,45);assert.deepEqual(s,copy);
});

test('orbit · evolved prism sweeps both axes and respects the per-target cooldown',()=>{
  const s=arena('prism');
  s.build.prism=4;
  const h=enemy(s,'rock',275),v=enemy(s,'rock',110,170);
  E.step(s);
  assert.deepEqual([h.hp,v.hp],[449,500]);
  s.build.cooler=1;
  E.step(s);
  assert.deepEqual([h.hp,v.hp],[449,449]);
  assert.equal(s.p.charge,1);
  assert.equal(E.prismAngles(s).length,2);
});

test('orbit · old weapon evolutions add fragments, return arcs, twin frost, blast, tethers and tracking',()=>{
  for(const k of E.bays.slice(0,6)) {
    const s=arena(k);
    s.build[k]=4;
    s.build[E.evolutions[k][0]]=1;
    const e=enemy(s,'rock',k==='blade'?155:260);
    if(k==='rocket') shot(s,250,360,'rocket');
    if(k==='drone') {
      s.p.drone=30;
      shot(s,125,270,'drone');
    }
    E.step(s);
    if(k==='rocket') assert.equal(s.shots.filter(b=>b.fragment).length,6);
    if(k==='arc') assert.equal(e.hp,500-59-42);
    if(k==='rail') assert.equal(e.hp,500-129-90);
    if(k==='blade') assert.equal(e.hp,448);
    if(k==='frost') assert.equal(e.hp,354);
    if(k==='drone') assert.ok(s.shots[0].a>0);
  }
});

test('orbit · three occupied bays exclude other weapons, low armor keeps repair after reroll',()=>{
  const s=arena('arc');
  s.build.blade=2;s.build.rail=1;
  s.p.hp=2;s.xp=s.need;
  E.step(s);
  for(let n=0;n<3;n++) {
    if(n) assert.ok(E.reroll(s));
    assert.ok(s.choices.includes('heal'));
    assert.ok(s.choices.every(k=>!E.bays.includes(k)||E.arsenal(s).includes(k)));
    assert.equal(new Set(s.choices).size,3);
  }
  assert.equal(E.choose(s,'rocket'),false);
  assert.equal(E.choose(s,'heal'),true);
  s.p.gun=30;
  enemy(s,'elite',390,360,{hp:1});
  shot(s,380,360);E.step(s);
  assert.equal(s.rerolls,1);
});

test('orbit · superconducting arc chains without repeat, relays through drones, ice slows and clears',()=>{
  const s=arena('arc');
  Object.assign(s.build,{frost:1,drone:1,speed:1,magnet:1});
  const targets=[260,450,640,830,1020].map(x=>enemy(s,'rock',x));
  s.bullets.push({x:285,y:360,a:0,speed:130,life:5},{x:380,y:360,a:0,speed:130,life:5});
  E.step(s);
  assert.equal(s.p.arc,1);
  assert.equal(s.events.filter(e=>e.type==='arc').length,4);
  assert.ok(Math.abs(targets[0].hp-(500-37-29*1.8))<1e-7);
  assert.deepEqual(targets.slice(1).map(e=>e.hp),[471,471,471,500]);
  assert.equal(s.bullets.length,1);
  assert.ok(s.bullets[0].slow>1 && s.bullets[0].x<382);
  assert.equal(s.p.charge,2);
});

test('orbit · blade intercept has a cooldown, reflects with armor and extends on dash',()=>{
  const s=arena('blade');s.build.armor=s.build.dash=1;
  const target=enemy(s,'scout',650);
  const b=E.bladeAt(s,0);
  for(let i=0;i<2;i++) s.bullets.push({...b,life:3,speed:0});
  E.step(s);
  assert.equal(s.bullets.length,1);
  assert.equal(target.hp,462);
  assert.equal(s.report.blocks,1);
  assert.equal(s.report.damage.blade,38);
  assert.ok(s.intercept[0]>0);
  assert.ok(s.events.some(e=>e.type==='reflect'));
  E.step(s);
  assert.equal(s.bullets.length,1);
  E.step(s,{x:1,dash:true});
  const pos=E.bladeAt(s,0);
  assert.ok(Math.hypot(pos.x-s.p.x,pos.y-s.p.y)>140);
});

test('orbit · rail locks on elites, penetrates and applies distance and wing bonuses',()=>{
  const s=arena('rail');
  s.build.power=s.build.wing=1;
  const close=enemy(s,'rock',155,280);
  const middle=enemy(s,'rock',330);
  const heavy=enemy(s,'elite',810);
  E.step(s);
  assert.equal(s.events.filter(e=>e.type==='rail').length,3);
  assert.equal(close.hp,500);
  assert.equal(middle.hp,443);
  assert.equal(heavy.hp,500-57*1.6);
});

test('orbit · magnetic rockets spread chill, drones share piercing',()=>{
  const s=arena();
  Object.assign(s.build,{magnet:1,frost:1,drone:1,piercing:2});
  s.p.frost=s.p.rocket=10;
  const targets=[300,415,480].map(x=>enemy(s,'rock',x));
  shot(s,290,360,'rocket');
  E.step(s);
  assert.deepEqual(targets.map(e=>e.hp),[475,475,500]);
  assert.deepEqual(targets.map(e=>e.slow),[1,1,0]);
  assert.equal(s.shots.find(b=>b.kind==='drone').pass,2);
});

test('orbit · overdrive still grants crystal XP but requires active play to recharge',()=>{
  const s=arena();
  s.p.boost=3;
  s.gems.push({x:s.p.x,y:s.p.y,xp:3,life:12});
  E.step(s);
  assert.equal(s.xp,3);
  assert.equal(s.p.charge,0);
  s.bullets.push({x:130,y:360,a:0,speed:120,life:3});
  E.step(s,{x:1,dash:true});
  assert.equal(s.p.charge,6);
});

test('orbit · shield plating protects only the front and collapse of a nest can be prevented',()=>{
  const s=arena();s.p.rocket=10;
  const guard=enemy(s,'shield',345);
  shot(s,320,360);
  E.step(s);
  assert.equal(guard.hp,492);
  shot(s,350,360);
  E.step(s);
  assert.equal(guard.hp,467);
  enemy(s,'nest',570,360,{hp:1});
  shot(s,560,360);E.step(s);
  const mites=s.enemies.filter(e=>e.kind==='mite');
  assert.equal(mites.length,2);
  assert.ok(mites.every(e=>e.warn>.6));
  enemy(s,'nest',150,360,{hp:32});
  E.step(s,{x:1,dash:true});
  assert.equal(s.enemies.filter(e=>e.kind==='mite').length,2);
  assert.equal(s.kills,2);
});

test('orbit · wasp strafes before locking three shots, miner lays a disarmable timed charge',()=>{
  const s=arena();s.p.rocket=30;
  const wasp=enemy(s,'wasp',410,360,{cooldown:.1});
  enemy(s,'miner',780,250,{cooldown:.1});
  run(s,10);
  assert.ok(wasp.y!==360 && wasp.wind>0);
  assert.equal(s.fields[0].kind,'mine');
  assert.ok(s.fields[0].wind>1);
  s.route='mine';s.bounty=2;s.p.hp=5;
  E.step(s,{x:1,dash:true});
  assert.equal(s.p.hp,6);
  assert.equal(s.fields.length,0);
  assert.equal(s.score,600);
  assert.equal(s.report.mines,1);
  run(s,40);
  assert.equal(s.bullets.length,3);
  assert.deepEqual(s.bullets.map(b=>b.a),E.fanAngles(s,{kind:'wasp',a:s.bullets[1].a}));
});

test('orbit · route choice, swap and saved equipment cannot be rerolled or duplicated',()=>{
  const s=gate(4,'tide');
  assert.equal(s.p.hp,s.p.max);
  assert.equal(s.enemies.length,0);
  assert.ok(!s.choices.includes('tide'));
  assert.equal(E.reroll(s),false);
  s.build.rocket=3;s.build.drone=1;
  assert.equal(E.swap(s,'rocket','drone'),false);
  assert.equal(E.swap(s,'rocket','power'),false);
  assert.equal(E.swap(s,'rocket','arc'),true);
  const other=E.restore(E.snapshot(s),'endless');
  assert.deepEqual(other.choices,s.choices);
  assert.equal(other.build.arc,3);
  assert.equal(other.build.rocket,0);
  assert.equal(other.report.damage.gun,1);
  assert.equal(E.swap(other,'arc','rail'),false);
  const route=other.choices[0];
  assert.equal(E.choose(other,route),true);
  assert.equal(other.route,route);
  assert.equal(other.report.damage.gun,0);
  assert.equal(other.status,'run');
  assert.equal(E.choose(other,other.choices[1]),false);
});

test('orbit · damage report clips overkill and boss gates, preserves the actual damage mix',()=>{
  const s=arena('rail');
  enemy(s,'scout',370,360,{hp:14});
  const boss=enemy(s,'boss',800,360,{hp:202,max:300,phase:1});
  enemy(s,'elite',990,360,{hp:100,guard:1});
  E.step(s);
  assert.ok(Math.abs(s.report.damage.rail-16)<1e-6);
  assert.ok(Math.abs(boss.hp-200)<1e-6);
  enemy(s,'scout',670,360,{hp:4});
  shot(s,660,360);E.step(s);
  assert.equal(s.report.damage.gun,4);
  assert.equal(E.impact(s,'rail'),80);
  const restored=E.restore(E.snapshot(s),'endless');
  assert.equal(E.impact(restored,'gun'),20);
});

test('orbit · legacy saves gain new fields without changing old weapons, score or offered cards',()=>{
  const s=E.create('endless',21);
  E.step(s);s.schema=1;s.status='pick';s.cycle=3;s.clock=19;s.score=12345;
  s.build.rocket=0;s.build.drone=3;s.choices=['wing','drone','power'];
  for(const k of ['refit','rerolls','incident','draft','modifier','route','fields','bounty','intercept','report']) delete s[k];
  for(const k of ['blade','rail','arc','frost','contract','focus']) delete s.build[k];
  for(const k of ['rotor','spin','rail','arc','frost','contract','focus']) delete s.p[k];
  for(const e of s.enemies) for(const k of ['slow','bladeHit','face']) delete e[k];
  const restored=E.restore(E.snapshot(s),'endless');
  assert.equal(restored.schema,3);
  assert.equal(restored.score,s.score);
  assert.equal(restored.incident,4);
  assert.deepEqual(E.arsenal(restored),['drone']);
  assert.deepEqual(restored.choices,s.choices);
  assert.ok(E.choose(restored,'drone'));
  assert.equal(restored.build.drone,4);
  E.step(restored);
  assert.ok(E.restore(E.snapshot(restored),'endless'));
});

function eventRun(route,cycle=2) {
  const s=arena();
  s.route=route;s.cycle=cycle;s.clock=4.5;
  s.p.x=640;s.p.rocket=30;
  E.step(s);
  assert.ok(s.events.some(e=>e.type==='incident'&&e.value===route));
  return s;
}

test('orbit · five routes produce different warnings and active fields resume exactly',()=>{
  const rocks=eventRun('meteor');
  assert.equal(rocks.enemies.length,4);
  assert.ok(rocks.enemies.every(e=>e.kind==='rock'&&e.drift>250&&e.warn>1));
  assert.equal(E.dashDelay(rocks),1.875);
  const hive=eventRun('hive');
  assert.deepEqual(hive.enemies.map(e=>e.kind),['nest','wasp']);
  assert.ok(hive.enemies.every(e=>e.warn>.8));
  hive.p.hp=3;hive.bounty=34;
  enemy(hive,'scout',820,360,{hp:1});
  shot(hive,810,360);
  E.step(hive);
  assert.equal(hive.p.hp,4);
  const mines=eventRun('mine'),pulse=eventRun('pulse'),tide=eventRun('tide');
  assert.deepEqual(mines.fields.map(f=>f.kind),['mine','mine','mine']);
  assert.equal(pulse.fields[0].kind,'pulse');
  assert.equal(tide.fields[0].kind,'tide');
  for(const s of [rocks,hive,mines,pulse,tide]) {
    run(s,55);
    assert.ok(s.p.hp===(s===hive?4:6));
    const saved=E.restore(E.snapshot(s),'endless');
    assert.ok(saved);
    run(s,80);run(saved,80);
    assert.deepEqual(saved,s);
  }
  assert.equal(mines.p.hp,5);
  assert.equal(pulse.p.hp,5);
});

test('orbit · pulse locks warning coordinates, tide shots respect the visible safe gap',()=>{
  const pulse=eventRun('pulse',5);
  assert.equal(pulse.fields.length,2);
  assert.notEqual(pulse.fields[0].vertical,pulse.fields[1].vertical);
  for(let i=0;i<130;i++) E.step(pulse,{x:1,y:1});
  assert.equal(pulse.p.hp,6);
  const tide=eventRun('tide');
  const f=tide.fields[0];
  const across=b=>f.vertical?b.y:b.x;
  const warning=E.tidePoints(f);
  run(tide,100);
  assert.ok(tide.bullets.length>10);
  assert.deepEqual(tide.bullets.map(across),warning.map(across));
  assert.ok(tide.bullets.every(b=>Math.abs(across(b)-across(f))>=f.r));
  run(tide,210);
  assert.equal(tide.p.hp,6);
});

test('orbit · reinforcement perks change player combat only along their selected route',()=>{
  const cooldown=[],damage=[];
  for(const route of ['pulse','tide','mine']) {
    const s=arena('rail');s.route=route;s.p.gun=0;
    const target=enemy(s,'rock',480);
    E.step(s);
    cooldown.push(s.p.gun);damage.push(500-target.hp);
  }
  assert.ok(cooldown[0]<cooldown[1] && cooldown[1]===cooldown[2]);
  assert.deepEqual(damage,[57,57*1.25,57]);
});

test('orbit · secondary hazards rotate after cycle four, boss crossfire starts at cycle six',()=>{
  const s=eventRun('meteor',3);
  assert.equal(E.echo(s),'');
  s.cycle=4;
  const hazards=[];
  for(const sector of [0,1,2]) {
    s.sector=sector;
    hazards.push(E.echo(s));
  }
  assert.equal(new Set(hazards).size,3);
  assert.ok(hazards.every(k=>k!=='meteor'&&E.routes[k]));
  s.sector=3;s.cycle=5;
  assert.equal(E.echo(s),'');
  s.cycle=6;s.clock=7;s.incident=0;s.enemies=[];
  const boss=enemy(s,'boss',350);
  E.step(s);
  assert.ok(s.events.some(e=>e.type==='incident'&&e.value===E.echo(s)));
  boss.cooldown=0;
  E.step(s);
  assert.ok(s.events.some(e=>e.type==='incident'&&e.value==='meteor'));
  assert.equal(s.enemies.filter(e=>e.drift).length,5);
});

function advancedBoss(modifier) {
  const s=gate(7,'meteor');
  const labels=s.choices.map((_,i)=>E.modifierAt(s,i));
  assert.deepEqual([...labels].sort(),['escort','mirror','spiral']);
  const i=labels.indexOf(modifier);
  assert.ok(E.choose(s,s.choices[i]));
  assert.equal(s.modifier,modifier);
  s.sector=2;s.clock=E.WAVE;s.p.gun=s.p.rocket=30;
  E.step(s);
  const boss=s.enemies[0];
  assert.equal(boss.kind,'boss');
  boss.warn=0;boss.cooldown=0;
  return {s,boss};
}

test('orbit · mirror beams warn and hit on both sides, dodge survives parallel displacement',()=>{
  const {s,boss}=advancedBoss('mirror');
  boss.phase=3;boss.attack=1;boss.hp=boss.max*.22;
  E.step(s);
  const angles=E.beamAngles(boss);
  assert.equal(angles.length,6);
  assert.equal(angles[4],angles[1]+Math.PI);
  assert.equal(boss.pattern,'beam');
  s.p.x=boss.x+Math.cos(angles[4])*150;
  s.p.y=boss.y+Math.sin(angles[4])*150;
  s.p.inv=0;
  const copy=E.restore(E.snapshot(s),'endless');
  copy.p.y+=190;
  run(s,45);run(copy,45);
  assert.equal(s.p.hp,s.p.max);
  run(s,32);run(copy,32);
  assert.equal(s.p.hp,s.p.max-1);
  assert.equal(copy.p.hp,copy.p.max);
});

test('orbit · spiral ring bullets curve in opposite directions, escort phases bring warned flankers',()=>{
  const {s,boss}=advancedBoss('spiral');
  boss.phase=3;boss.attack=2;boss.hp=boss.max*.22;
  E.step(s);
  assert.ok(boss.turn && boss.pattern==='ring' && boss.wind>0);
  run(s,45);
  assert.equal(s.bullets.length,52);
  const a=s.bullets[0].a,b=s.bullets[26].a;
  E.step(s);
  assert.ok((s.bullets[0].a-a)*(s.bullets[26].a-b)<0);
  const escort=advancedBoss('escort');
  escort.boss.hp=escort.boss.max*.6;
  E.step(escort.s);
  assert.equal(escort.boss.phase,2);
  assert.deepEqual(escort.s.enemies.slice(1).map(e=>e.kind),['wasp','shield']);
  assert.ok(escort.s.enemies.slice(1).every(e=>e.warn>.8));
  const saved=E.restore(E.snapshot(escort.s),'endless');
  assert.equal(saved.modifier,'escort');
  run(escort.s,90);run(saved,90);
  assert.deepEqual(escort.s,saved);
});

// Drive the controller with DOM and frame doubles, without opening a browser.
function controller(initial=[]) {
  const nodes={}, handlers={}, saves=new Map(initial), frames=new Map();
  let now=0,id=0,active=false,latest;
  const listen=(event,fn)=>{ handlers[event]=fn; };
  function element() {
    return {
      style:{},classList:{toggle(){}},children:[],
      addEventListener:listen,setAttribute(k,v){ this[k]=v; },setPointerCapture(){},
      replaceChildren(){ this.children=[]; },
      append(...items){ this.children.push(...items); },
      getBoundingClientRect(){ return {left:0,top:0,width:360,height:640}; }
    };
  }
  for(const [,key] of file('index.html').matchAll(/ id="([a-z]+)"/g)) nodes[key]=element();
  nodes.space.clientWidth=360; nodes.space.clientHeight=640;
  const document={
    hidden:false, getElementById:k=>nodes[k],querySelectorAll:()=>[],
    createElement:element,addEventListener:listen
  };
  const window={
    OrbitEngine:E,OrbitFlight:()=>({reset(){},feedback(){},draw(s){latest=s;}}),
    ArcadeSolo:{active(value){active=value;}},addEventListener:listen
  };
  const context={
    window,document,performance:{now:()=>now},
    localStorage:{getItem:k=>saves.get(k),setItem:(k,v)=>saves.set(k,v),removeItem:k=>saves.delete(k)},
    requestAnimationFrame(fn){frames.set(++id,fn);return id;},
    cancelAnimationFrame(key){frames.delete(key);}
  };
  const tick=()=>{
    assert.equal(frames.size,1);
    const [key,fn]=frames.entries().next().value;
    frames.delete(key);now+=20;fn(now);
  };
  const key=(code,chat=false)=>handlers.keydown({target:{closest:()=>chat},code,preventDefault(){}});
  vm.runInNewContext(file('orbit.js'),context);
  return {nodes,handlers,saves,document,frames,tick,key,get active(){return active;},get state(){return latest;}};
}

test('orbit · controller respects chat, pause events, portrait input, save slots and restart',()=>{
  const ui=controller();
  const {nodes,handlers,saves,document,frames,tick,key}=ui;
  assert.equal(ui.active,false);
  nodes.rules.onclick();assert.equal(nodes.guide.hidden,false);
  nodes.understood.onclick(); nodes.launch.onclick();
  assert.equal(ui.active,true);
  assert.equal(nodes.sky.width,360);
  key('KeyP',true);key('KeyB');key('ArrowRight');tick();
  assert.equal(ui.active,true);
  assert.ok(ui.state.p.y<360);
  handlers.pointerdown({button:0,clientX:80,clientY:80,pointerId:1,preventDefault(){}});
  nodes.sky.onpointermove({pointerId:1,clientX:80,clientY:160});
  tick();assert.ok(ui.state.p.x>640);
  for(const event of ['arcade-pause','blur','visibilitychange']) {
    document.hidden=event==='visibilitychange';
    handlers[event]();
    assert.equal(ui.active,false);
    assert.equal(frames.size,0);
    document.hidden=false;
    nodes.go.onclick();tick();
  }
  key('Escape');
  nodes.back.onclick();
  const saved=saves.get('orbit.short.save');
  assert.equal(E.restore(saved,'short').time,ui.state.time);
  nodes.endless.onclick();nodes.launch.onclick();tick();
  assert.equal(ui.state.mode,'endless');
  assert.equal(saves.get('orbit.short.save'),saved);
  handlers.blur();nodes.back.onclick();nodes.short.onclick();nodes.launch.onclick();
  assert.equal(ui.state.time,E.restore(saved,'short').time);
  handlers.blur();nodes.retry.onclick();nodes.reset.onclick();
  assert.equal(ui.state.time,0);
  assert.ok([...saves.keys()].every(k=>k.startsWith('orbit.')));
});

test('orbit · hangar, upgrade hotkeys and saving a new loadout do not overwrite an existing flight',()=>{
  const ui=controller();
  const {nodes,saves,key,tick}=ui;
  assert.equal(nodes.recipes.children.length,E.links.length);
  nodes.outfit.onclick();
  assert.equal(nodes.hangar.hidden,false);
  assert.equal(nodes.arsenal.children.length,E.bays.length);
  nodes.arsenal.children[E.bays.indexOf('frost')].onclick();
  assert.equal(nodes.arsenal.children[E.bays.indexOf('frost')]['aria-pressed'],'true');
  assert.ok(nodes.synergies.children.length>=2);
  nodes.fit.onclick();
  assert.equal(saves.get('orbit.starter'),'frost');
  nodes.launch.onclick();
  assert.deepEqual(E.arsenal(ui.state),['frost']);
  ui.state.xp=ui.state.need;
  tick();
  assert.equal(ui.active,false);
  assert.equal(nodes.choices.children.length,3);
  assert.equal(nodes.reroll.hidden,false);
  key('KeyR',true);
  assert.equal(ui.state.rerolls,2);
  key('KeyR');
  assert.equal(ui.state.rerolls,1);
  assert.equal(E.restore(saves.get('orbit.short.save'),'short').rerolls,1);
  key('Digit1',true);
  assert.equal(ui.active,false);
  key('Digit1');
  assert.equal(ui.active,true);
  tick();
  key('Escape');nodes.back.onclick();
  const existing=saves.get('orbit.short.save');
  nodes.outfit.onclick();nodes.arsenal.children[E.bays.indexOf('rail')].onclick();
  nodes.fit.onclick();
  assert.equal(existing,saves.get('orbit.short.save'));
  nodes.launch.onclick();
  assert.ok(ui.state.build.frost);
  key('Escape');nodes.retry.onclick();nodes.reset.onclick();
  assert.deepEqual(E.arsenal(ui.state),['rail']);
});

test('orbit · winning a component shows the evolution preview, notice, kit and saved upgrade',()=>{
  const s=arena('prism');
  s.build.prism=4;
  s.xp=s.need;
  E.step(s);
  const ui=controller([['orbit.mode','endless'],['orbit.endless.save',E.snapshot(s)]]);
  const {nodes,saves}=ui;
  assert.equal(nodes.codex.children.length,E.bays.length);
  nodes.launch.onclick();
  const card=nodes.choices.children[s.choices.indexOf('cooler')];
  assert.match(card.className,/ascension/);
  assert.ok(card.children.at(-1).children.some(n=>n.textContent.includes('十字星芒')));
  card.onclick();
  assert.match(nodes.notice.textContent,/进化 · 十字星芒/);
  ui.key('Escape');
  assert.match(nodes.kitname.textContent,/★十字星芒/);
  assert.ok(E.evolved(E.restore(saves.get('orbit.endless.save'),'endless'),'prism'));
});

test('orbit · intermission UI saves refit once, resumes the same routes and starts the selected modifier',()=>{
  const s=gate(7,'pulse');
  s.build.rocket=3;
  const ui=controller([['orbit.mode','endless'],['orbit.endless.save',E.snapshot(s)]]);
  const {nodes,saves,key,tick}=ui;
  nodes.launch.onclick();
  assert.equal(ui.active,false);
  assert.equal(nodes.refit.hidden,false);
  assert.equal(nodes.reroll.hidden,true);
  assert.ok(nodes.choices.children.every(button=>button.children.at(-1).children.some(el=>el.className==='risk')));
  nodes.refit.onclick();
  nodes.arsenal.children[0].onclick();
  nodes.fit.onclick();
  assert.equal(nodes.refit.hidden,true);
  const saved=E.restore(saves.get('orbit.endless.save'),'endless');
  assert.equal(saved.build.drone,3);
  assert.deepEqual(saved.choices,s.choices);
  nodes.back.onclick();nodes.launch.onclick();
  assert.equal(nodes.refit.hidden,true);
  assert.equal(ui.active,false);
  key('Digit2');
  tick();
  assert.equal(ui.active,true);
  assert.equal(ui.state.route,s.choices[1]);
  assert.equal(ui.state.modifier,E.modifierAt(s,1));
  assert.ok(nodes.zone.textContent.includes(E.routes[ui.state.route][0]));
});

test('orbit · terminal mine hit explains the failure, records the score and removes only this save',()=>{
  const s=eventRun('mine');
  s.score=830;s.p.hp=1;
  s.fields[0].wind=E.DT/2;
  const short=E.snapshot(E.create('short',12));
  const ui=controller([['orbit.mode','endless'],['orbit.endless.save',E.snapshot(s)],['orbit.short.save',short]]);
  ui.nodes.launch.onclick();
  ui.tick();
  assert.equal(ui.state.status,'lost');
  assert.equal(ui.nodes.cause.hidden,false);
  assert.match(ui.nodes.cause.textContent,/磁雷/);
  assert.equal(ui.saves.get('orbit.endless.best'),'830');
  assert.ok(!ui.saves.has('orbit.endless.save'));
  assert.equal(ui.saves.get('orbit.short.save'),short);
  assert.equal(ui.active,false);
});

test('orbit · secondary mouse button and second touch dash without releasing movement',()=>{
  for(const pointerType of ['mouse','touch']) {
    const ui=controller(), {nodes,handlers,tick}=ui;
    nodes.launch.onclick();
    const down={pointerId:1,button:0,pointerType,clientX:100,clientY:120,preventDefault(){}};
    handlers.pointerdown(down);
    const drag={...down,clientY:200,button:-1};
    nodes.sky.onpointermove(drag);
    tick();
    if(pointerType==='mouse') nodes.sky.onpointermove({...drag,button:2,buttons:3});
    else handlers.pointerdown({...down,pointerId:2});
    tick();
    assert.match(nodes.dash.textContent,/冷却/);
    assert.ok(ui.state.p.dash>0 && ui.state.p.dx===1);
    if(pointerType==='touch') nodes.sky.onpointerup({pointerId:2});
    for(let i=0;i<12;i++) tick();
    const x=ui.state.p.x;
    tick();
    assert.equal(ui.state.p.dash,0);
    assert.ok(ui.state.p.x>x);
  }
});
