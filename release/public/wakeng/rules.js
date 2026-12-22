'use strict';
const Wakeng = (() => {
  const tables = {
    xian:{title:'西安', desc:'最小红桃先叫、先出。四条只比四条，按叫分结算。'},
    blind:{title:'黑挖', blind:true, desc:'发牌前可抢当坑主，直接定 4 分。无人黑挖沿用西安桌。'},
    flower:{title:'带花', flower:true, host:true, desc:'自定桌规 · 坑主先出。坑中每张 J、Q、K 加 1 分，四条不炸。'},
    bomb:{title:'炸弹', bomb:true, host:true, desc:'坑主先出。四条能炸任意普通牌，每出一炸分值翻倍。'}
  };
  const faces = '4 5 6 7 8 9 10 J Q K A 2 3'.split(' ');
  const suits = '♥♠♦♣';
  const rank = c => Math.floor(c/4);
  const label = c => suits[c%4]+faces[rank(c)];
  const ids = n => Array.from({length:n},(_,i)=>i);
  const valid = (a,n) => Array.isArray(a) && a.length===n && new Set(a).size===n &&
    a.every(c=>Number.isInteger(c)&&c>=0&&c<52);
  function shuffle(random=Math.random){
    const deck=ids(52);
    for(let i=51;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck;
  }
  function groups(cards){
    const g=ids(13).map(()=>[]);
    for(const c of cards) g[rank(c)].push(c);
    return g;
  }
  function shape(cards,rule){
    if(!Array.isArray(cards)||!cards.length||cards.length>20||!valid(cards,cards.length))return null;
    const g=groups(cards), r=ids(13).filter(i=>g[i].length);
    const hi=r.at(-1),width=g[hi].length, span=r.length;
    if(r.some(i=>g[i].length!==width))return null;
    if(span>1 && (span<3||hi>=10||hi-r[0]+1!==span))return null;
    const bomb=!!rule.bomb && width===4 && span===1;
    const name=bomb?'炸弹':(span>1?['','顺子','连对','连三','连四']:['','单张','对子','三张','四条'])[width];
    return {width,span,hi,bomb,name};
  }
  function beats(p,last){
    if(!p)return false;
    if(!last)return true;
    if(p.bomb!==last.bomb)return p.bomb;
    return p.width===last.width && p.span===last.span && p.hi>last.hi;
  }
  // Suit never breaks a tie. Generate one physical selection per rank pattern.
  function choices(hand,rule,last=null){
    const g=groups(hand), out=[];
    for(let i=0;i<13;i++){
      for(let w=1;w<=g[i].length;w++){
        const a=g[i].slice(0,w);
        for(let j=i;j===i || (j<10&&g[j].length>=w);j++){
          if(j>i)a.push(...g[j].slice(0,w));
          if(j===i+1)continue;
          const p=shape(a,rule);
          if(beats(p,last))out.push({...p,cards:a.slice()});
        }
      }
    }
    return out;
  }
  function check(ok){if(!ok)throw Error('牌局数据不合法')}
  function deal(s,deck){
    s.front=[];
    check(valid(deck,52));
    s.deck=deck.slice();
    s.hands=ids(3).map(i=>deck.slice(0,48).filter((_,j)=>j%3===i));
    s.pit=deck.slice(48);
    s.heart=Math.min(...deck.slice(0,48).filter(c=>c%4===0));
    s.first=s.turn=deck.indexOf(s.heart)%3;
    s.phase='bid';
  }
  function start(mode='xian',opener=0,deck=shuffle()){
    check(Object.hasOwn(tables,mode)&&typeof mode==='string'&&ids(3).includes(opener));
    const s={mode,opener,turn:opener,phase:'blind',hands:[[],[],[]],pit:[],deck:null,
      events:[],bid:0,owner:-1,blindCount:0,bidCount:0,pile:null,passes:0,bombs:0};
    if(!tables[mode].blind)deal(s,deck);
    return s;
  }
  function claim(s,who,n){
    s.owner=who;
    s.bid=n;
    s.hands[who].push(...s.pit);
    s.turn=s.lead=tables[s.mode].host?who:s.first;
    s.phase='play';
    s.flowers=tables[s.mode].flower?s.pit.filter(c=>rank(c)>=7&&rank(c)<=9).length:0;
  }
  const unit=s=>(s.bid+(s.flowers||0))*2**s.bombs;
  function act(s,a,deck){
    const {phase,turn:i}=s, rule=tables[s.mode], next=(i+1)%3;
    if(phase==='blind'){
      check(a===0||a===4);
      if(a===4||s.blindCount===2){
        deal(s,deck===undefined?shuffle():deck);
        if(a)claim(s,i,4);
      }else s.turn=next;
      s.blindCount++;
    }else if(phase==='bid'){
      check(a===0||([1,2,3].includes(a)&&a>s.bid));
      if(a){s.bid=a;s.owner=i}
      s.turn=next;
      if(++s.bidCount===3||a===3)claim(s,s.bid?s.owner:s.first,s.bid||1);
    }else{
      check(phase==='play'&&Array.isArray(a));
      if(!a.length){
        check(s.pile);
        (s.front??=[])[i]=[];
        if(++s.passes===2){s.pile=null;s.passes=0}
      }else{
        const p=shape(a,rule);
        check(beats(p,s.pile)&&a.every(c=>s.hands[i].includes(c)));
        (s.front??=[])[i]=a.slice();
        s.hands[i]=s.hands[i].filter(c=>!a.includes(c));
        s.pile={...p,seat:i,cards:a.slice()};
        s.passes=0;
        if(p.bomb)s.bombs++;
        if(!s.hands[i].length){
          s.phase='end';s.winner=i;
          const base=unit(s)*(i===s.owner?1:-1);
          s.delta=ids(3).map(j=>j===s.owner?2*base:-base);
        }
      }
      if(s.phase!=='end')s.turn=next;
    }
    s.events.push({phase,seat:i,a:Array.isArray(a)?a.slice():a});
    return s;
  }
  // The computer receives only the current seat's cards and public information.
  function view(s){
    return {phase:s.phase,turn:s.turn,rule:tables[s.mode],hand:s.hands[s.turn].slice(),
      bid:s.bid,owner:s.owner,last:s.pile,counts:s.hands.map(h=>h.length)};
  }
  // Minimum number of leads left, partitioning at the lowest rank each step.
  function planner(hand){
    const counts=groups(hand).map(g=>g.length),memo=new Map();
    function solve(){
      const i=counts.findIndex(Boolean);
      if(i<0)return 0;
      const key=counts.join('');
      if(memo.has(key))return memo.get(key);
      let best=13;
      for(let w=1;w<=counts[i];w++){
        let j=i;
        while(j===i||(j<10&&counts[j]>=w)){
          counts[j]-=w;
          if(j!==i+1)best=Math.min(best,1+solve());
          j++;
        }
        while(j>i)counts[--j]+=w;
      }
      memo.set(key,best);
      return best;
    }
    return cards=>{
      for(const c of cards)counts[rank(c)]--;
      const n=solve();
      for(const c of cards)counts[rank(c)]++;
      return n;
    };
  }
  function advice(v){
    const {turn,owner,hand,rule,last,counts}=v;
    if(v.phase==='blind')return {action:0,reason:'还没看牌，稳妥起见等发牌。'};
    const remaining=planner(hand);
    if(v.phase==='bid'){
      const power=hand.reduce((n,c)=>n+([0.45,1,1.65][rank(c)-10]||0),0);
      const strength=power+0.8*(7-remaining([]))+(rule.bomb?groups(hand).filter(g=>g.length===4).length*2:0);
      const target=strength>=6.2?3:strength>=5?2:strength>=3.8?1:0;
      const action=target>v.bid?target:0;
      return {action,reason:'现有手牌最快 '+remaining([])+' 手走完，建议'+(action?'叫 '+action+' 分':'不叫')+'。'};
    }
    const moves=choices(hand,rule,last);
    const ally=i=>turn!==owner&&i!==owner;
    const danger=counts.some((n,i)=>i!==turn&&!ally(i)&&n<=2);
    const next=(turn+1)%3;
    const partner=last&&ally(last.seat);
    for(const m of moves){
      const left=remaining(m.cards);
      m.cost=left*11 + m.hi*0.7 - m.cards.length*0.8 + (m.bomb&&left&&!danger?12:0);
      if(!left)m.cost=-1000;
      else if(!last && ally(next)&&counts[next]===m.cards.length)m.cost-=15;
      else if(danger && !ally(next)){
        if(!last&&counts[next]===m.cards.length)m.cost+=24;
        if(last||m.width===1)m.cost-=m.hi*1.25;
      }
      m.left=left;
    }
    moves.sort((a,b)=>a.cost-b.cost);
    const best=moves[0];
    const hold=partner&&best?.left>0&&(!danger||last.hi>=10||counts[owner]!==last.cards.length);
    return {moves,action:!best||hold?[]:best.cards,
      reason:!best?'没有更大的合法牌。':hold?'队友领牌，建议让过。':!best.left?'这一手可以出完！':
        '建议出'+best.name+'，余牌最快 '+best.left+' 手。'};
  }
  function robot(v,random=Math.random){
    if(v.phase==='blind')return random()<0.12?4:0;
    return advice(v).action;
  }
  function match(mode='xian',rounds=1,shared=false,deck){
    check([1,6].includes(rounds)&&typeof shared==='boolean');
    return {mode,rounds,shared,games:[start(mode,0,deck)]};
  }
  function advance(m,deck){
    const s=m.games.at(-1);
    check(s.phase==='end'&&m.games.length<m.rounds);
    m.games.push(start(m.mode,s.lead,deck));
    return m;
  }
  const totals=m=>ids(3).map(i=>m.games.reduce((n,s)=>n+(s.delta?.[i]||0),0));
  function encode(m){
    const {mode,rounds,shared}=m;
    return JSON.stringify({version:1,mode,rounds,shared,games:m.games.map(s=>({deck:s.deck,actions:s.events.map(e=>e.a)}))});
  }
  function restore(raw){
    try{
      check(typeof raw==='string'&&raw.length<30000);
      const {version,mode,rounds,shared,games}=JSON.parse(raw);
      check(version===1&&Array.isArray(games)&&games.length>=1&&games.length<=rounds&&
        typeof shared==='boolean'&&typeof mode==='string'&&[1,6].includes(rounds));
      let m;
      for(const {deck,actions} of games){
        check((deck===null||valid(deck,52))&&Array.isArray(actions)&&actions.length<=162);
        if(!m)m=match(mode,rounds,shared,deck);
        else advance(m,deck);
        const s=m.games.at(-1);
        for(const a of actions)act(s,a,deck);
        check((s.phase==='blind')===(deck===null));
      }
      return m;
    }catch{return null}
  }
  return {tables,faces,suits,rank,label,shuffle,shape,beats,choices,start,unit,act,view,advice,robot,match,advance,totals,encode,restore};
})();
if(typeof module!=='undefined')module.exports=Wakeng;
