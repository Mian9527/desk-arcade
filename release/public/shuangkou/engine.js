'use strict';
const Shuangkou = (() => {
  const seats = [0,1,2,3], ranks = '3 4 5 6 7 8 9 10 J Q K A 2 小王 大王'.split(' ');
  const tables = [
    {name:'温州传统',wild:15,crown:7,limit:6,tag:'不变牌',note:'等宽连炸 · 四王七星',score:'双扣 2、单扣 1、平扣 0。只计名次，炸弹不翻倍。'},
    {name:'百变双扣',wild:14,crown:8,limit:5,tag:'大王可变',note:'等宽连炸 · 四王八星',score:'双扣 4、单扣 2，平扣头游方各 +1、另一方 0。胜方最高星翻倍，最高 ×256。六至十二星每炸，其余三人各给出牌者 3、6、10、20、40、80、160 分。'},
    {name:'千变双扣',wild:13,crown:7,limit:6,tag:'大小王可变',note:'可不等宽连炸 · 四王七星',score:'双扣 4、单扣 2、平扣 0。两队最高星翻倍，最高 ×16。六、七、八星及以上每炸，本队每人加 6、12、18 分，对手各减 2、4、6 分。'}
  ];
  const rank = id => id<104 ? Math.floor(id/8) : id<106 ? 13 : 14;
  const face = id => ranks[rank(id)] + (id>=104?'':['♠','♥','♣','♦'][id%4]);
  const valid = a => Array.isArray(a) && a.length<=27 && new Set(a).size===a.length &&
    a.every(id=>Number.isInteger(id)&&id>=0&&id<108);
  const zero = () => [0,0,0,0];
  const max = a => Math.max(...a);
  const team = p => p%2;
  const mate = p => (p+2)%4;
  function check(ok) { if(!ok) throw Error('牌局记录无效'); }

  // Each physical card has its own ID, even when both decks give the same face.
  function classify(cards,mode,mixed=false) {
    if(!valid(cards)||!cards.length||!tables[mode]) return null;
    const {wild,crown,limit}=tables[mode], n=cards.length;
    const points=cards.map(rank), high=max(points), low=Math.min(...points);
    const make=(kind,top,stars=0,as=[],special=0,width=1)=>({kind,top,stars,as,special,width,n,cards:cards.slice()});
    if(n===1) return make('单张',high);
    if(low>=13) {
      if(n===4) return make('天王炸',14,crown,[],1);
      if(n===3) return make('三王炸',14,6,[],-1);
      return low===high ? make('对子',high) : mode && mixed ? make('对子',13,0,[13]) : null;
    }
    const natural=points.filter(r=>r<wild), w=n-natural.length, hi=max(natural);
    if(hi===low) return make(n===2?'对子':n===3?'三张':'炸弹',hi,n>=4?n:0,Array(w).fill(hi));
    if(hi>11) return null;
    const counts=Array(12).fill(0);
    for(const r of natural) counts[r]++;
    const peak=max(counts);
    // Try bombs before runs. For a flexible chain, put spare wilds on the
    // largest group. Search longer spans too, comparing their actual stars.
    let best=null;
    for(let len=Math.max(3,hi-low+1);len<=Math.min(limit,n/4);len++) {
      if(mode!==2&&(n%len||peak>n/len)) continue;
      const end=Math.min(11,low+len-1), start=end-len+1;
      const target=mode===2?4:n/len, as=[];
      for(let r=start;r<=end;r++) for(let i=counts[r];i<target;i++) as.push(r);
      if(as.length>w) continue;
      const stars=Math.max(peak,target)+w-as.length+len;
      while(as.length<w) as.push(counts.lastIndexOf(peak));
      const move=make('连炸',end,stars,as,0,len);
      if(beats(move,best)) best=move;
    }
    if(best) return best;
    for(let copies=3;copies>=1;copies--) {
      const len=n/copies;
      if(n%copies||peak>copies||len>12||len<Math.max(copies===1?5:3,hi-low+1)) continue;
      const end=Math.min(11,low+len-1), as=[];
      for(let r=end-len+1;r<=end;r++) for(let j=counts[r];j<copies;j++) as.push(r);
      return make(['','顺子','连对','连三'][copies],end,0,as,0,len);
    }
    return null;
  }
  function beats(m,t) {
    if(!m) return false;
    if(!t) return true;
    if(m.stars!==t.stars) return m.stars>t.stars;
    if(!m.stars) return m.kind===t.kind&&m.n===t.n&&m.top>t.top;
    return (m.special-t.special || t.n-m.n || m.top-t.top)>0;
  }
  function describe(m) {
    if(!m) return '';
    const span=m.width>1?ranks[m.top-m.width+1]+'–':'';
    const value=m.special?'':span+ranks[m.top];
    return (m.stars?m.stars+'★ ':'')+m.kind+' '+value+(m.as.length?' · 王作 '+m.as.map(r=>ranks[r]).join(' '):'');
  }

  // Generate representative plays. Matching cards of different suits are
  // interchangeable. Manual selection accepts every physical combination.
  function moves(hand,mode,target=null,mixed=false) {
    const table=tables[mode], rows=ranks.map(()=>[]), found=[], seen=new Set();
    for(const id of hand) rows[rank(id)].push(id);
    const wild=rows.slice(table.wild).flat();
    function add(cards) {
      const key=cards.slice().sort((a,b)=>a-b).join(',');
      if(seen.has(key)) return;
      seen.add(key);
      const m=classify(cards,mode,mixed);
      if(beats(m,target)) found.push(m);
    }
    for(const row of rows) if(row.length) add([row[0]]);
    for(let s=0;s<=rows[13].length;s++) for(let b=0;b<=rows[14].length;b++)
      if(s+b>=2) add(rows[13].slice(0,s).concat(rows[14].slice(0,b)));
    for(const row of rows.slice(0,13)) {
      for(let take=1;take<=row.length;take++) for(let w=0;w<=wild.length;w++)
        if(take+w>=2) add(row.slice(0,take).concat(wild.slice(0,w)));
    }
    for(let copies=1;copies<=3;copies++) {
      if(target && target.kind!==['','顺子','连对','连三'][copies]) continue;
      for(let start=0;start<12;start++) {
        const picked=[];
        for(let r=start;r<12;r++) {
          picked.push(...rows[r].slice(0,copies));
          const len=r-start+1, missing=len*copies-picked.length;
          if(missing>wild.length) break;
          if(len>=(copies===1?5:3)&&(!target||target.n===len*copies))
            add(picked.concat(wild.slice(0,missing)));
        }
      }
    }
    function chains(r,picked,w,len,size) {
      if(len>=3) add(picked.concat(wild.slice(0,w)));
      if(r>=12||len>=table.limit||rows[r].length+wild.length-w<4) return;
      for(let count=size||4;count<=(size||rows[r].length+wild.length-w);count++) {
        const use=Math.min(count,rows[r].length), need=count-use;
        if(w+need<=wild.length) chains(r+1,picked.concat(rows[r].slice(0,use)),w+need,len+1,mode===2?0:count);
      }
    }
    if(hand.length>=12) for(let i=0;i<10;i++) chains(i,[],0,0,0);
    return found;
  }

  function settle(mode,order,bombs) {
    const first=team(order[0]), place=order.indexOf(mate(order[0]));
    const type=['','双扣','单扣','平扣'][place];
    const base=(mode===0?[0,2,1,0]:[0,4,2,mode===1?1:0])[place];
    const extra=zero(), peak=[0,0];
    for(const {seat,stars} of bombs) {
      peak[team(seat)]=Math.max(peak[team(seat)],stars);
      if(stars<6||!mode) continue;
      const i=Math.min(stars,12)-6;
      for(const p of seats) {
        if(mode===1) extra[p]+=(seat===p?3:-1)*[3,6,10,20,40,80,160][i];
        else extra[p]+=(team(p)===team(seat)?6:-2)*Math.min(3,i+1);
      }
    }
    const level=mode===1?peak[first]:mode===2?max(peak):0;
    const factor=2**Math.min(mode===1?8:4,Math.max(0,level-4));
    const basic=seats.map(p=>team(p)===first?base:place===3?0:-base);
    const delta=basic.map((v,p)=>v*factor+extra[p]);
    return {type,first,peak,base,basic,factor,extra,delta};
  }
  function deal(g,starter) {
    g.front=[];
    let x=(g.seed+Math.imul(0x9e3779b9,g.round))>>>0;
    function draw(n) {
      x=(Math.imul(1664525,x)+1013904223)>>>0;
      return Math.floor(x/4294967296*n);
    }
    const deck=Array.from({length:108},(_,i)=>i);
    for(let i=107;i;i--) {
      const j=draw(i+1);
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    const hands=seats.map(p=>deck.slice(27*p,27*p+27).sort((a,b)=>b-a));
    const turn=starter??draw(4);
    Object.assign(g,{hands,turn,starter:turn,order:[],table:null,owner:null,passes:0,
      bombs:[],events:[],result:null,wind:null,trick:1});
    g.actions.push([]);
    return g;
  }
  function start(mode=0,total=1,seed=Math.floor(Math.random()*4294967296),mixed=false) {
    check([0,1,2].includes(mode)&&[1,8].includes(total)&&Number.isInteger(seed)&&seed>=0&&seed<4294967296);
    check(typeof mixed==='boolean'&&(!mixed||mode!==0));
    return deal({seed,mode,total,mixed,round:1,scores:zero(),actions:[],ledger:[]});
  }
  function next(g) {
    check(g.result && g.round<g.total);
    const starter=g.result.type==='双扣'?null:g.order[0];
    g.round++;
    return deal(g,starter);
  }
  function play(g,cards) {
    check(!g.result && valid(cards));
    const p=g.turn, hand=g.hands[p];
    const m=cards.length?classify(cards,g.mode,g.mixed):null;
    check(cards.length?beats(m,g.table)&&cards.every(id=>hand.includes(id)):!!g.table);
    (g.front??=[])[p]=cards.slice();
    g.actions[g.round-1].push(cards.slice());
    const event={seat:p,move:m,trick:g.trick};
    g.events.push(event);
    if(m) {
      g.wind=null;
      g.hands[p]=hand.filter(id=>!cards.includes(id));
      g.table=m; g.owner=p; g.passes=0;
      if(m.stars) g.bombs.push({seat:p,stars:m.stars});
      if(!g.hands[p].length) {
        g.order.push(p);
        event.place=g.order.length;
        if(g.order.includes(mate(p))) {
          // Two unfinished opponents are both beaten, no invented order.
          if(g.order.length===3) g.order.push(seats.find(i=>!g.order.includes(i)));
          g.result=settle(g.mode,g.order,g.bombs);
          g.scores=g.scores.map((v,i)=>v+g.result.delta[i]);
          g.ledger.push(g.result);
          return event;
        }
      }
    } else {
      g.passes++;
      if(g.passes===seats.filter(i=>i!==g.owner&&g.hands[i].length).length) {
        const out=!g.hands[g.owner].length;
        g.turn=out?mate(g.owner):g.owner;
        if(out) g.wind=event.wind=g.turn;
        g.table=null; g.owner=null; g.passes=0; g.trick++;
        return event;
      }
    }
    do { g.turn=(g.turn+1)%4; } while(!g.hands[g.turn].length);
    return event;
  }

  // The strategy only gets the current hand and public table information.
  function view(g) {
    const p=g.turn;
    return {seat:p,hand:g.hands[p].slice(),sizes:g.hands.map(h=>h.length),
      target:g.table,owner:g.owner,mode:g.mode,mixed:g.mixed};
  }
  function options({hand,mode,seat,sizes,target,owner,mixed}) {
    const ally=mate(seat), friends=owner===ally;
    const danger=sizes.some((n,p)=>team(p)!==team(seat)&&n>0&&n<=3);
    const counts=ranks.map(()=>0);
    hand.forEach(c=>counts[rank(c)]++);
    function cost(m) {
      if(!m.n) return friends?-50:danger?100:31;
      if(m.n===hand.length) return -1000;
      const remaining=counts.slice();
      for(const c of m.cards) remaining[rank(c)]--;
      let score=m.top*(target?1.1:0.7)-m.n*2 + m.as.length*6;
      for(let r=0;r<=12;r++) if(remaining[r]&&remaining[r]<counts[r])
        score+=counts[r]>=4?28:counts[r]===3?6:3;
      if(m.stars) score+=(target?24:32)+m.stars*2-(hand.length-m.n<=3?30:0);
      if(!target && sizes[ally]===m.n && m.n<=3) score-=18;
      if(danger && !target && sizes.some((n,p)=>team(p)!==team(seat)&&m.n===n)) score+=24;
      if(friends) score+=20;
      if(target && !friends && !sizes[owner]) score-=60;
      return score;
    }
    const list=moves(hand,mode,target,mixed);
    if(target) list.push({cards:[],n:0});
    return list.map(m=>({m,v:cost(m)})).sort((a,b)=>a.v-b.v).map(e=>e.m);
  }
  function save(g) { return JSON.stringify([1,g.mode,g.total,g.seed,g.actions,g.mixed]); }
  function restore(raw) {
    check(typeof raw==='string'&&raw.length<25000);
    const data=JSON.parse(raw);
    check(Array.isArray(data)&&data.length===6);
    const [v,mode,total,seed,actions,mixed]=data;
    check(v===1&&Array.isArray(actions)&&actions.length>0&&actions.length<=total);
    const g=start(mode,total,seed,mixed);
    actions.forEach((round,i)=>{
      check(Array.isArray(round)&&round.length<=432);
      if(i) next(g);
      for(const cards of round) play(g,cards);
    });
    return g;
  }
  return {tables,ranks,rank,face,classify,beats,describe,moves,settle,start,play,next,view,options,save,restore};
})();
if(typeof module!=='undefined') module.exports=Shuangkou;
