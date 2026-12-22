'use strict';
(function(root, make) {
  const api = make();
  if (typeof module !== 'undefined') module.exports = api;
  else root.Bao = api;
})(globalThis, () => {
  const seats = [0,1,2,3,4], names = ['你','海棠','青松','白鹭','云帆'];
  const titles = ['头科','二科','三科','二落','大落'];
  const label = n => ({11:'J',12:'Q',13:'K',14:'A',15:'2',16:'小王',17:'大王',18:'老花'})[n] || String(n);
  // Four copies per suit, followed by four small and four large jokers.
  const rank = (id, special) => id === special ? 18 : id >= 212 ? 17 : id >= 208 ? 16 : 3 + Math.floor(id/16);
  const suit = id => '♠♥♣♦'[Math.floor(id/4)%4];
  const face = id => id >= 208 ? label(rank(id)) : suit(id) + label(rank(id));
  const sort = (a,b) => a-b;
  const grouped = hand => {
    const map = {};
    for (const n of hand) map[n] = (map[n] || 0) + 1;
    return map;
  };
  const describe = cards => Object.entries(grouped(cards)).map(([k,n]) => label(+k)+(n>1?'×'+n:'')).join(' + ');
  function rng(seed) {
    return n => {
      seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
      return Math.floor(seed/4294967296*n);
    };
  }
  function check(ok) { if (!ok) throw Error('无效牌局或行动'); }
  function create(opts={}, seed=Math.floor(Math.random()*4294967296)) {
    const config = {table:'qd', rounds:1, kill:5, bonus:false, ...opts};
    check(['qd','wf'].includes(config.table) && [1,5].includes(config.rounds) &&
      [4,5].includes(config.kill) && typeof config.bonus === 'boolean' && (seed>>>0)===seed);
    const s = {config,seed,history:[],round:0,total:seats.map(()=>0),ledger:[],debts:[]};
    deal(s);
    return s;
  }
  function calls(hand) {
    const groups = grouped(hand.filter(id => id>=16 && id<192).map(id=>id-id%4));
    return Object.keys(groups).map(Number).filter(k=>groups[k]>=3);
  }
  function move(s,a,b,id) {
    const i = s.hands[a].indexOf(id);
    check(i>=0);
    s.hands[a].splice(i,1);
    s.hands[b].push(id);
  }
  function buy(s) {
    const count = i=>s.hands[i].filter(c=>c<16).length;
    for (const i of seats.filter(i=>!count(i))) {
      const j = seats.map(k=>(i+4-k)%5).find(k=>count(k)>1);
      const two = s.hands[i].find(c=>rank(c)===15);
      if (two!=null) move(s,i,j,two);
      move(s,j,i,s.hands[j].find(c=>c<16));
      s.log.push(names[i]+(two==null?'无 2，获赠':'用 2 换得')+names[j]+'的 3');
    }
  }
  function tribute(s) {
    for (const [a,b,kind] of s.debts) {
      const eligible = i=>s.hands[i].filter(c=>c!==212 && (s.wf?c>=16:c!==208)).sort(sort);
      const id = kind==='落贡' ? eligible(a).find(c=>rank(c)===15) : eligible(a).pop();
      let msg = names[a]+' → '+names[b]+' · '+kind;
      if (id==null) msg+='免交';
      else {
        const back = eligible(b)[0];
        move(s,a,b,id);
        msg+=' '+face(id);
        if (kind==='名次贡') {
          move(s,b,a,back);
          msg+='，回 '+face(back);
        }
      }
      s.log.push(msg);
    }
  }
  function deal(s) {
    s.front=[];
    s.round++;
    const random = rng(s.seed+Math.imul(s.round,0x9e3779b9));
    s.wf = s.config.table==='wf';
    for (let tries=0;;tries++) {
      check(tries<100);
      const cards = Array.from({length:216},(_,i)=>i).filter(c=>s.wf ? c<5 || c>=16 : c>=51);
      for (let i=cards.length-1;i>0;i--) {
        const j = random(i+1);
        [cards[i],cards[j]]=[cards[j],cards[i]];
      }
      s.hands = seats.map(i=>cards.filter((_,j)=>j%5===i));
      s.log = tries?['无人可叫保，已重新发牌']:[];
      if (s.wf) buy(s);
      tribute(s);
      if (!s.wf || s.hands.some(h=>calls(h).length)) break;
    }
    for (const h of s.hands) h.sort(sort);
    const emperor = s.hands.findIndex(h=>h.includes(212));
    Object.assign(s,{emperor,guard:-1,special:-1,called:-1,turn:emperor,passes:0,
      phase:'call',shown:false,open:false,revolt:[],top:null,out:[],traps:[],last:seats.map(()=>''),
      delta:null,debts:[],trick:1,played:[]});
    s.log.push(names[emperor]+'摸到皇牌');
    if (s.wf) seek(s);
    else {
      s.guard=s.hands.findIndex(h=>h.includes(208));
      protect(s);
    }
  }
  function abdicate(s) {
    const a=s.emperor,b=(a+4)%5;
    const two=s.passes && s.hands[a].find(c=>rank(c)===15);
    if (two) move(s,a,b,two);
    move(s,a,b,212);
    s.passes++;
    s.log.push(names[a]+'让位给'+names[b]+(two?'，贴 2':''));
    s.turn=s.emperor=b;
  }
  function seek(s) {
    while (!calls(s.hands[s.emperor]).length) {
      check(s.passes<10);
      abdicate(s);
    }
  }
  function protect(s) {
    s.phase='protect';
    s.turn=s.guard;
    s.log.push(names[s.emperor]+'登基'+(s.wf?'，点 '+face(s.called):''));
  }
  function start(s) {
    s.phase='play';
    s.turn=s.emperor;
    s.shown=s.open;
    s.log.push(s.open ? (s.guard===s.emperor?'明独保':names[s.guard]+'是侍卫')+' · 积分翻倍':'暗保 · 身份暂隐');
  }
  function role(s,i) {
    return i===s.emperor ? (i===s.guard?'独保':'皇帝') : i===s.guard?'侍卫':'革命党';
  }
  function publicRole(s,i,viewer) {
    if (s.phase==='call') return i===s.emperor?'待登基':'待定';
    if (i===viewer || s.shown) return role(s,i);
    if (i===s.emperor) return '皇帝';
    if (viewer===s.guard || s.revolt.includes(i)) return '革命党';
    return '未明';
  }
  // Only these seat-local facts reach the computer player and hint scorer.
  function view(s,i) {
    return {seat:i,hand:s.hands[i].map(id=>rank(id,s.special)).sort(sort),
      calls:s.phase==='call'?calls(s.hands[i]):[],must:s.passes>=5,
      wf:s.wf, kill:s.config.kill, phase:s.phase,counts:s.hands.map(h=>h.length),
      roles:seats.map(k=>publicRole(s,k,i)),top:s.top && {by:s.top.by,cards:s.top.cards.slice()},
      played:s.played.slice(),gone:[...s.out,...s.traps.map(t=>t[0])]};
  }
  function beats(cards, target, wf=false, kill=5) {
    if (!cards.length || new Set(cards.filter(n=>n<16)).size>1) return false;
    if (!target) return true;
    if (wf && target.length===1 && cards.every(n=>n===15) &&
      ((target[0]===17 && cards.length===3) || (target[0]===18 && cards.length===kill))) return true;
    if (cards.length!==target.length) return false;
    const prev=target.slice().sort(sort);
    return cards.slice().sort(sort).every((n,i)=>n>prev[i]);
  }
  function error(v,cards) {
    if (v.phase!=='play') return '先确定身份';
    if (!Array.isArray(cards)) return '请选择手牌';
    if (!cards.length) return v.top?'':'领出必须出牌';
    const counts=grouped(v.hand);
    if (cards.some(n=>!Number.isInteger(n) || !counts[n]--)) return '手中没有这么多牌';
    if (v.wf && cards.includes(3) && (v.hand.length!==1 || v.top)) return '3 要留到最后单独领出';
    if (new Set(cards.filter(n=>n<16)).size>1) return '普通牌只选一种点数，可挂王';
    if (!beats(cards,v.top?.cards,v.wf,v.kill)) return '须同张数，逐张压过桌面';
    return '';
  }
  // Enumerate combinations by multiplicity, never permutations of suits.
  function plays(v) {
    if (v.phase!=='play') return [];
    const counts=grouped(v.hand), result=[], size=v.top?.cards.length;
    const bases=Object.keys(counts).map(Number).filter(n=>n<=15 && n!==3);
    if (counts[3] && v.hand.length===1 && !size) return [[3]];
    const flowers=[16,17,18].filter(n=>counts[n]);
    function add(hand,index) {
      if (index===flowers.length) {
        if (hand.length && beats(hand,v.top?.cards,v.wf,v.kill)) result.push(hand);
        return;
      }
      const r=flowers[index];
      for (let k=0;k<=counts[r] && (!size || hand.length+k<=size);k++)
        add(hand.concat(Array(k).fill(r)),index+1);
    }
    add([],0);
    for (const r of bases) for (let k=1;k<=counts[r];k++) add(Array(k).fill(r),0);
    return result;
  }
  const camp = r=>r==='未明'?0:r==='革命党'?-1:1;
  function friend(v,i) { return camp(v.roles[v.seat])*camp(v.roles[i])===1; }
  function options(v) {
    const counts=grouped(v.hand);
    const threat=v.counts.some((n,i)=>!v.gone.includes(i) && i!==v.seat && !friend(v,i) && n<=4);
    const left=v.hand.length-Number(v.wf);
    const priority=cards=>{
      const base=cards[0], n=cards.length, high=cards.filter(r=>r>=16).length;
      const split=base<16 && n-high<counts[base];
      const finish=n===left;
      const power=cards.reduce((a,x)=>a+x,0)/n;
      if (finish) return -500;
      if (!v.top) {
        // In 憋三 keep a strong final attack instead of exposing the 3 early.
        const reserve=v.wf && high && cards.at(-1)===v.hand.at(-1) && left<=9;
        return base-2.1*n+high*(left<=6?1:6)+(split?8:0)+(reserve?18:0);
      }
      return power*(threat?-1:1)+(split?(threat?1:4):0)+high*(threat?0:4);
    };
    return plays(v).map(cards=>({cards,p:priority(cards)})).sort((a,b)=>a.p-b.p).map(m=>m.cards);
  }
  function decide(v) {
    const strength=v.hand.reduce((a,n)=>a+(n>=16?3:n===15?1.5:n===14?0.4:0),0);
    if (v.phase==='call') {
      if (!v.must && strength<6) return -1;
      return v.calls.find(c=>v.hand.filter(r=>r===rank(c)).length<=4) ?? v.calls[0];
    }
    if (v.phase==='protect') return strength>=(v.wf?15:14);
    if (v.phase==='vote') return strength>=12.5;
    const best=options(v)[0];
    if (!best) return [];
    if (v.top && friend(v,v.top.by)) {
      if (v.counts[v.top.by]<=5) return [];
      if (best.length<v.hand.length-Number(v.wf) && (best.at(-1)>=14 || v.top.cards[0]>=11)) return [];
    }
    if (v.wf && v.top && best.length<v.hand.length-1 && v.counts[v.top.by]>5 &&
        best.at(-1)>=17 && best.at(-1)===v.hand.at(-1) && v.hand.at(-2)<17) return [];
    return best;
  }
  function score(order,e,g,open,traps=[],bonus=false) {
    const mult=open?2:1, pos=i=>order.indexOf(i)+1;
    const unit=e===g ? [4,1,0,-1,-4][pos(e)-1] : 6-pos(e)-pos(g);
    const base=seats.map(i=>(i===e?(e===g?4:2):i===g?1:-1)*unit*mult || 0);
    const delta=base.slice();
    if (bonus) for (const [a,b] of traps) { delta[a]--; delta[b]++; }
    return {delta,base,unit,mult};
  }
  function settle(s) {
    s.phase='done';s.shown=true;s.turn=-1;s.top=null;
    const order=s.out.concat(seats.filter(i=>live(s,i)),s.traps.map(t=>t[0]).reverse());
    const e=s.emperor,g=s.guard;
    const result=score(order,e,g,s.open,s.traps,s.wf && s.config.bonus);
    Object.assign(s,result,{order});
    s.total=s.total.map((n,i)=>n+s.delta[i]);
    s.ledger.push(s.delta.slice());
    s.log.push(order.map(i=>names[i]).join(' · '));
    if (s.round===s.config.rounds) return;
    if (!s.wf) s.debts=[[order[4],order[0],'名次贡'],[order[3],order[1],'名次贡']];
    else {
      s.debts=s.traps.map(([a,b])=>[a,b,'闷贡']);
      if (s.unit) {
        const rev=seats.filter(i=>i!==e && i!==g);
        rev.forEach((i,k)=>{
          const receivers=e===g?[e]:s.open?[e,g]:[k===2?g:e];
          for (const royal of receivers) s.debts.push(s.unit>0?[i,royal,'落贡']:[royal,i,'落贡']);
        });
      }
    }
  }
  function live(s,i) { return !s.out.includes(i) && !s.traps.some(t=>t[0]===i); }
  function play(s,cards) {
    const i=s.turn,h=s.hands[i];
    check(!error(view(s,i),cards));
    (s.front??=[])[i]=cards.slice();
    if (cards.length) {
      const ids=[];
      for (const n of cards) {
        let k=h.findIndex(c=>rank(c,s.special)===n && c!==208 && c!==212);
        if (k<0) k=h.findIndex(c=>rank(c,s.special)===n);
        ids.push(h.splice(k,1)[0]);
      }
      if (!s.shown && ids.includes(s.wf?s.special:208)) {
        s.shown=true;
        s.log.push(names[i]+'打出侍卫牌 · 身份揭晓');
      }
      s.last[i]=describe(cards);
      s.log.push(names[i]+'　'+s.last[i]);
      s.played.push(...cards);
      if (s.wf && s.top && s.hands[s.top.by].length===1 && live(s,s.top.by)) {
        s.traps.push([s.top.by,i]);
        s.log.push(names[i]+'闷住'+names[s.top.by]+'的 3');
      }
      if (!h.length) {
        s.out.push(i);
        s.log.push(names[i]+'走'+titles[s.out.length-1]);
      }
      s.top={by:i,cards:cards.slice().sort(sort)};
      if (seats.filter(k=>live(s,k)).length<=1) return settle(s);
    } else {
      s.last[i]='过';s.log.push(names[i]+'　过');
    }
    // A pass expires on the next raise. Crossing the last leader closes the trick,
    // even if that seat already finished or got trapped.
    for (let k=1;k<=5;k++) {
      const j=(i+k)%5;
      if (j===s.top.by || s.top.cards[0]===3) {
        s.top=null;s.trick++;s.last.fill('');
        for (let t=0;t<5;t++) if (live(s,(j+t)%5)) {
          s.turn=(j+t)%5;
          s.log.push('第 '+s.trick+' 轮 · '+names[s.turn]+'领出');
          return;
        }
      }
      if (live(s,j)) { s.turn=j; return; }
    }
    check(false);
  }
  function step(s,action,votes) {
    if (s.phase==='done') {
      check(action==='next' && s.round<s.config.rounds);
      deal(s);
    } else if (s.phase==='call') {
      const h=s.hands[s.emperor];
      if (action===-1) {
        check(s.passes<5);abdicate(s);seek(s);
      } else {
        check(calls(h).includes(action));
        s.called=action;
        s.special=[action,action+1,action+2,action+3].find(c=>!h.includes(c)) ?? action+3;
        s.guard=s.hands.findIndex(hand=>hand.includes(s.special));
        protect(s);
      }
    } else if (s.phase==='protect') {
      check(typeof action==='boolean');
      s.open=action;
      if (action) start(s);
      else {
        s.phase='vote';
        s.turn=role(s,0)==='革命党'?0:-1;
      }
    } else if (s.phase==='vote') {
      check(typeof action==='boolean' && (!action || s.turn===0));
      if(votes)check(seats.every(i=>role(s,i)!=='革命党'||typeof votes[i]==='boolean'));
      s.revolt=seats.filter(i=>role(s,i)==='革命党' && (votes?votes[i]:i===0?action:decide(view(s,i))));
      s.open=s.revolt.length>=2;
      s.log.push((s.revolt.map(i=>names[i]).join('、')||'无人')+'响应革命'+(s.open?'，迫使亮保':'，未达两票'));
      start(s);
    } else play(s,action);
    s.history.push(Array.isArray(action)?action.slice():action);
    return s;
  }
  function auto(s) {
    check(s.phase!=='done');
    return step(s,s.turn<0?false:decide(view(s,s.turn)));
  }
  // Replay validated actions from the shuffle seed. Never trust stored hands or totals.
  function save(s) { return JSON.stringify([1,s.config,s.seed,s.history]); }
  function load(raw) {
    check(typeof raw==='string' && raw.length<120000);
    const [v,c,seed,moves]=JSON.parse(raw);
    check(v===1 && c && Object.keys(c).sort().join()==='bonus,kill,rounds,table' &&
      Number.isInteger(seed) && Array.isArray(moves) && moves.length<6000);
    const s=create(c,seed);
    for (const a of moves) step(s,a);
    check(save(s)===raw);
    return s;
  }
  return {create,step,auto,view,plays,options,decide,save,load,score,error,beats,rank,
    face,suit,label,describe,grouped,publicRole,role,names,titles,seats};
});
