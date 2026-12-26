'use strict';
// Card ids are in suit order spade, heart, club, diamond. Piles end at the top.
(function (root, make) {
  if (typeof module === 'object') module.exports = make(require('./deals.js'));
  else root.Klondike = make(root.KlondikeDeals);
})(globalThis, function (deals) {
  const tabs = '1234567', bases = 'abcd', sources = tabs + 'w' + bases;
  const suit = c => Math.floor(c / 13);
  const rank = c => c % 13 + 1;
  const top = a => a[a.length - 1];
  const home = c => bases[suit(c)];
  const fits = (c, under) => under === undefined ? rank(c) === 13 :
    rank(c) + 1 === rank(under) && (suit(c) + suit(under)) % 2 === 1;
  const banked = s => [...bases].reduce((n,k) => n + s[k].length, 0);
  const hidden = s => s.down.reduce((a,b) => a+b, 0);
  const won = s => banked(s) === 52;
  function deal(seed, draw) {
    if (!Number.isInteger(seed) || seed < 1 || seed > 4294967295 || ![1,3].includes(draw)) throw Error('牌局编号无效');
    const deck = Array.from({length:52}, (_,i) => i);
    for (let i=51; i>0; --i) {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      const j = (seed >>> 0) % (i+1);
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const s = {draw, down:[0,1,2,3,4,5,6], stock:deck, w:[], a:[], b:[], c:[], d:[], turns:0};
    for (const k of tabs) s[k] = [];
    for (let i=0; i<7; ++i) for (const k of tabs.slice(i)) s[k].push(deck.pop());
    return s;
  }
  // Each move is either a stock tap or a source/destination pair. A descending
  // face-up column has at most one suffix that fits a given destination.
  function transfer(s,from,to,at) {
    if (!sources.includes(from) || !sources.includes(to) || from === to || to === 'w') return null;
    const pile = s[from], last = pile.length-1;
    if (last < 0) return null;
    const first = tabs.includes(from) ? s.down[from-1] : last;
    if (bases.includes(to)) {
      if (to !== home(pile[last]) || s[to].length+1 !== rank(pile[last])) return null;
      at ??= last;
      if (at !== last) return null;
    } else {
      const under = top(s[to]);
      at ??= last - ((under === undefined ? 13 : rank(under)-1) - rank(pile[last]));
      if (!Number.isInteger(at) || at < first || at > last || !fits(pile[at], under)) return null;
    }
    return {from,to,at,card:pile[at],count:last-at+1,code:from+to};
  }
  function move(s, code) {
    if (typeof code !== 'string') return null;
    if (code === '.') {
      if (!s.stock.length && !s.w.length) return null;
      const n = {...s, stock:s.stock.slice(), w:s.w.slice()};
      if (!n.stock.length) { n.stock = n.w.reverse(); n.w = []; n.turns++; }
      else for (let i=0; i<s.draw && n.stock.length; i++) n.w.push(n.stock.pop());
      return n;
    }
    if (code.length !== 2) return null;
    const t = transfer(s,code[0],code[1]);
    if (!t) return null;
    const {from,to,at} = t;
    const n = {...s, [from]:s[from].slice(0,at), [to]:s[to].concat(s[from].slice(at))};
    if (at && tabs.includes(from) && at === s.down[from-1]) {
      n.down = s.down.slice(); n.down[from-1]--;
    }
    return n;
  }
  function safe(s,c) {
    return rank(c) <= 2 || [...bases].every((k,i) =>
      (i+suit(c)) % 2 === 0 || s[k].length >= rank(c)-1);
  }
  function options(s, from, at) {
    const out = [];
    for (const to of bases+tabs) {
      const t = transfer(s,from,to,at);
      if (t) out.push(t);
    }
    return out;
  }
  function key(s) {
    return [s.down,s.stock,s.w,...[...tabs+bases].map(k=>s[k])].join('|');
  }
  function suggest(s) {
    const out = [];
    for (const from of tabs+'w') {
      for (const t of options(s,from)) {
        const reveal = from !== 'w' && t.at === s.down[from-1] && t.at;
        if (tabs.includes(t.to) && !s[t.to].length && !t.at && from !== 'w') continue;
        let merit = bases.includes(t.to) ? safe(s,t.card) ? 120 : 40 : 0;
        if (reveal) merit += 90 + reveal;
        if (from === 'w') merit += 60;
        if (!t.at && from !== 'w') merit += 25;
        if (!merit && t.at > 0 && transferAfterSplit(s,t)) merit = 50;
        out.push({...t,merit});
      }
    }
    return out.sort((a,b)=>b.merit-a.merit);
  }
  function transferAfterSplit(s,t) {
    const c = s[t.from][t.at-1];
    return s[home(c)].length === rank(c)-1;
  }
  // Plan a complete finish without touching the live board. Never auto-play
  // a partial line, even if several obvious moves appear possible.
  function finish(s) {
    const line = [];
    let quiet = 0;
    while (!won(s)) {
      let next;
      for (const k of tabs+'w') {
        const c = top(s[k]);
        if (c !== undefined && rank(c) === s[home(c)].length+1) { next = k+home(c); break; }
      }
      if (next) quiet = 0;
      else if (++quiet <= 2*(s.stock.length+s.w.length)+2) next = '.';
      else return null;
      s = move(s,next);
      if (!s) return null;
      line.push(next);
    }
    return line;
  }
  function daily(date) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error('日期无效');
    const day = Date.parse(date+'T00:00:00Z')/86400000;
    if (!Number.isInteger(day) || day < 0 || new Date(day*86400000).toISOString().slice(0,10)!==date) throw Error('日期无效');
    return {mode:'daily',draw:day%2 ? 3 : 1,id:(Math.floor(day/2)*17+11)%40,date};
  }
  function size(mode,draw) {
    if (![1,3].includes(draw)) return 0;
    if (mode === 'short') return deals[draw].filter(r=>r[1]>=0).length;
    if (['full','daily'].includes(mode)) return deals[draw].length;
    return 0;
  }
  function create({mode,draw,id,date}) {
    if (!Number.isInteger(id) || ![1,3].includes(draw)) throw Error('无效编号');
    if (mode==='daily') {
      const check=daily(date);
      if (id!==check.id || draw!==check.draw) throw Error('每日牌局不匹配');
    }
    const free = mode==='free';
    if (!free && (id<0 || id>=size(mode,draw))) throw Error('无效题目');
    const [seed,start,proof] = free ? [id,0,''] : deals[draw][id];
    let s = deal(seed,draw);
    const line = proof.match(/\.|../g) || [];
    const route = new Map();
    const cut = mode==='short' ? start : 0;
    for (let i=0; i<cut; ++i) s=move(s,line[i]);
    s.turns=0;
    let p=s;
    for (const code of line.slice(cut)) {
      route.set(key(p),code); p=move(p,code);
    }
    if (!free && !won(p)) throw Error('题目校验失败');
    const spec={mode,draw,id};
    if (mode==='daily') spec.date=date;
    return {spec,route,state:s,states:[s],moves:[],undos:0,hints:0,seconds:0};
  }
  function play(g,code) {
    if (won(g.state)) return false;
    const n = move(g.state,code);
    if (!n) return false;
    g.states.push(n); g.moves.push(code); g.state=n;
    return true;
  }
  function undo(g) {
    if (!g.moves.length || won(g.state)) return false;
    g.states.pop(); g.moves.pop(); g.state=top(g.states); g.undos++;
    return true;
  }
  function score(g) {
    const a=g.states[0], b=g.state;
    return Math.max(0, (banked(b)-banked(a))*15 + (hidden(a)-hidden(b))*10 -
      g.moves.length - b.turns*10 - g.hints*5 - g.undos*2);
  }
  // Until a waste card is played the current pass plus one redeal covers
  // every accessible top card, even when drawing three after a removal.
  function wasteTops(s) {
    const cards=new Set(s.w.length?[top(s.w)]:[]);
    for (let i=0; i<2; i++) {
      while (s.stock.length) {
        s=move(s,'.');
        cards.add(top(s.w));
      }
      if (!s.w.length) break;
      s=move(s,'.');
    }
    return cards;
  }
  // A closed set of reversible moves is also a dead end. Explore only while
  // the hidden cards and waste stay unchanged. An exit or search limit means
  // "unknown", never a loss. Permuting whole columns cannot open a new move.
  function stuck(s) {
    if (!hidden(s) && !s.stock.length && !s.w.length) return false;
    const queue=[s],seen=new Set();
    let waste;
    for (const p of queue) {
      const columns=Array.from(tabs,k=>p.down[k-1]+':'+p[k].join(',')).sort();
      const id=Array.from(bases,k=>p[k].length).join(',')+'|'+columns.join('|');
      if (seen.has(id)) continue;
      if (seen.size>=64) return false;
      seen.add(id);
      for (const from of tabs+bases) {
        for (const t of options(p,from)) {
          if (tabs.includes(from) && t.at && t.at===p.down[from-1]) return false;
          const n=move(p,t.code);
          if (won(n)) return false;
          queue.push(n);
        }
      }
      waste??=wasteTops(s);
      for (const c of waste) {
        if (p[home(c)].length+1===rank(c) || [...tabs].some(k=>fits(c,top(p[k])))) return false;
      }
    }
    return true;
  }
  function hint(g) {
    const s=g.state;
    if (won(s)) return null;
    const code=g.route.get(key(s));
    if (code) return {code,proof:true};
    const recent = new Set(g.states.slice(-50).map(key));
    let best = null, merit = -Infinity;
    const check = (n,first,value) => {
      const k=key(n);
      if (g.route.has(k)) value+=500;
      if (recent.has(k)) value-=180;
      if (value>merit) { best=first; merit=value; }
    };
    for (const t of suggest(s)) check(move(s,t.code),t.code,t.merit);
    for (const k of bases) for (const t of options(s,k)) {
      const n=move(s,t.code);
      if (suggest(n).some(x=>x.to===t.to && x.merit>=60)) check(n,t.code,30);
    }
    let p=s;
    for (let i=1;i<=2*(s.stock.length+s.w.length)+2;i++) {
      p=move(p,'.');
      if (!p || key(p)===key(s)) break;
      if (options(p,'w').length || g.route.has(key(p))) { check(p,'.',55-i); break; }
    }
    if (merit<0 && g.moves.length) return {back:true};
    return best ? {code:best} : null;
  }
  function encode(g) {
    const {spec,moves,hints,undos,seconds}=g;
    return JSON.stringify({v:1,spec,log:moves.join(''),hints,undos,seconds});
  }
  function decode(raw) {
    try {
      if (typeof raw!=='string' || raw.length>100000) return null;
      const {v,spec,log,hints,undos,seconds}=JSON.parse(raw);
      if (v!==1 || typeof log!=='string' || log.length>40000 ||
          ![hints,undos,seconds].every(n=>Number.isSafeInteger(n) && n>=0 && n<=1e9)) return null;
      const g=create(spec);
      for (let i=0;i<log.length;) {
        const code=log.slice(i,i+(log[i]==='.'?1:2));
        if (!play(g,code)) return null;
        i+=code.length;
      }
      if (won(g.state)) return null;
      return Object.assign(g,{hints,undos,seconds});
    } catch { return null; }
  }
  return {daily,size,create,play,undo,score,stuck,hint,encode,decode,tabs,bases,sources,suit,rank,top,home,fits,hidden,banked,won,deal,transfer,move,options,key,suggest,finish,safe};
});
