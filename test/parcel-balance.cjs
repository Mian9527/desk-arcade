'use strict';
// Three fixed, deliberately simple policies for comparing economy changes across builds.
// These are simulated strategies, not estimates of human win rates.

const P=require('../release/public/parcel/engine.js');
const count=Math.max(1,Math.min(1000,Math.floor(+process.argv[2]||24)));
function play(type,i,map,level){
 const g=P.make(i*15241+713852,map,['我'],2,level),p=g.players[0];
 let last=0,lastPost=0;
 const act=(op,k)=>P.issue(g,0,{op,...k});
 while(g.phase!=='end'&&g.tick<5000){
  if(g.tick%20===0){
   if(type==='mail'||type==='mix'&&g.time-lastPost>8){
    const kind=g.wave<=2?(lastPost<12?1:0):g.wave<5?2:g.players[1].cash>=P.returnFee(4)?3:4;
    if(!act('post',{type:kind,to:1}))lastPost=g.time;
    else if(type==='mail')act('post',{type:0,to:1});
   }
   if(type==='wall'||type==='mix'&&(g.time>32||p.income>=41||g.time<0||p.cash>=140)||(type==='mail'&&g.phase==='plan')){
    const path=[[0,3],[6,1],[5,2],[8,4],[7,3],[3,0],[4,1],[10,4],[11,2],[9,3],[12,4],[2,0],[1,0]];
    while(last<path.length&&p.towers[path[last][0]])last++;
    if(last<path.length&&last<7){
     const [slot,type]=path[last];
     if(p.cash>=P.towers[type].cost){act('build',{slot,type});last++}
    }else {
     const slot=p.towers.findIndex(t=>t&&t.lvl<3);
     if(slot>=0)act('upgrade',{slot});
    }
    if(p.enemies.some(m=>m.s>g.tr.len*.78))act('freeze');
    if(P.incoming(g,0).some(a=>a.pack>=3))act('return');
   }
  }
  P.step(g);
 }
 const other=g.players[1];
 return {win:g.winner===0?1:0,secs:g.time,points:g.reason==='points'?1:0,sent:p.sent,hp:p.hp,opp:other.hp,hurt:p.damage,cash:p.cash,ret:other.returned,enemy:other.damage};
}
for(const l of [0,1,2])for(const s of ['wall','mix','mail']){
 const avg={};
 for(let i=0;i<count;i++){
  const v=play(s,i,i%3,l);
  for(const k in v)avg[k]=(avg[k]||0)+v[k]/count;
 }
 for(const k in avg)avg[k]=Math.round(avg[k]*100)/100;
 console.log(P.levels[l],{wall:'只建塔',mix:'攻守兼顾',mail:'备战后只寄怪'}[s],JSON.stringify(avg))
}
