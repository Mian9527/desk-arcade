'use strict';
(function(root){
const seats=[0,1,2,3,4], suits='♥♠♦♣', labels=['','','2','3','4','5','6','7','8','9','10','J','Q','K','A','小','大'];
const rank=c=>c%54<52?2+(c%54)%13:c%54-37;
const suit=c=>Math.floor(c%54/13);
const ace=(c,s)=>rank(c)===14&&suit(c)===s;
const value=r=>r<4?r+13:r>14?r+2:r;
const power=(c,s)=>ace(c,s)?19:value(rank(c));
const count=(hand,s)=>hand.filter(c=>ace(c,s)).length;
const ordered=(hand,s,groups=false)=>{
 const counts=Array(20).fill(0);
 hand.forEach(c=>counts[power(c,s)]++);
 return hand.slice().sort((a,b)=>(groups&&counts[power(b,s)]-counts[power(a,s)])||power(b,s)-power(a,s)||suit(a)-suit(b)||a-b);
};
function runs(extra){
 const list=[[1,3,0,'单龙'],[2,3,2,'双龙'],[3,3,7,'连珠蛋'],[4,2,8,'假八']];
 if(extra)list.push([3,4,11,'四连蛋'],[5,2,12,'假十'],[3,5,14,'五连蛋'],[6,2,15,'假十二'],[7,2,17,'假十四']);
 return list;
}
function shape(cards,s,extra=false){
 const n=cards.length;
 if(!n||new Set(cards).size!==n||cards.some(c=>!Number.isInteger(c)||c<0||c>=108))return null;
 function pack(name,tier,key,egg=false){return {name,tier,key,egg,cards:cards.slice()}}
 if(n===1)return pack('单张',0,power(cards[0],s));
 const ranks=cards.map(rank), r=ranks[0];
 if(ranks.every(x=>x>14))return pack(['','','双王','三王','四王'][n],[0,0,6,extra?10:11,16][n],ranks.filter(x=>x===16).length);
 if(ranks.some(x=>x>14))return null;
 if(n===2&&count(cards,s)===2)return pack('双大A',18,0);
 const set=[...new Set(ranks)].sort((a,b)=>a-b);
 if(set.length===1)return pack(['','','对子','蛋子','四张大蛋','五张大蛋','六张大蛋','真七','真八'][n],
  [0,0,0,1,3,4,5,9,extra?13:10][n],value(r),n>=3&&n<=6);
 const m=n/set.length;
 if(!set.every(x=>ranks.filter(y=>x===y).length===m))return null;
 const run=runs(extra).find(([k,l])=>m===k&&(m<=2?set.length>=l:set.length===l));
 if(!run)return null;
 let low=set[0];
 if(set.at(-1)-low+1!==set.length){
  if(set.at(-1)!==14||set.at(-2)!==set.length||low!==2)return null;
  low=1;
 }
 return pack(run[3],run[2],low);
}
function takes(a,b){
 return !!(a&&b?.egg&&a.cards.length===b.cards.length-1&&a.cards.every(c=>rank(c)===4));
}
function beats(a,b){
 if(!a)return false;
 if(!b||takes(a,b))return true;
 if(a.tier===b.tier)return a.name===b.name&&a.cards.length===b.cards.length&&a.key>b.key;
 if(a.tier<b.tier||a.tier===2)return false;
 if(b.name==='单张'&&b.key>=17)return a.tier>=(b.key===19?4:3);
 return true;
}
// One economical representative per tactical choice, preserving special aces.
function moves(v){
 const {hand,s,extra,top}=v, bins=Array.from({length:17},()=>[]), options=[],seen=new Set();
 function add(cards){
  const a=shape(cards,s,extra);
  if(!beats(a,top))return;
  const id=[a.name,a.key,cards.length,count(cards,s)].join('/');
  if(!seen.has(id)){seen.add(id);options.push(a)}
 }
 for(const c of ordered(hand,s).reverse())bins[rank(c)].push(c);
 for(const bin of bins.slice(2,15)){
  for(let n=1;n<=bin.length;n++)add(bin.slice(0,n));
 }
 const big=hand.filter(c=>ace(c,s));
 if(big.length)add(big.slice(0,1));
 if(big.length===2)add(big);
 for(let i=0;i<=bins[15].length;i++)for(let j=0;j<=bins[16].length;j++)
  if(i+j)add([...bins[15].slice(0,i),...bins[16].slice(0,j)]);
 for(const [m,l] of runs(extra)){
  for(let start=1;start<=15-l;start++){
   let cards=[];
   for(let i=start;i<=14&&i<start+13;i++){
    const bin=bins[i===1?14:i];
    if(bin.length<m)break;
    cards.push(...bin.slice(0,m));
    if(i-start+1>=l){add(cards);if(m>2)break}
   }
  }
 }
 return options;
}
function deal(seed,extra=false){
 let x=seed;
 const rand=n=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return Math.floor(x/4294967296*n)};
 const deck=Array.from({length:108},(_,i)=>i),hands=seats.map(()=>[]),first=rand(5);
 for(let i=107;i>0;i--){let j=rand(i+1);[deck[i],deck[j]]=[deck[j],deck[i]]}
 deck.forEach((c,i)=>hands[(first+i)%5].push(c));
 return {seed,extra,first,hands,phase:'call',turn:0,s:-1,host:-1,team:[],shown:false,forced:false,
  top:null,owner:-1,passes:0,finish:[],seen:[],history:[],log:[],trick:1};
}
function view(g,i=g.turn){
 const {extra,s,phase,host,shown,forced,top,owner,passes}=g;
 const playing=phase==='play'||phase==='end';
 const known=seats.map(j=>{
  if(!playing)return null;
  if(j===host||g.seen.includes(j))return true;
  if(i===j||phase==='end')return g.team.includes(j);
  if(g.shown||g.seen.length===2||g.finish.includes(j))return false;
  if(g.team.includes(i)&&(i!==host||g.team.length===1))return false;
  return null;
 });
 return {extra,s,phase,host,shown,forced,top,owner,passes,known,me:i,hand:i<0?[]:g.hands[i].slice(),
  counts:g.hands.map(h=>h.length),finish:g.finish.slice()};
}
function bids(v){
 const {s,hand,phase,me,host,forced}=v, opts=[];
 if(phase==='call'||phase==='counter'){
  for(let j=0;j<4;j++){
   if(phase==='call'&&count(hand,j))opts.push('a'+j);
   if(count(hand,j)===2)opts.push('d'+j);
  }
 }else if(phase==='show'&&count(hand,s)>(me===host?1:0)){
  opts.push('show');
  if(me===host&&forced)opts.push('fold');
 }
 return [...opts,'skip'];
}
function begin(g,open=-1){
 g.team=seats.filter(i=>count(g.hands[i],g.s));
 g.shown=open>=0;
 g.seen=g.shown?g.team.slice():[g.host];
 g.phase='play';g.turn=g.shown?open:g.host;
 g.log.push({i:g.host,msg:(g.forced?'默认 ':'定主 ')+suits[g.s]+'A'});
 if(g.shown)g.log.push({i:open,msg:open===g.host?'明独打':'明搭档先出'});
}
function bid(g,a){
 const i=g.turn;
 if(!bids(view(g)).includes(a))return false;
 if(a==='fold'){begin(g);end(g,true)}
 else if(a==='show')begin(g,i);
 else if(a[0]==='d'){
  if(g.phase==='counter'){g.log.push({i,msg:'双A反主'});g.forced=false}
  g.s=Number(a[1]);g.host=i;begin(g,i);
 }else if(g.phase==='call'){
  if(a==='skip'&&i<4){g.turn++;return true}
  if(a==='skip'){
   g.forced=true;g.s=0;
   g.host=seats.map(j=>(g.first+j)%5).find(j=>count(g.hands[j],0));
  }else{g.host=i;g.s=Number(a[1])}
  g.phase='counter';g.turn=(g.host+1)%5;
 }else if(g.phase==='counter'){
  g.turn=(i+1)%5;
  if(g.turn===g.host){g.phase='show';g.turn=0}
 }else if(i===4)begin(g);
 else g.turn++;
 return true;
}
function score(team,host,finish,shown,extra,fold=false){
 const solo=team.length===1,first=finish[0],won=team.every(i=>finish.includes(i));
 let unit=0;
 if(fold)unit=-1;
 else if(solo)unit=(won?(first===host?1:0):-1)*(shown?16:8);
 else if(won&&team.includes(first))unit=5-finish.length;
 else if(!won&&!team.includes(first))unit=finish.length===3?-3:finish.includes(host)?-1:-2;
 const split=shown&&!extra&&!solo;
 const points=seats.map(i=>{
  if(!team.includes(i))return -unit*(shown&&!solo?2:1);
  if(solo)return 4*unit;
  if(split)return 3*unit;
  return (i===host?2:1)*unit*(shown?2:1);
 }).map(n=>n||0);
 return {points,unit,fold,split};
}
function end(g,fold=false){
 g.phase='end';g.result=score(g.team,g.host,g.finish,g.shown,g.extra,fold);
}
function nextSeat(g,lead){
 const v=lead?view(g,g.owner):null;
 for(let k=1;k<=5;k++){
  const j=((lead?g.owner:g.turn)+k)%5;
  if(!g.hands[j].length)continue;
  if(lead&&v.known[j]!==null&&v.known[j]!==v.known[g.owner])continue;
  return j;
 }
 throw Error('无行动席位');
}
function play(g,cards){
 const i=g.turn,h=g.hands[i];
 if(!Array.isArray(cards)||!cards.every(c=>h.includes(c)))return false;
 if(cards.length){
  const a=shape(cards,g.s,g.extra);
  if(!beats(a,g.top))return false;
  const take=takes(a,g.top);
  if(take)h.push(...g.top.cards);
  g.hands[i]=h.filter(c=>!cards.includes(c));
  if(!g.shown){
   for(const c of cards){
    if(ace(c,g.s)&&!g.log.some(entry=>entry.cards?.includes(c))){
     if(i!==g.host||g.seen.length===1&&(count(cards,g.s)===2||g.log.some(x=>x.cards?.some(k=>ace(k,g.s)))))g.seen.push(i);
    }
   }
  }
  g.log.push({i,msg:(take?'取回'+g.top.name+' · ':'')+a.name,cards:a.cards});
  (g.front??=[])[i]=a.cards.slice();
  g.top=a;g.owner=i;g.passes=0;
  if(!g.hands[i].length){
   g.finish.push(i);
   const left=seats.filter(j=>g.hands[j].length);
   if(left.every(j=>g.team.includes(j))||left.every(j=>!g.team.includes(j))){end(g);return true}
  }
 }else{
  if(!g.top)return false;
  (g.front??=[])[i]=[];
  g.log.push({i,msg:'过'});g.passes++;
  if(g.passes===g.hands.filter((hand,j)=>j!==g.owner&&hand.length).length){
   g.turn=g.hands[g.owner].length?g.owner:nextSeat(g,true);
   g.trick++;g.top=null;g.passes=0;g.owner=-1;return true;
  }
 }
 g.turn=nextSeat(g,false);
 return true;
}
function act(g,a){
 if(g.phase==='end')return false;
 const ok=g.phase==='play'?play(g,a):bid(g,a);
 if(ok)g.history.push(Array.isArray(a)?a.slice():a);
 return ok;
}
function choices(v){
 const counts=Array(17).fill(0);
 for(const c of v.hand)counts[rank(c)]++;
 const threat=v.counts.some((n,i)=>i!==v.me&&n>0&&n<=2&&v.known[i]!==v.known[v.me]);
 function cost(a){
  const n=a.cards.length;
  if(n===v.hand.length&&!takes(a,v.top))return -1000;
  let loss=0;
  const used=Array(17).fill(0);
  for(const c of a.cards)used[rank(c)]++;
  used.forEach((k,i)=>{if(k&&counts[i]>k)loss+=counts[i]>=3?16:3});
  if(takes(a,v.top))return loss+(v.top.key>10?-3:4);
  if(a.tier!==18)loss+=count(a.cards,v.s)*8;
  if(a.name==='单张'&&a.key>=17&&counts[15]+counts[16]>1)loss+=6;
  if(!v.top)return loss-n*3+(a.tier>=3?12:0)+a.key*.35+(threat&&n<3?12:0);
  return loss+a.tier*5+a.key*(threat&&a.tier===0?-.45:.4);
 }
 return moves(v).map(a=>({...a,cost:cost(a)})).sort((a,b)=>a.cost-b.cost);
}
function bot(v){
 if(v.phase!=='play'){
  const opts=bids(v),strong=v.hand.filter(c=>rank(c)>14||rank(c)<4).length>=5;
  const dual=opts.find(o=>o[0]==='d'),single=opts.find(o=>o[0]==='a'&&count(v.hand,+o[1])===1);
  if(dual&&strong)return dual;
  if(opts.includes('show')&&strong)return 'show';
  return single||'skip';
 }
 const best=choices(v)[0];
 if(!best)return [];
 if(v.top&&best.cost!==-1000){
  if(v.known[v.owner]===v.known[v.me]&&v.counts[v.owner]<=v.hand.length)return [];
  if(v.known[v.owner]===v.known[v.me]&&best.tier>0)return [];
  if(best.cost>19&&v.counts[v.owner]>4&&v.hand.length>7&&v.passes<2)return [];
 }
 return best.cards;
}
function create(seed,extra=false,humans=1,limit=1){
 return {humans,limit,games:[deal(seed,extra)]};
}
function next(session,seed){
 const g=session.games.at(-1);
 if(!g.result||session.games.length>=session.limit)return false;
 session.games.push(deal(seed,g.extra));return true;
}
function save(session){
 const {humans,limit,games}=session;
 return JSON.stringify([1,humans,limit,games[0].extra,games.map(g=>[g.seed,g.history])]);
}
function restore(data){
 try{
  if(typeof data!=='string'||data.length>120000)return null;
  const [version,humans,limit,extra,rounds]=JSON.parse(data);
  if(version!==1||![1,2].includes(humans)||![1,5].includes(limit)||typeof extra!=='boolean'||
     !Array.isArray(rounds)||!rounds.length||rounds.length>limit)return null;
  const games=[];
  for(const [seed,history] of rounds){
   if(seed!==(seed>>>0)||!Array.isArray(history)||history.length>1400||games.length&&!games.at(-1).result)return null;
   const g=deal(seed,extra);
   for(const a of history)if(!act(g,a))return null;
   games.push(g);
  }
  return {humans,limit,games};
 }catch{return null}
}
const api={suits,rank,suit,ace,labels,power,ordered,shape,takes,beats,moves,view,bids,score,deal,act,choices,bot,create,next,save,restore};
if(typeof module!=='undefined')module.exports=api;
else root.Daban=api;
})(globalThis);
