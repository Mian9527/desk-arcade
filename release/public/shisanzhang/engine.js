'use strict';

const Thirteen = (() => {
  const ranks = '23456789TJQKA', suits = '♠♥♣♦';
  const rank = c => c % 13 + 2, suit = c => Math.floor(c / 13);
  const face = c => ranks[c % 13].replace('T', '10');
  const names = ['散牌','一对','两对','三条','顺子','同花','葫芦','铁支','同花顺'];
  const size = [3,5,5], BASE = 15 ** 5;
  const desc = (a,b) => rank(b) - rank(a) || suit(a) - suit(b);
  const bySuit = (a,b) => suit(a) - suit(b) || desc(a,b);
  const presets = {
    coast: {mode:'coast', gun:true, slam:true, specials:'full', edge:false},
    hk: {mode:'hk', gun:false, slam:false, specials:'classic', edge:false}
  };
  // Each list runs from highest to lowest. The second list is a selectable house table.
  const book = {
    off: [],
    classic: [
      ['青龙',13,'同花一条龙'],['一条龙',13,'每个点数各一张'],
      ['六对半',3,'六对余一张，可拆四张或三张'],['三顺子',3,'能分成三顺，含三张短顺'],
      ['三同花',3,'能分成三组同花']
    ],
    full: [
      ['青龙',108,'同花一条龙'],['一条龙',36,'每个点数各一张'],
      ['十二皇族',32,'本桌限全部为 J、Q、K、A'],['三同花顺',24,'能分成三组同花顺'],
      ['三分天下',20,'三组铁支余一张'],['全大',12,'全为 8 至 A'],
      ['全小',12,'全为 2 至 8'],['凑一色',10,'全红或全黑'],
      ['四套三条',8,'四组三条余一张'],['五对三条',6,'五个对子加一组三条'],
      ['六对半',4,'六对余一张，可拆四张或三张'],['三顺子',4,'能分成三顺，含三张短顺'],
      ['三同花',3,'能分成三组同花']
    ]
  };
  function deal(random = Math.random) {
    const deck = Array.from({length:52}, (_,i)=>i);
    for (let i=51;i>0;i--) {
      const j = Math.floor(random()*(i+1));
      [deck[i],deck[j]] = [deck[j],deck[i]];
    }
    return Array.from({length:4},(_,i)=>deck.slice(i*13,i*13+13).sort(desc));
  }
  function valid(cards,n) {
    return Array.isArray(cards) && cards.length===n && new Set(cards).size===n &&
      cards.every(c=>Number.isInteger(c) && c>=0 && c<52);
  }
  function evaluate(cards) {
    const n = cards.length;
    if (n!==3 && n!==5) throw Error('牌墩张数不符');
    const counts = new Uint8Array(15), points = [];
    let flush = true;
    for (const c of cards) {
      const p = rank(c);
      if (!counts[p]++) points.push(p);
      if (suit(c)!==suit(cards[0])) flush=false;
    }
    points.sort((a,b)=>counts[b]-counts[a] || b-a);
    const [a,b] = points, x=counts[a], y=counts[b];
    const low = a===14 && b===n && points[n-1]===2;
    const run = points.length===n && (a-points[n-1]===n-1 || low);
    const type = n===5 && run && flush ? 8 : x===4 ? 7 : x===3 && y===2 ? 6 :
      n===5 && flush ? 5 : n===5 && run ? 4 : x===3 ? 3 : x===2 ? y===2 ? 2 : 1 : 0;
    if (type===4 || type===8) points.splice(0,n,low?n:a);
    let value=type;
    for(let i=0;i<5;i++) value=value*15+(points[i]||0);
    return {type,value,top:points[0],run,flush,name:names[type]};
  }
  function pay(row,type) {
    if(row===0 && type===3) return 3;
    if(row===1 && type===6) return 2;
    if(row!==0 && type>=7) return (type===7?4:5)*(row===1?2:1);
    return 1;
  }
  function inspect(rows) {
    const line = rows.map((r,i)=>r.length===size[i]?evaluate(r):null);
    const bad = [0,1].filter(i=>line[i] && line[i+1] && line[i].value>line[i+1].value);
    return {line,bad,full:line.every(Boolean)};
  }

  // 286 heads, each with 126 unordered partitions of the remaining ten cards.
  const heads=[], long=[], fullMask=8191, splits=[];
  for(let mask=1;mask<=fullMask;mask++) {
    let k=mask, n=0;
    while(k) { k &= k-1; n++; }
    if(n===3) heads.push(mask);
    if(n===5) long.push(mask);
  }
  const unpack = (cards,mask)=>cards.filter((_,i)=>mask & (1<<i));
  for(const h of heads) for(const m of long) {
    const t=fullMask^h^m;
    if(!(h&m) && m<t) splits.push(h,m,t);
  }
  function special(cards,group) {
    if(group==='off') return null;
    if(!valid(cards,13)) throw Error('手牌异常');
    const count=Array(15).fill(0);
    cards.forEach(c=>count[rank(c)]++);
    const freq=count.filter(Boolean);
    const dragon=freq.length===13;
    const test={
      '青龙': dragon && cards.every(c=>suit(c)===suit(cards[0])),
      '一条龙': dragon, '十二皇族':cards.every(c=>rank(c)>=11),
      '三分天下':freq.filter(n=>n===4).length===3,
      '全大': cards.every(c=>rank(c)>=8), '全小':cards.every(c=>rank(c)<=8),
      '凑一色':cards.every(c=>suit(c)%2===suit(cards[0])%2),
      '四套三条':freq.filter(n=>n>=3).length===4,
      '五对三条':freq.filter(n=>n===2).length===5 && freq.includes(3),
      '六对半':freq.reduce((s,n)=>s+(n>>1),0)===6
    };
    // A short run may wrap only through A-2-3. Ordinary heads never count runs.
    const flags=new Uint8Array(8192);
    function mark(m,length) {
      let lo=15, hi=0, bits=0, same=true, s=-1, n=0;
      for(let k=m;k;k&=k-1) {
        const c=cards[31-Math.clz32(k&-k)], p=rank(c);
        if(s!==-1 && s!==suit(c)) same=false;
        s=suit(c);
        if(!(bits & (1<<p))) n++;
        bits|=1<<p; lo=Math.min(lo,p); hi=Math.max(hi,p);
      }
      const run=n===length &&
        (hi-lo===n-1 || (hi===14 && (bits ^ (1<<14))===(1<<(n+1))-4));
      flags[m]=(run?1:0)|(same?2:0);
    }
    for(const m of long) mark(m,5);
    for(const h of heads) mark(h,3);
    let witness=null;
    for(let i=0;i<splits.length;i+=3) {
      const h=splits[i], m=splits[i+1], t=splits[i+2], f=flags[h]&flags[m]&flags[t];
      if(!f) continue;
      const sets=[h,m,t];
      if(f&1) test['三顺子']=sets;
      if(f&2) test['三同花']=sets;
      if(f===3) { test['三同花顺']=sets; break; }
    }
    for(const [i,[name,score]] of book[group].entries()) {
      if(!test[name]) continue;
      if(Array.isArray(test[name])) witness=test[name].map(m=>unpack(cards,m).sort(desc));
      return {name,score,order:i,rows:witness || [cards.slice(0,3),cards.slice(3,8),cards.slice(8)]};
    }
    return null;
  }
  // A positional curve approximates the marginal value of improving each row.
  // No opponent cards, deck or unrevealed choices enter the search.
  const weight=[
    [0,41,0,103], [0,16,54,74,83,91,105,130,145], [0,6,22,38,55,75,91,110,122]
  ];
  function utility(hand,row) {
    const {type,top,value}=hand;
    const factor=[[2.8,3.9,0,1],[1,2.5,1.55,1,.9,.65,.5,1,1],[.25,.5,1.1,1,.95,1.55,.8,.5,.5]][row][type];
    return weight[row][type]+factor*(top-2)+
      (value%50625)/50625*(type===0?6:1.8)+(pay(row,type)-1)*26;
  }
  function plans(cards,locked=[[],[],[]]) {
    if(!valid(cards,13)) throw Error('手牌异常');
    const masks=locked.map(r=>r.reduce((a,c)=>a|(1<<cards.indexOf(c)),0));
    const hands=Array(8192);
    const scores=[0,1,2].map(()=>new Float64Array(8192));
    for(const mask of heads) {
      scores[0][mask]=utility(hands[mask]=evaluate(unpack(cards,mask)),0);
    }
    for(const mask of long) {
      const hand=hands[mask]=evaluate(unpack(cards,mask));
      for(let r=1;r<3;r++) scores[r][mask]=utility(hand,r);
    }
    const best=[-Infinity,-Infinity,-Infinity], chosen=[];
    for(let i=0;i<splits.length;i+=3) {
      const h=splits[i];
      if((masks[0]&h)!==masks[0]) continue;
      let m=splits[i+1], t=splits[i+2];
      if(hands[m].value>hands[t].value ||
        (hands[m].value===hands[t].value && ((masks[1]&t)||(masks[2]&m)))) [m,t]=[t,m];
      if((masks[1]&m)!==masks[1] || (masks[2]&t)!==masks[2] || hands[h].value>hands[m].value) continue;
      const a=scores[0][h], b=scores[1][m], c=scores[2][t];
      const base=a+b+c+.25*Math.min(a,b,c);
      for(let j=0;j<3;j++) {
        const v=base+(j===1 ? .65*a : j===2 ? .8*c : 0);
        if(v>best[j]) { best[j]=v; chosen[j]=[h,m,t]; }
      }
    }
    return chosen.map(ms=>ms.map(m=>unpack(cards,m).sort(desc)));
  }
  function arrange(rows) {
    if(!valid(rows.flat(),13) || rows.some((r,i)=>r.length!==size[i]) || rows.length!==3)
      throw Error('请摆满三墩');
    const {line,bad}=inspect(rows);
    return {rows,line,foul:!!bad.length};
  }
  function announce(cards,group) {
    const report=special(cards,group);
    if(!report) throw Error('不符合报到条件');
    return {rows:report.rows,report};
  }
  function bot(cards,rules,style) {
    const report=special(cards,rules.specials);
    if(report) return {report,rows:report.rows};
    return arrange(plans(cards)[style]);
  }
  function settle(seats,rules,dealer) {
    const hk=rules.mode==='hk', pairs=[], delta=[0,0,0,0], shots=delta.slice();
    for(let a=0;a<4;a++) for(let b=a+1;b<4;b++) {
      if(hk && a!==dealer && b!==dealer) continue;
      const x=seats[a], y=seats[b], p={a,b,mult:1,reason:'',sum:0};
      pairs.push(p);
      if(x.report || y.report) {
        let sign=x.report?1:-1;
        if(x.report && y.report) sign=hk?(dealer===a?-1:1):Math.sign(y.report.order-x.report.order);
        p.sum=sign?(sign>0?x:y).report.score*sign:0;
        p.reason=hk && x.report && y.report?'双报 · 闲家胜':'特殊报到';
        continue;
      }
      if(x.foul && y.foul) { p.reason='双方倒水'; continue; }
      if(x.foul || y.foul) p.reason='倒水';
      p.parts=size.map((_,r)=>{
        const u=x.line[r], v=y.line[r];
        let sign=Math.sign(u.value-v.value);
        if(hk && rules.edge) sign=Math.sign(u.type-v.type || u.top-v.top) || (a===dealer?1:-1);
        if(x.foul || y.foul) sign=x.foul?-1:1;
        return sign?sign*pay(r,(sign>0?u:v).type):0;
      });
      p.sum=p.parts.reduce((n,m)=>n+m,0);
      if(rules.gun && (p.parts.every(n=>n>0) || p.parts.every(n=>n<0))) {
        p.shooter=p.sum>0?a:b;
        shots[p.shooter]++;
        p.mult=2;
      }
    }
    for(const p of pairs) {
      if(rules.slam && shots[p.shooter]===3) p.mult=4;
      p.net=p.sum*p.mult;
      delta[p.a]+=p.net; delta[p.b]-=p.net;
    }
    return {pairs,delta};
  }
  function start(rules,limit,random) {
    return {v:1,rules:{...rules},limit,history:[],cards:deal(random),rows:[[],[],[]],phase:'play'};
  }
  function result(game,report=false) {
    const {cards,rows,rules,history,phase}=game;
    const dealer=(history.length-(phase==='result'?1:0))%4;
    if(rows.flat().some(c=>!cards[0].includes(c))) throw Error('手牌不符');
    const player=report?announce(cards[0],rules.specials):arrange(rows);
    const seats=[player,...cards.slice(1).map((hand,i)=>bot(hand,rules,[1,2,0][i]))];
    return {seats,dealer,...settle(seats,rules,dealer)};
  }
  function finish(game,report=false) {
    if(game.phase!=='play') throw Error('已结算');
    const score=result(game,report);
    game.history.push(score.delta);
    game.phase='result'; game.report=report;
    return score;
  }
  function next(game,random) {
    if(game.phase!=='result' || game.history.length>=game.limit) throw Error('不能继续发牌');
    game.phase='play'; game.cards=deal(random); game.rows=[[],[],[]]; delete game.report;
  }
  function restore(raw) {
    try {
      const g=JSON.parse(raw), r=g.rules, h=g.history, done=g.phase==='result';
      if(g.v!==1 || ![1,8].includes(g.limit) || !['play','result'].includes(g.phase) ||
        !['hk','coast'].includes(r.mode) || !['full','classic','off'].includes(r.specials) ||
        [r.gun,r.slam,r.edge].some(v=>typeof v!=='boolean') || (r.slam&&!r.gun) ||
        (r.mode!=='hk'&&r.edge) || !Array.isArray(h) || h.length>g.limit ||
        (done ? !h.length || typeof g.report!=='boolean' : h.length>=g.limit) ||
        !h.every(d=>Array.isArray(d)&&d.length===4&&d.every(n=>Number.isInteger(n)&&Math.abs(n)<=324)&&
          d.reduce((s,n)=>s+n,0)===0) ||
        g.cards.length!==4 || !g.cards.every(c=>valid(c,13)) || !valid(g.cards.flat(),52) ||
        g.rows.length!==3 || !g.rows.every((row,i)=>Array.isArray(row)&&row.length<=size[i]) ||
        !valid(g.rows.flat(),g.rows.flat().length) || g.rows.flat().some(c=>!g.cards[0].includes(c))) return null;
      if(done && result(g,g.report).delta.join()!==h.at(-1).join()) return null;
      return g;
    } catch { return null; }
  }
  return {rank,suit,suits,face,names,size,desc,bySuit,presets,book,deal,evaluate,pay,inspect,
    special,plans,arrange,announce,bot,settle,start,result,finish,next,restore};
})();
if(typeof module!=='undefined' && module.exports) module.exports=Thirteen;
