'use strict';
const RedTen = (() => {
  const tables = {
    fast:{name:'吉林快十', low:6, first:24, unit:1},
    slow:{name:'吉林慢十', low:3, first:60, unit:3},
    yan:{name:'延边红十', low:3, first:12, unit:1},
    jia:{name:'嘉兴红十', low:3, first:12, unit:1}
  };
  // 4 × rank + suit, hearts / diamonds / clubs / spades. Jokers 64 and 68.
  const rank = c => Math.floor(c/4), red = c => c===40 || c===41;
  const seats = [0,1,2,3], indices = (n,start=0)=>Array.from({length:n},(_,i)=>start+i);
  const deck = t => indices(64-4*tables[t].low,4*tables[t].low).concat(t==='jia'?[64,68]:[]);
  const power = (t,c,single=true) => single && red(c) && ['fast','jia'].includes(t) ? 18 :
    t==='slow' && rank(c)===3 ? 16 : rank(c);
  const ensure = ok => { if(!ok) throw Error('无效牌局或操作'); };
  function group(cards) {
    const groups = {};
    for (const c of cards) (groups[rank(c)]??=[]).push(c);
    return groups;
  }
  function shape(t,cards) {
    const n=cards.length;
    if (!n || new Set(cards).size!==n) return null;
    const groups=group(cards), rs=Object.keys(groups).map(Number);
    const make=(kind,value=power(t,cards[0],n===1))=>({kind,value,n});
    if(n===1) return make('单张');
    if(n===2 && cards.every(red)) return make('双红十',20);
    if(n===2 && t==='jia' && rs[0]===16 && rs[1]===17) return make('旗杆',19);
    if(t==='yan' && n===3 && groups[4]?.length===2 && groups[14]) return make('四四毙',17);
    if(rs.length===1) return make(['','','对子','炮','轰'][n]);
    const width=n/rs.length;
    if(rs.length<3 || !(width===1 || (width===2 && t!=='jia')) ||
       rs.some(r=>groups[r].length!==width)) return null;
    if(t==='jia' && rs.includes(15) && rs[0]===3) {
      rs.pop();rs.unshift(2);
      if(rs.at(-1)===14 && rs.at(-2)!==13){rs.pop();rs.unshift(1);}
    }
    if(rs[0]<(t==='slow'?4:1) || rs.at(-1)>14 || rs.at(-1)-rs[0]+1!==rs.length) return null;
    return make(width===1?'单龙':'双龙',rs.at(-1));
  }
  function beats(t,m,top,cards) {
    if(!m) return false;
    if(!top) return true;
    if(['叉','勾'].includes(top.kind)) return false;
    if(m.kind===top.kind) return m.n===top.n && m.value>top.value;
    if(top.kind==='双红十') return t==='yan' && cards.includes(42) && cards.includes(43) && cards.length===2;
    if(m.kind==='双红十') return true;
    if(top.kind==='旗杆') return false;
    if(m.kind==='旗杆' || m.kind==='轰') return true;
    if(top.kind==='轰' || top.kind==='双龙' || top.kind==='四四毙') return false;
    return m.kind==='四四毙' || m.kind==='炮';
  }
  function choose(a,n) {
    if(n===1) return a.map(x=>[x]);
    return a.flatMap((x,i)=>choose(a.slice(i+1),n-1).map(y=>[x,...y]));
  }
  // One representative per ordinary suit-equivalent run. Manual play accepts all suits.
  function candidates(t,hand) {
    const g=group(hand), list=[];
    for(const a of Object.values(g)) for(let n=1;n<=a.length;n++) list.push(...choose(a,n));
    if(t==='yan' && g[4]?.length>=2 && g[14]) list.push([...g[4].slice(0,2),g[14][0]]);
    if(t==='jia' && g[16] && g[17]) list.push([64,68]);
    for(const w of t==='jia'?[1]:[1,2]) {
      const seq=t==='jia'?[14,15,...indices(12,3)]:indices(15-Math.max(tables[t].low,t==='slow'?4:3),Math.max(tables[t].low,t==='slow'?4:3));
      for(let i=0;i<seq.length-2;i++){
        let run=[];
        for(let j=i;j<seq.length && g[seq[j]]?.length>=w && j-i<13;j++){
          const a=g[seq[j]].slice().sort((x,y)=>Number(red(x))-Number(red(y))||x-y);
          run.push(...a.slice(0,w));
          if(j>=i+2) list.push(run.slice());
        }
      }
    }
    return list;
  }
  function shuffle(a,seed){
    let x=seed;
    for(let i=a.length-1;i>0;i--){
      x=(Math.imul(x,1664525)+1013904223)>>>0;
      const j=Math.floor((x/4294967296)*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  function start(t='fast',limit=1,seed=Math.floor(Math.random()*4294967296),flat=false){
    ensure(Object.hasOwn(tables,t) && typeof t==='string' && [1,6].includes(limit) &&
      Number.isInteger(seed) && seed>=0 && seed<4294967296 && typeof flat==='boolean');
    const s={t,limit,seed,flat,history:[],total:[0,0,0,0],actions:[]};
    deal(s);
    return s;
  }
  function deal(s){
    s.front=[];
    const {t,history}=s, prev=history.at(-1)?.order[0];
    const a=shuffle(deck(t),(s.seed+Math.imul(history.length,0x9e3779b9))>>>0);
    const hands=seats.map(i=>a.filter((_,k)=>(k+history.length)%4===i).sort((x,y)=>x-y));
    const first=t==='yan' && prev!=null ? prev : hands.findIndex(h=>h.includes(tables[t].first));
    const owners=[40,41].map(c=>hands.findIndex(h=>h.includes(c)));
    Object.assign(s,{hands,first,owners,seen:[null,null],order:[],call:null,raised:false,lock:null,
      top:null,turn:(first+1)%4,phase:'call',votes:[],passes:0,played:0,log:[],last:['','','',''],wind:null});
    if(t==='fast' && hands[owners[0]].filter(c=>rank(c)===10).length===4){
      s.order.push(owners[0]);finish(s,'四十齐聚');
    }
  }
  const side=(s,i)=>s.owners.includes(i);
  function score(t,owners,order,call,raised=false,flat=false,special=''){
    const solo=owners[0]===owners[1], isRed=i=>owners.includes(i);
    const won=isRed(order.at(-1)), caught=4-order.length;
    let base=caught, winner=won, reason='抓到'+caught+'家';
    if(special==='投降'){base=3;winner=false;reason=special;}
    else if(special==='四十齐聚'){base=3;winner=true;reason=special;}
    else if(!solo && isRed(order[0])!==won){base=0;winner=null;reason='头游与末游同队，和局';}
    else if(solo && !won){base=3;reason='独家落末';}
    else if(solo && (t==='jia' || t==='yan') && caught<3){base=0;winner=null;reason='独家居中，和局';}
    let factor=1;
    if(!flat && special!=='投降'){
      if(special==='四十齐聚') factor=2;
      else if(call && winner!==null) factor=t==='yan'?(raised?4:2):t==='jia'?2:isRed(call.by)===winner?2:4;
    }
    const unit=tables[t].unit, points=base*unit*factor;
    const delta=seats.map(i=>{
      if(!points) return 0;
      if(!solo) return isRed(i)===winner?points:-points;
      if(isRed(i)) return winner?points*caught:-points*3;
      if(winner && order.includes(i)) return 0;
      return winner?-points:points;
    });
    return {reason,base,winner,unit,factor,delta};
  }
  function finish(s,special=''){
    s.phase='end';s.turn=null;s.seen=s.owners.slice();
    const result=score(s.t,s.owners,s.order,s.call,s.raised,s.flat,special);
    s.total=s.total.map((x,i)=>x+result.delta[i]);
    s.history.push({...result,order:s.order.slice(),owners:s.owners.slice()});
  }
  function next(s,from,accept=()=>true){
    for(let d=1;d<=4;d++){
      const i=(from+d)%4;
      if(s.hands[i].length && accept(i)) return i;
    }
    throw Error('缺少可行动座位');
  }
  function lead(s){
    s.phase='play';s.turn=s.first;
    if(s.call) s.seen=s.owners.slice();
  }
  function view(s,i=s.turn){
    const hand=s.hands[i].slice(), seen=s.seen.slice();
    // Only played or declared identities and this seat's original cards are available.
    for(let k=0;k<2;k++) if(hand.includes(40+k)) seen[k]=i;
    return {t:s.t,i,hand,seen,phase:s.phase,counts:s.hands.map(h=>h.length),top:s.top,
      lock:s.lock?.by===i?s.lock.cards:null,call:s.call,order:s.order.slice(),
      must:s.t==='fast' && !s.played && s.phase==='play' && hand.filter(c=>rank(c)===6).length<3,
      flat:s.flat};
  }
  function calls(v){
    if(v.hand.some(red)) return ['亮十'];
    if(v.t==='jia') return [];
    return Object.values(group(v.hand)).filter(a=>a.length>=3).map(a=>'揪'+rank(a[0]));
  }
  function check(v,cards){
    if(!Array.isArray(cards) || !cards.length || new Set(cards).size!==cards.length ||
      !cards.every(c=>v.hand.includes(c))) return null;
    if(v.phase==='叉' || v.phase==='勾'){
      if(cards.length!==(v.phase==='叉'?2:1) || !cards.every(c=>rank(c)===v.top.value)) return null;
      return {kind:v.phase,n:cards.length,value:v.top.value};
    }
    if(v.phase!=='play' || v.must && !cards.includes(24)) return null;
    if(v.lock && cards.some(c=>v.lock.includes(c)) && cards.length!==v.lock.length) return null;
    const m=shape(v.t,cards);
    if(v.lock && cards.some(c=>v.lock.includes(c)) && !v.lock.every(c=>cards.includes(c))) return null;
    return beats(v.t,m,v.top,cards)?m:null;
  }
  function moves(v){
    if(v.phase==='call') return [...calls(v),'略过'];
    if(v.phase==='raise') return ['顶牌',...(v.call.kind==='揪牌' && v.seen.every(i=>i===v.i)?['投降']:[]),'略过'];
    if(v.phase==='叉' || v.phase==='勾') return [...choose(v.hand.filter(c=>rank(c)===v.top.value),v.phase==='叉'?2:1),[]];
    const a=candidates(v.t,v.hand).filter(c=>check(v,c));
    return v.top?[...a,[]]:a;
  }
  function announce(s,v,a){
    ensure(moves(v).includes(a));
    const i=v.i;
    if(s.phase==='raise'){
      if(a==='投降'){finish(s,a);return;}
      if(a==='顶牌'){s.raised=true;lead(s);return;}
      s.queue.shift();
      if(s.queue.length) s.turn=s.queue[0]; else lead(s);
      return;
    }
    if(s.t==='jia'){
      if(a==='亮十') s.votes.push(i);
      if(i===s.first){
        if(s.owners.every(p=>s.votes.includes(p))) s.call={kind:'亮十',by:s.votes[0]};
        lead(s);
      }else s.turn=(i+1)%4;
      return;
    }
    if(a==='略过'){
      if(i===s.first) lead(s);else s.turn=(i+1)%4;
      return;
    }
    s.call={kind:a==='亮十'?a:'揪牌',by:i};
    if(a!=='亮十'){
      const cards=v.hand.filter(c=>rank(c)===Number(a.slice(1)));
      s.call.cards=cards;
      if(s.t==='fast') s.lock={by:i,cards};
    }
    if(s.t==='yan'){
      s.seen=s.owners.slice();s.phase='raise';
      s.queue=indices(3,1).map(d=>(i+d)%4).filter(p=>side(s,p)!==side(s,i));
      s.turn=s.queue[0];
    }else lead(s);
  }
  function resetTrick(s){
    const p=s.top.by;
    s.wind=null;s.phase='play';
    if(s.hands[p].length) s.turn=p;
    else {
      s.turn=s.call && ['slow','fast'].includes(s.t)?next(s,p,i=>side(s,p)===side(s,i)):next(s,p);
      s.wind=s.turn;
    }
    s.top=null;s.passes=0;s.last=['','','',''];
  }
  function interrupt(s){
    const {top}=s;
    const n=top.kind==='单张'?2:1;
    const target=s.hands.findIndex((h,i)=>i!==top.by && h.filter(c=>rank(c)===top.value).length>=n);
    if(target<0) return false;
    s.turn=target;s.phase=n===2?'叉':'勾';
    return true;
  }
  function play(s,v,a){
    const i=v.i;
    ensure(Array.isArray(a));
    if(!a.length){
      ensure(s.top);
      if(v.phase==='勾'){resetTrick(s);return;}
      if(v.phase==='叉'){s.phase='play';s.turn=next(s,s.top.by);return;}
      (s.front??=[])[i]=[];
      s.log.push({by:i,kind:'过',cards:[]});s.last[i]='过';
      s.passes++;
      if(s.passes>=s.hands.filter((h,p)=>h.length && p!==s.top.by).length) resetTrick(s);
      else s.turn=next(s,i);
      return;
    }
    const m=check(v,a);
    ensure(m);
    s.phase='play';s.passes=0;s.played++;s.wind=null;
    (s.front??=[])[i]=a.slice();
    s.top={...m,by:i,cards:a.slice()};s.log.push(s.top);s.last[i]=m.kind;
    for(const c of a) if(red(c)) s.seen[c-40]=i;
    s.hands[i]=v.hand.filter(c=>!a.includes(c));
    if(!s.hands[i].length){
      s.order.push(i);
      if(!seats.some(p=>side(s,p)===side(s,i) && s.hands[p].length)){finish(s);return;}
    }
    if(s.t==='yan' && ['单张','叉'].includes(m.kind) && interrupt(s)) return;
    if(['叉','勾'].includes(m.kind)){resetTrick(s);return;}
    s.turn=next(s,i);
  }
  function step(s,a){
    if(s.phase==='end'){
      ensure(a==='next' && s.history.length<s.limit);deal(s);
    }else {
      const v=view(s);
      if(['call','raise'].includes(v.phase)) announce(s,v,a);else play(s,v,a);
    }
    s.actions.push(Array.isArray(a)?a.slice():a);
    return s;
  }
  function advice(v){
    const all=moves(v), groups=group(v.hand);
    const strength=v.hand.filter(c=>power(v.t,c)>=14).length+
      Object.values(groups).reduce((n,g)=>n+(g.length>=3?2:0),0);
    if(v.phase==='call' || v.phase==='raise'){
      const bold=strength>=(v.hand.length===10?4:5) || v.hand.filter(red).length===2 && strength>=3;
      return bold?all[0]:'略过';
    }
    const mine=v.seen.includes(v.i);
    const friend=i=>v.seen.includes(i)?mine:!mine && !v.seen.includes(null);
    const playable=all.filter(a=>a.length);
    if(!playable.length) return [];
    const out=playable.find(a=>a.length===v.hand.length);
    if(out) return out;
    const enemyNear=v.counts.some((n,i)=>i!==v.i && !friend(i) && n && n<=2);
    if(v.top && friend(v.top.by) && (!enemyNear || v.top.value>=12 || v.counts[v.top.by]<=2)) return [];
    const danger=v.top && !friend(v.top.by) && v.counts[v.top.by]<=2;
    const cost=a=>{
      const m=check(v,a),bomb=['炮','轰','四四毙','旗杆','双红十'].includes(m.kind);
      let x=m.value*(danger && !bomb?-.4:1)-a.length*4;
      if(!v.top && enemyNear && a.length===1) x+=m.value<13?25:0;
      if(bomb) x+=v.hand.length-a.length<=2?4:22;
      for(const [r,g] of Object.entries(group(a))){
        const left=groups[r].length-g.length;
        if(left>0) x+=groups[r].length>=3?16:left===1?5:0;
      }
      if(a.some(red) && (!a.includes(40) || !a.includes(41)) && groups[10].filter(red).length===2) x+=23;
      if(v.hand.length-a.length===1) x-=10;
      return x;
    };
    const best=playable.map(a=>[a,cost(a)]).sort((a,b)=>a[1]-b[1])[0];
    if(v.top && !enemyNear && v.hand.length>5 && best[1]>18 && v.phase==='play') return [];
    return best[0];
  }
  // A save contains inputs, never trusted scores, hands, or a pending timer.
  function save(s){
    const {t,limit,seed,flat,actions}=s;
    return JSON.stringify([1,t,limit,seed,flat,actions]);
  }
  function restore(raw){
    ensure(typeof raw==='string' && raw.length<48000);
    const data=JSON.parse(raw);
    ensure(Array.isArray(data) && data.length===6);
    const [version,t,limit,seed,flat,actions]=data;
    ensure(version===1 && Array.isArray(actions) && actions.length<=1500);
    const s=start(t,limit,seed,flat);
    for(const a of actions) step(s,a);
    return s;
  }
  return {tables,deck,rank,red,power,shape,beats,start,view,moves,check,step,score,advice,save,restore};
})();
if(typeof module!=='undefined') module.exports=RedTen;
