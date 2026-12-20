'use strict';
(function(root){
 const letters='一二三四五六七八九十壹贰叁肆伍陆柒捌玖拾';
 const names=['你','阿漓','柳叔'];
 const tables={
  gui:{title:'桂林大字牌',min:10,step:5,unit:'子',both:true,desc:'每 5 胡进一子 · 上下醒 · 自摸加一'},
  liu:{title:'柳州八一',min:10,step:3,unit:'舵',both:false,desc:'每 3 胡进一舵 · 下醒 · 自摸翻倍'},
  high:{title:'桂林十五胡',min:15,step:5,unit:'子',both:true,desc:'每 5 胡进一子 · 上下醒 · 高门槛自定桌'}
 };
 const range=n=>Array.from({length:n},(_,i)=>i),all=range(20);
 const red=c=>[1,6,9].includes(c%10);
 const sum=a=>a.reduce((s,v)=>s+v,0);
 const show=a=>a.map(c=>letters[c]).join('');
 const counts=a=>{const n=all.map(()=>0);for(const c of a)n[c]++;return n};
 const repeat=(c,n)=>Array(n).fill(c);
 const patterns=[];
 for(const base of [0,10]){
  for(let i=base;i<base+8;i++)patterns.push([i,i+1,i+2]);
  patterns.push([base+1,base+6,base+9]);
 }
 for(let c=0;c<10;c++)patterns.push([c,c,c+10],[c,c+10,c+10]);
 const using=all.map(c=>patterns.filter(p=>p.includes(c)));
 const remove=(a,b)=>{
  const r=a.slice();
  for(const c of b){const i=r.indexOf(c);if(i<0)return null;r.splice(i,1)}
  return r;
 };
 function group(kind,cards,bonus=false){
  const c=cards[0],big=c>=10;
  let hu=0;
  if(kind==='碰')hu=(big?3:1)*(bonus&&red(c)?2:1);
  if(kind==='扫穿')hu=big?12:9;
  if(kind==='开舵')hu=big?9:6;
  if(['扫','坎'].includes(kind))hu=big?6:3;
  if(kind==='吃'&&[0,10,1,11].includes(c)&&
   (c%10===0&&cards[2]===c+2||c%10===1&&cards[1]===c+5))hu=big?6:3;
  return {kind,cards,hu};
 }
 const points=groups=>sum(groups.map(g=>g.hu));
 const quads=p=>p.groups.filter(g=>g.cards.length===4).length;
 // The offered card must disappear completely from the loose hand, including both copies.
 function eats(hand,c){
  const out=[];
  function visit(rest,groups,start){
   if(!rest.includes(c)){
    if(rest.length)out.push({type:'吃',groups,rest});
    return;
   }
   for(let i=start;i<using[c].length;i++){
    const seq=using[c][i],left=remove(rest,seq);
    if(left)visit(left,groups.concat(group('吃',seq)),i);
   }
  }
  visit(hand.concat(c),[],0);
  return out;
 }
 // Partition all loose cards, keeping the maximum scoring decomposition.
 function solve(hand,pair,over,bonus){
  const n=counts(hand),memo=new Map();
  function dfs(eye){
   const c=n.findIndex(Boolean);
   if(c===-1)return eye?null:[];
   const key=n.join('')+eye;
   if(memo.has(key))return memo.get(key);
   let best=null;
   function tryGroup(cards,kind,next){
    let valid=true;
    for(const k of cards)if(--n[k]<0)valid=false;
    if(valid){
     const tail=dfs(next);
     if(tail){
      const result=[group(kind,cards,bonus),...tail];
      if(!best||points(best)<points(result))best=result;
     }
    }
    for(const k of cards)n[k]++;
   }
   if(eye&&n[c]>=2)tryGroup([c,c],'将',false);
   if(n[c]>=3)tryGroup([c,c,c],over.includes(c)?'过碰':'碰',eye);
   for(const seq of using[c])if(seq[0]===c)tryGroup(seq,'吃',eye);
   memo.set(key,best);
   return best;
  }
  return dfs(pair);
 }
 function forced(p,c,self,draw,rule){
  const i=p.groups.findIndex(g=>['坎','扫','过扫','碰'].includes(g.kind)&&g.cards[0]===c);
  if(i>=0){
   const old=p.groups[i].kind;
   if(!draw&&(old==='碰'||!rule.both))return null;
   const kind=self&&old!=='碰'?'扫穿':'开舵';
   const groups=p.groups.slice();
   groups[i]=group(kind,repeat(c,4));
   return {type:kind,groups,hand:p.hand};
  }
  if(self&&counts(p.hand)[c]===2){
   const kind=p.over.includes(c)?'过扫':'扫';
   return {type:kind,groups:p.groups.concat(group(kind,repeat(c,3))),hand:remove(p.hand,[c,c])};
  }
  return null;
 }
 function win(p,c,self,draw,rule,bonus){
  const lock=c===null?null:forced(p,c,self,draw,rule);
  let best=null;
  function check(hand,groups){
   const eye=quads({groups})>0;
   if(hand.length!==3*(7-groups.length)-(eye?1:0))return;
   const rest=solve(hand,eye,p.over,bonus);
   if(!rest)return;
   const full=groups.concat(rest),hu=points(full);
   if(hu>=rule.min&&(!best||hu>best.hu))best={groups:full,hu};
  }
  if(lock)check(lock.hand,lock.groups);
  if(!lock||lock.type==='开舵')check(c===null?p.hand:p.hand.concat(c),p.groups);
  return best;
 }
 function score(rule,winning,deck,flags){
  const cards=winning.groups.flatMap(g=>g.cards);
  const base=1+Math.floor((winning.hu-rule.min)/rule.step);
  const factor=!rule.both&&(flags.self||flags.special||flags.last)?2:1;
  const extra=rule.both?(Number(flags.self)+Number(!!flags.special)):0;
  const flips=[];
  for(let i=deck.length-1;i>=0&&!flags.last;i--){
   const c=deck[i],base=c-c%10;
   const targets=(rule.both?[9,1]:[1]).map(d=>base+(c+d)%10);
   const hits=targets.map(k=>cards.filter(x=>x===k).length);
   flips.push({c,targets,hits:sum(hits)});
   if(!hits.includes(4))break;
  }
  const unit=base*factor+extra+sum(flips.map(f=>f.hits));
  const delta=names.map((_,i)=>i===flags.who?2*unit:flags.payer===null?-unit:i===flags.payer?-2*unit:0);
  return {...flags,...winning,base,factor,extra,flips,unit,delta,reds:cards.filter(red).length};
 }
 function shuffle(seed){
  let v=seed;
  const a=range(80).map(i=>i%20);
  for(let i=79;i>0;i--){
   v=(Math.imul(1664525,v)+1013904223)>>>0;
   const j=Math.floor(v/4294967296*(i+1));
   [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
 }
 function log(s,msg){s.log.unshift(msg);if(s.log.length>80)s.log.pop()}
 function ready(s,i,winning,special=''){
  const o=s.offer;
  s.turn=i;s.phase='胡';
  s.pending={...winning,special,self:!!o&&o.draw&&i===o.from,last:!!o&&!s.deck.length,
   payer:o&&!o.draw&&special!=='地胡'?o.from:null,who:i};
 }
 function start(table='gui',length=1,bonus=false,seed=Math.floor(Math.random()*4294967296),dealer=0){
  if(!Object.hasOwn(tables,table)||![1,6].includes(length)||typeof bonus!=='boolean'||
   !Number.isInteger(seed)||seed<0||seed>4294967295||![0,1,2].includes(dealer))throw Error('牌桌参数错误');
  const deck=shuffle(seed);
  const players=names.map(()=>({hand:deck.splice(-20),groups:[],stale:[],over:[]}));
  const face=deck.pop();
  players[dealer].hand.push(face);
  const s={table,length,bonus,seed,dealer,players,face,deck,turn:dealer,phase:'打',offer:null,
   river:[],log:[],history:[],previous:[],totals:[0,0,0],discards:0};
  log(s,names[dealer]+'坐庄 · 挡底 '+letters[face]);
  for(const p of players){
   let paid=1;
   for(;;){
    const n=counts(p.hand);
    const need=n.filter(v=>v===4).length;
    if(need<=paid)break;
    paid++;p.hand.push(deck.pop());
   }
   const n=counts(p.hand);
   for(const c of all)if(n[c]>=3){
    const cards=repeat(c,n[c]);
    p.groups.push(group(n[c]===4?'扫穿':'坎',cards));
    p.hand=remove(p.hand,cards);
   }
  }
  for(let d=0;d<3;d++){
   const i=(dealer+d)%3,p=players[i];
   if(tables[table].both&&(quads(p)>=3||p.groups.filter(g=>g.kind==='坎').length>=5)){
    ready(s,i,{groups:p.groups.concat(group('散张',p.hand)),hu:points(p.groups)},quads(p)>=3?'三拢':'五坎');
    return s;
   }
  }
  const opening=win(players[dealer],null,false,false,tables[table],bonus);
  if(opening)ready(s,dealer,opening,'天胡');
  else if(!players[dealer].hand.length)nextDraw(s,dealer);
  return s;
 }
 function nextDraw(s,i){
  s.offer=null;s.phase='摸';s.turn=(i+1)%3;
  if(!s.deck.length){
   s.phase='结';s.result={who:-1,delta:[0,0,0]};log(s,'底牌用尽 · 流局');
  }
 }
 function offer(s,c,draw){
  const from=s.turn,rule=tables[s.table];
  s.offer={c,draw,from};
  s.last=s.offer;
  log(s,names[from]+(draw?'翻开 ':'打出 ')+letters[c]);
  const order=[from,(from+1)%3,(from+2)%3];
  if(!draw)order.shift();
  const obligations=order.map(i=>forced(s.players[i],c,i===from,draw,rule));
  const must=obligations[0]&&obligations[0].type!=='开舵';
  for(const i of must?[from]:order){
   const w=win(s.players[i],c,i===from,draw,rule,s.bonus);
   if(w)return ready(s,i,w,!draw&&s.discards===1?'地胡':'');
  }
  const index=obligations.findIndex(Boolean);
  if(index>=0){
   s.turn=order[index];s.phase='定';return;
  }
  s.queue=[];
  for(const i of order){
   const p=s.players[i];
   if(p.stale.includes(c))continue;
   if(i!==from&&counts(p.hand)[c]===2&&p.hand.length>2&&(draw||rule.both))
    s.queue.push({i,kind:'碰'});
  }
  for(const i of order){
   if(i!==from&&i!==(from+1)%3)continue;
   const p=s.players[i];
   if(!p.stale.includes(c)&&eats(p.hand,c).length)s.queue.push({i,kind:'吃'});
  }
  response(s);
 }
 function response(s){
  if(s.queue.length){s.turn=s.queue[0].i;s.phase='接';return}
  s.river.push(s.offer);nextDraw(s,s.offer.from);
 }
 function actions(s){
  const p=s.players[s.turn],o=s.offer;
  switch(s.phase){
   case '结':return [];
   case '打':return [...new Set(p.hand)].sort((a,b)=>a-b).map(c=>({type:'打',c}));
   case '接':return (s.queue[0].kind==='碰'?
    [{type:'碰',groups:[group('碰',repeat(o.c,3),s.bonus)],rest:remove(p.hand,[o.c,o.c])}]:
    eats(p.hand,o.c)).concat({type:'过'});
   case '定':return [forced(p,o.c,s.turn===o.from,o.draw,tables[s.table])];
   default:return [{type:s.phase}];
  }
 }
 function append(a,c){if(!a.includes(c))a.push(c)}
 function step(s,index=0){
  const a=actions(s)[index];
  if(!Number.isInteger(index)||!a)throw Error('非法行动');
  s.history.push(index);
  const i=s.turn,p=s.players[i],o=s.offer;
  if(a.type==='胡'){
   const {groups,hu,...flags}=s.pending;
   s.result=score(tables[s.table],{groups,hu},s.deck,flags);
   s.totals=s.totals.map((v,k)=>v+s.result.delta[k]);
   s.phase='结';log(s,names[i]+'胡牌 · '+s.result.hu+' 胡');
  }else if(a.type==='打'){
   p.hand=remove(p.hand,[a.c]);append(p.stale,a.c);s.discards++;offer(s,a.c,false);
  }else if(a.type==='摸')offer(s,s.deck.pop(),true);
  else if(a.type==='过'){
   const entry=s.queue.shift();
   if(entry.kind==='碰')append(p.over,o.c);
   if(!s.queue.some(e=>e.i===i))append(p.stale,o.c);
   log(s,names[i]+'过 '+letters[o.c]);response(s);
  }else{
   if(s.phase==='定'){p.groups=a.groups;p.hand=a.hand}
   else{p.groups.push(...a.groups);p.hand=a.rest}
   s.last={...o,taken:names[i]+a.type};
   const skip=['开舵','扫穿'].includes(a.type)&&quads(p)>1;
   log(s,names[i]+a.type+(a.type==='吃'?a.groups.map(g=>show(g.cards)).join(' / '):letters[o.c])+(skip?' · 重舵免打':''));
   s.offer=null;s.queue=[];
   if(skip||!p.hand.length)nextDraw(s,i);
   else s.phase='打';
  }
  return s;
 }
 function record(s){
  const entry=[s.seed,s.history.slice()];
  // Later dealers are derived from the previous result. Keep the default opening transcript unchanged.
  if(!s.previous.length&&s.dealer!==0)entry.push(s.dealer);
  return entry;
 }
 function next(s,seed){
  if(s.phase!=='结'||s.previous.length+1>=s.length)throw Error('不可续局');
  const n=start(s.table,s.length,s.bonus,seed,s.result.who<0?(s.dealer+1)%3:s.result.who);
  n.previous=s.previous.concat([record(s)]);n.totals=s.totals.slice();
  return n;
 }
 function save(s){return JSON.stringify([1,s.table,s.length,s.bonus,[...s.previous,record(s)]])}
 function load(raw){
  try{
   if(typeof raw!=='string'||raw.length>12000)return null;
   const [v,t,l,b,rounds]=JSON.parse(raw);
   if(v!==1||!Array.isArray(rounds)||!rounds.length||rounds.length>l)return null;
   let s;
   for(const [seed,steps,firstDealer=0] of rounds){
    if(!Array.isArray(steps)||steps.length>450||!Number.isInteger(seed))return null;
    s=s?next(s,seed):start(t,l,b,seed,firstDealer);
    for(const choice of steps)step(s,choice);
   }
   return save(s)===raw?s:null;
  }catch{return null}
 }
 // The strategy receives only a seat's own cards and publicly exposed tiles.
 function view(s){
  const p=s.players[s.turn];
  const visible=s.river.map(x=>x.c).concat(p.hand);
  if(s.offer)visible.push(s.offer.c);
  s.players.forEach((q,i)=>q.groups.forEach(g=>{
   if(i===s.turn||['碰','开舵','吃'].includes(g.kind))visible.push(...g.cards);
   else if(g.kind==='过扫')visible.push(g.cards[0]);
  }));
  return {p,seen:counts(visible),rule:tables[s.table],bonus:s.bonus,options:actions(s)};
 }
 function waits(p,rule,bonus,seen){
  return all.filter(c=>seen[c]<4&&win(p,c,true,true,rule,bonus));
 }
 // Evaluate disjoint full groups and two-card connections; do not count one card twice.
 function shape(hand,memo){
  if(!hand.length)return 0;
  const key=hand.map(c=>letters[c]).join('');
  if(memo.has(key))return memo.get(key);
  const c=hand[0],rest=hand.slice(1);
  let best=shape(rest,memo);
  if(rest[0]===c)best=Math.max(best,5.8+shape(rest.slice(1),memo));
  for(const seq of using[c]){
   if(seq[0]===c){
    const left=remove(hand,seq);
    if(left)best=Math.max(best,10+group('吃',seq).hu*.62+shape(left,memo));
   }
   for(const k of seq)if(k>c&&rest.includes(k)){
    const weight=c%10===k%10?2.8:k===c+1?4.2:3.6;
    best=Math.max(best,weight+shape(remove(rest,[k]),memo));
   }
  }
  memo.set(key,best);return best;
 }
 function choose({p,seen,rule,bonus,options}){
  if(options.length===1)return 0;
  const memo=new Map();
  const worth=(hand,groups)=>{
   const sorted=hand.slice().sort((a,b)=>a-b);
   const outs=waits({...p,hand,groups},rule,bonus,seen);
   return shape(sorted,memo)+groups.length*10+points(groups)*.7+
    (outs.length?20+sum(outs.map(c=>4-seen[c]))*1.6:0);
  };
  let best=-Infinity,choice=0;
  options.forEach((a,i)=>{
   let value;
   if(a.type==='过')value=worth(p.hand,p.groups);
   else if(a.type==='打')value=worth(remove(p.hand,[a.c]),p.groups)+seen[a.c]*.19-(red(a.c)?.15:0);
   else value=Math.max(...[...new Set(a.rest)].map(c=>worth(remove(a.rest,[c]),p.groups.concat(a.groups))))+.35;
   if(value>best){best=value;choice=i}
  });
  return choice;
 }
 const api={letters,names,tables,red,show,group,points,eats,win,score,start,actions,step,next,save,load,view,choose,waits,remove};
 if(typeof module==='object')module.exports=api;
 else root.Zipai=api;
})(globalThis);
