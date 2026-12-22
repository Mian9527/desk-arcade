'use strict';

const Hainan = (() => {
  const seats = [0, 1, 2, 3], types = Array.from({length:34}, (_, i) => i);
  const ends = [0,8,9,17,18,26,27,28,29,30,31,32,33];
  const winds = '东南西北', flowers = '春夏秋冬梅兰菊竹';
  const name = t => t < 27 ? (1+t%9)+'万筒条'[Math.floor(t/9)] : (winds+'中发白'+flowers)[t-27];
  const seat = (s,i) => (i+4-s.dealer)%4;
  const count = hand => {
    const a = Array(34).fill(0);
    for (const t of hand) a[t]++;
    return a;
  };
  const remove = (a,t) => a.splice(a.indexOf(t),1);
  const valueHonor = (t,wind,round) => t>=31 || t===27+wind || t===27+round;
  const eye = t => t<27 && t%3===1;
  const flowerMatch = (t,wind) => (t-34)%4===wind;
  const kong = m => m.tiles.length===4;
  const bonus = {十三幺:13,豪华七对:3,七对:2,清一色:2,碰碰胡:2};

  // Enumerate decompositions so an alternative pair or run can qualify the same hand.
  function evaluate(hand,melds,blooms,wind,round,mode,way='ron') {
    if (hand.length!==14-3*melds.length) return null;
    const a=count(hand);
    if (a.some(n=>n>4)) return null;
    const common=[], all=hand.concat(melds.flatMap(m=>m.tiles));
    const suits=new Set(all.filter(t=>t<27).map(t=>Math.floor(t/9)));
    if (!melds.length) common.push('门清');
    if (suits.size===1) common.push(all.some(t=>t>=27)?'混一色':'清一色');
    if (blooms.some(t=>flowerMatch(t,wind))) common.push('座花');
    if (mode==='wen' && melds.some(kong)) common.push('杠番');
    let best=null;
    function record(extra) {
      const fan=[...new Set(common.concat(extra))];
      if (!fan.length && way==='ron') return;
      const base=Math.max(1,...fan.map(f=>bonus[f]||1),way==='self'?2:way==='tail'?3:1);
      const flower=mode==='wen'?blooms.length:0;
      if (!best || base>best.base || (base===best.base && fan.length>best.fan.length))
        best={fan,base,flower,unit:base+flower,way};
    }
    if (!melds.length) {
      if (ends.every(t=>a[t]) && ends.some(t=>a[t]===2)) record(['十三幺']);
      if (a.every(n=>n%2===0)) record([a.includes(4)?'豪华七对':'七对']);
    }
    const sets=melds.filter(m=>m.kind!=='c').map(m=>m.tiles[0]);
    function split(pair,at) {
      while (at<34 && !a[at]) at++;
      if (at===34) {
        const fan=[];
        if (eye(pair)) fan.push('二五八眼');
        if (sets.length===0 && !valueHonor(pair,wind,round)) fan.push('全顺');
        if (sets.length===4) fan.push('碰碰胡');
        for (const t of sets) {
          if (t>=31) fan.push(name(t)+'刻');
          if (t===27+wind) fan.push('座风刻');
          if (t===27+round) fan.push('令风刻');
        }
        record(fan);
        return;
      }
      if (a[at]>=3) {
        a[at]-=3; sets.push(at); split(pair,at); sets.pop(); a[at]+=3;
      }
      if (at<27 && at%9<7 && a[at+1] && a[at+2]) {
        a[at]--;a[at+1]--;a[at+2]--;
        split(pair,at);
        a[at]++;a[at+1]++;a[at+2]++;
      }
    }
    for (const t of types) if (a[t]>=2) {
      a[t]-=2; split(t,0); a[t]+=2;
    }
    return best;
  }

  function shuffle(seed) {
    const wall=types.flatMap(t=>[t,t,t,t]).concat([...flowers].map((_,i)=>34+i));
    for (let n=wall.length;n>1;--n) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const r=Math.floor(seed/4294967296*n);
      [wall[n-1],wall[r]]=[wall[r],wall[n-1]];
    }
    return wall;
  }
  function draw(s,i,tail=false,deal=false) {
    const p=s.players[i];
    while (s.wall.length) {
      const t=tail?s.wall.pop():s.wall.shift();
      if (t>=34) {
        p.flowers.push(t); tail=true;
        if (!deal) s.events.push([i,'补花',t]);
      } else {
        p.hand.push(t);
        if (!deal) {
          s.turn=i; s.drawn=t; s.tail=tail; s.phase='turn';
        }
        return;
      }
    }
    settle(s);
  }
  function begin(s) {
    const key=(s.seed+Math.imul(s.index,0x9e3779b9))>>>0;
    Object.assign(s,{wall:shuffle(key),players:seats.map(()=>({hand:[],melds:[],river:[],flowers:[]})),
      events:[],pending:null,result:null,first:[],follow:false,last:null,round:Math.floor(s.rotations/4)%4});
    for(let j=0;j<52;j++) draw(s,(s.dealer+j)%4,false,true);
    draw(s,s.dealer);
  }
  function create(mode='hai',limit=1,seed=Math.floor(Math.random()*4294967296)) {
    if (!['hai','wen'].includes(mode) || ![1,16].includes(limit) ||
        !Number.isInteger(seed) || seed<0 || seed>4294967295) throw Error('牌桌参数错误');
    const s={mode,limit,seed,index:0,dealer:0,rotations:0,scores:[0,0,0,0],history:[],moves:[]};
    begin(s);
    return s;
  }
  function linked(players,i,j) {
    return [[i,j],[j,i]].some(([a,b])=>players[a].melds.filter(m=>m.from===b).length>=3);
  }
  // No wall order, opponents' hands, hidden kongs, seed or past decisions in a seat view.
  function view(s,i) {
    const players=s.players.map((p,j)=>({
      hand:i===j?p.hand.slice():[],size:p.hand.length,river:p.river.slice(),lastOut:p.lastOut,flowers:p.flowers.slice(),
      melds:p.melds.map(m=>m.kind==='a' && i!==j?{kind:'a',from:-1,tiles:[-1,-1,-1,-1]}:{...m,tiles:m.tiles.slice()})
    }));
    return {i,players,me:players[i],wind:seat(s,i),round:s.round,mode:s.mode,left:s.wall.length,
      pick:s.pending?{t:s.pending.t,from:s.pending.from,rob:s.pending.rob}:null,
      drawn:s.turn===i?s.drawn:null,tail:s.turn===i && s.tail};
  }
  function check(v,way,hand=v.me.hand) {
    return evaluate(hand,v.me.melds,v.me.flowers,v.wind,v.round,v.mode,way);
  }
  function response(v) {
    const {t,from,rob}=v.pick, hand=v.me.hand, a=count(hand), out=[];
    if (check(v,rob?'rob':'ron',hand.concat(t))) out.push('w');
    if (!rob && v.left>1) {
      if (a[t]===3) out.push('k');
      if (a[t]>=2) out.push('p');
      if ((from+1)%4===v.i && t<27) {
        for(let x=Math.max(t-2,t-t%9);x<=t && x%9<7;x++)
          if ([x,x+1,x+2].every(n=>n===t || a[n])) out.push('c'+x);
      }
    }
    if (out.length) out.push('-');
    return out;
  }
  function legal(v) {
    if (v.pick) return response(v);
    const out=[],a=count(v.me.hand);
    if (v.drawn!==null) {
      if (check(v,v.tail?'tail':'self')) out.push('w');
      if (v.left) for(const t of types) {
        if (a[t]===4) out.push('a'+t);
        if (a[t] && v.me.melds.some(m=>m.kind==='p' && m.tiles[0]===t)) out.push('b'+t);
      }
      if (!v.left) return out.concat('-');
    }
    return out.concat(types.filter(t=>a[t]).map(t=>'d'+t));
  }
  const actor=s=>s.phase==='end'?-1:s.pending?s.pending.queue[0]:s.turn;
  const choices=s=>s.phase==='end'?(s.index+1<s.limit?['n']:[]):legal(view(s,actor(s)));
  function settle(s,winner=-1,from=-1,t=-1,info=null) {
    const delta=[0,0,0,0],ledger=[];
    function pay(reason,to,amount,only=-1) {
      const row=[0,0,0,0];
      for(const j of seats) if(j!==to && (only===-1 || j===only)) {
        row[j]-=amount; row[to]+=amount;
      }
      seats.forEach(i=>delta[i]+=row[i]);
      ledger.push({reason,row});
    }
    if (s.follow) for(const i of seats) if(i!==s.dealer) pay('跟庄',i,1,s.dealer);
    for(const i of seats) for(const m of s.players[i].melds) if(kong(m))
      pay(({a:'暗杠',b:'补杠',k:'明杠'})[m.kind],i,m.kind==='a'?2:1);
    let pack='';
    if (info) {
      if (from!==-1) {
        if(info.way==='rob' && !info.fan.length) pack='无番抢杠';
        else if(linked(s.players,winner,from)) pack='三道互包';
      }
      if (pack) pay(pack,winner,3*info.unit,from);
      else pay('胡牌',winner,info.unit);
      if(from!==-1) pay('点炮',winner,1,from);
    }
    seats.forEach(i=>s.scores[i]+=delta[i]);
    s.result={winner,from,t,info,delta,ledger,pack};
    s.history.push({winner,delta,dealer:s.dealer});
    s.pending=null; s.phase='end';
  }
  function meld(cmd,t,from) {
    const x=Number(cmd.slice(1)),kind=cmd[0];
    return {kind,from,tiles:kind==='c'?[x,x+1,x+2]:Array(kind==='p'?3:4).fill(t)};
  }
  function offer(s,t,rob) {
    const from=s.turn;
    const p=s.pending={t,from,rob,queue:[],bids:[]};
    s.phase='claim';
    for (let d=1;d<4;d++) {
      const i=(from+d)%4;
      if (response(view(s,i)).length) p.queue.push(i);
    }
    if (!p.queue.length) resolve(s);
  }
  function resolve(s) {
    const {t,from,rob,bids}=s.pending;
    const source=s.players[from];
    const priority={w:3,p:2,k:2,c:1};
    bids.sort((a,b)=>priority[b.cmd[0]]-priority[a.cmd[0]]);
    if (bids.length) {
      const {i,cmd}=bids[0],p=s.players[i];
      if (cmd==='w') {
        settle(s,i,from,t,check(view(s,i),rob?'rob':'ron',p.hand.concat(t)));
        return;
      }
      source.river.pop();
      const m=meld(cmd,t,from),need=m.tiles.slice();
      remove(need,t); need.forEach(x=>remove(p.hand,x)); p.melds.push(m);
      s.events.push([i,({c:'吃',p:'碰',k:'明杠'})[m.kind],t]);
      s.pending=null; s.turn=i; s.drawn=null; s.phase='turn'; s.last=null;
      if(cmd==='k') draw(s,i,true);
    } else {
      s.pending=null;
      if(rob) {
        const m=source.melds.find(m=>m.kind==='p' && m.tiles[0]===t);
        remove(source.hand,t); m.kind='b'; m.tiles.push(t);
        s.events.push([from,'补杠',t]); draw(s,from,true);
      } else draw(s,(from+1)%4);
    }
  }
  function step(s,cmd) {
    if (!choices(s).includes(cmd)) throw Error('不可执行的动作');
    s.moves.push(cmd);
    if (cmd==='n') {
      if(s.result.winner!==-1 && s.result.winner!==s.dealer) {
        s.dealer=(s.dealer+1)%4; s.rotations++;
      }
      s.index++; begin(s); return;
    }
    const i=actor(s),p=s.players[i];
    if (s.pending) {
      if (cmd!=='-') s.pending.bids.push({i,cmd});
      s.pending.queue.shift();
      if (!s.pending.queue.length || cmd==='w') resolve(s);
      return;
    }
    const t=Number(cmd.slice(1));
    if(cmd==='w') settle(s,i,-1,s.drawn,check(view(s,i),s.tail?'tail':'self'));
    else if(cmd==='-') settle(s);
    else if(cmd[0]==='a') {
      p.hand=p.hand.filter(x=>x!==t);
      p.melds.push(meld(cmd,t,-1)); s.events.push([i,'暗杠',-1]);
      draw(s,i,true);
    } else if(cmd[0]==='b') {
      s.events.push([i,'试补杠',t]); offer(s,t,true);
    } else {
      remove(p.hand,t); p.river.push(t);p.lastOut=[t]; s.drawn=null;
      s.events.push([i,'打',t]); s.last={i,t};
      if (s.first.length<4) {
        s.first.push(t);
        if (s.mode==='wen' && s.first.length===4 && s.first.every(x=>x===t) &&
            s.players.every(q=>!q.melds.length)) {
          s.follow=true; s.events.push([s.dealer,'被跟庄',t]);
        }
      }
      offer(s,t,false);
    }
  }

  function distance(hand,open=0) {
    const a=count(hand);
    let best=8;
    if (!open) {
      best=Math.min(6-a.reduce((n,x)=>n+Math.floor(x/2),0),
        13-ends.filter(t=>a[t]).length-Number(ends.some(t=>a[t]>=2)));
    }
    function scan(at,groups,parts,pair) {
      while (at<34 && !a[at]) at++;
      if(at===34) {
        best=Math.min(best,8-2*groups-Math.min(4-groups,parts)-pair);
        return;
      }
      if(a[at]>=3) {
        a[at]-=3; scan(at,groups+1,parts,pair); a[at]+=3;
      }
      if(a[at]>=2) {
        a[at]-=2;
        if(!pair) scan(at,groups,parts,1);
        if(groups+parts<4) scan(at,groups,parts+1,pair);
        a[at]+=2;
      }
      a[at]--;
      if(at<27) {
        const one=at%9<8 && a[at+1],two=at%9<7 && a[at+2];
        if(one && two) {
          a[at+1]--; a[at+2]--; scan(at,groups+1,parts,pair); a[at+1]++; a[at+2]++;
        }
        if(groups+parts<4) for(const gap of [1,2]) if(gap===1?one:two) {
          a[at+gap]--; scan(at,groups,parts+1,pair); a[at+gap]++;
        }
      }
      scan(at+1,groups,parts,pair);
      a[at]++;
    }
    scan(0,open,0,0);
    return best;
  }
  function seen(v) {
    return count(v.me.hand.concat(v.players.flatMap(p=>p.river.concat(
      p.melds.flatMap(m=>m.tiles.filter(x=>x>=0))))));
  }
  function waits(v,hand=v.me.hand) {
    const known=seen(v), out=[];
    for(const t of types) if(known[t]<4) {
      const info=check(v,'self',hand.concat(t));
      if(info) out.push({t,n:4-known[t],ron:!!info.fan.length});
    }
    return out;
  }
  function discard(v) {
    const known=seen(v),a=count(v.me.hand);
    let high=-Infinity,pick;
    for(const t of types) if(a[t]) {
      const rest=v.me.hand.slice(); remove(rest,t);
      const d=distance(rest,v.me.melds.length);
      let score=-100*d;
      if (!d) score+=waits(v,rest).reduce((n,w)=>n+w.n*(w.ron?4:1),0);
      // Preserve pairs and live neighbours. Devalue dangerous discards against exposed hands.
      if(a[t]>=2) score-=3+(eye(t)?1:0);
      if(valueHonor(t,v.wind,v.round)) score-=1.2;
      if(t<27) for(const gap of [-2,-1,1,2]) {
        if(Math.floor(t/9)===Math.floor((t+gap)/9) && a[t+gap])
          score-=Math.abs(gap)===1?2:1;
      }
      score+=0.55*known[t];
      for (const j of seats) if(j!==v.i && !v.players[j].river.includes(t)) {
        const threat=linked(v.players,v.i,j)?6:v.players[j].melds.length*0.45;
        score-=threat*(4-known[t])/3;
      }
      if(score>high) {high=score; pick={cmd:'d'+t,d};}
    }
    return pick;
  }
  function advise(v) {
    const options=legal(v);
    if (options.includes('w')) return 'w';
    if (!v.pick) {
      if(options[0]==='-') return '-';
      const best=discard(v);
      for(const cmd of options) if(/^[ab]/.test(cmd)) {
        const t=Number(cmd.slice(1)),rest=v.me.hand.filter(x=>x!==t);
        if(distance(rest,v.me.melds.length+Number(cmd[0]==='a'))<=best.d) return cmd;
      }
      return best.cmd;
    }
    const {t,from}=v.pick;
    const initial=distance(v.me.hand,v.me.melds.length);
    let best=initial*10,choice='-';
    for(const cmd of options) if(cmd!=='-') {
      const m=meld(cmd,t,from),hand=v.me.hand.concat(t);
      m.tiles.forEach(x=>remove(hand,x));
      const open=v.me.melds.length+1;
      const d=cmd==='k'?distance(hand,open):Math.min(...[...new Set(hand)].map(x=>{
        const r=hand.slice();remove(r,x);return distance(r,open);
      }));
      const strong=m.kind!=='c' && valueHonor(t,v.wind,v.round);
      const risk=v.players[v.i].melds.filter(x=>x.from===from).length===2;
      const score=d*10+(risk?6:0)-(strong?2:0)-(cmd==='k'?1:0);
      if(score<best) {choice=cmd; best=score;}
    }
    return choice;
  }
  // Rebuild from the deal and legal moves, never trust stored hands or balances.
  function save(s) {
    const body=JSON.stringify([1,s.mode,s.limit,s.seed,s.moves]);
    let sum=0;
    for(const c of body) sum=(Math.imul(sum,31)+c.charCodeAt(0))>>>0;
    return sum+'|'+body;
  }
  function load(raw) {
    if(typeof raw!=='string' || raw.length>60000) throw Error('存档错误');
    const [version,mode,limit,seed,moves]=JSON.parse(raw.slice(raw.indexOf('|')+1));
    if(version!==1 || !Array.isArray(moves) || moves.length>8000) throw Error('存档版本错误');
    const s=create(mode,limit,seed);
    for(const cmd of moves) step(s,cmd);
    if(save(s)!==raw) throw Error('存档校验失败');
    return s;
  }
  return {create,step,view,legal,choices,actor,evaluate,distance,waits,advise,seat,linked,
    name,flowers,winds,save,load};
})();
if(typeof module!=='undefined') module.exports=Hainan;
