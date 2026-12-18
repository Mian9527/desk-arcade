'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const D=require('../release/public/dungeon/data.js'),E=require('../release/public/dungeon/engine.js');
const {decision,travel}=require('./expedition.cjs');
function start(level=0,endless=false,seed=319271923,weapon='kite'){
 const g=E.init(seed,level,endless);assert.ok(E.begin(g,weapon));return g;
}
function reload(g){
 const saved=E.save(g),copy=E.restore(saved);
 assert.ok(copy,[g.floor,g.phase,g.area,g.weapon].join(' '));
 assert.equal(E.save(copy),saved);
 return copy;
}
// Only for boundary tests. Full runs in expedition.test and below use real player input.
function advance(g){
 assert.equal(g.phase,'play');
 g.mobs=[];g.spawned=g.target;g.floorKills=g.target;E.step(g);
 let n=0;
 while(!['play','won','lost'].includes(g.phase)){
   assert.ok(++n<20,'stuck in draft');
   g=reload(g);
   assert.ok(E.choose(g,g.phase==='chest'?2:0));
 }
 return g;
}
test('the catalog has six playable classes, distinct sprites, a complete bestiary and ten skill schools',()=>{
 assert.equal(D.goal,10);assert.equal(D.arms.length,30);assert.equal(D.groups.length,6);
 assert.equal(D.monsters.length,30);assert.equal(D.bosses.length,10);assert.equal(D.stages.length,16);
 for(const group of D.groups){
   assert.ok(D.arts[group]);assert.equal(D.arms.filter(w=>w.group===group).length,5);
 }
 assert.equal(new Set(D.arms.map(w=>w.name)).size,30);
 assert.equal(new Set(D.arms.map(w=>D.atlas(w.icon,true).join('/'))).size,30);
 const all=Object.values(D.foes);
 assert.equal(new Set(all.map(f=>D.atlas(f[1]).join('/'))).size,40);
 for(const foe of all){assert.ok(foe[7],foe[0]);assert.ok(D.atlas(foe[1])[0])}
 const monsters=new Set(D.stages.flatMap(k=>D.areas[k][2].split(' ')));
 assert.deepEqual(monsters,new Set(D.monsters));
 for(const key of D.bosses)assert.ok(D.areas[key]&&D.foes[key]);
 const keys=Object.keys(D.skills);
 assert.equal(keys.length,100);assert.equal(new Set(keys.map(k=>D.skills[k][0])).size,100);
 assert.equal(Object.keys(D.schools).length,10);
 assert.deepEqual(new Set(Object.values(D.schools).flat()),new Set(keys));
 for(const [title,ids] of Object.entries(D.schools)){
   assert.equal(ids.length,10);
   for(const k of ids)assert.equal(D.skills[k][5],title);
 }
});
test('all 100 powers and all starting weapons are obtainable in random drafts',()=>{
 const found=new Set(),weapons=new Set(),bosses=new Set();
 for(let n=0;n<1200;n++){
  // Sample the full 32-bit seed range used by crypto.getRandomValues in the client.
  const g=E.init(Math.imul(n+1,0x9e3779b1));
  assert.equal(new Set(g.choices.map(k=>D.weapons[k].group)).size,3);
  g.choices.forEach(w=>weapons.add(w));bosses.add(g.boss);
  E.choose(g,0);g.p.xp=E.need(g);E.step(g);assert.equal(g.phase,'skill');
  for(let roll=0;roll<2;roll++){
   assert.equal(new Set(g.choices).size,4);
   const skills=g.choices.filter(k=>D.skills[k]);
   assert.equal(skills.length,2);skills.forEach(k=>found.add(k));
   const prev=g.choices.slice();assert.ok(E.reroll(g));assert.ok(!g.choices.some(k=>prev.includes(k)));
  }
 }
 assert.deepEqual(found,new Set(Object.keys(D.skills)));
 assert.deepEqual(weapons,new Set(Object.keys(D.weapons)));
 assert.deepEqual(bosses,new Set(D.bosses));
});
test('difficulty is saved and changes elite placement, predictions, beams and boss phase',()=>{
 assert.deepEqual(D.difficulties.map(d=>d.name),['普通','险境','噩梦','炼狱']);
 assert.equal(E.init(13,false).difficulty,0);assert.equal(E.init(13,true).difficulty,1);
 for(let level=0;level<4;level++){
  let g=start(level);assert.equal(g.difficulty,level);assert.equal(!!g.affix,level===3);
  if(level){
   const a=D.difficulties[level-1],b=E.rules(g);
   for(const k of ['hp','speed','hurt','shot'])assert.ok(a[k]<b[k]);
   assert.ok(a.tempo>b.tempo&&a.grace>b.grace);
  }
  const elites=[];
  while(g.spawned<g.target){
   g.mobs=[];E.step(g);elites.push(...g.mobs.filter(m=>m.elite));
  }
  assert.equal(elites.length,[0,1,2,2][level]);
  g=advance(advance(g));assert.equal(g.floor,3);E.step(g);
  g.cool.pressure=0;E.step(g);
  const kinds=g.fields.map(f=>f.kind);
  if(!level)assert.deepEqual(kinds,[]);
  if(level===1)assert.ok(kinds.includes('stone'));
  if(level>=2)assert.equal(kinds.filter(k=>k==='line').length,level-1);
  g=advance(advance(reload(g)));assert.equal(g.floor,5);assert.equal(g.mobs[0].stage,level===3?2:1);
  assert.equal(reload(g).difficulty,level);
 }
});
test('old five-floor saves keep health, equipment and difficulty and continue after the midpoint',()=>{
 for(const level of [0,1]){
  let g=start(level,false,3926,'sword');g.boss='king';
  while(g.floor<5)g=advance(g);
  g.p.hp=55;g.version=2;
  for(const k of ['difficulty','endless','growth','floorHits','still','affix','timed','defeated'])delete g[k];
  for(const k of ['quiver','mod','pressure','mercy'])delete g.cool[k];
  const next=E.restore(E.save(g));
  assert.ok(next);assert.equal(next.difficulty,level);assert.equal(next.endless,false);
  assert.equal(next.p.hp,55);assert.equal(next.weapon,g.weapon);assert.equal(next.area,g.area);
  assert.deepEqual(next.gear,g.gear);
  const six=advance(next);assert.equal(six.floor,6);assert.equal(six.growth.bossKills,1);
  assert.notEqual(six.boss,g.area);
 }
});
test('a full unassisted endless expedition crosses the second boss and enters a modified eleventh floor',()=>{
 let g=start(0,true);const areas=new Set();
 for(let i=0;g.floor<11&&i<60*400;i++){
  areas.add(g.area);
  assert.ok(!['lost','won'].includes(g.phase),g.floor+' '+g.phase);
  if(g.phase!=='play'||i%197===0)g=reload(g);
  if(g.phase==='play')E.step(g,travel(g));else assert.ok(E.choose(g,decision(g)));
 }
 assert.equal(areas.size,10);assert.equal(g.floor,11);assert.ok(D.affixes[g.affix]);assert.equal(g.growth.bossKills,2);
 assert.equal(reload(g).endless,true);
});
test('long endless rotation cycles every boss, does not repeat recent rooms, and bounds save history',()=>{
 let g=start(3,true);const leaders=[],visited=[];
 for(let floor=1;floor<=105;floor++){
  assert.equal(g.floor,floor);assert.equal(g.phase,'play');assert.ok(g.target<=48);
  assert.equal(g.route.length,Math.min(16,floor));assert.equal(g.loot.length,Math.min(30,floor));
  if(floor%5===0){
   assert.ok(D.bosses.includes(g.area));assert.notEqual(leaders.at(-1),g.area);
   leaders.push(g.area);
  }else{
   assert.ok(!visited.slice(-12).includes(g.area));visited.push(g.area);assert.ok(D.affixes[g.affix]);
  }
  g=advance(reload(g));
 }
 assert.equal(new Set(leaders.slice(0,10)).size,10);assert.equal(g.growth.bossKills,21);
 assert.equal(new Set(visited).size,16);assert.ok(E.save(g).length<18000);
});
test('exhausted skill slots and attributes give recovery without unbounded damage or empty drafts',()=>{
 let g=start(2,true);
 for(const id of ['spirit','spark','wave','meteor','hail','leech','shield','crit'])g.ability[id]=E.growth.max(id);
 for(const id of Object.keys(E.growth.attrs))g.stats[id]=E.growth.max(id);
 g.p.hp=65;
 g=reload(g);g.p.xp=E.need(g);E.step(g);assert.equal(g.phase,'play');assert.equal(g.growth.legacy,0);assert.ok(g.p.hp>=77);g.p.ifr=30;
 for(let t=0;t<60*25;t++){
  if(g.phase==='play')E.step(g,travel(g));else assert.ok(E.choose(g,decision(g)));
  if(t%90===0)g=reload(g);
  assert.ok(g.shots.length<=350&&g.fields.length<=135&&g.effects.length<=140);
 }
 assert.ok(g.kills>10);assert.ok(g.p.hp>0);
});
