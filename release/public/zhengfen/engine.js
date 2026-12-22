'use strict';
(() => {
  const ranks = ['3','4','5','6','7','8','9','10','J','Q','K','A','2','小王','大王'];
  const tables = {
    classic: ['传统争分','54 张发完，双王可代牌。末家的墩分和余牌分全归头家。'],
    draw: ['补牌桌 · 自定','54 张，每人 7 张起。收墩者起各补 1 张，牌库见底后排位。末家交墩分和余牌分。'],
    keep: ['留分桌 · 自定','52 张发完，无王。末家保留自己的墩分，仅将手中余分交给头家。']
  };
  const rank = c => c < 52 ? c >> 2 : c - 39;
  const suit = c => c % 4;
  const value = c => rank(c) === 2 ? 5 : [7,10].includes(rank(c)) ? 10 : 0;
  const sum = cards => cards.reduce((n,c) => n + value(c),0);
  const sorted = a => a.slice().sort((x,y) => x-y);
  const ids = n => Array.from({length:n},(_,i) => i);
  const runs = ['','同花顺','连对','连三','连四'];
  const special = ['','杂五十K','同花五十K','四个2'];
  const label = m => m.kind === '特牌' ? special[m.high] :
    m.kind + ' · ' + ranks[m.high] + (runs.includes(m.kind) ? '顶 / '+m.cards.length+'张' : '');

  function beats(a,b) {
    if (!b) return true;
    if (a.kind !== b.kind) return a.kind === '特牌';
    return a.high > b.high || (a.high === b.high && a.cards.length > b.cards.length);
  }

  // Enumerate rank patterns. For runs one natural representative per slot suffices.
  // Re-running with just the selected cards validates any choice of suits or jokers.
  function moves(hand, top=null, exact=false) {
    const h = sorted(hand), wild = h.filter(c => c>=52);
    const bins = ids(13).map(r => h.filter(c => rank(c)===r));
    const found = new Map();
    function add(kind,high,cards) {
      if (exact && cards.length !== h.length) return;
      const m = {kind,high,cards:sorted(cards)};
      if (!beats(m,top)) return;
      const key = kind+'|'+m.cards.join(',');
      if (!found.has(key) || found.get(key).high < high) found.set(key,m);
    }
    for (const a of bins[2]) for (const b of bins[7]) for (const c of bins[10]) {
      add('特牌',suit(a)===suit(b) && suit(a)===suit(c) ? 2 : 1,[a,b,c]);
    }
    if (bins[12].length===4) add('特牌',3,bins[12]);
    if (top?.kind==='特牌') return [...found.values()];
    for (const c of h) add('单张',rank(c),[c]);
    for (const [r,bin] of bins.entries()) {
      const pool=bin.concat(wild);
      for (let i=0;i<pool.length;i++) for (let j=i+1;j<pool.length;j++) {
        const pair=[pool[i],pool[j]];
        add('对子',r,pair);
        for (let k=j+1;k<pool.length;k++) {
          const triple=pair.concat(pool[k]);
          add('三张',r,triple);
          for (let l=k+1;l<pool.length;l++) {
            const quad=triple.concat(pool[l]);
            if (r!==12 || quad.some(c=>c>=52)) add('四张',r,quad);
          }
          if ((top && top.kind!=='三带二') || (exact && h.length!==5)) continue;
          const rest=h.filter(c=>!triple.includes(c));
          for(let p=0;p<rest.length;p++) for(let q=p+1;q<rest.length;q++) {
            const a=rest[p], b=rest[q], x=rank(a), y=rank(b);
            if (b>=52 || x===y || x===0 || (value(a)&&value(b)) || (y===x+1 && suit(a)===suit(b)))
              add('三带二',r,triple.concat(a,b));
          }
        }
      }
    }
    for (let width=1;width<=4;width++) {
      if (top && top.kind!==runs[width]) continue;
      const min = width===1 ? 5 : 3;
      for (const color of width===1 ? ids(4) : [-1]) {
        for(let lo=0;lo<=13-min;lo++) {
          const seq=[];
          let missing=0;
          for(let hi=lo;hi<=12;hi++) {
            const part=bins[hi].filter(c=>color<0 || suit(c)===color).slice(0,width);
            missing+=width-part.length;
            if(missing>wild.length) break;
            seq.push(...part);
            if(hi-lo+1>=min) add(runs[width],hi,seq.concat(wild.slice(0,missing)));
          }
        }
      }
    }
    return [...found.values()];
  }

  function resolve(hand,cards,top) {
    if(!Array.isArray(cards) || !cards.length || new Set(cards).size!==cards.length ||
       !cards.every(c=>hand.includes(c))) return null;
    // An ambiguous wild selection follows the requested type first.
    return moves(cards,top,true).sort((a,b) => Number(b.kind==='特牌')-Number(a.kind==='特牌') ||
      Number(runs.includes(b.kind))-Number(runs.includes(a.kind)) || b.high-a.high)[0] || null;
  }

  function newGame({count=3,table='classic',target=0,seed=Math.floor(Math.random()*4294967296)}={}) {
    if(![3,4,5,6].includes(count) || !Object.hasOwn(tables,table) || typeof table!=='string' ||
       ![0,500,1000].includes(target) || seed!==(seed>>>0)) throw Error('开桌参数无效');
    const s={count,table,target,seed,history:[],totals:ids(count).fill(0),round:0};
    deal(s,0);
    return s;
  }
  function deal(s,leader) {
    s.front=[];
    let x=(s.seed + Math.imul(s.round+1,0x9e3779b9))>>>0;
    function random(n) {
      x=(Math.imul(x,1664525)+1013904223)>>>0;
      return Math.floor(x/4294967296*n);
    }
    const stock=ids(s.table==='keep'?52:54);
    for(let i=stock.length-1;i>0;i--) {
      const j=random(i+1);
      [stock[i],stock[j]]=[stock[j],stock[i]];
    }
    const start=s.round ? leader : random(s.count);
    const hands=ids(s.count).map(()=>[]);
    const size=s.table==='draw'?7*s.count:stock.length;
    for(let i=0;i<size;i++) hands[(start+i)%s.count].push(stock.pop());
    const heart=hands.findIndex(h=>h.includes(1));
    const turn=s.round ? leader : heart<0 ? start : heart;
    Object.assign(s,{stock,hands,turn,round:s.round+1,phase:'play',pot:[],top:null,owner:null,
      passed:[],order:[],taken:ids(s.count).map(()=>[]),trick:1,last:null,log:[],result:null});
  }
  function nextRound(s) {
    if(s.phase!=='between') return false;
    s.history.push(null);
    deal(s,s.order[0]);
    return true;
  }
  function finish(s) {
    for(const i of ids(s.count)) if (!s.order.includes(i)) s.order.push(i);
    const last=s.order.at(-1), first=s.order[0], raw=s.taken.map(sum);
    const left=sum(s.hands[last]), transfer=s.table==='keep'?0:raw[last];
    const score=raw.slice();
    score[first]+=left+transfer;
    score[last]-=transfer;
    s.totals=s.totals.map((n,i)=>n+score[i]);
    const high=Math.max(...s.totals);
    s.result={raw,left,transfer,score,winners:ids(s.count).filter(i=>s.totals[i]===high)};
    s.phase=high>=s.target?'over':'between';
  }
  function collect(s) {
    const w=s.owner;
    s.taken[w].push(...s.pot);
    const draw=[];
    for(let j=0;j<s.count && s.stock.length;j++) {
      const i=(w+j)%s.count;
      s.hands[i].push(s.stock.pop());
      draw.push(i);
    }
    // Empty hands that drew back into play have not finished.
    s.order=s.order.filter(i=>!s.hands[i].length);
    s.last={who:w,points:sum(s.pot),cards:s.pot,draw,trick:s.trick++};
    s.log.push(s.last);
    s.pot=[]; s.top=null; s.owner=null; s.passed=[];
    if (!s.stock.length && s.order.length>=s.count-1) return finish(s);
    for(let j=0;j<s.count;j++) {
      const i=(w+j)%s.count;
      if(s.hands[i].length) { s.turn=i; return; }
    }
    throw Error('无人可领出');
  }
  function play(s,cards) {
    if(s.phase!=='play' || !Array.isArray(cards)) return false;
    const who=s.turn, h=s.hands[who];
    if(cards.length) {
      const m=resolve(h,cards,s.top);
      if(!m) return false;
      s.hands[who]=h.filter(c=>!cards.includes(c));
      if(!s.hands[who].length) s.order.push(who);
      s.top=m; s.owner=who; s.passed=[];
      s.pot.push(...m.cards);
    } else {
      if(!s.top) return false;
      s.passed.push(who);
    }
    s.log.push({who,cards:cards.slice(),move:cards.length?s.top:null,trick:s.trick});
    (s.front??=[])[who]=cards.slice();
    s.history.push(cards.slice());
    for(let j=1;j<s.count;j++) {
      const i=(who+j)%s.count;
      if(i!==s.owner && s.hands[i].length && !s.passed.includes(i)) {
        s.turn=i; return true;
      }
    }
    collect(s);
    return true;
  }

  // No deck, seed, private logs, or other hands cross the decision boundary.
  function view(s) {
    return {hand:s.hands[s.turn].slice(),top:s.top,points:sum(s.pot),
      others:s.hands.filter((h,i)=>i!==s.turn && h.length).map(h=>h.length),
      stock:s.stock.length, seat:s.turn};
  }
  function choices(v) {
    const list=moves(v.hand,v.top);
    const close=!v.stock && Math.min(...v.others)<=2;
    // Different seats spend high cards at different point thresholds.
    const pressure=Math.min(1,v.points/[20,15,25][v.seat%3] + (close ? .7 : 0));
    const counts=ids(15).map(r=>v.hand.filter(c=>rank(c)===r).length);
    const protectedCards=new Set();
    for(const m of list) {
      if(m.kind==='同花顺' || m.kind==='特牌' && m.high>=2)
        for(const c of m.cards) protectedCards.add(c);
    }
    function utility(m) {
      const n=m.cards.length;
      if(!v.stock && n===v.hand.length) return 1000;
      if(m.kind==='特牌') return 8 + v.points*.55 + (close?8:0) - m.high*.25;
      const wild=m.cards.filter(c=>c>=52).length;
      const used=Array(15).fill(0);
      for(const c of m.cards) used[rank(c)]++;
      const split=m.cards.filter(c=>counts[rank(c)]>used[rank(c)]).length;
      const broken=n<=4 ? m.cards.filter(c=>protectedCards.has(c)).length : 0;
      const exposed=sum(m.cards);
      return 4*n + (v.top ? (pressure*1.65-.7) : -.48)*m.high -
        wild*(6-5*pressure) - split*1.8 - broken*2 - exposed*.19 +
        (m.kind==='同花顺'?3:0) + (close && !v.top && n>1?5:0);
    }
    // Keep the best suit choice per pattern first. Cycle across types before
    // showing alternative ranks so long lists of kickers do not bury singles.
    const seen=new Set(), types=new Set(), first=[], rest=[];
    for(const {m} of list.map(m=>({m,u:utility(m)})).sort((a,b)=>b.u-a.u)) {
      const key=[m.kind,m.high,m.cards.length,sum(m.cards)].join('/');
      if(seen.has(key)) continue;
      seen.add(key);
      (types.has(m.kind)?rest:first).push(m);
      types.add(m.kind);
    }
    return first.concat(rest);
  }
  function decide(v) {
    const best=choices(v)[0];
    if(!best) return [];
    const tight=!v.stock && (v.hand.length<=4 || Math.min(...v.others)<=3);
    if(v.top && !tight && !v.points && best.kind!=='特牌' &&
      (best.cards.some(c=>c>=52) || (sum(best.cards) && best.high<10))) return [];
    return best.cards;
  }

  // Replay only validated actions. No mutable scores or UI markup are loaded.
  function save(s) {
    const {count,table,target,seed,history}=s;
    return JSON.stringify({version:1,count,table,target,seed,history});
  }
  function restore(raw) {
    try {
      if(typeof raw!=='string' || raw.length>300000) return null;
      const data=JSON.parse(raw);
      if(data.version!==1 || !Array.isArray(data.history) || data.history.length>22000) return null;
      const s=newGame(data);
      if(save(s)!==JSON.stringify({...data,history:[]})) return null;
      for(const a of data.history) {
        if(!(a===null?nextRound(s):play(s,a))) return null;
      }
      return s;
    } catch { return null; }
  }
  const api={tables,ranks,rank,suit,value,sum,label,beats,moves,resolve,newGame,nextRound,play,view,choices,decide,save,restore};
  if(typeof module!=='undefined') module.exports=api;
  else window.Zhengfen=api;
})();
