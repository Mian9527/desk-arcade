'use strict';
(function(root){
const names = [...'一二三四五六七八九十壹贰叁肆伍陆柒捌玖拾'];
const seats = ['你','阿竹','云舟'];
const tables = {
  chen:{name:'郴州字牌', min:9, desc:'接炮必胡 · 零息毛胡', detail:'每满 3 息进一囤，9 息一囤。零息毛胡按 15 息，不叠番。红字至少 13 或全黑、自摸、天胡、地胡各翻倍。点炮只由出牌者付 3 倍。'},
  heng:{name:'衡阳十胡卡', min:10, desc:'十息三囤 · 随醒加囤', detail:'正好 10 息三囤，11 息一囤，12 至 14 息两囤，15 息三囤，之后每 3 息加一。胡牌字每张再加一囤。自摸 ×2，点胡 ×3，无红或至少 13 红 ×5，10 至 12 红 ×2，天地胡 ×5。放炮者包两份。'},
  chang:{name:'常德跑胡子', min:15, desc:'只胡墩牌 · 自摸加囤', detail:'天胡以外只胡墩牌。15 息一囤，每 3 息再加一，自摸另加一囤。无红 ×8，一红 ×6，10 红 ×3 且每多一红加一番。全对 ×8，天胡、海底各 ×6。多项番数相加。'}
};
const red = x=>[1,6,9].includes(x%10);
const ids=names.map((_,i)=>i);
const text=cards=>cards.map(c=>names[c]).join('');
const counts=h=>{const n=ids.map(()=>0);for(const c of h)n[c]++;return n};
const sort=h=>h.sort((a,b)=>a-b);
const without=(hand,cards)=>{
  const h=hand.slice();
  for(const c of cards){const i=h.indexOf(c);if(i<0)return null;h.splice(i,1)}
  return h;
};
const patterns=[];
for(const b of [0,10]){
  for(let n=b;n<b+8;n++)patterns.push([n,n+1,n+2]);
  patterns.push([b+1,b+6,b+9]);
  for(let n=b;n<b+10;n++)patterns.push(sort([n,n,(n+10)%20]));
}
const around=ids.map(c=>patterns.filter(p=>p.includes(c)));
function group(k,a){
  const big=a[0]>=10;
  const map={提:big?12:9,跑:big?9:6,坎:big?6:3,偎:big?6:3,臭偎:big?6:3,碰:big?3:1};
  const special=['一二三','壹贰叁','二七十','贰柒拾'].includes(text(a));
  return {k,a,xi:map[k]??(special?(big?6:3):0)};
}
const same=(k,c)=>group(k,Array('提跑'.includes(k)?4:3).fill(c));
const xi=ms=>ms.reduce((n,g)=>n+g.xi,0);
const quads=ms=>ms.filter(g=>g.a.length===4).length;
function eats(hand,c){
  const found=[];
  function visit(h,ms){
    if(ms.length&&!h.includes(c)){
      if(h.length)found.push({type:'吃',h,ms});
      return;
    }
    for(const a of around[c]){
      if(ms.length>1&&text(ms.at(-1).a)>text(a))continue;
      const left=without(h,ms.length?a:without(a,[c]));
      if(left)visit(left,[...ms,group(ms.length?'比':'吃',a)]);
    }
  }
  visit(hand,[]);
  return found;
}
// Decompose from the smallest loose card. A single pair replaces one door after any quad.
function divisions(hand,pair,visit){
  const n=counts(hand), path=[];
  function walk(p){
    const c=n.findIndex(v=>v>0);
    if(c<0){if(!p)visit(path);return}
    function take(a,k){
      for(const x of a)n[x]--;
      if(a.every(x=>n[x]>=0)){
        path.push(group(k,a));walk(p&&k!=='将');path.pop();
      }
      for(const x of a)n[x]++;
    }
    if(p&&n[c]>=2)take([c,c],'将');
    if(n[c]===3)take([c,c,c],'碰');
    for(const a of around[c])if(a[0]===c)take(a,'组');
  }
  walk(pair);
}
function score(rule,ms,ctx){
  const raw=xi(ms), mao=rule==='chen'&&raw===0;
  if(ms.length!==7||(!mao&&raw<tables[rule].min))return null;
  const cards=ms.flatMap(m=>m.a), reds=cards.filter(red).length;
  const fan=[], extras=[];
  let base=Math.floor(((mao?15:raw)-tables[rule].min)/3)+1;
  const {self,shot,sky,earth,last,c}=ctx;
  if(rule==='chen'){
    if(mao)extras.push(['毛胡折息',15]);
    else {
      if(reds===0||reds>=13)fan.push([reds?'红胡':'黑胡',2]);
      if(self)fan.push(['自摸',2]);
      if(sky||earth)fan.push([sky?'天胡':'地胡',2]);
    }
    if(shot)fan.push(['放炮独付',3]);
  }else if(rule==='heng'){
    base=raw===10?3:raw===11?1:Math.floor(raw/3)-2;
    extras.push(['随醒'+names[c],cards.filter(x=>x===c).length]);
    if(self)fan.push(['自摸',2]);
    if(!reds||reds>=13)fan.push([reds?'大红':'黑胡',5]);
    else if(reds===1||reds>=10)fan.push([reds===1?'点胡':'红胡',reds===1?3:2]);
    if(sky||earth)fan.push([sky?'天胡':'地胡',5]);
  }else{
    if(shot)return null;
    if(self)extras.push(['自摸',1]);
    if(reds===0||reds===1||reds>=10)fan.push([reds===0?'黑胡':reds===1?'点胡':'红胡',reds===0?8:reds===1?6:reds-7]);
    if(ms.every(m=>m.a.every(x=>x===m.a[0])))fan.push(['全对',8]);
    if(sky||last)fan.push([sky?'天胡':'海底',6]);
  }
  const add=rule==='chang';
  const multiple=fan.length?fan.reduce((n,[,v])=>add?n+v:n*v,add?0:1):1;
  const tun=base+(mao?0:extras.reduce((n,[,v])=>n+v,0));
  return {raw,reds,base,extras,tun,fan,multiple,unit:tun*multiple,ms};
}
function forced(p,c,self,draw){
  const index=p.ms.findIndex(m=>m.a[0]===c&&(['坎','偎','臭偎'].includes(m.k)||(draw&&m.k==='碰')));
  if(index!==-1){
    const k=self&&p.ms[index].k!=='碰'?'提':'跑';
    return {type:k,index,h:p.h,ms:[same(k,c)]};
  }
  const h=without(p.h,[c,c]);
  if(self&&h){
    const k=p.ban.includes(c)?'臭偎':'偎';
    return {type:k,h,ms:[same(k,c)]};
  }
  return null;
}
const merge=(p,a)=>a.index==null?p.ms.concat(a.ms):p.ms.map((m,i)=>i===a.index?a.ms[0]:m);
function winning(rule,p,ctx,force){
  let best=null;
  function check(h,ms){
    const pair=quads(ms)>0;
    if(h.length!==(7-ms.length)*3-Number(pair))return;
    divisions(h,pair,path=>{
      const info=score(rule,[...ms,...path],ctx);
      if(info&&(!best||info.unit>best.unit||info.unit===best.unit&&info.raw>best.raw))best=info;
    });
  }
  if(force)check(force.h,merge(p,force));
  if(!force||force.type==='跑')check(ctx.sky?p.h:[...p.h,ctx.c],p.ms);
  return best;
}
function shuffled(seed){
  let x=seed>>>0;
  const d=ids.flatMap(i=>[i,i,i,i]);
  for(let i=d.length-1;i;i--){
    x=(Math.imul(1664525,x)+1013904223)>>>0;
    const j=Math.floor(x/4294967296*(i+1));
    [d[i],d[j]]=[d[j],d[i]];
  }
  return d;
}
function log(s,msg){s.note=msg;s.logs.unshift(msg);s.logs.length=Math.min(45,s.logs.length)}
function deal(rule='chen',seed=Date.now()>>>0,dealer=0){
  if(!Object.hasOwn(tables,rule)||![0,1,2].includes(dealer))throw Error('牌桌错误');
  const deck=shuffled(seed);
  const ps=seats.map((_,i)=>({h:sort(deck.splice(0,20)),ms:[],ban:[],river:[]}));
  const bright=deck.pop();
  ps[dealer].h.push(bright);
  for(const p of ps){
    let supplied=0;
    for(;;){
      const n=counts(p.h);
      if(n.filter(v=>v===4).length>1+supplied){p.h.push(deck.pop());supplied++;continue}
      for(const c of ids)if(n[c]>=3)p.ms.push(same(n[c]===4?'提':'坎',c));
      p.h=sort(p.h.filter(c=>n[c]<3));break;
    }
  }
  const s={rule,seed,dealer,bright,ps,deck,phase:'discard',actor:dealer,logs:[],moves:[],drops:0,offer:null,result:null};
  log(s,seats[dealer]+'坐庄 · 亮'+names[bright]);
  const sky=winning(rule,ps[dealer],{sky:true,c:bright});
  if(sky)askWin(s,dealer,sky,{sky:true,c:bright});
  else if(rule!=='chang'){
    for(const i of [(dealer+1)%3,(dealer+2)%3]){
      const ctx={shot:true,earth:true,c:bright,from:dealer,bright:true};
      const w=winning(rule,ps[i],ctx,forced(ps[i],bright,false,false));
      if(w){askWin(s,i,w,ctx);break}
    }
  }
  return s;
}
function askWin(s,i,w,ctx){
  s.phase='win';s.actor=i;s.pending={w,ctx};
}
function finish(s){
  const i=s.actor,{w,ctx}=s.pending;
  const delta=[0,0,0];
  if(ctx.shot)delta[ctx.from]=-w.unit*(s.rule==='heng'?2:1);
  else for(let j=0;j<3;j++)if(j!==i)delta[j]=-w.unit;
  delta[i]=-delta.reduce((a,b)=>a+b);
  s.result={winner:i,delta,w,ctx};
  s.phase='over';log(s,seats[i]+'胡了 · '+w.raw+' 息');
}
function drawNext(s,i){
  const o=s.offer;
  if(o){s.ps[o.from].river.push(o.c);s.lastFace={...o,unclaimed:true}}
  s.offer=null;
  s.actor=(i+1)%3;
  if(!s.deck.length){
    s.phase='over';s.result={winner:-1,delta:[0,0,0]};log(s,'牌墩已空 · 荒庄');
  }else s.phase='draw';
}
function expose(s,from,c,draw){
  const next=(from+1)%3, other=(from+2)%3;
  const order=draw?[from,next,other]:[next,other];
  s.offer={from,c,draw};
  s.lastFace=s.offer;
  log(s,seats[from]+(draw?'翻出':'打出')+names[c]);
  const fs=order.map(i=>forced(s.ps[i],c,i===from,draw));
  const priority=draw&&fs[0]&&fs[0].type!=='跑';
  if(draw||s.rule!=='chang'){
    for(const [j,i] of order.entries()){
      if(j&&priority)break;
      const ctx={from,c,self:i===from,shot:!draw,earth:!draw&&s.drops===1,last:draw&&!s.deck.length};
      const w=winning(s.rule,s.ps[i],ctx,fs[j]);
      if(w){askWin(s,i,w,ctx);return}
    }
  }
  s.queue=[];
  for(const [j,i] of order.entries())if(fs[j])s.queue.push({i,choices:[fs[j]]});
  if(!s.queue.length){
    for(const i of [next,other]){
      const p=s.ps[i],h=without(p.h,[c,c]);
      if(!p.ban.includes(c)&&h?.length)s.queue.push({i,choices:[{type:'碰',h,ms:[same('碰',c)]},{type:'过'}]});
    }
    for(const i of draw?[from,next]:[next]){
      const p=s.ps[i],choices=eats(p.h,c);
      if(choices.length)s.queue.push({i,choices:[...choices,{type:'过'}]});
    }
  }
  advance(s);
}
function advance(s){
  while(s.queue.length){
    const {i,choices}=s.queue.shift();
    if(choices.length>1&&s.ps[i].ban.includes(s.offer.c))continue;
    s.phase='claim';s.actor=i;s.choices=choices;return;
  }
  drawNext(s,s.offer.from);
}
function legal(s){
  if(s.phase==='over')return [];
  if(s.phase==='draw')return [{type:'翻牌'}];
  if(s.phase==='win')return [{type:'胡'}];
  if(s.phase==='claim')return s.choices;
  return [...new Set(s.ps[s.actor].h)].map(c=>({type:'打',c}));
}
function play(s,index){
  const a=legal(s)[index];
  if(!Number.isInteger(index)||!a)throw Error('不可用的动作');
  s.moves.push(index);
  const i=s.actor,p=s.ps[i];
  if(a.type==='胡'){finish(s);return}
  if(a.type==='翻牌'){expose(s,i,s.deck.pop(),true);return}
  if(a.type==='打'){
    p.h=without(p.h,[a.c]);p.ban.push(a.c);s.drops++;
    expose(s,i,a.c,false);return;
  }
  if(a.type==='过'){
    p.ban.push(s.offer.c);log(s,seats[i]+'过了'+names[s.offer.c]);advance(s);return;
  }
  p.h=a.h;p.ms=merge(p,a);
  const again=a.ms[0].a.length===4&&quads(p.ms)>1;
  log(s,seats[i]+a.ms.map(m=>m.k+' '+text(m.a)).join(' · ')+(again?' · 八块免打':''));
  s.offer=null;s.queue=[];s.choices=[];
  if(again||!p.h.length)drawNext(s,i);
  else s.phase='discard';
}

// A seat receives its own loose cards and public information only.
function view(s,i=s.actor){
  const p=s.ps[i];
  return {rule:s.rule,h:p.h.slice(),ms:p.ms.slice(),ban:p.ban.slice(),
    seen:[...p.h,...s.ps.flatMap((q,j)=>[...q.river,...q.ms.filter(m=>i===j||m.k!=='坎').flatMap(m=>m.a)]),
      ...(s.offer?[s.offer.c]:[])],remaining:s.deck.length};
}
function waits(v){
  const seen=counts(v.seen),out=[];
  for(const c of ids)if(seen[c]<4){
    const own=winning(v.rule,v,{self:true,c},forced(v,c,true,true));
    const other=winning(v.rule,v,{c},forced(v,c,false,true));
    if(own||other)out.push({c,own:!!own,other:!!other});
  }
  return out;
}
// Best disjoint packing of loose cards into complete doors and incomplete pairs.
function advisor(v,actions){
  if(actions.length<=1)return 0;
  const cache=new Map(),seen=counts(v.seen);
  function value(h){
    if(!h.length)return 0;
    const key=text(h);
    if(cache.has(key))return cache.get(key);
    const c=h[0],rest=h.slice(1);
    let best=value(rest);
    if(rest[0]===c)best=Math.max(best,(seen[c]<4?7.7:3.3)+value(rest.slice(1)));
    for(const a of around[c]){
      const [x,y]=without(a,[c]);
      if(a[0]===c){
        const full=without(rest,[x,y]);
        if(full)best=Math.max(best,12+group('组',a).xi*.65+value(full));
      }
      for(const [j,k] of [[x,y],[y,x]]){
        if(j<=c||seen[k]===4)continue;
        const half=without(rest,[j]);
        if(half)best=Math.max(best,4+.48*(4-seen[k])+group('组',a).xi*.21+value(half));
      }
    }
    cache.set(key,best);return best;
  }
  function after(h,ms){
    const base=ms.length*12+xi(ms)*.65;
    if(h.length<10||value(h)>=h.length*3.45){
      const ready=waits({...v,h,ms});
      if(ready.length)return 135+base*.1+ready.reduce((n,w)=>n+(4-seen[w.c])*(w.other?2:1),0);
    }
    return base+value(h);
  }
  const vals=actions.map(a=>{
    if(a.type==='打')return after(without(v.h,[a.c]),v.ms)+seen[a.c]*.08;
    if(a.type==='过')return after(v.h,v.ms)+.45;
    return Math.max(...[...new Set(a.h)].map(c=>after(without(a.h,[c]),v.ms.concat(a.ms))));
  });
  return vals.indexOf(Math.max(...vals));
}
function restore(raw){
  const data=JSON.parse(raw);
  if(data?.version!==1||typeof data.rule!=='string'||!Object.hasOwn(tables,data.rule)||![1,9].includes(data.limit)||
    !Array.isArray(data.rounds)||!data.rounds.length||data.rounds.length>data.limit)throw Error('无效牌谱');
  let dealer=0,s;
  const totals=[0,0,0],history=[];
  for(const r of data.rounds){
    if(s&&s.phase!=='over'||!Number.isInteger(r.seed)||r.seed<0||r.seed>4294967295||
       !Array.isArray(r.moves)||r.moves.length>300)throw Error('牌谱不完整');
    s=deal(data.rule,r.seed,dealer);
    for(const m of r.moves)play(s,m);
    if(s.result){
      history.push(s.result.delta);
      s.result.delta.forEach((x,i)=>totals[i]+=x);
      if(s.result.winner>=0)dealer=s.result.winner;
    }
  }
  return {s,totals,history,data};
}
const api={names,seats,tables,red,text,group,xi,eats,divisions,score,forced,winning,deal,legal,play,view,advisor,waits,restore};
if(typeof module==='object'&&module.exports)module.exports=api;
else root.Pao=api;
})(globalThis);
