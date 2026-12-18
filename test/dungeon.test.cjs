'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const E=require('../release/public/dungeon/engine.js'),D=require('../release/public/dungeon/data.js');
const run=(seed=51513,id='sword',hard=false)=>{
  const g=E.init(seed,hard);assert.equal(E.begin(g,id),true);return g;
};
function step(g,frames,input={}){
  for(let i=0;i<frames;i++){g.events.length=0;E.step(g,input)}
}
test('30 weapons in six classes and 26 rooms have complete definitions',()=>{
  assert.equal(D.arms.length,30);
  assert.equal(new Set(D.arms.map(w=>w.icon)).size,30);
  assert.equal(new Set(D.arms.map(w=>w.group)).size,6);
  assert.equal(D.stages.length,16);assert.equal(D.bosses.length,10);
  for(const w of D.arms)assert.ok(w.awaken&&w.cd>0&&w.range>0&&w.damage>0&&!D.gear[w.id]);
  for(const [area,v] of Object.entries(D.areas)){
    assert.ok(v[0]&&v[1]&&v[4]);
    v[2].split(' ').forEach(k=>assert.ok(D.foes[k]));
    if(D.bosses.includes(area))assert.ok(D.foes[area]);
  }
});
test('opening loadout is seeded, never duplicates a weapon, and refreshes at most twice',()=>{
  const sets=[new Set(),new Set(),new Set()];
  for(let i=1;i<=220;i++){
    const g=E.init(i*17393);assert.deepEqual(g,E.init(i*17393));const original=[...g.choices];
    assert.equal(new Set(g.choices.map(id=>D.weapons[id].group)).size,3);
    original.forEach(w=>sets[0].add(w));sets[1].add(Object.values(g.gear)[0]);sets[2].add(g.boss);
    assert.ok(E.reroll(g));assert.ok(!g.choices.some(w=>original.includes(w)));
    assert.ok(E.reroll(g));assert.ok(!E.reroll(g));assert.ok(!E.choose(g,8));assert.ok(E.choose(g,0));
    assert.ok(!E.begin(g,'bolt'));assert.ok(!E.reroll(g));
  }
  assert.deepEqual(sets.map(x=>x.size),[30,12,10]);
});
test('every weapon can hit a target at close range both before and after awakening',()=>{
  for(const arm of D.arms)for(const floor of [1,3]){
    const g=run(541,arm.id);g.floor=floor;g.nextSpawn=100;g.gear={};g.cool.attack=0;
    g.mobs.push({kind:'slime',x:595,y:310,r:22,birth:0,hp:9999,max:9999,attack:0,speed:0,cd:100,ice:0,id:101,vx:0,vy:0,hit:0,spin:0});
    step(g,48);assert.ok(g.damage>0,arm.name+' '+floor);
    assert.equal(E.awakened(g),floor===3);
    if(arm.id==='orbit')assert.equal(E.blades(g).length,floor===1?3:5);
    if(arm.id==='lamp')assert.equal(E.pets(g).length,floor===1?2:3);
  }
});
test('dash has a direction, a cooldown and invulnerability, and respects narrow room bounds',()=>{
  const g=run();g.p.ifr=0;g.gear={feet:'flash'};g.limit=[178,422];const before=g.p.y;
  step(g,1,{y:-1,x:0,dash:true});assert.ok(g.p.cd>1&&g.p.cd<2&&g.p.ifr>0);
  const cd=g.p.cd;step(g,15,{y:-1,x:0,dash:true});
  assert.ok(g.p.y<before&&g.p.y>=178);assert.ok(g.p.cd<cd);assert.ok(g.p.ifr>0);
});
test('automatic checkpoints restore deterministic combat, drafts and rerolls',()=>{
  const g=run(31721281,'lamp');step(g,205,{x:1,y:.27});const h=E.restore(E.save(g));
  assert.ok(h);step(h,81);step(g,81);
  assert.equal(E.save(g),E.save(h));
  g.p.xp=E.need(g);step(g,1);assert.equal(g.phase,'skill');
  const t=g.time;step(g,50);assert.equal(g.time,t);
  const copy=E.restore(E.save(g));E.reroll(copy);E.reroll(g);assert.deepEqual(copy.choices,g.choices);
  const which=g.choices[1];assert.ok(E.choose(g,1));assert.equal(g.ability[which],1);assert.equal(g.phase,'play');
  assert.equal(E.restore('broken'),null);assert.equal(E.restore('{"version":1}'),null);
});
test('hostile fields warn first, a shield absorbs one hit and a cloak revives only once',()=>{
  const g=run();g.p.ifr=0;g.gear={body:'soul'};g.p.shield=true;g.ability.shield=1;
  g.fields=[{kind:'lava',x:g.p.x,y:g.p.y,r:128,delay:.4,time:4,damage:500,cd:0}];
  step(g,20);assert.ok(g.p.shield);
  step(g,10);assert.ok(!g.p.shield);assert.equal(g.p.hp,100);
  g.p.ifr=0;step(g,1);assert.ok(g.revived);assert.equal(g.p.hp,50);
  g.p.ifr=0;step(g,1);assert.equal(g.phase,'lost');assert.ok(!E.restore(E.save(g)));
});
test('different foes and hazards spawn on all stages and ten bosses change phases',()=>{
  const hazards=new Set();
  for(const id of [...D.stages,...D.bosses]){
    const g=run(5388);g.phase='route';g.floor=D.bosses.includes(id)?9:1;
    g.choices=[{area:id,bonus:'heart'}];E.choose(g,0);g.p.ifr=100;g.cool.attack=100;g.gear={};
    if(g.floor===10){
      const b=g.mobs[0];assert.equal(b.kind,id);assert.ok(b.boss);step(g,105);assert.equal(b.stage,1);
      b.hp=b.max*.5;step(g,1);assert.equal(b.stage,2);b.hp=b.max*.27;step(g,1);assert.equal(b.stage,3);
      step(g,160);assert.ok(g.fields.length||g.shots.length||b.rush>0||b.wind>0||b.pattern>0);
      b.hp=0;step(g,1);assert.equal(g.phase,'won');
    }else{
      step(g,197);assert.ok(g.fields.length,id);assert.ok(g.mobs.length);
      hazards.add(g.fields.map(h=>h.kind).join(','));
    }
  }
  assert.equal(hazards.size,16);
});
test('a full ten floor run allows gear, weapon changes, route bonuses and boss victory',()=>{
  for(const w of D.arms){
    const g=run(319271923,w.id);g.p.hp=g.p.max=20000;
    let skills=0,chests=0,doors=0;
    for(let i=0;i<50000&&g.phase!=='won';i++){
      if(g.phase==='play'){
        const theta=i/54,px=500+190*Math.sin(theta),py=305+155*Math.cos(theta);
        step(g,1,{x:px-g.p.x,y:py-g.p.y,dash:i%211===0});continue;
      }
      const saved=E.restore(E.save(g));assert.ok(saved);assert.equal(new Set(g.choices).size,g.choices.length);
      if(g.phase==='skill'){skills++;assert.equal(g.choices.length,4);E.choose(g,1)}
      else if(g.phase==='chest'){
        chests++;const key=g.choices[chests===1?2:0];E.choose(g,chests===1?2:0);
        assert.ok(g.weapon===key||Object.values(g.gear).includes(key));assert.equal(g.phase,'route');
      }else if(g.phase==='route'){
        doors++;assert.equal(g.choices.length,(doors+1)%5===0?1:2);
        for(const option of g.choices)assert.equal(g.route.includes(option.area),false);
        E.choose(g,0);
      }else assert.fail(g.phase);
    }
    assert.equal(g.phase,'won',w.id);assert.equal(chests,9);assert.equal(doors,9);
    assert.ok(skills>=12);assert.equal(new Set(g.route).size,10);
    assert.ok(g.kills>=230);assert.notEqual(g.weapon,w.id);
  }
});
