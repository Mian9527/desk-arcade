'use strict';
// Play fixed-seed drills with ordinary input commands. Bots receive only their own view.
// This compares rules under scripted behaviour, it cannot estimate a human win rate.
const O=process.env.OFFICE_RULES?require(process.env.OFFICE_RULES):require('../release/public/office/logic.js');
const rounds=Math.min(500,Math.max(1,Number(process.argv[2])||40));
const seed0=Number(process.argv[3])||0;
function play(n,style,i){
 const roles=n===-1?['staff']:['chief',...Array(n).fill('staff')];
 const g=O.make(Math.imul(0x9e3779b9,i+seed0+1)>>>0,roles),last=roles.map(()=>-1);
 let clues=0,seen=0,moves=0,first=-1;
 const delay=27+(i%7)*5;
 for(let frame=0;frame<2701&&g.round==='play';frame++){
   if(n>=0&&frame%delay===0){
     const v=O.view(g,0),b=v.people[0];
     const fish=v.people.filter(a=>a.clue==='fish');
     const odd=v.people.filter(a=>a.clue==='odd');
     if(fish.length&&first<0)first=v.t;
     clues+=fish.length;seen+=!!fish.length;
     if(style!=='idle'&&v.t>=4&&v.scanCd<=0&&v.watch<0&&!fish.length)O.input(g,0,{type:'scan'});
     if(style!=='idle'&&v.watch<0&&v.cd<=0){
       const pool=fish.length?fish:(style==='quick'||(i+frame/delay)%4===0)?odd:[];
       const to=pool.sort((a,c)=>O.dist(b,a)-O.dist(b,c))[0];
       if(to){O.input(g,0,{type:'use',id:to.id});moves++}
     }
   }
   for(let k=n===-1?0:1;k<roles.length;k++){
     if((frame+5*k)%(15+(i+k)%8)!==0)continue;
     const s=O.view(g,k),me=s.people[s.id];
     if(me.caught||s.goal<0||me.acting)continue;
     if(style!=='rush'&&s.cd<=0&&(s.pursued||s.heat>=57)&&!s.exposed){
       O.input(g,k,{type:'use'});last[k]=-1;continue;
     }
     if(s.goal!==last[k]){
       const [x,y]=O.posts[s.goal];O.input(g,k,{type:'walk',x,y});last[k]=s.goal;
     }
   }
   O.step(g);
 }
 if(!g.winner)throw Error('round stalled');
 return {win:+(g.winner==='chief'),t:g.t,miss:g.missed,caught:g.caught,clues,moves,first};
}
const args=process.argv.slice(4),modes=args.length?args:['-1/rush','-1/guard','0/guard','1/guard','2/guard','3/guard','4/guard','5/guard','6/guard','7/guard'];
for(const key of modes){
 const [n,style]=key.split('/'),runs=Array.from({length:rounds},(_,i)=>play(Number(n),style,i));
 const avg=k=>(runs.reduce((s,v)=>s+v[k],0)/runs.length).toFixed(1);
 console.log(key.padEnd(10),'chief '+runs.reduce((s,r)=>s+r.win,0)+'/'+rounds,'avg sec '+avg('t'),'catch '+avg('caught'),'miss '+avg('miss'),'first fish '+avg('first'),'checks '+avg('moves'));
}
