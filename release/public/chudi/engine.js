'use strict';
(function(root){
  // Cards are rank-major. Suits are always stored as diamonds, clubs, hearts, spades.
  const ranks = '3456789TJQKA2', suits = '♦♣♥♠';
  const rank = c => c >> 2, suit = c => c & 3;
  const label = c => suits[suit(c)] + ranks[rank(c)].replace('T','10');
  const valid = c => Number.isInteger(c) && c >= 0 && c < 52;
  const suitValue = (c,r) => r.club && suit(c)<2 ? 1-suit(c) : suit(c);
  const power = (c,r) => 4*rank(c)+suitValue(c,r);
  const sort = (cards,r,bySuit=false) => [...cards].sort((a,b) =>
    (bySuit && suitValue(a,r)-suitValue(b,r)) || power(a,r)-power(b,r));
  const common = {club:false, each:false, cut:false, triples:true, flush:'high',
    straight:'low', scoring:'gd', guard:true, dragon:false};
  const presets = {
    gd:{...common}, hk:{...common,straight:'ace',scoring:'hk',guard:false,dragon:true},
    tw:{...common,club:true,each:true,cut:true,flush:'off',straight:'two',scoring:'tw',guard:false}
  };
  const choices = {club:[false,true],each:[false,true],cut:[false,true],triples:[false,true],
    flush:['high','all','suit','off'],straight:['low','ace','two','both'],scoring:['gd','hk','tw','plain'],
    guard:[false,true],dragon:[false,true]};
  function rules(id,extra){
    if(Object.hasOwn(presets,id)) return {...presets[id]};
    if(id!=='custom') throw Error('未知桌规');
    const r={};
    for(const key of Object.keys(choices)){
      if(!choices[key].includes(extra?.[key])) throw Error('桌规损坏');
      r[key]=extra[key];
    }
    return r;
  }
  // 0 through 7 are the runs 34567 through TJQKA. Store tie-breaking rank separately.
  function run(rs,mode){
    if(rs[4]-rs[0]===4 && rs[4]<=11) return [rs[0],rs[4]];
    if(rs.join(',')==='0,1,2,11,12')
      return mode==='ace' ? [9,11] : mode==='both' ? [8,11] : [-2,2];
    if(rs.join(',')==='0,1,2,3,12')
      return mode==='low' ? [-1,3] : [mode==='ace'?8:9,12];
    return null;
  }
  const kinds=['单张','对子','三条','顺子','同花','葫芦','铁支','同花顺'];
  function classify(cards,r){
    const n=cards.length;
    if(![1,2,3,5].includes(n) || !cards.every(valid) || new Set(cards).size!==n) return null;
    const a=sort(cards,r), high=a[n-1];
    const make=(type,...key)=>({cards:a,type,name:kinds[type],key});
    if(n<5) return rank(a[0])===rank(high) && (n!==3 || r.triples) ? make(n-1,power(high,r)) : null;
    const rs=a.map(rank), size=new Set(rs).size;
    if(size===2) return make(rs[0]===rs[3] || rs[1]===rs[4] ? 6 : 5,rs[2]);
    if(size!==5) return null;
    const flush=a.every(c=>suit(c)===suit(high));
    const seq=run(rs,r.straight);
    if(seq) return make(flush?7:3,seq[0],suitValue(a[rs.indexOf(seq[1])],r));
    if(!flush || r.flush==='off') return null;
    if(r.flush==='all') return make(4,...rs.reverse(),suitValue(high,r));
    if(r.flush==='suit') return make(4,suitValue(high,r),rank(high));
    return make(4,power(high,r));
  }
  function compare(a,b){
    if(a.type!==b.type) return a.type-b.type;
    for(let i=0;i<a.key.length;i++) if(a.key[i]!==b.key[i]) return a.key[i]-b.key[i];
    return 0;
  }
  function beats(a,b,r){
    if(!a) return false;
    if(!b) return true;
    if(r.cut && a.type>=6) return compare(a,b)>0;
    return (r.cut ? a.type===b.type : a.cards.length===b.cards.length) && compare(a,b)>0;
  }
  function cost(hand,mode){
    const n=hand.length;
    let factor=1, extra=1, note='';
    if(mode==='gd'){
      factor=n===13?4:n>=10?3:n>=8?2:1;
      if(n>=8 && hand.includes(51)){extra=2;note='留♠2';}
    }else if(mode==='hk') factor=n===13?3:n>=10?2:1;
    else if(mode==='tw' && (n>=8 || hand.some(c=>rank(c)===12))){
      factor=2;note=n>=8?'八张起':'留2';
    }
    return {n,factor,extra,note,points:n*factor*extra};
  }
  function deck(random=Math.random){
    const a=Array.from({length:52},(_,i)=>i);
    for(let i=51;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  function finish(g,p,dragon=false){
    g.winner=p;
    g.dragon=dragon;
    g.bill=g.hands.map(h=>cost(h,g.r.scoring));
  }
  function start({id='gd',custom,humans=1,limit=1}={},cards=deck(),past=[]){
    const r=rules(id,custom);
    if(![1,2,3,4].includes(humans) || ![1,8].includes(limit) || past.length>=limit ||
        cards.length!==52 || !cards.every(valid) || new Set(cards).size!==52) throw Error('牌局损坏');
    const hands=[0,1,2,3].map(i=>sort(cards.slice(13*i,13*i+13),r));
    const must=!past.length || r.each ? +r.club : null;
    const turn=must===null ? past.at(-1).winner : hands.findIndex(h=>h.includes(must));
    const g={id,r,humans,limit,past,hands,initial:[...cards],must,turn,top:null,owner:null,
      passes:0,history:[],winner:null,dragon:false};
    if(r.dragon){
      for(let i=0;i<4;i++){
        const p=(turn+i)%4;
        if(new Set(hands[p].map(rank)).size===13){
          g.hands[p]=[];
          finish(g,p,true);
          break;
        }
      }
    }
    return g;
  }
  function results(g){
    return g.winner===null ? g.past : [...g.past,{winner:g.winner,points:g.bill.map(b=>b.points)}];
  }
  function totals(g){
    return results(g).reduce((acc,b)=>acc.map((x,i)=>x+b.points[i]),[0,0,0,0]);
  }
  function next(g,cards){
    if(g.winner===null || g.past.length+1>=g.limit) throw Error('不可续局');
    return start({...g,custom:g.r},cards,results(g));
  }
  // The advisor and computer players only receive their own cards and public facts.
  function view(g){
    return {hand:g.hands[g.turn].slice(),r:{...g.r},must:g.must,top:g.top,seat:g.turn,
      counts:g.hands.map(h=>h.length),done:g.winner!==null};
  }
  function check(v,cards,combo=classify(cards,v.r)){
    if(v.done) return '本局已结束';
    if(!cards.every(c=>v.hand.includes(c))) return '请从手牌中选择';
    const last=v.r.guard && v.counts[(v.seat+1)%4]===1 && v.must===null;
    const best=last && classify([sort(v.hand,v.r).at(-1)],v.r);
    if(!cards.length){
      if(!v.top) return '领出时不能过牌';
      if(last && v.top.type===0 && beats(best,v.top,v.r)) return '下家报单，须用最大单张压住';
      return '';
    }
    if(!combo) return '牌型不成立，请换一组';
    if(v.must!==null && !cards.includes(v.must)) return '第一手须带 '+label(v.must);
    if(!beats(combo,v.top,v.r)) return v.r.cut ? '须同型更大，或用更强的铁支、同花顺' : '须同张数且更大';
    if(last && combo.type===0 && cards[0]!==best.cards[0]) return '下家报单，出单须用最大张';
    return '';
  }
  function play(g,cards){
    const v=view(g), combo=classify(cards,g.r), error=check(v,cards,combo);
    if(error) throw Error(error);
    const seat=g.turn;
    (g.front??=[])[seat]=cards.slice();
    g.history.push({seat,cards:combo?.cards || [],name:combo?.name || '过牌'});
    if(combo){
      g.top=combo; g.owner=seat; g.passes=0; g.must=null;
      g.hands[seat]=v.hand.filter(c=>!cards.includes(c));
      if(!g.hands[seat].length){finish(g,seat);return;}
    }else if(++g.passes===3){
      g.top=null; g.owner=null; g.passes=0;
    }
    g.turn=(seat+1)%4;
  }
  function groups(v){
    const out=[], a=v.hand, pick=[];
    function visit(index,mask){
      if(pick.length && pick.length!==4){
        const combo=classify(pick,v.r);
        if(combo) out.push({...combo,mask});
      }
      if(pick.length===5) return;
      for(let i=index;i<a.length;i++){
        pick.push(a[i]);visit(i+1,mask|(1<<i));pick.pop();
      }
    }
    visit(0,0);
    return out;
  }
  // Exact minimum number of unconstrained leads for each possible remainder.
  // Anchor partitions at the lowest remaining bit so orderings aren't counted twice.
  function advice(v){
    if(v.done) return [];
    const all=groups(v), legal=all.filter(a=>!check(v,a.cards,a));
    if(!legal.length) return [];
    const full=(1<<v.hand.length)-1, memo=new Uint8Array(full+1);
    const buckets=v.hand.map((_,i)=>all.filter(a=>a.mask&(1<<i)));
    function turns(mask){
      if(!mask) return 0;
      if(memo[mask]) return memo[mask];
      let min=14;
      for(const a of buckets[31-Math.clz32(mask&-mask)]){
        if((a.mask&mask)===a.mask) min=Math.min(min,1+turns(mask^a.mask));
      }
      return memo[mask]=min;
    }
    const minLeft=Math.min(...v.counts.filter((_,i)=>i!==v.seat));
    for(const a of legal){
      a.left=turns(full^a.mask);
      const block=minLeft===1 && a.type===0;
      const weight=a.cards.reduce((s,c)=>s+power(c,v.r),0)/a.cards.length;
      a.score=a.left*85-a.cards.length*9+a.type*2+(block?65-weight:weight*0.42);
      if(!a.left) a.score=-100;
    }
    return legal.sort((a,b)=>a.score-b.score || compare(a,b));
  }
  function choose(v){
    const best=advice(v)[0];
    if(!best) return [];
    if(v.top && best.left>1 && v.counts.every(n=>n>3)){
      // Keep a ready group together if an expensive overtake would split it.
      if(best.type===0 && best.key[0]>=44 && v.hand.some(c=>
        rank(c)===rank(best.cards[0]) && c!==best.cards[0]) && !check(v,[])) return [];
    }
    return best.cards;
  }
  function save(g){
    return JSON.stringify({version:1,id:g.id,custom:g.r,humans:g.humans,limit:g.limit,
      past:g.past,deck:g.initial,plays:g.history.map(a=>a.cards)});
  }
  function load(raw){
    if(typeof raw!=='string' || raw.length>12000) throw Error('存档损坏');
    const data=JSON.parse(raw);
    if(data.version!==1 || !Array.isArray(data.past) || !Array.isArray(data.deck) ||
      !Array.isArray(data.plays) || data.plays.length>208 || typeof data.id!=='string' ||
      !Number.isInteger(data.humans) || !Number.isInteger(data.limit)) throw Error('格式不符');
    const g=start(data,data.deck,data.past);
    const possible=new Set();
    for(let n=1;n<=13;n++){
      possible.add(cost(Array(n).fill(0),g.r.scoring).points);
      possible.add(cost(Array(n).fill(51),g.r.scoring).points);
    }
    for(const b of g.past){
      if(![0,1,2,3].includes(b.winner) || !Array.isArray(b.points) || b.points.length!==4 ||
        !b.points.every((x,i)=>i===b.winner ? x===0 : possible.has(x))) throw Error('积分无效');
    }
    for(const cards of data.plays){
      if(!Array.isArray(cards)) throw Error('出牌记录无效');
      play(g,cards);
    }
    return g;
  }
  const api={ranks,suits,rank,suit,label,power,sort,presets,choices,rules,kinds,classify,beats,cost,
    deck,start,next,results,totals,view,check,play,advice,choose,save,load};
  if(typeof module==='object' && module.exports) module.exports=api;
  else root.Chudi=api;
})(globalThis);
