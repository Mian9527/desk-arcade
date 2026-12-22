'use strict';
(function (root) {
  const tables = {
    gf: {name:'江西 · 广丰', cards:27, wind:'next', first:3},
    ss: {name:'湖北 · 石首', cards:27, wind:'mate', first:2},
    fz: {name:'福建 · 福州', cards:26, wind:'mate', first:2}
  };
  const ranks = ['3','4','5','6','7','8','9','10','J','Q','K','A','2','小','大'];
  const suits = ['♦','♣','♥','♠'];
  const rank = c => c%54 < 52 ? Math.floor(c%54/4) : c%54-39;
  const suit = c => c%54%4;
  const point = c => rank(c)===2 ? 5 : [7,10].includes(rank(c)) ? 10 : 0;
  const value = cards => cards.reduce((sum,c)=>sum+point(c),0);
  const byRank = (a,b)=>rank(a)-rank(b)||suit(a)-suit(b)||a-b;
  function options(id='gf', long=false, wind=tables[id]?.wind, high=false, bare=false, double=false) {
    if (!Object.hasOwn(tables,id) || !['next','mate'].includes(wind) ||
        ![long,high,bare,double].every(x=>typeof x==='boolean')) throw Error('桌规无效');
    return {id,long,wind,high,bare:id==='ss'&&bare,double:id==='fz'&&double};
  }
  const size = o=>o.bare?26:tables[o.id].cards;
  function groups(cards) {
    const g=Array.from({length:15},()=>[]);
    for(const c of cards) g[rank(c)].push(c);
    return g;
  }
  function read(cards,o) {
    if(!Array.isArray(cards)||!cards.length||cards.length>size(o)||new Set(cards).size!==cards.length||
      cards.some(c=>!Number.isInteger(c)||c<0||c>=108||(size(o)===26&&rank(c)>12)))return null;
    const g=groups(cards), n=cards.length, keys=g.map((a,i)=>a.length?i:-1).filter(i=>i>=0);
    const first=keys[0], last=keys.at(-1), wild=g[13].length+g[14].length, gf=o.id==='gf';
    const shape=(name,top=last,power=0)=>({name,top,power,cards:[...cards].sort(byRank)});
    if(n===3&&g[2].length&&g[7].length&&g[10].length){
      const s=suit(cards[0]);
      return cards.every(c=>suit(c)===s)?shape('正五十K',o.high?s:0,2):shape('副五十K',0,1);
    }
    if(n===4&&wild===4&&gf)return shape('四王炸',0,99);
    if(n>=4&&(keys.length===1||(gf&&wild&&first<13&&g[first].length===n-wild)))return shape(n+'张炸',first,n);
    if(keys.length===1)return n===1?shape('单张'):n===2?shape('对子'):gf?null:shape('三张');
    if(last<12&&last-first===keys.length-1&&keys.every(k=>g[k].length===g[first].length)){
      const m=g[first].length;
      if(m===1&&gf&&n>=5)return shape('单顺');
      if(m===2&&(o.id!=='ss'||o.bare))return shape('连对');
      if(m===3&&!gf)return shape('连三');
    }
    if(o.id==='fz'&&n===5&&keys.length===2&&keys.some(k=>g[k].length===3))
      return shape('三带对',keys.find(k=>g[k].length===3));
    if(gf&&n%5===0){
      const span=n/5;
      for(let k=span===1?12:11;k>=span-1;k--){
        if(g.slice(k+1-span,k+1).every(a=>a.length===3))return shape(span===1?'三带二':'飞机',k);
      }
    }
    return null;
  }
  function beats(a,b) {
    if(!a)return false;
    if(!b)return true;
    if(a.power!==b.power)return a.power>b.power;
    return a.name===b.name&&a.cards.length===b.cards.length&&a.top>b.top;
  }

  // One representative per ordinary shape. Keep each distinct suit choice for 5-10-K.
  function choices(hand,o,target=null) {
    const g=groups([...hand].sort(byRank)), out=[], wild=[...g[13],...g[14]], gf=o.id==='gf';
    const add=a=>{const m=read(a,o);if(beats(m,target))out.push(m)};
    const saved=new Set();
    for(const a of g[2])for(const b of g[7])for(const c of g[10]){
      if(suit(a)===suit(b)&&suit(a)===suit(c))for(const x of [a,b,c])saved.add(x);
      if([a,b,c].every(x=>x===g[rank(x)].find(y=>suit(x)===suit(y))))add([a,b,c]);
    }
    for(const a of g)a.sort((x,y)=>Number(saved.has(x))-Number(saved.has(y)));
    if(gf&&wild.length===4)add(wild);
    for(let i=0;i<g.length;i++){
      const a=g[i];
      if(!a.length)continue;
      for(let j=1;j<=a.length;j++){
        if(j!==3||!gf)add(a.slice(0,j));
        if(gf&&i<13)for(let k=Math.max(1,4-j);k<=wild.length;k++)add([...a.slice(0,j),...wild.slice(0,k)]);
      }
      if(target?.power)continue;
      if(o.id==='fz'&&a.length>=3)for(const b of g)if(a!==b&&b.length>=2)add([...a.slice(0,3),...b.slice(0,2)]);
      for(const copies of gf?[1,2]:o.id==='ss'&&!o.bare?[3]:[2,3]){
        const seq=[];
        for(let j=i;j<12&&g[j].length>=copies;j++){
          seq.push(...g[j].slice(0,copies));
          if(j-i>=(copies===1?4:1))add(seq);
        }
      }
      if(gf&&a.length>=3&&i<13){
        const core=[];
        for(let j=i;j<=(i===12?12:11)&&g[j].length>=3;j++){
          core.push(...g[j].slice(0,3));
          const wings=g.filter((_,k)=>k<i||k>j).flat().sort((x,y)=>
            (g[rank(x)].length-g[rank(y)].length)*6+rank(x)-rank(y)+point(x)-point(y));
          const need=2*(j-i+1);
          if(wings.length>=need)add([...core,...wings.slice(0,need)]);
        }
      }
    }
    return out;
  }

  function deal(o,seed,previous=null) {
    if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('无效牌局');
    let x=seed;
    const deck=Array.from({length:108},(_,i)=>i).filter(c=>size(o)===27||rank(c)<13);
    for(let i=deck.length-1;i>0;i--){
      x=(Math.imul(x,1664525)+1013904223)>>>0;
      const j=Math.floor(x/4294967296*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    const hands=Array.from({length:4},(_,p)=>deck.filter((c,i)=>i%4===p).sort(byRank));
    const turn=previous?previous.order[0]:deck.findIndex(c=>c%54===tables[o.id].first)%4;
    return {o,hands,turn,lead:-1,target:null,pot:0,passes:0,bank:[0,0,0,0],order:[],tricks:[],
      total:previous?[...previous.result.total]:[0,0],round:previous?previous.round+1:1,
      logs:[...(previous?.logs||[]),{seed,moves:[]}],last:null,result:null};
  }
  const randomSeed=()=>Math.floor(Math.random()*4294967296);
  function start(o=options(),seed=randomSeed()){
    return deal(options(o.id,o.long,o.wind,o.high,o.bare,o.double),seed);
  }
  function next(s,seed=randomSeed()){
    if(!s.result||s.result.done)throw Error('不能续局');
    return deal(s.o,seed,s);
  }
  function settle(s){
    const [first,second,third,last]=s.order, a=first%2, b=1-a;
    const bank=[s.bank[0]+s.bank[2],s.bank[1]+s.bank[3]], gain=[...bank];
    const rest=value(s.hands[last]), changes=[];
    const credit=(team,n,label)=>{
      if(!n)return;
      gain[team]+=n;changes.push({team,n,label});
    };
    const transfer=(team,n,label)=>{
      credit(1-team,-n,label);credit(team,n,label);
    };
    if(s.o.id==='gf'){
      credit(1-last%2,rest,'末游手分');
      if(last%2!==a)transfer(a,s.bank[last],'末游抓分归头游');
    }else if(s.o.id==='ss'){
      if(second%2===a)transfer(a,100,'一二游同队');
      else if(third%2===a)transfer(a,50,'一三游同队');
    }else if(second%2===a&&s.o.double)credit(b,-100,'双抓');
    const total=s.total.map((n,i)=>n+gain[i]);
    const winner=score=>score[0]===score[1]?a:Number(score[1]>score[0]);
    return {bank,rest,changes,gain,total,win:winner(gain),champ:winner(total),done:!s.o.long||Math.max(...total)>=1000};
  }
  function play(s,cards){
    if(s.result||!Array.isArray(cards))return false;
    const p=s.turn, hand=s.hands[p], pass=cards.length===0;
    if(pass){
      if(!s.target)return false;
      s.passes++;
    }else{
      const m=read(cards,s.o);
      if(!beats(m,s.target)||!cards.every(c=>hand.includes(c)))return false;
      s.target=m;s.lead=p;s.passes=0;s.pot+=value(cards);
      s.hands[p]=hand.filter(c=>!cards.includes(c));
      if(!s.hands[p].length)s.order.push(p);
    }
    (s.front??=[])[p]=cards.slice();
    s.logs.at(-1).moves.push([...cards]);
    s.last={p,move:pass?null:s.target};
    const over=s.order.length===3;
    const nextSeat=(from)=>{
      for(let i=1;i<=4;i++)if(s.hands[(from+i)%4].length)return (from+i)%4;
      throw Error('空桌');
    };
    if(over||s.passes===4-s.order.length-Number(s.hands[s.lead].length>0)){
      const w=s.lead, mate=(w+2)%4, wind=!s.hands[w].length&&!over;
      s.bank[w]+=s.pot;
      s.turn=wind?(s.o.wind==='mate'&&s.hands[mate].length?mate:nextSeat(w)):w;
      const trick={w,points:s.pot,wind:wind?s.turn:null,move:s.target};
      s.tricks.push(trick); s.last.trick=trick;
      s.target=null;s.pot=0;s.lead=-1;s.passes=0;
      if(over){
        s.order.push(nextSeat(w));s.result=settle(s);
      }
    }else s.turn=nextSeat(p);
    return true;
  }

  // The decision code receives no other hands, shuffle state, or replay data.
  function view(s){
    return {hand:[...s.hands[s.turn]],counts:s.hands.map(a=>a.length),o:s.o,
      p:s.turn,lead:s.lead,target:s.target,pot:s.pot};
  }
  function advise(v){
    const {hand,counts,o,p,lead,target,pot}=v;
    const legal=choices(hand,o,target);
    const mate=(p+2)%4, ally=lead===mate;
    const threat=[counts[(p+1)%4],counts[(p+3)%4]].some(n=>n>0&&n<=2);
    const g=groups(hand);
    const bombs=legal.filter(m=>m.power);
    const protect=new Set(bombs.flatMap(m=>m.cards));
    function cost(m){
      const n=m.cards.length, left=hand.length-n;
      if(!left)return -500+m.power;
      let score=m.top*(target&&threat?-0.6:0.8)+value(m.cards)*0.18;
      if(m.power){
        score+=20+Math.min(16,m.power*2);
        if(target)score-=pot*0.82+(threat||!counts[lead]?22:0);
      }else{
        for(const c of m.cards){
          if(protect.has(c))score+=4;
          if(g[rank(c)].length>1&&n===1)score+=5;
        }
      }
      if(!target){
        score-=n*4;
        if(counts[mate]===n&&m.top<9)score-=10;
        if(threat&&n===1&&m.top<9)score+=12;
      }
      if(left<=2)score-=9;
      return score;
    }
    const sorted=legal.map(m=>[cost(m),m]).sort((a,b)=>a[0]-b[0]);
    const best=sorted[0];
    const skip=!best||best[0]>-400&&(ally||target&&best[1].power&&best[0]>13&&pot<20&&!threat&&counts[lead]>0);
    return {moves:sorted.map(x=>x[1]),pick:skip?[]:best[1].cards,
      why:!best?'没有更大的牌':!skip?'':ally?'搭档领先，留牌接应':'桌分少，先留炸弹'};
  }
  function encode(s){
    const body=JSON.stringify([1,s.o,s.logs]);
    let check=0;
    for(let i=0;i<body.length;i++)check=(Math.imul(31,check)+body.charCodeAt(i))>>>0;
    return check+'|'+body;
  }
  function decode(raw){
    try{
      if(typeof raw!=='string'||raw.length>1000000)return null;
      const [v,o,logs]=JSON.parse(raw.slice(raw.indexOf('|')+1));
      if(v!==1||!Array.isArray(logs)||!logs.length||logs.length>256)return null;
      let s;
      for(const {seed,moves} of logs){
        if(!Number.isInteger(seed)||!Array.isArray(moves)||moves.length>432)return null;
        s=s?next(s,seed):start(o,seed);
        for(const a of moves)if(!play(s,a))return null;
      }
      return encode(s)===raw?s:null;
    }catch{return null}
  }
  const api={tables,options,size,rank,suit,ranks,suits,point,value,byRank,read,beats,choices,
    start,next,play,settle,view,advise,encode,decode};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.Wsk=api;
})(globalThis);
