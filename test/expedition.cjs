'use strict';
// Run entire expeditions through the input API with no health, stat, gear or time overrides.
const assert=require('node:assert/strict'),E=require('../release/public/dungeon/engine.js'),D=require('../release/public/dungeon/data.js');
function decision(g){
 const pref=g.phase==='skill'?['shield','spirit','leech','giant','hpMax','regen','force','armor','agility','strength','echo','swift','lightning','aim','crit','storm','swarm','finish','cull','icicle','sniper','rend','plated','thrive','safety','brawl','pack','blaze','dew','lookout','opener','meteor','hail','reach','surge','step','nova','wave']:
  ['soul','prism','sun','fang','ruby','shell','snow','ember','flash'];
 if(g.phase==='route')return Math.max(0,g.choices.findIndex(r=>r.trial));
 if(g.phase==='chest'&&g.p.hp<g.p.max*.55&&!g.choices.includes('soul'))return -1;
 if(g.phase==='skill'){
   const scored=g.choices.map((k,i)=>{
     const pos=pref.indexOf(k),cost=E.growth.price(g,k);
     return {i,score:(pos<0?8:56-pos)-(cost>g.points?17:0)-4*(cost-1)+(g.pin===k?20:0)};
   });
   return scored.sort((a,b)=>b.score-a.score)[0].i;
 }
 return pref.map(k=>g.choices.indexOf(k)).find(i=>i!==-1)??(g.phase==='skill'?0:-1);
}
function travel(g){
 const p=g.p,t=g.trial,m=E.nearest(g,p);
 const quest=t&&!t.done?t.points.find(x=>!x.lit):null;
 const near=D.weapons[g.weapon].range<250;
 const offset=g.time*1.05;
 let x=500+210*Math.cos(offset)-p.x,y=300+156*Math.sin(offset)-p.y;
 if(quest){
  x=quest.x-p.x;y=quest.y-p.y;
  if(Math.hypot(x,y)<5)x=y=0;
 }else if(m&&near){
  const a=E.angle(p,m),gap=E.dist(p,m)-m.r-79;
  x=gap*Math.cos(a)-57*Math.sin(a);y=gap*Math.sin(a)+57*Math.cos(a);
 }
 let dash=false;
 if(m&&!quest&&g.p.cd<=0&&E.dist(p,m)<m.r+46)dash=true;
 return {x,y,dash,cast:g.energy===100&&(!near||m&&E.dist(p,m)<185)};
}
function run(id,seed,hard=false){
 let g=E.init(seed,hard);assert.ok(E.begin(g,id));let checks=0;
 for(let i=0;i<60*550&&!['won','lost'].includes(g.phase);i++){
   if(g.phase!=='play'||i%173===0){
     const save=E.save(g);g=E.restore(save);
     assert.ok(g,id+' at tick '+i);assert.equal(E.save(g),save);checks++;
   }
   if(g.phase==='play')E.step(g,travel(g));
   else assert.ok(E.choose(g,decision(g)),g.phase);
 }
 assert.ok(['won','lost'].includes(g.phase),id+' stalled on '+g.floor);
 return {id,phase:g.phase,stage:g.floor,boss:g.boss,time:Math.round(g.time),casts:g.casts,trials:g.completed.length,quests:g.growth.quests,bosses:g.growth.bossKills,checks};
}
if(require.main===module){
 const rounds=Number(process.argv[2]||3);
 if(!Number.isInteger(rounds)||rounds<1||rounds>150)throw Error('Expected a run count between 1 and 150');
 for(const weapon of D.arms){
   const rows=Array.from({length:rounds},(_,i)=>run(weapon.id,319271923+i*83063,process.argv.includes('--hard')));
   const passes=rows.filter(r=>r.phase==='won');
   console.log(weapon.name,passes.length+'/'+rounds,'cleared',passes.map(r=>r.time).join('/'),'seconds;',rows.reduce((sum,x)=>sum+x.checks,0),'checkpoints');
 }
}
module.exports={run,decision,travel};
