'use strict';
(function (root) {
  const rank = c => c % 13 + 1;
  const suit = c => Math.floor(c / 13);
  const value = c => Math.min(rank(c), 10);
  const sum = cards => cards.reduce((s, c) => s + value(c), 0);
  const points = groups => groups.reduce((n, g) => n + g.n, 0);
  const deck = () => Array.from({length:52}, (_,i) => i);
  const sort = cards => cards.slice().sort((a,b) => rank(a)-rank(b) || a-b);
  const group = (label,n,cards) => ({label,n,cards:cards.slice()});
  const combos = Array.from({length:32}, (_,mask) => [0,1,2,3,4].filter(i => mask & 1<<i))
    .filter(c => c.length >= 2).sort((a,b) => b.length-a.length);
  function runs(cards) {
    const r = cards.map(rank);
    return new Set(r).size === r.length && Math.max(...r)-Math.min(...r) === r.length-1;
  }
  function show(hand, cut, crib=false) {
    const all = hand.concat(cut), groups = [];
    let longest = 0;
    for (const subset of combos) {
      const cards = subset.map(i => all[i]), n = cards.length;
      if (sum(cards) === 15) groups.push(group('十五',2,cards));
      if (n === 2 && rank(cards[0]) === rank(cards[1])) groups.push(group('对子',2,cards));
      if (n >= 3 && n >= longest && runs(cards)) {
        longest = n;
        groups.push(group('顺子',n,cards));
      }
    }
    if (hand.every(c => suit(c) === suit(hand[0]))) {
      if (suit(cut) === suit(hand[0])) groups.push(group('同花',5,all));
      else if (!crib) groups.push(group('同花',4,hand));
    }
    const jack = hand.find(c => rank(c) === 11 && suit(c) === suit(cut));
    if (jack !== undefined) groups.push(group('配将',1,[jack,cut]));
    return groups;
  }
  function pegging(trail) {
    const total = sum(trail), groups = [];
    if (total === 15 || total === 31) groups.push(group(total === 15?'十五':'三十一',2,trail));
    let same = 1;
    while (same < trail.length && rank(trail.at(-same-1)) === rank(trail.at(-1))) same++;
    if (same > 1) groups.push(group(['','','对子','三条','四条'][same],same*(same-1),trail.slice(-same)));
    else for (let i = 0; i <= trail.length-3; i++) {
      if (runs(trail.slice(i))) {
        groups.push(group('顺子',trail.length-i,trail.slice(i)));
        break;
      }
    }
    return groups;
  }
  // Only the six cards held by this seat are known when evaluating a discard.
  function options(six, own, left=121, rival=121) {
    const pool = deck().filter(c => !six.includes(c)), out = [];
    for (let i = 0; i < 5; i++) for (let j = i+1; j < 6; j++) {
      const drop = [six[i],six[j]], keep = six.filter(c => !drop.includes(c));
      let score=0, finishes=0;
      for (const cut of pool) {
        const n = points(show(keep,cut));
        score += n;
        if (n >= left) finishes++;
      }
      const [a,b] = drop, gap = Math.abs(rank(a)-rank(b));
      const potential = 2*(sum(drop)===15 || !gap) + 1.5*drop.filter(c=>rank(c)===5).length +
        (gap===1 ? 0.65 : gap===2 ? 0.3 : 0) + 0.18*(suit(a)===suit(b)) + 0.35*(sum(drop)===5);
      const avg = score/pool.length;
      const rating = avg + (own ? 0.83 : rival<10 ? -0.2 : -0.95)*potential +
        (!own && left<=14 ? 5*finishes/pool.length : 0) + (left<=4 ? keep.filter(c=>value(c)<=4).length*0.45 : 0);
      out.push({drop,avg,rating});
    }
    return out.sort((a,b) => b.rating-a.rating);
  }
  function recommend(s,p) {
    return options(s.six[p],s.dealer===p,s.goal-s.score[p],s.goal-s.score[1-p]);
  }
  function legal(s) {
    return s.phase==='peg' ? s.hands[s.turn].filter(c=>sum(s.trail)+value(c)<=31) : [];
  }
  function choose(s,p,level) {
    const moves = legal(s);
    if (!moves.length) return 'go';
    if (!level) return moves[0];
    const seen = s.six[p].concat(s.cut,s.played);
    const unknown = deck().filter(c => !seen.includes(c));
    function rate(c) {
      const trail = s.trail.concat(c), total = sum(trail);
      const now = points(pegging(trail));
      if (s.score[p]+now>=s.goal) return 100+now;
      if (level===1) return now - (total===5?0.5:0);
      if (s.passed[1-p] || !s.hands[1-p].length) {
        const next = s.hands[p].filter(x=>x!==c && total+value(x)<=31);
        return now + (next.length ? Math.max(...next.map(x=>points(pegging(trail.concat(x))))) : total===31 ? 0 : 1);
      }
      let risk=0;
      for (const x of unknown) {
        if (total+value(x)>31) {risk-=0.35;continue}
        const reply = points(pegging(trail.concat(x)));
        risk += reply + (s.score[1-p]+reply>=s.goal ? 6 : 0);
      }
      return now - risk/unknown.length*(s.score[p]>s.score[1-p]?1.45:0.92) + (total===11?0.22:0) + value(c)*0.006;
    }
    return moves.map(c=>[c,rate(c)]).sort((a,b)=>b[1]-a[1])[0][0];
  }
  function random(s) {
    let x = s.rng;
    x ^= x<<13; x ^= x>>>17; x ^= x<<5;
    s.rng = x>>>0;
    return s.rng/4294967296;
  }
  function deal(s) {
    s.front=[];
    const pack = deck();
    for (let i=51; i>0; i--) {
      const j = Math.floor(random(s)*(i+1));
      [pack[i],pack[j]] = [pack[j],pack[i]];
    }
    s.round++;
    s.dealer = 1-s.dealer;
    s.six = [sort(pack.slice(0,6)),sort(pack.slice(6,12))];
    s.cut = pack[12];
    s.phase='discard';
    s.crib=[]; s.played=[]; s.hands=s.six.map(a=>a.slice()); s.kept=[];
    s.trail=[]; s.owners=[]; s.passed=[false,false];
    s.challenge=-1; s.hit=false; s.pegScore=0; s.count=-1;
    s.log.push({round:s.round, label:'发牌', p:s.dealer, scores:s.score.slice(), cards:[], groups:[], n:0});
  }
  function start(goal,level,seed) {
    if (![31,121].includes(goal) || ![0,1,2].includes(level) || !Number.isInteger(seed) || seed<=0 || seed>4294967295) throw Error('无效的开局');
    const s = {goal,level,seed,rng:seed,score:[0,0],prev:[0,0],round:0,log:[],medals:0,actions:[],practice:false};
    s.dealer = random(s)<0.5 ? 0 : 1;
    deal(s);
    return s;
  }
  function record(s,p,label,cards,groups,extra={}) {
    const n = points(groups);
    if (n) {
      s.prev[p] = s.score[p];
      s.score[p] = Math.min(s.goal,s.score[p]+n);
    }
    const event = {p,label,cards:cards.slice(),groups,n,round:s.round,scores:s.score.slice(),...extra};
    s.log.push(event);
    if (s.goal===121 && p===0 && !s.hit) {
      if (extra.peg) s.pegScore+=n;
      if ([s.pegScore>=3,label==='手牌' && n>=8,label==='手牌' && groups.some(g=>g.label==='顺子')][s.challenge]) {
        s.medals++; s.hit=true; event.medal=s.challenge;
      }
    }
    if (s.score[p]>=s.goal) {s.winner=p;s.phase='done'}
  }
  function count(s) {
    s.count++;
    if (s.count===3) return deal(s);
    s.phase='count';
    const p = s.count===0 ? 1-s.dealer : s.dealer, crib = s.count===2;
    const hand = crib ? s.crib : s.kept[p];
    record(s,p,crib?'底牌':'手牌',hand.concat(s.cut),show(hand,s.cut,crib),{show:true});
  }
  function reset(s) {
    s.trail=[]; s.owners=[]; s.passed=[false,false];
    if (s.played.length===8) return count(s);
    s.turn = s.hands[1-s.last].length ? 1-s.last : s.last;
    s.phase='peg';
  }
  function peg(s,c) {
    const p = s.turn, q=1-p;
    if (c==='go') {
      (s.front??=[])[p]=[];
      s.passed[p]=true;
      record(s,p,'停叫',s.trail,[],{peg:true});
      if (s.passed[q]) {
        s.phase='reset';
        record(s,s.last,'收尾',s.trail,[group('最后一张',1,s.trail.slice(-1))],{peg:true});
      } else s.turn=q;
      return;
    }
    s.last=p; s.hands[p].splice(s.hands[p].indexOf(c),1);
    (s.front??=[])[p]=[c];
    s.trail.push(c); s.owners.push(p); s.played.push(c);
    const groups = pegging(s.trail);
    if (sum(s.trail)===31 || s.played.length===8) {
      s.phase='reset';
      if (sum(s.trail)!==31) groups.push(group('最后一张',1,[c]));
    } else if (!s.passed[q]) s.turn=q;
    record(s,p,'出牌',s.trail,groups,{peg:true});
  }
  // Input history is the entire save format. Replay rebuilds hands, score and log.
  function step(s,action,remote) {
    if (s.phase==='discard') {
      if (!Array.isArray(action) || action.length!==3) return false;
      const [a,b,m]=action;
      if (a===b || ![a,b].every(c=>s.six[0].includes(c)) || !(s.goal===31 ? m===-1 : [0,1,2].includes(m))) return false;
      if(remote&&(!Array.isArray(remote)||remote.length!==2||remote[0]===remote[1]||!remote.every(c=>s.six[1].includes(c))))return false;
      s.challenge=m;
      const cpu = remote||s.level===0 ? s.six[1].slice(0,2) : options(s.six[1],s.dealer===1,s.goal-s.score[1],s.goal-s.score[0]);
      const ai = remote||(s.level===0?cpu:s.level===1?cpu.reduce((best,o)=>o.avg>best.avg?o:best).drop:cpu[0].drop);
      s.crib=[a,b,...ai];
      s.hands=s.six.map(h=>h.filter(c=>!s.crib.includes(c)));
      s.kept=s.hands.map(h=>h.slice());
      s.phase='flip';
      record(s,0,'入底',[a,b],[],{challenge:m});
    } else if (s.phase==='peg' && (s.turn===0||remote===true)) {
      const moves=legal(s);
      if (moves.length ? !moves.includes(action) : action!=='go') return false;
      peg(s,action);
    } else {
      if (action!=='next') return false;
      switch (s.phase) {
        case 'flip':
          s.phase='peg'; s.turn=1-s.dealer;
          record(s,s.dealer,'翻牌',[s.cut],rank(s.cut)===11?[group('明牌 J',2,[s.cut])]:[]);
          break;
        case 'peg': peg(s,choose(s,1,s.level)); break;
        case 'reset': reset(s); break;
        case 'count': count(s); break;
        default: return false;
      }
    }
    s.actions.push(Array.isArray(action)?action.slice():action);
    return true;
  }
  function save(s) {
    return JSON.stringify({v:1,seed:s.seed,goal:s.goal,level:s.level,practice:s.practice,actions:s.actions});
  }
  function restore(raw) {
    if (typeof raw!=='string' || raw.length>20000) return null;
    try {
      const data=JSON.parse(raw);
      if (data.v!==1 || typeof data.practice!=='boolean' || !Array.isArray(data.actions) || data.actions.length>1600) return null;
      const s=start(data.goal,data.level,data.seed);
      s.practice=data.practice;
      for (const action of data.actions) if (!step(s,action)) return null;
      return s;
    } catch {return null}
  }
  function undo(s) {
    if (s.phase==='done') return null;
    const data=JSON.parse(save(s));
    while (data.actions.length) {
      const a=data.actions.pop();
      if (typeof a==='number' || Array.isArray(a)) {
        data.practice=true;
        return restore(JSON.stringify(data));
      }
    }
    return null;
  }
  const api={rank,suit,value,sum,points,show,pegging,legal,recommend,choose,start,step,save,restore,undo};
  if (typeof module==='object' && module.exports) module.exports=api;
  else root.Cribbage=Object.freeze(api);
})(globalThis);
