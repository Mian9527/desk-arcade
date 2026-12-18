'use strict';
const R=require('./public/banner/rules.js');
function buy(g,side,army,castles){
  const to=castles.find(p=>!R.unitAt(g,p));
  if(to===undefined)return;
  const counts={};
  for(const u of army)counts[u.type]=(counts[u.type]||0)+1;
  const gold=g.players[side].gold;
  function hire(type){
    if(!R.canHire(g,side,to,type))return {kind:'hire',to,type};
  }
  if(!counts.marshal)return hire('marshal');
  if(!counts.guard&&g.round<5)return hire('guard');
  const threat=g.units.some(u=>!R.allied(g,side,u.side)&&R.dist(g,u.pos,to)<=4);
  if(threat&&!counts.bow&&gold>=160)return hire('bow');
  if(army.length>=11&&!threat&&gold<400)return;
  if(gold>=640&&!counts.drake)return hire('drake');
  if(gold>=470&&army.length>=5&&!counts.siege)return hire('siege');
  if(gold>=400&&army.length>=4&&!counts.stone)return hire('stone');
  if(gold>=300&&army.length>=4&&!counts.seer&&g.graves.length)return hire('seer');
  if(gold>=260&&!counts.sun&&army.length>=4)return hire('sun');
  if(g.map===2&&gold>=190&&!counts.tide)return hire('tide');
  if(gold>=270&&!counts.rider)return hire('rider');
  if(gold>=240&&!counts.wolf)return hire('wolf');
  if(gold>=160&&(!counts.bow||counts.bow*3<=army.length))return hire('bow');
  if(army.length<5||threat||!counts.guard)return hire('guard');
}
// Evaluate complete move + action pairs, leaving paths and damage to the same
// rule functions used to validate human orders. Computer never receives extra gold.
function choose(g,random=Math.random){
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
  let best=-Infinity,order;
  for(const u of army){
    if(u.done)continue;
    const hero=u.type==='marshal',foot=u.type==='guard',siege=u.type==='siege';
    const targets=hero&&strongholds.length?strongholds:foot&&closest(u.pos,sites,99)<8?sites:goals;
    const before=closest(u.pos,targets);
    for(const [to] of R.paths(g,u)){
      let value=(before-closest(to,targets))*7+R.defense(g,u,to)*.32;
      value-=closest(to,goals)*.65;
      if(!foot&&!hero&&hostile.length)value-=closest(to,hostile)*1.5;
      if(castles.includes(to))value-=g.players[side].gold>=100?42:9;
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
