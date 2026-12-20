'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dir = path.resolve(__dirname, '../release/public/glide');
const F = require(path.join(dir, 'flight.js'));
const read = name => fs.readFileSync(path.join(dir,name), 'utf8');

function advance(s, input, n) {
  for(let i=0;i<n;i++) F.tick(s,input);
  return s;
}

// Use the same discrete directions as a keyboard, reacting every 200 ms.
function pilot(s, gold=false, threshold=100) {
  const g=F.currentGate(s);
  const h=g.holes[gold && g.holes.length===2 ? 1 : 0];
  const time=Math.max(.18,(g.z-s.z)/s.speed*.78);
  const press=v=>Math.abs(v)<.29 ? 0 : Math.sign(v);
  return {
    x:press(((h.x-s.x)/time-s.wind)/45),
    y:press(((h.y-s.y)/time+1.9)/29),
    boost:s.lift>threshold
  };
}
function fly(s,target,gold,threshold) {
  let input;
  for(let i=0;i<40000&&s.next<target&&s.state==='flying';i++){
    if(i%24===0)input=pilot(s,gold,threshold);
    F.tick(s,input);
  }
  return s;
}
function cross(i, index=0, offset=0, combo=0) {
  const g=F.gate(i),h=g.holes[index];
  const s=Object.assign(F.create(),{x:h.x+h.r*offset,y:h.y,z:g.z-.15,next:i,lift:40,combo});
  const e=F.tick(s,{});
  return {s,e};
}

// Place the wing immediately before the current gate. Useful for borders
// and reward rules; route playability is tested separately with real controls.
function touch(s, index=0, offset=0) {
  const g=F.currentGate(s), h=g.holes[index];
  Object.assign(s,{x:h.x+h.r*offset,y:h.y,z:g.z-.12,vx:0,vy:0});
  return F.tick(s,{});
}

test('glide — entry uses the shared scripts in order and self-contained assets',()=>{
  const html=read('index.html');
  assert.match(html,/<title>云海滑翔<\/title>/);
  assert.match(html,/href="\/"/);
  assert.match(html,/src="\/chat.js" data-chat="public"/);
  assert.doesNotMatch(html,/ on\w+=|<script[^>]*>\s*[^<\s]|https?:\/\//i);
  const scripts=Array.from(html.matchAll(/<script defer src="([^"]+)"/g),m=>m[1]);
  assert.deepEqual(scripts,['/chat.js','/solo.js','routes.js','flight.js','sky.js','game.js']);
  for(const src of scripts.slice(2)) new vm.Script(read(src));
  assert.doesNotMatch(read('cover.svg'),/<text|<image|<script/i);
});

test('glide — projection stays finite through resize, moving rings and every livery',()=>{
  // Validate paint commands without a browser, a native canvas package or pixels.
  const layers=[];
  function surface(){
    const tracker={depth:0,draws:0};
    layers.push(tracker);
    const context=new Proxy({
      save(){tracker.depth++;},
      restore(){assert.ok(--tracker.depth>=0);}
    },{get(obj,key){
      if(key in obj)return obj[key];
      return (...args)=>{
        for(const a of args)if(typeof a==='number')assert.ok(Number.isFinite(a));
        if(key==='drawImage')tracker.draws++;
        if(key==='arc')assert.ok(args[2]>=0);
        if(key==='ellipse')assert.ok(args[2]>=0&&args[3]>=0);
        if(key.endsWith('Gradient'))return {addColorStop(){}};
      };
    }});
    return {width:816,height:272,getContext:()=>context};
  }
  const env={GlideFlight:F,document:{createElement:surface}};
  vm.runInNewContext(read('sky.js'),env);
  const output=surface(), paint=env.GlideScene(output);
  for(const [w,h] of [[1920,1080],[2560,1440],[390,844],[844,390],[1280,0]]){
    paint.resize(w,h,1);
    assert.ok(output.width>0&&output.height>0);
    paint.draw(F.create(),1,true);
  }
  paint.resize(1280,720,1);
  for(const [i,next] of [19,20,22,40,64,85].entries()){
    const s=Object.assign(F.create('trip',416),{next,route:next<20?'start':'ridge',
      time:next*2,wind:-8,draft:.5,boosting:true,dive:F.diveDepth});
    const g=F.currentGate(s);
    Object.assign(s,{z:g.z-60,x:g.holes[0].x+16,y:g.holes[0].y});
    const before={...s};
    paint.celebrate(g.holes[0].type);
    paint.draw(s,i+2,false,F.aim(s),i);
    paint.preview(surface(),i);
    assert.deepEqual(s,before);
  }
  assert.ok(layers[0].draws>0);
  assert.ok(layers.every(layer=>layer.depth===0));
});

test('glide — diving converts altitude to speed, lift and momentum persist',()=>{
  const dive=advance(F.create(),{y:-1,x:1},120);
  const climb=advance(F.create(),{y:1},120);
  assert.ok(dive.speed>climb.speed && dive.y<climb.y);
  assert.ok(climb.lift<dive.lift);
  const before=dive.x;
  F.tick(dive,{});
  assert.ok(dive.x>before);
  advance(dive,{},160);
  assert.ok(Math.abs(dive.vx)<1);
  const rush=advance(F.create(),{boost:true},120);
  assert.ok(rush.speed>dive.speed && rush.lift<climb.lift);
});

test('glide — quick taps trim the line, releasing coasts and counter-steering bites',()=>{
  const tap=advance(F.create(),{x:1},12);
  advance(tap,{},72);
  assert.ok(tap.x>2 && tap.x<4);
  const bank=advance(F.create(),{x:1},120);
  const coast=advance({...bank},{},60),reverse=advance({...bank},{x:-1},12);
  assert.ok(coast.x-bank.x>4 && coast.x-bank.x<6);
  assert.ok(coast.vx>0 && coast.vx<1);
  assert.ok(reverse.vx<0 && reverse.x>bank.x);
  const left=advance(F.create(),{x:-1},120);
  assert.equal(left.x,-bank.x);
});

test('glide — release marker predicts the crossing through crosswind, lift and turbo',()=>{
  for(const i of [0,5,9,21,34,58,82,98]){
    const s=F.create('trip',88);
    s.next=i;
    const g=F.currentGate(s),h=g.holes[0];
    Object.assign(s,{x:h.x+1,y:h.y+6,z:g.z-114,vy:18,vx:-34,speed:64,
      draft:i%2?1.1:0,turbo:i%2?.7:0});
    const before={...s},path=F.aim(s);
    assert.deepEqual(s,before);
    let e;
    for(let j=0;!e && j<720;j++) e=F.tick(s,{});
    assert.ok(Math.abs(s.time-path.t)<=F.step+1e-7);
    assert.ok(Math.abs(s.x-path.x)<.12 && Math.abs(s.y-path.y)<.12);
    assert.equal(e.type,path.ratio>1?'miss':path.h.type);
    assert.equal(!!e.perfect,path.ratio<=.42);
  }
});

test('glide — swoops reward sustained descent and a timely pull, not repeated taps',()=>{
  const shallow=advance(F.create(),{y:-1},50);
  advance(shallow,{y:1},12);
  assert.equal(shallow.swoops,0);
  const dive=advance(F.create('trip'),{y:-1},90);
  assert.equal(dive.dive,F.diveDepth);
  assert.deepEqual(F.restore(JSON.parse(JSON.stringify(dive))),dive);
  const late=advance({...dive},{},160);
  advance(late,{y:1},12);
  assert.equal(late.swoops,0);
  const s=advance({...dive},{y:1},18);
  assert.equal(s.swoops,1);
  assert.ok(s.turbo>.9 && s.spent && s.boosting);
  const held=advance({...s},{boost:true},40);
  const released=advance({...s},{},40);
  assert.equal(held.lift,released.lift);
  assert.equal(held.speed,released.speed);
  advance(s,{y:-1},90);
  advance(s,{y:1},12);
  assert.equal(s.swoops,1);
  Object.assign(s,{z:177.95,y:86,x:0});
  F.tick(s,{});
  assert.equal(s.spent,false);
  advance(s,{y:-1},90);
  advance(s,{y:1},12);
  assert.equal(s.swoops,2);
});

test('glide — fork grants exactly one opening, thermal and gold rewards differ',()=>{
  const hot=cross(5), gold=cross(5,1);
  assert.equal(hot.e.type,'lift');
  assert.equal(gold.e.type,'gold');
  assert.equal(gold.s.hits,1);
  assert.ok(hot.s.lift>gold.s.lift+20);
  assert.ok(gold.s.turbo>0 && hot.s.draft>0);
  assert.equal(gold.e.points,hot.e.points*2);
  assert.ok(gold.e.bonus>hot.e.bonus);
  advance(hot.s,{},90); advance(gold.s,{},90);
  assert.ok(hot.s.vy>10 && gold.s.vy<0 && gold.s.speed>hot.s.speed);
});

test('glide — precision, combo tiers, upper bound and miss reset',()=>{
  const center=cross(0), rim=cross(0,0,.93), miss=cross(0,0,1.01,8);
  assert.ok(center.e.perfect && !rim.e.perfect);
  assert.equal(center.e.points,2*rim.e.points);
  assert.equal(cross(1,0,0,3).e.mult,2);
  assert.equal(cross(2,0,0,25).e.mult,5);
  assert.equal(miss.e.type,'miss');
  assert.equal(miss.s.combo,0);
  assert.equal(miss.s.bonus,0);
});

test('glide — fixed course can be completed, timed and restarted',()=>{
  const calm=fly(F.create(),20);
  const quick=fly(F.create('race',238),20,true,60);
  for(const s of [calm,quick]){
    assert.equal(s.state,'won');
    assert.equal(s.next,20);
    assert.equal(s.z,F.length);
    assert.ok(s.hits>=17 && s.time>30 && s.time<65);
    assert.ok(F.result(s)<s.time);
    const snapshot={...s};
    advance(s,{y:-1},120);
    assert.deepEqual(s,snapshot);
  }
  assert.ok(F.result(quick)<F.result(calm));
  assert.deepEqual(F.create('race',944),F.create());
  assert.equal(F.create().hits,0);
});

test('glide — medal thresholds use the same hundredths as the results screen',()=>{
  assert.equal(F.medal(28.003),'金翼');
  assert.equal(F.medal(28.01),'银翼');
  assert.equal(F.medal(36.01),'铜翼');
  assert.equal(F.medal(47.01),'完赛');
});

test('glide — sea impact and running out of lift both terminate flight',()=>{
  const crash=advance(F.create(),{y:-1},480);
  assert.equal(crash.state,'sea');
  assert.equal(crash.y,0);
  const idle=advance(F.create(),{},7200);
  assert.equal(idle.state,'empty');
  assert.equal(idle.lift,0);
  assert.ok(idle.z<F.length);
  assert.equal(F.restore(crash),null);
});

test('glide — expedition changes valleys, saves mid-turn and resumes deterministically',()=>{
  const s=fly(F.create('trip',416),21,false,65);
  advance(s,{x:1},20);
  assert.equal(s.state,'flying');
  assert.ok(s.z>F.length && s.wind!==0);
  assert.notDeepEqual(F.currentGate(s,3),F.currentGate({...s,seed:418},3));
  const copy=F.restore(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(copy,s);
  for(const v of [copy,s])fly(v,82,false,65);
  assert.deepEqual(copy,s);
  assert.equal(s.next,82);
  assert.ok(F.score(s)>s.z && s.hits>70);
  assert.equal(F.restore({...s,next:-1}),null);
  assert.equal(F.restore({...s,x:Infinity}),null);
  assert.equal(F.restore({...s,lift:0}),null);
  assert.equal(F.restore({...s,points:1e12}),null);
  assert.equal(F.restore({...s,turbo:19}),null);
  assert.equal(F.restore(F.create()),null);
});

test('glide — valley passes branch on the ring flown through and reset just the objective',()=>{
  const initial=F.create('trip',2);
  for(let j=0;j<19;j++)touch(initial);
  const wind={...initial},ridge={...initial},miss={...initial};
  const fork=F.currentGate(initial);
  assert.equal(fork.choice,true);
  assert.ok(fork.holes[0].x<0 && fork.holes[1].x>0);
  assert.equal(touch(wind).route,'wind');
  assert.equal(touch(ridge,1).route,'ridge');
  const e=touch(miss,0,-2);
  assert.equal(e.type,'miss');
  assert.equal(miss.route,'wind');
  assert.equal(miss.combo,0);
  for(const state of [wind,ridge]){
    assert.equal(state.next,20);
    assert.equal(state.combo,20);
    assert.equal(state.progress,0);
    assert.equal(state.guard,true);
    assert.deepEqual(F.restore(state),state);
  }
  assert.ok(F.currentGate(wind).holes[0].r>F.currentGate(ridge).holes[0].r);
  assert.ok(F.conditions(ridge).drain>F.conditions(wind).drain);
  assert.ok(F.conditions(ridge).cruise>F.conditions(wind).cruise);
  assert.equal(touch(ridge).points,touch(wind).points*2);
  for(let j=1;j<20;j++)touch(ridge,0);
  assert.equal(ridge.ridges,1);
  assert.equal(ridge.route,'wind');
});

test('glide — a task awards once, feathers never stack and either hazard can consume one',()=>{
  const s=F.create('trip',0);
  const goal=F.task(s).goal;
  for(let i=0;i<goal-1;i++)assert.equal(touch(s).task,undefined);
  const score=s.points, earned=touch(s);
  assert.equal(earned.task,true);
  assert.equal(s.points,score+earned.points+1500);
  assert.equal(touch(s).task,undefined);
  assert.equal(s.tasks,1);
  for(const danger of [{lift:.001},{y:.001,vy:-12}]){
    const unsafe={...s,...danger};
    const e=F.tick(unsafe,{});
    assert.equal(e.rescue,true);
    assert.equal(unsafe.state,'flying');
    assert.equal(unsafe.combo,0);
    assert.ok(unsafe.lift>=42 && unsafe.y>=36);
    assert.equal(unsafe.guard,false);
    assert.deepEqual(F.restore(unsafe),unsafe);
    Object.assign(unsafe,danger);
    F.tick(unsafe,{});
    assert.equal(unsafe.state,danger.lift?'empty':'sea');
  }
  for(let j=s.next;j<31;j++)touch(s);
  assert.equal(s.tasks,2);
  assert.equal(s.guard,true);
  F.tick(Object.assign(s,{lift:.001}),{});
  assert.equal(s.rescues,1);
  assert.equal(s.guard,false);
});

test('glide — geometry stays bounded, fork lanes remain distinct, and mission types rotate',()=>{
  const kinds=new Set();
  for(const seed of [0,57,416,0xffffffff]) for(const route of ['wind','ridge']){
    const s=F.create('trip',seed);
    for(let sector=0;sector<13;sector++){
      s.route=sector?route:'start';s.next=sector*20;
      const goal=F.task(s);
      kinds.add(goal.kind);
      let last=sector*F.gates*F.spacing+(sector?40:0),gold=0;
      for(let j=0;j<F.gates;j++){
        const g=F.currentGate(s,j);
        assert.ok(g.z-last>=115 && g.z-last<=178);
        for(const h of g.holes){
          assert.ok(Math.abs(h.x)+h.r<148 && h.y>h.r && h.y+h.r<165);
          assert.ok(h.r>=9);
          if(h.type==='gold')gold++;
        }
        if(g.holes.length===2){
          const [a,b]=g.holes;
          assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>a.r+b.r);
        }
        assert.equal(!!g.choice,j===19);
        last=g.z;
      }
      if(goal.kind===4)assert.ok(gold>=goal.goal);
      assert.equal(last,40+(sector+1)*F.gates*F.spacing);
    }
  }
  assert.deepEqual([...kinds].sort(),[0,1,2,3,4,5,6,7,8,9]);
});

test('glide — old local saves finish their original course and enter the new tour',()=>{
  const old=advance(F.create('trip',99),{x:1},32);
  for (const field of ['route','progress','guard','tasks','rescues','ridges','dive','pull','spent','swoops'])delete old[field];
  const s=F.restore(JSON.parse(JSON.stringify(old)));
  assert.equal(s.route,'classic');
  assert.deepEqual(F.currentGate(s,5),F.gate(5,99));
  assert.deepEqual(F.restore(s),s);
  for(let i=0;i<20;i++)touch(s);
  assert.equal(s.route,'wind');
  assert.deepEqual(F.restore(s),s);
  assert.equal(F.restore({...s,route:'unknown'}),null);
  assert.equal(F.restore({...s,progress:3}),null);
  assert.equal(F.restore({...s,guard:true}),null);
});

test('glide — gate, lift and finish are resolved in order within one 120 Hz step',()=>{
  const s=Object.assign(F.create(),{x:0,y:86,z:177.94,lift:.012});
  assert.equal(F.tick(s,{}).type,'blue');
  assert.ok(s.lift>5);
  const race=Object.assign(F.create(),{x:0,y:49,next:19,z:F.length-.07,lift:.012});
  F.tick(race,{});
  assert.equal(race.state,'won');
  const early=Object.assign(F.create(),{x:0,y:49,next:19,z:F.length-.3,lift:.012});
  F.tick(early,{});
  assert.equal(early.state,'empty');
  assert.ok(early.z<F.length);
});

test('glide — moving rings lead the pilot to the future centre and resume in phase',()=>{
  const s=F.create('trip',416);
  Object.assign(s,{route:'ridge',next:22,time:55,z:3100,speed:61});
  const g=F.currentGate(s);
  assert.equal(g.holes[0].type,'kite');
  assert.ok(g.drift);
  const p=F.aim(s);
  assert.ok(Math.abs(p.h.x-g.holes[0].x)>2);
  s.x+=p.h.x-p.x;
  s.y+=p.h.y-p.y;
  const prediction=F.aim(s);
  assert.ok(prediction.ratio<.01);
  const reloaded=F.restore(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(F.aim(reloaded),prediction);
  const results=[s,reloaded].map(state=>{
    let e;
    for(let j=0;j<480&&!e;j++)e=F.tick(state,{});
    return e;
  });
  assert.deepEqual(results[0],results[1]);
  assert.equal(results[0].type,'kite');
  assert.equal(results[0].perfect,true);
  assert.equal(results[0].points,600);
  assert.deepEqual(s,reloaded);
});

test('glide — eight valleys with alternating lines, crosswind and a delayed keyboard',()=>{
  let s=F.create('trip',416), input={}, queued={}, last=-1, side=0;
  const routes=[],weather=new Set();
  // One sampled pilot with 100 ms reaction latency. Decide at a split,
  // then keep that choice even if the lift level changes mid-approach.
  for(let i=0;i<60000 && s.state==='flying' && s.next<160;i++){
    if(i%24===0) {
      const a=F.aim(s),g=a.g;
      if(s.next!==last){
        last=s.next;
        const ridge=Math.floor(s.next/20)%2===0;
        const pickGold=s.lift>70 || (s.lift>44 && F.task(s).kind===4 && s.progress<F.task(s).goal);
        side=g.holes.length===2 && (g.choice?ridge:pickGold) ? 1 : 0;
      }
      const h=g.drift?a.h:g.holes[side];
      const steer=delta=>Math.abs(delta)<5?0:Math.sign(delta);
      queued={x:steer(h.x-a.x),y:steer(h.y-a.y),boost:s.lift>65};
    }
    if(i%24===12)input=queued;
    const e=F.tick(s,input);
    if(e){
      if(e.route)routes.push(e.route);
      if(e.type==='kite')weather.add('kite');
      if(Math.abs(F.conditions(s).rise)>2)weather.add('thermal');
      if(Math.abs(s.wind)>7)weather.add('gust');
      const saved=F.restore(JSON.parse(JSON.stringify(s)));
      assert.deepEqual(saved,s);
      s=saved;
    }
  }
  assert.deepEqual(routes,['ridge','wind','ridge','wind','ridge','wind','ridge','wind']);
  assert.equal(weather.size,3);
  assert.equal(s.state,'flying');
  assert.ok(s.hits>=145 && s.tasks>=4 && s.swoops>=4 && s.z>=22120);
});

function atValley(seed,route,n) {
  return Object.assign(F.create('trip',seed),{
    route,next:n*F.gates,z:40+n*F.spacing*F.gates,time:n*37,speed:62,y:78,lift:70
  });
}

test('glide — later circuits change bends, elevation, gate order and rhythm without losing a biome',()=>{
  for(const seed of [0,416,0xffffffff]) {
    for(const route of ['wind','ridge']) {
      const rings=new Set(),heights=new Set(),beats=new Set(),bends=new Set(),names=new Set();
      let lastArea=3,areas=new Set();
      for(let n=4;n<52;n++) {
        const s=atValley(seed,route,n),leg=F.leg(s);
        assert.notEqual(F.region(s),lastArea);
        lastArea=F.region(s);
        areas.add(lastArea);
        if(n%4===3){assert.equal(areas.size,4);areas.clear();}
        const gates=Array.from({length:F.gates},(_,j)=>F.currentGate(s,j,0));
        const centers=axis=>gates.map(g=>g.holes.reduce((v,h)=>v+h[axis]/g.holes.length,0));
        const xs=centers('x'),ys=centers('y');
        rings.add(gates.map(g=>g.holes.length===2?'D':g.holes[0].type[0]).join(''));
        heights.add(ys.slice(1).map((y,i)=>y>ys[i]+8?'u':y<ys[i]-8?'d':'-').join(''));
        bends.add(xs.slice(1).map((x,i)=>x>xs[i]?'r':'l').join(''));
        beats.add(gates.map(g=>g.z-s.z).join(','));
        names.add(leg.name);
      }
      assert.equal(names.size,10);
      for(const variations of [rings,heights,bends,beats])assert.ok(variations.size>=43);
    }
  }
});

test('glide — summit load increases gradually, then yields to a gentler supply valley',()=>{
  for(const seed of [0,416,2719,0xffffffff]){
    let previous=null,lastPeak=0,peakLoad=0,peaks=0;
    for(let n=4;n<80;n++){
      const ridge=atValley(seed,'ridge',n),wind=atValley(seed,'wind',n);
      const leg=F.leg(ridge),other=F.leg(wind);
      const radius=F.currentGate(ridge).holes[0].r;
      const drain=F.conditions(ridge).drain;
      assert.equal(leg.pressure,other.pressure);
      assert.equal(leg.stage,other.stage);
      assert.notEqual(leg.name,other.name);
      assert.ok(leg.pressure>0 && leg.pressure<=1 && drain<=6.71);
      assert.ok(F.conditions(wind).drain<drain && F.currentGate(wind).holes[0].r>radius);
      if(previous){
        if(previous.stage==='冲顶'){
          assert.equal(leg.stage,'休整');
          assert.ok(previous.pressure-leg.pressure>.4);
          assert.ok(previous.drain-drain>.55 && radius-previous.radius>2);
          assert.equal(leg.links,0);
          assert.equal(leg.weather,'轻风');
        } else assert.ok(leg.pressure>previous.pressure);
      }
      if(leg.stage==='冲顶'){
        if(lastPeak)assert.ok(n-lastPeak>=4 && n-lastPeak<=8);
        assert.ok(leg.pressure>peakLoad);
        assert.equal(leg.links,2);
        peakLoad=leg.pressure;lastPeak=n;peaks++;
      }
      previous={...leg,radius,drain};
    }
    assert.ok(peaks>=11 && peakLoad>.98);
  }
});

test('glide — late gates reserve room for both fork lanes, thermal exits and moving centres',()=>{
  const axes=new Set(),shapes=new Set();
  for(const route of ['wind','ridge'])for(const seed of [0,1,416,3291]){
    for(const n of [4,5,7,9,11,16,23,28,37,49,57,63,91,210]) {
      const s=atValley(seed,route,n);
      let prev,heat=-1,kites=0,golds=0,greens=0;
      const goal=F.task(s);
      for(let j=0;j<F.gates;j++){
        const g=F.currentGate(s,j),dz=g.z-(prev?.z??s.z);
        assert.ok(dz>=115 && dz<=161);
        const dx=g.drift?.amp||0,dy=g.drift?.vertical||0;
        if(g.drift) {
          axes.add(dx&&dy?'ellipse':dy?'vertical':'horizontal');
          kites++;
        }
        for(const [side,h] of g.holes.entries()){
          if(h.type==='lift'){heat=j;greens++;}
          if(h.type==='gold')golds++;
          assert.ok(h.r>=9 && Math.abs(h.x)+2*dx+h.r<148);
          const y=g.drift?.y??h.y;
          assert.ok(y-dy>h.r && y+dy+h.r<165);
          if(!prev)continue;
          // Check both branches from single to split, and each continuous
          // lane inside a split. Centres at the extremes of travel still fit.
          const from=prev.holes.length===2 && g.holes.length===1 ? prev.holes :
            [prev.holes[side]||prev.holes[0]];
          for(const a of from){
            const lateral=Math.abs((prev.drift?.x??a.x)-(g.drift?.x??h.x))+(prev.drift?.amp||0)+dx;
            const vertical=(prev.drift?.y??a.y)-y;
            const span=(prev.drift?.vertical||0)+dy;
            assert.ok(lateral<=46.001 && Math.abs(vertical)+span<=33.001);
            if(a.type==='lift')assert.ok(vertical+span<=24);
          }
        }
        if(g.holes.length===2){
          const [a,b]=g.holes;
          assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>a.r+b.r);
          if(!g.choice)shapes.add(Math.abs(a.y-b.y));
        }
        assert.ok(j-heat<=4);
        prev=g;
      }
      assert.equal(prev.z,s.z+F.spacing*F.gates);
      if(goal.kind===4||goal.kind===7)assert.ok(golds>=goal.goal);
      if(goal.kind===6)assert.ok(greens>=goal.goal);
      if(goal.kind===8)assert.ok(kites>=goal.goal);
    }
  }
  assert.equal(axes.size,3);
  assert.ok(shapes.size>=4);
});

test('glide — a flag relay pays once, resumes in sequence and lets pilots safely leave it',()=>{
  const s=atValley(416,'ridge',9);
  while(F.currentGate(s).link!==1 && s.next<200)touch(s);
  const marked=state=>F.currentGate(state).holes.findIndex(h=>h.mark);
  const start=s.next;
  assert.ok(start<197);
  assert.equal(touch(s,marked(s)).relay,undefined);
  assert.equal(s.chain,1);
  const reload=F.restore(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(reload,s);
  const alternate={...s},missed={...s};
  assert.equal(F.currentGate(s).holes.length,2);
  const other=touch(alternate,1-marked(s));
  assert.notEqual(other.type,'miss');
  assert.equal(alternate.chain,0);
  assert.equal(alternate.combo,s.combo+1);
  assert.equal(touch(missed,marked(missed),5).type,'miss');
  assert.equal(missed.chain,0);
  assert.equal(missed.combo,0);
  for(const invalid of [alternate,missed]){
    touch(invalid,marked(invalid));
    assert.equal(invalid.relays,0);
    assert.equal(invalid.chain,0);
  }
  for(const valid of [s,reload]){
    touch(valid,marked(valid));
    assert.equal(valid.chain,2);
    assert.deepEqual(F.restore(JSON.parse(JSON.stringify(valid))),valid);
    valid.lift=30;
    const before=valid.points,e=touch(valid,marked(valid));
    assert.equal(e.relay,true);
    assert.equal(valid.points-before,e.points+1200+(e.task?1500:0));
    assert.equal(valid.relays,1);
    assert.equal(valid.chain,0);
    assert.ok(Math.abs(valid.lift-(30+12+3+(e.type==='lift'?30:5)))<.1);
    assert.deepEqual(F.restore(valid),valid);
    assert.equal(F.restore({...valid,chain:3}),null);
    assert.equal(F.restore({...valid,relays:99}),null);
  }
  assert.deepEqual(s,reload);
});

test('glide — a chart saved before variable spacing switches at the next pass without moving a gate',()=>{
  const s=atValley(416,'ridge',13);
  s.chart=1;
  for(let i=0;i<12;i++)touch(s);
  const old=JSON.parse(JSON.stringify(s));
  for(const k of ['chart','chain','relays'])delete old[k];
  const resumed=F.restore(old);
  assert.deepEqual(resumed,s);
  assert.equal(F.leg(resumed),null);
  const next=F.forecast(resumed,'ridge');
  for(let j=12;j<20;j++){
    assert.deepEqual(F.currentGate(resumed),F.currentGate(s));
    assert.deepEqual(touch(resumed,j===19?1:0),touch(s,j===19?1:0));
    assert.deepEqual(F.restore(JSON.parse(JSON.stringify(resumed))),resumed);
  }
  assert.equal(resumed.chart,2);
  assert.deepEqual(F.leg(resumed),next);
  assert.equal(F.restore({...resumed,chart:42}),null);
  assert.equal(F.restore({...resumed,z:F.currentGate(resumed).z}),null);
  assert.equal(F.restore({...resumed,z:40+14*2760-.01}),null);
});

test('glide — a forecast matches the flown line and changing sides keep one continuous flag lane',()=>{
  let longTurn=false,shortTurn=false;
  for(let n=10;n<40;n++)for(const route of ['wind','ridge']){
    const s=atValley(416,'ridge',n-1);
    s.next+=19;
    const prediction=F.forecast(s,route);
    assert.equal(touch(s,route==='ridge'?1:0).route,route);
    assert.deepEqual(F.leg(s),prediction);
    const gates=Array.from({length:20},(_,j)=>F.currentGate(s,j));
    const turn=gates.filter(g=>g.turn);
    assert.equal(!!turn.length,prediction.braid);
    if(!turn.length)continue;
    if(turn.length===4)longTurn=true;
    if(turn.length===3)shortTurn=true;
    const side=g=>g.holes[0].x-g.holes[1].x;
    assert.ok(side(turn[0])*side(turn.at(-1))<0);
    assert.deepEqual(turn.slice(0,3).map(q=>q.link),[1,2,3]);
    assert.equal(new Set(turn.slice(0,3).map(g=>g.holes.find(h=>h.mark).type)).size,1);
  }
  assert.ok(longTurn && shortTurn);
});

test('glide — relay guidance follows the flag between lanes and respects an aligned alternate',()=>{
  const s=atValley(416,'ridge',11);
  while(s.next<240 && !F.currentGate(s).turn)touch(s);
  assert.ok(s.next<240);
  touch(s,F.currentGate(s).holes.findIndex(h=>h.mark));
  const g=F.currentGate(s),alt=g.holes.find(h=>!h.mark);
  Object.assign(s,{x:alt.x+alt.r*1.2,y:alt.y,z:g.z-1,vx:0,vy:0});
  assert.equal(F.nearest(g,s.x,s.y).h,alt);
  const p=F.aim(s);
  assert.equal(p.h.mark,true);
  assert.ok(p.ratio>1);
  s.x=alt.x;
  const aligned=F.aim(s);
  assert.equal(aligned.h.type,alt.type);
  assert.ok(aligned.ratio<.1);
  assert.equal(F.tick(s,{})?.type,undefined);
  assert.equal(F.tick(s,{}).type,alt.type);
  assert.equal(s.chain,0);
  assert.equal(s.combo,s.hits);
});

test('glide — rising and elliptical windborne rings intersect their predicted centre after resume',()=>{
  const covered=new Set();
  for(let n=11;n<31 && covered.size<2;n++){
    const s=atValley(416,'ridge',n);
    for(let j=0;j<20;j++) {
      const g=F.currentGate(s,j);
      if(!g.drift?.vertical || covered.has(!!g.drift.amp))continue;
      covered.add(!!g.drift.amp);
      Object.assign(s,{next:g.i,z:g.z-94,x:g.holes[0].x,y:g.holes[0].y});
      const first=F.aim(s);
      assert.ok(Math.abs(first.h.y-g.holes[0].y)>.01);
      s.x+=first.h.x-first.x;
      s.y+=first.h.y-first.y;
      const prediction=F.aim(s);
      assert.ok(prediction.ratio<.005);
      const copy=F.restore(JSON.parse(JSON.stringify(s)));
      assert.deepEqual(F.aim(copy),prediction);
      for(const state of [s,copy]){
        let event;
        for(let i=0;i<320 && !event;i++)event=F.tick(state,{});
        assert.equal(event.type,'kite');
        assert.equal(event.perfect,true);
      }
      assert.deepEqual(s,copy);
      break;
    }
  }
  assert.equal(covered.size,2);
});

test('glide — the late precision, pursuit and boost objectives count only qualifying gates',()=>{
  const earned=new Set();
  for(let n=5;n<45 && earned.size<4;n++){
    const s=atValley(416,'ridge',n);
    const {kind,goal}=F.task(s);
    if(kind<6 || earned.has(kind))continue;
    let qualified=0,payouts=0;
    for(let j=0;j<20;j++){
      const g=F.currentGate(s),type=kind===6?'lift':kind===7?'gold':'kite';
      const side=g.holes.findIndex(q=>q.type===type);
      const boost=kind===9 && j%2===1;
      s.turbo=boost?.5:0;
      const e=touch(s,Math.max(0,side));
      if(kind===9?boost:side>=0)qualified++;
      if(e.task){
        assert.equal(qualified,goal);
        assert.equal(e.ridge,true);
        payouts++;
      }
      assert.equal(s.progress,j===19?0:Math.min(qualified,goal));
    }
    assert.equal(payouts,1);
    assert.equal(s.guard,true);
    earned.add(kind);
  }
  assert.equal(earned.size,4);
});

test('glide — 32 valleys with delayed inputs, route previews, relay turns and repeated resumes',()=>{
  let s=F.create('trip',416),input={},queued={},last=-1,side=0;
  const seen=new Set();
  for(let i=0;i<175000 && s.state==='flying' && s.next<640;i++){
    if(i%24===0){
      const a=F.aim(s),g=a.g;
      if(last!==s.next){
        last=s.next;
        const leg=F.leg(s);
        if(leg)seen.add(leg.stage);
        if(g.turn)seen.add('turn');
        if(g.drift?.vertical)seen.add('vertical');
        const follow=g.link===s.chain+1 && s.lift>36;
        const {kind,goal}=F.task(s);
        const gold=follow ? g.holes[1]?.mark :
          s.lift>70 || s.lift>40 && [4,7].includes(kind) && s.progress<goal;
        if(g.choice){
          const wind=F.forecast(s,'wind'),ridge=F.forecast(s,'ridge');
          side=ridge?.braid || (!wind?.braid && s.next%40<20) ? 1 : 0;
        } else side=g.holes.length===2 && gold?1:0;
      }
      const h=g.drift?a.h:g.holes[side],steer=d=>Math.abs(d)<5?0:Math.sign(d);
      queued={x:steer(h.x-a.x),y:steer(h.y-a.y),boost:s.lift>65};
    }
    if(i%24===12)input=queued;
    const e=F.tick(s,input);
    if(e && s.state==='flying'){
      const saved=F.restore(JSON.parse(JSON.stringify(s)));
      assert.deepEqual(saved,s);
      s=saved;
    }
  }
  assert.equal(s.state,'flying');
  assert.equal(s.next,640);
  assert.ok(s.z>=88360 && s.hits>=605 && s.tasks>=20 && s.relays>=20);
  assert.ok(s.ridges>=10 && s.ridges<=21);
  assert.deepEqual(seen,new Set(['巡航','爬坡','冲顶','休整','turn','vertical']));
});

function fixture(data=new Map(),AudioContext) {
  // No browser or DOM runtime needed. Drive only the adapter's event listeners.
  const listeners={}, active=[], elements={};
  let frame;
  const on=(kind,fn)=>{listeners[kind]=fn;};
  const el=()=>({style:{},dataset:{},attributes:{},firstElementChild:{style:{}},
    classList:{toggle(){},remove(){}},
    setAttribute(key,v){this.attributes[key]=v;},
    addEventListener(key,fn){this[key]=fn;},
    setPointerCapture(){},replaceChildren(){},append(){},blur(){}});
  for(const [,id] of read('index.html').matchAll(/ id="(\w+)"/g))elements[id]=el();
  const doc={getElementById:id=>elements[id],createElement:el,addEventListener:on};
  const env={
    document:doc,innerWidth:1920,innerHeight:1080,devicePixelRatio:1,AudioContext,
    addEventListener:on,requestAnimationFrame(fn){env.next=fn;},
    ArcadeSolo:{active:v=>active.push(v)}, GlideFlight:F,
    GlideScene:()=>({resize(){},draw(s){frame={...s};},celebrate(){},
      preview(el,i){el.paint=i;}}),
    localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
  };
  env.window=env;
  vm.runInNewContext(read('game.js'),env);
  const view=()=>elements.game.dataset.view;
  return {view,env,doc,listeners,active,elements,data,state:()=>frame};
}

test('glide — pause events, manual resume, chat keys, and saved trip from menu',()=>{
  const {view,env,doc,listeners,active,elements,data}=fixture();
  elements.trip.onclick(); elements.start.onclick();
  assert.equal(view(),'fly');
  env.next(10);env.next(110);
  listeners.keydown({target:{closest:()=>true},code:'KeyP'});
  listeners.keydown({target:{closest:()=>false},code:'KeyB'});
  assert.equal(view(),'fly');
  doc.activeElement={closest:()=>null,blur(){assert.fail('chat focus stolen');}};
  for(const event of ['arcade-pause','blur','visibilitychange']){
    doc.hidden=event==='visibilitychange';
    listeners[event]();
    assert.equal(view(),'paused');assert.equal(active.at(-1),false);
    doc.hidden=false;
    elements.go.onclick();assert.equal(active.at(-1),true);
  }
  listeners.blur();
  const saved=F.restore(JSON.parse(data.get('glide.v1.trip')));
  assert.ok(saved.time>0);
  elements.leave.onclick();
  assert.equal(view(),'home');
  elements.start.onclick();listeners.blur();
  assert.deepEqual(JSON.parse(data.get('glide.v1.trip')),saved);
  elements.retry.onclick();assert.equal(view(),'confirm');
  elements.go.onclick();assert.equal(view(),'fly');
  assert.equal(JSON.parse(data.get('glide.v1.trip')).z,0);
  listeners.keydown({target:{closest:()=>false},preventDefault(){},code:'ArrowDown'});
  for(let i=1;i<=42;i++) env.next(i*100);
  assert.equal(view(),'done');
  assert.ok(Number(data.get('glide.v1.points'))>0);
  assert.equal(data.has('glide.v1.trip'),false);
  assert.equal(active.at(-1),false);
  elements.go.onclick();
  assert.equal(view(),'fly');
  assert.equal(JSON.parse(data.get('glide.v1.trip')).time,0);
});

test('glide — valley badges unlock paints, preview never consumes or resets a save',()=>{
  const s=F.create('trip',18);
  for(let i=0;i<11;i++)touch(s);
  const g=F.currentGate(s);
  Object.assign(s,{x:g.holes[0].x,y:g.holes[0].y,z:g.z-.12});
  const data=new Map([['glide.v1.trip',JSON.stringify(s)]]);
  const {elements,env,view}=fixture(data);
  elements.start.onclick();env.next(0);env.next(40);
  assert.equal(data.get('glide.v1.album'),'1');
  elements.pause.onclick();elements.leave.onclick();
  const snapshot=data.get('glide.v1.trip');
  elements.logbook.onclick();
  assert.equal(view(),'hangar');
  elements.paint2.onclick();
  assert.equal(elements.sample.paint,2);
  assert.equal(elements.go.disabled,true);
  elements.go.onclick();
  assert.equal(view(),'hangar');
  elements.paint1.onclick();
  assert.equal(elements.go.disabled,false);
  elements.go.onclick();
  assert.equal(view(),'home');
  assert.equal(data.get('glide.v1.paint'),'1');
  assert.equal(data.get('glide.v1.trip'),snapshot);
  const second=fixture(data);
  second.elements.logbook.onclick();
  assert.equal(second.elements.sample.paint,1);
});

test('glide — the four ridge distinctions accumulate across different expeditions',()=>{
  const data=new Map();
  for(let sector=1;sector<=4;sector++){
    const s=F.create('trip',6-sector);
    Object.assign(s,{route:'ridge',next:sector*20});
    assert.equal(F.task(s).kind,1);
    for(let i=0;i<7;i++)touch(s);
    const g=F.currentGate(s);
    Object.assign(s,{x:g.holes[0].x,y:g.holes[0].y,z:g.z-.12});
    data.set('glide.v1.trip',JSON.stringify(s));
    const {elements,env}=fixture(data);
    elements.start.onclick();env.next(0);env.next(40);
    elements.pause.onclick();elements.leave.onclick();
    elements.logbook.onclick();elements.paint5.onclick();
    assert.equal(elements.go.disabled,sector<4);
  }
  assert.equal(data.get('glide.v1.album'),'255');
});

test('glide — event timing preserves a tap between frames at 30, 60 and 144 Hz',()=>{
  function play(hz){
    const {env,elements,listeners,state}=fixture();
    elements.start.onclick();
    const inputs=[
      [4,'keydown','KeyD'],[29,'keyup','KeyD'],[90,'keydown','KeyS'],
      [355,'keydown','Space'],[501,'keyup','Space'],[781,'keyup','KeyS'],
      [803,'keydown','KeyW'],[951,'keyup','KeyW']
    ];
    for(let i=0;i<=hz;i++){
      const now=1000*i/hz;
      while(inputs.length&&inputs[0][0]<=now){
        const [timeStamp,event,code]=inputs.shift();
        listeners[event]({code,timeStamp,target:{closest:()=>false},preventDefault(){}});
      }
      env.next(now);
    }
    return state();
  }
  const slow=play(30);
  assert.ok(slow.x>.4 && slow.x<1.4);
  assert.equal(slow.swoops,1);
  assert.deepEqual(slow,play(60));
  assert.deepEqual(slow,play(144));
});

test('glide — rules, audio and cancelled restart do not advance a paused run',()=>{
  const {elements,env,view,active,data,state}=fixture();
  elements.trip.onclick();elements.start.onclick();env.next(0);env.next(100);
  elements.pause.onclick();
  const atPause=state(), snapshot=data.get('glide.v1.trip');
  assert.match(elements.approach.textContent,/下一环/);
  elements.mute.onclick();
  assert.equal(data.get('glide.v1.sound'),'false');
  elements.manual.onclick();
  assert.equal(view(),'rules');
  elements.go.onclick();
  assert.equal(view(),'paused');
  elements.retry.onclick();elements.leave.onclick();
  assert.equal(view(),'paused');
  env.next(8000);
  assert.equal(active.at(-1),false);
  assert.equal(data.get('glide.v1.trip'),snapshot);
  elements.go.onclick();env.next(16000);
  assert.deepEqual(state(),atPause);
  env.next(16060);
  assert.ok(state().z>atPause.z);
});

test('glide — blocked storage leaves a playable in-memory save and an honest notice',()=>{
  const data=new Map();
  data.set=()=>{throw new Error('storage unavailable');};
  const {elements,env,view,state}=fixture(data);
  elements.trip.onclick();elements.start.onclick();env.next(0);env.next(100);
  const run=state();
  elements.pause.onclick();
  assert.match(elements.message.textContent,/仅本页/);
  elements.leave.onclick();
  assert.equal(elements.storage.hidden,false);
  elements.start.onclick();
  assert.equal(view(),'fly');
  assert.deepEqual(state(),run);
});

test('glide — wind tracks dives and banking, mute also closes the chime output',()=>{
  const gains=[];
  let pan,cutoff;
  const param=()=>({setTargetAtTime(n){this.value=n;},setValueAtTime(){},exponentialRampToValueAtTime(){}});
  const node=()=>({connect(next){return next;},start(){},stop(){}});
  class Audio {
    sampleRate=8000;
    currentTime=0;
    createGain(){const gain=param();gains.push(gain);return {...node(),gain};}
    createBuffer(){return {getChannelData:()=>new Float32Array(32)};}
    createBufferSource(){return node();}
    createBiquadFilter(){return {...node(),frequency:cutoff=param()};}
    createStereoPanner(){return {...node(),pan:pan=param()};}
    createOscillator(){return {...node(),frequency:param()};}
  }
  const {elements,env,listeners}=fixture(new Map(),Audio);
  assert.equal(gains.length,0);
  elements.start.onclick();
  const quiet=cutoff.value;
  env.next(0);
  for(const code of ['KeyA','KeyS'])listeners.keydown({code,target:{closest:()=>false},preventDefault(){}});
  env.next(100);env.next(200);
  assert.ok(pan.value>0 && pan.value<.43);
  assert.ok(cutoff.value>quiet && gains[1].value>0);
  elements.audio.onclick();
  assert.equal(gains[0].value,0);
  assert.equal(gains[1].value,0);
  elements.audio.onclick();
  assert.equal(gains[0].value,1);
  elements.pause.onclick();
  assert.equal(gains[1].value,0);
});

test('glide — keyboard race reaches the results screen and preserves its best on retry',()=>{
  const {elements,env,view,state,listeners,data,active}=fixture();
  const down=new Set();
  elements.start.onclick();env.next(0);
  for(let frame=1;view()==='fly'&&frame<=720;frame++){
    const input=pilot(state(),true,65);
    const keys={KeyA:input.x<0,KeyD:input.x>0,KeyW:input.y>0,KeyS:input.y<0,Space:input.boost};
    for(const [code,hold] of Object.entries(keys)){
      if(hold===down.has(code))continue;
      if(hold)down.add(code);else down.delete(code);
      listeners[hold?'keydown':'keyup']({code,target:{closest:()=>false},preventDefault(){}});
    }
    env.next(frame*100);
  }
  assert.equal(view(),'done');
  assert.equal(state().state,'won');
  assert.equal(active.at(-1),false);
  const record=data.get('glide.v1.time');
  assert.equal(JSON.parse(record),F.result(state()));
  assert.match(elements.headline.textContent,/^00:\d{2}\.\d{2}$/);
  elements.go.onclick();
  assert.equal(state().next,0);
  assert.equal(view(),'fly');
  assert.equal(active.at(-1),true);
  assert.equal(data.get('glide.v1.time'),record);
});

test('glide — a long pointer swipe can reverse quickly while another finger boosts',()=>{
  const {env,elements,listeners,state}=fixture();
  const pointer=(x,y,id=1)=>({button:0,pointerId:id,clientX:x,clientY:y,preventDefault(){}});
  elements.start.onclick();
  env.next(0);
  elements.sky.pointerdown(pointer(40,400));
  elements.sky.pointermove(pointer(42,402));
  env.next(90);
  assert.equal(state().vx,0);
  elements.sky.pointermove(pointer(900,400));
  elements.burst.pointerdown(pointer(1700,900,2));
  env.next(180);env.next(270);
  assert.ok(state().boosting && state().vx>25);
  elements.sky.pointermove(pointer(760,400));
  env.next(360);env.next(450);
  assert.ok(state().vx<0);
  listeners.pointercancel(pointer(1700,900,2));
  env.next(540);
  assert.equal(state().boosting,false);
  assert.equal(elements.stick.hidden,false);
  listeners.lostpointercapture(pointer(760,400));
  env.next(630);
  assert.equal(elements.stick.hidden,true);
  assert.ok(state().vx<0 && state().vx>-20);
});
