'use strict';
(function(install){
 if(typeof module==='object'&&module.exports)module.exports=install;
 else install(window.Curling);
})(function(E){
 const {teams,random,score,near,guard,dist,standings}=E;
 const clubs=[
  {role:0,style:0,scout:'你来决定赤隼的阵容。'},
  {role:0,style:2,scout:'霜狼爱封中路。开局先把计分壶分到两侧，别让一只门卫锁住两条线。'},
  {role:1,style:0,scout:'极光擅长大弧线绕障。单个中线门卫挡不住两侧，可用近卫贴住计分壶。'},
  {role:0,style:1,scout:'潮汐看重清场，善打双飞。两只壶别沿投掷方向排成直线。'},
  {role:1,style:2,scout:'山猫会借前壶接力，也会贴靠。留意它靠近大圆的门卫。'},
  {role:2,style:1,scout:'雷鸟常用打甩换到侧翼。用较近的保护壶挡住正面击打。'}
 ];
 const goals=[
  {name:'先手偷分',text:'在没有后手的一局得分。'},
  {name:'双响',text:'单局拿到至少 2 分。'},
  {name:'打定',text:'清出一只已入营的蓝壶，投掷壶留在营内。'},
  {name:'绕过门卫',text:'绕过直线上的壶，无碰撞停进大圆。'},
  {name:'针尖',text:'一投结束时，投掷壶距圆心不超过 12 厘米。'},
  {name:'接力',text:'把营外的己方壶推进大圆。'},
  {name:'封线',text:'立起门卫，挡住对手直击己方得分壶的路线。'},
  {name:'问鼎',text:'赢下天穹决赛。'}
 ];
 const formations=[
  {name:'净冰开局',text:'保留本场布阵机会'},
  {name:'中路双壶',text:'正中有门卫，适合绕进小圈'},
  {name:'左翼强攻',text:'左侧有接应，中路敞开'},
  {name:'右翼强攻',text:'右侧有接应，中路敞开'}
 ];
 function create(){
  return {fatigue:[0,0,0],tokens:1,completed:0,rounds:[],memory:[[],[],[],[],[],[]]};
 }
 function shuffled(r,items){
  for(let i=items.length-1;i>0;i--){
   const j=Math.floor(r()*(i+1));[items[i],items[j]]=[items[j],items[i]];
  }
  return items;
 }
 // One reproducible schedule. Picking the alternate ice never rerolls other games.
 function route(g){
  const r=random(Math.imul(g.seed^0x53ad1427,2654435761));
  const order=shuffled(r,[1,2,3,4,5]);
  const goals=shuffled(r,[0,1,2,3,4,5,6]);
  const surfaces=shuffled(r,[0,1,2]).concat(shuffled(r,[0,1,2]));
  if(surfaces[2]===surfaces[3])[surfaces[3],surfaces[5]]=[surfaces[5],surfaces[3]];
  const table=standings(g);
  return surfaces.map((ice,i)=>({
   opponent:i<5?order[i]:table.find(row=>row.id!==0).id,
   ice,alt:(ice+1+Math.floor(r()*2))%3,goal:i<5?goals[i]:7,
   hammer:i<5?i%2:Number(table[0].id!==0),
   pairs:i===5?[]:[[0,order[i]],[order[(i+1)%5],order[(i+4)%5]],[order[(i+2)%5],order[(i+3)%5]]]
  }));
 }
 function fixture(g){
  const t=g.tour,stop=route(g)[g.stage];
  g.opponent=stop.opponent;g.ice=stop.ice;g.style=clubs[g.opponent].style;
  g.hammer=stop.hammer;
  g.reads=t.memory[g.opponent].slice();
  Object.assign(t,{used:[false,false],goal:stop.goal,staff:0,met:false});
 }
 function formation(call,hammer){
  if(!call)return [];
  const side=call===1?0:call===2?-1:1;
  return [
   {t:1-hammer,x:side?-2.64:-2.94,y:side*.72,angle:0},
   {t:hammer,x:side?.26:.52,y:side*1.12,angle:0}
  ];
 }
 function cpuOpening(g){
  const t=g.tour,diff=g.totals[1]-g.totals[0];
  if(t.used[1]||g.extra||diff>=2)return 0;
  if(!g.history.length&&g.style!==2)return 0;
  if(diff>0&&g.history.length<2)return 0;
  if(g.style===2&&diff>=0)return 1;
  const left=g.reads.filter(v=>v.side<0).length;
  const right=g.reads.filter(v=>v.side>0).length;
  if(left!==right)return left>right?3:2;
  return (g.seed+g.stage)%2?2:3;
 }
 function reset(g){
  const t=g.tour;
  t.call=null;
  if(g.extra||t.used[g.hammer])t.call=0;
  else if(g.history.length&&g.hammer===1)open(g,{});
 }
 // Lock roster, spend at most one point, then place both stones atomically.
 // A pending sheet is never mutated by the UI's draft or by a rejected choice.
 function open(g,{role=g.role,staff=0,call=0}={}){
  const t=g.tour;
  if(!t||g.phase!=='aim'||g.throw||g.extra||t.call!==null||t.used[g.hammer])return false;
  if(!uint(role,2)||!uint(staff,2)||!uint(call,3)||(staff&&!t.tokens))return false;
  if(g.history.length&&(role!==g.role||staff))return false;
  if(staff===2&&!t.fatigue[role])return false;
  if(g.hammer===1){
   if(call)return false;
   call=cpuOpening(g);
  }
  if(!g.history.length){
   g.role=role;t.staff=staff;
   if(staff)t.tokens--;
   if(staff===1)g.ice=route(g)[g.stage].alt;
   if(staff===2)t.fatigue[role]=0;
  }
  t.call=call;
  if(call)t.used[g.hammer]=true;
  g.board=formation(call,g.hammer);
  g.aim=E.draw(0,0,-1,E.config(g));
  return true;
 }
 function cover(front,back){
  const y=back.y*(front.x-E.START)/(back.x-E.START);
  return front.x<back.x-2*E.R&&Math.abs(front.y-y)<2*E.R;
 }
 function mark(t){
  t.met=true;t.completed|=1<<t.goal;
 }
 function observe(g,m){
  const t=g.tour;
  // Headless callers may deliberately start an ordinary end with no call.
  if(t.call===null)t.call=0;
  if(t.met||m.stone.t||m.foul||g.extra)return;
  const s=m.stone,inside=!s.out&&near(s);
  const movedIn=g.board.some((b,i)=>!b.t&&!near(b)&&!m.stones[i].out&&near(m.stones[i]));
  const removed=g.board.some((b,i)=>b.t&&near(b)&&m.stones[i].out);
  const leader=score(m.result);
  switch(t.goal){
   case 2:if(inside&&removed)mark(t);break;
   case 3:if(inside&&!m.touch&&g.board.some(b=>cover(b,s)))mark(t);break;
   case 4:if(inside&&dist(s)<=.12)mark(t);break;
   case 5:if(movedIn)mark(t);break;
   case 6:if(!s.out&&guard(s)&&leader.team===0&&leader.order.slice(0,leader.points).some(b=>cover(s,b)))mark(t);break;
  }
 }
 function end(g,team,points){
  const t=g.tour;
  if(g.extra||team!==0)return;
  if(t.goal===0&&g.hammer===1||t.goal===1&&points>=2)mark(t);
 }
 function results(g){
  const table=g.table,round=route(g)[g.stage];
  const rng=random(Math.imul(g.seed+g.stage*3571,0x85ebca6b));
  const games=[];
  for(const [a,b] of round.pairs){
   let x=0,y=0;
   if(!a)[x,y]=g.totals;
   else{
    // The other two fixtures use a compact three-end score model. The
    // hammer changes on a score and a tie always goes to a one-point extra.
    let hammer=rng()<.5?0:1;
    const suitability=i=>clubs[i].role===round.ice?.056:0;
    for(let k=0;k<3;k++){
     if(rng()<.08)continue;
     const first=rng()<.5+(hammer?-.105:.105)+suitability(a)-suitability(b);
     const n=rng()<.72?1:rng()<.87?2:3;
     if(first)x+=n;else y+=n;
     hammer=first?1:0;
    }
    if(x===y){if(rng()<.5)x++;else y++}
   }
   table[x>y?a:b].wins++;table[a].diff+=x-y;table[b].diff+=y-x;
   games.push([a,b,x,y]);
  }
  g.tour.rounds.push(games);
 }
 function close(g){
  const t=g.tour;
  if(g.stage===5){
   t.rounds.push([[0,g.opponent,...g.totals]]);
   if(g.winner===0)mark(t);
  }
  if(t.met&&g.phase==='upgrade')t.tokens++;
  t.memory[g.opponent]=g.reads.slice();
 }
 function travel(g){
  g.tour.fatigue=g.tour.fatigue.map((v,i)=>i===g.role?Math.min(2,v+1):Math.max(0,v-1));
 }
 function critical(g){
  return !!g.tour&&g.phase==='aim'&&g.throw===2*E.quota(g)-1-g.hammer;
 }
 function margin(g){
  const last=g.history.at(-1);
  return last.team===0?last.points:-last.points||0;
 }
 function clip(g){
  if(!g.tour||!g.replay||g.phase==='aim')return null;
  return {snapshot:g.replay,original:margin(g),best:null,attempts:0};
 }
 function library(raw){
  try{
   if(!raw||raw.length>600000)return [];
   const records=JSON.parse(raw);
   if(!Array.isArray(records))return [];
   return records.slice(0,6).filter(record=>{
    const validScore=v=>Number.isInteger(v)&&Math.abs(v)<=5;
    if(!record||!uint(record.attempts,999999)||!validScore(record.original)||
       !(record.best===null||validScore(record.best)))return false;
    const state=E.load(record.snapshot,false);
    return state&&critical(state)
   })
  }catch{return []}
 }
 function keep(records,entry,result){
  const saved=records.find(c=>c.snapshot===entry.snapshot&&c.original===entry.original);
  const item={...(saved||entry)};
  if(result!==undefined){
   item.best=item.best===null?result:Math.max(item.best,result);
   item.attempts=Math.min(999999,item.attempts+1);
  }
  return [item,...records.filter(c=>c!==saved)].slice(0,6);
 }
 function uint(v,max){return Number.isInteger(v)&&v>=0&&v<=max}
 function valid(g){
  const t=g.tour;
  if(!t||g.mode!=='league'||!uint(t.tokens,6)||!uint(t.completed,255)||!uint(t.staff,2)||typeof t.met!=='boolean')return false;
  const list=(a,n,check)=>Array.isArray(a)&&a.length===n&&a.every(check);
  if(!list(t.fatigue,3,v=>uint(v,2))||!list(t.used,2,v=>typeof v==='boolean')||
     !list(t.memory,teams.length,a=>E.Tactics.validReads(a)))return false;
  if(t.call===null?(g.phase!=='aim'||g.throw>0||g.board.length||g.extra||t.used[g.hammer]):!uint(t.call,3))return false;
  if(t.call&&(!t.used[g.hammer]||g.extra))return false;
  if(!g.history.every(r=>uint(r.call,3)))return false;
  const schedule=route(g),stop=schedule[g.stage];
  if(t.goal!==stop.goal||t.met!==!!(t.completed&1<<t.goal)||g.opponent!==stop.opponent||g.ice!==(t.staff===1?stop.alt:stop.ice))return false;
  const completed=g.stage+Number(g.phase==='upgrade'||g.phase==='done');
  const totals=teams.map(()=>[0,0]);
  if(!list(t.rounds,completed,(games,i)=>{
   const pairs=i<5?schedule[i].pairs:[[0,g.opponent]];
   return list(games,pairs.length,(match,j)=>{
    if(!list(match,4,n=>uint(n,1000)))return false;
    const [a,b,x,y]=match;
    if(a!==pairs[j][0]||b!==pairs[j][1]||x===y)return false;
    if(i<5){
     totals[x>y?a:b][0]++;totals[a][1]+=x-y;totals[b][1]+=y-x;
    }
    return true;
   })
  }))return false;
  return g.table.every((r,i)=>r.wins===totals[i][0]&&r.diff===totals[i][1]);
 }
 E.Tour={clubs,goals,formations,create,route,fixture,reset,open,formation,cpuOpening,observe,end,results,close,travel,valid,
  critical,margin,clip,library,keep};
});
