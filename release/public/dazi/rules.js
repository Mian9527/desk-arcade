'use strict';
(function(root){
const glyph='一二三四五六七八九十壹贰叁肆伍陆柒捌玖拾';
const names=['你','青竹','阿棠'];
const presets={
  lu:{name:'泸州 · 红黑等',desc:'10 胡起，有碰必碰。红胡翻倍，黑胡四倍，起手四坎或三垅可直胡。',force:true,initial:4,black:4},
  cn:{name:'长宁 · 归与昆',desc:'10 胡起或零胡，有碰必碰。黑胡八倍，算归、昆、天地、自摸等，点炮加倍。',force:true,initial:5,zero:true,black:8,rich:true},
  nei:{name:'内江 · 自定桌规',desc:'宽松桌，10 胡起或零胡，可弃碰。只计等，不翻番。',zero:true,plain:true},
  yu:{name:'重庆 · 自定桌规',desc:'15 胡起，可弃碰。红胡两倍，黑胡四倍，自摸翻倍，点炮者独付两份。',min:15,black:4,sole:true}
};
const ids=Array.from({length:20},(_,i)=>i);
const next=i=>(i+1)%3, red=x=>[1,6,9].includes(x%10);
const counts=cards=>{const c=ids.map(()=>0);for(const x of cards)c[x]++;return c};
const cards=c=>ids.flatMap(i=>Array(c[i]).fill(i));
const str=a=>a.map(x=>glyph[x]).join('');
const patterns=[];
for(const start of [0,10]){
  for(let i=start;i<start+8;i++)patterns.push([i,i+1,i+2]);
  patterns.push([start+1,start+6,start+9]);
}
for(let x=0;x<10;x++)patterns.push([x,x,x+10],[x,x+10,x+10]);
const containing=ids.map(x=>patterns.filter(p=>p.includes(x)));
function group(kind,a){
  const x=a[0],b=x>=10?3:0,r=red(x);
  let hu=0;
  if(kind==='碰')hu=r?6+b:b||1;
  if(['坎','招','垅'].includes(kind))hu=6+b+(r?3:0)+({坎:0,招:3,垅:6})[kind];
  if(kind==='吃'){
    if(a[2]-x===8)hu=6+b;
    if(x%10===0&&a[2]-x===2)hu=3+b;
  }
  return {kind,a,hu};
}
const total=gs=>gs.reduce((s,g)=>s+g.hu,0);
const quads=gs=>gs.filter(g=>g.a.length===4).length;
function take(c,a){
  const d=c.slice();
  for(const x of a)if(--d[x]<0)return null;
  return d;
}
function others(a,x){const b=a.slice();b.splice(b.indexOf(x),1);return b}

// Locked sets never enter the search. Always consume the least remaining tile.
function split(c,pair,done,path=[]){
  const x=c.findIndex(n=>n>0);
  if(x<0){if(!pair)done(path);return}
  if(pair&&c[x]>=2)split(take(c,[x,x]),false,done,[...path,group('将',[x,x])]);
  if(c[x]===3)split(take(c,[x,x,x]),pair,done,[...path,group('碰',[x,x,x])]);
  for(const a of containing[x]){
    if(a[0]!==x)continue;
    const d=take(c,a);
    if(d)split(d,pair,done,[...path,group('吃',a)]);
  }
}
function score(rule,gs,ctx={}){
  const hu=total(gs),all=gs.flatMap(g=>g.a),reds=all.filter(red).length;
  if(!ctx.special&&(gs.length!==7||(hu<(rule.min||10)&&!(rule.zero&&hu===0))))return null;
  const bonus=[];
  function add(name,n=2){bonus.push({name,n})}
  if(!rule.plain&&!ctx.special){
    if(reds>=10)add('红胡');
    if(!reds)add('黑胡',rule.black);
    if((rule.rich||rule.sole)&&ctx.self)add('自摸');
    if(rule.rich){
      if(gs.every(g=>g.hu||g.kind==='将'))add('昆胡');
      for(const x of ids)if(counts(all)[x]===4)add('归·'+glyph[x]);
      if(!hu)add('无胡');
      if(ctx.sky)add('天胡');
      if(ctx.earth)add('地胡');
      if(ctx.draws===0)add('空中飞');
      if(ctx.draws===1)add('水上漂');
      if(ctx.last)add(ctx.thrown?'海底炮':'海底捞');
    }
  }
  const base=Math.max(2,Math.ceil(hu/10)),factor=Math.min(32,bonus.reduce((n,b)=>n*b.n,1));
  return {gs,hu,reds,base,bonus,factor,unit:base*factor};
}
function upgrade(p,x,self){
  const i=p.gs.findIndex(g=>g.kind==='坎'&&g.a[0]===x);
  if(i<0)return null;
  const gs=p.gs.slice();
  gs[i]=group(self?'垅':'招',[x,x,x,x]);
  return gs;
}
function win(p,x,rule,ctx={}){
  let best=null;
  function check(gs,c){
    if(gs.length>7)return;
    split(c,quads(gs)>0,arr=>{
      const v=score(rule,[...gs,...arr],ctx);
      if(v&&(!best||v.unit>best.unit||v.unit===best.unit&&v.hu>best.hu))best=v;
    });
  }
  const c=p.c.slice();
  if(x!=null){
    c[x]++;
    const up=upgrade(p,x,ctx.self);
    if(up)check(up,p.c);
  }
  check(p.gs,c);
  return best;
}

function random(seed){
  let u=seed;
  return ()=>{u=(Math.imul(1664525,u)+1013904223)>>>0;return u/4294967296};
}
function deal(mode='lu',seed=Date.now()>>>0,dealer=0){
  const rng=random(seed),deck=Array.from({length:80},(_,i)=>i%20);
  for(let i=79;i>0;i--){const j=Math.floor(rng()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
  const ps=names.map((_,i)=>({c:counts(deck.splice(0,20+Number(i===dealer))),gs:[],passed:[],noHu:[]}));
  for(const p of ps){
    let extra=0;
    while(true){
      const fours=ids.filter(i=>p.c[i]===4).length;
      if(fours<=extra+1)break;
      p.c[deck.pop()]++;extra++;
    }
    for(const x of ids)if(p.c[x]>=3){
      p.gs.push(group(p.c[x]===3?'坎':'垅',Array(p.c[x]).fill(x)));p.c[x]=0;
    }
  }
  const s={mode,seed,dealer,ps,deck,draws:0,drops:0,river:[],phase:'start',turn:dealer,
    cursor:0,face:null,log:[names[dealer]+'坐庄 · 发牌完毕'],moves:[],result:null};
  prepare(s);
  return s;
}
function context(s,i){
  const f=s.face;
  return {self:f?.draw&&f.by===i,sky:!f,earth:f&&!f.draw&&s.drops===1&&!s.draws,
    last:!s.deck.length,draws:s.draws,thrown:f&&!f.draw};
}
function opening(s,i){
  const p=s.ps[i],rule=presets[s.mode],ctx=context(s,i);
  const normal=i===s.dealer?win(p,null,rule,ctx):null;
  if(rule.initial){
    const label=quads(p.gs)>=3?'三垅':p.gs.filter(g=>g.kind==='坎').length>=rule.initial?(rule.initial===4?'四坎':'五坎'):'';
    if(label){
      const v=score(rule,p.gs,{special:true});
      if(!normal||v.unit>normal.unit)return {...v,special:label};
    }
  }
  return normal;
}
const pass={type:'过'};
function offer(s,i,tier){
  const {x,draw,by}=s.face,p=s.ps[i],ctx=context(s,i),rule=presets[s.mode];
  if(!draw&&i===by)return [];
  if(tier===0){
    if(p.noHu.includes(x))return [];
    const value=win(p,x,rule,ctx);
    return value?[{type:'胡',value},pass]:[];
  }
  if(tier===1){
    const up=upgrade(p,x,ctx.self);
    if(up&&(quads(up)>1||p.c.some(Boolean)))return [{type:ctx.self?'垅':'招'}];
    return [];
  }
  if(tier===2){
    if(p.c[x]!==2||cards(p.c).length<=2||p.passed.includes(x)&&!rule.force)return [];
    const a=[{type:'碰',g:group('碰',[x,x,x])}];
    return rule.force?a:[...a,pass];
  }
  if(i!==by&&i!==next(by)||p.passed.includes(x)||cards(p.c).length<=2)return [];
  const choices=containing[x].filter(a=>take(p.c,others(a,x))).map(a=>({type:'吃',g:group('吃',a)}));
  return choices.length?[...choices,pass]:[];
}
// The cursor scans wins, upgrades, triplets, then runs, with the drawer first.
function prepare(s){
  s.options=[];
  if(s.phase==='end')return;
  if(s.phase==='start'){
    for(;s.cursor<3;s.cursor++){
      const i=(s.dealer+s.cursor)%3,value=opening(s,i);
      if(value){s.turn=i;s.options=[{type:'胡',value},pass];return}
    }
    s.phase='discard';s.turn=s.dealer;
  }
  if(s.phase==='discard'){
    s.options=ids.filter(x=>s.ps[s.turn].c[x]).map(x=>({type:'打',x}));
    if(!s.options.length)drawNext(s,next(s.turn));
    return;
  }
  for(;s.cursor<12;s.cursor++){
    const i=(s.face.by+s.cursor)%3;
    const a=offer(s,i,Math.floor(s.cursor/3));
    if(a.length){s.turn=i;s.options=a;return}
  }
  s.turn=-1;s.options=[{type:'落'}];
}
function drawNext(s,i){
  if(!s.deck.length){
    s.phase='end';s.result={who:-1,delta:[0,0,0],way:'黄庄'};s.options=[];s.turn=-1;
    s.log.push('牌墩见底 · 黄庄');return;
  }
  s.draws++;s.face={x:s.deck.pop(),by:i,draw:true};s.phase='face';s.cursor=0;
  s.log.push(names[i]+'明摸 '+glyph[s.face.x]);prepare(s);
}
function settle(s,i,v){
  const f=s.face,r=presets[s.mode],payer=f&&!f.draw?f.by:-1;
  const delta=names.map((_,j)=>j===i?0:-v.unit*(payer<0?1:r.sole?(payer===j?2:0):r.rich&&payer===j?2:1));
  delta[i]=-delta.reduce((a,b)=>a+b);
  const way=v.special||(!f?'起手胡':f.draw?(i===f.by?'自摸':'接明摸'):names[f.by]+'点炮');
  s.result={...v,delta,who:i,way};s.log.push(names[i]+'胡牌 · '+way);
  s.phase='end';s.options=[];s.turn=-1;
}
function move(s,k){
  if(!Number.isInteger(k)||!s.options[k])throw Error('无此行动');
  const a=s.options[k],i=s.turn,p=s.ps[i],f=s.face;
  s.moves.push(k);
  if(a.type==='胡'){settle(s,i,a.value);return}
  if(a.type==='过'){
    if(f){
      if(s.cursor<3)p.noHu.push(f.x);
      else p.passed.push(f.x);
    }
    s.cursor++;prepare(s);return;
  }
  if(a.type==='落'){
    s.river.push(f);s.face=null;drawNext(s,next(f.by));return;
  }
  if(a.type==='打'){
    p.c[a.x]--;p.passed.push(a.x);s.drops++;
    s.log.push(names[i]+'打 '+glyph[a.x]);
    s.face={x:a.x,by:i,draw:false};s.phase='face';s.cursor=0;prepare(s);return;
  }
  let skip=false;
  if(a.g){
    p.c=take(p.c,others(a.g.a,f.x));p.gs.push(a.g);
  }else{
    p.gs=upgrade(p,f.x,a.type==='垅');skip=quads(p.gs)>1;
  }
  p.noHu=[];
  s.log.push(names[i]+a.type+' '+(a.g?str(a.g.a):glyph[f.x])+(skip?' · 八块免打':''));
  s.face=null;
  if(skip)drawNext(s,next(i));
  else{s.phase='discard';prepare(s)}
}

// Decision routines receive a seat projection. Neither opponents' concealed
// groups nor the order or contents of the remaining stock are projected.
function view(s){
  const seen=s.river.map(f=>f.x);
  for(const [i,p] of s.ps.entries())for(const g of p.gs)
    if(i===s.turn||g.kind!=='坎')seen.push(...g.a);
  if(s.face)seen.push(s.face.x);
  return {p:s.ps[s.turn],seen:counts(seen),face:s.face,rule:presets[s.mode],options:s.options};
}
function waits(v,c){
  const out=[];
  for(const x of ids){
    const left=4-v.seen[x]-v.p.c[x];
    if(left<=0||v.p.noHu.includes(x))continue;
    const hit=win({...v.p,c},x,v.rule,{self:true});
    if(hit)out.push({x,left,hu:hit.hu});
  }
  return out;
}
function potential(c,memo){
  const key=c.join('');
  if(memo.has(key))return memo.get(key);
  const x=c.findIndex(Boolean);
  if(x<0)return 0;
  // Pair loose cards into plausible two-card starts or keep a complete run.
  const d=c.slice();d[x]--;
  let best=potential(d,memo);
  if(d[x])best=Math.max(best,3.7+(red(x)?0.8:0)+potential(take(d,[x]),memo));
  for(const a of containing[x]){
    const rest=others(a,x),h=group('吃',a).hu;
    for(const y of rest)if(d[y])best=Math.max(best,2.9+h*.09+potential(take(d,[y]),memo));
    const left=take(d,rest);
    if(left)best=Math.max(best,8+h*.16+potential(left,memo));
  }
  memo.set(key,best);return best;
}
function choose(v){
  const {p,options,face,seen}=v;
  if(options.length===1||options[0].type==='胡')return 0;
  let best=-Infinity,pick=0;
  const memo=new Map();
  options.forEach((a,k)=>{
    let n;
    if(a.type==='打'){
      const c=take(p.c,[a.x]);
      const live=waits(v,c).reduce((sum,w)=>sum+w.left,0);
      n=potential(c,memo)+(live?30+live:0)+.13*seen[a.x]-(red(a.x)?.18:0);
    }else if(a.type==='过')n=potential(p.c,memo);
    else{
      const d=take(p.c,others(a.g.a,face.x));
      n=Math.max(...ids.filter(x=>d[x]).map(x=>potential(take(d,[x]),memo)))+8.45+a.g.hu*.21;
    }
    if(n>best){pick=k;best=n}
  });
  return pick;
}
function start(mode='lu',limit=1,seed){
  return {mode,limit,history:[],points:[0,0,0],s:deal(mode,seed)};
}
function advance(m,seed){
  const {s}=m;
  if(!s.result||m.history.length+1>=m.limit)return false;
  m.history.push({seed:s.seed,moves:s.moves});
  m.points=m.points.map((n,i)=>n+s.result.delta[i]);
  m.s=deal(m.mode,seed,s.result.who<0?s.dealer:s.result.who);
  return true;
}
// Replay from small seeds and input indices. Never trust saved hands,
// point totals, translated labels or HTML from local storage.
function save(m){
  return JSON.stringify([1,m.mode,m.limit,...m.history,{seed:m.s.seed,moves:m.s.moves}]);
}
function load(raw){
  try{
    if(typeof raw!=='string'||raw.length>12000)return null;
    const [ver,mode,limit,...rounds]=JSON.parse(raw);
    if(ver!==1||typeof mode!=='string'||!Object.hasOwn(presets,mode)||![1,8].includes(limit)||!rounds.length||rounds.length>limit)return null;
    let m;
    for(const {seed,moves} of rounds){
      if((seed>>>0)!==seed||!Array.isArray(moves)||moves.length>240)return null;
      if(!m)m=start(mode,limit,seed);
      else if(!advance(m,seed))return null;
      for(const k of moves)move(m.s,k);
    }
    return m;
  }catch{return null}
}
const api={names,presets,glyph,red,counts,cards,str,group,total,win,score,deal,move,view,waits,choose,start,advance,save,load};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.Dazi=Object.freeze(api);
})(globalThis);
