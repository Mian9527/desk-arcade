/* Hangma · 0..26 万筒条，27..33 东南西北中发白。牌山、手牌、河均保留实体牌面。 */
'use strict';
const Hangma = (() => {
 const seats=[0,1,2,3], types=Array.from({length:34},(_,i)=>i);
 const tables=[
  {name:'白板自摸',desc:'白板固定为财 · 庄一 ×2 起 · 有财必爆 · 庄闲三摊承包',strict:true,pack:true},
  {name:'翻财放冲',desc:'翻财 · 庄一 ×2 起 · 有财必爆 · 庄三起庄闲可放冲 · 庄闲承包',flip:true,strict:true,pack:true,ron:true},
  {name:'笃三老庄',desc:'白板固定为财 · 直接 ×8 · 只自摸 · 有财可平胡 · 同家限两摊',high:true},
  {name:'萧山翻财',desc:'翻财 · 二老庄 ×4 起 · 只自摸 · 有财至少 ×2 · 限两摊 · 摸到底',flip:true,xs:true}
 ];
 const label=t=>t<27?'一二三四五六七八九'[t%9]+'万筒条'[Math.floor(t/9)]:['东风','南风','西风','北风','红中','发财','白板'][t-27];
 const face=(t,j)=>t===33?j:t;
 const physical=(t,j)=>t===j?33:t;
 const rank=(t,j)=>t===j?-1:face(t,j);
 const sorted=(h,j)=>h.slice().sort((a,b)=>rank(a,j)-rank(b,j));
 const count=(a,t)=>a.filter(x=>x===t).length;
 function minus(a,t){let i=a.indexOf(t); if(i<0)throw Error('缺牌'); return a.slice(0,i).concat(a.slice(i+1))}
 function counts(h,j){
  const c=types.map(()=>0);
  for(const t of h)if(t!==j)c[face(t,j)]++;
  return c;
 }
 // 取最小实牌。财神既能补顺子的前端，也能替已有的牌，留出实牌给下一组。
 function melds(c,w,triples=false){
  if(w<0)return false;
  let i=c.findIndex(n=>n);
  if(i<0)return w%3===0;
  const take=Math.min(c[i],3);
  if(take+w>=3){
   const a=c.slice(); a[i]-=take;
   if(melds(a,w-3+take,triples))return true;
  }
  if(triples||i>=27)return false;
  for(let b=i-2;b<=i;b++){
   if(b<0||b%9>6||Math.floor(b/9)!==Math.floor(i/9))continue;
   let other=[b,b+1,b+2].filter(x=>x!==i);
   for(let mask=3;mask>0;mask--){
    let a=c.slice(),left=w; a[i]--;
    for(let k=0;k<2;k++){
     if(mask&(1<<k))a[other[k]]--;else left--;
    }
    if(left>=0&&other.every(x=>a[x]>=0)&&melds(a,left))return true;
   }
  }
  return false;
 }
 function standard(c,w,only=false){
  if(w>=2&&melds(c,w-2,only))return true;
  for(let i=0;i<34;i++)if(c[i]){
   let a=c.slice(),n=Math.min(2,c[i]); a[i]-=n;
   if(melds(a,w-2+n,only))return true;
  }
  return false;
 }
 const pairs=(c,w)=>w>=0&&c.reduce((sum,n)=>sum+n%2,0)<=w;
 // 爆头必须在进张以前已能单留一财，不能把刚进的唯一财神当成爆头。
 function ready(h,j,open=0){
  const w=count(h,j)-1;
  if(w<0||h.length!==13-3*open)return false;
  const c=counts(h,j);
  return melds(c,w)||(!open&&pairs(c,w));
 }
 function evaluate(h,sets,j,rule,draw,opt={}){
  if(h.length!==14-3*sets.length||!h.includes(draw))return null;
  const xs=rule.xs,w=count(h,j),c=counts(h,j),pre=minus(h,draw),pc=counts(pre,j),pw=count(pre,j)-1;
  const all=h.concat(...sets.map(m=>m.tiles)).filter(t=>t!==j).map(t=>face(t,j));
  const couldHead=!opt.ron&&pw>=0;
  const head=couldHead&&melds(pc,pw);
  const sevenHead=couldHead&&!sets.length&&pairs(pc,pw);
  const normal=standard(c,w),seven=!sets.length&&pairs(c,w);
  const triple=normal&&sets.every(m=>m.kind!=='吃')&&standard(c,w,true);
  const winds=xs&&all.every(x=>x>=27);
  if(!(normal||seven||winds))return null;
  if(xs&&opt.first)return {factor:128,parts:[opt.first+' ×128']};
  if(winds)return {factor:triple?128:64,parts:[triple?'正风 ×128':'乱风 ×64']};
  let best=null;
  for(const sevenForm of [false,true]){
   if(sevenForm?!seven:!normal)continue;
   const boom=sevenForm?sevenHead:head;
   if(w&&rule.strict&&!boom)continue;
   let factor=1,parts=[];
   const add=(name,n)=>{parts.push(name+' ×'+n); factor*=n};
   if(sevenForm){
    const quads=c.filter(n=>n===4).length;
    const mult=xs?[4,8,16,64][quads]:2**(1+quads);
    add(['','豪华','双豪华','三豪华'][quads]+(w?'七对':'清七对'),mult*(w?1:2));
   }else if(xs){
    if(triple&&(!boom||melds(pc,pw,true)))add('大对子',2);
    if(sets.length===4)add('大吊车',2);
   }
   if(xs&&all.every(t=>t<27&&Math.floor(t/9)===Math.floor(all[0]/9)))add('清一色',8);
   if(boom)add(['爆头','财飘','双财飘','三财飘'][opt.fly||0],2**(1+(opt.fly||0)));
   if(opt.kong)add(opt.kong>1?'连杠开':xs&&opt.dark?'暗杠开':'杠开',2**(opt.kong+(xs&&opt.dark?1:0)));
   if(xs&&w&&factor<2)continue;
   if(!best||best.factor<factor)best={factor,parts:parts.length?parts:['平胡 ×1']};
  }
  return best;
 }
 function random(seed){
  let n=seed;
  return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
 }
 function deal(mode=0,limit=1,seed=Math.floor(Math.random()*4294967296),previous=null){
  const rng=random(seed),rule=tables[mode],prior=previous?.result.winner;
  const stay=previous&&(prior===null||prior===previous.dealer);
  const dealer=previous?(stay?previous.dealer:prior):Math.floor(rng()*4);
  const level=stay?Math.min(3,previous.level+1):rule.high?3:rule.xs?2:1;
  let wall=types.flatMap(t=>[t,t,t,t]);
  for(let i=135;i;i--){const k=Math.floor(rng()*(i+1)); [wall[i],wall[k]]=[wall[k],wall[i]]}
  const players=seats.map(()=>({h:wall.splice(0,13),sets:[],river:[],miss:[],fly:0,carry:0,winds:0}));
  const j=rule.flip?wall.pop():33;
  const s={mode,limit,seed,round:previous?previous.round+1:1,level,dealer,players,j,wall,
   reserve:rule.xs?0:20,turn:dealer,phase:'play',lock:null,draw:null,kong:0,dark:false,
   scores:previous?previous.scores.slice():[0,0,0,0],log:[],result:null,last:null,called:false,
   history:previous?previous.history.concat([[previous.seed,previous.moves]]):[],moves:[]};
  draw(s,dealer);
  return s;
 }
 function next(s,seed){
  if(!s.result||s.round>=s.limit)throw Error('不能续局');
  return deal(s.mode,s.limit,seed,s);
 }
 function say(s,i,what){s.log.unshift([i,what]);s.log.length=Math.min(s.log.length,10)}
 function draw(s,i,kong=false){
  if(s.wall.length<=s.reserve){finish(s,null);return}
  const p=s.players[i];
  if(i===s.lock)s.lock=null;
  s.turn=i;s.phase='play';p.miss=[];
  s.draw=kong?s.wall.pop():s.wall.shift();
  p.h.push(s.draw);
  if(!kong){s.kong=p.carry;s.dark=false;p.carry=0}
 }
 const feeds=(p,i)=>p.sets.filter(m=>m.from===i).length;
 const isPair=(s,a,b)=>[a,b].includes(s.dealer);
 function settle(s,win,hand,from=null){
  const delta=[0,0,0,0],rule=tables[s.mode],rate=2**s.level;
  let detail='荒庄 · 无人得分';
  if(win!==null){
   const bonus=rule.xs?s.players[win].sets.filter(m=>m.tiles.length===4).length:0;
   let total=0;
   for(const i of seats)if(i!==win&&(from===null||from===i)){
    const n=hand.factor*(isPair(s,win,i)?rate:1)+bonus;
    delta[i]=-Math.min(rule.xs?128:Infinity,n);
    total-=delta[i];
   }
   detail=from===null?'自摸 · 三家付分':'放冲 · 一家付分';
   if(rule.xs)detail+=' · 每家加杠 '+bonus+' · 单家上限 128';
   if(rule.pack&&from===null){
    const direct=seats.find(i=>feeds(s.players[win],i)>=3);
    const reverse=seats.find(i=>feeds(s.players[i],win)>=3);
    if(direct!==undefined||reverse!==undefined){
     delta.fill(0);
     if(direct===undefined)total*=2;
     delta[direct??reverse]=-total;
     detail=direct!==undefined?'三摊承包 · 一家包付':'反承包 · 包付再翻倍';
    }
   }
   delta[win]=total;
  }
  return {winner:win,delta,detail,hand:hand||null,from};
 }
 function finish(s,i,hand,from=null){
  s.phase='end';s.result=settle(s,i,hand,from);
  s.scores=s.scores.map((x,k)=>x+s.result.delta[k]);
 }
 function selfWin(s,i,h=s.players[i].h,t=s.draw){
  const p=s.players[i];
  if(t===null)return null;
  const first=!s.called&&!p.river.length?(i===s.dealer?'天胡':'地胡'):null;
  return evaluate(h,p.sets,s.j,tables[s.mode],t,{fly:p.fly,kong:s.kong,dark:s.dark,first});
 }
 function moves(s,i){
  const p=s.players[i],h=p.h,r=tables[s.mode],j=s.j,canDraw=s.wall.length>s.reserve;
  const a=[];
  const add=(kind,t,tiles=[],hand=null)=>a.push({kind,t,tiles,hand});
  if(s.phase==='end')return a;
  if(s.phase==='play'){
   if(i!==s.turn)return a;
   const win=selfWin(s,i);
   if(win)add('胡',s.draw,[],win);
   for(const t of new Set(h)){
    if(s.lock!==null&&t!==s.draw)continue;
    const after=minus(h,t);
    if(r.xs&&p.winds>=9&&(t>=27||t===j)&&!p.sets.length){
     const factor=2**(p.winds-8);
     add('十风',t,[],{factor,parts:['连风 '+(p.winds+1)+' 张 ×'+factor]});
    }
    const fly=t===j&&canDraw&&s.wall.length-s.reserve>=4&&ready(after,j,p.sets.length);
    add(fly?'飘':'打',t);
   }
   if(s.draw!==null&&canDraw&&!(r.xs&&s.lock!==null)){
    for(const t of new Set(h))if(t!==j){
     if(count(h,t)===4)add('暗杠',t,[t,t,t,t]);
     if(s.lock===null&&!p.fly&&p.sets.some(m=>m.kind==='碰'&&m.tiles[0]===t))add('补杠',t,[t]);
    }
   }
   return a;
  }
  const from=s.turn,t=s.last.t;
  if(i===from||s.lock!==null||t===j)return a;
  if(r.ron&&s.level===3&&isPair(s,from,i)&&!p.miss.includes(t)){
   const hand=evaluate([...h,t],p.sets,j,r,t,{ron:true});
   if(hand)add('和冲',t,[],hand);
  }
  if(canDraw&&feeds(p,from)<(r.pack&&isPair(s,from,i)?4:2)){
   if(!p.miss.includes(t)){
    if(count(h,t)>=3)add('明杠',t,[t,t,t]);
    if(count(h,t)>=2)add('碰',t,[t,t]);
   }
   if(i===(from+1)%4&&face(t,j)<27){
    const x=face(t,j);
    for(let b=x-2;b<=x;b++)if(b>=0&&b%9<=6&&Math.floor(b/9)===Math.floor(x/9)){
     const use=[b,b+1,b+2].filter(v=>v!==x).map(v=>physical(v,j));
     if(use.every(v=>h.includes(v)))add('吃',t,use);
    }
   }
  }
  if(a.length)add('过',t);
  return a;
 }
 function applyPlay(s,m){
  const i=s.turn,p=s.players[i],t=m.t;
  if(m.kind==='胡'){finish(s,i,m.hand);return}
  if(m.kind.endsWith('杠')){
   for(const v of m.tiles)p.h=minus(p.h,v);
   if(m.kind==='补杠'){
    const set=p.sets.find(a=>a.kind==='碰'&&a.tiles[0]===t);
    set.tiles.push(t);set.kind=m.kind;
   }else p.sets.push({from:null,kind:m.kind,tiles:m.tiles});
   s.called=true;s.kong++;s.dark=m.kind==='暗杠';
   say(s,i,m.kind+(s.dark?'':label(t)));draw(s,i,true);return;
  }
  p.h=minus(p.h,t);p.river.push(t);p.lastOut=[t];
  p.winds=(p.winds>=0&&(t>=27||t===s.j)&&!p.sets.length)?p.winds+1:-1;
  p.fly=m.kind==='飘'?p.fly+1:0;
  p.carry=p.fly?s.kong:0;
  if(t===s.j)s.lock=i;
  say(s,i,(p.fly?'财飘 · ':'打 ')+label(t));
  s.phase='reply';s.draw=null;s.last={i,t};s.kong=0;s.dark=false;
  if(m.kind==='十风')finish(s,i,m.hand);
 }
 function applyReplies(s,choices,lists){
  const from=s.turn,t=s.last.t;
  const priority={'和冲':3,'明杠':2,'碰':2,'吃':1,'过':0};
  let best=0,who=null;
  for(let k=1;k<=3;k++){
   const i=(from+k)%4,m=choices[i];
   if(!m)continue;
   if(priority[m.kind]>best){best=priority[m.kind];who=i}
   if(['过','吃'].includes(m.kind)&&lists[i].some(v=>['和冲','碰'].includes(v.kind)))s.players[i].miss.push(t);
  }
  if(!best){draw(s,(from+1)%4);return}
  const m=choices[who],p=s.players[who];
  if(best===3){finish(s,who,m.hand,from);return}
  s.players[from].river.pop();s.last=null;
  for(const v of m.tiles)p.h=minus(p.h,v);
  p.sets.push({from,kind:m.kind,tiles:sorted(m.tiles.concat(t),s.j)});
  p.miss=[];s.turn=who;s.phase='play';s.called=true;
  say(s,who,m.kind+' '+label(t)+(feeds(p,from)===3?' · 三摊':''));
  if(m.kind==='明杠'){s.kong=1;draw(s,who,true)}
 }
 // 同一次弃牌的响应一起裁决，玩家不会从按钮出现与否推断电脑的意图。
 function step(s,indices){
  if(s.result||!Array.isArray(indices)||indices.length!==4)throw Error('非法操作');
  const lists=seats.map(i=>moves(s,i));
  const choices=seats.map(i=>{
   const n=indices[i];
   if(!Number.isInteger(n)||(lists[i].length?!lists[i][n]:n!==-1))throw Error('越界操作');
   return lists[i][n];
  });
  s.moves.push(indices.slice());
  if(s.phase==='play')applyPlay(s,choices[s.turn]);
  else applyReplies(s,choices,lists);
  return s;
 }
 // 电脑只收到这个视图和本人合法动作，暗杠只公开张数。
 function view(s,i){
  const seen=types.map(()=>0);
  if(tables[s.mode].flip)seen[s.j]++;
  const p=s.players[i];
  for(const v of p.h)seen[v]++;
  for(const q of s.players){
   for(const v of q.river)seen[v]++;
   for(const m of q.sets)if(q===p||m.kind!=='暗杠')for(const v of m.tiles)seen[v]++;
  }
  return {h:p.h.slice(),open:p.sets.length,j:s.j,seen,mode:s.mode,seat:i,
   feed:feeds(p,s.turn),dealer:s.dealer,level:s.level,left:s.wall.length-s.reserve};
 }
 // 按花色拆解，给整组、对子、两面与嵌张不同权重。
 function choose(v,options){
  const {h,open,j,seen}=v;
  if(options.length<=1)return options.length-1;
  const win=options.findIndex(m=>m.hand),fly=options.findIndex(m=>m.kind==='飘');
  if(win>=0)return fly>=0&&v.left>9&&v.seat===2&&options[win].hand.factor<=4?fly:win;
  if(fly>=0)return fly;
  const cache=new Map();
  function group(c){
   let k=c.join('');
   if(cache.has(k))return cache.get(k);
   const i=c.findIndex(n=>n);
   if(i<0)return 0;
   c[i]--;
   let best=group(c)+(c.length===7?0:0.2+Math.min(i,8-i)*0.12);
   function take(x,y,points){
    if(!c[x]||y!==null&&(!c[y]||x===y&&c[x]<2))return;
    c[x]--;if(y!==null)c[y]--;
    best=Math.max(best,points+group(c));
    c[x]++;if(y!==null)c[y]++;
   }
   take(i,null,3.65);take(i,i,7);
   if(c.length===9){
    take(i+1,null,i===0||i===7?2.65:3.55);
    take(i+2,null,2.4);take(i+1,i+2,7);
   }
   c[i]++;cache.set(k,best);return best;
  }
  function quality(a,n){
   if(ready(a,j,n))return 90;
   const c=counts(a,j);
   let value=n*7+count(a,j)*5.7;
   for(let i=0;i<34;i+=9)value+=group(c.slice(i,i+9));
   if(!n){
    const np=c.reduce((z,b)=>z+Math.floor(b/2),0);
    if(np>=4)value=Math.max(value,np*4.25+count(a,j)*4.8);
   }
   return value;
  }
  function discard(a,n,t){
   const x=face(t,j);
   let adjustment=seen[t]*0.09;
   if(x>=27)adjustment+=0.22;
   if(tables[v.mode].ron&&v.level===3)adjustment+=seen[t]*0.19;
   return quality(minus(a,t),n)+adjustment;
  }
  let top=-Infinity,idx=-1;
  options.forEach((m,k)=>{
   let score;
   if(m.kind==='打')score=discard(h,open,m.t);
   else if(m.kind==='过')score=quality(h,open);
   else{
    let a=h;
    for(const t of m.tiles)a=minus(a,t);
    const penalty=v.feed>=2?(v.seat===1?3:1.3):0;
    if(m.kind.endsWith('杠'))score=quality(a,open+(m.kind==='补杠'?0:1))+2-penalty;
    else score=Math.max(...a.map(t=>discard(a,open+1,t)))-penalty-(v.seat===3?0.9:0.18);
   }
   if(score>top){top=score;idx=k}
  });
  return idx;
 }
 function advance(s,human){
  return step(s,seats.map(i=>i===0&&human!==undefined?human:choose(view(s,i),moves(s,i))));
 }
 function waits(s,i,t){
  const p=s.players[i],h=minus(p.h,t),seen=view(s,i).seen;
  const out=[];
  for(const x of types)if(seen[x]<4&&evaluate([...h,x],p.sets,s.j,tables[s.mode],x))out.push([x,4-seen[x]]);
  return out;
 }
 // 存牌局种子与每次选择。读档时重新发牌、重放所有合法动作，重新计算积分。
 function hash(data){
  let v=2166136261;
  for(let i=0;i<data.length;i++)v=Math.imul(v^data.charCodeAt(i),16777619);
  return v>>>0;
 }
 function save(s){
  const data=JSON.stringify([1,s.mode,s.limit,[...s.history,[s.seed,s.moves]]]);
  return JSON.stringify([hash(data),data]);
 }
 function restore(raw){
  try{
   if(typeof raw!=='string'||raw.length>100000)return null;
   const [stamp,data]=JSON.parse(raw);
   if(typeof data!=='string'||stamp!==hash(data))return null;
   const [version,mode,limit,list]=JSON.parse(data);
   if(version!==1||!Number.isInteger(mode)||!tables[mode]||![1,8].includes(limit)||!Array.isArray(list)||list.length>limit)return null;
   let s=null;
   for(const [seed,steps] of list){
    if(!Number.isInteger(seed)||seed<0||seed>4294967295||!Array.isArray(steps)||steps.length>260)return null;
    s=s?next(s,seed):deal(mode,limit,seed);
    for(const input of steps)step(s,input);
   }
   return s;
  }catch{return null}
 }
 return {seats,types,tables,label,face,rank,sorted,minus,ready,evaluate,deal,next,feeds,settle,moves,step,view,choose,advance,waits,save,restore};
})();
if(typeof module!=='undefined')module.exports=Hangma;
