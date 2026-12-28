'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const B=require('../release/public/beacon/engine.js');
const dt=1/60;
function finish(s,useLight=false) {
  for(let k=0;k<60*90&&s.phase==='running';k++){
    B.step(s,dt);
    if(useLight&&s.light===100){
      const at=s.units.find(u=>u.left<360||(B.foes[u.type].elite&&u.d>500));
      if(at)B.flash(s,at.x,at.y);
    }
  }
  assert.notEqual(s.phase,'running','a tide must finish');
}
test('beacon: standalone assets, shared scripts precede the game',()=>{
  const dir=path.join(__dirname,'../release/public/beacon');
  const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  assert.match(html,/<title>灯塔守夜<\/title>/);
  const scripts=Array.from(html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>/g));
  assert.deepEqual(scripts.slice(0,2).map(m=>m[1]),['/chat.js','/solo.js']);
  assert.match(scripts[0][0],/\bdata-chat="public"/);
  assert.match(scripts[0][0],/\bdata-collapse="all"/);
  assert.ok(scripts.every(m=>/\bdefer\b/.test(m[0])));
  assert.match(html,/href="\/"/);
  assert.doesNotMatch(html,/https?:|<script>/);
  for(const [,file] of html.matchAll(/src="([a-z]+\.js)"/g)){
    assert.doesNotThrow(()=>new Function(fs.readFileSync(path.join(dir,file),'utf8')));
  }
  const cover=fs.readFileSync(path.join(dir,'cover.svg'),'utf8');
  assert.match(cover,/viewBox="0 0 1200 900"/);
  assert.doesNotMatch(cover,/<text|<image|<script/);
});
test('beacon: every path reaches the lamp, every pad can cover a lane',()=>{
  assert.equal(B.maps.length,3);
  for(const m of B.maps) {
    assert.ok(m.lines.length>=2);
    const end=m.routes[0].at(-1);
    const water=[];
    for(const line of m.lines){
      const p=B.point(line,line.length);
      assert.deepEqual([p.x,p.y],end);
      assert.ok(line.length>1200);
      for(let d=0;d<line.length;d+=6)water.push(B.point(line,d));
    }
    for(const [x,y] of m.pads){
      const gap=Math.min(...water.map(p=>Math.hypot(x-p.x,y-p.y)));
      assert.ok(gap>50&&gap<Math.min(...B.towers.map(t=>t.range)));
    }
  }
});
test('beacon: purchases, branch lock, maximum level, recycling and insufficient gold',()=>{
  for(let kind=0;kind<4;kind++)for(const p of [1,2]){
    const s=B.create();
    assert.equal(B.build(s,12,kind),false);
    assert.ok(B.build(s,0,kind));
    assert.equal(B.build(s,0,kind),false);
    const t=s.towers[0],base=B.stats(s,t);
    assert.equal(B.upgrade(s,0),false);
    assert.ok(B.upgrade(s,0,p));
    assert.equal(B.upgrade(s,0,3-p),false);
    assert.ok(B.stats(s,t).range>base.range);
    s.gold=0;
    assert.equal(B.upgrade(s,0),false);
    assert.equal(B.build(s,1,0),false);
    s.gold=500;
    assert.ok(B.upgrade(s,0));
    assert.ok(B.stats(s,t).damage>base.damage);
    assert.equal(B.upgrade(s,0),false);
    const before=s.gold;
    assert.ok(B.sell(s,0));
    assert.equal(s.gold,before+Math.floor(t.spent*.8));
    assert.equal(B.sell(s,0),false);
  }
});
test('beacon: targeted light charges, ignores distant units and cannot be spammed',()=>{
  const s=B.create();
  assert.equal(B.flash(s,160,110),false);
  B.launch(s);
  for(let i=0;i<160;i++)B.step(s,dt);
  const hit=s.units[0],other=s.units.find(u=>u.lane!==hit.lane);
  assert.equal(B.flash(s,-1,5),false);
  assert.equal(B.flash(s,hit.x,hit.y),true);
  assert.ok(hit.hp<=0);assert.equal(other.hp,other.max);
  assert.equal(B.flash(s,other.x,other.y),false);
  const light=s.light;
  B.step(s,dt);assert.ok(s.light>light);
  assert.equal(s.flashes,1);
});
test('beacon: frost, vulnerability, stun, pierce and chaining are distinct',()=>{
  function sample(kind,branch){
    const s=B.create();B.build(s,0,kind);B.upgrade(s,0,branch);
    B.launch(s);
    s.queue=Array.from({length:4},()=>({type:'king',lane:0,at:0}));
    for(let i=0;i<60;i++){
      B.step(s,dt);
      if(s.towers[0].cool>0)break;
    }
    return s.units;
  }
  const first=(k,p)=>sample(k,p)[0];
  const a=first(0,1);
  assert.equal(a.max-a.hp,B.stats(B.create(),{kind:0,level:2,path:1}).damage*2);
  assert.equal(sample(0,2).filter(u=>u.hp<u.max).length,2);
  assert.ok(first(1,1).chill>first(1,2).chill);
  assert.ok(first(1,2).brittle>0);
  assert.ok(first(2,2).stun>0);
  assert.equal(first(2,1).stun,0);
  assert.equal(sample(3,1).filter(u=>u.hp<u.max).length,4);
  assert.equal(sample(3,2).filter(u=>u.hp<u.max).length,1);
});
test('beacon: autosave restores an identical fight and rejects malformed slots',()=>{
  const s=B.create(1,'endless');
  B.build(s,0,0);B.launch(s);
  for(let i=0;i<213;i++)B.step(s,dt);
  const t=B.restore(B.save(s));assert.ok(t);
  finish(s);finish(t);assert.equal(B.save(s),B.save(t));
  for(const bad of ['{',null,'[]',B.save({...s,map:97}),B.save({...s,units:[{}]}),B.save({...s,towers:[1]})])
    assert.equal(B.restore(bad),null);
});
test('beacon: undefended lamp falls, finishing state is locked, restart is clean',()=>{
  const s=B.create();
  assert.ok(B.launch(s));assert.equal(B.launch(s),false);
  finish(s);
  assert.equal(s.phase,'lost');assert.equal(s.hp,0);
  assert.equal(B.launch(s),false);assert.equal(B.build(s,5,0),false);
  assert.equal(B.restore(B.save(s)),null);
  const t=B.create();
  assert.equal(t.phase,'ready');assert.equal(t.hp,t.max);
  assert.equal(t.wave,1);assert.equal(t.gold,230);assert.equal(t.units.length,0);
});
function defend(map,mode) {
  const s=B.create(map,mode);
  const order=[[6,4,7,5,2,3,8,11,1,0,9,10],[1,3,4,6,9,10,0,2,5,7,8,11],[7,5,8,9,2,6,3,4,1,0,10,11]][map];
  const towers=order.map((pad,i)=>[pad,(i+(map===2?2:0))%4]);
  const front=towers.slice(0,3);
  const orders=[...front,...front.map(([pad,type])=>[pad,-1,type===1||type===3?2:1]),
    ...front.map(([pad])=>[pad,-1,0]),...towers.slice(3)];
  for(let wave=1;wave<=6;wave++){
    assert.equal(s.wave,wave);
    while(orders.length){
      const [i,k,p]=orders[0];
      if(!(k===-1?B.upgrade(s,i,p):B.build(s,i,k)))break;
      orders.shift();
    }
    const tide=B.plan(s);
    if(wave%3===0)assert.ok(tide.some(u=>u.type===(wave===6?'abyss':'king')));
    assert.ok(B.launch(s));finish(s,true);
    assert.ok(s.hp>0);
    if(s.phase==='reward'){
      assert.deepEqual(B.restore(B.save(s)),{...s,effects:[]});
      const choices=B.offers(s);assert.equal(new Set(choices).size,3);
      assert.equal(B.choose(s,-1),false);assert.ok(B.choose(s,choices[0]));
      assert.equal(B.choose(s,choices[0]),false);
    }
  }
  return s;
}
for(const [map,m] of B.maps.entries()){
  test('beacon: '+m.name+' can win all six waves with earned gold',()=>{
    const s=defend(map,'short');
    assert.equal(s.phase,'won');assert.equal(B.launch(s),false);
  });
}
test('beacon: endless continues beyond the whale, with changing weather',()=>{
  const s=defend(0,'endless');
  assert.equal(s.wave,7);assert.equal(s.phase,'ready');
  assert.equal(new Set([7,8,9,10].map(wave=>B.weather({...s,wave}).text)).size,4);
  B.launch(s);finish(s,true);assert.equal(s.wave,8);
  const t=s.towers.find(Boolean);
  assert.ok(B.stats(s,t).range<B.stats({...s,wave:6},t).range);
});

test('beacon: individual tower priorities select by distance, health and speed',()=>{
  for(const [priority,expected] of ['wisp','king','dart'].entries()){
    const s=B.create();
    B.launch(s);
    s.queue=[{type:'wisp',at:0,lane:0},{type:'king',at:.2,lane:0},{type:'dart',at:.6,lane:0}];
    for(let i=0;i<68;i++)B.step(s,dt);
    assert.equal(B.retarget(s,0),false);
    B.build(s,0,0);
    for(let i=0;i<priority;i++)assert.ok(B.retarget(s,0));
    B.step(s,dt);
    assert.deepEqual(s.units.filter(u=>u.hp<u.max).map(u=>u.type),[expected]);
    assert.equal(B.restore(B.save(s)).towers[0].priority,priority);
  }
});

// Small fixtures use the normal spawn/attack code, with hand-placed enemies for geometry checks.
function scenario(types,options={}){
  const s=B.create(options.map??0,'endless',options);
  s.wave=options.wave??1;
  assert.ok(B.launch(s));
  s.queue=types.map((type,i)=>({type,lane:i%2,at:0}));
  B.step(s,dt);
  return s;
}
function position(s,u,d,lane=0){
  const line=B.maps[s.map].lines[lane];
  Object.assign(u,{lane,d,left:line.length-d},B.point(line,d));
}
function advance(s,seconds){
  for(let j=0;j<Math.round(60*seconds)&&s.phase==='running';j++)B.step(s,dt);
}
test('beacon: free and daily forecasts are stable, vary by seed and retain all six formations',()=>{
  const a=B.create(2,'endless',{seed:20261219,day:20261219});
  const b=B.restore(B.save(a));
  const c=B.create(2,'endless',{seed:20261220,day:20261220});
  const groups=new Set(),weather=new Set(),bosses=[];
  let changed=0;
  for(let n=1;n<=24;n++){
    a.wave=b.wave=c.wave=n;
    const p=B.plan(a),f=B.forecast(a);
    assert.deepEqual(p,B.plan(b));
    assert.deepEqual(f,B.forecast(b));
    assert.deepEqual(B.contract(a),B.contract(b));
    if(n>=7&&n<=12)groups.add(p.slice(0,8).map(e=>e.type).join());
    if(n>=11&&n<=16)weather.add(B.weather(a).id);
    if(B.boss(a))bosses.push(B.boss(a));
    if(JSON.stringify(p)!==JSON.stringify(B.plan(c)))changed++;
    assert.equal(f.lanes.reduce((n,x)=>n+x.count,0),p.length);
    assert.ok(p.every((u,i)=>B.foes[u.type]&&u.lane>=0&&u.lane<3&&(!i||p[i-1].at<=u.at)));
    assert.deepEqual(B.plan(a),p);
  }
  assert.equal(groups.size,6);
  assert.equal(weather.size,6);
  assert.deepEqual(bosses,['abyss','kraken','wyrm','abyss']);
  assert.ok(changed>10);
});
test('beacon: bounty adds a visible escort, pays only on a clean defense and cannot change mid-wave',()=>{
  for(const clean of [true,false]){
    const s=B.create(0,'endless',{seed:45456});
    assert.equal(B.toggleBounty(s),false);
    s.wave=5;
    const before=B.plan(s).length,job=B.contract(s);
    assert.ok(B.toggleBounty(s));
    const f=B.forecast(s);
    assert.equal(f.total,before+job.number);assert.equal(f.lanes[job.lane].bounty,true);
    assert.ok(B.launch(s));assert.equal(B.toggleBounty(s),false);
    assert.equal(s.queue.filter(u=>u.bounty).length,job.number);
    const saved=B.restore(B.save(s));
    assert.equal(saved.bounty,true);
    assert.deepEqual(B.forecast(saved),f);
    // Resolve the last enemy either by a finishing shot or by letting it through.
    s.queue=[{type:'dart',at:0,lane:0}];B.step(s,dt);
    position(s,s.units[0],B.maps[0].lines[0].length-.1);
    if(clean)assert.ok(B.flash(s,970,500));
    B.step(s,dt);
    assert.equal(s.phase,'ready');
    assert.equal(s.bonus,clean?job.prize:0);assert.equal(s.bounties,Number(clean));
    assert.equal(s.payout,38+5*4+s.bonus);assert.equal(s.bounty,false);
  }
});
test('beacon: regrouping preserves tower identities and investments, repairs are limited to setup',()=>{
  const s=B.create(0,'endless');
  B.build(s,2,0);B.build(s,3,1);B.upgrade(s,2,1);
  const t=s.towers[2],gold=s.gold;
  assert.ok(B.move(s,2,3));assert.equal(s.towers[3],t);
  assert.ok(B.move(s,3,5));assert.equal(s.towers[5],t);
  assert.equal(s.towers[3],null);assert.equal(s.gold,gold);
  assert.equal(B.move(s,0,5),false);assert.equal(B.move(s,5,55),false);
  assert.equal(B.repair(s),false);
  s.hp=6;
  assert.equal(B.repair(s),false);
  s.gold=200;const price=B.repairCost(s);
  assert.ok(B.repair(s));assert.equal(s.gold,200-price);assert.equal(s.hp,9);
  assert.ok(B.repairCost(s)>price);
  B.launch(s);
  assert.equal(B.repair(s),false);assert.equal(B.move(s,5,2),false);
});
test('beacon: forging is an endless upgrade, grows in price and refunds its actual investment',()=>{
  const s=B.create(0,'endless');s.gold=5000;
  B.build(s,4,3);B.upgrade(s,4,2);B.upgrade(s,4);
  const t=s.towers[4];assert.equal(B.forge(s,4),false);
  s.wave=7;const before=B.stats(s,t),price=B.forgeCost(t);
  s.mode='short';assert.equal(B.forge(s,4),false);s.mode='endless';
  const funds=s.gold;
  assert.ok(B.forge(s,4));assert.equal(s.gold,funds-price);assert.ok(B.forgeCost(t)>price);
  assert.ok(B.stats(s,t).damage>before.damage);
  assert.ok(B.forge(s,4));assert.equal(t.star,2);
  const saved=B.restore(B.save(s));assert.deepEqual(saved.towers,s.towers);
  const refund=B.refund(t),balance=s.gold;
  B.sell(s,4);assert.equal(s.gold,balance+refund);assert.ok(s.gold<5000);
});
test('beacon: manual focus takes precedence in range and clears when the target dies',()=>{
  const s=scenario(['crab','dart','king']);
  const [a,b,c]=['crab','dart','king'].map(type=>s.units.find(u=>u.type===type));
  position(s,a,240);position(s,b,190);position(s,c,1200);
  assert.ok(B.build(s,0,0));
  assert.equal(B.focus(s,500),false);assert.ok(B.focus(s,b.id));B.step(s,dt);
  assert.ok(b.hp<b.max);assert.equal(a.hp,a.max);
  assert.ok(B.focus(s,c.id));s.towers[0].cool=0;B.step(s,dt);
  assert.ok(a.hp<a.max);
  B.focus(s,b.id);B.flash(s,b.x,b.y);
  assert.equal(s.focus,0);
});
test('beacon: three lenses use distinct geometry, conserve missed shots and survive reload',()=>{
  const s=scenario(['king','king','king'],{lens:1});
  const [a,b,c]=s.units;
  Object.assign(a,{x:640,y:422});Object.assign(b,{x:130,y:422});Object.assign(c,{x:640,y:500});
  assert.equal(B.setLens(s,2),false);
  assert.equal(B.flash(s,NaN,550),false);
  assert.equal(B.flash(s,1000,650),false);assert.equal(s.light,100);
  assert.ok(B.flash(s,440,422));
  assert.ok(a.hp<a.max&&b.hp<b.max);assert.equal(c.hp,c.max);
  const moon=scenario(['king'],{lens:2});
  position(moon,moon.units[0],155);
  assert.ok(B.flash(moon,140,110));advance(moon,1);
  assert.equal(moon.units[0].wet,true);
  const twin=B.restore(B.save(moon));assert.deepEqual(twin.zones,moon.zones);
  advance(moon,5.1);advance(twin,5.1);
  assert.equal(moon.zones.length,0);assert.equal(B.save(twin),B.save(moon));
  const ready=B.create();
  assert.ok(B.setLens(ready,1));assert.equal(B.setLens(ready,3),false);assert.equal(ready.lens,1);
});
test('beacon: a shell hatches on tower death, while a lens seals it',()=>{
  const s=scenario(['shell']);
  position(s,s.units[0],160);s.units[0].hp=1;B.build(s,0,0);B.step(s,dt);
  assert.deepEqual(s.units.map(u=>u.type),['fry','fry']);
  assert.equal(s.kills,1);
  const sealed=scenario(['shell']);position(sealed,sealed.units[0],160);
  assert.ok(B.flash(sealed,140,110));B.step(sealed,dt);
  assert.equal(sealed.phase,'ready');assert.equal(sealed.kills,1);assert.equal(sealed.units.length,0);
});
test('beacon: medusae heal nearby allies and slowing an eel cancels its burst',()=>{
  const s=scenario(['bell','crab','crab']);
  const [bell,near,far]=s.units;
  position(s,bell,120);position(s,near,162);position(s,far,700);
  near.hp=far.hp=15;bell.heal=.01;B.step(s,dt);
  assert.ok(near.hp>15);assert.equal(far.hp,15);
  const e=scenario(['eel']);const eel=e.units[0];
  position(e,eel,550);B.step(e,dt);assert.ok(eel.haste>0);
  eel.chill=.4;eel.slow=1;B.step(e,dt);assert.equal(eel.haste,0);
});
test('beacon: boss casts have visible windup, distinct effects and a light counter',()=>{
  for(const [i,type] of ['abyss','kraken','wyrm'].entries()){
    const s=scenario([type],{wave:(i+1)*6});
    const u=s.units[0];position(s,u,842);u.hp=u.max*.8;B.step(s,dt);
    assert.equal(u.charge,B.warningTime);
    const clone=B.restore(B.save(s));
    const target=clone.units[0],before=target.hp;
    assert.ok(B.flash(clone,target.x,target.y));
    assert.ok(target.hp<=before-.12*u.max);
    assert.equal(target.charge,0);assert.equal(clone.interrupts,1);assert.equal(clone.light,25);
    advance(clone,3.1);assert.equal(clone.units.length,1);assert.equal(target.haste,0);
    advance(s,3.1);
    if(i===0)assert.ok(u.haste>0);
    if(i===1)assert.equal(s.units.filter(x=>x.type==='eel').length,3);
    if(i===2)assert.ok(u.hp>before);
  }
});
test('beacon: overlapping stun cannons cannot lock the lane indefinitely',()=>{
  const s=scenario(['crab'],{wave:30});
  s.gold=1e5;s.perks[0]=20;
  for(const i of [4,6,7,8]){
    B.build(s,i,2);B.upgrade(s,i,2);B.upgrade(s,i);
  }
  const u=s.units[0];u.hp=u.max=1e8;position(s,u,960);
  advance(s,5);
  assert.ok(u.d>1060);
  finish(s);assert.equal(s.leaks,1);
});
test('beacon: reward redraw is paid, unique, deterministic, persisted and limited to once',()=>{
  const s=B.create(1,'endless',{seed:90433});s.wave=9;s.phase='reward';
  const first=B.offers(s),gold=s.gold;
  assert.equal(new Set(first).size,3);
  assert.ok(B.redraw(s));assert.equal(s.gold,gold-B.redrawCost);
  const next=B.offers(s);assert.ok(first.every(i=>!next.includes(i)));
  const saved=B.restore(B.save(s));
  assert.deepEqual(B.offers(saved),next);
  assert.equal(B.redraw(saved),false);assert.equal(B.choose(saved,first[0]),false);
  assert.ok(B.choose(saved,next[0]));assert.equal(saved.rerolled,false);assert.equal(saved.wave,10);
});
test('beacon: combination perks reward mixed placement and energized lightning',()=>{
  const s=B.create();s.perks[6]=1;B.build(s,6,0);
  const t=s.towers[6],base=B.stats(s,t);
  B.build(s,7,0);assert.equal(B.stats(s,t).flag,false);
  B.build(s,0,1);B.move(s,0,7);
  assert.equal(B.stats(s,t).flag,true);assert.ok(B.stats(s,t).damage>base.damage);
  const damage=chill=>{
    const a=scenario(['king']);a.perks[7]=1;
    const u=a.units[0];position(a,u,165);u.chill=chill;u.slow=1;
    B.build(a,0,3);B.step(a,dt);return u.max-u.hp;
  };
  assert.ok(damage(.4)>damage(0)*1.7);
});
test('beacon: migrating an old mid-wave save keeps all sent units and the original queue',()=>{
  const legacy={
    version:1,map:0,mode:'endless',phase:'running',wave:8,hp:9,max:10,gold:268,light:90,
    time:123,elapsed:2,sent:1,kills:124,leaks:1,flashes:8,perks:[0,0,0,1,0,0],
    towers:Array(12).fill(null),queue:[{type:'king',lane:0,at:0},{type:'dart',lane:1,at:3}],
    units:[{type:'king',lane:0,d:90,hp:900,max:960,blink:0,stun:0,slow:0,chill:0,brittle:0}]
  };
  legacy.towers[4]={kind:2,level:2,path:1,priority:2,spent:190,cool:0,angle:0};
  const s=B.restore(JSON.stringify(legacy));assert.ok(s);assert.equal(s.version,2);
  assert.deepEqual(s.queue,legacy.queue);assert.equal(s.towers[4].star,0);
  assert.equal(s.perks.length,B.perks.length);assert.equal(s.units[0].id,1);
  advance(s,1.1);assert.equal(s.sent,2);assert.equal(s.serial,2);assert.ok(B.restore(B.save(s)));
  assert.equal(B.restore(B.save({...s,queue:[]})),null);
  assert.equal(B.restore(B.save({...s,lens:17})),null);
});

test('beacon: finishing a short watch can enter endless without paying the sixth tide twice',()=>{
  assert.equal(B.continueEndless(B.create()),false);
  const s=defend(0,'short');
  const keep=structuredClone(s);
  assert.ok(B.continueEndless(s));assert.equal(B.continueEndless(s),false);
  assert.equal(s.phase,'reward');assert.equal(s.mode,'endless');assert.equal(s.day,0);
  assert.equal(s.gold,keep.gold);assert.equal(s.kills,keep.kills);assert.deepEqual(s.towers,keep.towers);
  const saved=B.restore(B.save(s));
  assert.ok(B.choose(saved,B.offers(saved)[0]));
  assert.equal(saved.wave,7);assert.ok(B.launch(saved));finish(saved,true);assert.equal(saved.wave,8);
});
test('beacon: mid-route portals are forecast, can be sealed with any lens, and stay sealed after restoring',()=>{
  for(const lens of [0,1,2]){
    const s=B.create(2,'endless',{lens,seed:20261219});
    assert.equal(B.rift(s),null);s.wave=13;
    const f=B.forecast(s);assert.ok(f.gate&&f.shortcuts>0);
    assert.ok(B.launch(s));
    const first=s.queue.findIndex(u=>u.rift);
    assert.ok(first>0);
    s.sent=first;s.elapsed=s.queue[first].at;
    const sealed=B.restore(B.save(s));
    assert.ok(B.flash(sealed,f.gate.x,f.gate.y));
    assert.ok(sealed.riftClosed);assert.equal(sealed.seals,1);
    const twin=B.restore(B.save(sealed));
    B.step(twin,dt);B.step(s,dt);
    assert.ok(s.units[0].d>=f.gate.d);
    assert.ok(twin.units[0].d<8);assert.equal(B.forecast(twin).shortcuts,0);
    assert.equal(twin.units[0].lane,s.units[0].lane);
  }
});
test('beacon: a forged mortar saves and resolves its delayed explosion exactly once',()=>{
  const s=scenario(['king'],{wave:14});s.gold=5000;
  B.build(s,0,2);B.upgrade(s,0,1);B.upgrade(s,0);B.forge(s,0);
  position(s,s.units[0],165);B.step(s,dt);
  const u=s.units[0],hp=u.hp;
  assert.equal(s.zones.length,1);assert.equal(s.zones[0].kind,'echo');
  const twin=B.restore(B.save(s));
  advance(twin,.65);advance(s,.65);
  assert.ok(u.hp<hp);assert.equal(s.zones.length,0);assert.equal(B.save(twin),B.save(s));
  const after=u.hp;advance(s,.4);assert.equal(u.hp,after);
});

// Narrow contract for shared keyboard / pause integration. Canvas calls are stubbed, no browser is opened.
for(const shared of [true,false])
test(shared?'beacon: shared menu identifies cooperation':'beacon: notebook, chat and blur do not steal keys or advance the paused run',()=>{
  const vm=require('node:vm');
  const read=name=>fs.readFileSync(path.join(__dirname,'../release/public/beacon',name),'utf8');
  const noop=()=>{},listeners={},storage=new Map();
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},
    {get:(o,key)=>o[key]??noop});
  class Element {
    children=[];dataset={};style={setProperty:noop};classList={toggle:noop,add:noop,remove:noop};
    append(child){this.children.push(child)}
    replaceChildren(){this.children=[]}
    set innerHTML(value){this.children=Array.from(value.matchAll(/<canvas/g),()=>new Element())}
    get firstChild(){return this.children[0]}
    get firstElementChild(){return this.firstChild}
    getContext(){return ctx}
    getBoundingClientRect(){return {width:1080,height:660,left:0,top:0}}
    setAttribute(){}
    focus(){}
    addEventListener(){}
    querySelectorAll(q){return q==='[data-cost]'?this.children.filter(el=>el.dataset.cost):this.children}
    showModal(){this.open=true}
    close(){this.open=false}
    click(){if(!this.disabled)this.onclick()}
  }
  const el=Object.fromEntries([...read('index.html').matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
  const aside=new Element(),listen=(k,fn)=>{listeners[k]=fn};
  const modes=['short','endless'].map(mode=>Object.assign(new Element(),{dataset:{mode}}));
  let draw,playing=false,now=0;
  const sandbox=vm.createContext({
    performance:{now:()=>now},requestAnimationFrame:fn=>{draw=fn;return 1},cancelAnimationFrame:noop,
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    window:{addEventListener:listen,scrollTo:noop,ArcadeSolo:{active:on=>{playing=on}}},
    document:{body:new Element(),addEventListener:listen,createElement:()=>new Element(),getElementById:id=>el[id],
      querySelector:q=>q==='script[data-shared]'?(shared?{}:null):aside,querySelectorAll:()=>modes}
  });
  for(const js of ['engine.js','art.js','game.js'])vm.runInContext(read(js),sandbox,{filename:js});
  assert.equal(el.watchMode.textContent,shared?'协 作':'单 人');
  if(shared)return;
  assert.match(read('index.html'),/<link rel="icon" href="\/mark\.svg">/);
  assert.match(read('../mark.svg'),/<svg\b/);
  assert.ok(read('cover.svg').includes('<svg'));
  const save=()=>JSON.parse(storage.get('beacon.watch'));
  modes[1].click();el.daily.click();el.start.click();
  assert.equal(playing,true);assert.equal(save().seed,save().day);
  el.lens.click();el.options.children[2].click();assert.equal(save().lens,2);
  el.pads.children[6].click();
  for(const [key,target] of [['b',{}],['1',{id:'arcade-chat'}],['1',{tagName:'INPUT'}],['1',{isContentEditable:true}]]){
    listeners.keydown({key,composedPath:()=>[target],preventDefault:()=>assert.fail('must preserve shared key')});
  }
  assert.equal(save().gold,230);
  listeners.keydown({key:'1',composedPath:()=>[],preventDefault:noop});
  assert.equal(save().towers[6].kind,0);
  el.launch.click();draw(now+=100);listeners['arcade-pause']();
  assert.equal(playing,false);assert.equal(el.wake.hidden,false);assert.ok(!el.modal.open);
  const time=save().time;
  draw(now+=5000);el.wake.click();draw(now+=50);listeners.blur();
  assert.ok(save().time>time&&save().time<time+.1);
  assert.equal(playing,false);assert.equal(el.wake.hidden,false);
  el.wake.click();el.pause.click();el.options.children[3].click();assert.equal(playing,false);
  el.resume.click();assert.equal(save().phase,'running');assert.equal(el.wake.hidden,false);
  el.wake.click();assert.equal(playing,true);
  for(const key of storage.keys())assert.ok(key.startsWith('beacon.'));
});
