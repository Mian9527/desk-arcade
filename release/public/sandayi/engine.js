'use strict';
(function (root) {
  const tables = Object.freeze({
    anshan: {name:'辽宁 · 鞍山', max:80, high:true, note:'先扣底再定主，主 2 压副 2。翻牌看闲分＋叫分满 120。', detail:'鞍山玩法线索，积分及全过采用通行五档版本。光牌 ×6，抠底按未破、破、翻分别 ×2、×3、×4。'},
    river: {name:'龙江 · 四档', max:75, high:false, note:'先定主再扣底，四张 2 平级。翻牌线依次为 70、60、50、40。', detail:'参考龙江四档玩法。光牌 ×3，抠底 ×2，抠底并翻牌 ×3。四张 2 同级是此桌对公开排序的约定。'},
    match: {name:'龙江 · 三档', max:70, high:false, note:'叫到 70 立即坐庄。四张 2 平级，翻牌线依次为 70、60、50。', detail:'参考龙江赛桌上限，先定主再扣底。光牌 ×3，抠底 ×2，抠底并翻牌 ×3。四张 2 同级同四档桌。'},
    home: {name:'自定 · 收底', max:80, high:true, note:'末墩赢家收底分，靠总分定胜负。全过首家 60 坐庄。', detail:'原创家规。先定主再扣底，主 2 压副 2。末墩不直接判胜，底分归末墩方，无额外倍率。'}
  });
  const suits=['♠','♥','♣','♦'], flowers=['黑桃','红桃','梅花','方块'];
  const deck=Array.from({length:54},(_,i)=>i);
  const suit=c=>Math.floor(c/13);
  const rank=c=>c>=52?c-36:c%13+2;
  const fixed=c=>c>=52||rank(c)===2;
  const face=c=>c>=52?(c===53?'大王':'小王'):({11:'J',12:'Q',13:'K',14:'A'}[rank(c)]||String(rank(c)));
  const name=c=>(flowers[suit(c)]||'')+face(c);
  const value=c=>({5:5,10:10,13:10}[rank(c)]||0);
  const sum=cards=>cards.reduce((n,c)=>n+value(c),0);
  // 4 is a fifth, logical suit. Even before a declaration, twos and jokers group together.
  const group=(c,t)=>fixed(c)||suit(c)===t?4:suit(c);
  const power=(c,t,id)=>rank(c)===2?(tables[id].high&&suit(c)===t?15.5:15):rank(c);
  function beats(c,old,t,id){
    const a=group(c,t), b=group(old,t);
    return a===b?power(c,t,id)>power(old,t,id):a===4;
  }
  function top(pile,t,id){
    return pile.reduce((a,b)=>beats(b.card,a.card,t,id)?b:a);
  }
  function legal(hand,pile,t){
    if(!pile.length)return hand.slice();
    const follow=hand.filter(c=>group(c,t)===group(pile[0].card,t));
    return follow.length?follow:hand.slice();
  }
  function sorted(hand,t,id,mode=0){
    const key=c=>mode===1?value(c)*1000+power(c,t,id)*10+suit(c):
      mode===2?power(c,t,id)*10+suit(c):group(c,t)*100+power(c,t,id);
    return hand.slice().sort((a,b)=>key(b)-key(a)||b-a);
  }
  function shuffle(rng=Math.random){
    const d=deck.slice();
    for(let i=53;i>0;i--){
      const j=Math.floor(rng()*(i+1));
      [d[i],d[j]]=[d[j],d[i]];
    }
    return d;
  }
  function check(ok){if(!ok)throw Error('三打一：无效牌局或动作')}
  const seats=[0,1,2,3];
  function create(id='anshan',limit=1,players=1,d=shuffle(),first=0){
    check(typeof id==='string'&&Object.hasOwn(tables,id)&&[1,8].includes(limit)&&[1,2,3,4].includes(players));
    const m={id,limit,players,totals:[0,0,0,0],log:[]};
    deal(m,d,first);
    return m;
  }
  function deal(m,d=shuffle(),first=(m.first+1)%4){
    m.front=[];
    check((!m.log.length||m.phase==='over')&&m.log.length<m.limit&&seats.includes(first));
    check(Array.isArray(d)&&d.length===54&&deck.every(c=>d.includes(c)));
    m.log.push({deck:d.slice(),first,moves:[]});
    Object.assign(m,{first,turn:first,phase:'bid',trump:-1,bids:[],bid:0,bank:-1,
      hands:seats.map(i=>d.slice(0,48).filter((c,k)=>k%4===i)),
      kitty:d.slice(48),buried:[],pile:[],history:[],farm:0,solo:0,result:null});
    return m;
  }
  function choices(s){
    if(s.phase!=='bid')return [];
    const low=s.bid?s.bid+5:[60,60,65,70][s.bids.length];
    return [0,...[60,65,70,75,80].filter(n=>n>=low&&n<=tables[s.id].max)];
  }
  function lines(id,bid){
    return {breakAt:105-bid,flipAt:id==='home'?null:tables[id].high?120-bid:190-2*bid};
  }
  function score(id,bid,farm,cut,base){
    const {breakAt,flipAt}=lines(id,bid);
    const n=farm+(id==='home'&&cut?base:0);
    const broken=n>=breakAt, flip=flipAt!==null&&n>=flipAt;
    const lost=broken||(id!=='home'&&cut);
    const high=tables[id].high;
    let label=broken?'破牌':'守庄',factor=1;
    if(id==='home')label=(cut?'闲家':'庄家')+'收底 · '+label;
    else if(cut){
      label=flip?'抠底带翻':broken?'抠底带破':'抠底';
      factor=high?(flip?4:broken?3:2):(flip?3:2);
    }else if(flip){label='翻牌';factor=2}
    else if(!n){label='光牌';factor=high?6:3}
    return {label,factor,unit:(bid-55)/5,lost,n,cut,base,breakAt,flipAt};
  }
  function finish(m,seat,r){
    const x=r.unit*r.factor*(r.lost?1:-1);
    const delta=seats.map(i=>i===seat?-3*x:x);
    m.totals=m.totals.map((n,i)=>n+delta[i]);
    m.result={...r,seat,delta};
    m.phase='over';
  }
  function noBid(m){
    if(m.id==='home'){m.bank=m.first;m.bid=60;return}
    const counts=m.hands.map(h=>h.filter(fixed).length);
    const byAce=!tables[m.id].high&&Math.max(...counts)===0;
    const weights=m.hands.map((h,i)=>{
      if(byAce)return h.filter(c=>rank(c)===14).length;
      return 4*counts[i]+(tables[m.id].high?0:h.includes(53)?2:h.includes(52)?1:0);
    });
    const loser=m.bids.find(b=>weights[b.seat]===Math.max(...weights)).seat;
    finish(m,loser,{unit:1,factor:1,lost:true,label:'全过比大',counts,byAce});
  }
  // Actions are atomic. Persist only deals and validated moves, replay to rebuild derived data.
  function move(m,a){
    const seat=m.turn, hand=m.hands[seat];
    let record=a;
    switch(m.phase){
      case 'bid':
        check(choices(m).includes(a));
        m.bids.push({seat,bid:a});
        if(a){m.bank=seat;m.bid=a}
        if(m.bids.length<4&&m.bid<tables[m.id].max){m.turn=(seat+1)%4;break}
        if(!m.bid)noBid(m);
        if(m.phase==='over')break;
        m.turn=m.bank;
        m.hands[m.bank].push(...m.kitty);
        m.phase=m.id==='anshan'?'bury':'trump';
        break;
      case 'trump':
        check(seats.includes(a));
        m.trump=a;
        m.phase=m.buried.length?'play':'bury';
        break;
      case 'bury':
        check(Array.isArray(a)&&a.length===6&&new Set(a).size===6&&a.every(c=>hand.includes(c)));
        record=a.slice();
        m.buried=a.slice();
        m.hands[seat]=hand.filter(c=>!a.includes(c));
        m.phase=m.trump<0?'trump':'play';
        break;
      case 'play':
        check(legal(hand,m.pile,m.trump).includes(a));
        hand.splice(hand.indexOf(a),1);
        (m.front??=[])[seat]=[a];
        m.pile.push({seat,card:a});
        m.turn=(seat+1)%4;
        if(m.pile.length===4){
          const winner=top(m.pile,m.trump,m.id).seat;
          const points=sum(m.pile.map(p=>p.card));
          m[winner===m.bank?'solo':'farm']+=points;
          m.history.push({winner,points,cards:m.pile});
          m.pile=[];m.turn=winner;
          if(!hand.length)finish(m,m.bank,score(m.id,m.bid,m.farm,winner!==m.bank,sum(m.buried)));
        }
        break;
      default:check(false);
    }
    m.log.at(-1).moves.push(record);
    return m;
  }
  function encode(m){
    return JSON.stringify({v:1,id:m.id,limit:m.limit,players:m.players,log:m.log});
  }
  function decode(raw){
    try{
      check(typeof raw==='string'&&raw.length<32000);
      const {v,id,limit,players,log}=JSON.parse(raw);
      check(v===1&&[1,8].includes(limit)&&[1,2,3,4].includes(players)&&Array.isArray(log)&&log.length>0&&log.length<=limit);
      let m;
      for(const entry of log){
        check(Array.isArray(entry.moves)&&entry.moves.length<=54&&seats.includes(entry.first)&&Array.isArray(entry.deck));
        if(!m)m=create(id,limit,players,entry.deck,entry.first);
        else{check(entry.first===(m.first+1)%4);deal(m,entry.deck,entry.first)}
        entry.moves.forEach(a=>move(m,a));
      }
      return m;
    }catch{return null}
  }
  // This is the sole input to the computer policy, including hints.
  function view(m,i=m.turn){
    const {id,bank,phase,bid,trump,farm,solo}=m;
    return {id,bank,phase,bid,trump,farm,solo,seat:i,hand:m.hands[i].slice(),
      bids:m.bids.map(b=>({...b})),pile:m.pile.map(p=>({...p})),
      history:m.history.map(h=>({...h,cards:h.cards.map(p=>({...p}))})),
      buried:i===bank||phase==='over'?m.buried.slice():[],
      kitty:bank>=0&&phase!=='bid'&&(i===bank||bid<=65||phase==='over')?m.kitty.slice():[]};
  }
  function prefer(list,fn){
    return list.reduce((a,b)=>fn(b)>fn(a)?b:a);
  }
  function bestSuit(hand,id){
    return prefer(seats,t=>hand.reduce((n,c)=>n+(suit(c)===t?
      rank(c)===2?(tables[id].high?1.5:0):1+(rank(c)>=12?0.35:0):0),0));
  }
  function advice(v){
    const {hand,id,seat,bank,pile,history}=v;
    const t=v.trump<0?bestSuit(hand,id):v.trump;
    const g=c=>group(c,t), p=c=>power(c,t,id), isTrump=c=>g(c)===4;
    const trumps=hand.filter(isTrump);
    if(v.phase==='bid'){
      const strength=trumps.length+hand.reduce((n,c)=>n+(c===53?2.3:c===52?1.7:rank(c)===2?1:rank(c)===14?0.75:0),0);
      const cap=strength>=14?80:strength>=12?75:strength>=10.6?70:strength>=9?65:strength>=7.2?60:0;
      const a=choices(v).filter(x=>x<=cap).at(-1);
      return {a,why:'按'+flowers[t]+'估算有 '+trumps.length+' 张主。'+(a?'有机会保底，可叫 '+a+'。':'慎防末墩失守，建议过。')};
    }
    if(v.phase==='trump')return {a:t,why:flowers[t]+'可凑 '+trumps.length+' 张主，便于控场。'};
    if(v.phase==='bury'){
      const cost=c=>isTrump(c)?60+p(c):p(c)+(rank(c)===14?25:0)-2*value(c)+hand.filter(x=>g(x)===g(c)).length*2;
      return {a:hand.slice().sort((a,b)=>cost(a)-cost(b)).slice(0,6),why:'按'+flowers[t]+'主留牌，藏分、断短门，保住大主。'};
    }
    check(v.phase==='play');
    const cards=legal(hand,pile,t),solo=seat===bank;
    const friends=i=>solo?i===seat:i!==bank;
    const gone=new Set([...hand,...v.buried,...history.flatMap(h=>h.cards.map(p=>p.card)),...pile.map(p=>p.card)]);
    const unseen=deck.filter(c=>!gone.has(c));
    const boss=c=>!unseen.some(x=>g(x)===g(c)&&p(x)>p(c));
    const cost=c=>p(c)+(isTrump(c)?19:0)+value(c)*2+(boss(c)?6:0);
    let a,why;
    if(!pile.length){
      const out=unseen.filter(isTrump).length;
      const draw=solo&&trumps.length>=3&&out>0&&hand.length>3;
      const lead=c=>{
        if(hand.length===1)return 1;
        if(isTrump(c))return draw?(boss(c)&&trumps.filter(boss).length>1?45:30-cost(c)/5):
          (!out&&solo&&trumps.length>1?14:-cost(c));
        const voidBank=history.some(h=>g(h.cards[0].card)===g(c)&&g(h.cards.find(b=>b.seat===bank).card)!==g(c));
        return (boss(c)?21:0)-value(c)-p(c)/4-(!solo&&voidBank?14:0);
      };
      a=prefer(cards,lead);
      why=isTrump(a)?'领主消耗外面的主牌，留意末墩。':boss(a)?'本门已无更大的牌，仍要防缺门被毙。':'先探副牌，保留主牌争末墩。';
    }else{
      const best=top(pile,t,id);
      const wins=cards.filter(c=>beats(c,best.card,t,id));
      const safe=pile.length===3||pile.some(q=>q.seat===bank)||isTrump(best.card)&&boss(best.card);
      const points=sum(pile.map(q=>q.card));
      if(friends(best.seat)&&safe){
        a=prefer(cards,c=>value(c)*6-cost(c)/2);
        why='队友占优，趁机送分。';
      }else if(!friends(best.seat)&&wins.length&&(points||hand.length<=2||wins.some(c=>!isTrump(c))||cards.every(c=>value(c)||wins.includes(c)))){
        a=prefer(wins,c=>(pile.length===3?3*value(c):0)-cost(c)+(points>=10&&pile.length<3&&boss(c)?12:0));
        why='压过当前大牌，争取这一墩。';
      }else{
        a=prefer(cards,c=>-cost(c));
        why='少垫分，尽量把大牌留到后面。';
      }
    }
    return {a,why:hand.length===1?'最后一墩，亮出末张。':why};
  }
  const api={tables,suits,flowers,rank,suit,face,name,fixed,value,sum,group,power,beats,top,legal,sorted,shuffle,create,deal,choices,lines,score,move,view,advice,encode,decode};
  if(typeof module!=='undefined')module.exports=api;
  else root.Sandayi=api;
})(globalThis);
