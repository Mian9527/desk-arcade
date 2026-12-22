'use strict';
((root, make) => {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.FiftyOne = make();
})(globalThis, () => {
  const presets = {
    plain: { name:'南平常规', text:'52 张 · 五张同花即可敲牌' },
    high: { name:'四二起敲', text:'52 张 · 同花至少 42 点才可敲牌', high:true },
    wild: { name:'双王同花', text:'54 张 · 双王各抵任意花色 10 点，同点无王优先', wild:true, pure:true },
    bomb: { name:'四条明算', text:'52 张 · 四张同点立即得 204 分', bomb:true }
  };
  const suit = c => Math.floor(c / 13);
  const rank = c => c % 13;
  const value = c => c >= 52 ? 10 : rank(c) === 0 ? 11 : Math.min(10,rank(c)+1);
  const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
  const suits = ['♠','♥','♣','♦'];
  const label = c => c >= 52 ? (c===52?'小王':'大王') : suits[suit(c)]+ranks[rank(c)];
  const sum = a => a.reduce((x,y)=>x+y,0);
  const sequence = n => Array.from({length:n},(_,i)=>i);
  const shuffled = (n, random) => {
    const deck=sequence(n);
    for(let i=n-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck;
  };
  const bySuit = (a,b) => suit(a)-suit(b) || value(b)-value(a) || b-a;
  function tally(cards, rule) {
    const natural=cards.filter(c=>c<52);
    const wild=cards.length-natural.length;
    const sets=sequence(4).map(i=>natural.filter(c=>suit(c)===i));
    const best=sets.sort((a,b)=>b.length-a.length || sum(b.map(value))-sum(a.map(value)))[0];
    const count=best.length+wild, pips=sum(best.map(value))+10*wild;
    const points=cards.length===5 && count===5 ? pips : 0;
    const bomb=!!rule.bomb && cards.length===5 && natural.some(c=>natural.filter(k=>rank(k)===rank(c)).length===4);
    return {wild,count,points,bomb,pips,suit:suit(best[0]),clear:bomb?204:points===51?102:0};
  }
  function check(ok) {
    if(!ok) throw new Error('牌局数据异常');
  }
  function deal(options, starter, scores, round, order) {
    const {players:n,goal,mode}=options;
    check([3,4].includes(n) && [0,500,1000].includes(goal) && Object.hasOwn(presets,mode) && typeof mode==='string');
    check(sequence(n).includes(starter) && Number.isSafeInteger(round) && round>=1);
    check(Array.isArray(scores) && scores.length===n && scores.every(x=>Number.isSafeInteger(x) && x>=0 && x<=204*(round-1)));
    check(goal ? Math.max(...scores)<goal || leaders(scores).length>1 : round===1);
    const size=presets[mode].wild?54:52;
    check(Array.isArray(order) && order.length===size && new Set(order).size===size && order.every(c=>Number.isInteger(c)&&c>=0&&c<size));
    const stock=order.slice(), hands=sequence(n).map(()=>[]);
    for(let i=0;i<=n*5;i++) hands[(starter+i)%n].push(stock.pop());
    return {options:{players:n,goal,mode},starter,round,initial:scores.slice(),order:order.slice(),stock,hands,
      table:[],out:[],moves:[],events:[],turn:starter,phase:'discard',streak:0,caller:null,challengers:[],result:null};
  }
  function start(options, random=Math.random) {
    const {players,mode}=options;
    return deal(options,0,sequence(players).fill(0),1,shuffled(presets[mode].wild?54:52,random));
  }
  function next(s, random=Math.random) {
    check(s.result && !s.result.over);
    return deal(s.options,(s.starter+1)%s.options.players,s.result.total,s.round+1,shuffled(s.order.length,random));
  }
  const leaders = scores => sequence(scores.length).filter(i=>scores[i]===Math.max(...scores));
  function score(hands,rule,reason,caller,challengers,initial,goal) {
    const stats=hands.map(h=>tally(h,rule)), raw=stats.map(t=>t.points), earned=raw.slice();
    let winner=null;
    if(reason==='clear') earned[caller]=stats[caller].clear;
    if(reason==='call' && challengers.length) {
      const contest=[caller,...challengers];
      winner=contest.reduce((a,b)=>{
        const diff=raw[b]-raw[a] || (rule.pure ? Number(!!stats[a].wild)-Number(!!stats[b].wild) : 0);
        return diff>=0 ? b : a;
      });
      contest.forEach(i=>earned[i]=0);
      earned[winner]=sum(contest.map(i=>raw[i]));
    }
    const total=earned.map((x,i)=>initial[i]+x), top=leaders(total);
    return {reason,raw,earned,winner,total,top,over:goal===0 || (Math.max(...total)>=goal && top.length===1)};
  }
  // No stock order, other hands, face-down discards or action replay enter the decision policy.
  function view(s) {
    return {hand:s.hands[s.turn].slice(),table:s.table.slice(),rule:presets[s.options.mode],
      left:s.stock.length,forced:s.streak>=2*s.options.players,phase:s.phase,
      rivals:s.challengers.length,seat:s.turn};
  }
  function canCall(v) {
    const t=tally(v.hand,v.rule);
    return v.phase==='play' && t.points>=(v.rule.high?42:1);
  }
  function legal(v,m) {
    if(!m || typeof m!=='object') return false;
    const {type,give,take}=m;
    if(v.phase==='answer') return type==='pass' || type==='top';
    if(v.phase==='discard') return type==='discard' && v.hand.includes(give);
    if(v.phase!=='play') return false;
    if(type==='draw') return v.left>0;
    if(type==='call') return canCall(v);
    if(v.forced) return false;
    if(type==='one') return v.table.length===5 && v.table.includes(take) && v.hand.includes(give);
    return type==='all' && Array.isArray(give) && give.length===v.table.length && give.length>0 &&
      new Set(give).size===give.length && give.every(c=>v.hand.includes(c));
  }
  function preview(v,m) {
    if(m.type==='discard') return v.hand.filter(c=>c!==m.give);
    if(m.type==='one') return v.hand.map(c=>c===m.give?m.take:c);
    if(m.type==='all') return v.hand.filter(c=>!m.give.includes(c)).concat(v.table);
    return v.hand.slice();
  }
  function finish(s,reason) {
    s.phase='end';
    s.result=score(s.hands,presets[s.options.mode],reason,s.caller,s.challengers,s.initial,s.options.goal);
  }
  function move(s,m) {
    const v=view(s);
    if(!legal(v,m)) return false;
    const i=s.turn, type=m.type;
    const event={i,type};
    s.moves.push({type,...(type==='one'?{give:m.give,take:m.take}:type==='all'?{give:m.give.slice()}:type==='discard'?{give:m.give}:{})});
    if(['all','one','discard'].includes(type))(s.front??=[])[i]=[].concat(m.give);
    s.events.push(event);
    if(type==='draw') {
      s.hands[i].push(s.stock.pop());
      s.phase='discard';
      return true;
    }
    if(type==='call' || s.phase==='answer'){
      if(type==='call') {s.caller=i;s.phase='answer';}
      if(type==='top') s.challengers.push(i);
      s.turn=(i+1)%s.options.players;
      if(s.turn===s.caller) finish(s,'call');
      return true;
    }
    s.hands[i]=preview(v,m);
    if(type==='discard') {
      if(s.table.length===5) {s.out.push(...s.table);s.table=[];event.clear=true;}
      s.table.push(m.give);
      event.give=[m.give];
      s.streak=0;
    } else {
      s.streak++;
      event.take=type==='all'?s.table.slice():[m.take];
      event.give=type==='all'?m.give.slice():[m.give];
      s.table=type==='all'?m.give.slice():s.table.map(c=>c===m.take?m.give:c);
    }
    s.phase='play';
    if(tally(s.hands[i],v.rule).clear) {s.caller=i;finish(s,'clear');}
    else if(!s.stock.length) finish(s,'empty');
    else {
      s.turn=(i+1)%s.options.players;
      if(tally(s.hands[s.turn],v.rule).clear) {s.caller=s.turn;finish(s,'clear');}
    }
    return true;
  }
  function subsets(a,n) {
    if(!n) return [[]];
    if(a.length<n) return [];
    return subsets(a.slice(1),n-1).map(x=>[a[0],...x]).concat(subsets(a.slice(1),n));
  }
  function actions(v) {
    if(v.phase==='end') return [];
    if(v.phase==='discard') return v.hand.map(give=>({type:'discard',give}));
    if(v.phase==='answer') return [{type:'pass'},{type:'top'}];
    const choices=[{type:'draw'}];
    if(canCall(v)) choices.push({type:'call'});
    if(!v.forced){
      for(const give of subsets(v.hand,v.table.length)) choices.push({type:'all',give});
      if(v.table.length===5) for(const give of v.hand) for(const take of v.table) choices.push({type:'one',give,take});
    }
    return choices;
  }
  function worth(h,rule) {
    const t=tally(h,rule);
    if(t.clear) return t.clear*10;
    const mixed=sum(h.map(value))-t.pips;
    const triple=rule.bomb && h.some(c=>h.filter(k=>rank(k)===rank(c)).length===3);
    return Math.max(t.count*17+t.pips+mixed*.12+(t.points>=42?8:0),triple?98:0);
  }
  function suggest(v) {
    const t=tally(v.hand,v.rule);
    if(v.phase==='answer') return {type:t.points>=(v.rule.high?46:42)+2*Math.min(v.rivals,2)+(v.rule.pure&&t.wild?1:0)?'top':'pass'};
    if(v.phase==='end') return null;
    const cutoff=[42,38,44,40][v.seat];
    if(canCall(v) && (t.points>=cutoff || v.left<=4)) return {type:'call'};
    let pick=null, best=-Infinity;
    for(const m of actions(v)){
      if(m.type==='call') continue;
      const x=worth(preview(v,m),v.rule)+(m.type==='draw'?0.9:0);
      if(x>best) {pick=m;best=x;}
    }
    return pick;
  }
  // A compact, replayable deal keeps interim sixth cards and pending challenges consistent.
  function encode(s) {
    const {options,starter,round,initial,order,moves}=s;
    return JSON.stringify({version:1,options,starter,round,initial,order,moves});
  }
  function decode(raw) {
    try {
      if(typeof raw!=='string'||raw.length>150000) return null;
      const {version,options,starter,round,initial,order,moves}=JSON.parse(raw);
      check(version===1 && Array.isArray(moves) && moves.length<=600 && starter===(round-1)%options.players);
      const s=deal(options,starter,initial,round,order);
      for(const m of moves) check(move(s,m));
      return s;
    } catch {return null;}
  }
  function records(storage,warn) {
    const key=slot=>'fiftyone.v1.'+slot;
    return {
      read(slot) {
        try {
          const raw=storage().getItem(key(slot));
          if(raw===null) return null;
          const s=decode(raw);
          if(s && (slot==='quick'?s.options.goal===0:s.options.goal>0)) return s;
          warn('corrupt');
        } catch {warn('read');}
        return null;
      },
      write(slot,s) {
        try {storage().setItem(key(slot),encode(s));return true;}
        catch {warn('write');return false;}
      }
    };
  }
  return {presets,suit,rank,value,suits,ranks,label,bySuit,tally,start,next,view,canCall,legal,preview,move,actions,suggest,score,encode,decode,records};
});
