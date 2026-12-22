'use strict';

// Physical cards use ascending ranks in clubs, diamonds, spades, hearts.
const Hearts = (() => {
  const suit = c => Math.floor(c / 13), rank = c => 2 + c % 13;
  const points = c => c === 36 ? 13 : c >= 39 ? 1 : 0;
  const seats = [0,1,2,3], deck = Array.from({length:52}, (_,i)=>i);
  const zeros = () => [0,0,0,0];
  const order = cards => cards.sort((a,b)=>a-b);
  function check(ok) { if (!ok) throw new Error('无效的牌局操作'); }
  function random(seed) {
    let n = seed;
    return () => {
      n = (n + 0x6D2B79F5) >>> 0;
      let v = Math.imul(n ^ n >>> 15, n | 1);
      v ^= v + Math.imul(v ^ v >>> 7, v | 61);
      return ((v ^ v >>> 14) >>> 0) / 4294967296;
    };
  }
  function start(mode,level,seed) {
    check(['quick','match'].includes(mode) && [0,1,2].includes(level));
    check(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff);
    const g = {mode,level,seed,history:[],total:zeros(),log:[]};
    deal(g);
    return g;
  }
  function deal(g) {
    g.front=[];
    const draw = random(g.seed ^ Math.imul(g.history.length,0x9E3779B9));
    const cards = deck.slice();
    for(let i=51;i>0;i--){
      const j = Math.floor(draw()*(i+1));
      [cards[i],cards[j]] = [cards[j],cards[i]];
    }
    g.hands = seats.map(i=>order(cards.slice(i*13,i*13+13)));
    g.dir = [1,3,2,0][g.history.length%4];
    g.phase = g.dir ? 'pass' : 'play';
    g.turn = g.dir ? null : g.hands.findIndex(h=>h.includes(0));
    g.tricks = [];
    g.table = [];
    g.broken = false;
    g.raw = zeros();
    g.passed = seats.map(()=>[]);
    g.voids = seats.map(()=>[]);
  }
  function legal(hand,table,first,broken) {
    if (!table.length && first) return hand.filter(c=>c===0);
    const allowed = table.length
      ? hand.filter(c=>suit(c)===suit(table[0].card))
      : hand.filter(c=>broken || suit(c)!==3);
    if (allowed.length) return allowed;
    const clean = first ? hand.filter(c=>!points(c)) : [];
    return clean.length ? clean : hand.slice();
  }
  function high(table) {
    return table.reduce((a,b)=>suit(a.card)===suit(b.card) && b.card>a.card ? b : a);
  }
  function score(raw) {
    const moon = raw.indexOf(26);
    return moon===-1 ? raw.slice() : seats.map(i=>i===moon ? 0 : 26);
  }
  function winners(g) {
    return g.phase==='done' ? seats.filter(i=>g.total[i]===Math.min(...g.total)) : [];
  }
  function finish(g) {
    const delta = score(g.raw);
    g.total = g.total.map((x,i)=>x+delta[i]);
    g.history.push({tricks:g.tricks,raw:g.raw,delta,total:g.total,dir:g.dir});
    g.phase = g.mode==='quick' || Math.max(...g.total)>=100 ? 'done' : 'round';
    g.turn = null;
  }
  // A bot gets its own hand, its own outgoing pass and public observations only.
  function view(g,id) {
    const seen = [...g.tricks.flatMap(t=>t.cards),...g.table].map(p=>p.card);
    return {id,hand:g.hands[id].slice(),table:g.table.map(p=>({...p})),seen,
      voids:g.voids.map(v=>v.slice()),raw:g.raw.slice(),total:g.total.slice(),
      dir:g.dir,passed:g.passed[id].slice(),first:!g.tricks.length,broken:g.broken};
  }
  function choose(v,level=2,draw=Math.random,passing=false) {
    const {id,hand,table,seen,voids,raw,total,dir,passed} = v;
    const pick = (card,why)=>({card,why});
    const by = (list,f)=>list.slice().sort((a,b)=>f(b)-f(a))[0];
    const count = (s,cards=hand)=>cards.filter(c=>suit(c)===s).length;
    const danger = c=>rank(c)+(c===36 ? 24 : suit(c)===2 && c>36 && !seen.includes(36) ? 13 : 0);
    if (passing) {
      const pool = hand.slice(), cards = [];
      const noise = new Map(pool.map(c=>[c,draw()]));
      while(cards.length<3) {
        const rate = c=>{
          if(level===0) return noise.get(c);
          const s = suit(c), n = count(s,pool);
          const shorten = s<2 && n<=3-cards.length;
          // Keep a guarded queen when there are several low spades for cover.
          if(level===2 && s===2 && hand.filter(x=>x>=26&&x<36).length>=4)
            return c===36 ? 8 : rank(c)-10;
          return danger(c)+(level===2 && shorten ? 7 : 0)+noise.get(c);
        };
        const c = by(pool,rate);
        cards.push(c);
        pool.splice(pool.indexOf(c),1);
      }
      return {cards:order(cards),why:'优先转走容易吃分的大牌。短花色也可尽早出清，以后缺门就能垫牌。'};
    }
    const moves = legal(hand,table,v.first,v.broken);
    check(moves.length);
    if(moves.length===1) return pick(moves[0],v.first&&!table.length ? '首墩由梅花 2 领出。':'只有这张符合出牌规则。');
    if(level===0 && draw()<0.7) return pick(moves[Math.floor(draw()*moves.length)],'在合规的牌里试试手气。');
    const moon = raw.findIndex((n,i)=>n>=6 && raw.every((r,j)=>j===i || !r));
    const queenOut = seen.includes(36);
    const others = seats.filter(i=>i!==id);
    const unseen = deck.filter(c=>!hand.includes(c)&&!seen.includes(c));
    const forced = c=>!unseen.some(x=>suit(c)===suit(x)&&x>c);
    const pursuing = level===2 && moon===id && hand.filter(forced).length>=Math.min(2,hand.length);
    const target = (id+dir)%4;
    if(!table.length) {
      if(pursuing) return pick(by(moves,c=>Number(forced(c))*30+rank(c)),'目前所有分都在手里，试着用大牌保持领出权，争取全收。');
      function lead(c) {
        if(!level || level===1) return -danger(c);
        const s = suit(c);
        const missing = others.filter(i=>voids[i].includes(s)).length;
        const higher = unseen.filter(x=>suit(x)===s && x>c).length;
        const hunt = s===2 && c<36 && !queenOut && !hand.includes(36) && !hand.some(x=>x>36&&x<39);
        return -danger(c)-missing*5-(higher ? 0 : 14)+(hunt ? 8 : 0)
          +(count(s)===1 && s<2 ? 3 : 0)+(passed.some(x=>suit(x)===s&&x>c)&&!voids[target].includes(s) ? 2 : 0);
      }
      const c = by(moves,lead);
      return pick(c,suit(c)===2 && c<36 && !queenOut ? '用小黑桃试探，逼持有黑桃 Q 的人消耗掩护牌。':'低牌领出有助于让别人接手。留意谁已经缺门。');
    }
    const top = high(table), s = suit(top.card);
    const value = table.reduce((a,p)=>a+points(p.card),0);
    const last = table.length===3, leadId = top.id;
    const defending = level===2 && moon>=0 && moon!==id;
    if(suit(moves[0])!==s) {
      if(level===2 && (pursuing || (defending && moon===leadId))) {
        const safe = moves.filter(c=>!points(c));
        if(safe.length) return pick(by(safe,danger),'有人正在包揽分牌，先垫不带分的牌，保留分牌改变全收结果。');
      }
      const c = by(moves,c=>danger(c)+points(c)*(level===2 && total[leadId]<total[id] ? 6 : 3));
      return pick(c,points(c) ? '你缺这门花色，垫出分牌不会赢下这一墩。':'缺门时可以安全丢掉其他花色的大牌。');
    }
    const under = moves.filter(c=>c<top.card), over = moves.filter(c=>c>top.card);
    if(under.includes(36) && !(defending && moon===leadId) && !pursuing)
      return pick(36,'已有更大的黑桃，正好把黑桃 Q 的 13 分送走。');
    if(over.length && (pursuing || (defending && moon===leadId && value && value<=3)))
      return pick(by(over,c=>rank(c)),pursuing ? '争取拿齐所有分牌，继续领出。':'主动收下少量分，阻止对手全收。');
    if(defending && moon===leadId && under.includes(36) && under.length>1)
      return pick(by(under.filter(c=>c!==36),danger),'对手有机会全收。先保留黑桃 Q，等别人收墩时再垫。');
    const free = moves.filter(c=>!points(c));
    if(free.length && !value && (v.first || last))
      return pick(by(free,danger),last ? '已是末家，这墩没分，可以消耗一张大牌。':'首墩通常没有分，趁机消耗大梅花。');
    if(under.length) return pick(by(under,danger),'跟出压不过当前最大牌的高张，安全卸掉大牌。');
    const c = by(moves,c=>-points(c)*20+(last ? rank(c) : -rank(c)));
    return pick(c,last ? '已经躲不开这一墩，尽量少添分并消耗高张。':'暂时必须压过，留机会给后手接走。');
  }
  function bot(g,id,passing=false) {
    const rng = random((g.seed+g.log.length*101+id*787)>>>0);
    return choose(view(g,id),g.level,rng,passing);
  }
  function act(g,action,passes) {
    const {phase,turn} = g;
    if(phase==='pass') {
      check(Array.isArray(action) && action.length===3 && new Set(action).size===3 && action.every(c=>g.hands[0].includes(c)));
      if(passes)check(seats.every(i=>Array.isArray(passes[i])&&passes[i].length===3&&
        new Set(passes[i]).size===3&&passes[i].every(c=>g.hands[i].includes(c))));
      g.passed = seats.map(i=>passes?passes[i].slice():i ? bot(g,i,true).cards : action.slice());
      g.hands = g.hands.map((h,i)=>order(h.filter(c=>!g.passed[i].includes(c)).concat(g.passed[(i+4-g.dir)%4])));
      g.phase = 'ready';
    } else if(phase==='ready') {
      check(action==='go');
      g.turn = g.hands.findIndex(h=>h.includes(0));
      g.phase = 'play';
    } else if(phase==='play') {
      const h = g.hands[turn];
      check(legal(h,g.table,!g.tricks.length,g.broken).includes(action));
      if(g.table.length) {
        const s = suit(g.table[0].card);
        if(suit(action)!==s && !g.voids[turn].includes(s)) g.voids[turn].push(s);
      }
      h.splice(h.indexOf(action),1);
      (g.front??=[])[turn]=[action];
      g.table.push({id:turn,card:action});
      if(suit(action)===3) g.broken = true;
      g.turn = (turn+1)%4;
      if(g.table.length===4) {
        g.phase='take';
        g.turn=high(g.table).id;
      }
    } else if(phase==='take') {
      check(action==='take');
      const value = g.table.reduce((sum,p)=>sum+points(p.card),0);
      g.tricks.push({cards:g.table,winner:turn,value});
      g.raw[turn] += value;
      g.table = [];
      g.phase='play';
      if(g.tricks.length===13) finish(g);
    } else if(phase==='round') {
      check(action==='next');
      deal(g);
    } else check(false);
    g.log.push(Array.isArray(action) ? action.slice() : action);
    return g;
  }
  function save(g) {
    return {version:1,mode:g.mode,level:g.level,seed:g.seed,log:g.log.slice()};
  }
  // Never trust snapshots of hands, scores, turns or commentary. Rebuild from legal actions.
  function restore(data) {
    check(data?.version===1 && Array.isArray(data.log) && data.log.length<=16*68);
    const g = start(data.mode,data.level,data.seed);
    for(const event of data.log) act(g,event);
    return g;
  }
  return {start,act,save,restore,suit,rank,points,legal,high,score,winners,view,choose,bot};
})();
if(typeof module!=='undefined' && module.exports) module.exports=Hearts;
