'use strict';
(function (root) {
  const ranks = '2 3 4 5 6 7 8 9 10 J Q K A'.split(' '), suits = ['♠','♥','♣','♦'];
  const range = n => Array.from({length:n}, (_,i)=>i);
  const tables = {
    quick: {name:'灯会短局', packs:2, hands:[11,9], short:true, note:'自定精简牌库 · 只留 2、5、9、10、Q、K、A 和王，闲家 80 分胜，末墩翻倍。'},
    twin: {name:'双副平局制', packs:2, hands:[20,17], draw:true, note:'双副全王 · 闲家 80 起平、120 胜，末墩翻倍。双方都能保级。'},
    three: {name:'三副升级', packs:3, hands:[31,26], power:true, note:'五人七底 / 六人六底 · 120 分换庄，180 起升级。按末墩对子数翻底，三张可连。'},
    bid: {name:'双副竞标', packs:2, hands:[20,17], auction:true, note:'从 120 起每次加 5，庄定主。闲家拿到 200 减叫分即胜，末墩翻倍。'},
    red: {name:'奉贤红五星', packs:2, hands:[20], red:true, note:'上海奉贤式 · 限五人，只打 2，♥5 最大。可自反，80 分胜，按身份累计积分。'}
  };
  const face = c=>c%54, suit = c=>Math.floor(face(c)/13), rank = c=>face(c)%13;
  const label = c=>suit(c)===4 ? (face(c)===53?'大王':'小王') : suits[suit(c)]+ranks[rank(c)];
  const points = c=>suit(c)===4 ? 0 : rank(c)===3?5:[8,11].includes(rank(c))?10:0;
  const total = cards=>cards.reduce((s,c)=>s+points(c),0);
  const redFive = (g,c)=>g.rule.red && face(c)===16;
  const lane = (g,c)=>suit(c)===4 || suit(c)===g.trump || rank(c)===g.level || redFive(g,c) ? 4 : suit(c);
  function value(g,c) {
    const seq = g.seq.filter(r=>r!==g.level && !(g.rule.red && suit(c)===1 && r===3));
    const top = g.seq.length-1 - (g.rule.red && g.trump===1 ? 1 : 0);
    if (redFive(g,c)) return top+4;
    if (suit(c)===4) return top+2+rank(c);
    if (rank(c)===g.level) return top+Number(suit(c)===g.trump);
    return seq.indexOf(rank(c));
  }
  function make(options={}, previous) {
    const {mode='quick', n=5, humans=1, drop=false, seed=Math.floor(Math.random()*4294967296)}=options;
    if (!Object.hasOwn(tables,mode) || typeof mode!=='string' || ![5,6].includes(n) ||
        ![1,2].includes(humans) || !Number.isInteger(seed) || seed<0 || seed>4294967295 ||
        typeof drop!=='boolean') throw Error('无效桌规');
    const rule=tables[mode], size=rule.hands[n-5];
    if (!size || (drop && (rule.short || rule.red))) throw Error('无效组合');
    const base=previous || {levels:range(n).fill(0),round:1,starter:0};
    if (!Array.isArray(base.levels) || base.levels.length!==n ||
        base.levels.some(l=>!Number.isInteger(l) || l<(rule.red?-1000000:0) || l>(rule.red?29:12)) ||
        !range(n).includes(base.starter) || !Number.isSafeInteger(base.round) || base.round<1) throw Error('无效进度');
    const seq=rule.short?[0,3,7,8,10,11,12]:range(13);
    const deck=range(54*rule.packs).filter(c=>suit(c)===4 || seq.includes(rank(c)));
    let x=seed;
    function random() {
      x=(Math.imul(1664525,x)+1013904223)>>>0;
      return x/4294967296;
    }
    for (let i=deck.length-1;i>0;i--) {
      const j=Math.floor(random()*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    // The opening short lesson always offers a genuine choice of trump.
    if (rule.short && !deck.slice(0,size).some(c=>suit(c)<4 && rank(c)===0)) {
      const j=deck.findIndex(c=>suit(c)<4 && rank(c)===0);
      [deck[0],deck[j]]=[deck[j],deck[0]];
    }
    const hands=range(n).map(p=>deck.slice(p*size,p*size+size)), kitty=deck.slice(n*size);
    return {options:{mode,n,humans,drop,seed},rule,n,seq,size,base,hands,kitty,bottom:[],count:kitty.length,
      slots:Math.floor(n/2)-1, phase:'bid', turn:base.starter, bid:0, bids:[], passes:0, dealer:-1,
      level:rule.red?0:base.levels[base.starter],trump:-1,target:40*rule.packs, calls:[], team:[], bank:range(n).fill(0),
      trick:[],history:[],log:[],result:null};
  }
  function choices(g) {
    const p=g.turn;
    if (g.rule.auction) return g.bid>=195 ? [] : [g.bid?g.bid+5:120];
    if (g.dealer===p && !g.rule.red) return [];
    const level=g.rule.red?0:g.base.levels[p], result=[];
    for (const s of range(4)) {
      const count=g.hands[p].filter(c=>face(c)===s*13+level).length;
      for(let k=g.bid+1;k<=count;k++) result.push(10*k+s);
    }
    return result;
  }
  function take(g,s) {
    g.trump=s;
    g.team=[g.dealer];
    g.hands[g.dealer].push(...g.kitty);
    g.kitty=[];
    g.phase='bury';
  }
  function declare(g,a) {
    if (a!==0 && !choices(g).includes(a)) throw Error('请按桌规叫牌');
    const p=g.turn;
    g.bids.push({p,a});
    if (a) {
      g.dealer=p;
      g.bid=g.rule.auction?a:Math.floor(a/10);
      if (!g.rule.auction) g.trump=a%10;
      g.passes=0;
    } else g.passes++;
    g.turn=(p+1)%g.n;
    if (g.rule.red && g.passes===g.n-1 && g.turn===g.dealer && choices(g).length) return;
    if (g.passes>=g.n-Number(g.bid>0) || (g.rule.auction?g.bid===195:g.bid===g.rule.packs)) {
      if (g.dealer===-1) {
        g.dealer=g.base.starter;
        if (g.rule.auction) g.bid=120;
      }
      g.turn=g.dealer;
      g.level=g.rule.red?0:g.base.levels[g.dealer];
      g.target=g.rule.auction?200-g.bid:40*g.rule.packs;
      if (g.trump<0) g.phase='trump';
      else take(g,g.trump);
    }
  }
  function validCards(hand,cards) {
    return Array.isArray(cards) && cards.length>0 && cards.length<=hand.length &&
      new Set(cards).size===cards.length && cards.every(c=>hand.includes(c));
  }
  function groups(cards) {
    const map=new Map();
    for (const c of cards) {
      if (!map.has(face(c))) map.set(face(c),[]);
      map.get(face(c)).push(c);
    }
    return [...map.values()];
  }
  function shape(g,cards) {
    if (!cards.length || cards.some(c=>lane(g,c)!==lane(g,cards[0]))) return null;
    const sets=groups(cards), width=sets[0].length;
    if (sets.length>1 && width<2 || sets.some(s=>s.length!==width)) return null;
    const v=sets.map(s=>value(g,s[0])).sort((a,b)=>a-b);
    if (v.some((x,i)=>i && x!==v[i-1]+1)) return null;
    return {lane:lane(g,cards[0]),width,len:v.length,top:v.at(-1)};
  }
  // Enumerate runs by rank buckets, retaining distinct off-suit level pairs of equal strength.
  function patterns(g,hand,width,len) {
    const sets=groups(hand).filter(s=>s.length>=width).map(s=>s.slice(0,width));
    if (len===1) return sets;
    const out=[];
    function extend(cards,deep) {
      if (deep===len) {out.push(cards);return;}
      const c=cards.at(-1);
      for(const set of sets) if(lane(g,c)===lane(g,set[0]) && value(g,set[0])===value(g,c)+1)
        extend(cards.concat(set),deep+1);
    }
    sets.forEach(set=>extend(set,1));
    return out;
  }
  function need(g) {
    if (!g.trick.length) return null;
    const lead=g.trick[0].cards, f=shape(g,lead), count=lead.length;
    const same=g.hands[g.turn].filter(c=>lane(g,c)===f.lane);
    const full=same.length>=count && patterns(g,same,f.width,f.len).length>0;
    const sets=groups(same), triples=f.width===3?Math.min(f.len,sets.filter(s=>s.length===3).length):0;
    const pairs=f.width===1?0:Math.min(Math.floor((count-3*triples)/2),sets.filter(s=>s.length>=2).length-triples);
    return {...f,count,same,full,triples,pairs};
  }
  function problem(g,cards) {
    if (!validCards(g.hands[g.turn],cards)) return '请选择手牌';
    if (g.phase==='bury') return cards.length===g.count?'':'须扣满 '+g.count+' 张';
    if (g.phase!=='play') return '尚未开打';
    const req=need(g), f=shape(g,cards);
    if (!req) return f?'':'领出限单张、同牌组或同门连续的对子 / 三张';
    if (cards.length!==req.count) return '这墩要跟 '+req.count+' 张';
    if (cards.filter(c=>req.same.includes(c)).length!==Math.min(req.same.length,req.count)) return '有领门先跟，缺张须跟尽';
    if (req.same.length<req.count) return '';
    if (req.full) return f && f.width===req.width && f.len===req.len?'':'有相同牌型必须跟出';
    const sets=groups(cards);
    if (sets.filter(s=>s.length===3).length<req.triples) return '尽量跟足三张';
    if (sets.filter(s=>s.length>=2).length<req.triples+req.pairs) return '尽量跟足对子';
    return '';
  }
  function leading(g,trick=g.trick) {
    const lead=shape(g,trick[0].cards);
    let winner=trick[0].p, high=lead;
    for(const {p,cards} of trick.slice(1)) {
      const f=shape(g,cards);
      if (!f || f.width!==lead.width || f.len!==lead.len) continue;
      if ((f.lane===high.lane && f.top>high.top) || (f.lane===4 && high.lane!==4)) {
        winner=p; high=f;
      }
    }
    return winner;
  }
  function settle(g) {
    const last=g.history.at(-1), fact=shape(g,last.trick[0].cards);
    const mult=g.rule.power && fact.width>=2 ? 2**(fact.len+1):2;
    const raw=g.bank.reduce((s,b,p)=>s+(g.team.includes(p)?0:b),0);
    const bottom=total(g.bottom), extra=g.team.includes(last.winner)?0:bottom*mult;
    const score=raw+extra, step=20*g.rule.packs;
    const draw=g.rule.draw && score>=g.target && score<g.target+step;
    const defending=score>=g.target;
    const bonus=2+g.slots-g.team.length;
    let gain=score===0?3:score<g.target-step?2:1;
    if (defending) gain=Math.floor((score-g.target)/step)+(g.rule.draw || g.rule.power?0:1);
    if (g.rule.draw) gain=Math.min(3,gain);
    if (!defending && !g.rule.red) gain*=bonus;
    const winners=range(g.n).filter(p=>!draw && g.team.includes(p)!==defending);
    const raises=Math.max(1,g.bids.filter(b=>b.a).length);
    const levels=g.base.levels.map((l,p)=>{
      if (g.rule.red) {
        const weight=p===g.dealer?(g.team.length===1?8:4):2;
        return l+(winners.includes(p)?1:-1)*weight*raises*gain;
      }
      return winners.includes(p)?l+gain:Math.max(0,l-Number(g.options.drop && !draw));
    });
    const champs=range(g.n).filter(p=>levels[p]>=(g.rule.red?30:13));
    const starter=draw?g.dealer:!defending?g.dealer:range(g.n).map(i=>(g.dealer+i+1)%g.n).find(p=>winners.includes(p));
    return {score,raw,bottom,mult,extra,draw,defending,bonus,gain,winners,levels,raises,champs,starter};
  }
  function play(g,cards) {
    const p=g.turn;
    g.hands[p]=g.hands[p].filter(c=>!cards.includes(c));
    if (g.phase==='bury') {
      g.bottom=cards;
      g.phase='call';
      return;
    }
    for(const c of cards) for(const call of g.calls) {
      if (face(c)===call.f && ++call.seen===call.k) {
        call.p=p;
        if(!g.team.includes(p)) g.team.push(p);
      }
    }
    (g.front??=[])[p]=cards.slice();
    g.trick.push({p,cards});
    g.turn=(p+1)%g.n;
    if(g.trick.length===g.n) {
      const winner=leading(g), score=total(g.trick.flatMap(t=>t.cards));
      g.bank[winner]+=score;
      g.history.push({trick:g.trick,winner,score});
      g.trick=[]; g.turn=winner;
      if (!g.hands[p].length) {
        g.phase='end';
        g.result=settle(g);
      }
    }
  }
  function callable(g,f) {
    return Number.isInteger(f) && f>=0 && f<52 && g.seq.includes(rank(f)) && lane(g,f)!==4;
  }
  function act(g,input) {
    const a=structuredClone(input);
    switch(g.phase) {
      case 'bid': declare(g,a); break;
      case 'trump':
        if(!range(4).includes(a)) throw Error('请定主花色');
        take(g,a);break;
      case 'call':
        if(!Array.isArray(a) || (a.length && a.length!==g.slots) ||
          a.some(({f,k})=>!callable(g,f) || !Number.isInteger(k) || k<1 || k>g.rule.packs) ||
          new Set(a.map(x=>x.f+'-'+x.k)).size!==a.length) throw Error('请指定不同的副牌或张次');
        g.calls=a.map(({f,k})=>({f,k,seen:0,p:-1}));
        g.phase='play';break;
      case 'bury':case 'play': {
        const err=problem(g,a);
        if(err) throw Error(err);
        play(g,a);break;
      }
      default:throw Error('本局已结束');
    }
    g.log.push(a);
    return g;
  }
  function next(g,seed) {
    if (!g.result || g.result.champs.length || g.rule.short) throw Error('请另开一桌');
    return make({...g.options,seed},{round:g.base.round+1,levels:g.result.levels,starter:g.result.starter});
  }
  function pack(g) {
    const data=JSON.stringify([1,g.options,g.base,g.log]);
    return JSON.stringify([data,checksum(data)]);
  }
  function checksum(data) {
    let h=0;
    for(let i=0;i<data.length;i++) h=(Math.imul(h,31)+data.charCodeAt(i))|0;
    return h;
  }
  function unpack(s) {
    if(typeof s!=='string'||s.length>50000) throw Error('进度损坏');
    const [data,check]=JSON.parse(s);
    if(checksum(data)!==check) throw Error('进度损坏');
    const [version,o,b,log]=JSON.parse(data);
    if(version!==1 || !Array.isArray(log) || log.length>256) throw Error('进度版本不符');
    const g=make(o,b);
    for(const action of log) act(g,action);
    return g;
  }
  const api={tables,ranks,suits,range,face,suit,rank,label,points,total,lane,value,make,choices,groups,shape,patterns,
    need,problem,leading,settle,callable,act,next,pack,unpack};
  if(typeof module==='object') module.exports=api;
  else root.Friends=api;
})(globalThis);
