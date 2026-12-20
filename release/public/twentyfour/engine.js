'use strict';

const TwentyFour = (() => {
  const rules = {
    classic: {name:'经典四牌', max:10, base:100, detail:'A～10 · 可用分数、负数和零'},
    court: {name:'人头牌', max:13, base:120, detail:'A～K · J/Q/K 算 11/12/13 · 可用分数'},
    whole: {name:'正整数', max:9, base:130, detail:'A～9 · 每步必须为正整数，除法要整除'},
    ace: {name:'人头作一', max:13, base:110, detail:'A～K · A/J/Q/K 都算 1 · 可用分数'},
    color: {name:'红负黑正', max:13, base:150, detail:'A～K · 红牌取负，黑牌取正 · 可用分数 · 目标 ±24'}
  };
  const modes = {free:'随手一局',race:'人机竞速',table:'四人轮抽',tour:'锦鲤闯关'};
  const chapters = ['浅滩初试','石阶整除','花牌渡口','分数龙门'];
  const levels = [
    [1,2,3,4],[2,3,4,5],[1,4,5,8],[3,3,4,7],[4,4,6,9],[2,5,7,9],
    [2,2,8,8],[3,3,6,9],[1,3,4,9],[2,4,5,9],[2,3,5,7],[4,5,6,7],
    [2,3,11,12],[1,2,11,13],[1,1,9,13],[3,4,7,11],[4,5,9,12],[3,7,11,12],
    [1,5,5,5],[3,3,8,8],[1,3,4,6],[1,4,5,6],[1,6,6,8],[4,4,7,7]
  ];
  const stageRule = i => ['classic','whole','court','classic'][Math.floor(i / 6)];
  const ops = ['+','−','×','÷'];
  const rank = id => id % 13 + 1;
  const suit = id => Math.floor(id / 13);
  const face = id => ['','A','2','3','4','5','6','7','8','9','10','J','Q','K'][rank(id)];
  const red = id => suit(id) % 2 === 1;
  const value = (id,r) => r === 'ace' && rank(id)>10 ? 1 : (r==='color' && red(id) ? -1 : 1) * rank(id);
  const int = (x,max) => Number.isInteger(x) && x>=0 && x<=max;
  function check(b) { if (!b) throw Error('牌局记录无效'); }

  // Four leaves of magnitude <=13. Each operation grows either component
  // to at most twice the product of its children's bounds, below 2^53.
  function rational(n,d=1) {
    if (!d) return null;
    if (d<0) { n=-n; d=-d; }
    let a=Math.abs(n), b=d;
    while (b) [a,b]=[b,a%b];
    return {n:n/a || 0,d:d/a};
  }
  const fmt = x => x.d===1 ? String(x.n) : x.n+'/'+x.d;
  const operand = x => x.n<0 || x.d!==1 ? '('+fmt(x)+')' : fmt(x);
  const target = (x,r) => x.d===1 && (x.n===24 || (r==='color' && x.n===-24));
  function calc(a,op,b,r) {
    let x;
    switch(op) {
      case '+': x=rational(a.n*b.d+b.n*a.d,a.d*b.d); break;
      case '−': x=rational(a.n*b.d-b.n*a.d,a.d*b.d); break;
      case '×': x=rational(a.n*b.n,a.d*b.d); break;
      case '÷': x=rational(a.n*b.d,a.d*b.n); break;
      default: return null;
    }
    return r==='whole' && x && (x.d!==1 || x.n<=0) ? null : x;
  }
  function board(cards,r) {
    check(Object.hasOwn(rules,r) && Array.isArray(cards) && cards.length===4 &&
      new Set(cards).size===4 && cards.every(id=>int(id,51) && rank(id)<=rules[r].max));
    return cards.map((id,i)=>{
      const x=rational(value(id,r));
      return {...x,id,mask:1<<i,expr:operand(x)};
    });
  }
  // A mask tags the exact set of cards in an expression, even with equal values.
  function merge(nodes,move,r) {
    if (!Array.isArray(move) || move.length!==3) return null;
    const [i,op,j]=move, a=nodes.find(t=>t.mask===i), b=nodes.find(t=>t.mask===j);
    if (!a || !b || (i&j)) return null;
    const x=calc(a,op,b,r);
    if (!x) return null;
    const result={...x, mask:i|j, expr:'('+a.expr+op+b.expr+')',
      line:operand(a)+' '+op+' '+operand(b)+' = '+fmt(x)};
    return [...nodes.filter(t=>t!==a && t!==b), result];
  }
  function replay(nodes,moves,r) {
    check(Array.isArray(moves) && moves.length<=3);
    const frames=[nodes];
    for (const move of moves) {
      nodes=merge(nodes,move,r);
      check(nodes);
      frames.push(nodes);
    }
    return frames;
  }
  function* choices(nodes,r) {
    for (let i=0;i<nodes.length;i++) for (let j=0;j<nodes.length;j++) {
      if (i===j) continue;
      for (const op of ops) {
        if (i>j && (op==='+' || op==='×')) continue;
        const move=[nodes[i].mask,op,nodes[j].mask];
        const next=merge(nodes,move,r);
        if (next) yield {move,next};
      }
    }
  }
  function solve(nodes,r) {
    if (r!=='whole' && r!=='color' && nodes.every(x=>x.n>0 && x.d===1)) {
      const simple=solve(nodes,'whole');
      if (simple) return simple;
    }
    const dead=new Set();
    function visit(ns) {
      if (ns.length===1) return target(ns[0],r) ? [] : null;
      const key=ns.map(fmt).sort().join('|');
      if (dead.has(key)) return null;
      for (const {move,next} of choices(ns,r)) {
        const tail=visit(next);
        if (tail) return [move,...tail];
      }
      dead.add(key);
      return null;
    }
    return visit(nodes);
  }
  // Manually entered ranks use suit order spade, heart, club, diamond.
  function fromRanks(numbers) {
    check(Array.isArray(numbers) && numbers.length===4 && numbers.every(n=>int(n-1,12)));
    return numbers.map((n,i)=>n-1+13*i);
  }
  function random(seed) {
    return ()=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed / 4294967296;
    };
  }
  function shuffled(r,rng) {
    const deck=Array.from({length:52},(_,i)=>i).filter(id=>rank(id)<=rules[r].max);
    for (let i=deck.length-1;i>0;i--) {
      const j=Math.floor(rng()*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck;
  }
  function deal(config) {
    const {mode,rule:r,stage,seed,custom}=config;
    check(typeof mode==='string' && Object.hasOwn(modes,mode) && typeof r==='string' &&
      Object.hasOwn(rules,r) && int(seed,0xffffffff) && int(stage,23));
    check(!custom || mode==='free');
    if (mode==='tour') {
      check(r===stageRule(stage));
      return [fromRanks(levels[stage])];
    }
    if (custom) {
      const hand=fromRanks(custom);
      board(hand,r);
      return [hand];
    }
    const rng=random(seed);
    if (mode==='table') {
      const deck=shuffled(r,rng);
      return Array.from({length:deck.length/4},(_,i)=>deck.slice(i*4,i*4+4));
    }
    return Array.from({length:mode==='race'?5:1},()=>shuffled(r,rng).slice(0,4));
  }
  // Opponents receive only the exposed nodes. Simulate thinking time, with
  // harder arithmetic costing extra. Ties in time resolve by seat order.
  function opponent(nodes,r,count,pace) {
    const path=solve(nodes,r);
    if (!count) return {path,clock:0,seat:0};
    const rng=random(321+nodes.reduce((n,t)=>n*53+t.id,0));
    const difficulty=replay(nodes,path||[],r).slice(1).reduce((s,frame)=>
      s+(frame.at(-1).d!==1?6:0)+(frame.at(-1).line.includes('÷')?2:0),0);
    let clock=Infinity,seat;
    for (let i=1;i<=count;i++) {
      const ms=Math.round((16+difficulty+18*rng())*[1.55,1,0.62][pace])*1000;
      if (ms<clock) { clock=ms; seat=i; }
    }
    return {path,clock,seat:path?seat:0};
  }
  function start({mode='free',rule='classic',seed=Date.now()>>>0,stage=0,pace=1,custom=null}={}) {
    check(int(pace,2));
    const config={mode,rule:mode==='tour'?stageRule(stage):rule,seed,stage,pace,custom};
    const hands=deal(config);
    const seats=mode==='table'?4:mode==='race'?2:1;
    const s={config,hands,seats,log:[],scores:Array(seats).fill(0)};
    return prepare(s);
  }
  function prepare(s) {
    s.initial=board(s.hands[s.log.length],s.config.rule);
    s.bot=opponent(s.initial,s.config.rule,s.seats-1,s.config.pace);
    s.turn={moves:[],ms:0,hint:false};
    s.nodes=s.initial;
    return s;
  }
  const finished = s => s.log.length===s.hands.length;
  const won = s => s.nodes.length===1 && target(s.nodes[0],s.config.rule);
  function play(s,move) {
    if (finished(s) || won(s)) return false;
    const next=merge(s.nodes,move,s.config.rule);
    if (!next) return false;
    s.turn.moves.push(move);
    s.nodes=next;
    if (won(s)) settle(s,'solve');
    return true;
  }
  function undo(s,all=false) {
    if (finished(s)) return;
    s.turn.moves.splice(all?0:-1);
    s.nodes=replay(s.initial,s.turn.moves,s.config.rule).at(-1);
  }
  function hint(s) {
    if (finished(s)) return '';
    s.turn.hint=true;
    if (!s.bot.path) return '这四张无解，试试「报无解」。';
    const step=solve(s.nodes,s.config.rule)?.[0];
    if (!step) return '这条路走不通，撤销一步再试。';
    return '试试 '+merge(s.nodes,step,s.config.rule).at(-1).line;
  }
  function tick(s,delta) {
    if (finished(s)) return;
    check(int(delta,Number.MAX_SAFE_INTEGER));
    s.turn.ms=Math.min(s.turn.ms+delta,86400000);
    if (s.bot.clock && s.turn.ms>=s.bot.clock) {
      s.turn.ms=s.bot.clock;
      return settle(s,'time');
    }
  }
  function settle(s,why) {
    const {rule:r,mode}=s.config;
    const {moves,hint,ms}=s.turn;
    const {path,clock,seat}=s.bot;
    check(!finished(s) && ['time','solve','none','pass'].includes(why));
    check(why==='time' ? clock && ms===clock : !clock || ms<clock);
    check(won(s)===(why==='solve'));
    const right=why==='solve' || (why==='none' && !path);
    const lives=mode==='table';
    const winner=lives && !path ? -1 : right ? 0 : s.seats>1 && path ? seat : -1;
    const base=lives ? 1 : rules[r].base;
    const points=winner<0 ? 0 : winner===0 && hint ? Math.floor(base/2) : base;
    const stars=mode==='tour' && right ? 1+Number(!hint)+Number(!hint && ms<=45000) : 0;
    if (winner>=0) s.scores[winner]+=points;
    const entry={why,moves,hint,ms,right,winner,points,stars};
    s.log.push(entry);
    if (!finished(s)) prepare(s);
    return entry;
  }
  function verdict(s) {
    if (!finished(s)) return '';
    if (s.seats===1) return s.log[0].right ? '挑战成功' : '挑战未过';
    const max=Math.max(...s.scores);
    if (s.scores[0]!==max) return '惜败';
    return s.scores.filter(n=>n===max).length>1 ? '并列第一' : '夺得第一';
  }
  function snapshot(s) {
    return {config:s.config,log:s.log,turn:finished(s)?null:s.turn};
  }
  function restore(data) {
    check(data && data.config && Array.isArray(data.log));
    const s=start(data.config);
    check(data.log.length<=s.hands.length);
    function load(t) {
      check(t && int(t.ms,86400000) && typeof t.hint==='boolean');
      s.nodes=replay(s.initial,t.moves,s.config.rule).at(-1);
      s.turn={moves:t.moves,ms:t.ms,hint:t.hint};
    }
    for (const t of data.log) {
      load(t);
      settle(s,t.why);
    }
    if (!finished(s)) {
      load(data.turn);
      check(!won(s) && (!s.bot.clock || s.turn.ms<s.bot.clock));
    }
    return s;
  }
  function profile(raw) {
    const p={rule:'classic',pace:1,sound:true,stars:Array(24).fill(0),games:0,wins:0,save:null};
    if (!raw) return p;
    try {
      const x=JSON.parse(raw);
      check(x.v===1 && typeof x.rule==='string' && Object.hasOwn(rules,x.rule) &&
        int(x.pace,2) && typeof x.sound==='boolean' && int(x.games,1e9) && int(x.wins,x.games) &&
        Array.isArray(x.stars) && x.stars.length===24 && x.stars.every(n=>int(n,3)));
      const save=x.save ? restore(x.save) : null;
      check(!save || !finished(save));
      return {...p,rule:x.rule,pace:x.pace,sound:x.sound,stars:x.stars,games:x.games,wins:x.wins,save};
    } catch { return {...p,broken:true}; }
  }
  function store(storage,p) {
    try {
      storage.setItem('twentyfour.v1',JSON.stringify({...p,v:1,save:p.save?snapshot(p.save):null}));
      return true;
    } catch { return false; }
  }
  return {rules,modes,chapters,levels,stageRule,ops,face,rank,suit,red,value,fmt,calc,board,
    fromRanks,merge,choices,solve,replay,target,start,play,undo,hint,tick,settle,finished,
    verdict,snapshot,restore,profile,store,opponent};
})();
if (typeof module!=='undefined') module.exports=TwentyFour;
