'use strict';
(function(root,E) {
  const {range,face,rank,suit,lane,value,points,total,patterns,groups,leading,need,shape}=E;
  // Decisions receive a seat projection. The seed, action log, kitty and other hands stay outside.
  function view(g) {
    const {turn,phase,n,rule,base,seq,count,slots,dealer,bid,trump,level,calls,team,trick,history,bank,target}=g;
    const hands=[];
    hands[turn]=g.hands[turn].slice();
    return {turn,phase,n,rule,base,seq,count,slots,dealer,bid,trump,level,calls,team,trick,history,bank,target,hands,
      bottom:turn===dealer?g.bottom.slice():[]};
  }
  function strength(g,s) {
    const level=g.rule.red?0:g.base.levels[g.turn];
    return g.hands[g.turn].reduce((sum,c)=>sum+(suit(c)===4 || (g.rule.red && face(c)===16)?2.6:
      rank(c)===level?2:suit(c)===s?1+rank(c)/20:rank(c)===12?0.6:0),0);
  }
  function strategy(g) {
    const hand=g.hands[g.turn], lanes=range(4).sort((a,b)=>strength(g,b)-strength(g,a));
    switch(g.phase) {
      case 'bid': {
        const opts=E.choices(g);
        if (g.rule.auction) {
          const cap=Math.min(160,120+Math.floor((strength(g,lanes[0])-hand.length*0.64)/1.5)*5);
          return opts[0]<=cap?opts[0]:0;
        }
        opts.sort((a,b)=>strength(g,b%10)-strength(g,a%10)+3*(Math.floor(b/10)-Math.floor(a/10)));
        return opts.length && (strength(g,opts[0]%10)>hand.length*0.4 || g.passes>=g.n-1 || !g.bid)?opts[0]:0;
      }
      case 'trump': return lanes[0];
      case 'bury': {
        // Keep entries and pairs, try to void a short side suit and protect bottom points.
        const weight=c=>Number(lane(g,c)===4)*35+total([c])*2.1+value(g,c)+
          hand.filter(x=>lane(g,x)===lane(g,c)).length*1.5+hand.filter(x=>face(x)===face(c)).length*6;
        return hand.slice().sort((a,b)=>weight(a)-weight(b)).slice(0,g.count);
      }
      case 'call': {
        const other=range(52).filter(f=>E.callable(g,f));
        const mine=hand.concat(g.bottom).map(face);
        const appeal=f=>value(g,f)*4-mine.filter(x=>x===f).length*12+Math.min(2,hand.filter(c=>lane(g,c)===suit(f)).length);
        other.sort((a,b)=>appeal(b)-appeal(a));
        const first=other[0],second=other.find(f=>suit(f)!==suit(first));
        return [first,second].slice(0,g.slots).map(f=>({f,k:1}));
      }
      case 'play': return choose(g,moves(g));
      default:throw Error('本局已结束');
    }
  }
  function moves(g) {
    const hand=g.hands[g.turn],req=need(g);
    if (!req) {
      const out=patterns(g,hand,1,1);
      for(let w=2;w<=g.rule.packs;w++) for(let len=1;len*w<=hand.length;len++) {
        const runs=patterns(g,hand,w,len);
        if (!runs.length) break;
        out.push(...runs);
      }
      return out;
    }
    if (req.full) return patterns(g,req.same,req.width,req.len);
    const out=[];
    if (!req.same.length) out.push(...patterns(g,hand.filter(c=>lane(g,c)===4),req.width,req.len));
    // When exact following fails, allocate the required sets before filling free slots.
    for (const bias of [3,-3,0]) {
      const weight=c=>points(c)*bias+value(g,c)+(lane(g,c)===4?17:0);
      const byCost=(a,b)=>weight(a)-weight(b);
      const same=req.same.slice().sort(byCost);
      const pick=[];
      if (same.length<req.count) pick.push(...same);
      else {
        const sets=groups(same);
        for(const [w,k] of [[3,req.triples],[2,req.pairs]]) {
          const available=sets.filter(s=>s.length>=w && !pick.includes(s[0]));
          for(const set of available.slice(0,k)) pick.push(...set.slice(0,w));
        }
      }
      const pool=(same.length<req.count?hand:same).filter(c=>!pick.includes(c)).sort(byCost);
      pick.push(...pool.slice(0,req.count-pick.length));
      out.push(pick);
    }
    return out;
  }
  function choose(g,list) {
    const me=g.turn, hand=g.hands[me], ally=g.team.includes(me);
    const open=g.calls.some(c=>c.p<0), last=g.trick.length===g.n-1;
    const stake=total(g.trick.flatMap(t=>t.cards));
    const voids=new Set();
    for(const {trick} of g.history) {
      const lead=lane(g,trick[0].cards[0]);
      for (const t of trick) if(t.cards.some(c=>lane(g,c)!==lead)) voids.add(t.p+':'+lead);
    }
    function rate(cards) {
      const joining=g.calls.some(c=>c.p<0 && c.seen+cards.filter(x=>face(x)===c.f).length>=c.k);
      const mySide=ally || joining, sum=total(cards), f=shape(g,cards);
      const spent=cards.reduce((a,c)=>a+value(g,c)+(lane(g,c)===4?9:0),0);
      if (!g.trick.length) {
        const canCut=range(g.n).filter(p=>p!==me && voids.has(p+':'+f.lane) && mySide!==g.team.includes(p)).length;
        const summon=ally && g.calls.some(c=>c.p<0 && suit(c.f)===f.lane);
        const master=f.top>=g.seq.length-2+(f.lane===4?4:0);
        return cards.length*5 + (master?14:0) - (f.lane===4?6:0) + (summon?5:0)
          -canCut*8-(master?0:sum*1.4)-spent*0.19+(joining && !ally?4:0);
      }
      const win=leading(g,g.trick.concat({p:me,cards}));
      const mine=win===me;
      const good=mine || g.team.includes(win)===mySide;
      const confidence=mine || mySide || !open?1:0.55;
      const guard=hand.length===cards.length?32:0;
      const gain=good?(stake+sum+guard+6)*confidence:-sum*1.5;
      const safety=mine && !last && stake+sum>=10 ? f.top*1.1 : 0;
      return gain+safety-spent*0.48+(good && !mine?3:0)+(joining && !ally?2:0);
    }
    return list.map(cards=>({cards,score:rate(cards)})).sort((a,b)=>b.score-a.score)[0].cards;
  }
  const api={view,moves,strategy,hint:g=>strategy(view(g))};
  if(typeof module==='object') module.exports=api;
  else root.PengyouBot=api;
})(globalThis,typeof module==='object'?require('./engine.js'):globalThis.Friends);
