'use strict';
// Wire frames contain only puzzle fields. Rebuild the engine header from a numeric seed.
const PuzzleFrames=(()=>{
 const games=['net','lightup','loopy','galaxies'];
 function project(log,seq){
  const f=seq?log.events[seq-1]:log.initial;
  const pos=Number(f.save.match(/^STATEPOS:\d+:(\d+)/m)[1])-1;
  const moves=Array.from(f.save.matchAll(/^(?:MOVE|SOLVE) +:\d+:(.+)$/gm),m=>m[1]);
  const seed=f.save.match(/^SEED +:\d+:(\d+)/m)[1];
  return {seq,level:log.level,status:f.result,action:f.action?.type||'start',elapsed:f.elapsed,
    seed,pos,move:pos?moves[pos-1]:''};
 }
 function valid(id,f){
  if(!games.includes(id)||typeof f.seed!=='string'||!/^\d{1,20}$/.test(f.seed)||
     !Number.isInteger(f.pos)||f.pos<0||f.pos>f.seq||typeof f.move!=='string'||f.move.length>3000)return false;
  if(!f.pos)return f.move==='';
  const n={net:[5,7,9],lightup:[7,8,10],loopy:[5,7,10],galaxies:[5,7,7]}[id][['easy','normal','hard'].indexOf(f.level)];
  if(id==='loopy')return /^S?(?:\d{1,3}[ynu])+$/.test(f.move)&&f.move.match(/\d+/g).every(i=>Number(i)<2*n*(n+1));
  const parts=f.move.split(';');
  if(parts[0]==='S')parts.shift();
  return parts.length>0&&parts.every(part=>{
   if(id==='galaxies')return /^(?:[EU]\d{1,2},\d{1,2}|A\d{1,2},\d{1,2},\d{1,2},\d{1,2})$/.test(part)&&part.match(/\d+/g).every(i=>Number(i)<2*n);
   return (id==='net'?/^[ACFL]\d,\d$/:/^[IL]\d,\d$/).test(part)&&Number(part[1])<n&&Number(part[3])<n;
  });
 }
 function advance(state,f){
  if(!f.seq)return {seed:f.seed,moves:[]};
  if(!state||state.seed!==f.seed||f.pos>state.moves.length+1)return null;
  const moves=state.moves.slice(0,Math.max(0,f.pos-1));
  if(f.pos)moves.push(f.move);
  return {seed:f.seed,moves};
 }
 function restore(api,base,moves){
  const line=(key,v)=>key.padEnd(8)+':'+String(v).length+':'+v+'\n';
  const size=moves.length+1;
  api.load(base.split('NSTATES')[0]+line('NSTATES',size)+line('STATEPOS',size)+
   moves.map(m=>line(m.startsWith('S')?'SOLVE':'MOVE',m)).join(''));
 }
 return {games,project,valid,advance,restore};
})();
if(typeof module!=='undefined')module.exports=PuzzleFrames;
