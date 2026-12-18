'use strict';
const {run}=require('./expedition.cjs'),D=require('../release/public/dungeon/data.js');
const loops=Number(process.argv[2]||2);
const sets=Array.from({length:loops},(_,i)=>319271923+Math.imul(i,289263001));
for(const [level,mode] of D.difficulties.entries()){
 const scores=[];
 for(const w of D.arms){
   const rows=sets.map(seed=>run(w.id,seed,level));
   scores.push(...rows);
   console.log([mode.name,w.name,rows.map(x=>x.phase==='won'?'✓'+x.time:x.stage).join(' ')].join('  '));
 }
 const clears=scores.filter(r=>r.phase==='won');
 console.log('SUMMARY',mode.name,clears.length+'/'+scores.length,'average stage', (scores.reduce((n,r)=>n+r.stage,0)/scores.length).toFixed(2),'avg seconds',Math.round(scores.reduce((n,r)=>n+r.time,0)/scores.length),'restored',scores.reduce((n,r)=>n+r.checks,0));
}
