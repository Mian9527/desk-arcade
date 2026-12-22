'use strict';
const Tianma = (() => {
  const tables = {
    jin: {name:'津门老桌', min:2, pure:2, roll:2, detail:'中下滚混 · 7 张混儿。两番起和，捉五龙 3＋4，素胡翻倍。'},
    light: {name:'小和练习', min:1, pure:2, roll:1, detail:'自定组合 · 只翻一种，3 张混儿。一番提溜也能和，捉五龙 3＋4。'},
    gale: {name:'刮大风', min:2, pure:4, roll:3, detail:'上中下滚 · 11 张混儿，翻风则四风共 15 张。素胡 ×4，禁单独混吊，荒牌不计杠。'},
    home: {name:'乘龙家桌', min:2, pure:2, roll:2, detail:'家庭算法 · 7 张混儿，两番起和。捉五限实摸五万，捉五龙 3×4，素胡翻倍。'}
  };
  const range = n => Array.from({length:n},(_,i)=>i);
  const faces = range(34);
  const name = t => t<27 ? '一二三四五六七八九'[t%9]+'万筒条'[Math.floor(t/9)] : '东南西北中发白'[t-27];
  const counts = hand => {
    const c=Array(34).fill(0);
    for(const t of hand) c[t]++;
    return c;
  };
  function wilds(t, rule) {
    const start=t<27?t-t%9:t<31?27:31, n=start<27?9:start===27?4:3;
    const shift=i=>start+(t-start+n+i)%n;
    const size=tables[rule].roll;
    if(size===1) return [t];
    if(size===2) return [t,shift(1)];
    return n===4?[t,shift(1),shift(2),shift(3)]:[t,shift(1),shift(-1)];
  }
  // Take a requested group from the multiset. A matching natural tile can
  // always trade places with a wildcard elsewhere in the unforced remainder.
  function spend(c,w,group) {
    const next=c.slice();
    for(const t of group) {
      if(next[t]) next[t]--;
      else if(--w<0) return null;
    }
    return [next,w];
  }
  function partition(c,w,pair) {
    const t=c.findIndex(x=>x>0);
    if(t<0) {
      if(pair && w<2) return null;
      const rest=w-(pair?2:0);
      if(rest%3) return null;
      return [...(pair?[[27,27]]:[]),...range(rest/3).map(()=>[31,31,31])];
    }
    const opts=[[t,t,t]];
    if(pair) opts.push([t,t]);
    if(t<27) for(let i=t;i>=t-2;i--) {
      if(i>=0 && Math.floor(i/9)===Math.floor(t/9) && i%9<=6) opts.push([i,i+1,i+2]);
    }
    for(const g of opts) {
      const left=spend(c,w,g);
      if(!left) continue;
      const tail=partition(...left,pair && g.length!==2);
      if(tail) return [g,...tail];
    }
    return null;
  }
  const dragons=range(3).map(s=>range(9).map(i=>i+9*s));
  // last is physically separate from the pre-draw hand. Reserve that tile
  // before checking any fan that depends on how it completed a group.
  function score(before,last,open,flip,rule,kong=false) {
    if(before.length!==13-3*open || !faces.includes(last)) return null;
    const wild=wilds(flip,rule), config=tables[rule];
    const c=counts(before);
    let w=0;
    for(const t of wild){w+=c[t]; c[t]=0}
    const all=c.slice(), joker=wild.includes(last);
    if(!joker) all[last]++;
    const total=w+Number(joker);
    const basic=partition(all,total,true);
    if(!basic) return null;
    let best=null;
    function rate(groups,dragon=-1,five=false,hook=0) {
      const long=dragon>=0;
      const ben=long && Math.floor(flip/9)===dragon;
      const base=long && five ? (rule==='home'?12:7) : long?4:five?3:1;
      const factors=[];
      if(long&&five) factors.push(rule==='home'?'捉五龙 (3×4)':'捉五龙 (3＋4)');
      else if(long) factors.push('一条龙 4');
      else if(five) factors.push('捉五 3');
      if(ben) factors.push('本混 ×2');
      if(!total) factors.push('素胡 ×'+config.pure);
      if(hook) factors.push((hook===1?'混吊':'双混吊')+' ×2');
      if(kong) factors.push('杠开 ×2');
      if(!factors.length) factors.push('提溜 1');
      const points=base*(ben?2:1)*(total?1:config.pure)*(hook?2:1)*(kong?2:1);
      let reason=points<config.min?'未够 '+config.min+' 番':'';
      if(rule==='gale' && hook && !long && !five && !kong) reason='本桌不能单和混吊';
      const legal=!reason;
      if(!best || (legal&&!best.legal) || (legal===best.legal && points>best.points)) {
        best={points,factors,groups,legal,reason,dragon,five,hook,ben};
      }
    }
    rate(basic);
    function check(pool,free,fixed,pair,five,hook,overlap=false) {
      if(free<0) return;
      if(fixed.length && !overlap) {
        const rest=partition(pool,free,pair);
        if(!rest) return;
        rate([...fixed,...rest],-1,five,hook);
      }
      if(fixed.filter(g=>g.length===3).length+open+(overlap?2:3)>4) return;
      for(let s=0;s<(overlap?1:3);s++) {
        const need=overlap?[0,1,2,6,7,8]:dragons[s];
        const left=spend(pool,free,need);
        if(!left) continue;
        const rest=partition(...left,pair);
        if(!rest) continue;
        const line=range(need.length/3).map(i=>need.slice(i*3,i*3+3));
        rate([...fixed,...line,...rest],s,five,hook);
      }
    }
    check(all,total,[],true,false,0);
    if(w) check(c,w-1,[[last,last]],false,false,1);
    if(w>=2) check(c,w-2,[[last,last,last]],true,false,2);
    if(last===4 || (joker && rule!=='home')) {
      const left=spend(c,w,[3,5]);
      if(left) {
        check(...left,[[3,4,5]],true,true,0);
        check(...left,[[3,4,5]],true,true,0,true);
      }
      if(w>=2) check(c,w-2,[[3,4,5]],true,true,2);
    }
    return best;
  }

  function shuffle(seed) {
    let x=seed;
    const random=()=> {
      x=(x+0x6d2b79f5)>>>0;
      let y=Math.imul(x^(x>>>15),1|x);
      y^=y+Math.imul(y^(y>>>7),61|y);
      return ((y^(y>>>14))>>>0)/4294967296;
    };
    const pile=range(136).map(i=>i%34);
    for(let i=135;i>0;i--) {
      const j=Math.floor(random()*(i+1));
      [pile[i],pile[j]]=[pile[j],pile[i]];
    }
    return {pile,dice:[1+Math.floor(random()*6),1+Math.floor(random()*6)]};
  }
  function deal(s) {
    const {pile,dice}=shuffle((s.seed+Math.imul(s.history.length,0x9e3779b9))>>>0);
    const seats=range(4).map(()=>({hand:[],melds:[],river:[],barred:false}));
    for(let i=0;i<53;i++) seats[(s.dealer+i)%4].hand.push(pile.shift());
    const reserve=pile.splice(-(2*(dice[0]+dice[1])));
    const flip=reserve.shift();
    Object.assign(s,{seats,dice,flip,wild:wilds(flip,s.rule),wall:pile,reserve,turn:s.dealer,
      phase:'play',from:'deal',last:null,result:null,log:[]});
    return s;
  }
  function start(rule='jin',limit=1,seed=Math.floor(Math.random()*4294967296)) {
    if(!Object.hasOwn(tables,rule)||![1,8].includes(limit)||!Number.isInteger(seed)||seed<0||seed>4294967295) throw Error('开桌参数错误');
    return deal({rule,limit,seed,history:[],dealer:0,totals:[0,0,0,0],moves:[]});
  }
  function outcome(s) {
    if(s.phase!=='play'||s.from==='pong') return null;
    const p=s.seats[s.turn];
    if(p.barred) return null;
    return score(p.hand.slice(0,-1),p.hand.at(-1),p.melds.length,s.flip,s.rule,s.from==='kong');
  }
  const hasTail=s=>s.reserve.length+s.wall.length>0;
  function actions(s) {
    if(s.phase==='over') return s.history.length<s.limit?['next']:[];
    if(s.phase==='take') return ['draw'];
    const p=s.seats[s.turn], c=counts(p.hand);
    const plain=faces.filter(t=>c[t]&&!s.wild.includes(t));
    if(s.phase==='claim') {
      const t=s.last.tile, a=['pass'];
      if(c[t]===3 && hasTail(s)) a.push('open');
      if(plain.some(u=>u!==t)||c[t]===3) a.push('pong');
      return a;
    }
    const a=plain.map(t=>'drop:'+t);
    if(outcome(s)?.legal) a.push('win');
    // A gale hand with four exposed sets can be left with two wilds and
    // no qualifying fan. Only in a forced discard allow the small-xianggong penalty.
    if(!a.length) return [...new Set(p.hand)].map(t=>'drop:'+t);
    if(s.from!=='pong' && hasTail(s)) {
      for(const t of plain) {
        if(c[t]===4) a.push('closed:'+t);
        if(p.melds.some(m=>m.tile===t && m.kind==='pong')) a.push('add:'+t);
      }
    }
    return a;
  }
  const values={open:1,add:1,closed:2,pong:0};
  function settle(s,winner,handScore) {
    const kongs=s.seats.map(p=>p.melds.reduce((sum,m)=>sum+values[m.kind],0));
    const cancel=winner===null && s.rule==='gale';
    const sum=kongs.reduce((a,b)=>a+b,0);
    const side=kongs.map(v=>cancel?0:v*4-sum);
    const points=handScore?.points||0;
    const main=range(4).map(i=>i===winner?points*3:-points||0);
    const delta=main.map((v,i)=>v+side[i]);
    const dealer=s.dealer;
    const stay=winner===dealer || (winner===null && (kongs[dealer]>0 || !sum || cancel));
    s.result={winner,dealer,points,main,kongs,side,delta,cancel,handScore,next:stay?dealer:(dealer+1)%4};
    s.history.push({winner,dealer,points,delta});
    s.totals=s.totals.map((v,i)=>v+delta[i]);
    s.phase='over';
  }
  function take(s,kong) {
    if(!hasTail(s) || (!kong&&!s.wall.length)) return settle(s,null,null);
    const t=kong?(s.reserve.length?s.reserve.pop():s.wall.pop()):s.wall.shift();
    s.seats[s.turn].hand.push(t);
    s.from=kong?'kong':'draw';
    s.phase='play';
  }
  function advance(s) {
    s.turn=(s.last.by+1)%4;
    if(!s.wall.length) return settle(s,null,null);
    s.phase='take';
  }
  function step(s,move) {
    if(!actions(s).includes(move)) throw Error('当前不可执行 '+move);
    s.moves.push(move);
    const [kind,arg]=move.split(':'), i=s.turn, p=s.seats[i];
    const t=arg===undefined?s.last?.tile:Number(arg);
    function remove(n) {
      for(let j=0;j<n;j++) p.hand.splice(p.hand.indexOf(t),1);
    }
    if(kind==='next'){s.dealer=s.result.next; deal(s)}
    else if(kind==='win') settle(s,i,outcome(s));
    else if(kind==='pass') advance(s);
    else if(kind==='draw') take(s,false);
    else {
      s.log.unshift({by:i,kind,tile:t});
      if(s.log.length>6) s.log.pop();
      if(kind==='drop') {
        remove(1);
        if(s.wild.includes(t)) p.barred=true;
        p.river.push(t);p.lastOut=[t];
        s.last={by:i,tile:t};
        advance(s);
        if(s.phase!=='over'&&!s.wild.includes(t)) {
          // Only one opponent can hold two more of the four copies.
          for(let d=1;d<=3;d++) {
            const j=(i+d)%4;
            if(s.seats[j].hand.filter(x=>x===t).length>=2) {
              s.turn=j; s.phase='claim';
              if(actions(s).length===1) advance(s);
              break;
            }
          }
        }
      } else {
        if(kind==='pong'||kind==='open') s.seats[s.last.by].river.pop();
        if(kind==='add') {
          remove(1);
          p.melds.find(m=>m.tile===t).kind='add';
        } else {
          remove(kind==='pong'?2:kind==='open'?3:4);
          p.melds.push({kind,tile:t});
        }
        if(kind==='pong'){s.phase='play'; s.from='pong'}
        else take(s,true);
      }
    }
    return s;
  }
  // The advisor receives no wall, random seed, replay or other concealed hands.
  function view(s) {
    const p=s.seats[s.turn], exposed=[s.flip,...p.hand];
    for(const seat of s.seats) {
      exposed.push(...seat.river);
      for(const m of seat.melds) exposed.push(...Array(m.kind==='pong'?3:4).fill(m.tile));
    }
    return {hand:p.hand.slice(),open:p.melds.length,barred:p.barred,seen:counts(exposed),rule:s.rule,
      flip:s.flip,wild:s.wild.slice(),choices:actions(s),last:s.last?.tile};
  }
  function waits(v,t) {
    if(v.barred || v.wild.includes(t)) return [];
    const hand=v.hand.slice();
    if(t!==undefined) hand.splice(hand.indexOf(t),1);
    const out=[];
    for(const u of faces) {
      if(v.seen[u]===4) continue;
      const win=score(hand,u,v.open,v.flip,v.rule);
      if(win?.legal) out.push({tile:u,left:4-v.seen[u],points:win.points});
    }
    return out;
  }
  function advise(v) {
    const a=v.choices;
    if(a.includes('win')) return 'win';
    if(a.includes('draw')) return 'draw';
    const k=a.find(x=>/^(closed:|add:|open$)/.test(x));
    if(k) return k;
    const c=counts(v.hand);
    function links(t) {
      if(t>=27) return 0;
      let value=0;
      for(const d of [-2,-1,1,2]) {
        const u=t+d;
        if(Math.floor(t/9)===Math.floor(u/9)&&c[u]&&!v.wild.includes(u)) value+=Math.abs(d)===1?3:1.6;
      }
      return value;
    }
    if(a.includes('pass')) {
      if(!a.includes('pong') || waits(v).length) return 'pass';
      const pairs=c.filter(n=>n>=2).length;
      return links(v.last)<4 && (pairs>1 || v.hand.some(t=>v.wild.includes(t)) || v.last>=27)?'pong':'pass';
    }
    let best=-Infinity, move;
    for(const x of a) {
      const t=Number(x.split(':')[1]);
      let cost=(c[t]===3?12:c[t]===2?5:0)+links(t);
      if(t<27) {
        cost+=1+(4-Math.abs(t%9-4))*.22;
        if((t===3||t===5)&&v.seen[4]<4) cost+=1;
        if(c[t]===1&&dragons[Math.floor(t/9)].filter(u=>c[u]).length>=6) cost+=4;
      }
      if(v.seen[t]===4&&c[t]===1) cost-=.8;
      const quality=waits(v,t).reduce((n,r)=>n+r.left*(4+Math.sqrt(r.points)),0);
      const value=(quality?100+quality:0)-cost;
      if(value>best){best=value;move=x}
    }
    return move;
  }
  // Rebuild from validated moves to avoid trusting cached scores or tile arrays.
  function encode(s) {
    return JSON.stringify([1,s.rule,s.limit,s.seed,s.moves]);
  }
  function decode(raw) {
    try {
      if(typeof raw!=='string'||raw.length>60000) return null;
      const data=JSON.parse(raw);
      if(!Array.isArray(data)||data.length!==5) return null;
      const [version,rule,limit,seed,moves]=data;
      if(version!==1||typeof rule!=='string'||!Array.isArray(moves)||moves.length>300*limit) return null;
      const s=start(rule,limit,seed);
      for(const move of moves) step(s,move);
      return s;
    } catch {return null}
  }
  return {tables,name,wilds,score,start,actions,step,view,advise,waits,outcome,encode,decode};
})();
if(typeof module!=='undefined') module.exports=Tianma;
