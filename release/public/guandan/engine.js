'use strict';
(function(){
const seats=[0,1,2,3], ranks=Array.from({length:13},(_,i)=>i+2);
const rank=c=>c%54>=52?c%54-37:2+Math.floor(c%54/4);
const suit=c=>rank(c)>14?-1:c%54%4;
const wild=(c,l)=>rank(c)===l&&suit(c)===1;
const power=(r,l)=>r>=15?r+1:r===l?15:r;
const pip=r=>r<=10?String(r):['J','Q','K','A','小王','大王'][r-11];
const name=c=>(['♠','♥','♣','♦'][suit(c)]||'')+pip(rank(c));
const mate=p=>(p+2)%4;
const kinds={one:'单张',two:'对子',three:'三张',full:'三带二',run:'顺子',pairs:'三连对',plate:'钢板',bomb:'炸弹',flush:'同花顺',rocket:'四王炸'};
function title(m){
 if(!m)return '不出';
 if(m.kind==='rocket')return kinds.rocket;
 if(m.kind==='full')return pip(m.main)+' 三带 '+pip(m.side)+' 对';
 if(m.kind==='bomb')return m.cards.length+' 张炸 · '+pip(m.main);
 if(m.start)return kinds[m.kind]+' '+(m.start===1?'A':pip(m.start))+'–'+pip(m.main);
 return kinds[m.kind]+' '+pip(m.main);
}
function beats(m,t){
 if(!t)return true;
 if(m.tier!==t.tier)return m.tier>t.tier;
 return m.kind===t.kind&&m.value>t.value;
}
// Compile patterns once. Rank 1 is a low ace only inside consecutive patterns.
const patterns=[];
function pattern(kind,main,need,extra={}){
 const n=need.reduce((a,b)=>a+b[1],0);
 const tier=kind==='rocket'?30:kind==='flush'?11:kind==='bomb'?2*n:0;
 patterns.push({kind,main,need,n,tier,...extra});
}
for(const r of [...ranks,15,16]){
 pattern('one',r,[[r,1]]);
 pattern('two',r,[[r,2]]);
 if(r>14)continue;
 pattern('three',r,[[r,3]]);
 for(const k of [...ranks,15,16])if(r!==k)pattern('full',r,[[r,3],[k,2]],{side:k});
 for(let n=4;n<=10;n++)pattern('bomb',r,[[r,n]]);
}
for(const [kind,n,m] of [['run',5,1],['pairs',3,2],['plate',2,3]]){
 for(let start=1;start+n<=15;start++){
  const need=Array.from({length:n},(_,i)=>[start+i===1?14:start+i,m]);
  pattern(kind,start+n-1,need,{start});
  if(kind==='run')for(const color of seats)pattern('flush',start+4,need,{start,color});
 }
}
pattern('rocket',16,[[15,2],[16,2]]);
// For hints use one representative per pattern. On selection rerun on the
// exact physical cards, so either copy and deliberate splits are legal.
function options(hand,l,target=null,exact=false){
 const group=Array.from({length:17},()=>[]),free=[],out=[];
 for(const c of hand)(wild(c,l)?free:group[rank(c)]).push(c);
 outer:for(const p of patterns){
  if(p.n>hand.length||exact&&p.n!==hand.length)continue;
  const {kind,main,tier,start,side}=p;
  if(target&&!tier&&target.kind!==kind)continue;
  const value=start?main:power(main,l);
  if(!beats({kind,tier,value},target))continue;
  if(kind==='one'&&main!==l&&!group[main].length)continue;
  // Two hearts on their own form a pair of level cards.
  if(kind==='two'&&main!==l&&!group[main].length)continue;
  if(kind==='full'&&side!==l&&!group[side].length)continue;
  let missing=0;
  for(const [r,n] of p.need){
   const deficit=n-(kind==='flush'?Number(group[r].some(c=>suit(c)===p.color)):group[r].length);
   if(deficit>0){
    missing+=deficit;
    if(r>14||missing>free.length)continue outer;
   }
  }
  const cards=[],as=[];
  let used=0;
  for(const [r,n] of p.need){
   const a=kind==='flush'?group[r].filter(c=>suit(c)===p.color):group[r];
   for(let i=0;i<n;i++){
    cards.push(a[i]??free[used++]);
    as.push(r);
   }
  }
  if(kind==='run'&&!used&&cards.every(c=>suit(c)===suit(cards[0]))){
   const change=p.need.findIndex(([r])=>group[r].some(c=>suit(c)!==suit(cards[0])));
   if(change<0)continue;
   cards[change]=group[p.need[change][0]].find(c=>suit(c)!==suit(cards[0]));
  }
  out.push({kind,main,side,start,tier,value,cards,as});
 }
 return out.sort((a,b)=>a.tier-b.tier||a.value-b.value);
}
function deck(random){
 const a=Array.from({length:108},(_,i)=>i);
 for(let i=107;i;i--){
  const j=Math.floor(random()*(i+1));
  [a[i],a[j]]=[a[j],a[i]];
 }
 return a;
}
function check(ok){if(!ok)throw Error('牌局数据无效')}
function fresh(table='classic',short=true,reset=table==='classic',random=Math.random){
 check(['classic','sport'].includes(table)&&typeof short==='boolean'&&typeof reset==='boolean');
 const s={table,short,reset,levels:[2,2],fails:[0,0],history:[],bank:0};
 return deal(s,deck(random),Math.floor(random()*4));
}
function deal(s,pack,first){
    s.front=[];
 check(pack.length===108&&new Set(pack).size===108&&pack.every(c=>Number.isInteger(c)&&c>=0&&c<108)&&seats.includes(first));
 const prev=s.history.at(-1)?.order;
 Object.assign(s,{pack,first,hands:seats.map(i=>pack.slice(i*27,i*27+27)),level:s.levels[s.bank],
  phase:'play',turn:first,order:[],target:null,owner:null,passes:0,log:[],actions:[],trades:[],result:null,wind:false});
 if(!prev)return s;
 const donors=prev.length===2?[mate(prev[0]+1),(prev[0]+1)%4]:[prev[3]];
 if(donors.flatMap(i=>s.hands[i]).filter(c=>rank(c)===16).length===2){
  s.log.push({type:'resist',donors});
  s.turn=prev[0];
 }else{
  s.trades=donors.map(from=>({from}));
  s.phase='give';
  s.turn=donors[0];
 }
 return s;
}
function next(s,random=Math.random){
 check(s.phase==='end'&&s.result.winner===null);
 return deal(s,deck(random),0);
}
function exchangeChoices(s){
 const h=s.hands[s.turn],size=c=>power(rank(c),s.level);
 if(s.phase==='give'){
  const pool=h.filter(c=>!wild(c,s.level));
  const max=Math.max(...pool.map(size));
  return pool.filter(c=>size(c)===max);
 }
 if(s.phase!=='back')return [];
 if(s.table==='classic')return h.slice();
 const low=h.filter(c=>size(c)<=10);
 const min=Math.min(...h.map(size));
 return low.length?low:h.filter(c=>size(c)===min);
}
function exchange(s,c){
 check(exchangeChoices(s).includes(c));
 const trades=s.trades;
 if(s.phase==='give'){
  trades.find(t=>t.from===s.turn).gift=c;
  const pending=trades.find(t=>t.gift===undefined);
  if(pending){s.turn=pending.from;return}
  const prev=s.history.at(-1).order;
  const strength=t=>power(rank(t.gift),s.level);
  trades.sort((a,b)=>strength(b)-strength(a)||Number(b.from===(prev[0]+1)%4)-Number(a.from===(prev[0]+1)%4));
  trades.forEach((t,i)=>t.to=prev[i]);
  s.phase='back';
  s.turn=trades[0].to;
  return;
 }
 trades.find(t=>t.to===s.turn).back=c;
 const pending=trades.find(t=>t.back===undefined);
 if(pending){s.turn=pending.to;return}
 for(const t of trades){
  const a=s.hands[t.from],b=s.hands[t.to];
  a[a.indexOf(t.gift)]=t.back;
  b[b.indexOf(t.back)]=t.gift;
  s.log.push({type:'swap',...t});
 }
 s.turn=trades[0].from;
 s.phase='play';
}
function score(s,order){
 check([2,4].includes(order.length)&&order.every(p=>seats.includes(p))&&new Set(order).size===order.length);
 const pos=order.indexOf(mate(order[0]));
 check((pos===1)===(order.length===2));
 const team=order[0]%2,step=4-pos,before=s.levels.slice(),bank=s.bank;
 const attempt=before[bank]===14,cleared=attempt&&team===bank&&step>=2;
 let reset=false,winner=null;
 if(attempt&&!cleared){
  s.fails[bank]++;
  if(s.reset&&s.fails[bank]>=3){s.levels[bank]=2;s.fails[bank]=0;reset=true}
 }
 if(team!==bank||!attempt)s.levels[team]=Math.min(14,before[team]+step);
 s.bank=team;
 if(s.short||cleared)winner=team;
 else if(s.table==='sport'&&s.history.length===7){
  winner=s.levels[0]===s.levels[1]?-1:Number(s.levels[1]>s.levels[0]);
 }
 const result={order:order.slice(),before,after:s.levels.slice(),team,bank,step,attempt,cleared,reset,winner};
 s.history.push(result);
 return result;
}
function play(s,m){
 const p=s.turn;
 s.wind=false;
 if(m){
  const hand=s.hands[p];
  s.hands[p]=hand.filter(c=>!m.cards.includes(c));
  s.target=m;s.owner=p;s.passes=0;
  if(!s.hands[p].length)s.order.push(p);
 }else{
  check(s.target);
  s.passes++;
 }
 (s.front??=[])[p]=m ? m.cards.slice() : [];
 s.log.push({type:'turn',p,m});
 if(s.order.length===3||s.order.length===2&&mate(s.order[0])===s.order[1]){
  if(s.order.length===3)s.order.push(seats.find(i=>s.hands[i].length));
  s.result=score(s,s.order);s.phase='end';return;
 }
 const active=s.hands.filter(h=>h.length).length;
 const gone=!s.hands[s.owner].length;
 if(s.passes===active-(gone?0:1)){
  s.turn=gone?mate(s.owner):s.owner;
  s.wind=gone;s.target=null;s.owner=null;s.passes=0;
  s.log.push({type:gone?'wind':'lead',p:s.turn});
 }else{
  do{s.turn=(s.turn+1)%4}while(!s.hands[s.turn].length);
 }
}
function choices(s,cards){
 if(s.phase!=='play'||!Array.isArray(cards)||!cards.length||new Set(cards).size!==cards.length||
  !cards.every(c=>s.hands[s.turn].includes(c)))return [];
 return options(cards,s.level,s.target,true);
}
function act(s,cards=[],kind='',main=0){
 check(s.phase!=='end'&&Array.isArray(cards));
 if(s.phase!=='play'){
  check(cards.length===1);
  exchange(s,cards[0]);
 }else if(!cards.length)play(s,null);
 else{
  const m=choices(s,cards).find(x=>(!kind||x.kind===kind)&&(!main||x.main===main));
  check(m);play(s,m);
 }
 s.actions.push([cards.slice(),kind,main]);
 return s;
}
// No other hands, undealt order, or pending returns cross this boundary.
function view(s){
 return {hand:s.hands[s.turn].slice(),counts:s.hands.map(h=>h.length),level:s.level,
  p:s.turn,owner:s.owner,target:s.target,phase:s.phase,available:exchangeChoices(s)};
}
function suggestions(v){
 const {hand,counts,level,p,owner,target}=v;
 const size=c=>power(rank(c),level);
 const freq=Array(17).fill(0);
 hand.forEach(c=>freq[rank(c)]++);
 if(v.phase!=='play'){
  const expense=c=>size(c)+(freq[rank(c)]>=4?30:freq[rank(c)]*2)+(wild(c,level)?50:0);
  return v.available.sort((a,b)=>expense(a)-expense(b)).map(c=>({cards:[c]}));
 }
 const partner=mate(p),enemies=[counts[(p+1)%4],counts[(p+3)%4]].filter(Boolean);
 const urgent=Math.min(...enemies)<=2;
 const moves=options(hand,level,target);
 function cost(m){
  if(m.cards.length===hand.length)return -500+m.tier;
  let score=m.value*(target?1.2:0.65)+m.tier*(urgent?1.3:3.5);
  const used=Array(17).fill(0);
  for(const c of m.cards){
   used[rank(c)]++;
   if(wild(c,level))score+=8;
  }
  for(let i=2;i<=16;i++)if(used[i]){
   if(used[i]<freq[i])score+=freq[i]>=4?21:3;
   if(i>=15||i===level)score+=used[i]*2;
  }
  if(!target){
   score-=m.cards.length*3.4;
   if(counts[partner]===m.cards.length&&counts[partner]<=2)score-=15;
   if(enemies.includes(m.cards.length)&&m.cards.length<=2)score+=19-m.value;
  }else if(urgent&&m.kind==='one'&&counts[(p+1)%4]===1)score-=m.value*2;
  return score;
 }
 return moves.map(m=>[m,cost(m)]).sort((a,b)=>a[1]-b[1]).map(a=>a[0]);
}
function decide(v){
 const m=suggestions(v)[0];
 if(!m||!v.target||m.cards.length===v.hand.length)return m||null;
 const next=v.counts[(v.p+1)%4];
 if(v.owner===mate(v.p)&&!(next===1&&v.target.kind==='one'&&v.target.value<13&&m.value>=13))return null;
 if(m.tier&&!v.target.tier&&v.hand.length>m.cards.length+3&&
  [1,3].every(i=>{const n=v.counts[(v.p+i)%4];return !n||n>4}))return null;
 return m;
}
function bot(s){
 const m=decide(view(s));
 return act(s,m?.cards,m?.kind,m?.main);
}
// Rebuild the current deal from its initial permutation and validated actions.
function save(s){
 const history=s.history.slice(0,s.history.length-Number(s.phase==='end')).map(r=>r.order);
 return JSON.stringify({v:1,table:s.table,short:s.short,reset:s.reset,history,pack:s.pack,first:s.first,actions:s.actions});
}
function load(raw){
 try{
  const a=JSON.parse(raw);
  check(a.v===1&&typeof a.short==='boolean'&&typeof a.reset==='boolean'&&typeof a.table==='string'&&
   Array.isArray(a.actions)&&a.actions.length<500&&Array.isArray(a.history)&&Array.isArray(a.pack));
  const s=fresh(a.table,a.short,a.reset,()=>0);
  for(const order of a.history)check(Array.isArray(order)&&score(s,order).winner===null);
  deal(s,a.pack,a.first);
  for(const row of a.actions){
   check(Array.isArray(row)&&row.length===3&&typeof row[1]==='string'&&Number.isInteger(row[2]));
   act(s,...row);
  }
  return s;
 }catch{return null}
}
const api={rank,suit,wild,power,pip,name,mate,title,beats,options,fresh,next,exchangeChoices,score,choices,act,view,suggestions,decide,bot,save,load};
if(typeof module!=='undefined')module.exports=api;
else window.Guandan=api;
})();
