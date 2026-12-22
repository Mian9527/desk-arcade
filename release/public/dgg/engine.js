'use strict';
(function () {
  const ranks = ['3','4','5','6','7','8','9','10','J','Q','K','A','2','小王','大王'];
  const suits = ['♠','♥','♣','♦'];
  const face = c => c % 54;
  const rank = c => face(c) < 52 ? Math.floor(face(c)/4) : face(c)-39;
  const suit = c => face(c) < 52 ? suits[face(c)%4] : '';
  const label = c => suit(c)+ranks[rank(c)];
  const seats = [0,1,2,3,4];
  const tables = {
    heart: { name:'红心八', mark:21, desc:'地主摸到 ★♥8 可改叫同花对子缺的第三张，或明独打。暗独打关闭。' },
    diamond: { name:'方块八', mark:23, desc:'地主摸到 ★♦8 可藏起独打，或公开独打。打出五张起的炸弹或王炸可翻倍，最多两次。' }
  };
  const valid = c => Number.isInteger(c) && c >= 0 && c < 162;
  function groups(cards) {
    const g = Array.from({length:15},()=>[]);
    for (const c of cards) g[rank(c)].push(c);
    return g;
  }
  function sort(cards, grouped=false) {
    const g = groups(cards);
    return cards.slice().sort((a,b)=>(grouped && g[rank(b)].length-g[rank(a)].length)
      || rank(b)-rank(a) || face(a)-face(b) || a-b);
  }
  function run(rs) {
    return rs.length>=2 && rs[0]>=1 && rs.at(-1)<=10 && rs.at(-1)-rs[0]===rs.length-1;
  }
  function shape(cards, wild=-1) {
    const n=cards.length;
    if (!n || !cards.every(valid) || new Set(cards).size!==n) return null;
    const make=(type,high,power=0)=>({type,high,power,n});
    if (n===1) return cards[0]===wild ? make('天下第一',5,999) : make('单张',rank(cards[0]));
    const g=groups(cards), rs=g.map((a,i)=>a.length?i:-1).filter(i=>i>=0);
    const r=rs[0];
    if (r>=13 && (n>=4 || (n===3 && rs.length===1))) {
      return make('王炸',rs.at(-1),(n===3 ? r-8 : n*2)*16+15);
    }
    if (rs.length===1) {
      if (n>=4) return make('炸弹',r,n*16+r);
      return make(n===2?'对子':'三张',r);
    }
    const two=rs.filter(i=>g[i].length===2), three=rs.filter(i=>g[i].length===3);
    if (two.length+three.length!==rs.length) return null;
    if (two.length===1 && three.length===1 && three[0]<13) return make('三带二',three[0]);
    if (!three.length && two.length>=3 && run(two)) return make('连对',two.at(-1));
    if (run(three)) {
      if (!two.length) return make('三顺',three.at(-1));
      if (two.length===three.length && run(two)) return make('蝴蝶',three.at(-1));
    }
    return null;
  }
  function beats(a,b) {
    if (!a) return false;
    if (!b) return true;
    if (a.power || b.power) return a.power>b.power;
    return a.type===b.type && a.n===b.n && a.high>b.high;
  }
  // One representative per rank pattern, preserving the hidden card where possible.
  function options(hand, top=null, wild=-1, secret=-1) {
    const g=groups(hand.slice().sort((a,b)=>Number(a===secret)-Number(b===secret)));
    const result=[];
    function add(cards) {
      const combo=shape(cards,wild);
      if (beats(combo,top)) result.push({cards,combo});
    }
    for (let r=0;r<15;r++) {
      const a=g[r];
      for (let n=1;n<=a.length;n++) add(a.slice(0,n));
      if (a.length>=3 && r<13 && (!top || top.type==='三带二')) {
        for (let i=0;i<15;i++) if (i!==r && g[i].length>=2) add(a.slice(0,3).concat(g[i].slice(0,2)));
      }
    }
    if (hand.includes(wild) && g[rank(wild)][0]!==wild) add([wild]);
    const jokers=g[13].concat(g[14]);
    for (let n=4;n<=jokers.length;n++) add(jokers.slice(0,n));
    if (!top || ['三顺','连对','蝴蝶'].includes(top.type)) {
      const runs=[];
      for (let m of [2,3]) for (let i=1;i<=10;i++) {
        let cards=[];
        for (let j=i;j<=10 && g[j].length>=m;j++) {
          cards=cards.concat(g[j].slice(0,m));
          if (j===i) continue;
          if (m===2) runs.push({i,j,cards});
          else if (!top || top.type==='蝴蝶') {
            for (const p of runs) if (p.j-p.i===j-i && (p.j<i || p.i>j)) add(cards.concat(p.cards));
          }
          if (m===3 || j-i>=2) add(cards);
        }
      }
    }
    return result;
  }

  function deal({seed,table='heart',role='random',bonus=false,festival=false,round=1,limit=1,totals=[0,0,0,0,0]}) {
    if (!Number.isInteger(seed)||seed<0||seed>4294967295||!['heart','diamond'].includes(table)
      || !['random','lord','leg','self'].includes(role) || typeof bonus!=='boolean' || typeof festival!=='boolean'
      || ![1,5].includes(limit) || !Number.isInteger(round)||round<1||round>limit
      || !Array.isArray(totals)||totals.length!==5||!totals.every(n=>Number.isSafeInteger(n)&&Math.abs(n)<=5000)
      || totals.reduce((a,b)=>a+b,0)!==0) throw Error('开局数据无效');
    const config={seed,table,role,bonus,festival,round,limit,totals:totals.slice()};
    let x=seed;
    function rand(n) {
      x=(Math.imul(x,1664525)+1013904223)>>>0;
      return Math.floor(x/4294967296*n);
    }
    const deck=Array.from({length:162},(_,i)=>i);
    for (let i=161;i>0;i--) {
      const j=rand(i+1);
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    const mark=tables[table].mark;
    const lord=limit===5 ? round-1 : role==='leg'?1+rand(4):role==='random'?rand(5):0;
    const hands=seats.map(i=>deck.slice(i*31,i*31+31));
    hands[lord].push(...deck.slice(155));
    // Practice roles deliberately place the unique marked copy, before bidding.
    if (limit===1 && role!=='random') {
      const dest=role==='lord'?1+rand(4):0;
      const src=hands.find(h=>h.includes(mark));
      const i=src.indexOf(mark), j=rand(hands[dest].length);
      [src[i],hands[dest][j]]=[hands[dest][j],src[i]];
    }
    return {config,hands,lord,mark,target:mark,called:null,leg:null,revealed:false,solo:false,
      open:[],phase:'bid',turn:lord,top:null,owner:null,passes:0,boost:0,early:false,
      history:[],result:null};
  }
  function alternative(hand) {
    const faces=Array(52).fill(0);
    for (const c of hand) if (face(c)<52) faces[face(c)]++;
    for (let c=47;c>=0;c--) if (rank(c)!==5 && faces[c]===2) return c;
    return null;
  }
  function bids(s) {
    if (!s.hands[s.lord].includes(s.mark)) return ['team'];
    if (s.config.table==='diamond') return ['hide','solo'];
    return alternative(s.hands[s.lord])===null?['solo']:['call','solo'];
  }
  function friendly(s,i) { return i===s.lord || i===s.leg; }
  function lucky(cards) {
    const g=groups(cards);
    const j=g[13].length+g[14].length;
    let points=j>=4?j:g[14].length===3?2:g[13].length===3?1:0;
    for (const a of g.slice(0,13)) {
      const red=a.filter(c=>face(c)%2).length;
      points+=Math.max(0,a.length-6)+Math.max(0,red-4)+Math.max(0,a.length-red-4);
    }
    return points;
  }
  function score(s,winner) {
    const won=friendly(s,winner);
    const openSides=new Set(s.open.filter(i=>i>=0).map(i=>friendly(s,i))).size;
    const soloFactor=s.solo && (s.bid==='solo'||won)?2:1;
    const factor=2**(openSides+s.boost+Number(s.early))*soloFactor;
    const base=seats.map(i=>s.solo?(i===s.lord?4:-1):(friendly(s,i)?3:-2));
    const luckyCount=s.config.festival?s.initialLucky:seats.map(()=>0);
    const pool=luckyCount.reduce((a,b)=>a+b,0);
    const extra=luckyCount.map(n=>n*5-pool);
    const delta=base.map((n,i)=>n*factor*(won?1:-1)+extra[i]);
    return {winner,won,openSides,soloFactor,factor,base,luckyCount,extra,delta,totals:delta.map((n,i)=>n+s.config.totals[i])};
  }
  function wild(s,i) {return i===s.lord && s.solo?s.mark:-1;}
  function canReveal(s,i) {
    return s.phase==='play' && s.turn===i && s.config.bonus && s.leg===i && !s.revealed;
  }
  function legal(s,cards) {
    if (s.phase!=='play' || !Array.isArray(cards) || !cards.every(c=>s.hands[s.turn].includes(c))) return null;
    const combo=shape(cards,wild(s,s.turn));
    return beats(combo,s.top?.combo)?combo:null;
  }
  function act(s,action) {
    const i=s.turn, hand=s.hands[i];
    let record={i,action};
    if (s.phase==='bid') {
      if (!bids(s).includes(action)) return false;
      s.bid=action;
      if (action==='call') {
        s.called=alternative(hand);
        s.target=[s.called,s.called+54,s.called+108].find(c=>!hand.includes(c));
      }
      s.leg=s.hands.findIndex(h=>h.includes(s.target));
      s.solo=s.leg===s.lord;
      s.revealed=action==='solo';
      if (s.solo) s.leg=null;
      s.phase='open';
      if (s.config.festival) {
        s.initialLucky=s.hands.map(lucky);
        const g=groups(hand);
        if (!g.slice(0,13).some(a=>a.length>=4) && g[13].length<3 && g[14].length<3 &&
            g[13].length+g[14].length<4) {
          s.result=score(s,i);
          s.result.pardon=true;
          s.phase='over';
          s.revealed=true;
        }
      }
    } else if (s.phase==='open') {
      if (!['show','keep'].includes(action)) return false;
      s.open.push(action==='show'?i:-1);
      if (action==='show' && hand.includes(s.target)) s.revealed=true;
      s.turn=(i+1)%5;
      if (s.open.length===5) s.phase='play';
    } else if (s.phase==='play') {
      if (action==='reveal') {
        if (!canReveal(s,i)) return false;
        s.revealed=s.early=true;
      } else if (action==='pass') {
        if (!s.top) return false;
        s.turn=(i+1)%5;
        (s.front??=[])[i]=[];
        if (++s.passes===4) {
          s.top=null;
          s.owner=null;
          s.passes=0;
          record.clear=true;
        }
      } else {
        const combo=legal(s,action);
        if (!combo) return false;
        record={i,action:action.slice(),combo};
        (s.front??=[])[i]=action.slice();
        s.top={cards:action.slice(),combo};
        s.owner=i;
        s.passes=0;
        if (action.includes(s.target)) s.revealed=true;
        if (s.config.table==='diamond' && (combo.type==='王炸'||(combo.type==='炸弹'&&combo.n>=5))) s.boost=Math.min(2,s.boost+1);
        s.hands[i]=hand.filter(c=>!action.includes(c));
        if (!s.hands[i].length) {
          s.result=score(s,i);
          s.phase='over';
          s.revealed=true;
        } else s.turn=(i+1)%5;
      }
    } else return false;
    s.history.push(record);
    return true;
  }

  // Nothing outside this projection is passed to the computer or the hint evaluator.
  function view(s,i) {
    const shown=s.revealed;
    return {i,phase:s.phase,lord:s.lord,hand:s.hands[i].slice(),counts:s.hands.map(h=>h.length),
      open:s.hands.map((h,j)=>s.open.includes(j)?h.slice():null),
      leg:shown?s.leg:null, solo:shown && s.solo, ally:friendly(s,i),
      secret:s.hands[i].includes(s.target)?s.target:-1, wild:wild(s,i), called:s.called,
      bid:s.phase==='bid' && i===s.lord?bids(s):[],canReveal:canReveal(s,i),
      owner:s.owner,top:s.top?.combo||null};
  }
  function choices(v) {
    const g=groups(v.hand);
    const hostile=v.owner!==null && (v.ally ? v.owner!==v.lord && v.owner!==v.leg : v.owner===v.lord || v.owner===v.leg);
    const danger=hostile && v.counts[v.owner]<=5;
    const next=(v.i+1)%5;
    const feed=v.ally ? next===v.lord || next===v.leg : (v.solo || v.leg!==null) && next!==v.lord && next!==v.leg;
    function cost({cards,combo:c}) {
      if (cards.length===v.hand.length) return -10000;
      const used=groups(cards);
      let p=c.power?65+c.power/14:c.high;
      if (!v.top) {
        p-=c.n*3;
        if (feed && v.counts[next]===c.n && c.n<=3) p-=26;
        if (!feed && v.counts[next]===c.n && c.n<=3) p+=24;
        if (c.power && v.hand.length<=c.n+2) p-=86;
      } else if (danger && !c.power) p-=c.high*1.6;
      for (let r=0;r<15;r++) {
        const n=used[r].length;
        if (n && n<g[r].length) p+=(g[r].length>=4?30:7)*(danger ? .45 : 1);
      }
      if (cards.includes(v.secret) && v.i!==v.lord) p+=3;
      return p;
    }
    return options(v.hand,v.top,v.wild,v.secret).map(a=>({...a,cost:cost(a)})).sort((a,b)=>a.cost-b.cost);
  }
  function bot(v) {
    const strength=groups(v.hand).reduce((n,a)=>n+Math.max(0,a.length-3),0)+v.hand.filter(c=>rank(c)>=12).length;
    if (v.phase==='bid') return strength>=15?v.bid.at(-1):v.bid[0];
    if (v.phase==='open') return strength>=(v.i===v.lord?17:13)?'show':'keep';
    if (v.canReveal && (v.counts[v.lord]<=8 || v.hand.length<=10 || strength>=13)) return 'reveal';
    const best=choices(v)[0];
    if (!best) return 'pass';
    if (v.top && best.cards.length!==v.hand.length) {
      const known=v.owner===v.lord || v.owner===v.leg;
      const team=v.ally?known:!known && (v.leg!==null || v.solo);
      if (team && (v.counts[v.owner]<=7 || best.combo.power || best.combo.high>=10)) return 'pass';
      if (!v.ally && !known && !v.solo && v.leg===null && best.combo.power && v.counts[v.owner]>5) return 'pass';
      if (best.combo.power && v.hand.length>10 && v.counts[v.owner]>7 && v.top.high<11) return 'pass';
    }
    return best.cards;
  }
  function next(s,seed) {
    if (!s.result || s.config.round>=s.config.limit) return null;
    return deal({...s.config,seed,round:s.config.round+1,totals:s.result.totals});
  }
  function save(s) {
    return JSON.stringify({version:1,config:s.config,actions:s.history.map(r=>r.action)});
  }
  function load(raw) {
    try {
      if (typeof raw!=='string'||raw.length>24000) return null;
      const d=JSON.parse(raw);
      if (d.version!==1 || !d.config || !Array.isArray(d.actions) || d.actions.length>850) return null;
      const s=deal(d.config);
      for (const action of d.actions) if (!act(s,action)) return null;
      return s;
    } catch { return null; }
  }
  const api={ranks,suits,face,rank,suit,label,seats,tables,sort,shape,beats,options,deal,alternative,bids,
    lucky,score,canReveal,legal,act,view,choices,bot,next,save,load};
  if (typeof module!=='undefined') module.exports=api;
  else window.Dgg=api;
})();
