'use strict';
(() => {
  const rank = c => c % 13 + 1, suit = c => Math.floor(c / 13);
  const value = c => Math.min(10, rank(c));
  const points = cards => cards.reduce((n,c) => n + value(c), 0);
  const numeric = (a,b) => a-b;
  const card = c => Number.isInteger(c) && c>=0 && c<52;
  const valid = (a,n) => Array.isArray(a) && a.length===n && a.every(card) && new Set(a).size===n;
  function check(ok) { if (!ok) throw new Error('无效的牌局或操作'); }
  function shuffle(random=Math.random) {
    const deck = Array.from({length:52},(_,i)=>i);
    for (let i=51;i>0;i--) {
      const j=Math.floor(random()*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck;
  }
  const set = a => rank(a[0])===rank(a[1]);

  // One bit per hand position. Include subruns and triples from quads
  // because the leftover cards can belong to a second meld.
  function layouts(hand) {
    const h=hand.slice().sort(numeric), candidates=[];
    const add=ids=>candidates.push({mask:ids.reduce((m,i)=>m|(1<<i),0),cards:ids.map(i=>h[i])});
    for (let i=0;i<h.length;i++) {
      const run=[i], same=[i];
      for(let j=i+1;j<h.length;j++) {
        if(rank(h[i])===rank(h[j])) same.push(j);
        if(suit(h[i])===suit(h[j]) && h[j]===h[i]+run.length) {
          run.push(j);
          if(run.length>=3) add(run);
        }
      }
      if (same.length>=3) add(same);
      if (same.length===4) for(let j=1;j<4;j++) add(same.filter((_,k)=>k!==j));
    }
    let min=Infinity, results=[];
    function visit(start,used,melds) {
      const dead=h.filter((_,i)=>!(used&(1<<i))), cost=points(dead);
      if(cost<min) { min=cost; results=[]; }
      if(cost===min) results.push({melds,dead,cost});
      for(let j=start;j<candidates.length;j++) {
        const g=candidates[j];
        if(!(g.mask&used)) visit(j+1,used|g.mask,[...melds,g.cards]);
      }
    }
    visit(0,0,[]);
    return results.sort((a,b)=>a.melds.length-b.melds.length);
  }
  const best = hand => layouts(hand)[0];
  function defend(hand,targets) {
    // Enumerate legal end extensions in order. Solve the residual hand
    // afresh at every leaf, allowing the defender to break their own meld.
    let answer=null;
    function visit(i,left,off) {
      if(i===targets.length) {
        const x=best(left);
        if(!answer || x.cost<answer.cost || (x.cost===answer.cost && off.length<answer.off.length))
          answer={...x,off};
        return;
      }
      const g=targets[i], lo=g[0], hi=g.at(-1);
      const options=[[]];
      if(set(g)) {
        for(const c of left) if(rank(c)===rank(lo)) options.push([c]);
      } else {
        const low=[];
        for(let c=lo-1;suit(c)===suit(lo)&&left.includes(c);c--) low.push(c);
        for(let n=0;n<=low.length;n++) {
          const cards=low.slice(0,n);
          if(n) options.push(cards.slice());
          for(let c=hi+1;suit(c)===suit(hi)&&left.includes(c);c++) {
            cards.push(c);
            options.push(cards.slice());
          }
        }
      }
      for(const cards of options)
        visit(i+1,left.filter(c=>!cards.includes(c)),off.concat(cards.map(c=>({c,to:i}))));
    }
    visit(0,hand,[]);
    return answer;
  }
  function settle(hands,who,choice=0) {
    const own=layouts(hands[who])[choice];
    check(own && own.cost<=10);
    const gin=own.cost===0, other=defend(hands[1-who],gin?[]:own.melds);
    const diff=other.cost-own.cost, cut=!gin && diff<=0;
    const sides=[];
    sides[who]={...own,off:[]};
    sides[1-who]=other;
    return {sides,who,winner:cut?1-who:who,kind:gin?'gin':cut?'cut':'knock',
      score:Math.abs(diff)+(gin||cut?25:0)};
  }
  function start(mode='quick',deck=shuffle(),history=[],first=history.length%2) {
    check(['quick','match'].includes(mode) && valid(deck,52));
    const scores=[0,0];
    for (const r of history) if(r.winner!==-1) scores[r.winner]+=r.score;
    check([0,1].includes(first) && (mode==='quick'||first===history.length%2));
    return {mode,history,scores,first,deck:deck.slice(),hands:[deck.slice(0,10),deck.slice(10,20)],
      pile:[deck[20]],stock:deck.slice(21),turn:first,phase:'offer',drawn:null,blocked:null,
      moves:[],turns:0,result:null};
  }
  const over = s => !!s.result && (s.mode==='quick'||Math.max(...s.scores)>=100);
  function next(s,deck=shuffle()) {
    check(s.result && !over(s));
    const {winner,kind,score}=s.result;
    return start(s.mode,deck,[...s.history,{winner,kind,score}]);
  }
  function allowed(s) {
    switch(s.phase) {
      case 'offer':case 'reply':return ['take','pass'];
      case 'forced':return ['stock'];
      case 'draw':return ['stock','take'];
      case 'discard':return ['drop','knock'];
      default:return [];
    }
  }
  function play(s,action,c=null,choice=0) {
    check(allowed(s).includes(action));
    const who=s.turn, h=s.hands[who];
    if(action==='pass') {
      s.phase=s.phase==='offer'?'reply':'forced';
      s.turn=1-who;
      c=null;
    } else if(action==='stock'||action==='take') {
      c=(action==='stock'?s.stock:s.pile).pop();
      s.drawn=c;
      s.blocked=action==='take'?c:null;
      h.push(c);
      s.phase='discard';
    } else {
      check(h.includes(c) && c!==s.blocked);
      const after=h.filter(x=>x!==c);
      const hands=s.hands.slice();
      hands[who]=after;
      if(action==='knock') {
        s.result=settle(hands,who,choice);
        s.scores[s.result.winner]+=s.result.score;
      } else if(s.stock.length<=2 || s.turns>=99) {
        s.result={winner:-1,kind:'draw',who:null,score:0,sides:hands.map(a=>({...best(a),off:[]}))};
      }
      s.hands=hands;
      (s.front??=[])[who]=[c];
      s.pile.push(c);
      s.drawn=s.blocked=null;
      s.turns++;
      s.turn=1-who;
      s.phase=s.result?'end':'draw';
    }
    s.moves.push({who,action,c,choice:action==='knock'?choice:0});
    return s;
  }

  // Decisions only receive this player's hand and information seen at the table.
  function view(s) {
    return {hand:s.hands[s.turn].slice(),top:s.pile.at(-1),left:s.stock.length,
      blocked:s.blocked,phase:s.phase,turns:s.turns,who:s.turn,scores:s.scores.slice(),
      moves:s.moves.map(m=>m.who!==s.turn && m.action==='stock'?{...m,c:null}:{...m})};
  }
  const link=(x,y)=>rank(x)===rank(y)?2:suit(x)===suit(y)?Math.max(0,3-Math.abs(x-y)):0;
  function options(v) {
    const known=new Set(), buried=new Set();
    for(const m of v.moves) {
      if(m.action==='take') {
        buried.delete(m.c);
        if(m.who!==v.who) known.add(m.c);
      } else if(m.action==='drop'||m.action==='knock') {
        buried.add(m.c);
        known.delete(m.c);
      }
    }
    const list=[];
    for(const c of v.hand) {
      if(c===v.blocked) continue;
      const after=v.hand.filter(x=>x!==c), layout=best(after);
      const risk=Array.from(known).reduce((n,y)=>n+link(c,y),0);
      let chances=0;
      for(let x=0;x<52;x++) {
        if(v.hand.includes(x)||known.has(x)||buried.has(x)||x===v.top) continue;
        const matches=layout.dead.filter(y=>link(x,y));
        if(matches.some(y=>matches.some(z=>y!==z && link(y,z) &&
           (rank(x)===rank(y) ? rank(x)===rank(z) : suit(x)===suit(z) && suit(x)===suit(y))))) chances++;
      }
      const weight=layout.cost+risk*1.7-chances*(v.left>10?1.8:0.6);
      list.push({c,layout,risk,chances,weight});
    }
    return list.sort((a,b)=>a.weight-b.weight||b.c-a.c);
  }
  function decide(v) {
    if(v.phase==='forced') return ['stock'];
    if(v.phase!=='discard') {
      const before=best(v.hand);
      const pick=options({...v,hand:[...v.hand,v.top],blocked:v.top})[0];
      const makes=pick.layout.melds.some(g=>g.includes(v.top));
      const gain=before.cost-pick.layout.cost;
      if(makes && gain>0 || gain>=5 && pick.chances>=2 && v.turns<24 || pick.layout.cost===0)
        return ['take'];
      return [v.phase==='draw'?'stock':'pass'];
    }
    const choices=options(v);
    const safe=choices.reduce((a,b)=>a.layout.cost<=b.layout.cost?a:b);
    const limit=v.turns<10?10:v.turns<22?7:4;
    if(safe.layout.cost<=limit || (v.left<=2 && safe.layout.cost<=10)) return ['knock',safe.c];
    return ['drop',choices[0].c];
  }

  // Rebuild from the deal and a bounded action log. Never trust cached hands,
  // turn flags, totals or results on disk.
  function pack(s) {
    const {mode,history,deck,moves,first}=s;
    return {version:1,mode,history,deck,first,moves:moves.map(m=>[m.action,m.c,m.choice])};
  }
  function restore(data,mode) {
    check(data?.version===1 && data.mode===mode && Array.isArray(data.history) &&
      (mode==='match' || !data.history.length) && Array.isArray(data.moves) && data.moves.length<=202);
    const totals=[0,0];
    const history=data.history.map(({winner,score,kind})=>{
      check(Math.max(...totals)<100);
      if(kind==='draw') check(winner===-1 && score===0);
      else {
        check([0,1].includes(winner) && Number.isInteger(score) &&
          ((kind==='knock' && score>=1 && score<=99) || (kind==='gin' && score>=25 && score<=125)
          || (kind==='cut' && score>=25 && score<=35)));
        totals[winner]+=score;
      }
      return {winner,score,kind};
    });
    check(valid(data.deck,52) && [0,1].includes(data.first));
    const s=start(mode,data.deck,history,data.first);
    for(const [action,c,choice] of data.moves) {
      check((c===null || card(c)) && Number.isInteger(choice) && choice>=0);
      play(s,action,c,choice);
      check(s.moves.at(-1).c===c && s.moves.at(-1).choice===choice);
    }
    return s;
  }
  // Keep the active game in memory even if the browser denies storage.
  function records(getStorage,onError) {
    function load(key) {
      let raw;
      try { raw=getStorage().getItem('gin.'+key); }
      catch { onError('read',key);return null; }
      if(key==='mute') return raw==='true';
      if(raw===null) return null;
      try { return restore(JSON.parse(raw),key); }
      catch { onError('corrupt',key);return null; }
    }
    function save(key,data) {
      try {getStorage().setItem('gin.'+key,JSON.stringify(data));return true;}
      catch {onError('write',key);return false;}
    }
    return {load,save};
  }
  const api={rank,suit,value,points,shuffle,layouts,best,defend,settle,start,over,next,allowed,
    play,view,options,decide,pack,restore,records};
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  else window.Gin=api;
})();
