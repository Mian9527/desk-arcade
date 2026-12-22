'use strict';
(function(root){
const rules={
  fu:{city:'福州',title:'榕城金雀',size:16,flowers:36,limit:27,rob:true},
  old:{city:'福州',title:'老桌小花池',size:16,flowers:20,limit:27,rob:true},
  xia:{city:'厦门',title:'鹭岛游金',size:16,flowers:8,limit:34,rob:true,swim:true,follow:true},
  quan:{city:'泉州',title:'刺桐十三张',size:13,flowers:8,limit:34,swim:true,instant:true},
  port:{city:'泉州',title:'海丝十六张',size:16,flowers:8,limit:34,swim:true,rob:true}
};
const seats=[0,1,2,3], names=['你','阿棠','林叔','小榕'];
const name=t=>t<27?'一二三四五六七八九'[t%9]+'万筒条'[Math.floor(t/9)]:'东南西北中发白春夏秋冬梅兰竹菊'[t-27];
const count=(a,t)=>a.filter(x=>x===t).length;
const unique=a=>Array.from(new Set(a));
const sorted=a=>a.slice().sort((a,b)=>a-b);
function remove(a,t){
  const i=a.indexOf(t);
  if(i<0)throw Error('缺牌');
  a.splice(i,1);
}
function minus(a,...tiles){const b=a.slice();for(const t of tiles)remove(b,t);return b}
function deck(id,seed){
  const a=[];
  for(let i=0;i<(id==='old'?32:42);i++)for(let n=0;n<(i<34?4:1);n++)a.push(i);
  for(let i=a.length-1;i>0;i--){
    seed=(seed+0x6D2B79F5)|0;
    let x=Math.imul(seed^seed>>>15,seed|1);
    x^=x+Math.imul(x^x>>>7,x|61);
    const j=Math.floor(((x^x>>>14)>>>0)/4294967296*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
// Return actual tiles grouped into a pair and sets. Missing ranks on either side can use gold.
function split(hand,gold,pair=true){
  if(hand.length%3!==(pair?2:0))return null;
  const c=Array(34).fill(0);
  for(const t of hand)c[t]++;
  const wild=c[gold];c[gold]=0;
  function visit(i,w,eye){
    while(i<34&&!c[i])i++;
    if(i===34){
      if(eye&&w<2)return null;
      const a=eye?[[gold,gold]]:[];
      for(let j=eye?2:0;j<w;j+=3)a.push([gold,gold,gold]);
      return a;
    }
    function tryGroup(ranks,nextEye){
      let cost=0;
      const tiles=ranks.map(t=>{
        if(c[t]){c[t]--;return t}
        cost++;return gold;
      });
      const tail=w>=cost&&visit(i,w-cost,nextEye);
      for(const t of tiles)if(t!==gold)c[t]++;
      return tail?[tiles,...tail]:null;
    }
    let result=eye&&tryGroup([i,i],false);
    if(result)return result;
    result=tryGroup([i,i,i],eye);
    if(result)return result;
    if(i<27)for(let j=i;j>=i-2;j--){
      if(j<0||Math.floor(j/9)!==Math.floor(i/9)||j%9>6)continue;
      result=tryGroup([j,j+1,j+2],eye);
      if(result)return result;
    }
    return null;
  }
  return visit(0,wild,pair);
}
function log(s,msg){s.log.unshift(msg);s.log.length=Math.min(36,s.log.length)}
function take(s,i,tail=false,initial=false){
  const p=s.players[i],start=p.flowers.length;
  while(s.wall.length>(initial?0:16)){
    const t=tail?s.wall.pop():s.wall.shift();
    if(t>=rules[s.id].limit){p.flowers.push(t);tail=true;continue}
    if(!initial&&start<p.flowers.length)log(s,names[i]+' 补花 ×'+(p.flowers.length-start));
    p.hand.push(t);
    return t;
  }
  return null;
}
function start(id='fu',length=1,seed=Math.floor(Math.random()*4294967296),past=null){
  if(!Object.hasOwn(rules,id)||![1,8].includes(length))throw Error('无此牌桌');
  const r=rules[id];
  const s={id,length,seed,round:(past?.round||0)+1,scores:past?.scores.slice()||[0,0,0,0],
    dealer:past?.nextDealer||0,streak:past?.nextStreak||0,players:seats.map(()=>({hand:[],melds:[],flowers:[],river:[],swim:0})),
    wall:deck(id,seed),log:[],history:[],seen:[],lock:-1,queue:[],last:null,result:null};
  const d=s.dealer;
  for(let k=0;k<r.size;k++)for(const i of seats)take(s,(i+d)%4,false,true);
  s.draw=take(s,d,false,true);
  do{s.gold=s.wall.pop();if(s.gold>=r.limit)s.players[d].flowers.push(s.gold)}while(s.gold>=r.limit);
  log(s,names[d]+'坐庄 · 开金 '+name(s.gold));
  const order=seats.map(i=>(i+d)%4);
  if(split(s.players[d].hand,s.gold))s.queue.push({i:d,moves:[{kind:'天胡'}]});
  for(const i of order){
    const p=s.players[i];
    if(count(p.hand,s.gold)===3)s.queue.push({i,moves:[{kind:'三金倒'}]});
    if(r.instant&&p.flowers.length===8)s.queue.push({i,moves:[{kind:'八花'}]});
  }
  if(r.rob)for(const i of [...order.slice(1),d]){
    const h=s.players[i].hand;
    const moves=(i===d?unique(h).filter(t=>t!==s.gold):[null])
      .filter(t=>split([...(t===null?h:minus(h,t)),s.gold],s.gold))
      .map(t=>({kind:'抢金',t}));
    if(moves.length)s.queue.push({i,moves});
  }
  s.phase='open';advance(s);
  return s;
}
function next(s){
  if(!s.result||s.round>=s.length)throw Error('本桌已结束或尚未结算');
  return start(s.id,s.length,(Math.imul(1664525,s.seed)+1013904223)>>>0,s);
}
function draw(s,i,tail=false){
  if(s.lock===i)s.lock=-1;
  s.actor=i;s.phase='play';s.draw=take(s,i,tail);
  if(s.draw===null)finish(s,-1,'流局');
}
function advance(s){
  if(s.queue.length){s.actor=s.queue[0].i;return}
  if(s.phase==='open'){s.phase='play';s.actor=s.dealer;return}
  const {from,t}=s.last;
  if(s.phase==='add'){
    const p=s.players[from],m=p.melds.find(x=>x.kind==='碰'&&x.tiles[0]===t);
    m.kind='补杠';m.tiles.push(t);remove(p.hand,t);
    log(s,names[from]+' 补杠 '+name(t));draw(s,from,true);
  }else draw(s,(from+1)%4);
}
function discards(p,r,g,seen){
  const tiles=unique(p.hand);
  const must=r.follow&&tiles.filter(t=>t>=27&&t!==g&&seen.includes(t)&&count(p.hand,t)===1);
  return must?.length?must:tiles.filter(t=>r.swim||t!==g);
}
function readySwim(h,g){return h.includes(g)&&!!split(minus(h,g),g,false)}
function actions(s){
  if(s.result)return [];
  if(s.phase!=='play')return [...s.queue[0].moves,{kind:'过'}];
  const p=s.players[s.actor],h=p.hand,r=rules[s.id],g=s.gold,m=[];
  const canDraw=s.wall.length>16;
  if(p.swim){
    m.push({kind:['','单游','双游','三游'][p.swim]});
    if(p.swim<3&&(canDraw||p.swim===2&&r.instant)&&(p.swim===1||s.draw===g)&&readySwim(minus(h,g),g))
      m.push({kind:p.swim===1?'升双游':'升三游',t:g});
    return m;
  }
  if(s.draw!==null){
    const n=count(h,g);
    if(!r.swim&&n===3&&split(minus(h,g,g,g),g))m.push({kind:'金龙'});
    else if(!r.swim&&n>=2&&split(minus(h,g,g),g,false))m.push({kind:'金雀'});
    else if(n===3)m.push({kind:'三金倒'});
    else if(r.instant&&p.flowers.length===8)m.push({kind:'八花'});
    else if(split(h,g))m.push({kind:'自摸'});
    if(canDraw)for(const t of unique(h)){
      if(t===g)continue;
      if(count(h,t)===4)m.push({kind:'暗杠',t});
      if(p.melds.some(x=>x.kind==='碰'&&x.tiles[0]===t))m.push({kind:'补杠',t});
    }
  }
  const legal=discards(p,r,g,s.seen);
  for(const t of legal){
    if(r.swim&&canDraw&&t!==g&&h.includes(g)&&readySwim(minus(h,t),g))m.push({kind:'游金',t});
    m.push({kind:'打',t});
  }
  return m;
}
function claims(s,from,t,add){
  const r=rules[s.id],g=s.gold,win=[],sets=[],chi=[];
  if(t===g||s.lock>=0)return [];
  for(let k=1;k<=3;k++){
    const i=(from+k)%4,p=s.players[i],h=p.hand;
    if(p.swim)continue;
    if((!r.follow||!h.includes(g)||add)&&split([...h,t],g)){
      const sparrow=!r.swim&&count(h,g)>=2&&split([...minus(h,g,g),t],g,false);
      const item={i,moves:[{kind:add?'抢杠':sparrow?'金雀':'接炮'}]};
      if(sparrow&&!add)win.unshift(item);else win.push(item);
    }
    if(add)continue;
    if(count(h,t)>=2){
      const moves=[{kind:'碰',tiles:[t,t]}];
      if(count(h,t)===3&&s.wall.length>16)moves.push({kind:'明杠',tiles:[t,t,t]});
      sets.push({i,moves});
    }
    if(k===1&&t<27){
      const moves=[];
      for(let j=Math.max(0,t-2);j<=t;j++){
        if(j%9>6||Math.floor(j/9)!==Math.floor(t/9))continue;
        const tiles=[j,j+1,j+2].filter(x=>x!==t);
        if(tiles.every(x=>x!==g&&h.includes(x)))moves.push({kind:'吃',tiles});
      }
      if(moves.length)chi.push({i,moves});
    }
  }
  // A no-gold-discard table cannot accept a call that would strand only gold.
  if(!r.swim)for(const offer of [...sets,...chi]){
    offer.moves=offer.moves.filter(a=>a.kind==='明杠'||minus(s.players[offer.i].hand,...a.tiles).some(x=>x!==g));
  }
  return [...win,...sets,...chi].filter(x=>x.moves.length);
}

const wins=['天胡','三金倒','八花','金龙','金雀','自摸','抢金','抢杠','接炮','单游','双游','三游'];
function finish(s,i,kind,drop=null){
  const r=rules[s.id],g=s.gold,p=s.players[i],d=s.dealer;
  const delta=[0,0,0,0],lines=[];
  let tiles=[],groups=null,unit=0,factor=0,source=null;
  if(i>=0){
    tiles=p.hand.slice();
    if(kind==='抢金'){
      if(drop!==null)remove(tiles,drop);
      tiles.push(g);source='翻金'+(drop===null?'':' · 舍'+name(drop));
    }else if(s.phase==='claim'||s.phase==='add'){
      tiles.push(s.last.t);source=names[s.last.from]+'的'+name(s.last.t);
    }
    groups=split(tiles,g);
    if(kind==='金雀')groups=[[g,g],...split(minus(tiles,g,g),g,false)];
    if(kind==='金龙')groups=[[g,g,g],...split(minus(tiles,g,g,g),g)];
    if(p.swim&&tiles.length%3===2)groups=[[g,s.draw],...split(minus(tiles,g,s.draw),g,false)];
    const q=r.swim&&!r.follow;
    factor=({接炮:1,自摸:2,抢杠:2,天胡:4,抢金:r.swim?4:5,三金倒:3,金雀:4,金龙:6,八花:3,
      单游:q?3:4,双游:q?6:8,三游:q?9:12})[kind];
    const base=(i===d?2:1)+(i===d?s.streak:0);
    const flowers=p.flowers.length, gold=count(tiles,g);
    let extra=0;
    if(r.follow)for(const a of [34,38])if([a,a+1,a+2,a+3].every(t=>p.flowers.includes(t)))extra+=4;
    let sets=0;
    for(const m of p.melds){
      const honor=Number(m.tiles[0]>=27);
      if(m.tiles.length===4)sets+=(r.swim?2:1)+Number(m.kind==='暗杠')+honor;
      else if(m.kind==='碰')sets+=honor;
    }
    if(r.swim&&groups)for(const a of groups){
      if(a.length===3&&unique(a).length===1&&a[0]!==g)sets+=1+Number(a[0]>=27);
    }
    unit=(base+flowers+gold+extra+sets)*factor;
    lines.push('底 '+base+'　花 '+flowers+'　金 '+gold+'　刻杠 '+sets+(extra?'　花组 '+extra:''),
      '合计 '+(unit/factor)+' × '+factor+' ＝ 每家 '+unit+' 分');
    for(const j of seats){delta[j]=i===j?unit*3:-unit;s.scores[j]+=delta[j]}
  }else lines.push('牌墙留底 16 张，本局不计分。');
  const stay=i===d||i<0&&r.swim;
  s.nextDealer=stay?d:r.swim&&!r.follow&&i>=0?i:(d+1)%4;
  s.nextStreak=stay?s.streak+1:0;
  s.result={winner:i,kind,delta,unit,factor,lines,source,tiles,groups};
  s.phase='end';s.queue=[];log(s,(names[i]||'')+' '+kind);
}
function step(s,index){
  const a=actions(s)[index];
  if(!Number.isInteger(index)||!a)throw Error('不可执行');
  s.history.push(index);
  const i=s.actor,p=s.players[i],{kind,t}=a;
  if(kind==='过'){s.queue.shift();advance(s);return}
  if(wins.includes(kind)){finish(s,i,kind,t);return}
  if(a.tiles){
    const last=s.last;
    s.players[last.from].river.pop();
    for(const x of a.tiles)remove(p.hand,x);
    p.melds.push({kind,tiles:sorted([...a.tiles,last.t])});
    log(s,names[i]+' '+kind+' '+name(last.t));
    s.draw=null;s.last=null;s.phase='play';s.queue=[];
    if(kind==='明杠')draw(s,i,true);
    return;
  }
  if(kind==='暗杠'){
    p.hand=p.hand.filter(x=>x!==t);
    p.melds.push({kind,tiles:[t,t,t,t]});
    log(s,names[i]+' 暗杠 '+name(t));draw(s,i,true);return;
  }
  const add=kind==='补杠';
  s.last={from:i,t};
  if(!add){
    if(kind!=='打')p.swim++;
    remove(p.hand,t);p.river.push(t);p.lastOut=[t];
    if(t>=27&&!s.seen.includes(t))s.seen.push(t);
    log(s,names[i]+' '+kind+' '+name(t));
    if(p.swim===3&&rules[s.id].instant){s.phase='play';finish(s,i,'三游');return}
    if(t===s.gold&&s.lock===-1)s.lock=i;
  }
  s.phase=add?'add':'claim';s.draw=null;
  s.queue=claims(s,i,t,add);
  advance(s);
}
// Only copy the acting seat and information on the table. No wall order or other hands.
function view(s){
  const p=s.players[s.actor];
  return {id:s.id,g:s.gold,h:p.hand.slice(),left:s.wall.length-16,last:s.last?.t,
    moves:actions(s),shown:[s.gold,...s.players.flatMap(x=>[...x.river,...x.melds.flatMap(m=>m.tiles)])],
    rivers:s.players.map(x=>x.river.slice()),i:s.actor};
}
function waits(v,h){
  const out=[];
  for(let t=0;t<rules[v.id].limit;t++){
    const left=4-count(v.shown,t)-count(v.h,t);
    if(left>0&&(split([...h,t],v.g)||t===v.g&&count(h,t)===2))out.push({t,left});
  }
  return out;
}
// Partition a suit into sets and incomplete runs. Prefer two-sided runs to gaps.
function shape(hand,g){
  const cache=new Map();
  function best(a){
    if(a.length<2)return 0;
    const key=a.join(',');
    if(cache.has(key))return cache.get(key);
    const [t,...b]=a;
    let score=best(b);
    if(b.includes(t)){
      const rest=minus(b,t);
      score=Math.max(score,4.6+best(rest));
      if(rest.includes(t))score=Math.max(score,11+best(minus(rest,t)));
    }
    if(t<27){
      const near=t%9<8&&b.includes(t+1),far=t%9<7&&b.includes(t+2);
      if(near)score=Math.max(score,(t%9===0||t%9===7?3:4.3)+best(minus(b,t+1)));
      if(far)score=Math.max(score,3+best(minus(b,t+2)));
      if(near&&far)score=Math.max(score,11+best(minus(b,t+1,t+2)));
    }
    cache.set(key,score);
    return score;
  }
  return best(sorted(hand.filter(t=>t!==g)))+count(hand,g)*8;
}
function advice(v){
  const m=v.moves,choose=(a,why,list=[])=>({index:m.indexOf(a),why,list});
  const up=m.find(x=>x.kind.startsWith('升'));
  if(up&&v.left>5)return choose(up,'再过一圈能提分，期间对手仍可自摸。');
  const swim=m.find(x=>x.kind==='游金');
  const win=m.find(x=>wins.includes(x.kind));
  if(swim&&(!win||win.kind==='自摸'&&v.left>14&&v.i!==2))return choose(swim,'留一金作将，等下次摸牌拿游金分。');
  if(win)return choose(win,'现在可以和牌，先收下这一局。');
  const kong=m.find(x=>x.kind.endsWith('杠'));
  if(kong)return choose(kong,'开杠可加分，并从牌尾补一张。');
  const pass=m.find(x=>x.kind==='过');
  if(pass){
    const base=shape(v.h,v.g);
    let best=pass,score=base+0.2;
    for(const x of m)if(x.tiles){
      const rest=minus(v.h,...x.tiles);
      const value=11+shape(rest,v.g);
      if(value>score){score=value;best=x}
    }
    return choose(best,best===pass?'保留现有搭子，等自己摸牌。':'先固定一组，减少还需要的牌。');
  }
  let best,high=-Infinity,list;
  for(const x of m)if(x.kind==='打'){
    const t=x.t,h=minus(v.h,t),w=waits(v,h);
    const outs=w.reduce((a,b)=>a+b.left,0);
    const safe=v.rivers.filter((a,j)=>j!==v.i&&a.includes(t)).length;
    const edge=t>=27?5:Math.abs(t%9-4);
    const score=shape(h,v.g)+edge*.1+safe*(v.left<18?1.15:.2)+(outs?30+outs*2:0);
    if(score>high){best=x;high=score;list=w}
  }
  return choose(best,m.length===1?'本轮只有这张可以打。':list.length?'舍后可听，余张按公开牌估算。':'优先保留成组牌、对子和两面搭子。',list);
}
// Replay the seed and decisions instead of trusting stored tiles or totals.
function encode(s,previous=[]){return JSON.stringify({v:1,id:s.id,n:s.length,rounds:[...previous,[s.seed,s.history]]})}
function restore(raw){
  if(typeof raw!=='string'||raw.length>32000)throw Error('坏档');
  const {v,id,n,rounds}=JSON.parse(raw);
  if(v!==1||typeof id!=='string'||![1,8].includes(n)||!Array.isArray(rounds)||!rounds.length||rounds.length>n)throw Error('坏档');
  let s;
  for(const [seed,path] of rounds){
    if((seed>>>0)!==seed||!Array.isArray(path)||path.length>500)throw Error('坏档');
    s=s?next(s):start(id,n,seed);
    if(seed!==s.seed)throw Error('坏档');
    for(const j of path)step(s,j);
  }
  return {s,previous:rounds.slice(0,-1)};
}
const api={rules,seats,names,name,deck,split,start,next,actions,step,view,advice,waits,encode,restore,minus,sorted,discards,readySwim,wins};
if(typeof module==='object')module.exports=api;else root.Fuma=api;
})(globalThis);
