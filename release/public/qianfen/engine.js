'use strict';
// Cards of one rank are interchangeable. A move is an array of ranks, [] passes.
(function (root) {
  const tables = {
    quick: {name:'两副快桌', packs:2, remove:[3,4,6,7], bottom:0, bonus:30, unit:10, minimum:4, onWin:true, bridge:true, special:false},
    river: {name:'长沙 · 湘江', packs:3, remove:[3,4], bottom:6, bonus:60, unit:20, minimum:6, onWin:false, bridge:false, special:false},
    lake: {name:'岳阳 · 洞庭', packs:3, remove:[3,4,6,7], bottom:0, bonus:40, unit:10, minimum:5, onWin:true, bridge:true, special:true}
  };
  const ranks = [3,4,5,6,7,8,9,10,11,12,13,14,15];
  for (const t of Object.values(tables)) {
    t.ranks = ranks.filter(r=>!t.remove.includes(r));
    t.size = (t.packs*4*t.ranks.length-t.bottom)/3;
  }
  const label = r=>({11:'J',12:'Q',13:'K',14:'A',15:'2'}[r] || String(r));
  const points = cards=>cards.reduce((n,r)=>n+(r===5?5:r===10||r===13?10:0),0);
  const count = (a,r)=>a.filter(x=>x===r).length;
  const ascending = (a,b)=>a-b;
  function shape(cards,t) {
    if (!Array.isArray(cards)||!cards.length||!cards.every(r=>t.ranks.includes(r))) return null;
    const sorted = cards.slice().sort(ascending), n=sorted.length;
    const keys = [...new Set(sorted)], high=keys.at(-1);
    const result=(kind,power=0)=>({kind,high,n,power,cards:sorted});
    if (keys.length===1) return n<=t.packs*4?result(['','单张','对子','三张'][n]||'炸弹',n>=4?2:0):null;
    if (t.special && sorted.join()==='5,10,13') return result('五十K',1);
    const width = n/keys.length;
    if (high===15 || ![1,2,3].includes(width) || keys.length<[0,5,3,2][width]) return null;
    if (keys.some(k=>count(sorted,k)!==width)) return null;
    const order=t.bridge?t.ranks:ranks;
    if (order.indexOf(high)-order.indexOf(keys[0])+1!==keys.length) return null;
    return result(['','顺子','连对','连三'][width]);
  }
  function beats(a,b) {
    if (!a) return false;
    if (!b) return true;
    if (a.power!==b.power) return a.power>b.power;
    if (a.power===2 && a.n!==b.n) return a.n>b.n;
    return a.kind===b.kind && a.n===b.n && a.high>b.high;
  }
  function legal(hand,t,top=null) {
    const list=[], counts=t.ranks.map(r=>count(hand,r));
    function offer(a) {
      const m=shape(a,t);
      if (beats(m,top)) list.push(m);
    }
    t.ranks.forEach((r,i)=>{
      for (let n=1;n<=counts[i];n++) offer(Array(n).fill(r));
      for (let w=1;w<=3;w++) {
        const run=[];
        for (let j=i;j<t.ranks.length-1 && counts[j]>=w;j++) {
          run.push(...Array(w).fill(t.ranks[j]));
          if (j-i+1>=[0,5,3,2][w]) offer(run);
        }
      }
    });
    if (t.special && [5,10,13].every(r=>hand.includes(r))) offer([5,10,13]);
    return list;
  }
  function bombValue(m,t) {
    return m?.power===2 && m.n>=t.minimum?(m.n-t.minimum+1)*t.unit:0;
  }
  function random(seed) {
    let x=seed>>>0;
    return ()=>{ x=(Math.imul(1664525,x)+1013904223)>>>0; return x/4294967296; };
  }
  function deal(g) {
    g.front=[];
    const t=tables[g.table], deck=[];
    for(let i=0;i<t.packs*4;i++) deck.push(...t.ranks);
    const rand=random(g.seed+Math.imul(g.history.length,2654435761));
    for(let i=deck.length-1;i>0;i--) {
      const j=Math.floor(rand()*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    const turn=g.history.at(-1)?.order[0]??0;
    Object.assign(g,{hands:[0,1,2].map(i=>deck.slice(i*t.size,(i+1)*t.size).sort(ascending)),
      bottom:deck.slice(t.size*3), turn, order:[], captures:[0,0,0], bombs:[0,0,0], pot:0,
      top:null, owner:null, passes:0, trick:1, log:[], last:null, phase:'play'});
  }
  function start(table='quick',target=0,seed=Math.floor(Math.random()*4294967296),people=1) {
    if (!Object.hasOwn(tables,table)||typeof table!=='string'||![0,1000].includes(target)||
        ![1,2,3].includes(people)||!Number.isInteger(seed)||seed<0||seed>4294967295) throw Error('开局参数有误');
    const g={table,target,seed,people,history:[],scores:[0,0,0],actions:[]};
    deal(g);
    return g;
  }
  function award(g,id,m) {
    const value=bombValue(m,tables[g.table]);
    if (value) g.bombs.forEach((_,i)=>g.bombs[i]+=i===id?2*value:-value);
    return value;
  }
  function collect(g) {
    const {owner,pot,top}=g;
    const bomb=tables[g.table].onWin?award(g,owner,top):0;
    g.captures[owner]+=pot;
    g.last={owner,pot,top,bomb,trick:g.trick};
    g.log.push(g.last);
    g.trick++;
    g.top=null;
    g.owner=null;
    g.passes=g.pot=0;
    g.turn=g.hands[owner].length?owner:nextSeat(g,owner);
  }
  function settle(g) {
    const t=tables[g.table], tail=g.hands.findIndex(h=>h.length);
    g.order.push(tail);
    const extras=points(g.hands[tail])+points(g.bottom);
    const rows=g.scores.map((before,i)=>{
      const rank=t.bonus*(1-g.order.indexOf(i)), extra=i===g.order[0]?extras:0;
      const caught=g.captures[i], bomb=g.bombs[i], gain=caught+bomb+rank+extra;
      return {before,caught,bomb,rank,extra,gain,total:before+gain};
    });
    g.scores=rows.map(x=>x.total);
    const standings=[...g.order].sort((a,b)=>g.scores[b]-g.scores[a]);
    g.history.push({rows,order:g.order.slice(),standings,tail:points(g.hands[tail]),bottom:points(g.bottom)});
    g.phase=!g.target||Math.max(...g.scores)>=g.target?'over':'between';
  }
  function nextSeat(g,id) {
    for(let n=1;n<=3;n++) if(g.hands[(id+n)%3].length) return (id+n)%3;
    throw Error('无可用座位');
  }
  function act(g,cards) {
    if(g.phase!=='play'||!Array.isArray(cards)) throw Error('行动无效');
    const id=g.turn, t=tables[g.table], hand=g.hands[id].slice();
    if(!cards.length) {
      if(!g.top) throw Error('领出不能过');
      g.log.push({id,pass:true,trick:g.trick});
      g.passes++;
      const need=g.hands.filter((h,i)=>h.length&&i!==g.owner).length;
      if(g.passes===need) collect(g);
      else g.turn=nextSeat(g,id);
    } else {
      const m=shape(cards,t);
      if(!beats(m,g.top)) throw Error('牌型或大小不符');
      for(const r of cards) {
        const pos=hand.indexOf(r);
        if(pos<0) throw Error('手牌不足');
        hand.splice(pos,1);
      }
      g.hands[id]=hand;
      g.passes=0;
      g.top=m;
      g.owner=id;
      g.pot+=points(cards);
      const bomb=t.onWin?0:award(g,id,m);
      if(!hand.length) g.order.push(id);
      g.log.push({id,m,trick:g.trick,bomb,place:hand.length?0:g.order.length});
      if(g.order.length===2) {collect(g);settle(g);}
      else g.turn=nextSeat(g,id);
    }
    (g.front??=[])[id]=cards.slice();
    g.actions.push(cards.slice());
    return g;
  }
  function next(g) {
    if(g.phase!=='between') throw Error('不能续局');
    g.actions.push(null);
    deal(g);
    return g;
  }
  // The decision boundary deliberately excludes deck order, seed and all other hands.
  function view(g) {
    return {hand:g.hands[g.turn].slice(),table:g.table,top:g.top,pot:g.pot,
      rivals:g.hands.map((h,i)=>i===g.turn?0:h.length).filter(Boolean)};
  }
  function ranked({hand,table,top,pot,rivals}) {
    const t=tables[table], choices=legal(hand,t,top);
    const danger=Math.min(...rivals)<=3;
    const counts=Object.fromEntries(t.ranks.map(r=>[r,count(hand,r)]));
    function utility(m) {
      if(m.n===hand.length) return 10000;
      const loss=[...new Set(m.cards)].reduce((a,r)=>{
        const rest=counts[r]-count(m.cards,r);
        return a+(rest===0?0:counts[r]>=4?23:rest===1?5:2);
      },0);
      let score=m.n*3-loss-m.high*.55-points(m.cards)*.35;
      if(m.power===2) score+=bombValue(m,t)*.35-(top?20:13)-(m.n-4)*2;
      if(m.power===1) score-=9;
      if(top && pot>=20) score+=m.high*.9+(m.power?pot*.65:0);
      if(danger) score+=m.n===1&&!top?-30:m.high*.65;
      return score;
    }
    return choices.map(m=>({m,s:utility(m)})).sort((a,b)=>b.s-a.s).map(x=>x.m);
  }
  function choose(v) {
    const best=ranked(v)[0];
    if(!best) return [];
    if(v.top && best.n<v.hand.length && Math.min(...v.rivals)>4 && v.hand.length>7) {
      if(best.power && v.pot<15 && !v.top.power) return [];
      if(!best.power && v.pot<10 && (points(best.cards)>=10 ||
          best.cards.some(r=>count(v.hand,r)>=4))) return [];
    }
    return best.cards;
  }
  function save(g) {
    const {table,target,people,seed,actions}=g;
    const body=JSON.stringify([1,table,target,people,seed,actions]);
    let sum=0;
    for(const c of body) sum=(Math.imul(31,sum)+c.charCodeAt(0))>>>0;
    return JSON.stringify([body,sum]);
  }
  function restore(raw) {
    try {
      if(typeof raw!=='string'||raw.length>100000) return null;
      const [body]=JSON.parse(raw);
      const [version,table,target,people,seed,actions]=JSON.parse(body);
      if(version!==1||!Array.isArray(actions)||actions.length>5000) return null;
      const g=start(table,target,seed,people);
      if(save({...g,actions})!==raw) return null;
      for(const a of actions) {
        if(a===null) next(g);
        else act(g,a);
      }
      return g;
    } catch {return null;}
  }
  const api={tables,start,next,shape,beats,legal,act,view,ranked,choose,points,bombValue,label,save,restore};
  if(typeof module!=='undefined') module.exports=api;
  else root.Qianfen=api;
})(globalThis);
