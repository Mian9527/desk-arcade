'use strict';
(function (root) {
  const rules = {
    tw: {name:'台湾十胡', palace:2, three:3, four:5, min:10},
    km: {name:'金门单胡', palace:1, three:1, four:2, min:1}
  };
  const range = n => Array.from({length:n}, (_,i)=>i);
  const types = range(28);
  const rank = c => c%7, suit = c => Math.floor(c/7);
  const general = c => rank(c)===0;
  const color = c => '红黄绿白'[suit(c)];
  const face = c => (c<14?'帅仕相车马炮兵':'将士象车马包卒')[rank(c)];
  const name = c => color(c)+face(c);
  const total = groups => groups.reduce((v,g)=>v+g.hu,0);
  const count = cards => {
    const a = Array(28).fill(0);
    for (const c of cards) a[c]++;
    return a;
  };
  function remove(hand,cards) {
    const a = hand.slice();
    for (const c of cards) {
      const i = a.indexOf(c);
      if (i<0) return null;
      a.splice(i,1);
    }
    return a;
  }
  function shuffle(random) {
    const deck = range(112).map(i=>i%28);
    for (let i=111;i>0;i--) {
      const j = Math.floor(random()*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck;
  }
  // All groups stay in one of nine independent sets: two trios per suit, plus soldiers.
  const blocks = range(8).map(i=>[0,1,2].map(j=>7*(i>>1)+3*(i%2)+j));
  const soldiers = [6,13,20,27];
  blocks.push(soldiers);
  function catalog(mode,open) {
    const table = types.map(()=>[]), rule=rules[mode];
    function add(kind,label,cards,hu) {
      const group={kind,label,cards,hu,open};
      for (const c of new Set(cards)) table[c].push(group);
    }
    for (const c of types) {
      const royal = general(c) && mode==='tw';
      if (general(c)) add('take','将帅',[c],1);
      else add('pair','对子',[c,c],0);
      add('peng',open?'明碰':'暗刻',[c,c,c],royal?3:open?1:3);
      add('gang',open?'明杠':'暗杠',[c,c,c,c],royal?(open?8:6):(open?6:8));
    }
    for (const b of blocks.slice(0,8))
      add('eat',general(b[0])?'将士象':'车马炮',b,general(b[0])?rule.palace:1);
    add('eat','四色兵',soldiers,rule.four);
    for (const x of soldiers) add('eat','三色兵',soldiers.filter(c=>c!==x),rule.three);
    return table;
  }
  const tables = {tw:[catalog('tw',false),catalog('tw',true)],km:[catalog('km',false),catalog('km',true)]};
  const memo = new Map();
  // Evaluate every disjoint partition. Prefer fewer strays, then the most hu.
  function solve(block,counts,mode) {
    let key = (mode==='tw'?30:0)+block[0], first;
    for (const c of block) {
      key=key*5+counts[c];
      if (counts[c] && first===undefined) first=c;
    }
    if (first===undefined) return {loose:[],groups:[],hu:0};
    const id=block.length*100000+key;
    if (memo.has(id)) return memo.get(id);
    let best;
    for (const group of [...tables[mode][0][first],null]) {
      const used=group?group.cards:[first];
      for (const c of used) counts[c]--;
      if (used.every(c=>counts[c]>=0)) {
        const rest=solve(block,counts,mode);
        const loose=group?rest.loose:[first,...rest.loose];
        const hu=rest.hu+(group?.hu||0);
        if (!best || loose.length<best.loose.length || (loose.length===best.loose.length && hu>best.hu))
          best={loose,hu,groups:group?[group,...rest.groups]:rest.groups};
      }
      for (const c of used) counts[c]++;
    }
    memo.set(id,best);
    return best;
  }
  function analyze(hand,mode='tw',melds=[]) {
    const counts=count(hand), groups=[], loose=[];
    for (const block of blocks) {
      const part=solve(block,counts,mode);
      groups.push(...part.groups);
      loose.push(...part.loose);
    }
    return {groups,loose,hu:total(groups)+total(melds)};
  }
  function qualifies(hu,mode) {
    return hu>=rules[mode].min && (mode!=='km'||hu%2===1);
  }
  function winning(hand,mode,melds=[],incoming=null) {
    let best=null;
    const candidates=incoming===null?[null]:tables[mode][1][incoming];
    for (const g of candidates) {
      const left=g?remove(hand,remove(g.cards,[incoming])):hand;
      if (!left) continue;
      const a=analyze(left,mode,melds);
      const hu=a.hu+(g?.hu||0);
      if (!a.loose.length && qualifies(hu,mode) && (!best || best.hu<hu))
        best={hu,groups:[...melds,...a.groups,...(g?[g]:[])]};
    }
    return best;
  }
  const next = (s,i) => (i+1)%s.players.length;
  function deal(mode,n,limit,history,dealer,deck,records) {
    if (!['tw','km'].includes(mode)||![2,3,4].includes(n)||(mode==='km'&&n!==4)||
        ![1,8].includes(limit)||!Array.isArray(deck)||deck.length!==112||
        !deck.every(c=>Number.isInteger(c)&&c>=0&&c<28)||count(deck).some(v=>v!==4))
      throw Error('牌局数据无效');
    const stock=deck.slice();
    const players=range(n).map(()=>({hand:stock.splice(0,20),melds:[],river:[]}));
    players[dealer].hand.push(stock.pop());
    return {mode,limit,dealer,players,history,stock,phase:'discard',seat:dealer,offer:null,passed:[],
      result:null,log:[],records:[...records,{deck:deck.slice(),actions:[]}]};
  }
  function start(mode='tw',n=4,limit=1,random=Math.random) {
    return deal(mode,n,limit,[],0,shuffle(random),[]);
  }
  function advance(s,random=Math.random) {
    if (!s.result||s.history.length>=s.limit) throw Error('不能续局');
    return deal(s.mode,s.players.length,s.limit,s.history.slice(),next(s,s.dealer),shuffle(random),s.records);
  }
  const labels=['你','阿棠','海生','小满'];
  const verbs={take:'收将',pair:'吃对',eat:'吃',gang:'杠',peng:'碰',pass:'过',win:'胡',discard:'打出',draw:'翻牌',sink:'入河'};
  function action(kind,extra={}) {return {kind,id:kind,...extra}}
  function responses(s,i) {
    const {card,from,draw}=s.offer, p=s.players[i];
    if (!draw&&from===i) return [];
    const win=winning(p.hand,s.mode,p.melds,card);
    if (win) return [action('win',{win,priority:4})];
    const must=draw&&from===i&&general(card);
    const canEat=from===i||next(s,from)===i;
    const out=[];
    for (const g of tables[s.mode][1][card]) {
      const priority=g.kind==='gang'?3:g.kind==='peng'?2:1;
      if (priority===1&&!canEat || (draw&&general(card)&&i!==from)) continue;
      const cost=remove(g.cards,[card]), rest=remove(p.hand,cost);
      if (!rest || !rest.some(c=>!general(c))) continue;
      if (g.kind==='pair'&&s.mode==='tw'&&analyze(rest,s.mode,p.melds).hu<10) continue;
      out.push(action(g.kind,{id:g.kind+g.cards.join('.'),group:g,cost,priority,must}));
    }
    return out;
  }
  // One priority tier at a time. Passing a pung does not waive a later chow.
  function turn(s) {
    const seat=s.seat;
    if (s.result) return null;
    if (s.phase==='draw') return {seat:-1,moves:[action('draw')]};
    if (s.phase==='discard') {
      const p=s.players[seat];
      const win=s.records.at(-1).actions.length===0&&winning(p.hand,s.mode,p.melds);
      if (win) return {seat,moves:[action('win',{win})]};
      return {seat,moves:[...new Set(p.hand)].filter(c=>!general(c)).sort((a,b)=>a-b)
        .map(card=>action('discard',{card,id:'d'+card}))};
    }
    let best=null, hi=0;
    const {from,draw}=s.offer;
    let i=draw?from:next(s,from);
    for (let k=0;k<s.players.length;k++,i=next(s,i)) {
      const opts=responses(s,i).filter(m=>!s.passed.includes(i*10+m.priority));
      const level=Math.max(0,...opts.map(m=>m.priority));
      if (level<=hi) continue;
      hi=level;
      const moves=opts.filter(m=>m.priority===hi);
      if (hi!==4&&!moves[0].must&&!(hi===3&&s.mode==='tw')) moves.push(action('pass',{level}));
      best={seat:i,moves};
      if (hi===4) break;
    }
    return best||{seat:-1,moves:[action('sink')]};
  }
  function finish(s,winner,win) {
    const hu=win?.hu||0;
    const unit=winner<0?0:s.mode==='km'?hu+3:hu-9;
    const delta=s.players.map((_,i)=>unit===0?0:i===winner?unit*(s.players.length-1):-unit);
    const method=winner<0?'流局':!s.offer?'起手胡':s.offer.from===winner?'自摸':s.offer.draw?'接翻':'接打';
    s.result={winner,hu,unit,delta,method,groups:win?.groups||[]};
    s.history.push({winner,hu,delta,method});
    s.phase='end';
  }
  const scores=s=>s.players.map((_,i)=>s.history.reduce((v,h)=>v+h.delta[i],0));
  function play(s,id) {
    const t=turn(s), m=t?.moves.find(m=>m.id===id);
    if (!m) throw Error('当前不能这样出牌');
    const i=t.seat,p=s.players[i],o=s.offer;
    s.records.at(-1).actions.push(id);
    function record(who,msg) {s.log.unshift(labels[who]+msg); s.log.length=Math.min(12,s.log.length)}
    switch(m.kind) {
      case 'win': finish(s,i,m.win); break;
      case 'pass': s.passed.push(i*10+m.level); break;
      case 'discard':
        p.hand=remove(p.hand,[m.card]);
        s.offer={card:m.card,from:i,draw:false};
        s.phase='offer'; s.passed=[];
        record(i,'打出'+name(m.card));
        break;
      case 'draw': {
        const card=s.stock.pop();
        s.offer={card,from:s.seat,draw:true}; s.phase='offer'; s.passed=[];
        record(s.seat,'翻出'+name(card));
        break;
      }
      case 'sink':
        s.players[o.from].river.push(o.card); s.offer=null;
        s.seat=next(s,o.from); s.phase='draw';
        if (!s.stock.length) finish(s,-1,null);
        break;
      default:
        p.hand=remove(p.hand,m.cost);
        p.melds.push(m.group);
        s.seat=i; s.offer=null; s.phase='discard';
        record(i,verbs[m.kind]+' · '+m.group.cards.map(name).join(''));
    }
    return s;
  }

  // Adviser and computer players receive the same limited view.
  function view(s,i) {
    const p=s.players[i];
    return {mode:s.mode,hand:p.hand.slice(),melds:p.melds.slice(),
      seen:count([...p.hand,...s.players.flatMap(q=>[...q.river,...q.melds.flatMap(g=>g.cards)]),
        ...(s.offer?[s.offer.card]:[])])};
  }
  function waits(v) {
    return types.filter(c=>v.seen[c]<4 && winning(v.hand,v.mode,v.melds,c));
  }
  function evaluate(v,hand,melds) {
    const a=analyze(hand,v.mode,melds), extra=a.hu-rules[v.mode].min;
    const counts=count(hand);
    let value=-10*a.loose.length+Math.min(0,extra)*3.2+Math.max(0,extra)*0.42;
    for (const c of a.loose) {
      value+=0.24*(4-v.seen[c]);
      for (const g of tables[v.mode][1][c]) {
        if (g.kind!=='eat') continue;
        const needed=g.cards.filter(x=>x!==c&&!counts[x]);
        if (needed.length===1) value+=0.55*(4-v.seen[needed[0]]);
      }
    }
    if (a.loose.length<=1&&extra>=-2) {
      const outs=waits({...v,hand,melds});
      if (outs.length) value+=14+outs.reduce((n,c)=>n+4-v.seen[c],0)*0.7;
    }
    return value;
  }
  function recommend(v,moves) {
    if (moves.length===1) return moves[0];
    let best, score=-Infinity;
    for (const m of moves) {
      let value;
      if (m.kind==='pass') value=evaluate(v,v.hand,v.melds);
      else if (m.kind==='discard') value=evaluate(v,remove(v.hand,[m.card]),v.melds);
      else {
        const rest=remove(v.hand,m.cost);
        value=Math.max(...[...new Set(rest)].filter(c=>!general(c))
          .map(c=>evaluate(v,remove(rest,[c]),[...v.melds,m.group])))+0.1;
      }
      if (value>score) {best=m; score=value}
    }
    return best;
  }
  // A save is a transcript, never a deserialized live state or a trusted score.
  function encode(s) {
    return JSON.stringify({version:1,mode:s.mode,n:s.players.length,limit:s.limit,records:s.records});
  }
  function restore(raw) {
    if (typeof raw!=='string'||raw.length>60000) return null;
    try {
      const {version,mode,n,limit,records}=JSON.parse(raw);
      if (version!==1||!Array.isArray(records)||!records.length||records.length>limit) return null;
      let state;
      for (const r of records) {
        if ((state&&!state.result)||!Array.isArray(r.actions)||r.actions.length>600) return null;
        state=deal(mode,n,limit,state?.history||[],state?next(state,state.dealer):0,r.deck,state?.records||[]);
        for (const id of r.actions) play(state,id);
      }
      return state;
    } catch {return null}
  }
  const api={rules,rank,suit,color,face,name,general,analyze,winning,qualifies,total,labels,verbs,
    start,advance,scores,turn,play,view,waits,recommend,encode,restore,responses};
  if (typeof module!=='undefined'&&module.exports) module.exports=api;
  else root.Sihuse=api;
})(globalThis);
