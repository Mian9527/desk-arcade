'use strict';
(function(root){
const modes = { knock:'上海敲麻', pure:'清混碰', wild:'百搭自摸' };
const names = ['你','阿棠','小陶','云姨'];
const tiles = [...Array.from({length:27},(_,i)=>'一二三四五六七八九'[i%9]+'万筒条'[Math.floor(i/9)]),...'东南西北中发白春夏秋冬梅兰竹菊'];
const seats=[0,1,2,3], unique=a=>[...new Set(a)], num=(a,t)=>a.filter(n=>n===t).length;
const suit=t=>t>=27?3:Math.floor(t/9);
const limit=mode=>mode==='pure'?34:31;
const joker=t=>t>=31?27:t>=27?27+(t-26)%4:t%9===8?t-8:t+1;
const sorted=a=>a.slice().sort((a,b)=>a-b);
function drop(a,t){
  const i=a.indexOf(t);
  if(i<0) throw Error('缺牌');
  a.splice(i,1);
}
function wall(seed){
  const a=Array.from({length:144},(_,i)=>i<136?i>>2:i-102);
  for(let i=143;i>0;i--){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const j=Math.floor((seed/4294967296)*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
function counts(a){
  const c=Array(34).fill(0);
  for(const t of a)c[t]++;
  return c;
}
// Peel off a set containing the first natural tile. A joker may sit on either side.
function shape(a,w=-1){
  if(a.length%3!==2 || !a.length)return null;
  const c=counts(a), wild=w<0?0:c[w];
  if(w>=0)c[w]=0;
  function sets(left){
    const t=c.findIndex(x=>x>0);
    if(t<0)return left%3===0?Array.from({length:left/3},()=>[w,w,w]):null;
    const n=Math.min(c[t],3);
    if(n+left>=3){
      c[t]-=n;
      const next=sets(left+n-3);
      c[t]+=n;
      if(next)return [[t,t,t],...next];
    }
    if(t<27){
      for(let x=t;x>=t-2;x--){
        if(x<0||suit(x)!==suit(t)||x%9>6)continue;
        const run=[x,x+1,x+2], used=run.filter(v=>c[v]);
        if(used.length+left<3)continue;
        used.forEach(v=>c[v]--);
        const next=sets(left+used.length-3);
        used.forEach(v=>c[v]++);
        if(next)return [run,...next];
      }
    }
    return null;
  }
  for(let i=0;i<=34;i++){
    const n=i===34?0:Math.min(2,c[i]);
    if((!n&&i!==34)||n+wild<2)continue;
    if(n)c[i]-=n;
    const next=sets(wild+n-2);
    if(n)c[i]+=n;
    if(next)return [...next,[n?i:w,n?i:w]];
  }
  return null;
}
function waits(hand,melds,mode,w=-1){
  const held=counts(hand.concat(melds.flatMap(m=>m.a))), out=[];
  for(let t=0;t<limit(mode);t++){
    if(held[t]>=4)continue;
    const a=[...hand,t];
    if((mode==='wild'&&num(a,w)===4)||shape(a,w))out.push(t);
  }
  return out;
}
function score(g,i,kind,t){
  const p=g.p[i],mode=g.mode,self=kind==='self',q=mode==='knock',b=mode==='wild';
  if((q&&!p.ready)||(b&&!self))return null;
  const a=self?p.h:[...p.h,t], full=a.concat(p.m.flatMap(m=>m.a));
  if(a.length+3*p.m.length!==14)return null;
  const wild=num(a,g.w), four=b&&wild===4, eight=mode==='pure'&&self&&p.f.length===8;
  const groups=shape(a,g.w), suits=unique(full.filter(v=>v<27).map(suit));
  const honors=full.some(v=>v>=27), all=!suits.length, pure=suits.length===1&&!honors, mixed=suits.length===1&&honors;
  if(!groups&&!four&&!eight&&!(all&&mode==='pure'))return null;
  // Two identical sequences can look like three pairs, not three pungs.
  const pung=!!groups&&p.m.every(m=>m.kind!=='chi')&&counts(a).filter(n=>n===2).length===1&&counts(a).every(n=>n!==1&&n!==4);
  const closed=p.m.every(m=>m.kind==='hidden'), lift=self&&p.m.length===4, bloom=self&&g.extra;
  const special=[], fan=[], add=(test,name,n=1)=>{if(test)fan.push([name,n])};
  let hard=0;
  const value=v=>v<27?0:v<31?1:2;
  for(const m of p.m){
    if(m.kind!=='chi')hard+=value(m.a[0]);
    if(m.a.length===4)hard+=m.kind==='hidden'&&(mode!=='pure'||m.a[0]>=27)?2:1;
  }
  for(let v=27;v<34;v++)if(v!==g.w&&num(a,v)>=3)hard+=value(v);
  const flowers=p.f.length+hard;
  let base=flowers+1, fix=0;
  if(mode==='pure'){
    base=2+flowers;
    const top=(ok,k,n)=>{if(ok){special.push(k);fix=Math.max(fix,n)}};
    top(self&&i===g.dealer&&!g.turns&&!!groups,'天胡',10);
    top(i!==g.dealer&&!p.out&&!!groups,'地胡',8);
    top(eight,'八花',6);
    top(all,groups?'字碰':'乱风向',groups?4:2);
    top(pure,pung?'清碰':'清一色',pung?2:1);
    top(mixed&&pung,'混碰',1);
    top(lift,'大吊车',1);
    top(bloom,'杠开',1);
    if(!fix){
      if(!mixed&&!pung)return null;
      if(!self&&!flowers)return null;
      special.push(mixed?'混一色':'碰碰胡');
      if(flowers>=8)fix=1;
      else add(closed,'门清');
    }
    if(fix)base=10*fix;
  }else if(b){
    base+=wild+Number(closed);
    if(four)add(true,'四百搭',2);
    else{
      add(!wild,'无百搭');
      const prior=a.slice(0,-1);
      const run=wild>0&&Array.from({length:31},(_,j)=>j).every(j=>!!shape([...prior,j],g.w));
      add(run,'跑百搭');add(lift,'大吊车');add(bloom,'杠开');add(closed,'门清');
    }
  }else{
    if(!flowers){base=10;special.push('无花果')}
    add(pure,'清一色',2);add(mixed,'混一色');add(pung,'碰碰胡');
    add(lift,'大吊车');add(bloom,'杠开');add(closed,'门清');
  }
  let n=fan.reduce((x,f)=>x+f[1],0);
  if(b)n=Math.min(3,n);
  const rob=kind==='rob'?3:1, huang=g.huang?2:1;
  const raw=base*2**n*rob*huang, pay=q?Math.min(128,raw):raw;
  return {base,hard,wild,closed,special,fan,n,rob,huang,fix,raw,pay,groups};
}
function liable(g,i){
  return seats.filter(j=>j!==i&&[i,j].some(k=>g.p[k].m.filter(m=>m.from===(k===i?j:i)).length>=3));
}
function settle(g,i,kind,t){
  const delta=[0,0,0,0], from=g.at, sc=i===-1?null:score(g,i,kind,t);
  if(i!==-1){
    if(!sc)throw Error('不可胡');
    const partners=g.bao?liable(g,i):[];
    for(const j of seats){
      if(i===j)continue;
      const units=kind==='self'?(partners.length?(partners.includes(j)?5:0):1):Number(from===j)+Number(partners.includes(j));
      delta[j]=-units*sc.pay||0;
      delta[i]-=delta[j];
    }
  }
  g.result={winner:i,kind,t,from,delta,sc};
  g.total=g.total.map((v,j)=>v+delta[j]);
  g.phase='end';g.queue=[];
}
function person(){return {h:[],m:[],f:[],river:[],ready:false,out:0,skip:[],floor:0}}
function reset(p){p.skip=[];p.floor=0}
function pull(g,i,tail=false){
  const p=g.p[i];
  while(g.wall.length){
    const t=tail?g.wall.pop():g.wall.shift();
    if(t>=limit(g.mode)){p.f.push(t);tail=true;continue}
    p.h.push(t);g.extra=tail;g.draw=t;
    return true;
  }
  return false;
}
function draw(g,i,tail=false){
  g.at=i;g.ban=[];g.phase='play';reset(g.p[i]);
  if(!pull(g,i,tail))settle(g,-1,'draw',-1);
}
function create(mode='knock',length=1,seed=Math.floor(Math.random()*2**32),bao=mode==='pure',prev=null){
  if(!Object.hasOwn(modes,mode)||![1,8].includes(length)||!Number.isInteger(seed)||seed<0||seed>=2**32)throw Error('开桌参数');
  const dealer=prev?(prev.result.winner<0?prev.dealer:prev.result.winner):0;
  const g={mode,length,seed,bao:mode==='pure'&&!!bao,round:prev?prev.round+1:1,dealer,at:dealer,
    total:prev?prev.total.slice():[0,0,0,0],huang:!!prev&&prev.result.winner<0&&mode!=='knock',
    wall:wall(seed),p:seats.map(person),turns:0,indicator:-1,w:-1,queue:[],log:[],path:[],result:null};
  if(mode==='wild'){g.indicator=g.wall.pop();g.w=joker(g.indicator)}
  for(let k=0;k<52;k++)pull(g,(dealer+k)%4);
  draw(g,dealer);g.extra=false;
  return g;
}
function next(g,seed){
  if(!g.result||g.round>=g.length)throw Error('不能续桌');
  return create(g.mode,g.length,seed,g.bao,g);
}
function record(g,i,label,t){
  g.log.unshift({i,label,t});
  g.log.length=Math.min(8,g.log.length);
}
function actor(g){return g.phase==='end'?-1:g.queue.length?g.queue[0].i:g.at}
function legal(g){
  if(g.phase==='end')return [];
  if(g.queue.length)return g.queue[0].moves;
  const i=g.at,p=g.p[i],a=p.h, actions=[];
  if(g.draw!==-1&&score(g,i,'self',g.draw)){
    actions.push({k:'win',t:g.draw});
    if(p.ready)return actions;
  }
  if(g.draw!==-1&&g.wall.length){
    for(const t of unique(a)){
      if(!p.ready&&num(a,t)===4)actions.push({k:'hidden',t});
      if((!p.ready||g.draw===t)&&p.m.some(m=>m.kind==='pong'&&m.a[0]===t)){
        actions.push({k:'add',t});
        if(p.ready)return actions;
      }
    }
  }
  if(p.ready)return [{k:'out',t:g.draw}];
  for(const t of unique(a)){
    if(g.ban.includes(t))continue;
    actions.push({k:'out',t});
    if(g.mode==='knock'){
      const hand=a.slice();drop(hand,t);
      const list=waits(hand,p.m,g.mode);
      if(list.length)actions.push({k:'knock',t,list});
    }
  }
  return actions;
}
function options(g,i,t){
  const p=g.p[i], out=[],n=num(p.h,t);
  if(p.ready||p.skip.includes(t)||!g.wall.length)return out;
  if(n===3)out.push({k:'kong',t,take:[t,t,t]});
  if(n>=2&&(p.h.length===4||p.h.some(v=>v!==t)))out.push({k:'pong',t,take:[t,t]});
  if(i===(g.at+1)%4&&t<27){
    for(let x=t-2;x<=t;x++){
      if(x<0||suit(x)!==suit(t)||x%9>6)continue;
      const take=[x,x+1,x+2].filter(v=>v!==t);
      if(!take.every(v=>p.h.includes(v)))continue;
      const ban=[t];
      if(x===t&&x%9<6)ban.push(x+3);
      if(x+2===t&&x%9>0)ban.push(x-1);
      const left=p.h.slice();take.forEach(v=>drop(left,v));
      if(left.length===1||left.some(v=>!ban.includes(v)))out.push({k:'chi',t,take,ban});
    }
  }
  return out;
}
function claims(g,t,rob=false){
  g.phase=rob?'rob':'claim';g.tile=t;
  const wins=[], big=[],small=[];
  for(let d=1;d<=3;d++){
    const i=(g.at+d)%4,p=g.p[i], sc=score(g,i,rob?'rob':'ron',t);
    if(sc&&sc.pay>p.floor)wins.push({i,moves:[{k:'win',t},...(p.ready?[]:[{k:'pass',t,floor:sc.pay}])]});
    if(!rob){
      const opts=options(g,i,t);
      if(opts.length)(opts.some(x=>x.k!=='chi')?big:small).push({i,moves:[...opts,{k:'pass',t}]});
    }
  }
  g.queue=[...wins,...big,...small];
  if(!g.queue.length)advance(g);
}
function advance(g){
  if(g.phase==='rob'){
    const p=g.p[g.at],m=p.m.find(m=>m.kind==='pong'&&m.a[0]===g.tile);
    drop(p.h,g.tile);m.a.push(g.tile);m.kind='add';
    draw(g,g.at,true);
  }else draw(g,(g.at+1)%4);
}
function act(g,move){
  const moves=legal(g),idx=moves.findIndex(m=>m.k===move.k&&m.t===move.t&&String(m.take)===String(move.take));
  if(idx<0)throw Error('非法行动');
  const m=moves[idx],{k,t}=m,i=actor(g),p=g.p[i];
  g.path.push(idx);
  if(k==='win')settle(g,i,g.phase==='play'?'self':g.phase==='rob'?'rob':'ron',t);
  else if(k==='pass'){
    if(m.floor)p.floor=m.floor;
    else p.skip.push(t);
    g.queue.shift();
    if(!g.queue.length)advance(g);
  }else if(k==='out'||k==='knock'){
    p.ready||=k==='knock';drop(p.h,t);p.river.push(t);p.lastOut=[t];p.out++;g.turns++;
    p.skip.push(t);
    record(g,i,k==='knock'?'敲听':'打出',t);claims(g,t);
  }else if(k==='hidden'){
    p.h=p.h.filter(x=>x!==t);p.m.push({kind:k,from:-1,a:[t,t,t,t]});
    record(g,i,'暗杠',-1);draw(g,i,true);
  }else if(k==='add'){
    record(g,i,'补杠',t);claims(g,t,true);
  }else{
    g.p[g.at].river.pop();m.take.forEach(v=>drop(p.h,v));
    p.m.push({kind:k,from:g.at,a:sorted([...m.take,t])});
    record(g,i,{chi:'吃',pong:'碰',kong:'明杠'}[k],t);
    g.queue=[];g.at=i;g.draw=-1;g.phase='play';reset(p);
    g.ban=p.h.length===1?[]:m.ban||[t];
    if(k==='kong')draw(g,i,true);
  }
  return g;
}

// Decision boundary: no seed, wall order, other hands, pending reactions or concealed kongs.
function view(g){
  const i=actor(g),p=g.p[i];
  return structuredClone({i,mode:g.mode,w:g.w,h:p.h,m:p.m,indicator:g.indicator,moves:legal(g),
    table:g.p.map(o=>({river:o.river,ready:o.ready,m:o.m.filter(m=>m.kind!=='hidden')}))});
}
function choose(v){
  const {h,m,moves,mode,w,table}=v;
  if(moves.length===1)return moves[0];
  const win=moves.find(x=>x.k==='win');
  if(win)return win;
  const visible=counts([...h,...table.flatMap(o=>o.river.concat(o.m.flatMap(x=>x.a))),...(v.indicator<0?[]:[v.indicator])]);
  const c=counts(h), target=[0,1,2].map(s=>h.filter(t=>suit(t)===s).length+m.filter(x=>suit(x.a[0])===s).length*8);
  const main=target.indexOf(Math.max(...target));
  const focus=mode==='pure'&&target.filter(n=>n>=8).length<2&&
    (m.some(x=>x.kind==='chi')||target[main]>=6||c.filter(n=>n>=2).length<3);
  const ready=moves.filter(x=>x.k==='knock');
  if(ready.length){
    const live=x=>x.list.reduce((n,t)=>n+Math.max(0,4-visible[t]),0);
    ready.sort((a,b)=>live(b)-live(a));
    if(live(ready[0]))return ready[0];
  }
  const pass=moves.find(x=>x.k==='pass');
  if(pass){
    const choices=moves.filter(x=>x.take&&x.t!==w&&!x.take.includes(w)&&
      (!focus||suit(x.t)===main||x.t>=27)&&
      !(x.k==='chi'&&(mode==='pure'&&!focus||x.take.some(t=>c[t]>=3))));
    return choices.find(x=>x.k==='kong')||choices.find(x=>x.k==='pong')||
      choices.find(x=>x.take.every(t=>c[t]===1))||choices[0]||pass;
  }
  const kong=moves.find(x=>['hidden','add'].includes(x.k)&&x.t!==w);
  if(kong)return kong;
  function worth(t){
    if(t===w)return 100;
    let n=c[t]>=3?17:c[t]===2?7:0;
    if(c[t]===2&&visible[t]>=4)n-=4;
    if(t<27){
      const has=d=>suit(t+d)===suit(t)&&c[t+d]>0;
      n+=[-1,1].filter(has).length*3+[-2,2].filter(has).length*1.2;
      if((has(-1)&&has(1))||(has(-2)&&has(-1))||(has(1)&&has(2)))n+=5;
      if(focus&&suit(t)!==main)n-=22;
      if(mode==='pure'&&!focus)n+=c[t]>=2?10:-6;
      n+=Math.min(t%9,8-t%9)*.14;
    }else n+=c[t]>=2?4:-1;
    if(table.some((o,j)=>j!==v.i&&o.ready))n+=Math.max(0,4-visible[t])*1.1;
    return n;
  }
  return moves.filter(x=>x.k==='out').sort((a,b)=>worth(a.t)-worth(b.t))[0];
}
// Persist only the deal and decision history. Replaying reconstructs pending priority and bans.
function save(g){
  const total=g.total.map((n,i)=>n-(g.result?.delta[i]||0));
  return JSON.stringify([1,g.mode,g.length,g.seed,g.bao,g.round,g.dealer,total,g.huang,g.path]);
}
function load(raw){
  try{
    if(typeof raw!=='string'||raw.length>8192)return null;
    const [version,mode,len,seed,bao,round,dealer,total,huang,path]=JSON.parse(raw);
    if(version!==1||!Number.isInteger(round)||round<1||round>len||!seats.includes(dealer)||
      typeof huang!=='boolean'||typeof bao!=='boolean'||typeof mode!=='string'||
      !Array.isArray(total)||total.length!==4||total.some(n=>!Number.isInteger(n)||Math.abs(n)>50000)||
      total.reduce((x,y)=>x+y,0)!==0||!Array.isArray(path)||path.length>640)return null;
    const g=create(mode,len,seed,bao,round===1?null:{round:round-1,total,dealer,result:{winner:huang?-1:dealer}});
    for(const j of path){
      if(!Number.isInteger(j))return null;
      act(g,legal(g)[j]);
    }
    return save(g)===raw?g:null;
  }catch{return null}
}
const api={create,next,actor,legal,act,choose,view,score,waits,shape,joker,save,load,modes,names,tiles,sorted,liable};
if(typeof module!=='undefined')module.exports=api;
else root.Shangma=api;
})(globalThis);
