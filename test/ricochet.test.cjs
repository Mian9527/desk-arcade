'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const F = require('../release/public/ricochet/engine.js');

function finish(g) {
  let frames=0;
  while(g.phase==='flight'){
    F.tick(g);
    assert.ok(++frames<=Math.ceil(F.FLIGHT/F.STEP)+2,'elastic loop did not terminate');
  }
}
function launch(g,a=0) {
  assert.ok(F.fire(g,a));
  finish(g);
}
function isolated(...blocks) {
  const g=F.create('rush',35);
  g.blocks=blocks;
  g.origin=F.block(3,0,'ore').x;
  g.ammo=1;
  return g;
}
function skip(g) {
  assert.ok(F.fire(g,0));
  assert.ok(F.recall(g));
}

test('entry loads shared scripts first, with local assets and no embedded scripts',()=>{
  const dir=path.join(__dirname,'..','release','public','ricochet');
  const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  assert.match(html,/<title>弹珠熔炉<\/title>/);
  assert.match(html,/<script defer src="\/chat.js" data-chat="public"><\/script>\s*<script defer src="\/solo.js"><\/script>/);
  assert.ok(html.includes('href="/"'));
  assert.doesNotMatch(html,/<script[^>]*>\s*[^<\s]/);
  for(const [,src] of html.matchAll(/(?:src|href)="([a-z]+\.(?:js|css))"/g))assert.ok(fs.existsSync(path.join(dir,src)));
  const art=fs.readFileSync(path.join(dir,'cover.svg'),'utf8');
  assert.match(art,/viewBox="0 0 1200 900"/);
  assert.doesNotMatch(art,/<(?:text|script|image)\b/);
});

test('side walls reflect the volley, preview agrees with first landing',()=>{
  const g=isolated();
  const route=F.preview(g,.67);
  assert.ok(route.length>=3);
  assert.equal(route[1].x,F.W-F.X-F.R);
  assert.ok(route[2].x<route[1].x);
  const ray=F.preview(g,.24);
  assert.ok(ray.some(p=>p.y===F.Y+F.R));
  launch(g,.24);
  assert.ok(Math.abs(g.origin-ray.at(-1).x)<4);
  assert.equal(g.phase,'aim');
  assert.equal(g.turn,2);
});

test('one steel ball hits a rock once on a head-on rebound, then row advances',()=>{
  const rock=F.block(3,4,'ore',4),g=isolated(rock,F.block(0,6,'ore',3));
  assert.notEqual(F.weakPoint(g),rock);
  assert.equal(F.fire(g,NaN),false);
  assert.ok(F.fire(g,0));
  assert.equal(F.fire(g,.7),false);
  assert.equal(F.save(g),null);
  finish(g);
  assert.equal(rock.hp,3);
  assert.equal(rock.row,5);
  assert.equal(g.combo,1);
  assert.equal(g.score,10);
  assert.equal(F.recall(g),false);
});

test('splitting, attraction and extra ammo can all be collected without a solid hit',()=>{
  const g=isolated(F.block(3,7,'plus'),F.block(3,6,'magnet'),F.block(3,5,'split'));
  F.fire(g,0);
  for(let i=0;i<70;i++)F.tick(g);
  assert.equal(g.ammo,2);
  assert.equal(g.balls.length,5);
  assert.ok(g.magnet>0);
  assert.deepEqual(g.events.slice(0,3).map(e=>e.type),['plus','magnet','split']);
  finish(g);
  assert.equal(g.magnet,0);
});

test('a magnet curves flight toward off-axis ore and keeps speed constant',()=>{
  const g=isolated(F.block(3,8,'magnet'),F.block(5,8,'ore',4));
  F.fire(g,0);
  for(let i=0;i<22;i++)F.tick(g);
  const b=g.balls[0];
  assert.ok(b.vx>0);
  assert.ok(Math.abs(Math.hypot(b.vx,b.vy)-880)<1e-5);
});

test('chained blasts damage neighbors and count each broken block only once',()=>{
  const bomb=F.block(3,4,'bomb'),next=F.block(4,4,'bomb'),rock=F.block(5,4,'ore',5);
  const g=isolated(bomb,next,rock);
  launch(g);
  assert.equal(g.events.filter(e=>e.type==='bomb').length,2);
  assert.equal(g.best,3);
  assert.equal(g.score,220);
  assert.equal(rock.hp,0);
});

test('rotor reflects and pulses adjacent ore, leaving the rotor intact',()=>{
  const rotor=F.block(3,5,'rotor'),rock=F.block(2,5,'ore',5),g=isolated(rotor,rock);
  launch(g);
  assert.equal(rotor.hp,1);
  assert.equal(rock.hp,3);
  assert.ok(g.events.some(e=>e.type==='rotor'));
});

test('overdrive starts during the volley and resets when firing again',()=>{
  const rock=F.block(3,5,'ore',60),g=isolated(rock,F.block(0,6,'ore',3));
  g.perks.heat=3;
  g.ammo=10;
  launch(g);
  assert.equal(g.combo,10);
  assert.equal(rock.hp,47);
  assert.equal(g.events.filter(e=>e.type==='hot').length,1);
  F.fire(g,0);
  assert.equal(g.combo,0);
});

test('draft survives restore, validates choice and applies upgrade once',()=>{
  const g=F.create('rush',12);
  skip(g);skip(g);skip(g);
  assert.equal(g.phase,'draft');
  assert.equal(new Set(g.offers).size,3);
  assert.equal(F.fire(g,0),false);
  const save=F.save(g),copy=F.restore(save,'rush');
  assert.deepEqual(copy.offers,g.offers);
  assert.equal(F.restore(save,'endless'),null);
  assert.equal(F.restore('{','rush'),null);
  assert.equal(F.restore(JSON.stringify({...g,blocks:[{}]}),'rush'),null);
  assert.equal(F.upgrade(copy,'invalid'),false);
  const key=g.offers[0];
  assert.ok(F.upgrade(copy,key));
  assert.equal(copy.perks[key],1);
  assert.equal(F.upgrade(copy,key),false);
  assert.ok(F.upgrade(g,key));
  launch(g,.53);launch(copy,.53);
  assert.equal(F.save(g),F.save(copy));
});

test('the same core kill wins short mode or carries perks into the next furnace',()=>{
  for(const mode of ['rush','endless']){
    const g=F.create(mode,29);
    g.round=g.turn=8;
    g.blocks=[F.block(3,6,'core',3),F.block(0,9,'ore',5)];
    g.perks.drill=1;
    launch(g);
    assert.equal(g.phase,mode==='rush'?'won':'draft');
    assert.ok(g.score>=2000);
    if(mode==='rush'){
      assert.equal(F.save(g),null);
      assert.equal(F.fire(g,0),false);
    }else{
      assert.equal(g.stage,2);
      assert.equal(g.round,1);
      assert.equal(g.turn,9);
      assert.equal(g.perks.drill,1);
      assert.ok(g.blocks.length>10);
    }
  }
});

test('only solid threats cause a loss, restarting clears all run state',()=>{
  for(const kind of ['ore','bomb','core','split','rotor','magnet','plus']){
    const g=isolated(F.block(0,9,kind,2));
    skip(g);
    assert.equal(g.phase,['ore','bomb','core'].includes(kind)?'lost':'aim');
    if(g.phase==='lost')assert.equal(F.save(g),null);
  }
  const g=F.create('rush',5);
  launch(g,.4);
  assert.ok(g.score>0);
  const reset=F.create('rush',5);
  assert.equal(reset.score,0);
  assert.equal(reset.turn,1);
  assert.equal(reset.best,0);
  assert.equal(reset.phase,'aim');
  assert.equal(reset.ammo,8);
  assert.deepEqual(reset.balls,[]);
});

test('complete seeded game reaches round eight and wins using only normal actions',()=>{
  const g=F.create('rush',2);
  let coreSeen=false,choices=0;
  while(g.turn<=17){
    if(g.phase==='draft'){F.upgrade(g,g.offers[0]);choices++;}
    if(g.phase!=='aim')break;
    if(g.blocks.some(o=>o.kind==='core')){
      assert.ok(g.round>=8);coreSeen=true;
    }
    const o=g.blocks.filter(b=>['core','ore','bomb'].includes(b.kind)).sort((a,b)=>b.y-a.y)[0];
    launch(g,o?Math.atan2(o.x-g.origin,F.BASE-o.y):0);
  }
  assert.ok(coreSeen);
  assert.equal(choices,2);
  assert.equal(g.phase,'won');
});


test('projected magnetic trajectory bends before collision like the actual ball',()=>{
  const g=isolated(F.block(3,8,'magnet'),F.block(5,8,'ore',4));
  const route=F.preview(g,0);
  assert.ok(route.length>3);
  const tip=route.at(-1);
  F.fire(g,0);
  for(let i=0;i<230&&!g.events.some(e=>e.type==='hit');i++)F.tick(g);
  assert.ok(g.events.some(e=>e.type==='hit'));
  assert.ok(Math.hypot(tip.x-g.balls[0].x,tip.y-g.balls[0].y)<4);
});

test('late endless drafts still have three distinct useful options with capped perks',()=>{
  const g=F.create('endless',10);
  g.ammo=60;g.perks.pull=3;g.perks.heat=3;g.round=3;
  skip(g);
  assert.deepEqual(g.offers.slice().sort(),['blast','drill','twin']);
});

test('gold mark is visible in the preview, triggered once, and only by the leading ball',()=>{
  const ore=F.block(3,5,'ore',15),g=isolated(ore);
  g.ammo=3;
  assert.equal(F.preview(g,0).at(-1).bonus,8);
  assert.equal(F.preview(g,.75).at(-1).bonus,0);
  launch(g);
  assert.equal(ore.hp,4);
  assert.equal(g.events.filter(e=>e.type==='crit').length,1);
  const hit=g.events.find(e=>e.type==='hit');
  assert.equal(hit.value,9);
  assert.equal(hit.kind,'ore');
  assert.ok(Math.abs(hit.hitY-(ore.y-68+ore.h/2))<.1);
  assert.equal(hit.ny,1);
  assert.equal(g.combo,3);
});

test('the mark moves to a critical row before the core and does not shift mid-volley',()=>{
  const near=F.block(3,6,'ore',22),core=F.block(3,0,'core',80);
  const g=isolated(near,core);
  assert.equal(F.weakPoint(g),core);
  assert.equal(F.weakBonus(core),12);
  assert.equal(F.preview(g,0).at(-1).bonus,0);
  launch(g);
  assert.equal(near.hp,21);
  assert.equal(F.weakPoint(g),near);
  assert.equal(F.preview(g,0).at(-1).bonus,11);
});

test('shock is local, does not spend on a miss, and overlapping balls hit each block once',()=>{
  const a=F.block(3,4,'ore',50),b=F.block(4,4,'ore',80),c=F.block(6,4,'ore',80);
  const g=isolated(a,b,c);
  assert.equal(F.shock(g),false);
  F.fire(g,0);
  F.tick(g);
  assert.equal(F.shock(g),false);
  assert.equal(g.spent,false);
  g.balls=[{x:a.x,y:a.y+50},{x:b.x,y:b.y+50}];
  assert.deepEqual([...F.shockTargets(g).keys()],[a,b]);
  assert.equal(F.shock(g),true);
  assert.equal(F.shockTargets(g).size,0);
  assert.equal(a.hp,43);
  assert.equal(b.hp,73);
  assert.equal(c.hp,80);
  assert.equal(g.events.find(e=>e.type==='shock').value,2);
  assert.equal(F.shock(g),false);
  F.recall(g);
  assert.equal(F.restore(F.save(g),'rush').spent,true);
  g.round=7;
  skip(g);
  assert.equal(g.spent,false);
  assert.equal(g.round,8);
});

test('one shock can finish a core, cancel the remaining volley and recharge on the next stage',()=>{
  const core=F.block(3,2,'core',6),g=isolated(core);
  g.mode='endless';g.ammo=60;g.round=8;
  F.fire(g,0);
  g.balls=[{x:core.x+110,y:core.y+20}];
  assert.ok(F.shock(g));
  assert.ok(g.cleared);
  assert.equal(g.events.filter(e=>e.type==='clear').length,1);
  F.tick(g);
  assert.equal(g.stage,2);
  assert.equal(g.phase,'draft');
  assert.equal(g.spent,false);
  assert.equal(g.pending,0);
});

test('magnet is directional, retains speed and never bends toward an ore behind the ball',()=>{
  const g=isolated(F.block(4,5,'ore',4));
  g.perks.pull=3;
  F.fire(g,0);F.tick(g);
  const b=g.balls[0];
  b.x=g.blocks[0].x-75;b.y=g.blocks[0].y-100;
  F.tick(g);
  assert.equal(b.vx,0);
  assert.equal(b.vy,-880);
});

test('a direct kill with high explosives deals splash without recursively exploding all ore',()=>{
  const g=isolated(F.block(3,5,'ore',1),F.block(4,5,'ore',2),F.block(5,5,'ore',3));
  const last=g.blocks[2];
  g.perks.blast=1;
  launch(g);
  assert.equal(g.combo,2);
  assert.equal(last.hp,3);
});

test('old six-perk saves can continue and spent charges are not restored by reloading',()=>{
  const g=F.create('endless',23);
  delete g.perks.hammer;delete g.spent;
  const restored=F.restore(F.save(g),'endless');
  assert.equal(restored.perks.hammer,0);
  assert.equal(restored.spent,false);
  restored.spent=true;
  assert.equal(F.restore(F.save(restored),'endless').spent,true);
  assert.equal(F.restore(JSON.stringify({...restored,spent:1}),'endless'),null);
});

test('later furnaces have a full set of mechanisms, elevated heat thresholds and advanced drafts',()=>{
  const g=F.create('endless',2);
  g.blocks=[];g.stage=11;g.round=8;g.ammo=60;g.perks.pull=3;g.perks.heat=3;
  skip(g);
  assert.equal(g.stage,12);
  assert.equal(g.round,1);
  assert.ok(F.target(g)>g.ammo);
  for(let i=1;i<=7;i++){
    if(g.phase==='draft'){
      assert.equal(g.offers.length,3);
      assert.ok(g.offers.every(key=>['drill','twin','blast','hammer'].includes(key)));
      assert.ok(g.offers.every(key=>F.description(g,key).length>5));
      F.upgrade(g,g.offers[0]);
    }
    if(i<7)skip(g);
  }
  for(const kind of ['bomb','magnet','rotor'])assert.equal(g.blocks.filter(o=>o.kind===kind).length,2);
  assert.equal(g.blocks.filter(o=>o.kind==='split').length,4);
  assert.ok(!g.blocks.some(o=>o.kind==='plus'));
});

test('space changes from fire to shock without interfering with chat, pause or resume',()=>{
  const vm=require('node:vm'),base=path.join(__dirname,'../release/public/ricochet');
  const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
  const events={},activity=[],saved=new Map(),effects=[];
  let game,frame;
  function element(id){
    return {id,style:{},classList:{toggle(){}},children:[],focus(){},setAttribute(){},getAttribute(){},
      querySelector:element,addEventListener(name,fn){events[name]=fn;},
      append(...els){this.children.push(...els);},replaceChildren(){this.children=[];},
      get firstElementChild(){return this.children[0];}};
  }
  const nodes=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(([,id])=>[id,element(id)]));
  const sandbox={
    Forge:F,ForgePaint:()=>({draw(g){game=g;},icon:element,effect(e){effects.push(e.type);},reset(){}}),
    ArcadeSolo:{active(on){activity.push(on);}},matchMedia:()=>({matches:true}),
    localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},
    addEventListener(name,fn){events[name]=fn;},
    requestAnimationFrame(fn){frame=fn;return 1;},cancelAnimationFrame(){frame=null;}
  };
  sandbox.window=sandbox;
  sandbox.document={body:element(),getElementById:id=>nodes[id],querySelector:element,createElement:element,
    addEventListener:sandbox.addEventListener};
  vm.runInNewContext(fs.readFileSync(path.join(base,'game.js'),'utf8'),sandbox);
  nodes.endless.onclick();
  const space=(target={})=>events.keydown({code:'Space',target,composedPath:()=>[target],preventDefault(){}});
  space({id:'arcade-chat'});space({tagName:'INPUT'});
  assert.equal(game.phase,'aim');
  game.angle=Math.atan2(-190,406);
  space();
  assert.equal(nodes.shoot.textContent,'震击');
  space();
  assert.equal(game.spent,false);
  assert.ok(effects.includes('miss'));
  for(let i=1;i<=9;i++)frame(i*50);
  assert.ok(F.shockTargets(game).size>0);
  assert.equal(nodes.shoot.textContent,'震击 ×'+F.shockTargets(game).size);
  space();
  assert.equal(game.spent,true);
  assert.ok(effects.includes('shock'));
  assert.equal(nodes.shoot.disabled,true);
  events['arcade-pause']();
  assert.equal(activity.at(-1),false);
  assert.equal(frame,null);
  const paused=game.time;
  space();
  assert.equal(game.time,paused);
  nodes.options.firstElementChild.onclick();
  assert.equal(activity.at(-1),true);
  for(let i=10;i<=130&&game.phase==='flight';i++)frame(i*50);
  assert.equal(game.turn,2);
  assert.equal(nodes.shoot.textContent,'发射');
  assert.ok(F.restore(saved.get('ricochet.v1.run.endless'),'endless').spent);
  events.blur();
  assert.equal(activity.at(-1),false);
  nodes.options.firstElementChild.onclick();
  const core=F.block(3,4,'core',2);
  game.blocks=[core];game.spent=false;game.round=8;
  space();
  game.balls.push({x:core.x,y:core.y+50});
  space();
  assert.ok(game.cleared);
  events.pagehide();
  const next=F.restore(saved.get('ricochet.v1.run.endless'),'endless');
  assert.equal(next.stage,2);
  assert.equal(next.phase,'draft');
  assert.equal(activity.at(-1),false);
});

test('a far corner on the warning row can be targeted without a compulsory loss',()=>{
  const danger=F.block(7,9,'ore',6);
  const g=isolated(danger);
  g.origin=34;g.ammo=8;
  const angle=Math.atan2(danger.x-g.origin,F.BASE-danger.y);
  assert.ok(angle<F.LIMIT);
  assert.equal(F.preview(g,angle).at(-1).bonus,3);
  launch(g,angle);
  assert.equal(g.phase,'aim');
  assert.equal(danger.hp,0);
});

test('magazine and tungsten upgrades both have an effect with 60 steel balls',()=>{
  const g=isolated(F.block(3,1,'ore',1000));
  g.ammo=60;
  g.perks.drill=2;
  g.perks.rack=4;
  F.fire(g,0);
  const powers=[];
  while(g.pending){
    const sent=g.fired;
    F.tick(g);
    if(g.fired!==sent)powers.push(g.balls.at(-1).power);
  }
  assert.equal(powers.length,60);
  assert.deepEqual(powers.slice(0,8),Array(8).fill(3));
  assert.deepEqual(powers.slice(8,56),Array(48).fill(1));
  assert.deepEqual(powers.slice(56),Array(4).fill(2));
});

test('high refraction ranks increase power without adding unbounded shards',()=>{
  for(const rank of [1,8,9,18]){
    const g=isolated(F.block(3,3,'ore',500));
    g.perks.twin=rank;
    F.fire(g,0);
    while(g.phase==='flight'&&g.balls.length<2)F.tick(g);
    const shards=g.balls.slice(1);
    assert.equal(shards.length,Math.min(25,1+3*rank));
    assert.equal(shards.reduce((sum,b)=>sum+b.power,0),1+rank*3);
  }
});

test('hammer applies its bonus to the initial critical hit and the manually timed shock',()=>{
  const left=F.block(3,4,'ore',80),right=F.block(4,4,'ore',80);
  const g=isolated(left,right);
  g.stage=4;g.perks.hammer=2;
  F.fire(g,0);
  while(!g.combo&&g.phase==='flight')F.tick(g);
  assert.equal(left.hp,39);
  assert.equal(right.hp,70);
  assert.equal(F.shockDamage(g),32);
  assert.ok(F.shock(g));
  assert.equal(left.hp,7);
  assert.equal(right.hp,38);
});

test('replaying a late furnace after restore keeps offers, shock and ball trajectories deterministic',()=>{
  const g=F.create('endless',20261219);
  Object.assign(g,{stage:12,round:12,turn:154,ammo:60,blocks:[],
    perks:{rack:5,hammer:2,heat:3,drill:6,pull:3,blast:8,twin:8}});
  skip(g);
  assert.equal(g.stage,13);
  const copy=F.restore(F.save(g),'endless');
  for(let turn=0;turn<8;turn++){
    for(const run of [g,copy]){
      if(run.phase==='draft')F.upgrade(run,run.offers[0]);
      const target=F.weakPoint(run);
      F.fire(run,target?Math.atan2(target.x-run.origin,F.BASE-target.y):0);
      for(let i=0;i<120;i++)F.tick(run);
      F.shock(run);
      finish(run);
    }
    assert.equal(F.save(copy),F.save(g));
    assert.equal(g.phase,copy.phase);
    assert.ok(Number.isSafeInteger(g.score));
    assert.ok(g.blocks.every(o=>o.hp>0&&o.hp<=o.max));
    assert.ok(g.phase!=='lost');
  }
  assert.ok(g.score>0);
});


// Optional, deterministic balance check. Keep the normal project test run short.
// PowerShell: $env:RICOCHET_BALANCE='1'; node --test test/ricochet.test.cjs
if(process.env.RICOCHET_BALANCE==='1'){
  test('endless balance sample for the same 16 seeds per route', t=>{
    const mean=xs=>xs.length?Number((xs.reduce((a,b)=>a+b,0)/xs.length).toFixed(2)):null;
    for(const focus of ['first',...Object.keys(F.perks),'random']){
      const stages=[],late=[],hot=[];
      for(let seed=32;seed<48;seed++){
        const g=F.create('endless',seed);
        let rng=1000+seed*73411;
        while(g.phase!=='lost' && g.stage<=26){
          if(g.phase==='draft')assert.ok(F.upgrade(g,g.offers.includes(focus)?focus:g.offers[0]));
          const solids=g.blocks.filter(b=>['core','ore','bomb'].includes(b.kind)).sort((a,b)=>b.y-a.y);
          const o=solids[0],urgent=o?.row===9;
          const stage=g.stage,round=g.round,threshold=F.target(g);
          let angle=o?Math.atan2(o.x-g.origin,F.BASE-o.y):g.angle;
          if(focus==='random'){
            rng=(Math.imul(rng,1664525)+1013904223)>>>0;
            angle=(rng/4294967296-.5)*2.58;
          }
          assert.ok(F.fire(g,angle));
          while(g.phase==='flight'){
            F.tick(g);
            if(!g.spent && g.time>1.1 && (urgent||[5,10,14].includes(round)))F.shock(g);
          }
          if(stage>=8&&stage<=12){
            late.push(Math.min(g.time,3)+Math.max(g.time-3,0)/2);
            hot.push(g.combo>=threshold?100:0);
          }
          g.events.length=0;
          assert.ok(g.turn<=26*17+1);
        }
        stages.push(g.stage);
      }
      t.diagnostic(JSON.stringify({focus,stages,average:mean(stages),lateVolleys:late.length,
        lateSecondsAtNormalSpeed:mean(late),overdrivePercent:mean(hot)}));
    }
  });
}

test('coil duration has diminishing returns and its preview matches the first shot',()=>{
  const g=isolated(F.block(5,5,'ore',50));
  const times=[];
  for(let rank=0;rank<=3;rank++){
    g.perks.pull=rank;
    times.push(F.pullTime(g));
  }
  assert.deepEqual(times,[0,1,1.8,2.4]);
  assert.match(F.description({...g,perks:{...g.perks,pull:1}},'pull'),/1 → 1.8/);
  const a=.32;
  const path=F.preview(g,a);
  assert.ok(path.length>3);
  const p=path.at(-1);
  assert.ok(p.bonus);
  F.fire(g,a);
  while(g.phase==='flight'&&!g.combo)F.tick(g);
  const b=g.balls[0];
  assert.ok(g.events.some(e=>e.type==='crit'));
  assert.ok(Math.hypot(p.x-b.x,p.y-b.y)<4);
});

test('coil only steers the magazine, while a board magnet guides shards too',()=>{
  const launchSplit=magnet=>{
    const g=isolated(F.block(3,8,'split'),F.block(5,6,'ore',60));
    if(magnet)g.blocks.push(F.block(3,7,'magnet'));
    g.perks.pull=3;
    F.fire(g,0);
    while(g.phase==='flight' && g.balls.length<2)F.tick(g);
    const [steel,shard]=g.balls;
    assert.ok(!shard.steel);
    assert.ok(steel.steel);
    assert.equal(F.guided(g,shard),false);
    assert.equal(F.guided(g,g.balls[0]),true);
    // Parallel paths to the right of the launcher; the ore is ahead and off axis.
    const sample=()=>{
      for(const b of [shard,g.balls[0]])Object.assign(b,{x:332,y:594,vx:0,vy:-880});
      F.tick(g);
    };
    sample();
    assert.equal(shard.vx,0);
    assert.ok(g.balls[0].vx>0);
    if(magnet){
      Object.assign(g.balls[0],{x:g.origin,y:F.block(3,7,'magnet').y+18,vx:0,vy:-880});
      F.tick(g);
      assert.ok(g.pickupTime>2.4);
      assert.equal(F.guided(g,shard),true);
      sample();
      assert.ok(shard.vx>0);
    }
    F.recall(g);
    assert.equal(g.pickupTime,0);
    assert.equal(F.guided(g,shard),false);
    assert.equal(F.guided(g,steel),false);
  };
  launchSplit(false);launchSplit(true);
});

// Supplemental balance labs opt in via RICOCHET_BALANCE=routes or =late.
// Use dispersed seeds and identical input policies across each paired run.
function trialSeed(index) {
  const x=Math.imul(index+113,0x9e3779b1);
  const y=Math.imul(x^(x>>>16),0x85ebca6b);
  return (y^(y>>>13))>>>0;
}
function trialShot(g,aim='front',timed=false) {
  const threats=g.blocks.filter(b=>['core','ore','bomb'].includes(b.kind)).sort((a,b)=>b.row-a.row);
  const first=threats[0],round=g.round;
  const direct=b=>F.clamp(Math.atan2(b.x-g.origin,F.BASE-b.y),-F.LIMIT,F.LIMIT);
  let angle=first?direct(first):g.angle;
  if(first&&aim==='core')angle=direct(threats.find(b=>b.kind==='core')||first);
  if(first&&aim==='slope')angle=F.clamp(angle+(g.turn%2 ? .042 : -.042),-F.LIMIT,F.LIMIT);
  if(first&&aim==='wall')angle=g.origin<320?1.19:-1.19;
  if(first&&aim==='mark'){
    const mark=F.weakPoint(g);
    if(mark&&mark.row>=first.row-3){
      for(const bias of [0,-.028,.028,-.056,.056,-.104,.104]){
        const a=F.clamp(direct(mark)+bias,-F.LIMIT,F.LIMIT);
        if(F.preview(g,a).at(-1).bonus){angle=a;break;}
      }
    }
  }
  assert.ok(F.fire(g,angle));
  let tick=0;
  while(g.phase==='flight'){
    F.tick(g);tick++;
    if(g.spent||g.phase!=='flight')continue;
    if(timed){
      if(tick%15||g.time<=.3)continue;
      const near=F.shockTargets(g);
      if((near.size>=6&&g.time>1.1)||(round===7&&near.size>=2)||
         [...near.keys()].some(o=>o.row===9||o.kind==='core'))F.shock(g);
    }else if(g.time>1.1&&(first?.row===9||[5,10,14].includes(round)))F.shock(g);
  }
  assert.ok(tick<=Math.ceil(F.FLIGHT/F.STEP)+2);
  g.events.length=0;
}
const average=values=>Number((values.reduce((a,b)=>a+b,0)/values.length).toFixed(2));
if(process.env.RICOCHET_BALANCE==='routes'){
  test('full campaigns with legal draft choices and different magnet priorities',t=>{
    for(const route of ['maxPull','nopull','two','mix']){
      const stages=[];
      for(let i=3000;i<3024;i++){
        const g=F.create('endless',trialSeed(i));
        while(g.phase!=='lost'&&g.stage<=26){
          if(g.phase==='draft'){
            const aimFor=route==='maxPull'?3:route==='two'?2:0;
            const pick=route==='mix'?g.offers.slice().sort((a,b)=>g.perks[a]-g.perks[b])[0]:
              (g.perks.pull<aimFor&&g.offers.includes('pull')?'pull':g.offers.find(k=>k!=='pull'));
            assert.ok(F.upgrade(g,pick));
          }
          trialShot(g);
        }
        stages.push(g.stage);
      }
      t.diagnostic(JSON.stringify({route,stages,average:average(stages),
        reached:[10,15,20].map(n=>stages.filter(s=>s>=n).length)}));
    }
  });
}
if(process.env.RICOCHET_BALANCE==='late'){
  test('matched late furnaces with equal points, boards and starting positions',t=>{
    // These fixtures isolate a single furnace. The full runs above test draft availability.
    const arms=[
      ['mix',0,'front',false],['mix',3,'front',false],
      ['mix',3,'mark',false],['mix',3,'front',true],
      ['mix',0,'mark',true],['mix',3,'mark',true],
      ['power',3,'mark',true],['area',3,'mark',true],
      ['mix',3,'core',false],['mix',3,'slope',false],['mix',3,'wall',false]
    ];
    const points={
      mix:['drill','twin','blast','hammer'],
      power:['drill','twin','drill','blast','twin','hammer'],
      area:['hammer','blast','hammer','drill','blast','twin']
    };
    for(const level of [14,18,23]){
      for(const [build,pull,aim,timed] of arms){
        const turns=[],scores=[];
        let clears=0;
        for(let i=4100;i<4120;i++){
          const seed=trialSeed(i),g=F.create('endless',seed),order=points[build];
          Object.assign(g,{stage:level-1,round:11,turn:(level-1)*13,ammo:F.CAP,origin:35+seed%570,blocks:[]});
          Object.assign(g.perks,{rack:4,heat:3,pull});
          const remaining=3*(level-1)-7-pull;
          for(let j=0;j<remaining;j++)g.perks[order[j%order.length]]++;
          skip(g);
          let n=0;
          while(g.stage===level&&g.phase!=='lost'){
            if(g.phase==='draft'){
              if(g.round>1)g.perks[g.round===4?'drill':'blast']++;
              g.phase='aim';g.offers=[];
            }
            trialShot(g,aim,timed);n++;
          }
          if(g.stage>level)clears++;
          turns.push(n);scores.push(g.score);
        }
        t.diagnostic(JSON.stringify({level,build,pull,aim,timed,clears,n:turns.length,
          turns:average(turns),score:Math.round(average(scores))}));
      }
    }
  });
}
