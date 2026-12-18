'use strict';
// Offline comparison. Recreate the old targeting policy only in this benchmark.
const {Match,cells,locate,flightRange,botAim}=require('../release/game.cjs');
const {performance}=require('node:perf_hooks');
const origin=cells.find(c=>c.ring===0),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const safe=(tiles,x,y)=>tiles.has(locate(x,y)?.id);
function legacy(g,p){
  const rng=g.rng,live=g.players.filter(b=>b.i!==p.i&&b.hp>0);
  const roll=rng(),danger=g.map.danger.includes(locate(p.x,p.y)?.id);
  if(!danger&&roll<.09)return {x:0,y:0};
  let target,speed;
  const item=g.map.items.filter(i=>dist(p,i)<340).sort((a,b)=>dist(a,p)-dist(b,p))[0];
  if(item&&roll<.36&&!danger){target=item;speed=Math.min(1,(dist(p,item)+12)/flightRange);}
  else if(live.length&&roll<.94){
    const choices=live.map(b=>({b,s:Math.abs(230-dist(b,p))+rng()*144-b.loot*3}));
    target=choices.sort((a,b)=>a.s-b.s)[0].b;speed=.61+rng()*.365;
  }else {target=origin;speed=Math.min(.83,(dist(p,origin)+rng()*60)/flightRange);}
  let angle=Math.atan2(target.y-p.y,target.x-p.x)+(rng()-.5)*.46;
  const tiles=new Set(g.map.tiles);
  for(let d=44;d<Math.min(230,dist(p,target));d+=28){
    if(!safe(tiles,p.x+d*Math.cos(angle),p.y+d*Math.sin(angle))){
      angle=Math.atan2(-p.y,-p.x)+(rng()-.5)*.45;speed=.55;break;
    }
  }
  return {x:Math.cos(angle)*speed,y:Math.sin(angle)*speed};
}

const rng=seed=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
const slots=Array.from({length:4},(_,i)=>({name:'机甲'+i,face:i}));
const blank=()=>({first:0,decisions:0,guards:0,ko:0,falls:0,unforced:0,red:0,loot:0,endHp:0,redSaved:0});
function tournament(n=200,offset=0,solo=true){
 const stats=[blank(),blank()],latencies=[];
 let turns=0;
 for(let j=offset;j<offset+n;j++){
   // Swap sides between games in each pair. Maps and bot dice use independent random streams.
   const seed=1777*Math.floor(j/2)+33377;
   const g=new Match(slots,solo,rng(seed));
   const current=i=>Number((i+j)%4<2);
   while(g.phase!=='end'){
     const pilots=g.players;
     const danger=pilots.map(p=>p.hp>0&&g.map.danger.includes(locate(p.x,p.y)?.id));
     const aims=pilots.map((p,i)=>{
       if(!p.hp)return {x:0,y:0};
       const s=stats[current(i)];s.decisions++;if(danger[i])s.red++;
       const publicView={players:pilots,map:g.map,round:g.round,solo,habits:g.habits,rng:rng(seed+i*2131+g.round*8999)};
       let action;
       if(current(i)){
         const start=performance.now();action=botAim(publicView,p);latencies.push(performance.now()-start);
       }else action=legacy(publicView,p);
       if(!action.x&&!action.y)s.guards++;
       return action;
     });
     g.aims=aims;g.advance();
     for(const e of g.replay.events)if(e.k==='fall'){
       const s=stats[current(e.i)];s.falls++;
       if(e.from===-1)s.unforced++;
     }
     for(let i=0;i<4;i++)if(danger[i]&&!g.future[i].respawn&&g.future[i].hp)stats[current(i)].redSaved++;
     g.advance();turns++;
   }
   const winners=g.ranked().filter(r=>r.place===1);
   for(const w of winners)stats[current(w.i)].first+=1/winners.length;
   for(const p of g.players){
     const s=stats[current(p.i)];s.ko+=p.kos;s.loot+=p.loot;s.endHp+=p.hp;
   }
 }
 latencies.sort((a,b)=>a-b);
 return {games:n,turns,old:stats[0],smart:stats[1],decisionMs:{median:latencies[Math.floor(.5*latencies.length)],p95:latencies[Math.floor(.95*latencies.length)]}};
}
if(require.main===module)console.log(JSON.stringify(tournament(+process.argv[2]||200,+process.argv[3]||0,process.argv[4]!=='friends'),null,2));
module.exports={tournament};
