'use strict';
(function(root){
const modes={
  two:{city:'兰州',title:'两报',lz:true,ready:true,rule:'可碰不可吃。先报章，锁牌后才可胡。'},
  three:{city:'兰州',title:'三报',lz:true,ready:true,chi:true,rule:'上家可吃，任家可碰。胡牌前须报章。'},
  quiet:{city:'兰州',title:'悄悄胡',lz:true,chi:true,rule:'可吃碰，自摸、点炮都无需报章。'},
  water:{city:'银川',title:'划水',rule:'不吃，可碰杠。点炮单付，杠分即时记，荒庄也保留。'},
  wind:{city:'西宁',title:'圈风',chi:true,rule:'可吃碰，过胡锁同张至动牌。留十墩，一杠七、二杠八、三杠摸到底。'},
  flower:{city:'乌鲁木齐',title:'杠后花',ready:true,rule:'不吃，不接炮。报听后自摸，或直接开杠取明牌胡。'},
  battle:{city:'乌鲁木齐',title:'自定血战',rule:'自定桌 · 108 张，不吃，胡牌须缺一门。胡后离场，余家继续。'}
};
const range=n=>Array.from({length:n},(_,i)=>i), seats=range(4);
const suit=t=>Math.floor(t/9), end=t=>t<27&&(t%9===0||t%9===8);
const toss=t=>end(t)||t>=27&&t<=30;
const tile=t=>t>=27?['东风','南风','西风','北风','红中','发财','白板'][t-27]:('一二三四五六七八九'[t%9]+'万筒条'[suit(t)]);
const count=h=>{const a=Array(34).fill(0);for(const t of h)a[t]++;return a};
const without=(h,...ts)=>{const b=h.slice();for(const t of ts){const k=b.indexOf(t);if(k<0)throw Error('缺牌');b.splice(k,1)}return b};
const kong=m=>m.tiles.length===4;
const orphans=[0,8,9,17,18,26,27,28,29,30,31,32,33];
const seq=t=>t<27&&t%9<7;
const unique=h=>[...new Set(h)];
// A dropped tile must belong to a normal group, never a self-drawn toss or dragon run.
function shape(mode,hand,melds=[],incoming=-1){
  const r=modes[mode], all=hand.concat(melds.flatMap(m=>m.tiles)), c=count(hand);
  if(!r||hand.length!==14-3*melds.length||count(all).some(n=>n>4))return null;
  const colors=unique(all.map(suit));
  if(mode==='battle'&&(colors.includes(3)||colors.length>2))return null;
  const pure=colors.length===1&&colors[0]<3;
  if(!melds.length&&mode==='water'&&orphans.every(t=>c[t]))return {rare:true};
  if(!melds.length&&c.every(n=>!(n%2)))return {pure,pairs:true,luxury:c.includes(4),plain:all.every(t=>t<27)};
  let best=null;
  const winds=[27,28,29,30].filter(t=>count(all)[t]>=3);
  function search(t,pair,free,used,drag,starts){
    while(t<34&&!c[t])t++;
    if(t===34){
      if(!pair||free%3||!used)return;
      const trip=!starts.length&&!drag&&!free&&melds.every(m=>m.kind!=='chi');
      const runs=starts.concat(melds.filter(m=>m.kind==='chi').map(m=>m.tiles[0]));
      const straight=[0,9,18].some(a=>[0,3,6].every(d=>runs.includes(a+d)));
      const score=drag*4+Number(trip||straight);
      if(!best||score>best.score)best={pure,trip,straight,drag,soft:free/3,winds,score};
      return;
    }
    if(!pair&&c[t]>=2){c[t]-=2;search(t,true,free,used||incoming===t,drag,starts);c[t]+=2}
    if(c[t]>=3){c[t]-=3;search(t,pair,free,used||incoming===t,drag,starts);c[t]+=3}
    if((seq(t)||r.lz&&t===31)&&c[t+1]&&c[t+2]){
      c[t]--;c[t+1]--;c[t+2]--;
      if(t===31)search(t,pair,free,used,drag+1,starts);
      else search(t,pair,free,used||incoming>=t&&incoming<=t+2,drag,starts.concat(t));
      c[t]++;c[t+1]++;c[t+2]++;
    }
    if(r.lz&&toss(t)){
      // identical loose tiles can be grouped after all ordinary groups
      const n=c[t];c[t]=0;search(t+1,pair,free+n,used,drag,starts);c[t]=n;
    }
  }
  search(0,false,0,incoming<0,0,[]);
  return best;
}
function waits(mode,h,m=[]){
  return range(mode==='battle'?27:34).filter(t=>shape(mode,h.concat(t),m));
}
// Minimum missing improvements, including loose terminals in the Lanzhou family.
function distance(mode,h,m=[]){
  const c=count(h), lz=modes[mode].lz;
  let best=8;
  if(!m.length){
    best=6-c.reduce((n,x)=>n+(x>>1),0);
    if(mode==='water')best=Math.min(best,13-orphans.filter(t=>c[t]).length-Number(orphans.some(t=>c[t]>1)));
  }
  function walk(i,g,p,d,f){
    while(i<34&&!c[i])i++;
    if(i===34){
      g+=Math.floor(f/3);d+=Number(f%3===2);
      best=Math.min(best,8-g*2-p-Math.min(4-g,d));return;
    }
    if(c[i]>=3){c[i]-=3;walk(i,g+1,p,d,f);c[i]+=3}
    c[i]--;
    if(c[i]){
      c[i]--;
      if(!p)walk(i,g,1,d,f);
      walk(i,g,p,d+1,f);c[i]++;
    }
    if(i<27&&i%9<8||lz&&i>=31&&i<33){
      const wide=seq(i)||lz&&i===31;
      if(c[i+1]){
        c[i+1]--;walk(i,g,p,d+1,f);
        if(wide&&c[i+2]){c[i+2]--;walk(i,g+1,p,d,f);c[i+2]++}
        c[i+1]++;
      }
      if(wide&&c[i+2]){c[i+2]--;walk(i,g,p,d+1,f);c[i+2]++}
    }
    walk(i+1,g,p,d,f+(lz&&toss(i)?c[i]+1:0));c[i]++;
  }
  walk(0,m.length,0,0,0);return best;
}
function shuffled(seed,n){
  const a=range(n*4).map(i=>i>>2);
  for(let i=a.length-1;i;i--){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const j=Math.floor(seed/4294967296*(i+1));[a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
function reserve(s){
  if(s.mode==='wind')return [20,14,16][s.players.flatMap(p=>p.m).filter(kong).length]??0;
  return ['flower','battle'].includes(s.mode)?0:14;
}
function reveal(s){
  s.face=null;
  if(s.mode!=='flower')return;
  const i=s.wall.findIndex(t=>t<27);
  if(i>=0){[s.wall[0],s.wall[i]]=[s.wall[i],s.wall[0]];s.face=s.wall[0]}
}
function draw(s,i,after=false){
  if(!after&&s.wall.length<=reserve(s)){s.phase='end';return}
  const p=s.players[i];
  s.turn=i;s.phase='play';s.after=after;s.drawn=after?s.wall.shift():s.wall.pop();
  p.h.push(s.drawn);p.blocked=[];
  if(after||!s.wall.length)reveal(s);
}
function start(mode='two',limit=1,humans=1,seed=Math.floor(Math.random()*4294967296),history=[]){
  if(!Object.hasOwn(modes,mode)||![1,8].includes(limit)||![1,2,3,4].includes(humans)||seed!==(seed>>>0))throw Error('开局参数');
  const dealer=history.length%4;
  const s={mode,limit,humans,seed,history,dealer,wall:shuffled(seed,mode==='battle'?27:34),
    players:seats.map(()=>({h:[],m:[],river:[],ready:false,out:false,blocked:[]})),
    delta:[0,0,0,0],ledger:[],wins:[],moves:[],last:null,queue:[],events:[]};
  for(let k=0;k<52;k++)s.players[(dealer+k)%4].h.push(s.wall.pop());
  draw(s,dealer);reveal(s);return s;
}
const totals=s=>s.delta.map((v,i)=>s.history.reduce((a,h)=>a+h[i],v));
function next(s,seed){
  if(s.phase!=='end'||s.history.length+1>=s.limit)throw Error('无法续局');
  return start(s.mode,s.limit,s.humans,seed,s.history.concat([s.delta]));
}
function points(mode,form,self,after,kongs,wind){
  let n=1, labels=[];
  if(form.rare)return {n:self?16:32,reason:'十三幺'};
  const {pairs,pure,luxury,trip,straight,drag,soft}=form;
  if(pure)labels.push('清一色');
  if(pairs)labels.push(luxury?'豪华七对':'七对');
  if(trip)labels.push('碰碰胡');
  if(straight)labels.push('一条龙');
  if(soft)labels.push('软甩×'+soft);
  if(drag)labels.push('中发白×'+drag);
  if(!labels.length)labels.push('平胡');
  if(mode==='flower'){
    n=Math.max(pure?(after?4:3):after?3:1,pairs?(luxury?4:form.plain?3:2):1)+kongs;
    if(kongs)labels.push('杠分+'+kongs);
  }else if(mode==='water'){
    n=(self?2:3)*2**(Number(pure)+Number(!!(pairs||trip||straight))+Number(!!luxury)+Number(after));
  }else if(modes[mode].lz)n=(self?2:1)*2**(drag||0);
  else{
    n=(self?2:1)*2**(Number(pure)+Number(!!(pairs||trip))+Number(after));
    if(mode==='wind'&&form.winds?.includes(wind)){n*=2;labels.push('圈风刻')}
  }
  return {n,reason:labels.join(' · ')};
}
function book(s,i,payers,n,reason){
  for(const j of payers){s.delta[j]-=n;s.delta[i]+=n}
  s.ledger.push({i,payers,n,reason});
}
const opponents=(s,i)=>seats.filter(j=>j!==i&&!s.players[j].out);
function win(s){
  const i=s.turn,p=s.players[i],self=s.phase==='play', t=self?s.drawn:s.last.t;
  const h=self?p.h:p.h.concat(t);
  const form=shape(s.mode,h,p.m,self?-1:t), after=self&&s.after;
  const {n,reason}=points(s.mode,form,self,after,p.m.filter(kong).length,27+Math.floor(s.history.length/4));
  const how=self?(after?'杠后花':'自摸'):s.last.rob?'抢杠':'接炮';
  book(s,i,self?opponents(s,i):[s.last.i],n,how+' '+tile(t)+' · '+reason);
  if(!self){
    const src=s.players[s.last.i];
    if(s.last.rob)src.h=without(src.h,t);else src.river.pop();
    p.h=h;
  }
  p.out=true;s.wins.push({i,t,how});s.queue=[];s.last=null;
  if(s.mode!=='battle'||s.wins.length===3)s.phase='end';
  else advance(s,i);
}
function advance(s,i){
  do{i=(i+1)%4}while(s.players[i].out);
  draw(s,i);
}
const action=(k,t=-1)=>({k,t});
function meld(p,k,t,offered){
  if(k==='add'){
    p.h=without(p.h,t);
    const a=p.m.find(x=>x.kind==='pong'&&x.tiles[0]===t);
    a.tiles.push(t);a.kind=k;return;
  }
  const tiles=k==='chi'?[t,t+1,t+2]:Array(k==='pong'?3:4).fill(t);
  p.h=without(p.h,...(k==='dark'?tiles:without(tiles,offered)));
  p.m.push({kind:k,tiles});
}
function canKong(s,p,k,t){
  if(!s.wall.length||s.wall.length<=reserve(s)&&s.mode!=='wind')return false;
  if(!p.ready)return true;
  if(k==='open'&&s.mode!=='flower')return false;
  if(k!=='open'&&s.drawn!==t)return false;
  const q=JSON.parse(JSON.stringify(p));
  meld(q,k,t,t);
  const before=waits(s.mode,k==='open'?p.h:without(p.h,t),p.m);
  return before.length>0&&String(before)===String(waits(s.mode,q.h,q.m));
}
function completeKong(s,i,k,t,source){
  const p=s.players[i];meld(p,k,t,t);
  if(['water','battle'].includes(s.mode))
    book(s,i,k==='open'?[source]:opponents(s,i),k==='open'?3:k==='dark'?2:1,{open:'点杠',dark:'暗杠',add:'补杠'}[k]+' '+(k==='dark'?'':tile(t)));
  s.last=null;s.queue=[];draw(s,i,true);
}
function responses(s,i,stage){
  const p=s.players[i],{t}=s.last, a=[];
  if(stage==='win'){
    if(s.mode!=='flower'&&(!modes[s.mode].ready||p.ready)&&!p.blocked.includes(t)&&shape(s.mode,p.h.concat(t),p.m,t))a.push(action('win',t));
  }else if(stage==='meld'){
    const n=count(p.h)[t];
    if(n===3&&canKong(s,p,'open',t))a.push(action('open',t));
    if(n>=2&&!p.ready)a.push(action('pong',t));
  }else if(!p.ready&&t<27){
    for(let x=Math.max(0,t-2);x<=t;x++)if(seq(x)&&without([x,x+1,x+2],t).every(y=>p.h.includes(y)))a.push(action('chi',x));
  }
  return a;
}
// Resolve claims in strict priority order, asking only seats with a real decision.
function prompt(s){
  while(s.queue.length){
    const [i,stage]=s.queue[0];
    if(responses(s,i,stage).length){s.turn=i;s.phase='claim';return}
    s.queue.shift();
  }
  const {i,t,rob}=s.last;
  if(rob)completeKong(s,i,'add',t);
  else advance(s,i);
}
function offer(s,t,rob){
  const i=s.turn;
  s.last={i,t,rob};s.drawn=null;s.after=false;
  const order=[1,2,3].map(d=>(i+d)%4).filter(j=>!s.players[j].out);
  s.queue=order.map(j=>[j,'win']);
  if(!rob&&s.wall.length>reserve(s)){
    s.queue.push(...order.map(j=>[j,'meld']));
    if(modes[s.mode].chi)s.queue.push([order[0],'chi']);
  }
  prompt(s);
}
function legal(s){
  if(s.phase==='end')return [];
  const p=s.players[s.turn];
  if(s.phase==='claim')return responses(s,s.turn,s.queue[0][1]).concat(action('pass'));
  const a=[],r=modes[s.mode];
  if(s.drawn!==null&&(!r.ready||p.ready||s.mode==='flower'&&s.after)&&shape(s.mode,p.h,p.m))a.push(action('win',s.drawn));
  for(const t of unique(p.h)){
    if(!p.ready||t===s.drawn)a.push(action('drop',t));
    if(r.ready&&!p.ready){
      const h=without(p.h,t);
      if(distance(s.mode,h,p.m)<=0&&waits(s.mode,h,p.m).length)a.push(action('ready',t));
    }
    if(s.drawn===null&&s.mode!=='flower')continue;
    if(count(p.h)[t]===4&&canKong(s,p,'dark',t))a.push(action('dark',t));
    if(p.m.some(m=>m.kind==='pong'&&m.tiles[0]===t)&&canKong(s,p,'add',t))a.push(action('add',t));
  }
  return a;
}
function step(s,move){
  const a=legal(s),idx=a.findIndex(x=>x.k===move?.k&&x.t===move.t);
  if(idx<0)throw Error('非法行动');
  const i=s.turn,p=s.players[i],{k,t}=a[idx];
  s.moves.push(idx);
  if(k!=='pass'){
    s.events.unshift({i,k,t:k==='dark'?-1:t});s.events.length=Math.min(6,s.events.length);
  }
  if(k==='win')win(s);
  else if(k==='drop'||k==='ready'){
    p.h=without(p.h,t);p.river.push(t);p.lastOut=[t];
    if(k==='ready')p.ready=true;
    offer(s,t,false);
  }else if(k==='add')offer(s,t,true);
  else if(k==='dark')completeKong(s,i,k,t);
  else if(k==='pass'){
    if(s.queue.shift()[1]==='win')p.blocked.push(s.last.t);
    prompt(s);
  }else{
    const {i:source,t:offered}=s.last;
    s.players[source].river.pop();s.queue=[];p.blocked=[];
    if(k==='open')completeKong(s,i,k,t,source);
    else{meld(p,k,t,offered);s.last=null;s.phase='play'}
  }
  return s;
}

// Only this projection crosses into the adviser. The wall contributes its public face only.
function view(s){
  const p=s.players[s.turn];
  const visible=s.players.flatMap((q,j)=>q.river.concat(q.m.flatMap(m=>m.kind==='dark'&&j!==s.turn?[]:m.tiles),q.out?q.h:[]));
  if(s.face!==null)visible.push(s.face);
  return {mode:s.mode,h:p.h.slice(),m:JSON.parse(JSON.stringify(p.m)),face:s.face,
    seen:count(visible.concat(p.h)),risk:s.players.filter((q,j)=>j!==s.turn&&q.ready).flatMap(q=>q.river),
    offer:s.phase==='claim'?s.last.t:null,actions:legal(s)};
}
function evaluate(v,h,m){
  let d=distance(v.mode,h,m);
  if(v.mode==='battle'){
    const colors=unique(m.map(a=>suit(a.tiles[0])));
    if(colors.length===3)return -9999;
    const missing=Math.min(...[0,1,2].filter(z=>!colors.includes(z)).map(z=>h.filter(t=>suit(t)===z).length));
    d=Math.max(d,missing-1)+missing*.25;
  }
  let potential=0;
  const c=count(h);
  for(const t of unique(h)){
    potential+=(4-v.seen[t])*(c[t]>1?1.1:.8);
    if(t<27){
      for(const k of [-2,-1,1,2])if(suit(t+k)===suit(t))potential+=(4-v.seen[t+k])*(Math.abs(k)===1?.46:.16);
    }
  }
  if(d<=0){
    const outs=waits(v.mode,h,m).reduce((a,t)=>a+4-v.seen[t],0);
    if(outs)return 100+outs*5;
    d=1;
  }
  return -d*100+potential*.4+m.length*5;
}
function advise(v){
  const {actions:a,h,m}=v;
  const take=a.find(x=>x.k==='win');
  if(take)return take;
  if(a.length===1)return a[0];
  let choice=null,top=-Infinity;
  for(const x of a){
    const {k,t}=x;
    let score;
    if(k==='pass')score=evaluate(v,h,m)+2;
    else if(k==='drop'||k==='ready'){
      score=evaluate(v,without(h,t),m)+(k==='ready'?(v.seen.every((n,j)=>n>=4||!shape(v.mode,without(h,t).concat(j),m))?-10:8):0);
      if(v.risk.includes(t))score+=3;
    }else{
      const p={h,m:JSON.parse(JSON.stringify(m))};
      meld(p,k,t,v.offer);
      if(['open','add','dark'].includes(k)){
        score=evaluate(v,p.h,p.m)+15;
        if(v.face!==null&&shape(v.mode,p.h.concat(v.face),p.m))score+=5000;
      }else score=Math.max(...unique(p.h).map(y=>evaluate(v,without(p.h,y),p.m)));
    }
    if(score>top){top=score;choice=x}
  }
  return choice;
}
// Rebuild a hand from its legal choices. No saved wall, turn pointer or hand is trusted.
function encode(s){
  const data=JSON.stringify([1,s.mode,s.limit,s.humans,s.seed,s.history,s.moves]);
  let tag=0;
  for(const ch of data)tag=(Math.imul(31,tag)+ch.charCodeAt(0))>>>0;
  return tag+'|'+data;
}
function decode(raw){
  try{
    if(typeof raw!=='string'||raw.length>5000)return null;
    const [version,mode,limit,humans,seed,history,moves]=JSON.parse(raw.slice(raw.indexOf('|')+1));
    if(version!==1||!Array.isArray(history)||history.length>=limit||history.some(h=>!Array.isArray(h)||h.length!==4||h.some(n=>!Number.isInteger(n)||Math.abs(n)>1000)||h.reduce((a,b)=>a+b,0)!==0)
      ||!Array.isArray(moves)||moves.length>600||moves.some(n=>!Number.isInteger(n)||n<0||n>40))return null;
    const s=start(mode,limit,humans,seed,history);
    if(encode({...s,moves})!==raw)return null;
    for(const idx of moves)step(s,legal(s)[idx]);
    return s;
  }catch{return null}
}
function storage(get,onError){
  return {
    read(limit){
      try{
        const raw=get().getItem('northwest.v1.'+limit);
        if(raw===null)return null;
        const s=decode(raw);
        if(s?.limit===limit)return s;
        onError('存档损坏，已跳过。新开同档会替换旧记录。');
      }catch{onError('无法读取存档，本页仍可游玩。')}
      return null;
    },
    write(s){
      try{get().setItem('northwest.v1.'+s.limit,encode(s));return true}
      catch{onError('保存失败，本次进度仅在本页保留。');return false}
    }
  };
}
const api={modes,tile,start,legal,step,winShape:shape,waits,points,totals,next,reserve,view,advise,encode,decode,storage,distance};
if(typeof module==='object'&&module.exports)module.exports=api;else root.Northwest=api;
})(globalThis);
