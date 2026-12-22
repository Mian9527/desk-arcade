'use strict';
(function (root) {
  const tables = {
    classic: {name:'经典争上游', n:4, rounds:5, run:5, pair:2},
    lane: {name:'上海争上游 · 自定', n:3, rounds:5, run:3, pair:3},
    hai: {name:'上海 · 大怪路子', n:6, rounds:3}
  };
  const range = n => Array.from({length:n}, (_,i)=>i);
  const rank = c => Math.floor((c%54)/4)+2 + Number(c%54===53);
  const suit = c => c%54%4;
  const face = r => ['','','2','3','4','5','6','7','8','9','10','J','Q','K','A','小王','大王'][r];
  const label = c => (rank(c)>14?'':'♠♥♣♦'[suit(c)])+face(rank(c));
  const value = (r,level) => r>14 ? r+1 : r===level ? 15 : r;
  const weight = (c,level) => value(rank(c),level);
  const order = (a,b)=>a-b;
  const unique = a => new Set(a).size===a.length;
  const form = (cards,type,key,tier=0) => ({cards:[...cards],type,key,tier});
  const runs = range(10).map(i=>range(5).map(j=>i+j+1===1?14:i+j+1));

  function local(cards,mode){
    const ranks = cards.map(rank);
    const n = cards.length;
    const keys = [...new Set(ranks)].sort(order);
    if(keys.length===1) return form(cards,['','单张','对子','三张','炸弹'][n],weight(cards[0],2),n===4?2:0);
    if(mode==='lane' && n===2 && keys[0]===15) return form(cards,'双王',16,3);
    const copies = n/keys.length;
    if(keys[0]<3 || keys.at(-1)>14 || keys.at(-1)-keys[0]+1!==keys.length ||
        !keys.every(r=>ranks.filter(x=>x===r).length===copies)) return null;
    const t=tables[mode];
    if(copies===1 && n>=t.run){
      const flush = mode==='lane' && cards.every(c=>suit(c)===suit(cards[0]));
      return form(cards,flush?'同花顺':'顺子',keys.at(-1),flush?1:0);
    }
    if(copies===2 && keys.length>=t.pair) return form(cards,'连对',keys.at(-1));
    if(copies===3) return form(cards,'连三',keys.at(-1));
    return null;
  }

  // Wild cards fill the lowest possible straight. For competing five-card
  // families test strongest first. A flush uses all five ranks to break ties.
  function shanghai(cards,level){
    const n=cards.length;
    if(n===1) return form(cards,'单张',weight(cards[0],level));
    if(![2,3,5].includes(n)) return null;
    const naturals=cards.filter(c=>rank(c)<15);
    const ranks=naturals.map(rank), keys=[...new Set(ranks)];
    const wild=n-naturals.length;
    if(keys.length<=1) return form(cards,n===5?'五同':n===3?'三张':'对子',value(keys[0]??15,level),n===5?6:0);
    if(n!==5) return null;
    const flush=naturals.every(c=>suit(c)===suit(naturals[0]));
    const straight=keys.length===ranks.length ? runs.find(row=>keys.every(r=>row.includes(r))) : null;
    if(straight && flush) return form(cards,'同花顺',straight[4],5);
    if(keys.length===2){
      const opts=keys.map(r=>({key:value(r,level),count:ranks.filter(x=>x===r).length}))
        .sort((a,b)=>b.count-a.count||b.key-a.key);
      if(opts[0].count+wild>=4) return form(cards,'四带一',opts[0].key,4);
      return form(cards,'三带对',opts[0].key,3);
    }
    if(flush){
      const key=ranks.map(r=>value(r,level)).sort((a,b)=>b-a)
        .concat(Array(wild).fill(0)).reduce((a,b)=>a*18+b,0);
      return form(cards,'同花',key,2);
    }
    return straight?form(cards,'杂顺',straight[4],1):null;
  }
  function read(cards,mode,level=2){
    if(!Array.isArray(cards)||!cards.length||!unique(cards)||
       cards.some(c=>!Number.isInteger(c)||c<0||c>=(mode==='hai'?162:54))) return null;
    return mode==='hai'?shanghai(cards,level):local(cards,mode);
  }
  function beats(a,b,mode,reverse=false){
    if(!a) return false;
    if(!b) return true;
    if(mode!=='hai' && a.tier!==b.tier && Math.max(a.tier,b.tier)>=2) return a.tier>b.tier;
    if(a.cards.length!==b.cards.length) return false;
    if(a.tier!==b.tier) return a.tier>b.tier && (mode==='hai'||b.type==='顺子');
    if(a.type!==b.type) return false;
    if(reverse && a.key<=15 && b.key<=15) return a.key<b.key;
    return a.key>b.key;
  }

  function groups(hand){
    const g=range(17).map(()=>[]);
    for(const c of hand) g[rank(c)].push(c);
    return g;
  }
  function enumerateLocal(hand,mode,g,emit){
    for(const row of g) for(let n=1;n<=row.length;n++) emit(row.slice(0,n));
    if(mode==='lane' && g[15].length && g[16].length) emit([...g[15],...g[16]]);
    for(let size=1;size<=3;size++){
      const min=[0,tables[mode].run,tables[mode].pair,2][size];
      for(let lo=3;lo+min-1<=14;lo++){
        const row=[];
        for(let hi=lo;hi<=14 && g[hi].length>=size;hi++){
          row.push(...g[hi].slice(0,size));
          if(hi-lo+1<min) continue;
          emit(row);
          if(mode==='lane' && size===1){
            for(let s=0;s<4;s++){
              const flush=row.map(c=>g[rank(c)].find(x=>suit(x)===s));
              if(!flush.includes(undefined)) emit(flush);
            }
            if(row.every(c=>suit(c)===suit(row[0]))){
              const mix=row.map(c=>g[rank(c)].find(x=>suit(x)!==suit(c)));
              const i=mix.findIndex(c=>c!==undefined);
              if(i>=0) emit(row.map((c,j)=>i===j?mix[i]:c));
            }
          }
        }
      }
    }
  }
  function choose(pool,n,emit,picked=[],i=0){
    if(!n){emit(picked);return}
    for(;i<=pool.length-n;i++){
      picked.push(pool[i]);
      choose(pool,n-1,emit,picked,i+1);
      picked.pop();
    }
  }
  // Build candidates by family instead of checking every five-card subset.
  function enumerateHai(hand,g,target,emit){
    if(!target || target===1) hand.forEach(c=>emit([c]));
    if(target===1) return;
    const wild=g[15].concat(g[16]);
    const rows=g.slice(2,15).filter(r=>r.length);
    for(const size of [2,3,5]){
      if(target && size!==target) continue;
      for(let w=0;w<=Math.min(size,wild.length);w++){
        const count=size-w, extra=wild.slice(0,w);
        if(!count){emit(extra);continue}
        for(const a of rows){
          if(a.length>=count) emit(a.slice(0,count).concat(extra));
          if(size===5) for(const b of rows){
            if(a===b) continue;
            for(let i=1;i<count && i<=a.length;i++){
              if(b.length>=count-i) emit(a.slice(0,i).concat(b.slice(0,count-i),extra));
            }
          }
        }
        if(size!==5 || count<3) continue;
        for(const run of runs){
          choose(run.filter(r=>g[r].length),count,rs=>emit(rs.map(r=>g[r][0]).concat(extra)));
        }
        for(let s=0;s<4;s++){
          const suited=hand.filter(c=>rank(c)<15 && suit(c)===s);
          choose(suited,count,cs=>emit(cs.concat(extra)));
        }
      }
    }
  }
  function options(v){
    const {hand,mode,level,top,reverse}=v;
    if(v.giving) return hand.map(c=>form([c],'还贡',weight(c,level)));
    const seen=new Set(), out=[];
    function emit(cards){
      if(v.first && !cards.includes(4)) return;
      const a=read(cards,mode,level);
      if(!beats(a,top,mode,reverse)) return;
      const key=a.type+':'+cards.map(rank).sort(order).join(',');
      if(!seen.has(key)){out.push(a);seen.add(key)}
    }
    const g=groups(hand);
    if(mode==='hai') enumerateHai(hand,g,top?.cards.length,emit);
    else enumerateLocal(hand,mode,g,emit);
    return out;
  }

  function view(s){
    const i=s.turn;
    return {hand:s.hands[i].slice(),mode:s.mode,level:s.level,top:s.top,reverse:s.reverse,
      first:s.first,giving:s.stage==='give',seat:i,owner:s.owner,counts:s.hands.map(h=>h.length)};
  }
  function suggestions(v){
    const g=groups(v.hand), team=v.mode==='hai';
    const foes=v.counts.filter((n,i)=>n && i!==v.seat && (!team||i%2!==v.seat%2));
    const danger=Math.min(...foes);
    function cost(a){
      const n=a.cards.length;
      if(n===v.hand.length) return -1000;
      const r=a.type==='同花'?Math.floor(a.key/18**4):a.key;
      const power=v.reverse && r<=15?17-r:r;
      let score=power - n*(v.top?0:5);
      for(const x of new Set(a.cards.map(rank))){
        const used=a.cards.filter(c=>rank(c)===x).length;
        if(g[x].length>used) score+=g[x].length>=4?8:2;
        if(x>14 && n>1) score+=5*used;
        if(v.giving && g[x-1]?.length && g[x+1]?.length) score+=4;
      }
      if(v.giving) return score;
      if(!team && a.tier>=2) score+=danger<=2?8:26;
      if(team && n===5) score+=a.tier*1.8;
      if(!v.top && foes.includes(n)) score+=10;
      if(v.top && danger===1 && n===1) score-=power*2;
      return score;
    }
    return options(v).map(a=>[a,cost(a)]).sort((a,b)=>a[1]-b[1]).map(p=>p[0]);
  }
  function bot(v){
    const best=suggestions(v)[0];
    if(!best) return [];
    if(best.cards.length===v.hand.length || v.giving || !v.top) return best.cards;
    if(v.mode==='hai' && v.owner%2===v.seat%2 && (v.counts[v.owner]<=5 || v.top.key>=11 || v.top.tier>=3)) return [];
    if(v.mode!=='hai' && best.tier>=2 && v.top.tier<2 && v.hand.length>6 &&
       !v.counts.some((n,i)=>i!==v.seat && n>0 && n<=2)) return [];
    return best.cards;
  }

  function outcome(mode,places){
    const points=places.map(()=>0), exchanges=[];
    const winner=places[0];
    if(mode!=='hai'){
      points[winner]=mode==='lane'?2:1;
      if(mode==='lane') points[places[1]]=1;
      exchanges.push([places.at(-1),winner]);
    }else{
      const team=winner%2, receivers=places.filter(i=>i%2===team);
      const tail=places.slice(places.indexOf(receivers[2])+1);
      for(const from of tail){
        receivers.sort((a,b)=>places.indexOf(a)-places.indexOf(b));
        const eligible=receivers.slice(0,tail.length-exchanges.length);
        eligible.sort((a,b)=>(a-from+6)%6-(b-from+6)%6);
        const to=eligible[0];
        exchanges.push([from,to]);
        receivers.splice(receivers.indexOf(to),1);
      }
      for(const i of places) if(i%2===team) points[i]=[0,1,3,6][tail.length];
    }
    return {points,exchanges};
  }

  function create(mode='classic',long=false,revolt=false,seed=Math.floor(Math.random()*4294967296)){
    if(!Object.hasOwn(tables,mode)||typeof mode!=='string'||typeof long!=='boolean'||
      typeof revolt!=='boolean'||!Number.isInteger(seed)||seed<0||seed>4294967295) throw Error('桌规无效');
    const s={mode,long,revolt:mode!=='hai'&&revolt,seed,levels:[2,2],totals:Array(tables[mode].n).fill(0),
      results:[],actions:[]};
    deal(s);
    return s;
  }
  function limit(s){return s.long?tables[s.mode].rounds:1}
  function deal(s){
    s.front=[];
    const prev=s.results.at(-1), n=s.totals.length;
    let x=(s.seed+Math.imul(2654435769,s.results.length+1))>>>0;
    function random(max){
      x=(Math.imul(x,1664525)+1013904223)>>>0;
      return Math.floor(x*max/4294967296);
    }
    const deck=range(n===6?162:54), hands=range(n).map(()=>[]);
    const start=random(n);
    for(let i=deck.length-1;i>0;i--){
      const j=random(i+1);
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    deck.forEach((c,i)=>hands[(start+i)%n].push(c));
    hands.forEach(h=>h.sort(order));
    const first=!prev && n!==6;
    const lead=prev?prev.places[0]:first?hands.findIndex(h=>h.includes(4)):start;
    Object.assign(s,{hands,lead,first,level:s.levels[lead%2],stage:'play',turn:lead,places:[],log:[],
      reverse:false,top:null,owner:-1,passes:0,trade:[],round:s.results.length+1});
    if(prev) for(const [from,to] of prev.exchanges){
      const gift=hands[from].reduce((a,b)=>weight(a,s.level)>=weight(b,s.level)?a:b);
      hands[from].splice(hands[from].indexOf(gift),1);
      hands[to].push(gift);
      s.trade.push({from,to,gift});
    }
    if(s.trade.length){s.turn=s.trade[0].to;s.stage='give'}
  }
  function next(s){
    if(s.stage!=='end'||s.round>=limit(s)) return false;
    s.actions.push(null);
    deal(s);
    return true;
  }
  function settle(s){
    const {mode,places,lead,level}=s;
    const {points,exchanges}=outcome(mode,places);
    const promote=mode==='hai' && exchanges.length>0 && places[0]%2===lead%2;
    if(promote) s.levels[lead%2]++;
    s.totals=s.totals.map((x,i)=>x+points[i]);
    s.results.push({places:places.slice(),points,exchanges,promote,level,lead});
    s.stage='end';
  }
  function check(s,cards){
    if(!Array.isArray(cards)||cards.some(c=>!s.hands[s.turn].includes(c))||s.stage==='end') return '请重新选牌';
    if(s.stage==='give') return cards.length===1?'':'任选一张还给进贡者';
    if(!cards.length) return s.top?'':'领出时不能过';
    if(s.first && !cards.includes(4)) return '首手必须带黑桃 3';
    const a=read(cards,s.mode,s.level);
    if(!a) return '这些牌组不成一手，试试提示';
    if(!beats(a,s.top,s.mode,s.reverse)) return s.mode==='hai'?'要同张数且更大':'须同型同长且更大，或用炸弹';
    return '';
  }
  function act(s,cards){
    if(check(s,cards)) return false;
    const i=s.turn, hand=s.hands[i];
    if(s.stage==='play')(s.front??=[])[i]=cards.slice();
    s.actions.push(cards.slice());
    if(s.stage==='give'){
      const item=s.trade.find(t=>t.back===undefined);
      item.back=cards[0];
      hand.splice(hand.indexOf(item.back),1);
      s.hands[item.from].push(item.back);
      const pending=s.trade.find(t=>t.back===undefined);
      if(pending) s.turn=pending.to;
      else {s.stage='play';s.turn=s.lead}
      return true;
    }
    const event={seat:i};
    s.log.push(event);
    if(cards.length){
      s.first=false;
      s.hands[i]=hand.filter(c=>!cards.includes(c));
      s.top=event.play=read(cards,s.mode,s.level);
      s.owner=i;
      s.passes=0;
      if(s.revolt && s.top.type==='炸弹') event.reverse=s.reverse=!s.reverse;
      if(!s.hands[i].length){
        event.place=s.places.push(i);
        if(s.places.length===s.hands.length-1){
          s.places.push(s.hands.findIndex(h=>h.length));
          settle(s);
          return true;
        }
      }
    }else s.passes++;
    const active=s.hands.filter(h=>h.length).length;
    if(s.passes===active-Number(s.hands[s.owner].length>0)){
      s.turn=s.owner;
      s.top=null;
      s.passes=0;
      s.owner=-1;
      event.clear=true;
      if(s.hands[s.turn].length) return true;
    }
    do {s.turn=(s.turn+1)%s.hands.length} while(!s.hands[s.turn].length);
    return true;
  }

  // Persist just the seed and accepted moves. Rebuild ranks, scores, turn
  // and all private hands through the same validator used for live play.
  function save({seed,mode,long,revolt,actions}){
    const body=JSON.stringify([1,seed,mode,long,revolt,actions]);
    return JSON.stringify([body,checksum(body)]);
  }
  function checksum(str){
    let n=0;
    for(let i=0;i<str.length;i++) n=(Math.imul(n,31)+str.charCodeAt(i))>>>0;
    return n;
  }
  function restore(raw){
    try {
      if(typeof raw!=='string'||raw.length>50000) return null;
      const [body,tag]=JSON.parse(raw);
      if(typeof body!=='string'||checksum(body)!==tag) return null;
      const [ver,seed,mode,long,revolt,actions]=JSON.parse(body);
      if(ver!==1||!Array.isArray(actions)||actions.length>3200) return null;
      const s=create(mode,long,revolt,seed);
      for(const move of actions) if(!(move===null?next(s):act(s,move))) return null;
      return s;
    }catch{return null}
  }
  const api={tables,range,rank,suit,face,label,weight,read,beats,options,suggestions,bot,view,
    outcome,create,next,limit,act,check,save,restore};
  if(typeof module==='object' && module.exports) module.exports=api;
  else root.Shangyou=api;
})(globalThis);
