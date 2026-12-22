'use strict';
(function(root){
const S=typeof module!=='undefined'?require('./score.js'):root.McrScore;
const {score,counts,tiles,rank,suit}=S;
const rules={
 mil:['赛事补充','144 张含花 · 明暗杠合计 5 番'],
 classic:['81 番种','144 张含花 · 明杠 1 ＋ 暗杠 2 番'],
 dry:['无花自定','136 张无花 · 明暗杠合计 5 番']
};
const labels={chi:'吃',peng:'碰',gang:'明杠',an:'暗杠',jia:'加杠',win:'和',pass:'过',out:'打出'};
const winds='东南西北',names=['你','青竹','白露','松风'];
const name=t=>t<27?'一二三四五六七八九'[t%9]+'万筒条'[suit(t)]:'东南西北中发白春夏秋冬梅兰竹菊'[t-27];
const by=(a,b)=>a-b,distinct=a=>[...new Set(a)];
function remove(a,t){let i=a.indexOf(t);if(i<0)throw Error('缺牌');a.splice(i,1)}
function shuffle(seed,rule){
 let a=Array.from({length:rule==='dry'?136:144},(_,i)=>i<136?i%34:i-102);
 for(let i=a.length-1;i;i--){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const j=Math.floor(seed/4294967296*(i+1));
  [a[i],a[j]]=[a[j],a[i]];
 }
 return a;
}
function log(g,str){g.log.unshift(str);g.log.length=Math.min(g.log.length,30)}
function start(length=1,rule='mil',seed=Math.floor(Math.random()*4294967296),history=[]){
 if(![1,4,16].includes(length)||!Object.hasOwn(rules,rule)||!Number.isInteger(seed)||seed<0||seed>4294967295||
 !Array.isArray(history)||history.length>=length||history.some(a=>!Array.isArray(a)||a.length!==4||a.some(n=>!Number.isInteger(n)||Math.abs(n)>3000)||a.reduce((x,y)=>x+y)!==0))throw Error('无效赛程');
 const index=history.length,round=Math.floor(index/4);
 const order=[[0,1,2,3],[1,0,3,2],[2,3,1,0],[3,2,0,1]][round];
 const players=order.map(id=>({id,hand:[],flowers:[],melds:[],river:[]}));
 const g={length,rule,seed,history,round,index,players,wall:shuffle(seed,rule),log:[],steps:[],phase:'turn',dealer:index%4};
 for(let i=0;i<52;i++)players[(g.dealer+i)%4].hand.push(g.wall.shift());
 for(let i=0;i<4;i++){
  const p=players[(g.dealer+i)%4];
  for(let j=0;j<13;j++)while(p.hand[j]>=34){p.flowers.push(p.hand[j]);p.hand[j]=g.wall.pop()}
  p.hand.sort(by);
 }
 log(g,winds[round]+'风圈 · '+names[players[g.dealer].id]+'坐庄');
 draw(g,g.dealer,false);
 return g;
}
function seat(g,i){return (i-g.dealer+4)%4}
function human(g){return g.players.findIndex(p=>!p.id)}
function totals(g){
 const a=g.history.concat(g.end?[g.end.delta]:[]);
 return [0,1,2,3].map(id=>a.reduce((sum,d)=>sum+d[id],0));
}
function next(g,seed){
 if(!g.end||g.index+1>=g.length)throw Error('无下一盘');
 return start(g.length,g.rule,seed,[...g.history,g.end.delta]);
}
function settle(g,i=-1,s=null){
 const delta=[0,0,0,0],self=g.phase==='turn',from=self?i:g.from;
 if(i!==-1)for(const [j,p] of g.players.entries())if(i!==j){
  const pay=8+(self||j===from?s.total:0);
  delta[p.id]-=pay;delta[g.players[i].id]+=pay;
 }
 g.end={i,s,self,from,t:g.tile,delta};g.phase='end';
}
function draw(g,i,kong){
 const p=g.players[i];g.actor=i;g.phase='turn';g.tile=null;g.kong=false;
 while(g.wall.length){
  const t=kong?g.wall.pop():g.wall.shift();
  if(t>=34){
   if(!g.wall.length){g.wall.push(t);break}
   p.flowers.push(t);log(g,names[p.id]+'补花 · '+name(t));
   kong=true;g.kongFlower=true;continue;
  }
  g.kong=kong&&!g.kongFlower;g.kongFlower=false;g.tile=t;
  p.hand.sort(by);p.hand.push(t);return;
 }
 settle(g);
}
// This is the only information passed to the policy. A concealed kong is four backs.
function view(g,i){
 const p=g.players[i],seen=Array(34).fill(0);
 for(const x of g.players){
  for(const t of x.river)seen[t]++;
  for(const m of x.melds)if(m.k!=='an'||x===p)for(const t of tiles(m))seen[t]++;
 }
 return {hand:[...p.hand],melds:p.melds.map(m=>({...m})),seen,round:g.round,seat:seat(g,i),rule:g.rule,
  flowers:p.flowers.length,left:g.wall.length,phase:g.phase,tile:g.phase==='turn'&&i!==g.actor?null:g.tile};
}
function evaluate(v,t,self,extra={}){
 return score([...v.hand,t],v.melds,{self,seat:v.seat,round:v.round,rule:v.rule,flowers:v.flowers,fourth:v.seen[t]===3,...extra});
}
function legal(g){
 if(g.end)return [];
 const i=g.actor,p=g.players[i],c=counts(p.hand),v=view(g,i),t=g.tile,moves=[];
 const self=g.phase==='turn',rob=g.phase==='rob';
 if(t!==null){
  if(self)v.hand.pop();
  const s=evaluate(v,t,self,{last:!g.wall.length,rob,afterKong:self&&g.kong,fourth:v.seen[t]===(self||rob?3:4)});
  if(s?.ok)moves.push({k:'win',t,s});
 }
 if(self){
  if(g.wall.length&&t!==null){
   for(const a of distinct(p.hand))if(c[a]===4)moves.push({k:'an',t:a});
   for(const m of p.melds)if(m.k==='peng'&&c[m.t])moves.push({k:'jia',t:m.t});
  }
  for(const a of distinct(p.hand))moves.push({k:'out',t:a});
 }else{
  if(!rob&&g.wall.length){
   if(c[t]===3)moves.push({k:'gang',t});
   if(c[t]>=2)moves.push({k:'peng',t});
   if(i===(g.from+1)%4&&t<27)for(let a=t-2;a<=t;a++){
    if(a<0||suit(a)!==suit(t)||suit(a+2)!==suit(t))continue;
    if([a,a+1,a+2].every(x=>x===t||c[x]))moves.push({k:'chi',t:a});
   }
  }
  moves.push({k:'pass'});
 }
 return moves;
}
function respond(g,k){
 g.phase=k;g.from=g.actor;g.actor=(g.actor+1)%4;g.claim=null;
}
function play(g,action){
 const moves=legal(g),idx=moves.findIndex(m=>m.k===action.k&&m.t===action.t);
 if(idx===-1)throw Error('非法操作');
 const {k,t,s}=moves[idx],i=g.actor,p=g.players[i],who=names[p.id];
 g.steps.push(idx);
 if(k==='win'){log(g,who+(g.phase==='turn'?'自摸':'和牌')+name(t)+' · '+s.total+' 番');settle(g,i,s);return}
 if(k==='out'){
  remove(p.hand,t);p.hand.sort(by);p.river.push(t);p.lastOut=[t];g.tile=t;
  log(g,who+'打出'+name(t));respond(g,'claim');return;
 }
 if(k==='an'){
  p.hand=p.hand.filter(x=>x!==t);p.melds.push({k,t});
  log(g,who+'暗杠');draw(g,i,true);return;
 }
 if(k==='jia'){g.tile=t;log(g,who+'加杠'+name(t));respond(g,'rob');return}
 if(k!=='pass'&&(!g.claim||g.claim.k==='chi'))g.claim={i,k,t};
 g.actor=(i+1)%4;
 if(g.actor!==g.from)return;
 const giver=g.players[g.from];
 if(g.phase==='rob'){
  remove(giver.hand,g.tile);giver.melds.find(m=>m.k==='peng'&&m.t===g.tile).k='jia';
  draw(g,g.from,true);
 }else if(!g.claim)draw(g,(g.from+1)%4,false);
 else{
  const {i:j,k:kind,t:a}=g.claim,receiver=g.players[j],m={k:kind,t:a,from:g.from};
  const used=tiles(m);remove(used,giver.river.pop());
  for(const x of used)remove(receiver.hand,x);
  receiver.melds.push(m);log(g,names[receiver.id]+labels[kind]+name(g.tile));
  if(kind==='gang')draw(g,j,true);
  else{g.phase='turn';g.actor=j;g.tile=null;g.kong=false}
 }
}
// Only reveal the four hands after settlement. Collapse passes into the next decision.
function review(g){
 if(!g.end)throw Error('结算后方可复盘');
 const r=start(g.length,g.rule,g.seed,g.history),frames=[];
 function capture(){
  let label=r.log[0];
  if(r.end?.i===-1)label='荒牌';
  else if(!r.end&&r.tile!==null)label+=' · '+names[r.players[r.actor].id]+'摸'+name(r.tile);
  const players=r.players.map(p=>({id:p.id,hand:[...p.hand],melds:p.melds.map(m=>({...m})),flowers:p.flowers.length}));
  frames.push({label,players,left:r.wall.length});
 }
 capture();
 for(const index of g.steps){
  play(r,legal(r)[index]);
  if(r.phase==='turn'||r.end)capture();
 }
 return frames;
}
function save(g){
 const {length,rule,seed,history,steps}=g;
 const raw=JSON.stringify([length,rule,seed,history,steps]);
 let check=7;for(const ch of raw)check=(Math.imul(check,31)+ch.charCodeAt(0))>>>0;
 return JSON.stringify([1,check,raw]);
}
function load(str){
 try{
  if(typeof str!=='string'||str.length>16000)return null;
  const [v,,raw]=JSON.parse(str);
  if(v!==1)return null;
  const [length,rule,seed,history,steps]=JSON.parse(raw);
  if(!Array.isArray(steps)||steps.length>650||save({length,rule,seed,history,steps})!==str)return null;
  const g=start(length,rule,seed,history);
  for(const i of steps){if(!Number.isInteger(i))return null;play(g,legal(g)[i])}
  return g;
 }catch{return null}
}
// Enumerate incomplete sets alongside complete groups, reserving a single pair.
function distance(hand,open){
 const c=counts(hand);
 let best=8;
 if(!open){
  best=6-c.reduce((a,n)=>a+Math.floor(n/2),0);
  const ends=c.filter((n,t)=>n&&[0,1,9].includes(rank(t)));
  best=Math.min(best,13-ends.length-Number(ends.some(n=>n>1)));
 }
 function walk(t,sets,parts,eye){
  while(t<34&&!c[t])t++;
  if(t===34){best=Math.min(best,8-2*sets-Math.min(4-sets,parts)-eye);return}
  c[t]--;
  if(c[t]>=2){c[t]-=2;walk(t,sets+1,parts,eye);c[t]+=2}
  if(c[t]){
   c[t]--;
   if(!eye)walk(t,sets,parts,1);
   if(parts+sets<4)walk(t,sets,parts+1,eye);
   c[t]++;
  }
  if(t<27){
   if(rank(t)<=7&&c[t+1]&&c[t+2]){c[t+1]--;c[t+2]--;walk(t,sets+1,parts,eye);c[t+1]++;c[t+2]++}
   if(parts+sets<4)for(let j=1;j<=2;j++)if(rank(t)+j<=9&&c[t+j]){c[t+j]--;walk(t,sets,parts+1,eye);c[t+j]++}
  }
  walk(t+1,sets,parts,eye);c[t]++;
 }
 walk(0,open,0,0);
 return best;
}
function waits(v){
 const c=counts(v.hand),own=counts(v.melds.flatMap(tiles)),result=[];
 for(let t=0;t<34;t++){
  if(c[t]+own[t]>=4)continue;
  const ron=evaluate(v,t,false);
  if(ron)result.push({t,left:Math.max(0,4-c[t]-v.seen[t]),ron,draw:evaluate(v,t,true)});
 }
 return result;
}
function suggest(v){
 const c=counts(v.hand),all=v.hand.concat(v.melds.flatMap(tiles));
 const suitSize=[0,1,2].map(j=>all.filter(t=>suit(t)===j).length);
 const main=suitSize.indexOf(Math.max(...suitSize));
 let best={value:-Infinity};
 for(const t of distinct(v.hand)){
  const hand=v.hand.slice();remove(hand,t);
  const d=distance(hand,v.melds.length);
  const w=d<=0?waits({...v,hand,seen:v.seen.map((n,j)=>n+Number(j===t))}):[];
  let keep=(c[t]-1)*3;
  if(t<27){
   for(const j of [-2,-1,1,2])if(suit(t+j)===suit(t))keep+=Math.min(1,c[t+j]||0)*(Math.abs(j)===1?2:1);
   if(rank(t)>1&&rank(t)<9)keep+=0.5;
   if(suitSize[main]>=8&&suit(t)!==main)keep-=6;
   if(suitSize[main]>=9&&suit(t)===main)keep+=4;
  }else if(t>=31||t===27+v.round||t===27+v.seat)keep+=1.2;
  const live=w.reduce((n,x)=>n+x.left*(x.ron.ok?4:x.draw.ok?1:0),0);
  const value=-10*d-keep+v.seen[t]*(v.left<24?1.8:0.5)+Math.min(21,live)-(w.length&&!live?10:0);
  if(value>best.value)best={k:'out',t,d,w,value};
 }
 return best;
}
function policy(v,moves){
 if(moves.length===1||moves[0].k==='win')return moves[0];
 if(v.phase==='turn'){
  const bar=moves.find(m=>m.k==='an'||m.k==='jia');
  return bar||suggest(v);
 }
 const pass=moves.at(-1),all=v.hand.concat(v.melds.flatMap(tiles)),c=counts(all);
 const flush=all.filter(t=>suit(t)===suit(v.tile)&&t<27).length>=8;
 const pairs=c.filter(n=>n>=2).length;
 if(pairs>=5&&!v.melds.length)return pass;
 const old=distance(v.hand,v.melds.length);
 for(const m of moves){
  if(m.k==='pass')break;
  const used=tiles(m);remove(used,v.tile);
  const hand=v.hand.slice();for(const x of used)remove(hand,x);
  const honor=m.t>=31||m.t===27+v.round||m.t===27+v.seat;
  const good=flush||m.k!=='chi'&&(pairs>=3||honor||m.t>=27&&Math.max(...[0,1,2].map(j=>all.filter(t=>suit(t)===j).length))>=8);
  const melds=[...v.melds,m];
  if(m.k==='gang'&&(good||v.melds.length))return m;
  if(m.k==='gang')continue;
  if(!good&&old>1)continue;
  const choice=suggest({...v,hand,melds});
  if(choice.w.some(x=>x.left&&x.ron.ok)||good&&choice.d<old&&choice.d>0)return m;
 }
 return pass;
}
const api={rules,labels,winds,names,name,start,seat,human,totals,next,view,legal,play,save,load,review,waits,suggest,policy,distance};
if(typeof module!=='undefined')module.exports=api;else root.Mcr=api;
})(globalThis);
