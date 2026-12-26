'use strict';
const R=require('./public/banner/rules.js');
function buy(g,side,army,castles){
  const to=castles.find(p=>!R.unitAt(g,p));
  if(to===undefined)return;
  const counts={};
  for(const u of army)counts[u.type]=(counts[u.type]||0)+1;
  const gold=g.players[side].gold;
  const afford=type=>gold>=R.price(g,side,type);
  function hire(type){
    if(!R.canHire(g,side,to,type))return {kind:'hire',to,type};
  }
  if(!counts.marshal)return hire('marshal');
  if(!counts.guard&&g.round<5)return hire('guard');
  const threat=g.units.some(u=>!R.allied(g,side,u.side)&&R.dist(g,u.pos,to)<=4);
  if(threat&&!counts.bow&&afford('bow'))return hire('bow');
  if(army.length>=11&&!threat&&!afford('stone'))return;
  if(afford('drake')&&!counts.drake)return hire('drake');
  if(afford('siege')&&army.length>=5&&!counts.siege)return hire('siege');
  if(afford('stone')&&army.length>=4&&!counts.stone)return hire('stone');
  if(afford('seer')&&army.length>=4&&!counts.seer&&g.graves.length)return hire('seer');
  if(afford('sun')&&!counts.sun&&army.length>=4)return hire('sun');
  if((g.map===2||g.tiles.includes('O'))&&afford('tide')&&!counts.tide)return hire('tide');
  if(afford('wolf')&&!counts.wolf)return hire('wolf');
  if(afford('rider')&&!counts.rider)return hire('rider');
  if(afford('bow')&&(!counts.bow||counts.bow*3<=army.length))return hire('bow');
  if(army.length<5||threat||!counts.guard)return hire('guard');
}
// Work backwards from all objectives. Pay the cost of entering the next tile,
// leaving temporary blockers and legal stopping points to the actual move search.
function distances(g,u,targets){
  const steps=new Array(g.tiles.length).fill(Infinity),queue=targets.slice();
  for(const p of targets)steps[p]=0;
  for(let i=0;i<queue.length;i++){
    const p=queue[i],cost=R.cost(g,u,p);
    // A flying enemy above a chasm can still be attacked from the edge.
    const d=steps[p]+(Number.isFinite(cost)?cost:1);
    for(const q of R.neighbors(g,p)){
      if(d>=steps[q]||!Number.isFinite(R.cost(g,u,q)))continue;
      steps[q]=d;queue.push(q);
    }
  }
  return steps;
}
// Evaluate complete move + action pairs, leaving paths and damage to the same
// rule functions used to validate human orders. Computer never receives extra gold.
function assault(g){
  const {home,village,saved}=g.bridge;
  let best=-Infinity,order={kind:'end'};
  for(const u of g.units){
    if(u.side!==1||u.done)continue;
    const goal=saved&&u.type==='guard'&&R.dist(g,u.pos,village)<=5?village:home;
    const route=distances(g,u,[goal]);
    for(const [to] of R.paths(g,u)){
      for(const a of R.actions(g,u,to)){
        let score=-route[to]*11+R.defense(g,u,to)*.35;
        if(to===home)score+=1000;
        if(a.kind==='take'&&to===village)score+=180;
        if(a.kind==='attack'){
          const v=R.unitAt(g,a.target),{hit,back}=R.forecast(g,u,to,v);
          score+=35+hit-back+(hit===v.hp?70:0)+(v.pos===home?90:0);
        }
        if(score>best){best=score;order={...a,id:u.id,to}}
      }
    }
  }
  return order;
}
function choose(g,random=Math.random){
  if(g.bridge&&g.turn===1)return assault(g);
  const side=g.turn,army=g.units.filter(u=>u.side===side);
  const {castles}=R.estates(g,side);
  const enemies=g.units.filter(u=>!R.allied(g,side,u.side));
  const sites=[],strongholds=[],hostile=[];
  g.tiles.forEach((t,p)=>{
    if(R.allied(g,side,g.owner[p]))return;
    if(t==='c'){strongholds.push(p);if(g.owner[p]>=0)hostile.push(p)}
    if(t==='v'||t==='x')sites.push(p);
  });
  const closest=(p,list,otherwise=0)=>list.length?Math.min(...list.map(v=>R.dist(g,p,v))):otherwise;
  const enemyCells=enemies.map(v=>v.pos);
  const homeThreats=enemies.filter(v=>closest(v.pos,castles,99)<=3);
  const goals=homeThreats.length?homeThreats.map(u=>u.pos):enemyCells;
  const routes=new Map();
  function route(u,targets){
    if(!targets.length||R.types[u.type].fly)return p=>closest(p,targets);
    if(!routes.has(targets))routes.set(targets,{});
    const group=routes.get(targets),key=u.type==='tide'?'tide':'land';
    const steps=group[key]??=distances(g,u,targets);
    return p=>Number.isFinite(steps[p])?steps[p]:closest(p,targets);
  }
  let best=-Infinity,order;
  for(const u of army){
    if(u.done)continue;
    const hero=u.type==='marshal',foot=u.type==='guard',siege=u.type==='siege';
    const targets=hero&&strongholds.length?strongholds:foot&&closest(u.pos,sites,99)<8?sites:goals;
    const remaining=route(u,targets),before=remaining(u.pos);
    for(const [to] of R.paths(g,u)){
      let value=(before-remaining(to))*7+R.defense(g,u,to)*.32;
      value-=closest(to,goals)*.65;
      if(!foot&&!hero&&hostile.length)value-=closest(to,hostile)*1.5;
      if(castles.includes(to))value-=g.players[side].gold>=R.types.guard.cost?42:9;
      if(!hero&&strongholds.includes(to))value-=23;
      if(!foot&&!hero&&sites.includes(to))value-=19;
      if(g.owner[to]===side||g.tiles[to]==='s')value+=Math.min(20,100-u.hp)*.65;
      if(hero&&closest(to,enemyCells,99)<=2&&!strongholds.includes(to)){
        value-=Math.max(0,50-u.hp);
      }
      if(siege&&closest(to,enemyCells,99)<2)value-=30;
      for(const a of R.actions(g,u,to)){
        let score=value+random()*3;
        if(a.kind==='take')score+=g.tiles[to]==='c'?350:94;
        if(a.kind==='repair')score+=87;
        if(a.kind==='raise')score+=72;
        if(a.kind==='raze')score+=44;
        if(a.kind==='heal'){
          const v=R.unitAt(g,a.target);
          score+=Math.min(32,100-v.hp)*(v.type==='marshal'?2.6:1.65);
        }
        if(a.kind==='attack'){
          const v=R.unitAt(g,a.target),d=R.forecast(g,u,to,v);
          // Continue an ally's attack when several targets are in reach.
          score+=(100-v.hp)*.22;
          score+=27+d.hit*1.35-d.back+(d.hit===v.hp?62:0)+(v.type==='marshal'?26:0)
            +(castles.includes(v.pos)?75:0)+(homeThreats.includes(v)?16:0);
          if(d.back===u.hp)score-=hero?120:30;
        }
        if(score>best){best=score;order={...a,id:u.id,to}}
      }
    }
  }
  if(!order||best<48){
    const purchase=buy(g,side,army,castles);
    if(purchase)return purchase;
  }
  return order||{kind:'end'};
}
module.exports={choose};
